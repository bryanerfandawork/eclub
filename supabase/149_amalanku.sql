-- 149: Amalanku di Ikhtiar Langit (Ridha, 27 Des 2026).
--   * ikhtiar_amalan = daftar amalan pilihan member: bacaan (r:), rangkaian (c:), bacaan sendiri (i:), atau perbuatan (a:, misalnya sholat Dhuha).
--     Isinya hanya kunci dan waktunya. Yang ditambahkan dari Diary disimpan tanpa keterangan asalnya.
--   * ikhtiar_amalan_logs = centang per hari. Bila Tantangan yang sama sedang berjalan, aplikasi mencentang keduanya sekaligus.
--   * Pribadi: hanya pemiliknya yang bisa membaca. Tidak pernah masuk Linimasa, Papan Juara, atau tim.
--   * Mencentang amalan = camilan "ibadah" untuk Teman Tumbuh (tetap paling banyak satu per hari). Tidak ada poin baru.
--   * Pengingat boleh untuk amalan perbuatan (a:).
-- Butuh SQL 141, 145, 147. Aman dijalankan ulang.

create table if not exists public.ikhtiar_amalan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  set_key text not null check (set_key ~ '^[acri]:[a-z0-9_-]{2,40}$'),
  waktu text not null default 'bebas' check (waktu in ('sepertiga', 'pagi', 'sholat', 'siang', 'petang', 'malam', 'tidur', 'bebas')),
  target integer check (target between 1 and 100000),
  hajat text check (hajat ~ '^[a-z]{2,20}$'),
  dream_id uuid references public.dreams (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists ikhtiar_amalan_aktif on public.ikhtiar_amalan (user_id, set_key) where active;
create index if not exists ikhtiar_amalan_dream on public.ikhtiar_amalan (dream_id) where dream_id is not null;

create table if not exists public.ikhtiar_amalan_logs (
  amalan_id uuid not null references public.ikhtiar_amalan (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  slots text[] not null default '{}' check (cardinality(slots) between 1 and 10),
  created_at timestamptz not null default now(),
  primary key (amalan_id, day)
);
create index if not exists ikhtiar_amalan_logs_day on public.ikhtiar_amalan_logs (user_id, day);

alter table public.ikhtiar_amalan enable row level security;
alter table public.ikhtiar_amalan_logs enable row level security;
drop policy if exists ikhtiar_amalan_own on public.ikhtiar_amalan;
create policy ikhtiar_amalan_own on public.ikhtiar_amalan for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and (dream_id is null or exists (select 1 from public.dreams d where d.id = dream_id)));
drop policy if exists ikhtiar_amalan_logs_own on public.ikhtiar_amalan_logs;
create policy ikhtiar_amalan_logs_own on public.ikhtiar_amalan_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.ikhtiar_amalan a where a.id = amalan_id and a.user_id = auth.uid()));
revoke all on public.ikhtiar_amalan, public.ikhtiar_amalan_logs from anon;
grant select, insert, update, delete on public.ikhtiar_amalan, public.ikhtiar_amalan_logs to authenticated;
grant all on public.ikhtiar_amalan, public.ikhtiar_amalan_logs to service_role;

-- Camilan "ibadah" untuk Teman Tumbuh.
drop trigger if exists tumbu_ibadah_amalanku on public.ikhtiar_amalan_logs;
create trigger tumbu_ibadah_amalanku after insert on public.ikhtiar_amalan_logs
  for each row execute function public.tumbu_feed('ibadah', 'user_id', 'day');

-- Pengingat untuk amalan perbuatan.
alter table public.ikhtiar_reminders drop constraint if exists ikhtiar_reminders_set_key_check;
alter table public.ikhtiar_reminders add constraint ikhtiar_reminders_set_key_check
  check (set_key in ('afirmasi', 'quran') or set_key ~ '^[acri]:[a-z0-9_-]{2,40}$');

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('ikhtiar_amalan', 'Ikhtiar Langit: Amalanku',
   'Jumlah amalan yang bisa dipantau setiap hari. Gratis: semua saran doa dan amalan bisa dibaca, 3 amalan dipantau, riwayat 7 hari. Plus: tanpa batas, riwayat 30 hari. Pro AI: susunan amalan dari cerita sendiri.',
   3, null, null, 'amalan', true, 18)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
