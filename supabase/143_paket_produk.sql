-- =====================================================================
-- 143 · Paket produk / bundling (Ridha, 26 Des 2026)
--
--   * Paket = baris shop_products biasa dengan isi di kolom bundle: [{"id": "<id produk atau varian>", "qty": 2}].
--   * Paket TIDAK punya stok sendiri. Stok, modal, dan harga normalnya selalu dihitung dari isinya saat dibaca, jadi tidak pernah selisih.
--   * Paket terjual -> stok tiap isinya berkurang. Dibatalkan atau diubah -> stok isinya kembali.
--   * Isi paket disalin ke dalam pesanan (items[].parts), jadi mengubah isi paket tidak mengubah pesanan yang sudah masuk.
--   * Pembeli melihat nama isi dan sisa paket, tetapi tidak pernah melihat modalnya.
--   * Paket EClub: Gratis melihat contohnya, Plus membuat tanpa batas, Pro AI mendapat saran.
-- Butuh SQL 136, 138, 139, 140. Aman dijalankan ulang.
-- =====================================================================
do $$ begin
  if to_regclass('public.shop_products_public') is null then raise exception 'Jalankan SQL 140_hpp_tertutup dulu, baru SQL ini'; end if;
end $$;

alter table public.shop_products add column if not exists bundle jsonb not null default '[]'::jsonb;
alter table public.shop_products drop constraint if exists shop_products_bundle_chk;
alter table public.shop_products add constraint shop_products_bundle_chk check (jsonb_typeof(bundle) = 'array' and jsonb_array_length(bundle) <= 20);
create index if not exists shop_products_bundle_idx on public.shop_products (shop_id) where bundle <> '[]'::jsonb;

-- 1. Penjaga isi paket
create or replace function public.shop_bundle_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare it jsonb; c public.shop_products; q numeric; v_items jsonb := '[]'::jsonb; v_ids uuid[] := '{}'; v_sum numeric := 0;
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
    if c.has_variants then raise exception 'Pilih dulu ukuran atau varian untuk %', c.name; end if;
    if c.id = any (v_ids) then raise exception '% tertulis dua kali. Tambah jumlahnya saja.', c.name; end if;
    q := round(coalesce((it ->> 'qty')::numeric, 1), 2);
    if q <= 0 or q > 999 then raise exception 'Jumlah % di dalam paket belum benar', c.name; end if;
    v_ids := v_ids || c.id; v_sum := v_sum + q;
    v_items := v_items || jsonb_build_object('id', c.id, 'qty', q);
  end loop;
  if v_sum <= 1 then raise exception 'Paket minimal berisi 2 barang'; end if;
  new.bundle := v_items;
  return new;
end $$;
drop trigger if exists shop_bundle_guard on public.shop_products;
create trigger shop_bundle_guard before insert or update of bundle, stock, track_stock, cost, has_variants, parent_id, shop_id, owner_id, produced on public.shop_products
  for each row execute function public.shop_bundle_guard();
revoke execute on function public.shop_bundle_guard() from public, anon, authenticated;

-- 2. Isi paket untuk disalin ke pesanan. Kosong bila ada isi yang sudah dihapus atau berubah jadi bervarian.
create or replace function public.shop_bundle_parts(p_product uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when count(c.id) = count(*) then jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'qty', (x.e ->> 'qty')::numeric) order by x.n) else '[]'::jsonb end
  from public.shop_products p cross join lateral jsonb_array_elements(p.bundle) with ordinality x(e, n)
    left join public.shop_products c on c.id = (x.e ->> 'id')::uuid and c.shop_id = p.shop_id and not c.has_variants and c.bundle = '[]'::jsonb
  where p.id = p_product;
$$;
revoke execute on function public.shop_bundle_parts(uuid) from public, anon, authenticated;

