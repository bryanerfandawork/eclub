-- 033: Talangan di buku bersama (usaha & keluarga).
--   - Pemilik/pengelola buku boleh membayar biaya buku pakai kantong pribadinya sendiri.
--   - Anggota lain melihat "Diambil dari <nama kantong> <nama>", tanpa bisa melihat saldo kantong pribadi itu.
--   - Pemilik/pengelola buku melihat daftar "Utang ke anggota" (siapa menalangi berapa).
--   Butuh SQL 032. Aman dijalankan ulang.

alter table public.fin_transactions add column if not exists payer_label text;

-- Pemilik/pengelola buku boleh melihat talangan semua anggota di buku itu.
drop policy if exists fin_advances_book_read on public.fin_advances;
create policy fin_advances_book_read on public.fin_advances for select using (public.fin_book_role(book_id) in ('owner', 'manager'));

create or replace function public.fin_advance_pay(p_personal uuid, p_pocket uuid, p_amount bigint, p_category text, p_note text, p_date date, p_source text default 'manual')
returns uuid language plpgsql set search_path = '' as $$
declare v_book uuid; v_wallet text; v_pname text; v_who text; v_label text; v_tr uuid; v_out uuid; v_day date := coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date);
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  select book_id, wallet into v_book, v_wallet from public.fin_pockets where id = p_pocket and not archived;
  if v_book is null then raise exception 'Pilih kantong buku usaha/keluarga'; end if;
  if coalesce(public.fin_book_role(v_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku yang bisa menalangi dari kantong pribadi'; end if;
  select name into v_pname from public.fin_pockets where id = p_personal and book_id is null and user_id = auth.uid() and wallet = 'personal' and not archived;
  if v_pname is null then raise exception 'Pilih kantong pribadi Anda'; end if;
  select split_part(coalesce(nullif(trim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
  v_label := left(v_pname || ' ' || coalesce(v_who, 'Anggota'), 80);
  insert into public.fin_transactions (kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note, tx_date, payer_label)
    values ('transfer', 'personal', v_wallet, p_personal, p_pocket, 'talangan', p_amount, left(coalesce(p_note, 'Talangan biaya'), 200), v_day, v_label)
    returning id into v_tr;
  insert into public.fin_transactions (kind, wallet, pocket_id, category, amount, note, tx_date, source, link_id, payer_label)
    values ('out', v_wallet, p_pocket, p_category, p_amount, p_note, v_day, coalesce(p_source, 'manual'), v_tr, v_label)
    returning id into v_out;
  update public.fin_transactions set link_id = v_out where id = v_tr;
  insert into public.fin_advances (book_id, kind, amount, tx_id) values (v_book, 'lend', p_amount, v_tr);
  return v_out;
end $$;
grant execute on function public.fin_advance_pay to authenticated;

-- Kembalikan talangan (juga untuk buku keluarga): jenis dompet mengikuti kantong buku.
create or replace function public.fin_advance_repay(p_book uuid, p_from uuid, p_to uuid, p_amount bigint) returns uuid
language plpgsql set search_path = '' as $$
declare v_tr uuid; v_wallet text;
begin
  if coalesce(public.fin_book_role(p_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if p_amount > public.fin_advance_left(p_book) then raise exception 'Melebihi sisa talangan'; end if;
  select wallet into v_wallet from public.fin_pockets where id = p_from and book_id = p_book and not archived;
  if v_wallet is null then raise exception 'Pilih kantong buku'; end if;
  if not exists (select 1 from public.fin_pockets where id = p_to and book_id is null and user_id = auth.uid() and wallet = 'personal' and not archived) then raise exception 'Pilih kantong pribadi Anda'; end if;
  insert into public.fin_transactions (kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note)
    values ('transfer', v_wallet, 'personal', p_from, p_to, 'talangan_kembali', p_amount, 'Talangan dikembalikan') returning id into v_tr;
  insert into public.fin_advances (book_id, kind, amount, tx_id) values (p_book, 'repay', p_amount, v_tr);
  return v_tr;
end $$;
grant execute on function public.fin_advance_repay to authenticated;
