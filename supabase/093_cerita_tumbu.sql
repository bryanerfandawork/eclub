-- 093_cerita_tumbu.sql  (Ridha, 14 Des 2026)
-- Cerita ke Tumbu di Taman Tumbuh: member bercerita ke avatarnya, avatar membalas dengan empati.
--   Gratis : balasan empati + ekspresi avatar ikut cerita + cerita baik disimpan jadi syukur.
--   Plus   : cerita otomatis mengisi laporan (centang kebiasaan, tandai rencana selesai, rencana baru, uang) dengan pratinjau.
--   Pro AI : balasan AI lebih pribadi (kuota pesan AI, 1 kredit per cerita).
-- Aman dijalankan ulang. Tidak ada tabel baru: hanya baris paket di Admin > Paket.

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('story_smart', 'Cerita ke Tumbu: isi laporan otomatis',
    'Cerita ke avatar di Taman langsung jadi isian laporan: kebiasaan dicentang, rencana yang sudah dikerjakan ditandai selesai, rencana baru, dan catatan uang (dicek dulu sebelum disimpan). Akun Gratis tetap bisa bercerita, dibalas dengan empati, dan ceritanya disimpan sebagai syukur.',
    0, null, null, null, true, 19)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
