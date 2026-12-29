-- =====================================================================
-- 155 · Paket per produk, ukuran dipilih saat dijual (Ridha, 29 Des 2026)
--
--   * Isi paket boleh produk bervarian (induknya). Ukuran atau variannya dipilih pembeli di toko online atau kasir saat paket dijual.
--   * Yang berkurang adalah stok ukuran yang dipilih. Dibatalkan atau diubah -> stok ukuran itu kembali.
--   * Pilihan dikirim di items[].pick = [{"id": "<id varian>", "qty": 1}], lalu diperiksa dan disimpan sebagai items[].parts.
--   * Sisa paket = jumlah stok semua ukuran dibagi isi per paket, diambil yang paling sedikit.
--   * Paket lama yang isinya sudah ukuran tertentu tetap berjalan seperti sebelumnya.
--   * Pembeli melihat pilihan dan sisa stoknya, tidak pernah melihat modalnya.
-- Butuh SQL 143 dan 144. Aman dijalankan ulang.
-- =====================================================================
do $$ begin
  if to_regprocedure('public.shop_item_note(text)') is null then raise exception 'Jalankan SQL 144_pesanan_jadi_tugas dulu, baru SQL ini'; end if;
end $$;

-- 1. Penjaga isi paket: sama dengan SQL 143, ditambah produk bervarian boleh jadi isi.
create or replace function public.shop_bundle_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare it jsonb; v_par uuid[] := '{}'; v_kids uuid[] := '{}'; c public.shop_products; q numeric; v_items jsonb := '[]'::jsonb; v_ids uuid[] := '{}'; v_sum numeric := 0;
begin
  if tg_op = 'UPDATE' and old.bundle = '[]'::jsonb and new.bundle <> '[]'::jsonb then raise exception 'Buat paket sebagai produk baru, jangan mengubah produk yang sudah ada'; end if;
  if tg_op = 'UPDATE' and old.bundle <> '[]'::jsonb and new.bundle = '[]'::jsonb then raise exception 'Paket minimal berisi 1 produk'; end if;
  if new.bundle = '[]'::jsonb then return new; end if;
  if new.has_variants or new.parent_id is not null then raise exception 'Paket tidak bisa punya varian. Buat satu paket untuk tiap pilihan.'; end if;
  if tg_op = 'UPDATE' and (new.stock <> 0 or new.track_stock) then raise exception 'Stok paket mengikuti isinya. Ubah stok produk di dalamnya.'; end if;
  new.track_stock := false; new.stock := 0; new.min_stock := 0; new.cost := 0; new.produced := false; new.reorder_qty := 0; new.recipe := '{}'::jsonb;
  -- Pemulihan backup: isinya mungkin baru dipulihkan sesudah baris ini.
  if coalesce(current_setting('eclub.restoring', true), '') = '1' then return new; end if;
  if tg_op = 'UPDATE' and new.bundle = old.bundle then return new; end if;
  if not public.shop_owner_active(new.owner_id) and not public.is_staff() then raise exception 'Paket produk khusus Plus & Pro AI'; end if;
  for it in select * from jsonb_array_elements(new.bundle) loop
    c := null;
    if coalesce(it ->> 'id', '') ~ '^[0-9a-f-]{36}$' then select * into c from public.shop_products where id = (it ->> 'id')::uuid and shop_id = new.shop_id; end if;
    if c.id is null then raise exception 'Ada isi paket yang sudah tidak ada. Pilih lagi isinya.'; end if;
    if c.bundle <> '[]'::jsonb then raise exception 'Paket tidak bisa berisi paket lain (%)', c.name; end if;
    if c.id = any (v_ids) then raise exception '% tertulis dua kali. Tambah jumlahnya saja.', c.name; end if;
    q := round(coalesce((it ->> 'qty')::numeric, 1), 2);
    if q <= 0 or q > 999 then raise exception 'Jumlah % di dalam paket belum benar', c.name; end if;
    if c.has_variants then
      -- Produk bervarian: ukurannya dipilih saat paket dijual, jadi jumlahnya harus bulat.
      if q <> trunc(q) then raise exception 'Jumlah % di dalam paket harus bulat, karena ukurannya dipilih saat dijual', c.name; end if;
      v_par := v_par || c.id;
    elsif c.parent_id is not null then v_kids := v_kids || c.parent_id;
    end if;
    if v_par && v_kids then raise exception '% sudah ada di paket ini. Pilih salah satu: ukurannya tetap, atau dipilih pembeli.', c.name; end if;
    v_ids := v_ids || c.id; v_sum := v_sum + q;
    v_items := v_items || jsonb_build_object('id', c.id, 'qty', q);
  end loop;
  if v_sum <= 1 then raise exception 'Paket minimal berisi 2 barang'; end if;
  new.bundle := v_items;
  return new;
