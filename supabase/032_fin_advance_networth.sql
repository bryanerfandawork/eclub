-- 032: Talangan pribadi untuk usaha + Kekayaan bersih (investasi, aset lain, utang).
--   - Biaya usaha boleh dibayar pakai dompet pribadi. Biaya tetap masuk laba rugi usaha, saldo pribadi berkurang,
--     dan tercatat sebagai "talangan" (piutang pribadi = utang usaha ke pemilik). Bisa dikembalikan atau dijadikan modal.
--   - Daftar aset & investasi (emas, deposito, saham, reksa dana, kendaraan, dll) dan utang untuk halaman Kekayaan Bersih.
--   Butuh SQL 022, 029. Aman dijalankan ulang.

-- =====================================================================
-- 1. Talangan
-- =====================================================================
-- Pasangan catatan: biaya usaha <-> uang pribadi yang menalanginya (dihapus bersamaan).
alter table public.fin_transactions add column if not exists link_id uuid;

create table if not exists public.fin_advances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  book_id uuid not null references public.fin_books (id) on delete cascade,
  kind text not null check (kind in ('lend', 'repay', 'capital')),
  amount bigint not null check (amount > 0 and amount < 100000000000),
  tx_id uuid references public.fin_transactions (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists fin_advances_user_idx on public.fin_advances (user_id, book_id);
alter table public.fin_advances enable row level security;
drop policy if exists fin_advances_own on public.fin_advances;
create policy fin_advances_own on public.fin_advances for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.fin_advances to authenticated;
grant all on public.fin_advances to service_role;

-- Sisa talangan saya di satu buku.
create or replace function public.fin_advance_left(p_book uuid) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(case when kind = 'lend' then amount else -amount end), 0)::bigint
  from public.fin_advances where user_id = auth.uid() and book_id = p_book;
$$;
grant execute on function public.fin_advance_left to authenticated;

-- Bayar biaya usaha pakai dompet pribadi. Mengembalikan id catatan biaya.
create or replace function public.fin_advance_pay(p_personal uuid, p_pocket uuid, p_amount bigint, p_category text, p_note text, p_date date, p_source text default 'manual')
returns uuid language plpgsql set search_path = '' as $$
declare v_book uuid; v_tr uuid; v_out uuid;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  select book_id into v_book from public.fin_pockets where id = p_pocket and wallet = 'business' and not archived;
  if v_book is null then raise exception 'Pilih kantong usaha'; end if;
  if coalesce(public.fin_book_role(v_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku yang bisa menalangi dari dompet pribadi'; end if;
  if not exists (select 1 from public.fin_pockets where id = p_personal and book_id is null and user_id = auth.uid() and wallet = 'personal' and not archived) then
    raise exception 'Pilih kantong pribadi Anda';
  end if;
  insert into public.fin_transactions (kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note, tx_date)
    values ('transfer', 'personal', 'business', p_personal, p_pocket, 'talangan', p_amount, left(coalesce(p_note, 'Talangan biaya usaha'), 200), coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date))
    returning id into v_tr;
  insert into public.fin_transactions (kind, wallet, pocket_id, category, amount, note, tx_date, source, link_id)
    values ('out', 'business', p_pocket, p_category, p_amount, p_note, coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date), coalesce(p_source, 'manual'), v_tr)
    returning id into v_out;
  update public.fin_transactions set link_id = v_out where id = v_tr;
  insert into public.fin_advances (book_id, kind, amount, tx_id) values (v_book, 'lend', p_amount, v_tr);
  return v_out;
end $$;
grant execute on function public.fin_advance_pay to authenticated;

