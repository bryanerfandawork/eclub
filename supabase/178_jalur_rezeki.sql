-- EClub v0.98.0: batas paket Tes Jalur Rezeki supaya bisa diubah di Admin > Paket.
-- Tesnya sudah jalan tanpa SQL ini (memakai nilai bawaan di src/lib/plans.ts). Hasil tes memakai tabel assessment_results yang sudah ada.
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run. Aman dijalankan ulang.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('jalur_test', 'Tes Jalur Rezeki', 'Temukan pekerjaan yang paling menghidupkan Anda dari delapan jalur, lengkap dengan grafik jaring laba-laba. Gratis: sekali dalam 3 bulan. Plus: ulangi kapan saja.', 1, null, null, 'kali / 3 bulan', true, 46),
  ('jalur_report', 'Analisa lengkap Jalur Rezeki', 'Gabungan dua jalur teratas, pekerjaan yang belum mendapat tempat dan yang menguras tenaga, jebakan uang, ide penghasilan, rekan pelengkap, rencana 4 minggu, dan simpan PDF. Pro AI: dibahas dengan Coach AI.', 0, null, null, null, true, 47)
on conflict (key) do nothing;
