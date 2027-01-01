-- 179: Mimpi yang terasa dan panduan hari (Ridha, 1 Jan 2027). Jalankan setelah 178.
--   - dreams.scene, dream_photos : animasi pilihan atau satu foto kecil untuk tiap mimpi. Hanya pemiliknya yang bisa melihat.
--   - dream_days()  : berapa hari sebuah mimpi sudah digerakkan (ada langkah selesai atau uang disisihkan). Membuat gambarnya makin jelas.
--   - day_picks     : 1 sampai 3 hal penting pilihan anggota untuk satu hari. Isinya id rencana, tugas, atau poin yang sudah ada.
--   - day_guide     : jam mulai 4 bagian hari pilihan sendiri (Plus dan Pro AI).
--   - Fitur paket day_guide.
-- DATA PRIBADI, hanya pemiliknya yang bisa membaca. Aman dijalankan ulang.

-- 1. Gambar mimpi: animasi bawaan (dreams.scene) atau satu foto sendiri.
--    Foto dikecilkan di HP sampai sekitar 60 KB, satu per mimpi, dan foto lama langsung tertimpa. Disimpan sebagai baris biasa,
--    jadi ikut terhapus bersama mimpinya dan ikut Backup & Restore tanpa jalur khusus.
alter table public.dreams add column if not exists scene text;
alter table public.dreams drop constraint if exists dreams_scene_len;
alter table public.dreams add constraint dreams_scene_len check (scene is null or scene ~ '^[a-z]{2,20}$');

create table if not exists public.dream_photos (
  dream_id uuid primary key references public.dreams (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mime text not null check (mime in ('image/webp', 'image/jpeg')),
  data text not null check (length(data) between 100 and 110000 and data ~ '^[A-Za-z0-9+/]+=*$'),
  updated_at timestamptz not null default now()
);
create index if not exists dream_photos_user_idx on public.dream_photos (user_id);
alter table public.dream_photos enable row level security;
drop policy if exists dream_photos_own on public.dream_photos;
create policy dream_photos_own on public.dream_photos for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.dreams d where d.id = dream_id and d.user_id = auth.uid()));
revoke all on public.dream_photos from anon, authenticated;
grant select, insert, update, delete on public.dream_photos to authenticated;
grant all on public.dream_photos to service_role;

-- 2. Berapa hari mimpi ini digerakkan. Memakai hak akses pemanggil, jadi hanya menghitung catatan miliknya.
create or replace function public.dream_days(p_dream uuid) returns integer
language sql stable set search_path = '' as $$
  select count(*)::integer from (
    select a.action_date as d from public.daily_actions a where a.user_id = auth.uid() and a.dream_id = p_dream and a.done
    union
    select (f.created_at at time zone 'Asia/Jakarta')::date from public.fin_dream_funds f
      where f.user_id = auth.uid() and f.dream_id = p_dream and f.kind = 'save'
  ) x;
$$;
revoke all on function public.dream_days(uuid) from public, anon;
grant execute on function public.dream_days(uuid) to authenticated;

-- Paling banyak 40 foto per orang, supaya penyimpanannya tetap ringan. Mengganti foto tidak menambah hitungan.
create or replace function public.dream_photo_cap() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.dream_photos p where p.dream_id = new.dream_id)
     and (select count(*) from public.dream_photos p where p.user_id = new.user_id) >= 40 then
    raise exception 'FOTO_PENUH';
  end if;
  return new;
end $$;
drop trigger if exists dream_photo_cap on public.dream_photos;
create trigger dream_photo_cap before insert on public.dream_photos for each row execute function public.dream_photo_cap();

-- 2b. Bahan "Tahap saya" (SEF): dihitung dari catatan yang sudah ada, satu kali panggil. Hanya membaca milik sendiri.
create or replace function public.sef_facts() returns jsonb
language sql stable set search_path = '' as $$
  with me as (select auth.uid() as id, (now() at time zone 'Asia/Jakarta')::date as today),
  flow as (
    -- Gaji diri dari usaha berbentuk pindah dana, tetapi bagi pemiliknya itu uang masuk. Sama dengan isFlow() dan isPay() di lib/finance.ts.
    select case when t.kind = 'transfer' then 'in' else t.kind end as kind, t.category, t.amount, date_trunc('month', t.tx_date)::date as m
    from public.fin_transactions t, me
    where t.user_id = me.id and t.tx_date >= (date_trunc('month', me.today) - interval '5 months')::date
      and ((t.kind in ('in', 'out') and t.wallet = 'personal' and t.book_id is null) or (t.kind = 'transfer' and t.category = 'gaji_diri'))
      and t.category not in ('saldo_awal', 'penyesuaian', 'lewat', 'aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima', 'modal',
        'pinjaman_masuk', 'bayar_pinjaman', 'talangan_ganti', 'modal_kembali', 'talangan', 'pinjam_usaha', 'talangan_kembali', 'titipan', 'titipan_setor')
  ),
  months as (select m, sum(amount) filter (where kind = 'in') as masuk, sum(amount) filter (where kind = 'out') as keluar from flow group by m)
  select jsonb_build_object(
    'income_months', (select count(*) from months where masuk > 0),
    'months', (select count(*) from months),
    'surplus', exists (select 1 from months where coalesce(masuk, 0) > coalesce(keluar, 0) and masuk > 0),
    'surplus_months', (select count(*) from months where masuk > coalesce(keluar, 0)),
    'giving', exists (select 1 from flow where kind = 'out' and category = 'sedekah'),
    'dream_why', exists (select 1 from public.dreams d, me where d.user_id = me.id and length(trim(coalesce(d.why, ''))) > 0),
    'achieved', exists (select 1 from public.dreams d, me where d.user_id = me.id and d.status = 'achieved'),
    'emergency', exists (select 1 from public.dreams d, me where d.user_id = me.id and d.category = 'Dana darurat' and d.saved_amount > 0),
    'dream_days', (select coalesce(max(public.dream_days(d.id)), 0) from public.dreams d, me where d.user_id = me.id)
  );
$$;
revoke all on function public.sef_facts() from public, anon;
grant execute on function public.sef_facts() to authenticated;

-- 3. Hal penting hari ini.
create table if not exists public.day_picks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  items uuid[] not null default '{}' check (cardinality(items) <= 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.day_picks enable row level security;
drop policy if exists day_picks_own on public.day_picks;
create policy day_picks_own on public.day_picks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.day_picks from anon, authenticated;
grant select, insert, update, delete on public.day_picks to authenticated;
grant all on public.day_picks to service_role;

-- 4. Jam mulai tiap bagian hari, dalam menit sejak 00.00 WIB: pagi, kerja fokus, urusan tim, malam.
create table if not exists public.day_guide (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  starts integer[] not null check (cardinality(starts) = 4 and starts[1] >= 0 and starts[1] < starts[2] and starts[2] < starts[3] and starts[3] < starts[4] and starts[4] < 1440),
  updated_at timestamptz not null default now()
);
alter table public.day_guide enable row level security;
drop policy if exists day_guide_own on public.day_guide;
create policy day_guide_own on public.day_guide for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.day_guide from anon, authenticated;
grant select, insert, update, delete on public.day_guide to authenticated;
grant all on public.day_guide to service_role;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('day_guide', 'Panduan hari: atur jam sendiri', 'Tombol Sekarang ngapain, 4 bagian hari, dan memilih 1 sampai 3 hal penting terbuka untuk semua paket. Plus & Pro AI: jam setiap bagian hari bisa diatur sendiri. Pro AI: AI mengusulkan hal terpenting dan membaca kapan Anda paling fokus.', 0, null, null, null, true, 13)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
