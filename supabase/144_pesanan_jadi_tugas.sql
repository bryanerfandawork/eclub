-- =====================================================================
-- 144 · Catatan per barang + pesanan jadi tugas Aktivitas (Ridha, 26 Des 2026)
--
--   * Tiap barang di pesanan punya catatan sendiri (nama & nomor jersey, ucapan, ukuran khusus): items[].note.
--     Diisi di Kasir atau oleh pembeli di toko online. Satu baris = satu barang.
--   * Setelah penjualan, kasir bisa menambahkan pesanannya ke Aktivitas: tugas baru di tahapan pilihan,
--     atau poin baru di tugas yang sudah ada. Isi pesanan dan catatannya langsung jadi poin checklist.
--   * Kasir yang bukan Pengelola boleh melakukannya, tetapi hanya ke Aktivitas yang dihubungkan pemilik ke bisnisnya,
--     dan hanya melihat yang diperlukan untuk mengisi (nama orang, tahapan, template). Bukan isi Aktivitasnya.
--   * Pekerjaannya selesai -> yang membuat tugas dikabari, supaya bisa mengabari pelanggan.
--     Pesanannya dibatalkan -> petugasnya dikabari, supaya tidak dikerjakan sia-sia.
-- Butuh SQL 069, 107, 136, 143. Aman dijalankan ulang.
-- =====================================================================
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'shop_products' and column_name = 'bundle') then raise exception 'Jalankan SQL 143_paket_produk dulu, baru SQL ini'; end if;
end $$;

-- 1. Catatan per barang
create or replace function public.shop_item_note(p_note text) returns jsonb
language sql immutable set search_path = '' as $$
  select case when btrim(coalesce(p_note, ''), E' \n\r\t') = '' then '{}'::jsonb else jsonb_build_object('note', left(btrim(p_note, E' \n\r\t'), 500)) end;
$$;
revoke execute on function public.shop_item_note(text) from public, anon, authenticated;

