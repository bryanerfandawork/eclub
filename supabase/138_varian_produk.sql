-- =====================================================================
-- 138 · Varian produk & unggah banyak produk (Ridha, 25 Des 2026)
--
--   * Produk bisa punya varian: ukuran, warna, rasa, berat, paket jasa, dan pilihan buatan sendiri.
--   * Setiap varian adalah baris shop_products sendiri (parent_id = produk induknya). Jadi stok, harga, modal, Kasir,
--     belanja stok, resep, produksi, pesanan, dan laporan yang memakai id produk otomatis benar per varian.
--   * Induk (has_variants = true) hanya untuk tampilan: foto, cerita, kelompok. Tidak punya stok dan tidak bisa dijual langsung.
--   * Nama, kelompok, satuan, dan tampil/tidaknya varian selalu mengikuti induk (trigger), mis. "Jersey Kuning · Anak M / Merah".
--   * Produk lama tanpa varian tidak berubah sama sekali.
--   * Paket: sama dengan Bisnisku (Plus & Pro AI). Gratis hanya melihat contohnya.
-- Butuh SQL 056, 057, 098, 107, 133. Aman dijalankan ulang.
-- =====================================================================

-- 1. Kolom baru
alter table public.shop_products add column if not exists parent_id uuid references public.shop_products (id) on delete cascade;
alter table public.shop_products add column if not exists has_variants boolean not null default false;
-- Induk: [{"name": "Ukuran", "values": ["S", "M"]}] (paling banyak 3 pilihan). ptype = jenis produk (pakaian, makanan, ...).
alter table public.shop_products add column if not exists options jsonb not null default '[]'::jsonb;
alter table public.shop_products add column if not exists ptype text;
alter table public.shop_products add column if not exists price_max bigint;
-- Varian: nilai per pilihan sesuai urutan options, dan boleh dimatikan sendiri.
alter table public.shop_products add column if not exists variant_values text[] not null default '{}';
alter table public.shop_products add column if not exists variant_on boolean not null default true;
alter table public.shop_products drop constraint if exists shop_products_variant_chk;
alter table public.shop_products add constraint shop_products_variant_chk check (
  jsonb_typeof(options) = 'array' and jsonb_array_length(options) <= 3 and octet_length(options::text) <= 8000
  and (ptype is null or char_length(ptype) <= 30) and parent_id is distinct from id and not (parent_id is not null and has_variants));
create index if not exists shop_products_parent_idx on public.shop_products (parent_id) where parent_id is not null;
create unique index if not exists shop_products_variant_uq on public.shop_products (parent_id, variant_values) where parent_id is not null;

-- 2. Varian selalu mengikuti induknya
create or replace function public.shop_variant_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.shop_products; v_label text;
begin
  if new.parent_id is null then return new; end if;
  select * into p from public.shop_products where id = new.parent_id;
  if p.id is null then return new; end if; -- ditolak oleh foreign key
  -- Pemulihan backup: induknya sekarang produk biasa (variannya sudah dihapus pemilik), jadi varian lama dilewati.
  if tg_op = 'INSERT' and not p.has_variants then return null; end if;
  if p.shop_id <> new.shop_id or p.owner_id <> new.owner_id or p.parent_id is not null then raise exception 'Produk induk varian tidak cocok'; end if;
  v_label := left(array_to_string(new.variant_values, ' / '), 60);
  if v_label = '' then raise exception 'Nama varian belum diisi'; end if;
  new.name := left(p.name, 77 - char_length(v_label)) || ' · ' || v_label;
  new.section := p.section;
  new.unit := p.unit;
  new.online := p.online;
  new.available := p.available and new.variant_on;
  new.featured := false;
  return new;
end $$;
drop trigger if exists shop_variant_follow on public.shop_products;
create trigger shop_variant_follow before insert or update of parent_id, shop_id, owner_id, name, section, unit, online, available, featured, variant_on, variant_values on public.shop_products
  for each row execute function public.shop_variant_follow();

create or replace function public.shop_variant_push() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.shop_products set name = name where parent_id = new.id;
  return null;
end $$;
drop trigger if exists shop_variant_push on public.shop_products;
create trigger shop_variant_push after update of name, section, unit, online, available on public.shop_products
  for each row when (new.has_variants and (old.name, old.section, old.unit, old.online, old.available) is distinct from (new.name, new.section, new.unit, new.online, new.available))
  execute function public.shop_variant_push();

