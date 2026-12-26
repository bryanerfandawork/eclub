-- 145: Al-Qur'an di Ikhtiar Langit (Ridha, 26 Des 2026). Jalankan setelah 144.
--   - quran_state    : tanda berhenti, posisi terakhir, target harian, jeda, dan putaran khatam. DATA PRIBADI, hanya pemiliknya yang bisa membaca.
--   - quran_sessions : riwayat membaca (kapan mulai, kapan berhenti, dari ayat mana sampai ayat mana).
--   - quran_marks    : ayat yang disimpan beserta catatannya.
--   - Pengingat "Baca Al-Qur'an" memakai tabel pengingat Ikhtiar Langit yang sudah ada.
--   - Teks Al-Qur'an TIDAK disimpan di database. Teksnya ada di aplikasi (public/quran/v1).
-- Aman dijalankan ulang.

create table if not exists public.quran_state (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  -- Tanda berhenti yang dipasang sendiri.
  stop_s smallint check (stop_s between 1 and 114),
  stop_a smallint check (stop_a between 1 and 286),
  stop_at timestamptz,
  -- Halaman terakhir yang dibuka, tercatat sendiri.
  last_s smallint check (last_s between 1 and 114),
  last_a smallint check (last_a between 1 and 286),
  last_at timestamptz,
  goal smallint not null default 1 check (goal between 1 and 604),
  -- Rencana khatam (Plus): ingin selesai tanggal berapa.
  finish_on date,
  paused_until date,
  prefs_at timestamptz,
  -- Halaman yang sudah selesai pada putaran khatam yang sedang berjalan.
  read_pages smallint[] not null default '{}' check (cardinality(read_pages) <= 604),
  -- Naik setiap khatam atau mulai lagi dari awal, supaya HP lain ikut memulai putaran baru.
  round int not null default 1 check (round between 1 and 100000),
  khatam int not null default 0 check (khatam between 0 and 10000),
  updated_at timestamptz not null default now()
);

create table if not exists public.quran_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  from_s smallint not null check (from_s between 1 and 114),
  from_a smallint not null check (from_a between 1 and 286),
  to_s smallint not null check (to_s between 1 and 114),
  to_a smallint not null check (to_a between 1 and 286),
  pages smallint[] not null default '{}' check (cardinality(pages) <= 604),
  -- true = berhenti dengan menekan tanda berhenti.
  marked boolean not null default false,
  created_at timestamptz not null default now(),
  check (ended_at >= started_at)
);
create index if not exists quran_sessions_user_day_idx on public.quran_sessions (user_id, day desc);

create table if not exists public.quran_marks (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  s smallint not null check (s between 1 and 114),
  a smallint not null check (a between 1 and 286),
  note text check (char_length(note) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, s, a)
);

do $$
declare t text;
begin
  foreach t in array array['quran_state', 'quran_sessions', 'quran_marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format('create policy %I on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t || '_own', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Pengingat "Baca Al-Qur'an".
alter table public.ikhtiar_reminders drop constraint if exists ikhtiar_reminders_set_key_check;
alter table public.ikhtiar_reminders add constraint ikhtiar_reminders_set_key_check
  check (set_key in ('afirmasi', 'quran') or set_key ~ '^[cri]:[a-z0-9_-]{2,40}$');

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('quran_marks', 'Al-Qur''an: simpan ayat',
   'Jumlah ayat yang bisa disimpan. Tanda berhenti tidak dihitung dan terbuka untuk semua paket.',
   5, null, null, 'ayat', true, 18),
  ('quran_full', 'Al-Qur''an: rencana khatam, catatan & riwayat penuh',
   'Rencana khatam dengan tanggal selesai, catatan di setiap ayat, dan seluruh riwayat baca. Gratis: membaca, arti, suara, tanda berhenti, target harian, dan riwayat 7 hari.',
   0, null, null, null, true, 18)
on conflict (key) do nothing;

-- Tampil atau sembunyi untuk semua anggota. Diubah lewat Admin > Paket.
insert into public.app_settings (key, value) values ('quran_enabled', 'true'::jsonb) on conflict (key) do nothing;

notify pgrst, 'reload schema';
