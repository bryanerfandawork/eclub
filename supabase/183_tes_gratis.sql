-- EClub v0.110.0: tes gratis hanya Growth Stage. Talent Type dan Life Balance menjadi fitur Plus (Ridha, 1 Jan 2027).
-- Aplikasi sudah mengikuti aturan ini tanpa SQL. File ini membuat batasnya bisa diubah di Admin > Paket.
-- Hasil tes yang sudah ada tidak diubah dan tetap bisa dilihat pemiliknya.
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run. Aman dijalankan ulang.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('jalur_test', 'Talent Type', 'Kenali bakat bawaan Anda dari delapan tipe, lengkap dengan grafik jaring laba-laba. Khusus Plus dan Pro AI. Hasil yang sudah ada tetap bisa dilihat.', 0, null, null, 'kali / 3 bulan', true, 46),
  ('wheel_test', 'Life Balance', 'Cek 8 bagian hidup dalam 2 menit dan lihat perubahannya setiap bulan. Khusus Plus dan Pro AI. Hasil yang sudah ada tetap bisa dilihat.', 0, null, null, null, true, 48)
on conflict (key) do nothing;

-- Baris dari SQL 178 diganti satu kali. Setelah itu, perubahan dari Admin tidak tertimpa walau file ini dijalankan lagi.
update public.plan_features
set label = 'Talent Type',
    description = 'Kenali bakat bawaan Anda dari delapan tipe, lengkap dengan grafik jaring laba-laba. Khusus Plus dan Pro AI. Hasil yang sudah ada tetap bisa dilihat.',
    free_limit = 0
where key = 'jalur_test' and description like '%Gratis: sekali dalam 3 bulan%';
