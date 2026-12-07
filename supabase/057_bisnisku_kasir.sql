-- 057: Bisnisku = Kasir + Stok + Pelanggan + Laporan usaha.
--   1. Produk punya modal per item, stok (opsional), batas stok menipis, dan pilihan tampil di etalase online.
--   2. Pelanggan usaha (bisa tersambung ke member EClub).
--   3. Penjualan Kasir (channel 'pos') memakai tabel pesanan yang sama dengan etalase online,
--      jadi laporan omzet satu sumber. Modal barang terjual disimpan per pesanan (cost_total).
--   4. Riwayat stok: belanja stok, terjual, penyesuaian, batal.
-- Butuh SQL 056. Aman dijalankan ulang.

-- =====================================================================
-- 1. Produk: modal & stok
-- =====================================================================
alter table public.shop_products add column if not exists sku text check (sku is null or char_length(sku) <= 40);
alter table public.shop_products add column if not exists cost bigint not null default 0 check (cost >= 0 and cost < 100000000000);
alter table public.shop_products add column if not exists track_stock boolean not null default false;
alter table public.shop_products add column if not exists stock numeric(12, 2) not null default 0;
alter table public.shop_products add column if not exists min_stock numeric(12, 2) not null default 0;
alter table public.shop_products add column if not exists online boolean not null default true;

-- Produk "khusus kasir" (online = false) tidak tampil untuk umum.
drop policy if exists shop_products_select on public.shop_products;
create policy shop_products_select on public.shop_products for select
  using (owner_id = auth.uid() or public.is_staff() or (online and exists (
    select 1 from public.shops s where s.id = shop_id and s.published and public.shop_owner_active(s.owner_id))));

-- =====================================================================
-- 2. Pelanggan
-- =====================================================================
create table if not exists public.shop_customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  wa text check (wa is null or char_length(wa) <= 20),
  member_id uuid references auth.users (id) on delete set null,
  member_no text,
  member_tier text,
  note text check (note is null or char_length(note) <= 400),
  visits int not null default 0,
  total_spent bigint not null default 0,
  last_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists shop_customers_wa_uq on public.shop_customers (shop_id, wa) where wa is not null;
create unique index if not exists shop_customers_member_uq on public.shop_customers (shop_id, member_id) where member_id is not null;
create index if not exists shop_customers_owner_idx on public.shop_customers (owner_id, last_at desc nulls last);
alter table public.shop_customers enable row level security;
drop policy if exists shop_customers_own on public.shop_customers;
create policy shop_customers_own on public.shop_customers for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
grant select, insert, update, delete on public.shop_customers to authenticated;
grant all on public.shop_customers to service_role;

-- =====================================================================
-- 3. Pesanan: kasir + modal
-- =====================================================================
alter table public.shop_orders add column if not exists channel text not null default 'online';
alter table public.shop_orders drop constraint if exists shop_orders_channel_check;
alter table public.shop_orders add constraint shop_orders_channel_check check (channel in ('online', 'pos'));
alter table public.shop_orders add column if not exists customer_id uuid references public.shop_customers (id) on delete set null;
alter table public.shop_orders add column if not exists cost_total bigint not null default 0;
alter table public.shop_orders add column if not exists extra_discount bigint not null default 0;
alter table public.shop_orders add column if not exists paid bigint;
alter table public.shop_orders add column if not exists stock_done boolean not null default false;
create index if not exists shop_orders_customer_idx on public.shop_orders (customer_id, created_at desc);
create index if not exists shop_orders_done_idx on public.shop_orders (owner_id, status, done_at desc);

