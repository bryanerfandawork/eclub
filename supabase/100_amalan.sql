-- 100: Game Doa & Afirmasi (Amalan Baik) di Taman Tumbuh (Ridha, 19 Des 2026).
--   - amalan_logs: satu baris per permainan yang selesai (dzikir / doa / afirmasi). Hanya hitungan,
--     TIDAK ada rekaman suara (suara tidak pernah dikirim ke server EClub).
--   - Masuk ke hitungan konsisten (hari terisi) + poin lewat game_claims (amalan_1..3, 5 poin, maks 3x/hari).
--   - Paket: fitur amalan_game (Gratis 0 = hanya melihat pilihan; Plus ke atas main sepuasnya. Isi angka >0 = Gratis boleh main Afirmasi dasar + Lompat sebanyak itu per hari). Ubah di Admin > Paket.
-- Aman dijalankan ulang.

create table if not exists public.amalan_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null default (now() at time zone 'Asia/Jakarta')::date,
  kind text not null,
  item text not null,
  label text not null,
  target int not null,
  said int not null,
  game text not null,
  level int not null default 1,
  seconds int not null default 0,
  created_at timestamptz not null default now()
);
do $$ begin
  alter table public.amalan_logs add constraint amalan_logs_chk check (
    kind in ('dzikir', 'doa', 'afirmasi')
    and item ~ '^[a-z0-9_]{2,32}$'
    and char_length(label) between 1 and 120
    and target between 1 and 1000
    and said between 0 and 1000
    and game ~ '^[a-z_]{2,20}$'
    and level between 1 and 5
    and seconds between 0 and 7200
  );
exception when duplicate_object then null; end $$;
create index if not exists amalan_logs_user_day on public.amalan_logs (user_id, day desc);

alter table public.amalan_logs enable row level security;
drop policy if exists amalan_logs_select on public.amalan_logs;
create policy amalan_logs_select on public.amalan_logs for select using (auth.uid() = user_id);
drop policy if exists amalan_logs_insert on public.amalan_logs;
create policy amalan_logs_insert on public.amalan_logs for insert
  with check (auth.uid() = user_id and day = (now() at time zone 'Asia/Jakarta')::date);
drop policy if exists amalan_logs_delete on public.amalan_logs;
create policy amalan_logs_delete on public.amalan_logs for delete using (auth.uid() = user_id);
grant select, insert, delete on public.amalan_logs to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('amalan_game', 'Game Doa & Afirmasi',
    'Ucapkan dzikir, doa, atau afirmasi, avatar ikut bermain (lompat, potong buah, panah bintang). Gratis: bisa melihat semua pilihan, main khusus Plus ke atas. Plus: semua dzikir, doa, afirmasi, semua permainan & level, plus Laporan Amalan. Pro AI: afirmasi pribadi dari mimpi & tugas Anda.',
    0, null, null, 'main/hari', true, 18)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