-- 3. Induk yang punya varian tidak bisa dijual langsung (mis. keranjang lama di HP pembeli).
--    Hanya untuk pesanan baru, supaya pemulihan backup transaksi lama tetap jalan.
create or replace function public.shop_order_variant_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if new.created_at < now() - interval '1 minute' or jsonb_typeof(new.items) is distinct from 'array' then return new; end if;
  select p.name into v_name from public.shop_products p
    where p.shop_id = new.shop_id and p.has_variants and p.id::text in (select x ->> 'id' from jsonb_array_elements(new.items) x) limit 1;
  if v_name is not null then raise exception 'Pilih dulu ukuran atau varian untuk %', v_name; end if;
  return new;
end $$;
drop trigger if exists shop_order_variant_guard on public.shop_orders;
create trigger shop_order_variant_guard before insert on public.shop_orders for each row execute function public.shop_order_variant_guard();

-- 4. Simpan semua varian satu produk sekaligus (semua berhasil atau tidak sama sekali).
-- p = { ptype, options: [{name, values}], track, min, rows: [{ id?, values, price, compare?, cost?, sku, on, stock?, was? }] }
--   price = yang dibayar pembeli, compare = harga awal sebelum diskon (kosong = tidak diskon).
--   stock + was: stok yang diketik dan stok saat formulir dibuka. Yang disimpan selisihnya, jadi penjualan yang terjadi
--   selama formulir terbuka tidak hilang. rows kosong = varian dihapus dan produk kembali jadi produk biasa.
create or replace function public.shop_variants_save(p_product uuid, p jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare pr public.shop_products; o jsonb; r jsonb; v public.shop_products; v_opts jsonb := '[]'::jsonb; v_vals text[]; v_keep uuid[] := '{}'; v_n int := 0; v_count int; v_id uuid;
  v_price bigint; v_cmp bigint; v_track boolean := coalesce((p ->> 'track')::boolean, false); v_min numeric := greatest(0, least(999999, coalesce((p ->> 'min')::numeric, 0))); v_new numeric; v_moves jsonb := '[]'::jsonb; v_old_track boolean;
begin
  select * into pr from public.shop_products where id = p_product for update;
  if pr.id is null or pr.owner_id is distinct from auth.uid() then raise exception 'Produk tidak ditemukan'; end if;
  if pr.parent_id is not null then raise exception 'Ubah varian dari produk utamanya'; end if;
  if jsonb_typeof(p -> 'rows') is distinct from 'array' then raise exception 'Isi varian tidak terbaca'; end if;
  v_count := jsonb_array_length(p -> 'rows');

  if v_count = 0 then
    delete from public.shop_products where parent_id = pr.id;
    update public.shop_products set has_variants = false, options = '[]'::jsonb, price_max = null, ptype = left(nullif(btrim(p ->> 'ptype'), ''), 30) where id = pr.id;
    return 0;
  end if;
  if not public.shop_owner_active(pr.owner_id) and not public.is_staff() then raise exception 'Varian produk khusus Plus & Pro AI'; end if;
  if v_count > 100 then raise exception 'Paling banyak 100 varian per produk'; end if;
  if not pr.has_variants and exists (select 1 from public.shop_productions x where x.product_id = pr.id and x.status in ('suggest', 'plan')) then
    raise exception 'Masih ada produksi % yang berjalan. Selesaikan atau batalkan dulu di menu Produksi.', pr.name;
  end if;

  if jsonb_typeof(p -> 'options') is distinct from 'array' or jsonb_array_length(p -> 'options') not between 1 and 3 then raise exception 'Isi minimal satu pilihan, paling banyak tiga'; end if;
  for o in select * from jsonb_array_elements(p -> 'options') loop
    if btrim(coalesce(o ->> 'name', '')) = '' or jsonb_typeof(o -> 'values') is distinct from 'array' or jsonb_array_length(o -> 'values') = 0 then raise exception 'Nama dan isi pilihan varian belum lengkap'; end if;
    v_opts := v_opts || jsonb_build_object('name', left(btrim(o ->> 'name'), 20), 'values', (select jsonb_agg(left(btrim(x), 30)) from jsonb_array_elements_text(o -> 'values') x where btrim(x) <> ''));
  end loop;

  update public.shop_products set has_variants = true, options = v_opts, ptype = left(nullif(btrim(p ->> 'ptype'), ''), 30), track_stock = false, stock = 0 where id = pr.id;

  -- Yang tidak dikirim lagi dihapus lebih dulu, supaya nilainya bisa dipakai baris lain. Riwayat penjualan tetap menyimpan namanya.
  delete from public.shop_products c where c.parent_id = pr.id and not exists (select 1 from jsonb_array_elements(p -> 'rows') x where x ->> 'id' = c.id::text);

  for r in select * from jsonb_array_elements(p -> 'rows') loop
    v_n := v_n + 1;
    v_vals := coalesce((select array_agg(left(btrim(x), 30)) from jsonb_array_elements_text(r -> 'values') x), '{}');
    if cardinality(v_vals) <> jsonb_array_length(v_opts) or '' = any (v_vals) then raise exception 'Isi varian baris % belum lengkap', v_n; end if;
    if exists (select 1 from public.shop_products x where x.parent_id = pr.id and x.id = any (v_keep) and x.variant_values = v_vals) then raise exception 'Varian % tertulis dua kali', array_to_string(v_vals, ' / '); end if;
    v_price := greatest(0, least(99999999999, coalesce((r ->> 'price')::bigint, pr.price)));
    -- least() mengabaikan null, jadi batas atasnya dicek terpisah.
    v_cmp := (r ->> 'compare')::bigint;
    if v_cmp <= v_price or v_cmp > 99999999999 then v_cmp := null; end if;
    v := null;
    if coalesce(r ->> 'id', '') <> '' then select * into v from public.shop_products where id = (r ->> 'id')::uuid and parent_id = pr.id; end if;
    v_new := case when v_track and coalesce(r ->> 'stock', '') <> '' then greatest(-999999, least(999999, round((r ->> 'stock')::numeric, 2))) end;
    if v.id is null then
      insert into public.shop_products (shop_id, owner_id, parent_id, name, variant_values, variant_on, price, compare_price, cost, sku, track_stock, stock, min_stock, sort, recipe, produced, reorder_qty)
      values (pr.shop_id, pr.owner_id, pr.id, pr.name, v_vals, coalesce((r ->> 'on')::boolean, true), v_price, v_cmp,
        greatest(0, coalesce((r ->> 'cost')::bigint, pr.cost, 0)), left(nullif(btrim(r ->> 'sku'), ''), 40), v_track, coalesce(v_new, 0), v_min, v_n, pr.recipe, pr.produced, pr.reorder_qty)
      returning id into v_id;
    else
      v_id := v.id; v_old_track := v.track_stock;
      update public.shop_products set variant_values = v_vals, variant_on = coalesce((r ->> 'on')::boolean, true), price = v_price, compare_price = v_cmp,
        cost = greatest(0, coalesce((r ->> 'cost')::bigint, cost)), sku = left(nullif(btrim(r ->> 'sku'), ''), 40), track_stock = v_track, min_stock = v_min, sort = v_n,
        stock = case when v_track and not v_old_track then coalesce(v_new, 0) else stock end
      where id = v_id;
      if v_track and v_old_track and v_new is not null and v_new <> coalesce((r ->> 'was')::numeric, v.stock) then
        v_moves := v_moves || jsonb_build_object('id', v_id, 'qty', v_new - coalesce((r ->> 'was')::numeric, v.stock));
      end if;
    end if;
    v_keep := v_keep || v_id;
  end loop;
  if jsonb_array_length(v_moves) > 0 then perform public.shop_stock_in(pr.shop_id, v_moves, 'adjust', 'Diubah di halaman Produk'); end if;

  -- Harga di kartu induk = harga termurah yang aktif ("mulai Rp ...").
  select * into v from public.shop_products c where c.parent_id = pr.id order by c.variant_on desc, c.price, c.sort limit 1;
  update public.shop_products set price = v.price, compare_price = v.compare_price,
    price_max = (select coalesce(max(c.price) filter (where c.variant_on), max(c.price)) from public.shop_products c where c.parent_id = pr.id)
  where id = pr.id;
  return v_n;
end $$;
revoke execute on function public.shop_variants_save(uuid, jsonb) from public, anon;
grant execute on function public.shop_variants_save(uuid, jsonb) to authenticated;
revoke execute on function public.shop_variant_follow() from public, anon, authenticated;
revoke execute on function public.shop_variant_push() from public, anon, authenticated;
revoke execute on function public.shop_order_variant_guard() from public, anon, authenticated;

-- 5. Perbaikan: pengunjung tanpa akun tidak bisa membuka etalase sejak SQL 098, karena aturan baca operator memanggil shop_can
--    yang tidak boleh dijalankan tamu. Fungsi ini aman untuk tamu: tanpa akun hasilnya selalu "tidak boleh".
grant execute on function public.shop_can(uuid, text) to anon;
