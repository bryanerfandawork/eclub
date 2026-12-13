-- 080: Bukti (foto, video, dokumen) disimpan di penyimpanan EClub sendiri, bukan Drive anggota.
-- Alasan (Ridha, 13 Des 2026): file di Drive anggota sering tetap "minta akses" saat dibuka atasan.
-- Folder "bukti" PUBLIK: siapa pun yang punya link bisa melihat, tanpa login, tanpa minta izin.
-- Unggah hanya lewat link sekali pakai dari server EClub (/api/bukti/upload), jadi tidak perlu policy insert.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'bukti', 'bukti', true, 52428800,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
    'application/pdf',
    'video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "bukti dibaca publik" on storage.objects;
create policy "bukti dibaca publik" on storage.objects for select using (bucket_id = 'bukti');

-- Nama fitur di Admin > Paket & halaman Paket ikut diperbarui.
update public.plan_features
   set label = 'Upload bukti (foto, video, dokumen)',
       description = 'Foto nota & bukti pekerjaan langsung tersimpan aman di EClub, linknya otomatis tercatat di Keuangan dan Aktivitas dan bisa dibuka atasan tanpa minta izin. Tempel link manual selalu gratis.'
 where key = 'drive_upload';
