-- EClub 091: Catat keuangan punya 2 isian teks.
--   note   = keterangan singkat "uangnya untuk apa" (sudah ada, tampil sebagai nama transaksi)
--   detail = catatan / deskripsi panjang (opsional, baru)
alter table public.fin_transactions add column if not exists detail text;
alter table public.fin_transactions drop constraint if exists fin_transactions_detail_len;
alter table public.fin_transactions add constraint fin_transactions_detail_len check (detail is null or char_length(detail) <= 1000);
notify pgrst, 'reload schema';
