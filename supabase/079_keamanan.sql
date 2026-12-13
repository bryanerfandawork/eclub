-- 079 · Pengencangan keamanan (13 Des 2026). Aman dijalankan berulang.
-- Merapikan link lama yang bukan alamat web (tidak ada data yang dibuang: teks dipindah ke catatan bukti).

-- 1. Link bukti tugas/keuangan & link Maps etalase hanya boleh alamat web (http/https).
--    Isian lama dirapikan dulu: "drive.google.com/…" → "https://drive.google.com/…";
--    teks lain yang bukan link dipindah ke catatan bukti supaya tidak hilang.
update public.ws_tasks set proof_link = 'https://' || btrim(proof_link)
 where proof_link is not null and btrim(proof_link) !~* '^https?://' and btrim(proof_link) ~ '^[^\s/:]+\.[^\s]+$';
update public.ws_tasks
   set proof_note = left(concat_ws(E'\n', nullif(proof_note, ''), 'Link: ' || proof_link), 2000), proof_link = null
 where proof_link is not null and proof_link <> '' and proof_link !~* '^https?://';
update public.shops set maps_url = 'https://' || btrim(maps_url)
 where maps_url is not null and maps_url !~* '^https?://' and btrim(maps_url) ~ '^[^\s/:]+\.[^\s]+$';
update public.shops set maps_url = null where maps_url is not null and maps_url !~* '^https?://';
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fin_transactions' and column_name = 'proof_url') then
    execute $q$update public.fin_transactions set proof_url = null where proof_url is not null and proof_url !~* '^https?://'$q$;
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ws_tasks_proof_link_web') then
    alter table public.ws_tasks add constraint ws_tasks_proof_link_web
      check (proof_link is null or proof_link = '' or proof_link ~* '^https?://');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fin_tx_proof_url_web')
     and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fin_transactions' and column_name = 'proof_url') then
    alter table public.fin_transactions add constraint fin_tx_proof_url_web
      check (proof_url is null or proof_url ~* '^https?://');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'shops_maps_url_web') then
    alter table public.shops add constraint shops_maps_url_web
      check (maps_url is null or maps_url ~* '^https?://');
  end if;
end $$;

-- 2. Folder foto etalase: hanya gambar, maks 3 MB (juga bila diunggah langsung tanpa lewat aplikasi).
update storage.buckets
   set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'], file_size_limit = 3145728
 where id = 'shop';
-- Folder aset admin (QRIS, logo): hanya gambar, maks 3 MB.
update storage.buckets
   set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'], file_size_limit = 3145728
 where id = 'assets';

-- 3. Paket member orang lain hanya dibaca server (kartu member), bukan dari aplikasi pengguna.
revoke execute on function public.member_tier(uuid) from public, anon, authenticated;
grant execute on function public.member_tier(uuid) to service_role;
