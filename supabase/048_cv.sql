-- 048: CV Saya (Profil > CV). Khusus EClub Plus & Pro AI.
-- Jalankan SETELAH PR-nya di-merge. Aman dijalankan ulang.
--
-- Cara kerjanya:
-- - cv_profiles: data utama CV (judul profesi, ringkasan, kontak tambahan, keahlian, bahasa).
-- - cv_entries: isi CV per baris (pengalaman, pendidikan, project, organisasi, pelatihan, sertifikat, prestasi).
--   Baris yang ditarik dari EClub (Aktivitas, Acara, kelas, sertifikat, mimpi tercapai) menyimpan source + source_id.
--   included = true artinya pengguna setuju dimasukkan ke CV; false = dilewati (tidak ditawarkan lagi).

create table if not exists public.cv_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  headline text check (headline is null or char_length(headline) <= 120),
  summary text check (summary is null or char_length(summary) <= 1500),
  phone text check (phone is null or char_length(phone) <= 30),
  email text check (email is null or char_length(email) <= 120),
  city text check (city is null or char_length(city) <= 80),
  links text check (links is null or char_length(links) <= 300),
  skills text[] not null default '{}',
  languages text[] not null default '{}',
  -- Analisis AI terakhir (Pro AI), disimpan supaya tidak memotong kredit berulang.
  ai_analysis jsonb,
  ai_analysis_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.cv_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  section text not null check (section in ('experience', 'education', 'project', 'organization', 'training', 'certification', 'award')),
  title text not null check (char_length(title) between 1 and 120),
  org text check (org is null or char_length(org) <= 120),
  location text check (location is null or char_length(location) <= 80),
  start_date date,
  end_date date,
  is_current boolean not null default false,
  -- Narasi capaian: satu poin per baris.
  description text check (description is null or char_length(description) <= 2000),
  source text not null default 'manual' check (source in ('manual', 'workspace', 'agenda', 'course', 'certificate', 'event', 'dream', 'book')),
  source_id text,
  -- Tanggal ikut sumbernya (otomatis diperbarui) selama belum diubah manual.
  auto_dates boolean not null default true,
  included boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index if not exists cv_entries_user_idx on public.cv_entries (user_id, section, sort);
create unique index if not exists cv_entries_source_uq on public.cv_entries (user_id, source, source_id) where source_id is not null;

alter table public.cv_profiles enable row level security;
alter table public.cv_entries enable row level security;

drop policy if exists "cv profil milik sendiri" on public.cv_profiles;
create policy "cv profil milik sendiri" on public.cv_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "cv isi milik sendiri" on public.cv_entries;
create policy "cv isi milik sendiri" on public.cv_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.cv_profiles to authenticated;
grant select, insert, update, delete on public.cv_entries to authenticated;

-- Fitur di Admin > Paket: Gratis 0 (terkunci), Plus & Pro AI terbuka.
insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
  values ('cv', 'CV otomatis', 'CV standar perusahaan (ramah ATS) yang tersusun dari Aktivitas, Acara, kelas, dan sertifikat Anda. Anda memilih mana yang masuk, lengkap dengan narasi capaian, analisis kelebihan & kekurangan, dan cetak PDF. Pro AI: AI memoles narasi & ringkasan.', 0, null, null, true, 41)
  on conflict (key) do nothing;