-- Kasir: sama dengan SQL 136, ditambah catatan per barang.
create or replace function public.pos_sale(p_shop uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.shops; it jsonb; pr public.shop_products; q numeric; price bigint; c bigint; lines jsonb := '[]'::jsonb; sub bigint := 0; pct numeric := 0; disc bigint := 0; tot bigint;
  extra bigint := greatest(0, coalesce((p ->> 'extra')::bigint, 0)); v_member uuid := nullif(p ->> 'member', '')::uuid; v_tier text; v_no text; v_code text; v_id uuid; v_cust uuid; v_wa boolean := coalesce(p ->> 'mode', '') = 'wa';
  v_ref text := left(nullif(btrim(coalesce(p ->> 'ref', '')), ''), 60); v_credit boolean := jsonb_typeof(p -> 'credit') = 'object'; v_debt uuid; v_down bigint := 0; v_miss bigint := 0; v_name text := left(btrim(coalesce(p ->> 'name', '')), 80);
  v_phone text := nullif(regexp_replace(coalesce(p ->> 'wa', ''), '\D', '', 'g'), '');
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not public.shop_work_ok(p_shop, 'kasir') then raise exception 'Kasir khusus pemilik Plus atau operator kasir'; end if;
  v_phone := case when v_phone like '0%' then '62' || substr(v_phone, 2) when v_phone like '8%' then '62' || v_phone else v_phone end;
  if v_phone !~ '^[0-9]{8,15}$' then raise exception 'Nomor WhatsApp belum benar. Contoh: 081234567890'; end if;
  if v_ref is not null then
    -- Kunci per kode supaya dua permintaan bersamaan pun hanya jadi satu penjualan.
    perform pg_advisory_xact_lock(hashtextextended(p_shop::text || v_ref, 0));
    select id into v_id from public.shop_orders where shop_id = p_shop and client_ref = v_ref;
    if v_id is not null then return public.shop_order_brief(v_id) || '{"dup": true}'::jsonb; end if;
  end if;
  if public.shop_need_shift(p_shop) then raise exception 'Mulai shift dulu sebelum mencatat penjualan'; end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then raise exception 'Keranjang masih kosong'; end if;
  if jsonb_array_length(p -> 'items') > 100 then raise exception 'Terlalu banyak jenis barang'; end if;
  for it in select * from jsonb_array_elements(p -> 'items') loop
    pr := null;
    if coalesce(it ->> 'id', '') ~ '^[0-9a-f-]{36}$' then select * into pr from public.shop_products where id = (it ->> 'id')::uuid and shop_id = s.id; end if;
    q := greatest(0.01, least(99999, coalesce((it ->> 'qty')::numeric, 1)));
    price := greatest(0, coalesce((it ->> 'price')::bigint, pr.price, 0));
    c := coalesce(pr.cost, 0);
    lines := lines || (jsonb_build_object('id', pr.id, 'name', left(coalesce(pr.name, nullif(btrim(it ->> 'name'), ''), 'Item'), 80), 'price', price, 'qty', q, 'cost', c) || public.shop_item_note(it ->> 'note'));
    sub := sub + round(price * q);
  end loop;
  if v_member = s.owner_id then v_member := null; end if;
  if v_member is not null then
    v_tier := public.member_tier(v_member);
    select lpad(coalesce(member_year, 0)::text, 2, '0') || coalesce(member_plate, 'ID') || lpad(member_seq::text, 6, '0') into v_no from public.profiles where id = v_member;
    pct := case v_tier when 'pro' then s.disc_pro when 'plus' then s.disc_plus else s.disc_free end;
    disc := floor(sub * pct / 100);
  end if;
  extra := least(extra, sub - disc);
  tot := sub - disc - extra;
  -- Pelanggan wajib di setiap transaksi (Ridha, 25 Des 2026).
  if v_name = '' then raise exception 'Isi nama pelanggannya dulu'; end if;
  if v_phone is null then raise exception 'Isi nomor HP pelanggannya dulu'; end if;
  v_code := 'K' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
  perform set_config('eclub.pos', '1', true);
  if not v_wa then v_cust := public.shop_touch_customer(s.id, s.owner_id, nullif(p ->> 'customer', '')::uuid, v_name, v_phone, v_member, tot); end if;
  insert into public.shop_orders (code, shop_id, owner_id, buyer_name, buyer_wa, buyer_address, note, items, subtotal, discount_pct, discount, extra_discount, total,
    buyer_tier, buyer_member_no, code_member_id, status, done_at, channel, customer_id, paid, client_ref)
  values (v_code, s.id, s.owner_id, coalesce(nullif(v_name, ''), 'Pelanggan umum'), left(v_phone, 20), left(nullif(btrim(coalesce(p ->> 'address', '')), ''), 400), left(nullif(btrim(coalesce(p ->> 'note', '')), ''), 400),
    lines, sub, pct, disc + extra, extra, tot, v_tier, v_no, v_member, case when v_wa then 'process' else 'done' end, case when v_wa then null else now() end,
    case when v_wa then 'online' else 'pos' end, v_cust, case when (p ->> 'given')::bigint > 0 then (p ->> 'given')::bigint end, v_ref)
  returning id into v_id;
  if not v_wa then
    perform public.shop_stock_out(v_id);
    if v_credit and tot > 0 then
      v_down := coalesce((select sum((x ->> 'amount')::bigint) from jsonb_array_elements(case when jsonb_typeof(p -> 'pays') = 'array' then p -> 'pays' else '[]'::jsonb end) x), 0);
      if v_down >= tot then raise exception 'Uang muka sudah sama dengan total. Pilih Lunas saja.'; end if;
      v_debt := public.shop_order_credit(v_id, 0, null, nullif(p -> 'credit' ->> 'due', '')::date);
      if v_down > 0 then perform public.shop_pays_save(v_id, p -> 'pays', v_down, 'down', v_debt, true, null); end if;
    elsif tot > 0 then
      v_miss := public.shop_pays_save(v_id, p -> 'pays', tot, 'sale', null, s.owner_id <> auth.uid() or coalesce((p ->> 'record')::boolean, true), null);
    end if;
  end if;
  perform set_config('eclub.pos', '', true);
  return public.shop_order_brief(v_id) || jsonb_build_object('unrecorded', v_miss);
end $$;
revoke execute on function public.pos_sale(uuid, jsonb) from public, anon;
grant execute on function public.pos_sale(uuid, jsonb) to authenticated;

-- Toko online: sama dengan SQL 057, ditambah catatan per barang.
create or replace function public.shop_place_order(p_shop uuid, p_items jsonb, p_name text, p_wa text, p_address text, p_note text, p_code text default null)
returns table (order_id uuid, order_code text, subtotal bigint, discount_pct numeric, discount bigint, total bigint, member_no text, tier text, code_name text)
language plpgsql security definer set search_path = '' as $$
declare
  s public.shops;
  it jsonb;
  pr public.shop_products;
  q int;
  lines jsonb := '[]'::jsonb;
  sub bigint := 0;
  pct numeric := 0;
  disc bigint := 0;
  v_tier text := null;
  v_no text := null;
  v_code text;
  v_id uuid;
  me uuid := auth.uid();
  v_member uuid := null;
  v_code_member uuid := null;
  v_code_name text := null;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null or not s.published or not public.shop_owner_active(s.owner_id) then raise exception 'Etalase tidak ditemukan atau sedang tutup'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Isi nama pemesan'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Pilih produk dulu'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Terlalu banyak jenis produk'; end if;
  if (select count(*) from public.shop_orders o where o.shop_id = p_shop and o.created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Terlalu banyak pesanan dalam waktu singkat. Coba lagi beberapa menit lagi.';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.shop_products where id = (it->>'id')::uuid and shop_id = p_shop and available and online;
    q := greatest(1, least(999, coalesce((it->>'qty')::int, 1)));
    if pr.id is not null then
      lines := lines || (jsonb_build_object('id', pr.id, 'name', pr.name, 'price', pr.price, 'qty', q) || public.shop_item_note(it ->> 'note'));
      sub := sub + pr.price * q;
    end if;
  end loop;
  if jsonb_array_length(lines) = 0 then raise exception 'Produk yang dipilih sudah tidak tersedia'; end if;
  if coalesce(trim(p_code), '') <> '' then
    v_code_member := public.member_by_code(p_code);
    if v_code_member is null then raise exception 'Kode diskon tidak dikenal'; end if;
    if v_code_member = s.owner_id then raise exception 'Kode pemilik toko tidak bisa dipakai di tokonya sendiri'; end if;
    if (select count(*) from public.shop_orders o where o.shop_id = p_shop and o.code_member_id = v_code_member and o.created_at > now() - interval '1 day') >= 3 then
      raise exception 'Kode ini sudah dipakai 3 kali hari ini di toko ini';
    end if;
    v_member := v_code_member;
    select full_name into v_code_name from public.profiles where id = v_code_member;
  elsif me is not null and me <> s.owner_id then
    v_member := me;
  end if;
  if v_member is not null then
    select public.member_tier(v_member) into v_tier;
    select (lpad(coalesce(p.member_year, 0)::text, 2, '0') || coalesce(p.member_plate, 'ID') || lpad(p.member_seq::text, 6, '0'))
      into v_no from public.profiles p where p.id = v_member;
    pct := case v_tier when 'pro' then s.disc_pro when 'plus' then s.disc_plus else s.disc_free end;
    disc := floor(sub * pct / 100);
  end if;
  v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  insert into public.shop_orders (code, shop_id, owner_id, buyer_id, buyer_name, buyer_wa, buyer_address, note, items, subtotal, discount_pct, discount, total, buyer_tier, buyer_member_no, member_code, code_member_id)
  values (v_code, p_shop, s.owner_id, me, left(trim(p_name), 80), left(nullif(trim(p_wa), ''), 20), left(nullif(trim(p_address), ''), 400), left(nullif(trim(p_note), ''), 400),
          lines, sub, pct, disc, sub - disc, v_tier, v_no, left(nullif(trim(p_code), ''), 30), v_code_member)
  returning id into v_id;
  return query select v_id, v_code, sub, pct, disc, sub - disc, v_no, v_tier, v_code_name;
end $$;
grant execute on function public.shop_place_order(uuid, jsonb, text, text, text, text, text) to anon, authenticated;

-- Ubah transaksi yang di-ACC: sama dengan SQL 136, catatan barangnya tidak hilang.
create or replace function public.shop_order_apply(p_order uuid, p_after jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; v_claims text := current_setting('request.jwt.claims', true); v_sub text := current_setting('request.jwt.claim.sub', true); it jsonb; v_lines jsonb := '[]'::jsonb; v_cost bigint; v_price bigint; q numeric; v_sum bigint := 0; v_disc bigint; v_extra bigint; v_tot bigint; v_at timestamptz;
begin
  select * into o from public.shop_orders where id = p_order for update;
  if o.id is null then raise exception 'Transaksi tidak ditemukan'; end if;
  if o.status = 'cancel' then raise exception 'Transaksi ini sudah dibatalkan'; end if;
  perform set_config('eclub.pos', '1', true);
  -- Stok dan uang milik pemilik, jadi dijalankan atas nama pemilik walau yang ACC peran Atasan.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', o.owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', o.owner_id::text, true);
  if p_after is null then
    perform public.shop_stock_back(o.id);
    perform public.shop_order_unpay(o.id);
    update public.shop_orders set status = 'cancel', tx_id = null, done_at = null, updated_at = now() where id = o.id;
    if o.status = 'done' then update public.shop_customers set visits = greatest(0, visits - 1), total_spent = greatest(0, total_spent - o.total) where id = o.customer_id; end if;
  else
    if o.status <> 'done' then raise exception 'Pesanan yang belum selesai bisa langsung diubah isinya'; end if;
    if exists (select 1 from public.fin_book_debts d where d.order_id = o.id) then raise exception 'Transaksi bayar nanti / DP tidak bisa diubah. Batalkan, lalu buat yang baru.'; end if;
    for it in select * from jsonb_array_elements(p_after -> 'items') loop
      q := greatest(0.01, least(99999, coalesce((it ->> 'qty')::numeric, 1))); v_price := greatest(0, coalesce((it ->> 'price')::bigint, 0));
      -- Modal per barang diambil dari transaksi aslinya, bukan dari kiriman HP.
      select coalesce((select (x ->> 'cost')::bigint from jsonb_array_elements(o.items) x where x ->> 'id' = it ->> 'id' limit 1), (select cost from public.shop_products where id::text = it ->> 'id' and shop_id = o.shop_id), 0) into v_cost;
      v_lines := v_lines || (jsonb_build_object('id', it ->> 'id', 'name', left(coalesce(nullif(btrim(it ->> 'name'), ''), 'Item'), 80), 'price', v_price, 'qty', q, 'cost', v_cost)
        || public.shop_item_note(case when it ? 'note' then it ->> 'note' else (select x ->> 'note' from jsonb_array_elements(o.items) x where x ->> 'id' = it ->> 'id' limit 1) end));
      v_sum := v_sum + round(v_price * q);
    end loop;
    if jsonb_array_length(v_lines) = 0 then raise exception 'Isi transaksi tidak boleh kosong. Kalau batal semua, pilih Batalkan.'; end if;
    v_disc := floor(v_sum * coalesce(o.discount_pct, 0) / 100);
    v_extra := least(greatest(0, coalesce((p_after ->> 'extra')::bigint, 0)), v_sum - v_disc);
    v_tot := v_sum - v_disc - v_extra; v_at := o.done_at;
    perform public.shop_stock_back(o.id);
    perform public.shop_order_unpay(o.id);
    update public.shop_orders set items = v_lines, subtotal = v_sum, discount = v_disc + v_extra, extra_discount = v_extra, total = v_tot, paid = null, tx_id = null, updated_at = now() where id = o.id;
    perform public.shop_stock_out(o.id);
    if v_tot > 0 then
      perform public.shop_pays_save(o.id, p_after -> 'pays', v_tot, 'sale', null, true, (v_at at time zone public.shop_tz(o.shop_id))::date);
      update public.shop_payments set created_at = v_at where order_id = o.id;
    end if;
    update public.shop_customers set total_spent = greatest(0, total_spent - o.total + v_tot) where id = o.customer_id;
  end if;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  perform set_config('eclub.pos', '', true);
  if o.shift_id is not null then perform public.shift_refresh(o.shift_id); end if;
end $$;
revoke execute on function public.shop_order_apply(uuid, jsonb) from public, anon, authenticated;

-- 2. Hubungan pesanan dan tugas. Hanya ditulis lewat fungsi di bawah.
create table if not exists public.shop_order_tasks (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null references public.shop_orders (id) on delete cascade,
  task_id uuid not null references public.ws_tasks (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- Kode dari HP: menekan simpan dua kali tidak membuat tugas dobel.
  client_ref text,
  created_at timestamptz not null default now()
);
create unique index if not exists shop_order_tasks_ref_idx on public.shop_order_tasks (order_id, client_ref) where client_ref is not null;
create index if not exists shop_order_tasks_task_idx on public.shop_order_tasks (task_id);
create index if not exists shop_order_tasks_shop_idx on public.shop_order_tasks (shop_id, created_at desc);
alter table public.shop_order_tasks enable row level security;
drop policy if exists shop_order_tasks_select on public.shop_order_tasks;
create policy shop_order_tasks_select on public.shop_order_tasks for select using (public.shop_can(shop_id, 'kasir') or public.shop_can(shop_id, 'laporan') or public.shop_can(shop_id, 'acc'));
revoke all on public.shop_order_tasks from public, anon, authenticated;
grant select on public.shop_order_tasks to authenticated;
grant all on public.shop_order_tasks to service_role;

-- 3. Aktivitas mana saja yang boleh menerima pesanan dari bisnis ini, untuk orang yang sedang masuk.
--    Pengelola Aktivitas: miliknya. Kasir: yang dihubungkan pemilik bisnis, selama pemilik bisnis mengelola Aktivitas itu.
create or replace function public.shop_task_ws_ok(p_shop uuid, p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspaces w where w.id = p_ws and not coalesce(w.archived, false)) and public.ws_owner_active(p_ws) and (
    public.ws_is_manager(p_ws)
    or exists (
      select 1 from public.shops s join public.workspace_members m on m.workspace_id = p_ws and m.user_id = s.owner_id and m.status = 'active'
      where s.id = p_shop and (m.role = 'owner' or (m.role = 'admin' and public.ws_admin_ok(p_ws, s.owner_id)))
        and (s.workspace_id = p_ws or exists (select 1 from public.shop_links l where l.shop_id = s.id and l.kind = 'activity' and l.ref_id = p_ws))));
$$;
revoke execute on function public.shop_task_ws_ok(uuid, uuid) from public, anon, authenticated;

-- 4. Isi pilihan di form: Aktivitas, tahapan, orang, tugas berjalan, template checklist.
create or replace function public.shop_order_task_options(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o public.shop_orders; s public.shops;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not public.shop_work_ok(o.shop_id, 'kasir') then raise exception 'Pesanan tidak ditemukan'; end if;
  select * into s from public.shops where id = o.shop_id;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', w.id, 'name', w.name, 'icon', w.icon, 'kind', w.kind, 'act_type', w.act_type, 'level_label', w.level_label, 'acc', w.approval = 'some',
      'sections', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.sort, x.created_at) from public.ws_sections x where x.workspace_id = w.id and not x.archived), '[]'::jsonb),
      'people', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(nullif(btrim(p.full_name), ''), p.username, 'Anggota'), 'pending', m.status = 'invited') order by m.status, p.full_name)
        from public.workspace_members m join public.profiles p on p.id = m.user_id where m.workspace_id = w.id and m.status in ('active', 'invited')), '[]'::jsonb),
      -- Bukan anggota Aktivitas: hanya melihat tugas yang memang berasal dari pesanan bisnis ini.
      'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'section_id', t.section_id, 'due', t.due_date)) from (
        select t.id, t.title, t.section_id, t.due_date from public.ws_tasks t
        where t.workspace_id = w.id and t.status = 'open' and not coalesce(t.archived, false) and t.repeat_id is null
          and (public.ws_is_manager(w.id) or exists (select 1 from public.shop_order_tasks ot where ot.task_id = t.id and ot.shop_id = s.id))
        order by t.created_at desc limit 60) t), '[]'::jsonb),
      'templates', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'items', q.data -> 'items')) from (
        select q.id, q.name, q.data from public.ws_templates q
        where q.kind = 'checklist' and (q.workspace_id = w.id or q.owner_id = auth.uid()) order by q.uses desc, q.created_at desc limit 50) q), '[]'::jsonb)
    ) order by w.linked desc, w.name)
    from (
      select w.*, (w.id is not distinct from s.workspace_id or exists (select 1 from public.shop_links l where l.shop_id = s.id and l.kind = 'activity' and l.ref_id = w.id)) as linked
      from public.workspaces w
      where (w.id = s.workspace_id or w.id in (select l.ref_id from public.shop_links l where l.shop_id = s.id and l.kind = 'activity')
        or w.id in (select m.workspace_id from public.workspace_members m where m.user_id = auth.uid() and m.status = 'active' and m.role in ('owner', 'admin')))
        and public.shop_task_ws_ok(s.id, w.id)
    ) w), '[]'::jsonb);
