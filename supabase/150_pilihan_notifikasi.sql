-- 150: Pilihan notifikasi per member (Ridha, 27 Des 2026).
--   * notif_prefs.off = jenis notifikasi yang dimatikan member. Kosong / tidak ada baris = semua menyala.
--     Jenisnya di src/lib/notif-kinds.ts (misalnya 'pagi', 'malam', 'tantangan', 'ikhtiar_sapa').
--   * Hanya mematikan notifikasi HP dan pop-up. Lonceng tetap terisi, jadi tidak ada kabar yang hilang.
--   * Pengingat sholat dan pengingat bacaan tetap memakai tombolnya sendiri di Ikhtiar Langit (SQL 141).
-- Sebelum dijalankan: semua notifikasi terkirim seperti biasa, tombolnya belum bisa disimpan.
-- Aman dijalankan ulang.

create table if not exists public.notif_prefs (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  off text[] not null default '{}' check (cardinality(off) <= 30 and pg_column_size(off) < 2000),
  updated_at timestamptz not null default now()
);
create index if not exists notif_prefs_off_idx on public.notif_prefs using gin (off);

alter table public.notif_prefs enable row level security;
drop policy if exists notif_prefs_own on public.notif_prefs;
create policy notif_prefs_own on public.notif_prefs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.notif_prefs from anon;
grant select, insert, update, delete on public.notif_prefs to authenticated;
grant all on public.notif_prefs to service_role;

notify pgrst, 'reload schema';
