-- 055 · Penanda "sudah tersambung" untuk kalender.
--   feed_seen_at = kapan terakhir Google/Apple Calendar mengambil tautan kalender EClub.
-- Aman dijalankan ulang. Butuh SQL 042 sudah dijalankan.
alter table public.calendar_links add column if not exists feed_seen_at timestamptz;
grant select, insert, update, delete on public.calendar_links to authenticated;
grant all on public.calendar_links to service_role;
