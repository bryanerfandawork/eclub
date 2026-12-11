-- EClub tahap 71: PEMASUKAN USAHA YANG DITERIMA DI REKENING / DOMPET PRIBADI ("Diterima di: Uang pribadi").
--   Kebalikan dari talangan (SQL 032/034).
--   - Pemasukan tetap masuk laporan buku usaha/keluarga (laba rugi jujur).
--   - Uangnya ada di kantong pribadi, jadi saldo pribadi bertambah.
--   - Tercatat sebagai "uang usaha di tangan pribadi" (pemilik/pengelola menyimpan uang buku).
--   - Bisa diselesaikan: "Setor ke usaha" (uang pindah ke kantong buku) atau "Anggap sudah diambil" (jadi gaji diri / prive, tanpa uang berpindah).
-- Butuh SQL 029, 032, 034. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

create table if not exists public.fin_holds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  book_id uuid not null references public.fin_books (id) on delete cascade,
  kind text not null check (kind in ('hold', 'deposit', 'draw')),
  amount bigint not null check (amount > 0 and amount < 100000000000),
  tx_id uuid references public.fin_transactions (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists fin_holds_user_idx on public.fin_holds (user_id, book_id);
alter table public.fin_holds enable row level security;
drop policy if exists fin_holds_own on public.fin_holds;
create policy fin_holds_own on public.fin_holds for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Pemilik/pengelola buku melihat siapa yang memegang uang buku.
drop policy if exists fin_holds_book_read on public.fin_holds;
create policy fin_holds_book_read on public.fin_holds for select using (public.fin_book_role(book_id) in ('owner', 'manager'));
grant select, insert, update, delete on public.fin_holds to authenticated;
grant all on public.fin_holds to service_role;

-- Sisa uang buku yang masih saya pegang.
create or replace function public.fin_hold_left(p_book uuid) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(case when kind = 'hold' then amount else -amount end), 0)::bigint
  from public.fin_holds where user_id = auth.uid() and book_id = p_book;
$$;
grant execute on function public.fin_hold_left to authenticated;

-- Catat pemasukan buku yang uangnya diterima di kantong pribadi. Mengembalikan id catatan pemasukan.
--   Pasangan catatan: pemasukan di kantong buku + pindah 'titipan' dari kantong buku ke kantong pribadi (link_id, dihapus bersamaan).
create or replace function public.fin_hold_receive(p_personal uuid, p_pocket uuid, p_amount bigint, p_category text, p_note text, p_date date, p_source text default 'manual')
returns uuid language plpgsql set search_path = '' as $$
declare v_book uuid; v_wallet text; v_pname text; v_who text; v_label text; v_in uuid; v_tr uuid; v_day date := coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date);
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  select book_id, wallet into v_book, v_wallet from public.fin_pockets where id = p_pocket and not archived;
  if v_book is null then raise exception 'Pilih kantong buku usaha/keluarga'; end if;
  if coalesce(public.fin_book_role(v_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku yang bisa menerima uang buku di kantong pribadi'; end if;
  select name into v_pname from public.fin_pockets where id = p_personal and book_id is null and user_id = auth.uid() and wallet = 'personal' and not archived;
  if v_pname is null then raise exception 'Pilih kantong pribadi Anda'; end if;
  select split_part(coalesce(nullif(trim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
  v_label := left(v_pname || ' ' || coalesce(v_who, 'Anggota'), 80);
  insert into public.fin_transactions (kind, wallet, pocket_id, category, amount, note, tx_date, source, payer_label)
    values ('in', v_wallet, p_pocket, p_category, p_amount, p_note, v_day, coalesce(p_source, 'manual'), v_label)
    returning id into v_in;
  insert into public.fin_transactions (kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note, tx_date, link_id, payer_label)
    values ('transfer', v_wallet, 'personal', p_pocket, p_personal, 'titipan', p_amount, left(coalesce(p_note, 'Uang usaha diterima di kantong pribadi'), 200), v_day, v_in, v_label)
    returning id into v_tr;
  update public.fin_transactions set link_id = v_tr where id = v_in;
  insert into public.fin_holds (book_id, kind, amount, tx_id) values (v_book, 'hold', p_amount, v_tr);
  return v_in;
end $$;
grant execute on function public.fin_hold_receive to authenticated;

-- Setor ke usaha: uang pindah dari kantong pribadi ke kantong buku.
create or replace function public.fin_hold_deposit(p_book uuid, p_from uuid, p_to uuid, p_amount bigint) returns uuid
language plpgsql set search_path = '' as $$
declare v_tr uuid; v_wallet text;
begin
  if coalesce(public.fin_book_role(p_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if p_amount > public.fin_hold_left(p_book) then raise exception 'Melebihi uang usaha yang Anda pegang'; end if;
  if not exists (select 1 from public.fin_pockets where id = p_from and book_id is null and user_id = auth.uid() and wallet = 'personal' and not archived) then raise exception 'Pilih kantong pribadi Anda'; end if;
  select wallet into v_wallet from public.fin_pockets where id = p_to and book_id = p_book and not archived;
  if v_wallet is null then raise exception 'Pilih kantong buku'; end if;
  insert into public.fin_transactions (kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note)
    values ('transfer', 'personal', v_wallet, p_from, p_to, 'titipan_setor', p_amount, 'Setor uang usaha') returning id into v_tr;
  insert into public.fin_holds (book_id, kind, amount, tx_id) values (p_book, 'deposit', p_amount, v_tr);
  return v_tr;
end $$;
grant execute on function public.fin_hold_deposit to authenticated;

-- Anggap sudah diambil (gaji diri / prive): uang tetap di kantong pribadi, tidak perlu disetor.
create or replace function public.fin_hold_draw(p_book uuid, p_amount bigint) returns void
language plpgsql set search_path = '' as $$
begin
  -- Hanya pemilik buku: pengelola yang memegang uang buku wajib menyetorkannya.
  if coalesce(public.fin_book_role(p_book), '') <> 'owner' then raise exception 'Hanya pemilik buku yang bisa menganggap uang ini sudah diambil. Pengelola: pakai Setor ke usaha.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if p_amount > public.fin_hold_left(p_book) then raise exception 'Melebihi uang usaha yang Anda pegang'; end if;
  insert into public.fin_holds (book_id, kind, amount) values (p_book, 'draw', p_amount);
end $$;
grant execute on function public.fin_hold_draw to authenticated;