end $$;

-- 2. Pilihan ukuran di satu baris pesanan
create or replace function public.shop_item_pick(p_item jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_item -> 'pick') = 'array' and jsonb_array_length(p_item -> 'pick') between 1 and 100 then jsonb_build_object('pick', p_item -> 'pick') else '{}'::jsonb end;
$$;
revoke execute on function public.shop_item_pick(jsonb) from public, anon, authenticated;

-- Baris pesanan yang sama: barangnya sama, dan untuk paket, ukurannya juga sama.
create or replace function public.shop_item_same(p_old jsonb, p_new jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select p_old ->> 'id' = p_new ->> 'id' and (jsonb_typeof(p_new -> 'pick') is distinct from 'array' or coalesce(p_old -> 'parts', '[]'::jsonb) @> (p_new -> 'pick'));
$$;
revoke execute on function public.shop_item_same(jsonb, jsonb) from public, anon, authenticated;

-- Isi paket untuk disalin ke pesanan. Kosong bila ada isi yang sudah dihapus. of = produk induk dari ukuran yang dipilih.
drop function if exists public.shop_bundle_parts(uuid);
create or replace function public.shop_bundle_parts(p_product uuid, p_pick jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare b public.shop_products; c public.shop_products; x jsonb; v_q numeric; v_got numeric; v_add jsonb; v_parts jsonb := '[]'::jsonb;
begin
  select * into b from public.shop_products where id = p_product;
  for x in select e from jsonb_array_elements(b.bundle) with ordinality t(e, n) order by n loop
    c := null;
    select * into c from public.shop_products where id = (x ->> 'id')::uuid and shop_id = b.shop_id and bundle = '[]'::jsonb;
    if c.id is null then return '[]'::jsonb; end if;
    v_q := (x ->> 'qty')::numeric;
    if not c.has_variants then
      v_parts := v_parts || jsonb_build_object('id', c.id, 'name', c.name, 'qty', v_q);
      continue;
    end if;
    select sum(g.q), jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'qty', g.q, 'of', c.id) order by g.sort, g.id) into v_got, v_add from (
      select v.id, v.name, v.sort, sum((k.e ->> 'qty')::numeric) as q
      from jsonb_array_elements(coalesce(p_pick, '[]'::jsonb)) k(e)
        join public.shop_products v on v.id::text = k.e ->> 'id' and v.parent_id = c.id and v.shop_id = b.shop_id and v.variant_on
      where (k.e ->> 'qty')::numeric > 0 group by v.id, v.name, v.sort
    ) g;
    if v_got is distinct from v_q then raise exception 'Pilih dulu % untuk % di %', lower(coalesce(c.options -> 0 ->> 'name', 'varian')), c.name, b.name; end if;
    v_parts := v_parts || v_add;
  end loop;
  return v_parts;
end $$;
revoke execute on function public.shop_bundle_parts(uuid, jsonb) from public, anon, authenticated;

