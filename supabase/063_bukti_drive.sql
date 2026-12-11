-- 063: Bukti / nota di Google Drive (link disimpan di EClub).
-- File disimpan di Google Drive milik member sendiri. EClub hanya menyimpan link-nya.
-- Aktivitas sudah punya kolom ws_tasks.proof_link (SQL 028), jadi di sini hanya Keuangan.

alter table public.fin_transactions add column if not exists proof_url text;
do $$ begin
  alter table public.fin_transactions add constraint fin_tx_proof_chk
    check (proof_url is null or (char_length(proof_url) <= 500 and proof_url ~ '^https://'));
exception when duplicate_object then null; end $$;

-- Hak akses tabel tetap sama (ditulis ulang supaya pasti).
grant select, insert, update, delete on public.fin_transactions to authenticated;

-- Admin > Paket: siapa yang boleh pakai tombol "Upload ke Google Drive".
-- Kosong (null) = tanpa batas / boleh. 0 = tidak boleh (kunci Plus).
-- Tempel link manual selalu boleh untuk semua.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('drive_upload', 'Upload bukti ke Google Drive', 'Foto nota & bukti pekerjaan langsung tersimpan di Google Drive Anda sendiri, linknya otomatis tercatat di Keuangan dan Aktivitas. Tempel link manual selalu gratis.', null, null, null, null, true, 43)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