-- Kembalikan talangan: uang pindah dari kantong usaha ke kantong pribadi.
create or replace function public.fin_advance_repay(p_book uuid, p_from uuid, p_to uuid, p_amount bigint) returns uuid
language plpgsql set search_path = '' as $$
declare v_tr uuid;
begin
  if coalesce(public.fin_book_role(p_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if p_amount > public.fin_advance_left(p_book) then raise exception 'Melebihi sisa talangan'; end if;
  if not exists (select 1 from public.fin_pockets where id = p_from and book_id = p_book and not archived) then raise exception 'Pilih kantong usaha'; end if;
  if not exists (select 1 from public.fin_pockets where id = p_to and book_id is null and user_id = auth.uid() and wallet = 'personal' and not archived) then raise exception 'Pilih kantong pribadi Anda'; end if;
  insert into public.fin_transactions (kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note)
    values ('transfer', 'business', 'personal', p_from, p_to, 'talangan_kembali', p_amount, 'Talangan dikembalikan') returning id into v_tr;
  insert into public.fin_advances (book_id, kind, amount, tx_id) values (p_book, 'repay', p_amount, v_tr);
  return v_tr;
end $$;
grant execute on function public.fin_advance_repay to authenticated;

-- Jadikan tambahan modal: talangan tidak perlu dikembalikan (tidak ada uang berpindah).
create or replace function public.fin_advance_capital(p_book uuid, p_amount bigint) returns void
language plpgsql set search_path = '' as $$
begin
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if p_amount > public.fin_advance_left(p_book) then raise exception 'Melebihi sisa talangan'; end if;
  insert into public.fin_advances (book_id, kind, amount) values (p_book, 'capital', p_amount);
end $$;
grant execute on function public.fin_advance_capital to authenticated;

-- =====================================================================
-- 2. Aset, investasi & utang (pribadi)
-- =====================================================================
create table if not exists public.fin_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  side text not null default 'asset' check (side in ('asset', 'debt')),
  kind text not null check (kind in ('gold', 'deposit', 'bond', 'stock', 'fund', 'crypto', 'property', 'vehicle', 'equipment', 'receivable', 'other', 'loan', 'credit', 'debt_other')),
  name text not null check (char_length(name) between 1 and 60),
  quantity numeric,            -- gram emas, lembar saham, unit reksa dana
  unit text,
  ticker text,                 -- kode untuk harga otomatis (saham: BBCA, kripto: bitcoin)
  cost bigint not null default 0,   -- modal yang masih tertanam
  value bigint not null default 0,  -- nilai saat ini (utang: sisa utang)
  rate numeric,                -- bunga % per tahun (deposito / pinjaman)
  maturity_date date,          -- jatuh tempo deposito / lunas pinjaman
  note text,
  status text not null default 'active' check (status in ('active', 'closed')),
  value_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.fin_assets add column if not exists ticker text;
-- Daftar jenis terbaru (bila tabel sudah dibuat versi sebelumnya).
alter table public.fin_assets drop constraint if exists fin_assets_kind_check;
alter table public.fin_assets add constraint fin_assets_kind_check check (kind in ('gold', 'deposit', 'bond', 'stock', 'fund', 'crypto', 'property', 'vehicle', 'equipment', 'receivable', 'other', 'loan', 'credit', 'debt_other'));
create index if not exists fin_assets_user_idx on public.fin_assets (user_id, status);
create index if not exists fin_assets_maturity_idx on public.fin_assets (maturity_date) where status = 'active';

create table if not exists public.fin_asset_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  asset_id uuid not null references public.fin_assets (id) on delete cascade,
  kind text not null check (kind in ('open', 'buy', 'sell', 'value', 'income', 'pay', 'borrow')),
  amount bigint not null default 0,
  quantity numeric,
  gain bigint,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists fin_asset_events_idx on public.fin_asset_events (asset_id, created_at desc);

alter table public.fin_assets enable row level security;
alter table public.fin_asset_events enable row level security;
drop policy if exists fin_assets_own on public.fin_assets;
create policy fin_assets_own on public.fin_assets for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists fin_asset_events_own on public.fin_asset_events;
create policy fin_asset_events_own on public.fin_asset_events for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.fin_assets, public.fin_asset_events to authenticated;
grant all on public.fin_assets, public.fin_asset_events to service_role;

-- Batas paket: gratis 3 catatan aset/investasi/utang, Plus tanpa batas.
insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
values ('fin_assets', 'Kekayaan bersih: aset & investasi', 'Catat emas, deposito, saham, reksa dana, kendaraan, dan utang. Plus: tanpa batas + harga emas, saham & kripto terkini otomatis.', 3, null, 'catatan', true, 34)
on conflict (key) do nothing;

-- =====================================================================
-- 3. Artikel panduan (dipakai di halaman Kekayaan Bersih)
-- =====================================================================
with a as (
  insert into public.articles (slug, title, excerpt, category, sef_step, access, status, read_min, published_at)
  values ('cara-mencatat-investasi-dan-kekayaan-bersih', 'Cara Mencatat Investasi dan Menghitung Kekayaan Bersih', 'Beli emas atau saham bukan pengeluaran. Begini cara mencatat investasi, talangan usaha, dan utang supaya Anda tahu kekayaan yang sebenarnya.', 'Keuangan', 'investation', 'free', 'published', 5, now())
  on conflict (slug) do nothing returning id
)
insert into public.article_bodies (article_id, body) select id, $body$Saldo dompet belum tentu menggambarkan kondisi keuangan Anda. Bisa saja saldo kecil, tapi Anda punya emas, deposito, dan saham. Sebaliknya, saldo besar tapi utangnya lebih besar lagi. Angka yang paling jujur adalah **kekayaan bersih**.

## Rumus sederhananya
Kekayaan bersih = uang di kantong + piutang + investasi + aset lain − utang.

- **Uang di kantong**: tunai, rekening bank, e-wallet.
- **Piutang**: uang Anda yang sedang dipinjam pihak lain, termasuk usaha Anda sendiri (talangan).
- **Investasi**: emas, deposito, saham, reksa dana, SBN, kripto.
- **Aset lain**: rumah, tanah, kendaraan, peralatan.
- **Utang**: KPR, leasing, kartu kredit, paylater, pinjaman.

## Membeli investasi bukan pengeluaran
Saat Anda membeli emas Rp5 juta, uang tunai berkurang Rp5 juta, tapi emas bertambah senilai Rp5 juta. Kekayaan Anda tetap. Karena itu di EClub, beli investasi dicatat lewat halaman Kekayaan Bersih, bukan sebagai belanja biasa, supaya laporan pengeluaran bulanan tidak membengkak.

## Untung di atas kertas vs untung sungguhan
Harga emas atau saham naik turun setiap hari. Selama belum dijual, untung atau ruginya masih **di atas kertas**. Untung baru menjadi uang saat investasi dijual atau dicairkan. Pada saat itulah selisih dari harga beli dicatat sebagai penghasilan pasif.

## Bunga, dividen, dan sewa = penghasilan pasif
Bunga deposito, dividen saham, atau uang sewa adalah penghasilan yang datang tanpa harus Anda kerjakan setiap hari. Inilah inti tahap **Spread Up** di peta SEF: uang yang bekerja untuk Anda.

## Talangan: biaya usaha yang dibayar pakai uang pribadi
Sering terjadi: kas usaha sedang kosong, jadi bensin atau stok dibayar pakai uang pribadi. Catat biayanya tetap di buku usaha, lalu pilih **Dibayar pakai: Dompet pribadi**. Hasilnya:
- Laba rugi usaha tetap jujur karena biayanya tercatat.
- Saldo pribadi berkurang sesuai yang dibayar.
- Usaha tercatat berutang ke Anda (piutang talangan).

Nanti kalau usaha sudah ada uang, tekan **Kembalikan talangan**. Kalau memang tidak ingin diambil kembali, pilih **Jadikan tambahan modal**.

## Mulai dari yang Anda punya hari ini
1. Buka Keuangan, lalu Kekayaan Bersih.
2. Catat investasi dan aset yang sudah Anda punya (pilih "Sudah punya").
3. Catat utang yang masih berjalan.
4. Perbarui nilainya sebulan sekali, atau biarkan EClub Plus menghitung harga emas, saham, dan kripto terkini otomatis.

Lihat kekayaan bersih Anda naik dari bulan ke bulan. Itu tanda mimpi Anda makin dekat.$body$ from a;
