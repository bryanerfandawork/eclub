-- 179: Mimpi yang terasa dan panduan hari (Ridha, 1 Jan 2027). Jalankan setelah 178.
--   - dreams.scene, dream_photos : animasi pilihan atau satu foto kecil untuk tiap mimpi. Hanya pemiliknya yang bisa melihat.
--   - dream_days()  : berapa hari sebuah mimpi sudah digerakkan (ada langkah selesai atau uang disisihkan). Membuat gambarnya makin jelas.
--   - day_picks     : 1 sampai 3 hal penting pilihan anggota untuk satu hari. Isinya id rencana, tugas, atau poin yang sudah ada.
--   - day_guide     : jam mulai 4 bagian hari pilihan sendiri (Plus dan Pro AI).
--   - Fitur paket day_guide.
-- DATA PRIBADI, hanya pemiliknya yang bisa membaca. Aman dijalankan ulang.

-- 1. Gambar mimpi: animasi bawaan (dreams.scene) atau satu foto sendiri.
--    Foto dikecilkan di HP sampai sekitar 60 KB, satu per mimpi, dan foto lama langsung tertimpa. Disimpan sebagai baris biasa,
--    jadi ikut terhapus bersama mimpinya dan ikut Backup & Restore tanpa jalur khusus.
alter table public.dreams add column if not exists scene text;
alter table public.dreams drop constraint if exists dreams_scene_len;
alter table public.dreams add constraint dreams_scene_len check (scene is null or scene ~ '^[a-z]{2,20}$');

create table if not exists public.dream_photos (
  dream_id uuid primary key references public.dreams (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mime text not null check (mime in ('image/webp', 'image/jpeg')),
  data text not null check (length(data) between 100 and 110000 and data ~ '^[A-Za-z0-9+/]+=*$'),
  updated_at timestamptz not null default now()
);
create index if not exists dream_photos_user_idx on public.dream_photos (user_id);
alter table public.dream_photos enable row level security;
drop policy if exists dream_photos_own on public.dream_photos;
create policy dream_photos_own on public.dream_photos for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.dreams d where d.id = dream_id and d.user_id = auth.uid()));
revoke all on public.dream_photos from anon, authenticated;
grant select, insert, update, delete on public.dream_photos to authenticated;
grant all on public.dream_photos to service_role;

-- 2. Berapa hari mimpi ini digerakkan. Memakai hak akses pemanggil, jadi hanya menghitung catatan miliknya.
create or replace function public.dream_days(p_dream uuid) returns integer
language sql stable set search_path = '' as $$
  select count(*)::integer from (
    select a.action_date as d from public.daily_actions a where a.user_id = auth.uid() and a.dream_id = p_dream and a.done
    union
    select (f.created_at at time zone 'Asia/Jakarta')::date from public.fin_dream_funds f
      where f.user_id = auth.uid() and f.dream_id = p_dream and f.kind = 'save'
  ) x;
$$;
revoke all on function public.dream_days(uuid) from public, anon;
grant execute on function public.dream_days(uuid) to authenticated;

-- 3. Hal penting hari ini.
create table if not exists public.day_picks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  items uuid[] not null default '{}' check (cardinality(items) <= 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.day_picks enable row level security;
drop policy if exists day_picks_own on public.day_picks;
create policy day_picks_own on public.day_picks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.day_picks from anon, authenticated;
grant select, insert, update, delete on public.day_picks to authenticated;
grant all on public.day_picks to service_role;

-- 4. Jam mulai tiap bagian hari, dalam menit sejak 00.00 WIB: pagi, kerja fokus, urusan tim, malam.
create table if not exists public.day_guide (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  starts integer[] not null check (cardinality(starts) = 4 and starts[1] >= 0 and starts[1] < starts[2] and starts[2] < starts[3] and starts[3] < starts[4] and starts[4] < 1440),
  updated_at timestamptz not null default now()
);
alter table public.day_guide enable row level security;
drop policy if exists day_guide_own on public.day_guide;
create policy day_guide_own on public.day_guide for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.day_guide from anon, authenticated;
grant select, insert, update, delete on public.day_guide to authenticated;
grant all on public.day_guide to service_role;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('day_guide', 'Panduan hari: atur jam sendiri', 'Tombol Sekarang ngapain, 4 bagian hari, dan memilih 1 sampai 3 hal penting terbuka untuk semua paket. Plus & Pro AI: jam setiap bagian hari bisa diatur sendiri. Pro AI: AI mengusulkan hal terpenting dan membaca kapan Anda paling fokus.', 0, null, null, null, true, 13)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