-- 3. Pesanan menyimpan isi paket beserta ukuran yang dipilih: sama dengan SQL 143, ditambah pilihan ukuran.
create or replace function public.shop_order_bundle() returns trigger
language plpgsql security definer set search_path = '' as $$
declare it jsonb; v_want jsonb; v_old jsonb; v_parts jsonb; v_lines jsonb := '[]'::jsonb; v_any boolean := false; v_id uuid; v_name text;
begin
  if jsonb_typeof(new.items) is distinct from 'array' or coalesce(current_setting('eclub.restoring', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' and new.created_at < now() - interval '1 minute' then return new; end if;
  for it in select * from jsonb_array_elements(new.items) loop
    v_old := null;
    -- Ukuran yang dipilih. Baris yang disimpan ulang membawa parts lamanya; keduanya hanya dipakai untuk mencocokkan dan memilih, isinya tetap dari database.
    v_want := case when jsonb_typeof(it -> 'pick') = 'array' then it -> 'pick' when jsonb_typeof(it -> 'parts') = 'array' then it -> 'parts' end;
    it := it - 'pick';
    if tg_op = 'UPDATE' and jsonb_typeof(old.items) = 'array' and it ->> 'id' is not null then
      select x -> 'parts' into v_old from jsonb_array_elements(old.items) x where x ->> 'id' = it ->> 'id' and jsonb_typeof(x -> 'parts') = 'array' and (v_want is null or (x -> 'parts') @> v_want) limit 1;
    end if;
    if v_old is not null then
      v_any := true;
      it := it || jsonb_build_object('parts', v_old);
    else
      it := it - 'parts';
      v_id := null;
      if coalesce(it ->> 'id', '') ~ '^[0-9a-f-]{36}$' then select p.id into v_id from public.shop_products p where p.id = (it ->> 'id')::uuid and p.shop_id = new.shop_id and p.bundle <> '[]'::jsonb; end if;
      if v_id is not null then
        v_parts := public.shop_bundle_parts(v_id, v_want);
        if v_parts = '[]'::jsonb then raise exception 'Isi paket % berubah. Perbarui dulu isinya di halaman Produk.', it ->> 'name'; end if;
        v_any := true;
        -- Modal paket dihitung dari isinya saat stok dikurangi (shop_stock_out).
        it := (it - 'cost') || jsonb_build_object('parts', v_parts);
      end if;
    end if;
    v_lines := v_lines || it;
  end loop;
  new.items := v_lines;
  -- Pesanan dari etalase: isi paket harus cukup, dihitung bersama barang satuan di pesanan yang sama. Kasir tidak dibatasi (barangnya ada di depan mata).
  if v_any and tg_op = 'INSERT' and new.channel = 'online' and new.owner_id is distinct from auth.uid() and coalesce(current_setting('eclub.pos', true), '') <> '1' then
    select l.name into v_name from (
      select coalesce(b.e ->> 'id', i.e ->> 'id') as pid, i.e ->> 'name' as name, b.e is not null as pack,
        (i.e ->> 'qty')::numeric * coalesce((b.e ->> 'qty')::numeric, 1) as q
      from jsonb_array_elements(v_lines) i(e) left join lateral jsonb_array_elements(i.e -> 'parts') b(e) on true
    ) l join public.shop_products c on c.id::text = l.pid and c.shop_id = new.shop_id and c.track_stock
    where l.pack and c.stock < (select sum((i.e ->> 'qty')::numeric * coalesce((b.e ->> 'qty')::numeric, 1))
      from jsonb_array_elements(v_lines) i(e) left join lateral jsonb_array_elements(i.e -> 'parts') b(e) on true where coalesce(b.e ->> 'id', i.e ->> 'id') = l.pid)
    limit 1;
    if v_name is not null then raise exception 'Stok untuk % tidak cukup. Kurangi jumlahnya, ya.', v_name; end if;
  end if;
  return new;
end $$;

-- 4. Kasir, toko online, dan ubah transaksi: sama dengan SQL 144, ditambah pilihan ukuran.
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
    lines := lines || (jsonb_build_object('id', pr.id, 'name', left(coalesce(pr.name, nullif(btrim(it ->> 'name'), ''), 'Item'), 80), 'price', price, 'qty', q, 'cost', c) || public.shop_item_note(it ->> 'note') || public.shop_item_pick(it));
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
      lines := lines || (jsonb_build_object('id', pr.id, 'name', pr.name, 'price', pr.price, 'qty', q) || public.shop_item_note(it ->> 'note') || public.shop_item_pick(it));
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
      select coalesce((select (x ->> 'cost')::bigint from jsonb_array_elements(o.items) x where public.shop_item_same(x, it) limit 1), (select cost from public.shop_products where id::text = it ->> 'id' and shop_id = o.shop_id), 0) into v_cost;
      v_lines := v_lines || (jsonb_build_object('id', it ->> 'id', 'name', left(coalesce(nullif(btrim(it ->> 'name'), ''), 'Item'), 80), 'price', v_price, 'qty', q, 'cost', v_cost)
        || public.shop_item_note(case when it ? 'note' then it ->> 'note' else (select x ->> 'note' from jsonb_array_elements(o.items) x where public.shop_item_same(x, it) limit 1) end) || public.shop_item_pick(it));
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

-- 5. Etalase: sama dengan SQL 143, ditambah pilihan ukuran tiap isi. Modal tetap tidak ada (aturan SQL 140).
drop view if exists public.shop_products_public;
create view public.shop_products_public with (security_barrier = true) as
  select p.id, p.shop_id, p.name, p.description, p.price,
    case when p.bundle = '[]'::jsonb then p.compare_price when b.ok and b.normal > p.price then b.normal end as compare_price,
    p.price_max, p.unit, p.photos, p.available and (p.bundle = '[]'::jsonb or b.ok) as available, p.featured, p.sort,
    p.track_stock or coalesce(b.tracked, false) as track_stock, case when p.bundle = '[]'::jsonb then p.stock else coalesce(b.stock, 0) end as stock,
    p.online, p.section, p.parent_id, p.has_variants, p.options, p.ptype, p.variant_values, p.variant_on, p.created_at,
    case when b.ok then b.parts else '[]'::jsonb end as parts
  from public.shop_products p
  left join lateral (
    select count(c.id) = count(*) and bool_and(not coalesce(c.has_variants, false) or v.n > 0) as ok,
      coalesce(bool_or(case when c.has_variants then v.tracked else c.track_stock end), false) as tracked,
      greatest(0, min(floor((case when c.has_variants then v.stock else c.stock end) / (x.e ->> 'qty')::numeric)) filter (where case when c.has_variants then v.tracked else c.track_stock end)) as stock,
      round(sum(c.price * (x.e ->> 'qty')::numeric))::bigint as normal,
      jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'qty', (x.e ->> 'qty')::numeric)
        || case when c.has_variants then jsonb_build_object('options', c.options, 'choices', coalesce(v.choices, '[]'::jsonb)) else '{}'::jsonb end order by x.n) as parts
    from jsonb_array_elements(p.bundle) with ordinality x(e, n)
      left join public.shop_products c on c.id = (x.e ->> 'id')::uuid and c.shop_id = p.shop_id and c.bundle = '[]'::jsonb
      left join lateral (
        select count(*) as n, bool_and(k.track_stock) as tracked, sum(greatest(k.stock, 0)) as stock,
          jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'variant_values', k.variant_values, 'track_stock', k.track_stock, 'stock', k.stock) order by k.sort, k.id) as choices
        from public.shop_products k where k.parent_id = c.id and k.variant_on
      ) v on c.has_variants
  ) b on p.bundle <> '[]'::jsonb
  where p.online and (
    exists (select 1 from public.shops s where s.id = p.shop_id and s.published and public.shop_owner_active(s.owner_id))
    or public.shop_can(p.shop_id, 'any') or public.is_staff());
revoke all on public.shop_products_public from public, anon, authenticated;
grant select on public.shop_products_public to anon, authenticated, service_role;

notify pgrst, 'reload schema';
