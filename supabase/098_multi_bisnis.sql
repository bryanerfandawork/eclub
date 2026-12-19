-- 098: Banyak bisnis per pemilik + Operator bisnis.
--   - Satu pemilik boleh punya lebih dari 1 bisnis (batas di Admin > Paket, fitur shop_multi).
--   - Pemilik menunjuk operator (boleh akun gratis) dengan peran: kasir, stok, laporan.
--   - Uang kasir operator masuk ke kantong yang dipilih pemilik di Pengaturan toko; anggota Aktivitas tim bisa dipilih jadi operator.
-- Butuh SQL 056 + 057 + 070. Aman dijalankan ulang.

-- =====================================================================
-- 1. Bisnis: lepas batas 1 per pemilik
-- =====================================================================
alter table public.shops drop constraint if exists shops_owner_id_key;
create index if not exists shops_owner_idx on public.shops (owner_id, created_at);

-- =====================================================================
-- 2. Operator
-- =====================================================================
create table if not exists public.shop_operators (
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  roles text[] not null default '{kasir}',
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id),
  constraint shop_operators_roles_chk check (roles <@ array['kasir', 'stok', 'laporan']::text[] and cardinality(roles) between 1 and 3)
);
create index if not exists shop_operators_user_idx on public.shop_operators (user_id);
alter table public.shop_operators enable row level security;
drop policy if exists shop_operators_select on public.shop_operators;
create policy shop_operators_select on public.shop_operators for select using (owner_id = auth.uid() or user_id = auth.uid());
drop policy if exists shop_operators_delete on public.shop_operators;
create policy shop_operators_delete on public.shop_operators for delete using (owner_id = auth.uid() or user_id = auth.uid());
grant select, delete on public.shop_operators to authenticated;
grant all on public.shop_operators to service_role;