-- 3. Setiap pesanan menyimpan isi paketnya. Isi selalu diambil dari database, bukan dari kiriman HP.
create or replace function public.shop_order_bundle() returns trigger
language plpgsql security definer set search_path = '' as $$
declare it jsonb; v_old jsonb; v_parts jsonb; v_lines jsonb := '[]'::jsonb; v_any boolean := false; v_id uuid; v_name text;
begin
  if jsonb_typeof(new.items) is distinct from 'array' or coalesce(current_setting('eclub.restoring', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' and new.created_at < now() - interval '1 minute' then return new; end if;
  for it in select * from jsonb_array_elements(new.items) loop
    v_old := null;
    if tg_op = 'UPDATE' and jsonb_typeof(old.items) = 'array' and it ->> 'id' is not null then
      select x -> 'parts' into v_old from jsonb_array_elements(old.items) x where x ->> 'id' = it ->> 'id' and jsonb_typeof(x -> 'parts') = 'array' limit 1;
    end if;
    if v_old is not null then
      v_any := true;
      it := it || jsonb_build_object('parts', v_old);
    else
      it := it - 'parts';
      v_id := null;
      if coalesce(it ->> 'id', '') ~ '^[0-9a-f-]{36}$' then select p.id into v_id from public.shop_products p where p.id = (it ->> 'id')::uuid and p.shop_id = new.shop_id and p.bundle <> '[]'::jsonb; end if;
      if v_id is not null then
        v_parts := public.shop_bundle_parts(v_id);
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
drop trigger if exists shop_order_bundle on public.shop_orders;
create trigger shop_order_bundle before insert or update of items on public.shop_orders for each row execute function public.shop_order_bundle();
revoke execute on function public.shop_order_bundle() from public, anon, authenticated;

-- 4. Stok keluar: sama dengan SQL 098, ditambah paket yang mengurangi stok tiap isinya.
create or replace function public.shop_stock_out(p_order uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; it jsonb; part jsonb; pr public.shop_products; q numeric; pq numeric; cost_sum bigint := 0; lines jsonb := '[]'::jsonb; c bigint; v_cost numeric;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not (o.owner_id = auth.uid() or public.shop_can(o.shop_id, 'kasir')) then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.stock_done then return o.cost_total; end if;
  -- Kunci semua barang berurutan, supaya dua kasir yang menjual isi yang sama tidak saling menunggu.
  perform 1 from public.shop_products p where p.shop_id = o.shop_id and p.id::text in (
    select i.e ->> 'id' from jsonb_array_elements(o.items) i(e) union
    select b.e ->> 'id' from jsonb_array_elements(o.items) i(e) cross join lateral jsonb_array_elements(case when jsonb_typeof(i.e -> 'parts') = 'array' then i.e -> 'parts' else '[]'::jsonb end) b(e))
    order by p.id for update;
  for it in select * from jsonb_array_elements(o.items) loop
    q := greatest(0, coalesce((it->>'qty')::numeric, 1));
    if jsonb_typeof(it -> 'parts') = 'array' then
      v_cost := 0;
      for part in select * from jsonb_array_elements(it -> 'parts') loop
        select * into pr from public.shop_products where id = (part ->> 'id')::uuid and shop_id = o.shop_id;
        if pr.id is null then continue; end if;
        pq := (part ->> 'qty')::numeric;
        v_cost := v_cost + pr.cost * pq;
        if pr.track_stock then
          update public.shop_products set stock = stock - q * pq where id = pr.id;
          insert into public.shop_stock_moves (shop_id, owner_id, product_id, kind, qty, unit_cost, total, order_id, note)
          values (o.shop_id, o.owner_id, pr.id, 'sale', -(q * pq), pr.cost, round(pr.cost * q * pq), o.id, left('#' || o.code || ' · ' || (it ->> 'name'), 200));
        end if;
      end loop;
      c := coalesce((it->>'cost')::bigint, round(v_cost));
    else
      pr := null;
      if (it->>'id') is not null and (it->>'id') ~ '^[0-9a-f-]{36}$' then
        select * into pr from public.shop_products where id = (it->>'id')::uuid and shop_id = o.shop_id;
      end if;
      c := coalesce((it->>'cost')::bigint, pr.cost, 0);
      if pr.id is not null and pr.track_stock then
        update public.shop_products set stock = stock - q where id = pr.id;
        insert into public.shop_stock_moves (shop_id, owner_id, product_id, kind, qty, unit_cost, total, order_id, note)
        values (o.shop_id, o.owner_id, pr.id, 'sale', -q, c, c * q, o.id, '#' || o.code);
      end if;
    end if;
    cost_sum := cost_sum + c * q;
    lines := lines || (it || jsonb_build_object('cost', c));
  end loop;
  update public.shop_orders set stock_done = true, cost_total = cost_sum, items = lines where id = o.id;
  if o.channel = 'online' and o.customer_id is null then
    update public.shop_orders set customer_id = public.shop_touch_customer(o.shop_id, o.owner_id, null, o.buyer_name, o.buyer_wa, o.buyer_id, o.total) where id = o.id;
  end if;
  return cost_sum;
end $$;
grant execute on function public.shop_stock_out(uuid) to authenticated;

-- 5. Etalase: paket tampil dengan isi, sisa, dan harga normalnya. Modal tetap tidak ada (aturan SQL 140).
--    Paket yang isinya terhapus otomatis tidak dijual. Angka isi dihitung di sini, bukan lewat fungsi, supaya tamu tidak perlu izin apa pun.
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
    select count(c.id) = count(*) as ok, coalesce(bool_or(c.track_stock), false) as tracked,
      greatest(0, min(floor(c.stock / (x.e ->> 'qty')::numeric)) filter (where c.track_stock)) as stock,
      round(sum(c.price * (x.e ->> 'qty')::numeric))::bigint as normal,
      jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'qty', (x.e ->> 'qty')::numeric) order by x.n) as parts
    from jsonb_array_elements(p.bundle) with ordinality x(e, n)
      left join public.shop_products c on c.id = (x.e ->> 'id')::uuid and c.shop_id = p.shop_id and not c.has_variants and c.bundle = '[]'::jsonb
  ) b on p.bundle <> '[]'::jsonb
  where p.online and (
    exists (select 1 from public.shops s where s.id = p.shop_id and s.published and public.shop_owner_active(s.owner_id))
    or public.shop_can(p.shop_id, 'any') or public.is_staff());
revoke all on public.shop_products_public from public, anon, authenticated;
grant select on public.shop_products_public to anon, authenticated, service_role;

notify pgrst, 'reload schema';
