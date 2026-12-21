-- =====================================================================
-- 112 · Kategori keuangan buatan sendiri (21 Des 2026, Ridha)
--
-- Member bisa:
--   * membuat kategori baru sendiri (nama + ikon), untuk pemasukan atau pengeluaran;
--   * mengganti nama / ikon kategori bawaan;
--   * menyembunyikan kategori yang tidak dipakai (catatan lama tetap aman).
-- Pribadi: book_id kosong, hanya pemiliknya yang melihat.
-- Buku bersama (usaha / keluarga / kas): book_id terisi, dipakai semua anggota buku,
-- diatur oleh pemilik / pengelola buku.
-- Batas paket: fitur fin_categories (Gratis 3 kategori baru, Plus & Pro AI tanpa batas),
-- bisa diubah di Admin > Paket. Mengganti nama / menyembunyikan bawaan gratis untuk semua.
--
-- Aman dijalankan ulang.
-- =====================================================================

create table if not exists public.fin_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  book_id uuid references public.fin_books (id) on delete cascade,
  wallet text not null check (wallet in ('personal', 'business')),
  kind text not null check (kind in ('in', 'out')),
  key text not null check (key ~ '^[a-z0-9_]{1,40}$'),
  label text check (label is null or char_length(label) between 1 and 40),
  emoji text check (emoji is null or char_length(emoji) <= 16),
  hidden boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Satu baris per kategori per dompet.
create unique index if not exists fin_categories_personal_uq on public.fin_categories (user_id, wallet, kind, key) where book_id is null;
create unique index if not exists fin_categories_book_uq on public.fin_categories (book_id, kind, key) where book_id is not null;

alter table public.fin_categories enable row level security;

drop policy if exists fin_categories_select on public.fin_categories;
create policy fin_categories_select on public.fin_categories for select using (
  (book_id is null and user_id = auth.uid())
  or (book_id is not null and public.fin_book_role(book_id) is not null)
);

drop policy if exists fin_categories_write on public.fin_categories;
create policy fin_categories_write on public.fin_categories for all
  using (
    (book_id is null and user_id = auth.uid())
    or (book_id is not null and coalesce(public.fin_book_role(book_id), '') in ('owner', 'manager'))
  )
  with check (
    (book_id is null and user_id = auth.uid())
    or (book_id is not null and coalesce(public.fin_book_role(book_id), '') in ('owner', 'manager'))
  );

grant select, insert, update, delete on public.fin_categories to authenticated;
grant all on public.fin_categories to service_role;

-- Batas paket (Admin > Paket)
insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
values ('fin_categories', 'Kategori keuangan sendiri', 'Buat kategori pemasukan & pengeluaran sendiri lengkap dengan ikon, ganti nama, atau sembunyikan yang tidak dipakai. Plus: kategori baru tanpa batas.', 3, null, 'kategori', true, 34)
on conflict (key) do nothing;
