-- 113: Halaman Kreatif di Diary + gambar di Komunitas (Ridha, 21 Des 2026).
--   - diary_entries.kind: 'tulis' (catatan ketik biasa) atau 'kreatif' (kanvas: gambar, stiker, selotip, potongan kertas, foto).
--     page  = isi kanvas (JSON coretan & tempelan, maks ~2,5 MB). thumb = gambar kecil untuk daftar (maks ~80 KB).
--     Tetap di tabel diary_entries, jadi ikut kunci PIN Diary (RLS diary_open) tanpa aturan baru.
--   - Batas Gratis halaman kreatif terpisah dari 20 catatan ketik: fitur 'diary_kreatif' (Gratis 3 halaman/bulan).
--   - community_posts.image_path + folder 'komunitas' (privat, dibuka lewat tautan sementara): untuk
--     "Bagikan ke Komunitas" dari Halaman Kreatif (khusus Plus). Semua member bisa melihat gambarnya.
-- Aman dijalankan ulang.

alter table public.diary_entries add column if not exists kind text not null default 'tulis';
alter table public.diary_entries add column if not exists page jsonb;
alter table public.diary_entries add column if not exists thumb text;
do $$ begin
  alter table public.diary_entries add constraint diary_entries_kreatif_chk check (
    kind in ('tulis', 'kreatif')
    and (page is null or octet_length(page::text) <= 2600000)
    and (thumb is null or (char_length(thumb) <= 90000 and thumb ~ '^data:image/(webp|jpeg|png);base64,'))
  );
exception when duplicate_object then null; end $$;

-- Hitungan bulan ini: catatan ketik dan halaman kreatif punya batas sendiri-sendiri.
create or replace function public.diary_month_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.diary_entries
  where user_id = auth.uid() and kind = 'tulis'
    and created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
$$;

create or replace function public.diary_kreatif_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.diary_entries
  where user_id = auth.uid() and kind = 'kreatif'
    and created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
$$;
revoke all on function public.diary_kreatif_count() from public, anon;
grant execute on function public.diary_kreatif_count() to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('diary_kreatif', 'Halaman Kreatif (jurnal gambar)',
    'Jurnal bebas di Diary: tulis & gambar dengan pulpen, spidol, stabilo, crayon, kuas; stiker, selotip hias, potongan kertas & foto. Gratis: 3 halaman/bulan, pulpen & spidol, 12 warna, stiker dasar. Plus: tanpa batas, semua alat, warna & ketebalan bebas, semua stiker, bagikan ke Linimasa/Komunitas, unduh tanpa tanda. Pro AI: AI membaca tulisan tangan & usul kata stiker.',
    3, null, null, 'halaman/bulan', true, 28)
  on conflict (key) do nothing;

-- Komunitas: gambar dari Halaman Kreatif ------------------------------------------
alter table public.community_posts add column if not exists image_path text;
do $$ begin
  alter table public.community_posts add constraint community_posts_image_chk check (
    image_path is null or (image_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' and split_part(image_path, '/', 1) = user_id::text)
  );
exception when duplicate_object then null; end $$;

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
  values ('komunitas', 'komunitas', false, array['image/jpeg', 'image/png', 'image/webp'], 3145728)
  on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types, file_size_limit = excluded.file_size_limit;
drop policy if exists "komunitas unggah sendiri" on storage.objects;
create policy "komunitas unggah sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'komunitas' and (storage.foldername(name))[1] = auth.uid()::text and (public.has_plus() or public.is_staff()));
drop policy if exists "komunitas hapus gambar" on storage.objects;
create policy "komunitas hapus gambar" on storage.objects for delete to authenticated
  using (bucket_id = 'komunitas' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
drop policy if exists "komunitas lihat gambar" on storage.objects;
create policy "komunitas lihat gambar" on storage.objects for select to authenticated
  using (bucket_id = 'komunitas' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.community_posts p where p.image_path = name)
  ));

notify pgrst, 'reload schema';
