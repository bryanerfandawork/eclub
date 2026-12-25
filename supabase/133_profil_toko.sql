-- =====================================================================
-- 133 · Profil toko selengkap Google Bisnisku (Ridha, 25 Des 2026)
--
--   * shops.profile (jsonb)   : jam buka per hari (bisa ada istirahat, 24 jam, tanggal khusus, tutup sementara, jam layanan),
--                               kategori tambahan, tahun buka, area layanan, fasilitas, tanya jawab, dan galeri foto.
--                               Isinya dirapikan di src/lib/shop-profile.ts, baik saat disimpan maupun saat ditampilkan.
--   * shops.hours             : tetap ada, berisi ringkasan jam buka (dipakai bagian lama).
--   * shop_products.section   : kelompok produk / menu ("Minuman", "Paket", "Servis ringan").
--   * shop_posts              : kabar, promo, dan acara toko. Hilang sendiri dari etalase setelah tanggal berakhir.
--   * shop_reviews            : ulasan pembeli. Hanya bisa ditulis dengan kode pesanan yang sudah Selesai (1 pesanan = 1 ulasan).
--                               Pemilik bisa membalas dan melaporkan, tidak bisa menghapus. Admin bisa menyembunyikan.
--   * shop_stats              : angka harian (dilihat, klik WhatsApp, rute, telepon, link, dibagikan). Tanpa data pengunjung.
--   * Paket: sama dengan Etalase (fitur "shop"): membuat = Plus & Pro AI. Melihat dan menulis ulasan = siapa saja, juga tanpa akun.
-- Butuh SQL 056, 057, 098. Aman dijalankan ulang.
-- =====================================================================

-- 1. Kolom baru
alter table public.shops add column if not exists profile jsonb not null default '{}'::jsonb;
alter table public.shops drop constraint if exists shops_profile_chk;
alter table public.shops add constraint shops_profile_chk check (jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 40000);
alter table public.shop_products add column if not exists section text;
alter table public.shop_products drop constraint if exists shop_products_section_chk;
alter table public.shop_products add constraint shop_products_section_chk check (section is null or char_length(section) <= 40);

-- 2. Kabar toko
create table if not exists public.shop_posts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'news' check (kind in ('news', 'offer', 'event')),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  body text check (body is null or char_length(body) <= 1000),
  photo text check (photo is null or (photo ~* '^https://' and char_length(photo) <= 500)),
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index if not exists shop_posts_shop_idx on public.shop_posts (shop_id, created_at desc);
create index if not exists shop_posts_new_idx on public.shop_posts (created_at desc);
alter table public.shop_posts enable row level security;
drop policy if exists shop_posts_select on public.shop_posts;
create policy shop_posts_select on public.shop_posts for select using (
  owner_id = auth.uid() or public.is_staff() or exists (
    select 1 from public.shops s where s.id = shop_id and s.published and public.shop_owner_active(s.owner_id)));