-- =====================================================================
-- 4. Riwayat stok
-- =====================================================================
create table if not exists public.shop_stock_moves (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid references public.shop_products (id) on delete cascade,
  kind text not null check (kind in ('buy', 'sale', 'adjust', 'cancel')),
  qty numeric(12, 2) not null,
  unit_cost bigint not null default 0,
  total bigint not null default 0,
  order_id uuid references public.shop_orders (id) on delete set null,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists shop_stock_moves_idx on public.shop_stock_moves (shop_id, created_at desc);
create index if not exists shop_stock_moves_product_idx on public.shop_stock_moves (product_id, created_at desc);
alter table public.shop_stock_moves enable row level security;
drop policy if exists shop_stock_moves_own on public.shop_stock_moves;
create policy shop_stock_moves_own on public.shop_stock_moves for select using (owner_id = auth.uid());
drop policy if exists shop_stock_moves_upd on public.shop_stock_moves;
create policy shop_stock_moves_upd on public.shop_stock_moves for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, update on public.shop_stock_moves to authenticated;
grant all on public.shop_stock_moves to service_role;

-- Simpan / perbarui pelanggan dan tambahkan kunjungan. Dipakai kasir & pesanan online yang selesai.
create or replace function public.shop_touch_customer(p_shop uuid, p_owner uuid, p_customer uuid, p_name text, p_wa text, p_member uuid, p_total bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid := null; w text := nullif(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), ''); n text := nullif(trim(coalesce(p_name, '')), '');
  v_no text; v_tier text;
begin
  if w is not null and left(w, 1) = '0' then w := '62' || substr(w, 2); end if;
  if p_customer is not null then select id into v from public.shop_customers where id = p_customer and shop_id = p_shop; end if;
  if v is null and p_member is not null then select id into v from public.shop_customers where shop_id = p_shop and member_id = p_member; end if;
  if v is null and w is not null then select id into v from public.shop_customers where shop_id = p_shop and wa = w; end if;
  if p_member is not null then
    select lpad(coalesce(member_year, 0)::text, 2, '0') || coalesce(member_plate, 'ID') || lpad(member_seq::text, 6, '0'), coalesce(n, full_name)
      into v_no, n from public.profiles where id = p_member;
    v_tier := public.member_tier(p_member);
  end if;
  if v is null then
    if n is null or lower(n) in ('pelanggan umum', 'umum') then return null; end if;
    insert into public.shop_customers (shop_id, owner_id, name, wa, member_id, member_no, member_tier)
    values (p_shop, p_owner, left(n, 80), left(w, 20), p_member, v_no, v_tier)
    on conflict do nothing returning id into v;
    if v is null then return null; end if;
  else
    update public.shop_customers set
      wa = coalesce(wa, left(w, 20)),
      member_id = coalesce(member_id, p_member),
      member_no = coalesce(v_no, member_no),
      member_tier = coalesce(v_tier, member_tier)
    where id = v;
  end if;
  update public.shop_customers set visits = visits + 1, total_spent = total_spent + greatest(0, coalesce(p_total, 0)), last_at = now() where id = v;
  return v;
end $$;
revoke execute on function public.shop_touch_customer(uuid, uuid, uuid, text, text, uuid, bigint) from public, anon, authenticated;

-- Kurangi stok untuk satu pesanan (sekali saja) dan simpan modal barang terjual.
create or replace function public.shop_stock_out(p_order uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; it jsonb; pr public.shop_products; q numeric; cost_sum bigint := 0; lines jsonb := '[]'::jsonb; c bigint;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or o.owner_id <> auth.uid() then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.stock_done then return o.cost_total; end if;
  for it in select * from jsonb_array_elements(o.items) loop
    pr := null;
    if (it->>'id') is not null and (it->>'id') ~ '^[0-9a-f-]{36}$' then
      select * into pr from public.shop_products where id = (it->>'id')::uuid and shop_id = o.shop_id;
    end if;
    q := greatest(0, coalesce((it->>'qty')::numeric, 1));
    c := coalesce((it->>'cost')::bigint, pr.cost, 0);
    cost_sum := cost_sum + c * q;
    lines := lines || (it || jsonb_build_object('cost', c));
    if pr.id is not null and pr.track_stock then
      update public.shop_products set stock = stock - q where id = pr.id;
      insert into public.shop_stock_moves (shop_id, owner_id, product_id, kind, qty, unit_cost, total, order_id, note)
      values (o.shop_id, o.owner_id, pr.id, 'sale', -q, c, c * q, o.id, '#' || o.code);
    end if;
  end loop;
  update public.shop_orders set stock_done = true, cost_total = cost_sum, items = lines where id = o.id;
  if o.channel = 'online' and o.customer_id is null then
    update public.shop_orders set customer_id = public.shop_touch_customer(o.shop_id, o.owner_id, null, o.buyer_name, o.buyer_wa, o.buyer_id, o.total) where id = o.id;
  end if;
  return cost_sum;
end $$;
grant execute on function public.shop_stock_out(uuid) to authenticated;

-- Pesanan dibatalkan setelah stok dikurangi: kembalikan stoknya.
create or replace function public.shop_stock_back(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; m record;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or o.owner_id <> auth.uid() or not o.stock_done then return; end if;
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

-- Belanja stok / penyesuaian. p_items = [{id, qty, cost}]. kind 'buy' memperbarui modal rata-rata.
create or replace function public.shop_stock_in(p_items jsonb, p_kind text, p_note text) returns table (total bigint, move_ids uuid[])
language plpgsql security definer set search_path = '' as $$
declare s public.shops; it jsonb; pr public.shop_products; q numeric; c bigint; sum_total bigint := 0; ids uuid[] := '{}'; mid uuid;
begin
  if p_kind not in ('buy', 'adjust') then raise exception 'Jenis tidak dikenal'; end if;
  select * into s from public.shops where owner_id = auth.uid();
  if s.id is null then raise exception 'Buat usaha dulu'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Pilih produk dulu'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.shop_products where id = (it->>'id')::uuid and shop_id = s.id;
    if pr.id is null then continue; end if;
    q := coalesce((it->>'qty')::numeric, 0);
    if q = 0 then continue; end if;
    if p_kind = 'buy' then
      if q < 0 then raise exception 'Jumlah belanja harus lebih dari 0'; end if;
      c := greatest(0, coalesce((it->>'cost')::bigint, pr.cost));
      update public.shop_products set
        stock = stock + q,
        track_stock = true,
        cost = case when stock > 0 and cost > 0 then round((stock * cost + q * c) / (stock + q)) else c end
      where id = pr.id;
      sum_total := sum_total + c * q;
    else
      c := pr.cost;
      update public.shop_products set stock = stock + q, track_stock = true where id = pr.id;
    end if;
    insert into public.shop_stock_moves (shop_id, owner_id, product_id, kind, qty, unit_cost, total, note)
    values (s.id, s.owner_id, pr.id, p_kind, q, c, c * q, left(nullif(trim(coalesce(p_note, '')), ''), 200))
    returning id into mid;
    ids := ids || mid;
  end loop;
  return query select sum_total, ids;
end $$;
grant execute on function public.shop_stock_in(jsonb, text, text) to authenticated;

-- Info member untuk kasir (dari nomor member, username, atau id hasil pindai QR). Hanya pemilik usaha Plus.
create or replace function public.pos_member(p_code text, p_id uuid default null)
returns table (member_id uuid, name text, member_no text, tier text, avatar_url text, pct numeric, since date, customer_id uuid, visits int, total_spent bigint)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shops; v uuid; t text;
begin
  select * into s from public.shops where owner_id = auth.uid();
  if s.id is null or not (public.has_plus() or public.is_staff()) then return; end if;
  v := coalesce(p_id, public.member_by_code(p_code));
  if v is null or v = s.owner_id then return; end if;
  t := public.member_tier(v);
  return query
    select p.id, p.full_name, lpad(coalesce(p.member_year, 0)::text, 2, '0') || coalesce(p.member_plate, 'ID') || lpad(p.member_seq::text, 6, '0'),
           t, p.avatar_url, (case t when 'pro' then s.disc_pro when 'plus' then s.disc_plus else s.disc_free end)::numeric,
           p.created_at::date, c.id, coalesce(c.visits, 0), coalesce(c.total_spent, 0)::bigint
    from public.profiles p
    left join public.shop_customers c on c.shop_id = s.id and c.member_id = p.id
    where p.id = v;
end $$;
grant execute on function public.pos_member(text, uuid) to authenticated;

-- Simpan penjualan kasir: harga dari produk (boleh diubah kasir), stok berkurang, pelanggan tercatat.
-- p_items = [{id?, name, price, qty}] (tanpa id = item manual). Uang dicatat ke kantong oleh aplikasi sesudahnya.
create or replace function public.pos_checkout(p_items jsonb, p_customer uuid, p_name text, p_wa text, p_member uuid, p_extra bigint, p_paid bigint, p_note text)
returns table (order_id uuid, order_code text, subtotal bigint, discount_pct numeric, discount bigint, total bigint, cost_total bigint)
language plpgsql security definer set search_path = '' as $$
declare s public.shops; it jsonb; pr public.shop_products; q numeric; price bigint; lines jsonb := '[]'::jsonb; sub bigint := 0;
  pct numeric := 0; disc bigint := 0; extra bigint := greatest(0, coalesce(p_extra, 0)); v_tier text; v_no text; v_code text; v_id uuid; v_cust uuid; tot bigint; c bigint;
begin
  select * into s from public.shops where owner_id = auth.uid();
  if s.id is null then raise exception 'Buat usaha dulu di Bisnisku'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Kasir khusus member Plus & Pro AI'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Keranjang masih kosong'; end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'Terlalu banyak jenis barang'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    pr := null;
    if coalesce(it->>'id', '') ~ '^[0-9a-f-]{36}$' then select * into pr from public.shop_products where id = (it->>'id')::uuid and shop_id = s.id; end if;
    q := greatest(0.01, least(99999, coalesce((it->>'qty')::numeric, 1)));
    price := greatest(0, coalesce((it->>'price')::bigint, pr.price, 0));
    c := coalesce(pr.cost, greatest(0, coalesce((it->>'cost')::bigint, 0)));
    lines := lines || jsonb_build_object('id', pr.id, 'name', left(coalesce(pr.name, nullif(trim(it->>'name'), ''), 'Item'), 80), 'price', price, 'qty', q, 'cost', c);
    sub := sub + round(price * q);
  end loop;
  if p_member is not null and p_member <> s.owner_id then
    v_tier := public.member_tier(p_member);
    select lpad(coalesce(member_year, 0)::text, 2, '0') || coalesce(member_plate, 'ID') || lpad(member_seq::text, 6, '0') into v_no from public.profiles where id = p_member;
    pct := case v_tier when 'pro' then s.disc_pro when 'plus' then s.disc_plus else s.disc_free end;
    disc := floor(sub * pct / 100);
  end if;
  extra := least(extra, sub - disc);
  tot := sub - disc - extra;
  v_code := 'K' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
  v_cust := public.shop_touch_customer(s.id, s.owner_id, p_customer, p_name, p_wa, case when p_member = s.owner_id then null else p_member end, tot);
  insert into public.shop_orders (code, shop_id, owner_id, buyer_name, buyer_wa, note, items, subtotal, discount_pct, discount, extra_discount, total,
    buyer_tier, buyer_member_no, code_member_id, status, done_at, channel, customer_id, paid)
  values (v_code, s.id, s.owner_id, left(coalesce(nullif(trim(p_name), ''), 'Pelanggan umum'), 80), left(nullif(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), ''), 20),
    left(nullif(trim(coalesce(p_note, '')), ''), 400), lines, sub, pct, disc + extra, extra, tot, v_tier, v_no, p_member, 'done', now(), 'pos', v_cust, p_paid)
  returning id into v_id;
  perform public.shop_stock_out(v_id);
  return query select o.id, o.code, o.subtotal, o.discount_pct, o.discount, o.total, o.cost_total from public.shop_orders o where o.id = v_id;
end $$;
grant execute on function public.pos_checkout(jsonb, uuid, text, text, uuid, bigint, bigint, text) to authenticated;

-- Pesanan online: hanya produk yang tampil online (ganti fungsi 056, isi lain sama).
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
      lines := lines || jsonb_build_object('id', pr.id, 'name', pr.name, 'price', pr.price, 'qty', q);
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

-- Nama fitur di Admin > Paket.
update public.plan_features set label = 'Bisnisku: etalase, kasir, stok & laporan',
  description = 'Etalase online + Kasir (scan Kartu Member, bayar ke dompet), stok & modal, data pelanggan, dan laporan usaha. Khusus Plus & Pro AI.'
where key = 'shop';
