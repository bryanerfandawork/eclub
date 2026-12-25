-- 141: Ikhtiar Langit (Ridha, 26 Des 2026). Jalankan setelah 140.
--   - ikhtiar_prefs     : pilihan agama & pengingat sholat. DATA PRIBADI: hanya pemiliknya yang bisa membaca, admin pun tidak lewat aplikasi.
--   - ikhtiar_items     : bacaan buatan sendiri.
--   - ikhtiar_sessions  : hitungan yang sedang berjalan / selesai, jadi bisa dijeda dan dilanjutkan dari HP mana pun.
--   - ikhtiar_reminders : jam pengingat doa, dzikir, afirmasi.
--   - ikhtiar_sent      : catatan pengingat yang sudah terkirim supaya tidak dobel (hanya server).
--   - amalan_logs       : batas hitungan dinaikkan supaya shalawat 1.000x atau 4.444x bisa dicatat.
--   - Pengiriman memakai jadwal 5 menit yang sudah ada (SQL 042), tidak ada jadwal baru.
-- Aman dijalankan ulang.

create table if not exists public.ikhtiar_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  faith text check (faith in ('islam', 'kristen', 'katolik', 'hindu', 'buddha', 'konghucu', 'umum')),
  pray_on boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists ikhtiar_prefs_pray_idx on public.ikhtiar_prefs (user_id) where pray_on;

create table if not exists public.ikhtiar_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  body text check (char_length(body) <= 1500),
  target int not null default 33 check (target between 1 and 100000),
  created_at timestamptz not null default now()
);
create index if not exists ikhtiar_items_user_idx on public.ikhtiar_items (user_id, created_at);

create table if not exists public.ikhtiar_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  -- 'c:bakda' = rangkaian, 'r:shalawat1000' = satu bacaan, 'i:<id>' = bacaan sendiri.
  set_key text not null check (set_key ~ '^[cri]:[a-z0-9_-]{2,40}$'),
  -- Waktu sholat (subuh..isya) untuk dzikir sesudah sholat. Kosong = bacaan bebas.
  slot text not null default '' check (slot in ('', 'subuh', 'dzuhur', 'ashar', 'maghrib', 'isya')),
  day date not null default (now() at time zone 'Asia/Jakarta')::date,
  -- [{"k": "subhanallah", "n": 33, "c": 12}, ...]  n = target, c = sudah dibaca.
  steps jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 30 and pg_column_size(steps) < 6000),
  status text not null default 'open' check (status in ('open', 'done', 'dropped')),
  updated_at timestamptz not null default now(),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists ikhtiar_sessions_open_uq on public.ikhtiar_sessions (user_id, set_key, slot) where status = 'open';
create index if not exists ikhtiar_sessions_user_day_idx on public.ikhtiar_sessions (user_id, day desc);
create index if not exists ikhtiar_sessions_idle_idx on public.ikhtiar_sessions (updated_at) where status = 'open';

create table if not exists public.ikhtiar_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  set_key text not null check (set_key = 'afirmasi' or set_key ~ '^[cri]:[a-z0-9_-]{2,40}$'),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  times text[] not null check (cardinality(times) between 1 and 3 and array_to_string(times, ',') ~ '^([01][0-9]|2[0-3]):[0-5][0-9](,([01][0-9]|2[0-3]):[0-5][0-9])*$'),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, set_key)
);
create index if not exists ikhtiar_reminders_on_idx on public.ikhtiar_reminders (id) where enabled;

do $$
declare t text;
begin
  foreach t in array array['ikhtiar_prefs', 'ikhtiar_items', 'ikhtiar_sessions', 'ikhtiar_reminders'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format('create policy %I on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t || '_own', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

create table if not exists public.ikhtiar_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  k text not null check (char_length(k) between 1 and 60),
  sent_at timestamptz not null default now(),
  primary key (user_id, day, k)
);
create index if not exists ikhtiar_sent_day_idx on public.ikhtiar_sent (day);
alter table public.ikhtiar_sent enable row level security;
revoke all on public.ikhtiar_sent from anon, authenticated;
grant all on public.ikhtiar_sent to service_role;

-- Batas lama (1.000 bacaan, 2 jam) terlalu kecil untuk shalawat 4.444x yang dicicil.
alter table public.amalan_logs drop constraint if exists amalan_logs_chk;
alter table public.amalan_logs add constraint amalan_logs_chk check (
  kind in ('dzikir', 'doa', 'afirmasi')
  and item ~ '^[a-z0-9_]{2,32}$'
  and char_length(label) between 1 and 120
  and target between 1 and 1000000
  and said between 0 and 1000000
  and game ~ '^[a-z_]{2,20}$'
  and level between 1 and 5
  and seconds between 0 and 7200
);

-- Perbaikan: nama klaim poin "amalan_1" memuat angka, sedangkan aturan SQL 082 hanya menerima huruf,
-- jadi poin Doa & Afirmasi selama ini tidak pernah masuk.
alter table public.game_claims drop constraint if exists game_claims_kind_chk;
alter table public.game_claims add constraint game_claims_kind_chk check (kind ~ '^[a-z0-9_]{2,24}$');

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('ikhtiar_full', 'Ikhtiar Langit: hitung semua bacaan',
   'Penghitung untuk semua dzikir, shalawat, doa, dan rangkaian (dzikir pagi petang, wirid, Rosario, japa, dan lainnya). Gratis: semua teks bisa dibaca, penghitung untuk bacaan dasar termasuk dzikir sesudah sholat 33x.',
   0, null, null, null, true, 18),
  ('ikhtiar_custom', 'Ikhtiar Langit: bacaan sendiri',
   'Tulis bacaan sendiri dan tentukan jumlahnya, bisa dijeda dan dilanjutkan kapan saja.',
   1, null, null, 'bacaan', true, 18),
  ('ikhtiar_remind', 'Ikhtiar Langit: pengingat doa, dzikir & afirmasi',
   'Pengingat HP pada jam pilihan sendiri. Gratis: 1 bacaan, 1 jam. Plus: semua bacaan, sampai 3 jam per bacaan. Pengingat 5 waktu sholat terbuka untuk semua paket.',
   1, null, null, 'bacaan', true, 18)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