drop policy if exists shop_posts_insert on public.shop_posts;
create policy shop_posts_insert on public.shop_posts for insert with check (
  owner_id = auth.uid() and (public.has_plus() or public.is_staff())
  and exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
drop policy if exists shop_posts_update on public.shop_posts;
create policy shop_posts_update on public.shop_posts for update using (owner_id = auth.uid()) with check (
  owner_id = auth.uid() and (public.has_plus() or public.is_staff())
  and exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
drop policy if exists shop_posts_delete on public.shop_posts;
create policy shop_posts_delete on public.shop_posts for delete using (owner_id = auth.uid() or public.is_staff());
revoke all on public.shop_posts from anon, authenticated;
grant select on public.shop_posts to anon;
grant select, insert, update, delete on public.shop_posts to authenticated;
grant all on public.shop_posts to service_role;

-- Paling banyak 100 kabar per toko supaya tetap ringan.
create or replace function public.shop_posts_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.shop_posts where shop_id = new.shop_id) >= 100 then
    raise exception 'Kabar toko sudah 100. Hapus yang lama dulu.';
  end if;
  return new;
end $$;
drop trigger if exists shop_posts_guard on public.shop_posts;
create trigger shop_posts_guard before insert on public.shop_posts for each row execute function public.shop_posts_guard();

-- 3. Ulasan. Tabelnya hanya bisa dibaca; semua tulis lewat fungsi di bawah.
create table if not exists public.shop_reviews (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid unique references public.shop_orders (id) on delete set null,
  name text not null check (char_length(name) between 1 and 40),
  rating smallint not null check (rating between 1 and 5),
  body text check (body is null or char_length(body) <= 1000),
  reply text check (reply is null or char_length(reply) <= 1000),
  replied_at timestamptz,
  hidden boolean not null default false,
  reported_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists shop_reviews_shop_idx on public.shop_reviews (shop_id, created_at desc);
alter table public.shop_reviews enable row level security;
drop policy if exists shop_reviews_select on public.shop_reviews;
create policy shop_reviews_select on public.shop_reviews for select using (
  owner_id = auth.uid() or public.is_staff() or (not hidden and exists (
    select 1 from public.shops s where s.id = shop_id and s.published and public.shop_owner_active(s.owner_id))));
revoke all on public.shop_reviews from anon, authenticated;
grant select on public.shop_reviews to anon, authenticated;
grant all on public.shop_reviews to service_role;

-- Kirim ulasan dengan kode pesanan. Mengirim lagi dengan kode yang sama = memperbarui (30 hari).
create or replace function public.shop_review_add(p_shop uuid, p_code text, p_rating int, p_body text, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare s public.shops; o public.shop_orders; r public.shop_reviews; v_name text;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null or not s.published or not public.shop_owner_active(s.owner_id) then raise exception 'Etalase tidak ditemukan atau sedang tutup'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Pilih bintang dulu'; end if;
  if auth.uid() = s.owner_id then raise exception 'Pemilik tidak bisa menilai tokonya sendiri'; end if;
  select * into o from public.shop_orders
    where shop_id = p_shop and code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    order by created_at desc limit 1;
  if o.id is null then raise exception 'Kode pesanan tidak ditemukan. Lihat kodenya di struk atau chat WhatsApp Anda.'; end if;
  if o.status <> 'done' then raise exception 'Ulasan bisa ditulis setelah pesanan Anda selesai'; end if;
  select * into r from public.shop_reviews where order_id = o.id;
  if r.id is not null and r.created_at < now() - interval '30 days' then raise exception 'Ulasan untuk pesanan ini sudah tidak bisa diubah'; end if;
  v_name := left(coalesce(nullif(btrim(p_name), ''), split_part(o.buyer_name, ' ', 1), 'Pembeli'), 40);
  if r.id is not null then
    update public.shop_reviews set rating = p_rating, body = left(nullif(btrim(p_body), ''), 1000), name = v_name where id = r.id;
    return 'updated';
  end if;
  insert into public.shop_reviews (shop_id, owner_id, order_id, name, rating, body)
  values (p_shop, s.owner_id, o.id, v_name, p_rating, left(nullif(btrim(p_body), ''), 1000));
  insert into public.notifications (user_id, title, body, url)
  values (s.owner_id, left('⭐ Ulasan baru: ' || p_rating || ' bintang · ' || s.name, 120),
          left(v_name || coalesce(': ' || nullif(btrim(p_body), ''), ' memberi nilai untuk toko Anda.'), 300), '/bisnis/toko?t=ulasan');
  return 'added';
end $$;
revoke execute on function public.shop_review_add(uuid, text, int, text, text) from public;
grant execute on function public.shop_review_add(uuid, text, int, text, text) to anon, authenticated, service_role;

-- Pemilik membalas (kosong = hapus balasan).
create or replace function public.shop_review_reply(p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (public.has_plus() or public.is_staff()) then raise exception 'Khusus member Plus & Pro AI'; end if;
  update public.shop_reviews set reply = left(nullif(btrim(p_text), ''), 1000), replied_at = case when nullif(btrim(p_text), '') is null then null else now() end
    where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Ulasan tidak ditemukan'; end if;
end $$;

-- Pemilik melaporkan ulasan yang tidak pantas. Admin yang memutuskan.
create or replace function public.shop_review_report(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.shop_reviews; s public.shops;
begin
  select * into r from public.shop_reviews where id = p_id and owner_id = auth.uid();
  if r.id is null then raise exception 'Ulasan tidak ditemukan'; end if;
  if r.reported_at is not null then return; end if;
  update public.shop_reviews set reported_at = now() where id = p_id;
  select * into s from public.shops where id = r.shop_id;
  insert into public.notifications (user_id, title, body, url)
  select p.id, left('🚩 Ulasan dilaporkan · ' || s.name, 120),
         left(coalesce(nullif(btrim(p_reason), ''), 'Tanpa alasan') || ' — "' || coalesce(r.body, r.rating || ' bintang') || '"', 300), '/toko/' || s.slug || '#ulasan'
  from public.profiles p where p.role = 'super_admin';
end $$;

-- Admin menyembunyikan / menampilkan ulasan.
create or replace function public.shop_review_hide(p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Khusus admin'; end if;
  update public.shop_reviews set hidden = p_on where id = p_id;
end $$;
revoke execute on function public.shop_review_reply(uuid, text), public.shop_review_report(uuid, text), public.shop_review_hide(uuid, boolean) from public, anon;
grant execute on function public.shop_review_reply(uuid, text), public.shop_review_report(uuid, text), public.shop_review_hide(uuid, boolean) to authenticated, service_role;

-- Rata-rata bintang untuk daftar etalase.
create or replace function public.shop_ratings(p_shops uuid[]) returns table (shop_id uuid, avg numeric, n bigint)
language sql stable security definer set search_path = '' as $$
  select r.shop_id, round(avg(r.rating), 1), count(*) from public.shop_reviews r
  where r.shop_id = any (p_shops[1:300]) and not r.hidden group by r.shop_id;
$$;
revoke execute on function public.shop_ratings(uuid[]) from public;
grant execute on function public.shop_ratings(uuid[]) to anon, authenticated, service_role;

-- 4. Performa harian (hanya jumlah).
create table if not exists public.shop_stats (
  shop_id uuid not null references public.shops (id) on delete cascade,
  day date not null,
  views int not null default 0,
  wa int not null default 0,
  maps int not null default 0,
  phone int not null default 0,
  link int not null default 0,
  share int not null default 0,
  primary key (shop_id, day)
);
alter table public.shop_stats enable row level security;
drop policy if exists shop_stats_select on public.shop_stats;
create policy shop_stats_select on public.shop_stats for select to authenticated using (public.shop_can(shop_id, 'laporan'));
revoke all on public.shop_stats from anon, authenticated;
grant select on public.shop_stats to authenticated;
grant all on public.shop_stats to service_role;

create or replace function public.shop_track(p_shop uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('views', 'wa', 'maps', 'phone', 'link', 'share') then return; end if;
  if not exists (select 1 from public.shops where id = p_shop and published and owner_id is distinct from auth.uid()) then return; end if;
  insert into public.shop_stats as t (shop_id, day, views, wa, maps, phone, link, share)
  values (p_shop, (now() at time zone 'Asia/Jakarta')::date, (p_kind = 'views')::int, (p_kind = 'wa')::int, (p_kind = 'maps')::int, (p_kind = 'phone')::int, (p_kind = 'link')::int, (p_kind = 'share')::int)
  on conflict (shop_id, day) do update set
    views = t.views + excluded.views, wa = t.wa + excluded.wa, maps = t.maps + excluded.maps,
    phone = t.phone + excluded.phone, link = t.link + excluded.link, share = t.share + excluded.share;
end $$;
revoke execute on function public.shop_track(uuid, text) from public;
grant execute on function public.shop_track(uuid, text) to anon, authenticated, service_role;

-- Kunjungan etalase juga masuk ke angka harian.
create or replace function public.shop_view(p_shop uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.shops set views = views + 1 where id = p_shop and published;
  perform public.shop_track(p_shop, 'views');
end $$;
grant execute on function public.shop_view(uuid) to anon, authenticated;

-- 5. Penjelasan paket (hanya bila belum diubah admin sejak SQL 057).
update public.plan_features set
  description = 'Etalase online sendiri dengan profil lengkap (jam buka per hari, galeri foto, fasilitas, area layanan, kabar & promo, ulasan pembeli, angka kunjungan) + Kasir (scan Kartu Member, bayar ke dompet), stok & modal, data pelanggan, dan laporan usaha. Khusus Plus & Pro AI. Pro AI: tulisan profil, kabar, dan balasan ulasan dibantu AI.'
where key = 'shop' and description = 'Etalase online + Kasir (scan Kartu Member, bayar ke dompet), stok & modal, data pelanggan, dan laporan usaha. Khusus Plus & Pro AI.';
notify pgrst, 'reload schema';
