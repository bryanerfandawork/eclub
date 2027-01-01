-- 175: Al-Qur'an, bacaan rutin terpisah dari surat lain (Ridha, 1 Jan 2027). Jalankan setelah 174.
--   - quran_state.stop_s / stop_a : tempat bacaan rutin. Tidak berubah saat membuka surat lain.
--   - quran_state.lain            : surat lain yang dibaca di luar bacaan rutin, paling banyak 12.
--                                   Bentuknya [{"k": surat awal, "s": surat, "a": ayat, "at": jam}].
-- DATA PRIBADI, hanya pemiliknya yang bisa membaca (aturan tabelnya sudah ada di SQL 145).
-- Aman dijalankan ulang. Sebelum dijalankan, surat lain tetap tercatat di HP masing-masing.

alter table public.quran_state add column if not exists lain jsonb not null default '[]'::jsonb;
alter table public.quran_state drop constraint if exists quran_state_lain_check;
alter table public.quran_state add constraint quran_state_lain_check
  check (case when jsonb_typeof(lain) = 'array' then jsonb_array_length(lain) <= 12 else false end);

notify pgrst, 'reload schema';
