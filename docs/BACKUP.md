# Cadangan data EClub

Supabase paket gratis **tidak** membuat cadangan harian. Workflow `.github/workflows/backup-db.yml` membuat cadangan sendiri setiap hari pukul 02.00 WIB.

- Isi: `roles.sql`, `schema.sql`, `data.sql` (hasil `supabase db dump`), dibungkus `tar.gz` lalu dienkripsi AES-256 (`gpg`) dengan `BACKUP_PASSPHRASE`.
- Disimpan sebagai **artifact** GitHub Actions selama **14 hari** (lalu terhapus otomatis). Tidak pernah masuk ke kode repo.
- Repo publik: artifact bisa diunduh orang lain, karena itu enkripsi wajib. Workflow menolak jalan tanpa passphrase ≥16 karakter.
- Tidak termasuk: file di Supabase Storage (foto/avatar yang diunggah). Bukti tugas di Google Drive milik member tetap aman di Drive mereka.
- Nanti setelah Supabase **Pro**: ada backup harian bawaan (7 hari) + opsi PITR. Workflow ini boleh tetap jalan sebagai cadangan kedua.

## Secret yang perlu diisi (sekali)
GitHub repo › Settings › Secrets and variables › Actions › New repository secret:
1. `SUPABASE_DB_URL`: Supabase › tombol **Connect** (atas) › **Session pooler** › salin URI, ganti `[YOUR-PASSWORD]` dengan password database. Pakai Session pooler (port 5432 di `pooler.supabase.com`), bukan Direct (GitHub tidak punya IPv6).
2. `BACKUP_PASSPHRASE`: kata sandi panjang (≥16 karakter). Simpan juga di tempat aman (mis. pengelola sandi). Hilang = cadangan tidak bisa dibuka.

Uji: Actions › Cadangan database › Run workflow. Hijau + ada artifact = berhasil.

## Memulihkan
1. Actions › run terakhir yang hijau › unduh artifact (zip) › ekstrak `eclub-db-…tar.gz.gpg`.
2. `gpg -d eclub-db-….tar.gz.gpg | tar -xz` (masukkan passphrase).
3. Ke database tujuan (sebaiknya project Supabase baru dulu, jangan langsung timpa produksi):
   ```
   psql --single-transaction -v ON_ERROR_STOP=1 -f roles.sql -f schema.sql \
     -c 'SET session_replication_role = replica' -f data.sql --dbname "$URL_TUJUAN"
   ```
   (cara resmi Supabase: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