-- Pemilik bisnis (tanpa membuka isi tabel).
create or replace function public.shop_owner(p_shop uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select owner_id from public.shops where id = p_shop;
$$;

-- Boleh melakukan p_perm di bisnis ini? 'any' = boleh membuka.
-- Pemilik: selalu (fitur Plus dicek terpisah). Operator: perannya cocok dan pemilik masih Plus.
create or replace function public.shop_can(p_shop uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shops s where s.id = p_shop and s.owner_id = auth.uid())
      or exists (
        select 1 from public.shop_operators o join public.shops s on s.id = o.shop_id
        where o.shop_id = p_shop and o.user_id = auth.uid() and public.shop_owner_active(s.owner_id)
          and (p_perm = 'any' or p_perm = any (o.roles))
      );
$$;
revoke execute on function public.shop_owner(uuid), public.shop_can(uuid, text) from public, anon;
grant execute on function public.shop_owner(uuid), public.shop_can(uuid, text) to authenticated, service_role;

-- Boleh menjalankan kasir/stok di bisnis ini sekarang? Pemilik harus Plus/staf; operator lewat shop_can.
create or replace function public.shop_work_ok(p_shop uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.shops s where s.id = p_shop and s.owner_id = auth.uid()) then public.has_plus() or public.is_staff()
    else public.shop_can(p_shop, p_perm) end;
$$;
revoke execute on function public.shop_work_ok(uuid, text) from public, anon;
grant execute on function public.shop_work_ok(uuid, text) to authenticated, service_role;

-- =====================================================================
-- 3. Aturan keamanan tambahan untuk operator (aturan pemilik tetap)
-- =====================================================================
drop policy if exists shops_select_op on public.shops;
create policy shops_select_op on public.shops for select using (public.shop_can(id, 'any'));

drop policy if exists shop_products_select_op on public.shop_products;
create policy shop_products_select_op on public.shop_products for select using (public.shop_can(shop_id, 'any'));

drop policy if exists shop_orders_select_op on public.shop_orders;
create policy shop_orders_select_op on public.shop_orders for select using (public.shop_can(shop_id, 'kasir') or public.shop_can(shop_id, 'laporan'));
drop policy if exists shop_orders_update_op on public.shop_orders;
create policy shop_orders_update_op on public.shop_orders for update
  using (public.shop_can(shop_id, 'kasir')) with check (public.shop_can(shop_id, 'kasir') and owner_id = public.shop_owner(shop_id));

drop policy if exists shop_customers_select_op on public.shop_customers;
create policy shop_customers_select_op on public.shop_customers for select using (public.shop_can(shop_id, 'kasir') or public.shop_can(shop_id, 'laporan'));
drop policy if exists shop_customers_ins_op on public.shop_customers;
create policy shop_customers_ins_op on public.shop_customers for insert
  with check (public.shop_can(shop_id, 'kasir') and owner_id = public.shop_owner(shop_id));
drop policy if exists shop_customers_upd_op on public.shop_customers;
create policy shop_customers_upd_op on public.shop_customers for update
  using (public.shop_can(shop_id, 'kasir')) with check (public.shop_can(shop_id, 'kasir') and owner_id = public.shop_owner(shop_id));

drop policy if exists shop_stock_moves_op on public.shop_stock_moves;
create policy shop_stock_moves_op on public.shop_stock_moves for select using (public.shop_can(shop_id, 'stok') or public.shop_can(shop_id, 'laporan'));

-- =====================================================================
-- 4. Batas jumlah bisnis per paket (fitur shop_multi)
-- =====================================================================
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('shop_multi', 'Banyak bisnis & operator',
  'Kelola lebih dari satu bisnis dari satu tempat, lalu tunjuk karyawan sebagai operator (kasir, stok, laporan) tanpa memberi akun Anda. Operator boleh akun gratis.',
  0, 3, null, 'bisnis', true, 43)
on conflict (key) do nothing;

create or replace function public.shops_limit_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tier text; v_lim int; v_n int; f public.plan_features;
begin
  if public.is_staff() then return new; end if;
  select * into f from public.plan_features where key = 'shop_multi';
  if f.key is null or not f.enforced then return new; end if;
  v_tier := public.member_tier(new.owner_id);
  v_lim := case v_tier when 'pro' then f.pro_limit when 'plus' then f.plus_limit else f.free_limit end;
  if v_lim is null then return new; end if;
  select count(*) into v_n from public.shops where owner_id = new.owner_id;
  -- Bisnis pertama selalu boleh (aturan Plus untuk membuat toko ada di shops_insert).
  if v_n >= greatest(1, v_lim) then raise exception 'Batas jumlah bisnis paket Anda sudah tercapai (% bisnis)', greatest(1, v_lim); end if;
  return new;
end $$;
drop trigger if exists shops_limit_guard on public.shops;
create trigger shops_limit_guard before insert on public.shops for each row execute function public.shops_limit_guard();

-- =====================================================================
-- 5. Fungsi operator (dipanggil aplikasi)
-- =====================================================================
-- Tambah/ubah operator dari username. Hanya pemilik bisnis yang Plus.
create or replace function public.shop_operator_set(p_shop uuid, p_username text, p_roles text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare s public.shops; v uuid; v_name text; r text[];
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid();
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Operator bisnis khusus pemilik Plus'; end if;
  select array_agg(distinct x) into r from unnest(coalesce(p_roles, '{}')) x where x in ('kasir', 'stok', 'laporan');
  if r is null then raise exception 'Pilih minimal satu peran'; end if;
  select id, full_name into v, v_name from public.profiles where lower(username) = lower(ltrim(btrim(coalesce(p_username, '')), '@'));
  if v is null then raise exception 'Username tidak ditemukan'; end if;
  if v = s.owner_id then raise exception 'Itu akun Anda sendiri'; end if;
  insert into public.shop_operators (shop_id, user_id, owner_id, roles) values (s.id, v, s.owner_id, r)
  on conflict (shop_id, user_id) do update set roles = excluded.roles;
  insert into public.notifications (user_id, title, body, url)
  values (v, 'Anda jadi operator ' || s.name, 'Peran: ' || array_to_string(r, ', ') || '. Buka Bisnisku untuk mulai.', '/api/bisnis/pilih?id=' || s.id);
  return coalesce(v_name, 'Operator');
end $$;
revoke execute on function public.shop_operator_set(uuid, text, text[]) from public, anon;
grant execute on function public.shop_operator_set(uuid, text, text[]) to authenticated;

-- Info pemilik/operator untuk daftar (nama & username saja).
create or replace function public.shop_operator_list(p_shop uuid)
returns table (user_id uuid, full_name text, username text, avatar_url text, roles text[], created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.user_id, p.full_name, p.username, p.avatar_url, o.roles, o.created_at
  from public.shop_operators o join public.profiles p on p.id = o.user_id
  where o.shop_id = p_shop and o.owner_id = auth.uid()
  order by o.created_at;
$$;
revoke execute on function public.shop_operator_list(uuid) from public, anon;
grant execute on function public.shop_operator_list(uuid) to authenticated;

-- Anggota aktif Aktivitas yang terhubung (untuk dipilih jadi operator).
create or replace function public.shop_ws_people(p_shop uuid)
returns table (user_id uuid, full_name text, username text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.username
  from public.shops s
  join public.workspace_members m on m.workspace_id = s.workspace_id and m.status = 'active'
  join public.profiles p on p.id = m.user_id
  where s.id = p_shop and s.owner_id = auth.uid() and m.user_id <> s.owner_id and p.username is not null
  order by p.full_name;
$$;
revoke execute on function public.shop_ws_people(uuid) from public, anon;
grant execute on function public.shop_ws_people(uuid) to authenticated;

-- Catat uang dari kasir/stok oleh operator ke kantong bisnis (operator tidak melihat saldo).
create or replace function public.shop_fin_record(p_shop uuid, p_kind text, p_amount bigint, p_note text, p_category text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.shops; v_wallet text; v_tx uuid;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null or not (public.shop_can(p_shop, 'kasir') or public.shop_can(p_shop, 'stok')) then raise exception 'Tidak punya akses'; end if;
  if s.pocket_id is null then return null; end if;
  if p_kind not in ('in', 'out') or p_amount is null or p_amount <= 0 then raise exception 'Jumlah tidak valid'; end if;
  -- Hanya kantong di buku usaha/keluarga milik pemilik bisnis (kantong pribadi tetap rahasia; bukan kantong orang lain).
  select k.wallet into v_wallet from public.fin_pockets k join public.fin_books b on b.id = k.book_id
  where k.id = s.pocket_id and not k.archived and not b.archived and b.owner_id = s.owner_id;
  if v_wallet is null then return null; end if;
  perform set_config('eclub.ws_fin_pocket', s.pocket_id::text, true);
  insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source)
  values (v_wallet, p_kind, p_amount, coalesce(nullif(btrim(p_category), ''), 'lain'), left(coalesce(p_note, ''), 200), s.pocket_id, 'kasir')
  returning id into v_tx;
  perform set_config('eclub.ws_fin_pocket', '', true);
  return v_tx;
end $$;
revoke execute on function public.shop_fin_record(uuid, text, bigint, text, text) from public, anon;
grant execute on function public.shop_fin_record(uuid, text, bigint, text, text) to authenticated;

-- =====================================================================
-- 6. Kasir & stok per bisnis (versi baru dengan p_shop; pemilik atau operator)
-- =====================================================================
create or replace function public.shop_stock_out(p_order uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; it jsonb; pr public.shop_products; q numeric; cost_sum bigint := 0; lines jsonb := '[]'::jsonb; c bigint;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not (o.owner_id = auth.uid() or public.shop_can(o.shop_id, 'kasir')) then raise exception 'Pesanan tidak ditemukan'; end if;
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

create or replace function public.shop_stock_back(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; m record;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not (o.owner_id = auth.uid() or public.shop_can(o.shop_id, 'kasir')) or not o.stock_done then return; end if;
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

drop function if exists public.shop_stock_in(jsonb, text, text);
create or replace function public.shop_stock_in(p_shop uuid, p_items jsonb, p_kind text, p_note text) returns table (total bigint, move_ids uuid[])
language plpgsql security definer set search_path = '' as $$
declare s public.shops; it jsonb; pr public.shop_products; q numeric; c bigint; sum_total bigint := 0; ids uuid[] := '{}'; mid uuid;
begin
  if p_kind not in ('buy', 'adjust') then raise exception 'Jenis tidak dikenal'; end if;
  select * into s from public.shops where id = p_shop;
  if s.id is null or not public.shop_work_ok(p_shop, 'stok') then raise exception 'Tidak punya akses stok bisnis ini'; end if;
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
revoke execute on function public.shop_stock_in(uuid, jsonb, text, text) from public, anon;
grant execute on function public.shop_stock_in(uuid, jsonb, text, text) to authenticated;

drop function if exists public.pos_member(text, uuid);
create or replace function public.pos_member(p_shop uuid, p_code text, p_id uuid default null)
returns table (member_id uuid, name text, member_no text, tier text, avatar_url text, pct numeric, since date, customer_id uuid, visits int, total_spent bigint)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shops; v uuid; t text;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null or not public.shop_work_ok(p_shop, 'kasir') then return; end if;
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
revoke execute on function public.pos_member(uuid, text, uuid) from public, anon;
grant execute on function public.pos_member(uuid, text, uuid) to authenticated;

drop function if exists public.pos_checkout(jsonb, uuid, text, text, uuid, bigint, bigint, text);
create or replace function public.pos_checkout(p_shop uuid, p_items jsonb, p_customer uuid, p_name text, p_wa text, p_member uuid, p_extra bigint, p_paid bigint, p_note text)
returns table (order_id uuid, order_code text, subtotal bigint, discount_pct numeric, discount bigint, total bigint, cost_total bigint)
language plpgsql security definer set search_path = '' as $$
declare s public.shops; it jsonb; pr public.shop_products; q numeric; price bigint; lines jsonb := '[]'::jsonb; sub bigint := 0;
  pct numeric := 0; disc bigint := 0; extra bigint := greatest(0, coalesce(p_extra, 0)); v_tier text; v_no text; v_code text; v_id uuid; v_cust uuid; tot bigint; c bigint;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not public.shop_work_ok(p_shop, 'kasir') then raise exception 'Kasir khusus pemilik Plus atau operator kasir'; end if;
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
revoke execute on function public.pos_checkout(uuid, jsonb, uuid, text, text, uuid, bigint, bigint, text) from public, anon;
grant execute on function public.pos_checkout(uuid, jsonb, uuid, text, text, uuid, bigint, bigint, text) to authenticated;
