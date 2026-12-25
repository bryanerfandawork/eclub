-- 136: Kasir jujur. Semua transaksi wajib tercatat, ubah / batal lewat ACC atasan, pelanggan wajib.
--   - Pilihan "Jangan catat ke Keuangan" dihapus. Uang yang kantongnya belum dihubungkan tetap tersimpan dan bisa dicatat menyusul.
--   - Mengubah atau membatalkan transaksi: kasir mengajukan dengan alasan, atasan (pemilik atau peran Atasan) menyetujui.
--   - Nama dan nomor HP pelanggan wajib di setiap penjualan kasir.
-- Butuh SQL 135. Aman dijalankan ulang.

-- =====================================================================
-- 1. Peran Atasan (acc): boleh ACC ubah / batal transaksi saat pemilik tidak di tempat
-- =====================================================================
alter table public.shop_operators drop constraint if exists shop_operators_roles_chk;
alter table public.shop_operators add constraint shop_operators_roles_chk
  check (roles <@ array['kasir', 'stok', 'laporan', 'gaji', 'acc']::text[] and cardinality(roles) between 1 and 5);

create or replace function public.shop_operator_set(p_shop uuid, p_username text, p_roles text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare s public.shops; v uuid; v_name text; r text[];
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid();
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Operator bisnis khusus pemilik Plus'; end if;
  select array_agg(distinct x) into r from unnest(coalesce(p_roles, '{}')) x where x in ('kasir', 'stok', 'laporan', 'gaji', 'acc');
  if r is null then raise exception 'Pilih minimal satu peran'; end if;
  select id, full_name into v, v_name from public.profiles where lower(username) = lower(ltrim(btrim(coalesce(p_username, '')), '@'));
  if v is null then raise exception 'Username tidak ditemukan'; end if;
  if v = s.owner_id then raise exception 'Itu akun Anda sendiri'; end if;
  insert into public.shop_operators (shop_id, user_id, owner_id, roles) values (s.id, v, s.owner_id, r)
  on conflict (shop_id, user_id) do update set roles = excluded.roles;
  insert into public.notifications (user_id, title, body, url)
  values (v, 'Anda jadi operator ' || s.name, 'Peran: ' || replace(array_to_string(r, ', '), 'acc', 'atasan') || '. Buka Bisnisku untuk mulai.', '/api/bisnis/pilih?id=' || s.id);
  return coalesce(v_name, 'Operator');
end $$;
revoke execute on function public.shop_operator_set(uuid, text, text[]) from public, anon;
grant execute on function public.shop_operator_set(uuid, text, text[]) to authenticated;

-- Atasan ikut melihat pesanan & pembayaran yang harus ia setujui.
drop policy if exists shop_orders_select_acc on public.shop_orders;
create policy shop_orders_select_acc on public.shop_orders for select using (public.shop_can(shop_id, 'acc'));
drop policy if exists shop_payments_select_acc on public.shop_payments;
create policy shop_payments_select_acc on public.shop_payments for select using (public.shop_can(shop_id, 'acc'));
drop policy if exists shop_pay_methods_select_acc on public.shop_pay_methods;
create policy shop_pay_methods_select_acc on public.shop_pay_methods for select using (public.shop_can(shop_id, 'acc'));

-- =====================================================================
-- 2. Permintaan ubah / batal, sekaligus jejak semua perubahan
-- =====================================================================
create table if not exists public.shop_order_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid references public.shop_orders (id) on delete set null,
  code text not null,
  kind text not null check (kind in ('edit', 'void')),
  reason text not null check (char_length(reason) between 3 and 300),
  -- Isi transaksi sebelum dan sesudah: items, total, pays.
  before jsonb not null,
  after jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  by_user uuid references auth.users (id) on delete set null,
  by_name text,
  decided_by uuid references auth.users (id) on delete set null,
  decided_name text,
  reply text check (reply is null or char_length(reply) <= 300),
  reminded int not null default 0,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists shop_order_requests_one on public.shop_order_requests (order_id) where status = 'pending';
create index if not exists shop_order_requests_shop_idx on public.shop_order_requests (shop_id, created_at desc);
create index if not exists shop_order_requests_wait_idx on public.shop_order_requests (created_at) where status = 'pending';
alter table public.shop_order_requests enable row level security;
drop policy if exists shop_order_requests_select on public.shop_order_requests;
create policy shop_order_requests_select on public.shop_order_requests for select using (
  owner_id = auth.uid() or by_user = auth.uid() or public.shop_can(shop_id, 'acc') or public.shop_can(shop_id, 'kasir') or public.shop_can(shop_id, 'laporan'));
revoke all on public.shop_order_requests from anon, authenticated;
grant select on public.shop_order_requests to authenticated;
grant all on public.shop_order_requests to service_role;

-- =====================================================================
-- 3. Penjaga: operator tidak bisa menyelesaikan / membatalkan / mengembalikan stok di luar jalurnya
-- =====================================================================
create or replace function public.shop_order_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_team boolean; v_in boolean := coalesce(current_setting('eclub.pos', true), '') = '1';
begin
  -- Pemulihan backup / cron: tidak ada yang sedang masuk, biarkan apa adanya.
  if v_uid is null then return new; end if;
  if tg_op = 'UPDATE' then
    new.shop_id := old.shop_id; new.owner_id := old.owner_id; new.client_ref := old.client_ref;
    if not v_in and old.owner_id <> v_uid and new.status <> old.status and old.status <> 'done' and new.status in ('done', 'cancel')
      and exists (select 1 from public.shop_operators op where op.shop_id = old.shop_id and op.user_id = v_uid) then
      -- Selesai harus lewat pembayaran, batal harus lewat ACC atasan (SQL 136).
      raise exception '%', case new.status when 'done' then 'Selesaikan pesanan lewat tombol Tandai selesai supaya uangnya tercatat' else 'Pembatalan harus disetujui atasan. Pakai tombol Minta batal.' end;
    end if;
    if not v_in and old.status = 'done' and old.owner_id <> v_uid then
      -- Operator tidak bisa mengubah nilai atau membatalkan penjualan yang sudah selesai.
      new.status := old.status; new.done_at := old.done_at; new.channel := old.channel;
      new.subtotal := old.subtotal; new.discount := old.discount; new.extra_discount := old.extra_discount; new.discount_pct := old.discount_pct; new.total := old.total; new.paid := old.paid;
      if old.stock_done then new.items := old.items; new.cost_total := old.cost_total; end if;
    end if;
    if not (new.status = 'done' and old.status <> 'done') then
      new.cashier_id := old.cashier_id; new.cashier_name := old.cashier_name; new.shift_id := old.shift_id; new.shift_name := old.shift_name;
      return new;
    end if;
  elsif not v_in and new.owner_id = v_uid and new.created_at < now() - interval '5 minutes' then
    -- Pemilik memulihkan backup: baris lama tetap memakai nama kasir aslinya.
    return new;
  else
    new.cashier_id := null; new.cashier_name := null; new.shift_id := null; new.shift_name := null;
    if not v_in then new.client_ref := null; end if;
  end if;
  -- Pembeli dari etalase bukan kasir.
  v_team := new.owner_id = v_uid or exists (select 1 from public.shop_operators o where o.shop_id = new.shop_id and o.user_id = v_uid);
  if not v_team or (tg_op = 'INSERT' and new.channel = 'online' and not v_in) then return new; end if;
  new.cashier_id := v_uid;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Kasir'), 60) into new.cashier_name from public.profiles where id = v_uid;
  select x.id, x.plan_name into new.shift_id, new.shift_name from public.shop_shifts x where x.user_id = v_uid and x.shop_id = new.shop_id and x.ended_at is null;
  return new;
end $$;

create or replace function public.shop_stock_back(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; m record;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not (o.owner_id = auth.uid() or public.shop_can(o.shop_id, 'kasir')) or not o.stock_done then return; end if;
  if o.status = 'done' and o.owner_id <> auth.uid() and coalesce(current_setting('eclub.pos', true), '') <> '1' then raise exception 'Mengembalikan stok penjualan selesai harus lewat ACC atasan'; end if;
  for m in select product_id, sum(qty) as q, max(unit_cost) as c from public.shop_stock_moves where order_id = o.id and kind in ('sale', 'cancel') group by product_id loop
    if m.product_id is not null and m.q <> 0 then
      update public.shop_products set stock = stock - m.q where id = m.product_id;
      insert into public.shop_stock_moves (shop_id, owner_id, product_id, kind, qty, unit_cost, total, order_id, note)
      values (o.shop_id, o.owner_id, m.product_id, 'cancel', -m.q, m.c, m.c * -m.q, o.id, 'Batal #' || o.code);
    end if;
  end loop;
  update public.shop_orders set stock_done = false where id = o.id;
end $$;
grant execute on function public.shop_stock_back(uuid) to authenticated;

-- Jalan kasir lama (sebelum SQL 135) bisa menyimpan penjualan tanpa uangnya. Ditutup.
do $$ declare r record; begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'pos_checkout' loop
    execute 'revoke execute on function ' || r.f || ' from public, anon, authenticated';
  end loop;
end $$;

-- =====================================================================
-- 4. Pembayaran & penjualan
-- =====================================================================
create or replace function public.shop_pays_save(p_order uuid, p_pays jsonb, p_expect bigint, p_stage text, p_debt uuid, p_record boolean, p_date date) returns bigint
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; s public.shops; it jsonb; m public.shop_pay_methods; a bigint; v_sum bigint := 0; v_miss bigint := 0; v_pocket uuid; v_tx uuid; v_shift uuid; v_name text; v_note text; v_names text; v_first uuid; v_fpocket uuid; v_by uuid; v_told boolean;
begin
  select * into o from public.shop_orders where id = p_order;
  select * into s from public.shops where id = o.shop_id;
  if jsonb_typeof(p_pays) is distinct from 'array' or jsonb_array_length(p_pays) = 0 then raise exception 'Pilih cara bayarnya dulu'; end if;
  if jsonb_array_length(p_pays) > 5 then raise exception 'Paling banyak 5 cara bayar sekaligus'; end if;
  if p_stage = 'settle' or o.cashier_id is null then
    v_by := auth.uid();
    select x.id into v_shift from public.shop_shifts x where x.user_id = v_by and x.shop_id = s.id and x.ended_at is null;
    select left(coalesce(nullif(btrim(full_name), ''), username, 'Kasir'), 60) into v_name from public.profiles where id = v_by;
  else
    -- Uang penjualan selalu milik kasir dan shift yang melayani, juga saat atasan yang menyetujui perubahannya.
    v_by := o.cashier_id; v_name := o.cashier_name; v_shift := o.shift_id;
  end if;
  select string_agg(public.biz_qty((i ->> 'qty')::numeric) || 'x ' || (i ->> 'name'), ', ') into v_names from jsonb_array_elements(o.items) i;
  select exists (select 1 from public.shop_payments q where q.shop_id = s.id and q.tx_id is null and q.created_at > now() - interval '1 day') into v_told;
  for it in select * from jsonb_array_elements(p_pays) loop
    select * into m from public.shop_pay_methods where id = (it ->> 'method')::uuid and shop_id = s.id and active;
    if m.id is null then raise exception 'Cara bayar tidak ditemukan. Muat ulang halaman Kasir.'; end if;
    a := coalesce((it ->> 'amount')::bigint, 0);
    if a <= 0 then raise exception 'Isi nominal untuk %', m.name; end if;
    v_sum := v_sum + a;
    v_pocket := coalesce(m.pocket_id, s.pocket_id);
    if s.owner_id = auth.uid() and coalesce(it ->> 'pocket', '') <> '' then
      v_pocket := (it ->> 'pocket')::uuid;
      if not public.fin_can_pocket(v_pocket) then raise exception 'Kantong tidak ditemukan. Pilih lagi.'; end if;
    end if;
    v_tx := null;
    v_note := left(case p_stage when 'down' then 'Uang muka ' when 'settle' then 'Pelunasan ' else '' end || case when o.channel = 'pos' then 'Kasir #' else 'Pesanan #' end || o.code
      || case when p_stage = 'sale' and o.channel = 'pos' then '' else ' · ' || o.buyer_name end || ' (' || m.name || coalesce(', ' || split_part(v_name, ' ', 1), '') || '): ' || coalesce(v_names, ''), 200);
    -- p_record sengaja diabaikan (SQL 136): semua penjualan wajib dicatat.
    v_tx := public.shop_money_in(s.id, v_pocket, a, v_note, p_date, p_debt);
    -- Uang muka & pelunasan wajib punya kantong, supaya sisa piutangnya benar.
    if v_tx is null and p_debt is not null then raise exception 'Cara bayar % belum terhubung ke kantong. Minta pemilik mengaturnya di Kasir > Pengaturan.', m.name; end if;
    if v_tx is null then v_miss := v_miss + a; end if;
    if v_first is null and v_tx is not null then v_first := v_tx; v_fpocket := v_pocket; end if;
    insert into public.shop_payments (shop_id, order_id, shift_id, method_id, method_name, method_kind, amount, stage, tx_id, by_user, by_name)
    values (s.id, o.id, v_shift, m.id, m.name, m.kind, a, p_stage, v_tx, v_by, v_name);
  end loop;
  if v_sum <> p_expect then raise exception 'Jumlah pembayaran % belum sama dengan %', public.biz_rp(v_sum), public.biz_rp(p_expect); end if;
  if p_stage = 'sale' and v_first is not null then update public.shop_orders set tx_id = v_first, pocket_id = v_fpocket where id = o.id; end if;
  -- Kantong belum dihubungkan: uangnya tetap tersimpan di sini, dan pemilik dikabari (paling sering sekali sehari).
  if v_miss > 0 and not v_told and s.owner_id is distinct from auth.uid() then
    perform public.biz_alert(s.id, s.owner_id, 'Ada penjualan yang belum masuk Keuangan', s.name || ': ' || public.biz_rp(v_miss) || ' dari #' || o.code || '. Hubungkan cara bayarnya ke kantong, lalu tekan Catat sekarang.', '/api/bisnis/pilih?id=' || s.id || '&ke=bayar');
  end if;
  return v_miss;
end $$;
revoke execute on function public.shop_pays_save(uuid, jsonb, bigint, text, uuid, boolean, date) from public, anon, authenticated;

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
    lines := lines || jsonb_build_object('id', pr.id, 'name', left(coalesce(pr.name, nullif(btrim(it ->> 'name'), ''), 'Item'), 80), 'price', price, 'qty', q, 'cost', c);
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

-- Catat menyusul: uang penjualan yang tadinya belum punya kantong masuk ke Keuangan memakai tanggal aslinya.
create or replace function public.shop_money_catchup(p_shop uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.shops; r record; v_tx uuid; v_n int := 0; v_sum bigint := 0; v_left bigint := 0;
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid() for update;
  if s.id is null then raise exception 'Hanya pemilik yang bisa mencatatnya ke Keuangan'; end if;
  for r in select p.*, o.code, o.channel, o.buyer_name, m.pocket_id from public.shop_payments p join public.shop_orders o on o.id = p.order_id left join public.shop_pay_methods m on m.id = p.method_id
    where p.shop_id = s.id and p.tx_id is null and p.stage = 'sale' and o.status = 'done' order by p.created_at limit 500 for update of p
  loop
    v_tx := public.shop_money_in(s.id, coalesce(r.pocket_id, s.pocket_id), r.amount, left(case when r.channel = 'pos' then 'Kasir #' else 'Pesanan #' end || r.code || ' · ' || r.buyer_name || ' (' || r.method_name || coalesce(', ' || split_part(r.by_name, ' ', 1), '') || ')', 200), (r.created_at at time zone public.shop_tz(s.id))::date, null);
    if v_tx is null then v_left := v_left + r.amount; continue; end if;
    update public.shop_payments set tx_id = v_tx where id = r.id;
    update public.shop_orders set tx_id = v_tx, pocket_id = coalesce(r.pocket_id, s.pocket_id) where id = r.order_id and tx_id is null;
    v_n := v_n + 1; v_sum := v_sum + r.amount;
  end loop;
  return jsonb_build_object('n', v_n, 'amount', v_sum, 'left', v_left);
end $$;
revoke execute on function public.shop_money_catchup(uuid) from public, anon;
grant execute on function public.shop_money_catchup(uuid) to authenticated;

-- =====================================================================
-- 5. Ubah & batal
-- =====================================================================
-- Isi transaksi untuk jejak sebelum / sesudah.
create or replace function public.shop_order_snap(p_order uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', o.status, 'items', o.items, 'extra', o.extra_discount, 'discount', o.discount, 'total', o.total, 'name', o.buyer_name, 'cashier', o.cashier_name, 'shift', o.shift_name, 'at', coalesce(o.done_at, o.created_at),
    'pays', coalesce((select jsonb_agg(jsonb_build_object('method', p.method_id, 'name', p.method_name, 'amount', p.amount) order by p.created_at) from public.shop_payments p where p.order_id = o.id), '[]'::jsonb))
  from public.shop_orders o where o.id = p_order;
$$;
revoke execute on function public.shop_order_snap(uuid) from public, anon, authenticated;

-- Hitungan shift yang sudah ditutup ikut dibetulkan (kecuali selisihnya sudah dicatat pemilik).
create or replace function public.shift_refresh(p_shift uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.shop_shifts; st jsonb;
begin
  select * into x from public.shop_shifts where id = p_shift;
  if x.id is null or x.ended_at is null or x.settled_at is not null then return; end if;
  st := public.shift_stats_raw(x.id);
  update public.shop_shifts set expected_cash = (st ->> 'expected')::bigint,
    summary = st || jsonb_build_object('diff', case when x.opening_cash is null or x.counted_cash is null then null else x.counted_cash - (st ->> 'expected')::bigint end) where id = x.id;
end $$;
revoke execute on function public.shift_refresh(uuid) from public, anon, authenticated;

-- Hapus catatan uang satu pesanan (dipakai saat batal dan sebelum uangnya dicatat ulang).
create or replace function public.shop_order_unpay(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders;
begin
  select * into o from public.shop_orders where id = p_order;
  delete from public.fin_transactions t using public.shop_payments p where p.order_id = o.id and p.tx_id is not null and (t.id = p.tx_id or t.link_id = p.tx_id);
  if o.tx_id is not null then delete from public.fin_transactions t where t.id = o.tx_id or t.link_id = o.tx_id; end if;
  delete from public.shop_payments where order_id = o.id;
end $$;
revoke execute on function public.shop_order_unpay(uuid) from public, anon, authenticated;

-- Jalankan perubahan yang sudah disetujui. p_after = null berarti batal.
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
      v_lines := v_lines || jsonb_build_object('id', it ->> 'id', 'name', left(coalesce(nullif(btrim(it ->> 'name'), ''), 'Item'), 80), 'price', v_price, 'qty', q, 'cost', v_cost);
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

-- Atasan untuk satu pesanan: pemilik, atau peran Atasan yang bukan kasir pesanan itu sendiri.
create or replace function public.shop_order_boss(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shop_orders o where o.id = p_order and (
    (o.owner_id = auth.uid() and public.shop_work_ok(o.shop_id, 'acc')) or (o.cashier_id is distinct from auth.uid() and public.shop_can(o.shop_id, 'acc') and o.owner_id <> auth.uid())));
$$;
revoke execute on function public.shop_order_boss(uuid) from public, anon;
grant execute on function public.shop_order_boss(uuid) to authenticated;

-- Ajukan perubahan. p = { kind: 'edit' | 'void', reason, items, extra, pays }.
-- Atasan yang mengajukan: langsung berlaku, tetap tersimpan di jejak. Mengembalikan 'approved' atau 'pending'.
create or replace function public.shop_order_ask(p_order uuid, p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; s public.shops; v_boss boolean; v_kind text := coalesce(p ->> 'kind', ''); v_reason text := left(btrim(coalesce(p ->> 'reason', '')), 300); v_after jsonb; v_id uuid; v_name text; u uuid; v_pays bigint; v_tot bigint; v_sub bigint;
begin
  select * into o from public.shop_orders where id = p_order for update;
  if o.id is null then raise exception 'Transaksi tidak ditemukan'; end if;
  v_boss := public.shop_order_boss(o.id);
  if not (v_boss or public.shop_work_ok(o.shop_id, 'kasir')) then raise exception 'Transaksi tidak ditemukan'; end if;
  if v_kind not in ('edit', 'void') then raise exception 'Pilih ubah atau batalkan'; end if;
  if char_length(v_reason) < 3 then raise exception 'Tulis alasannya supaya jelas'; end if;
  if o.status = 'cancel' then raise exception 'Transaksi ini sudah dibatalkan'; end if;
  if exists (select 1 from public.shop_order_requests r where r.order_id = o.id and r.status = 'pending') then raise exception 'Masih ada permintaan yang menunggu ACC untuk transaksi ini'; end if;
  select * into s from public.shops where id = o.shop_id;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Kasir'), 60) into v_name from public.profiles where id = auth.uid();
  if v_kind = 'edit' then
    if o.status <> 'done' then raise exception 'Pesanan yang belum selesai bisa langsung diubah isinya'; end if;
    if exists (select 1 from public.fin_book_debts d where d.order_id = o.id) then raise exception 'Transaksi bayar nanti / DP tidak bisa diubah. Batalkan, lalu buat yang baru.'; end if;
    if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') not between 1 and 100 then raise exception 'Isi transaksi tidak boleh kosong. Kalau batal semua, pilih Batalkan.'; end if;
    select coalesce(sum(round(greatest(0, (x ->> 'price')::bigint) * greatest(0.01, (x ->> 'qty')::numeric))), 0) into v_sub from jsonb_array_elements(p -> 'items') x;
    v_tot := v_sub - floor(v_sub * coalesce(o.discount_pct, 0) / 100);
    v_tot := v_tot - least(greatest(0, coalesce((p ->> 'extra')::bigint, 0)), v_tot);
    select coalesce(sum((x ->> 'amount')::bigint), 0) into v_pays from jsonb_array_elements(case when jsonb_typeof(p -> 'pays') = 'array' then p -> 'pays' else '[]'::jsonb end) x;
    if v_pays <> v_tot then raise exception 'Jumlah pembayaran % belum sama dengan %', public.biz_rp(v_pays), public.biz_rp(v_tot); end if;
    v_after := jsonb_build_object('items', p -> 'items', 'extra', coalesce((p ->> 'extra')::bigint, 0), 'total', v_tot,
      'pays', coalesce((select jsonb_agg(jsonb_build_object('method', m.id, 'name', m.name, 'amount', (x ->> 'amount')::bigint)) from jsonb_array_elements(case when jsonb_typeof(p -> 'pays') = 'array' then p -> 'pays' else '[]'::jsonb end) x join public.shop_pay_methods m on m.id::text = x ->> 'method' and m.shop_id = s.id), '[]'::jsonb));
  end if;
  insert into public.shop_order_requests (shop_id, owner_id, order_id, code, kind, reason, before, after, by_user, by_name, status, decided_by, decided_name, decided_at)
  values (s.id, s.owner_id, o.id, o.code, v_kind, v_reason, public.shop_order_snap(o.id), v_after, auth.uid(), v_name, case when v_boss then 'approved' else 'pending' end,
    case when v_boss then auth.uid() end, case when v_boss then v_name end, case when v_boss then now() end) returning id into v_id;
  if v_boss then
    perform public.shop_order_apply(o.id, v_after);
    if s.owner_id <> auth.uid() then perform public.biz_alert(s.id, s.owner_id, v_name || case v_kind when 'void' then ' membatalkan #' else ' mengubah #' end || o.code, public.biz_rp(o.total) || case when v_after is not null then ' menjadi ' || public.biz_rp(v_tot) else '' end || '. Alasan: ' || v_reason, '/api/bisnis/pilih?id=' || s.id || '&ke=pesanan-' || o.id); end if;
    return 'approved';
  end if;
  for u in select s.owner_id union select op.user_id from public.shop_operators op where op.shop_id = s.id and 'acc' = any (op.roles) and op.user_id <> auth.uid() and op.user_id is distinct from o.cashier_id loop
    perform public.biz_alert(s.id, u, v_name || case v_kind when 'void' then ' minta batal #' else ' minta ubah #' end || o.code, public.biz_rp(o.total) || case when v_after is not null then ' menjadi ' || public.biz_rp(v_tot) else '' end || '. Alasan: ' || v_reason, '/api/bisnis/pilih?id=' || s.id || '&ke=acc');
  end loop;
  return 'pending';
end $$;
revoke execute on function public.shop_order_ask(uuid, jsonb) from public, anon;
grant execute on function public.shop_order_ask(uuid, jsonb) to authenticated;

create or replace function public.shop_order_decide(p_req uuid, p_ok boolean, p_reply text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.shop_order_requests; v_name text; v_reply text := left(nullif(btrim(coalesce(p_reply, '')), ''), 300);
begin
  select * into r from public.shop_order_requests where id = p_req for update;
  if r.id is null or r.order_id is null or not public.shop_order_boss(r.order_id) or r.by_user = auth.uid() then raise exception 'Hanya atasan yang bisa memutuskan permintaan ini'; end if;
  if r.status <> 'pending' then raise exception 'Permintaan ini sudah diputuskan'; end if;
  if not coalesce(p_ok, false) and v_reply is null then raise exception 'Tulis alasan penolakannya'; end if;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Atasan'), 60) into v_name from public.profiles where id = auth.uid();
  if p_ok then perform public.shop_order_apply(r.order_id, r.after); end if;
  update public.shop_order_requests set status = case when p_ok then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_name = v_name, decided_at = now(), reply = v_reply where id = r.id;
  perform public.biz_alert(r.shop_id, r.by_user, case when p_ok then 'Disetujui: ' else 'Ditolak: ' end || case r.kind when 'void' then 'batal #' else 'ubah #' end || r.code, v_name || case when p_ok then ' sudah menyetujui. Stok dan uangnya ikut dibetulkan.' else ' menolak.' end || coalesce(' ' || v_reply, ''), '/api/bisnis/pilih?id=' || r.shop_id || '&ke=pesanan-' || r.order_id);
end $$;
revoke execute on function public.shop_order_decide(uuid, boolean, text) from public, anon;
grant execute on function public.shop_order_decide(uuid, boolean, text) to authenticated;

-- Tombol batal lama milik pemilik: tetap jalan, dan sekarang ikut tercatat di jejak.
create or replace function public.shop_order_void(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.shop_orders where id = p_order and owner_id = auth.uid()) then raise exception 'Hanya pemilik yang bisa membatalkan penjualan selesai'; end if;
  perform public.shop_order_ask(p_order, jsonb_build_object('kind', 'void', 'reason', 'Dibatalkan pemilik'));
end $$;

-- =====================================================================
-- 6. Pengingat ACC: 2 jam, 1 hari, 3 hari (dipanggil tiap 5 menit oleh /api/cron/acara)
-- =====================================================================
create or replace function public.shop_request_tick() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; u uuid; v_step int; v_n int := 0;
begin
  for r in select q.*, s.name as shop_name, o.cashier_id from public.shop_order_requests q join public.shops s on s.id = q.shop_id join public.shop_orders o on o.id = q.order_id
    where q.status = 'pending' and q.reminded < 3 and q.created_at < now() - interval '2 hours' for update of q skip locked
  loop
    v_step := case when r.created_at < now() - interval '3 days' then 3 when r.created_at < now() - interval '1 day' then 2 else 1 end;
    if v_step <= r.reminded then continue; end if;
    update public.shop_order_requests set reminded = v_step where id = r.id;
    for u in select r.owner_id union select op.user_id from public.shop_operators op where op.shop_id = r.shop_id and 'acc' = any (op.roles) and op.user_id is distinct from r.by_user and op.user_id is distinct from r.cashier_id loop
      perform public.biz_alert(r.shop_id, u, 'Menunggu ACC Anda: #' || r.code, coalesce(r.by_name, 'Kasir') || case r.kind when 'void' then ' minta membatalkan' else ' minta mengubah' end || ' transaksi di ' || r.shop_name || '. Alasan: ' || r.reason, '/api/bisnis/pilih?id=' || r.shop_id || '&ke=acc');
    end loop;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke execute on function public.shop_request_tick() from public, anon, authenticated;
grant execute on function public.shop_request_tick() to service_role;

notify pgrst, 'reload schema';
