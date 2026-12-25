-- =====================================================================
-- 140 · Modal (HPP) produk tidak bisa dibaca umum
--
--   * Sebelumnya siapa saja bisa membaca semua kolom produk toko yang tayang lewat API, termasuk modal dan resep,
--     dan pembeli bisa membaca modal di dalam pesanannya sendiri.
--   * Sekarang tabel shop_products hanya bisa dibaca pemilik, tim bisnisnya, dan admin EClub.
--     Etalase membaca shop_products_public, yang tidak punya kolom modal, resep, batas stok, dan SKU.
--   * Kasir, stok, laporan, dan backup tidak berubah.
-- URUTAN: jalankan SETELAH aplikasi v0.54.1 tayang (merge dulu), dan setelah SQL 138. Aman dijalankan ulang.
-- =====================================================================

-- Sengaja berjalan dengan hak pemilik view (bukan security_invoker): baris dibatasi oleh syarat di bawah, kolom oleh daftar ini.
-- Kolom baru di shop_products TIDAK otomatis ikut. Jangan pernah menambah cost, recipe, min_stock, reorder_qty, atau sku.
drop view if exists public.shop_products_public;
create view public.shop_products_public with (security_barrier = true) as
  select p.id, p.shop_id, p.name, p.description, p.price, p.compare_price, p.price_max, p.unit, p.photos, p.available, p.featured, p.sort,
    p.track_stock, p.stock, p.online, p.section, p.parent_id, p.has_variants, p.options, p.ptype, p.variant_values, p.variant_on, p.created_at
  from public.shop_products p
  where p.online and (
    exists (select 1 from public.shops s where s.id = p.shop_id and s.published and public.shop_owner_active(s.owner_id))
    or public.shop_can(p.shop_id, 'any') or public.is_staff());
-- Hak bawaan Supabase memberi izin tulis ke view baru: cabut semuanya, sisakan baca.
revoke all on public.shop_products_public from public, anon, authenticated;
grant select on public.shop_products_public to anon, authenticated, service_role;

-- Tabel aslinya: umum tidak lagi boleh membaca. Aturan tim (shop_products_select_op, SQL 098) tetap.
drop policy if exists shop_products_select on public.shop_products;
create policy shop_products_select on public.shop_products for select using (owner_id = auth.uid() or public.is_staff());

-- Pesanan menyimpan modal per barang, jadi hanya penjual, timnya, dan admin yang boleh membaca. Pembeli tidak punya halaman yang memakainya.
drop policy if exists shop_orders_select on public.shop_orders;
create policy shop_orders_select on public.shop_orders for select using (owner_id = auth.uid() or public.is_staff());

notify pgrst, 'reload schema';
