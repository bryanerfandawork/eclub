-- EClub SQL 170: acara dengan halaman sendiri boleh punya banyak jadwal (Nyala Lagi jadi kegiatan rutin, 1 Jan 2027)
-- Jalankan di Supabase SQL Editor sesudah SQL 168. Aman dijalankan ulang. Tidak mengubah acara atau peserta yang sudah ada.
-- Sesudah ini jangan menjalankan ulang SQL 168.

drop index if exists public.events_slug_key;
create index if not exists events_slug_starts on public.events (slug, starts_at) where slug is not null;

notify pgrst, 'reload schema';