end $$;
revoke execute on function public.shop_order_task_options(uuid) from public, anon;
grant execute on function public.shop_order_task_options(uuid) to authenticated;

-- 5. Simpan. p = { ref, ws, task (tugas yang sudah ada) | section, title, description, assignee, helpers[], plan, due, important, acc, items: [teks poin], template }.
create or replace function public.shop_order_task_add(p_order uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; w public.workspaces; t public.ws_tasks; v_ws uuid := nullif(p ->> 'ws', '')::uuid; v_task uuid := nullif(p ->> 'task', '')::uuid; v_section uuid := nullif(p ->> 'section', '')::uuid;
  v_who uuid := nullif(p ->> 'assignee', '')::uuid; v_plan date := coalesce(nullif(p ->> 'plan', '')::date, (now() at time zone 'Asia/Jakarta')::date); v_due date := nullif(p ->> 'due', '')::date;
  v_title text := left(btrim(coalesce(p ->> 'title', '')), 160); v_ref text := left(nullif(btrim(coalesce(p ->> 'ref', '')), ''), 60); v_help uuid[]; v_sort int; v_n int := 0; line text; u uuid; v_new boolean := v_task is null; v_items jsonb := case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end;
begin
  select * into o from public.shop_orders where id = p_order for update;
  if o.id is null or not public.shop_work_ok(o.shop_id, 'kasir') then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_ref is not null then
    select x.task_id, x.workspace_id into v_task, v_ws from public.shop_order_tasks x where x.order_id = o.id and x.client_ref = v_ref;
    if found then return jsonb_build_object('task', v_task, 'ws', v_ws, 'dup', true); end if;
    v_task := nullif(p ->> 'task', '')::uuid; v_ws := nullif(p ->> 'ws', '')::uuid;
  end if;
  if o.status = 'cancel' then raise exception 'Pesanan ini sudah dibatalkan'; end if;
  if v_ws is null or not coalesce(public.shop_task_ws_ok(o.shop_id, v_ws), false) then raise exception 'Aktivitas ini belum terhubung ke bisnis. Minta pemilik menghubungkannya di Bisnisku > Terhubung.'; end if;
  if jsonb_array_length(v_items) > 200 then raise exception 'Terlalu banyak poin. Paling banyak 200.'; end if;
  select * into w from public.workspaces where id = v_ws;
  if v_new then
    if v_title = '' then raise exception 'Tulis judul tugasnya'; end if;
    if v_who is null or not exists (select 1 from public.workspace_members m where m.workspace_id = v_ws and m.user_id = v_who and m.status in ('active', 'invited')) then raise exception 'Pilih siapa yang mengerjakan'; end if;
    if v_due is null then raise exception 'Isi deadline tugasnya'; end if;
    if v_due < v_plan then raise exception 'Deadline tidak boleh sebelum tanggal mulai dikerjakan'; end if;
    if v_section is null and exists (select 1 from public.ws_sections x where x.workspace_id = v_ws and not x.archived) then raise exception 'Pilih kartunya dulu'; end if;
    if v_section is not null and not exists (select 1 from public.ws_sections x where x.id = v_section and x.workspace_id = v_ws and not x.archived) then raise exception 'Kartu itu sudah tidak ada. Pilih lagi.'; end if;
    select coalesce(array_agg(distinct m.user_id), '{}') into v_help from public.workspace_members m
      where m.workspace_id = v_ws and m.status in ('active', 'invited') and m.user_id <> v_who
        and m.user_id::text in (select jsonb_array_elements_text(case when jsonb_typeof(p -> 'helpers') = 'array' then p -> 'helpers' else '[]'::jsonb end));
    insert into public.ws_tasks (workspace_id, title, description, assignee_id, created_by, plan_date, due_date, section_id, important, helpers, need_approval)
    values (v_ws, v_title, left(nullif(btrim(coalesce(p ->> 'description', '')), ''), 2000), v_who, auth.uid(), v_plan, v_due, v_section, coalesce((p ->> 'important')::boolean, false), v_help, coalesce((p ->> 'acc')::boolean, false))
    returning * into t;
  else
    select * into t from public.ws_tasks where id = v_task and workspace_id = v_ws and status = 'open' and not coalesce(archived, false) and repeat_id is null for update;
    if t.id is null or not (public.ws_is_manager(v_ws) or exists (select 1 from public.shop_order_tasks x where x.task_id = t.id and x.shop_id = o.shop_id)) then raise exception 'Tugas itu sudah selesai atau dihapus. Pilih tugas lain.'; end if;
    if jsonb_array_length(v_items) = 0 then raise exception 'Isi minimal satu poin'; end if;
    -- Poin dari pesanan ini dikelompokkan di bawah judulnya sendiri.
    v_items := jsonb_build_array(left('# #' || o.code || ' · ' || o.buyer_name, 160)) || v_items;
    v_who := t.assignee_id; v_help := t.helpers;
  end if;
  select coalesce(max(i.sort) + 1, 0) into v_sort from public.ws_task_items i where i.task_id = t.id;
  for line in select btrim(x) from jsonb_array_elements_text(v_items) x loop
    if coalesce(line, '') = '' then continue; end if;
    insert into public.ws_task_items (task_id, workspace_id, title, sort) values (t.id, v_ws, left(line, 160), v_sort + v_n);
    v_n := v_n + 1;
  end loop;
  insert into public.shop_order_tasks (shop_id, order_id, task_id, workspace_id, created_by, client_ref) values (o.shop_id, o.id, t.id, v_ws, auth.uid(), v_ref);
  update public.ws_templates set uses = uses + 1 where id::text = p ->> 'template' and kind = 'checklist' and (workspace_id = v_ws or owner_id = auth.uid());
  for u in select distinct x from unnest(array_append(coalesce(v_help, '{}'), v_who)) x where x is not null and x <> auth.uid() loop
    perform public.biz_alert(o.shop_id, u, left(case when v_new then 'Tugas baru · ' else 'Poin baru · ' end || w.name, 120), left(t.title || case when v_new then '' else ': pesanan #' || o.code || ' ' || o.buyer_name end, 300), '/tim/' || v_ws || '/tugas/' || t.id);
  end loop;
  return jsonb_build_object('task', t.id, 'ws', v_ws);
end $$;
revoke execute on function public.shop_order_task_add(uuid, jsonb) from public, anon;
grant execute on function public.shop_order_task_add(uuid, jsonb) to authenticated;

-- 6. Tugas dari satu pesanan, untuk halaman Pesanan (kasir yang bukan anggota Aktivitas tetap tahu statusnya).
create or replace function public.shop_order_task_list(p_order uuid)
returns table (task_id uuid, workspace_id uuid, ws_name text, title text, status text, due_date date, who text, done int, total int, member boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.workspace_id, w.name, t.title, t.status, t.due_date, coalesce(nullif(btrim(p.full_name), ''), p.username),
    (select count(*)::int from public.ws_task_items i where i.task_id = t.id and not i.is_heading and i.done),
    (select count(*)::int from public.ws_task_items i where i.task_id = t.id and not i.is_heading), public.ws_is_member(t.workspace_id)
  from (select distinct x.task_id from public.shop_order_tasks x join public.shop_orders o on o.id = x.order_id
        where o.id = p_order and (public.shop_can(o.shop_id, 'kasir') or public.shop_can(o.shop_id, 'acc') or public.shop_can(o.shop_id, 'laporan'))) x
    join public.ws_tasks t on t.id = x.task_id join public.workspaces w on w.id = t.workspace_id left join public.profiles p on p.id = t.assignee_id
  order by t.created_at;
$$;
revoke execute on function public.shop_order_task_list(uuid) from public, anon;
grant execute on function public.shop_order_task_list(uuid) to authenticated;

-- 7. Pesanan di balik satu tugas, untuk halaman tugas. Tanpa harga dan nomor HP: anggota tim cukup tahu pesanannya.
create or replace function public.ws_task_orders(p_task uuid)
returns table (order_id uuid, shop_id uuid, shop_name text, code text, buyer_name text, status text, can_open boolean)
language sql stable security definer set search_path = '' as $$
  select distinct o.id, s.id, s.name, o.code, o.buyer_name, o.status, public.shop_can(s.id, 'kasir') or public.shop_can(s.id, 'acc')
  from public.shop_order_tasks x join public.ws_tasks t on t.id = x.task_id join public.shop_orders o on o.id = x.order_id join public.shops s on s.id = o.shop_id
  where x.task_id = p_task and public.ws_is_member(t.workspace_id);
$$;
revoke execute on function public.ws_task_orders(uuid) from public, anon;
grant execute on function public.ws_task_orders(uuid) to authenticated;

-- 8. Saling mengabari
create or replace function public.shop_order_task_done() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.status <> 'done' or old.status = 'done' then return new; end if;
  for r in select x.shop_id, x.created_by, count(distinct o.id) as n, min(o.id::text) as oid, string_agg(distinct '#' || o.code || ' ' || o.buyer_name, ', ') as names
    from public.shop_order_tasks x join public.shop_orders o on o.id = x.order_id
    where x.task_id = new.id and o.status <> 'cancel' and x.created_by is not null and x.created_by is distinct from auth.uid() group by 1, 2
  loop
    perform public.biz_alert(r.shop_id, r.created_by, 'Pekerjaan pesanan selesai ✓', left(new.title || '. Kabari pelanggannya: ' || r.names, 300), '/api/bisnis/pilih?id=' || r.shop_id || case when r.n = 1 then '&ke=pesanan-' || r.oid else '&ke=pesanan' end);
  end loop;
  return new;
exception when others then return new;
end $$;
revoke execute on function public.shop_order_task_done() from public, anon, authenticated;
drop trigger if exists shop_order_task_done on public.ws_tasks;
create trigger shop_order_task_done after update of status on public.ws_tasks for each row execute function public.shop_order_task_done();

create or replace function public.shop_order_task_cancel() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.status <> 'cancel' or old.status = 'cancel' then return new; end if;
  for r in select distinct t.id, t.workspace_id, t.title, t.assignee_id from public.shop_order_tasks x join public.ws_tasks t on t.id = x.task_id
    where x.order_id = new.id and t.status in ('open', 'review') and t.assignee_id is not null and t.assignee_id is distinct from auth.uid()
  loop
    perform public.biz_alert(new.shop_id, r.assignee_id, 'Pesanan #' || new.code || ' dibatalkan', left('Cek dulu sebelum lanjut mengerjakan: ' || r.title, 300), '/tim/' || r.workspace_id || '/tugas/' || r.id);
  end loop;
  return new;
exception when others then return new;
end $$;
revoke execute on function public.shop_order_task_cancel() from public, anon, authenticated;
drop trigger if exists shop_order_task_cancel on public.shop_orders;
create trigger shop_order_task_cancel after update of status on public.shop_orders for each row execute function public.shop_order_task_cancel();

notify pgrst, 'reload schema';
