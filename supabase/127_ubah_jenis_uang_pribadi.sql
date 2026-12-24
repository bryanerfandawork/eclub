-- =====================================================================
-- 127 · Ubah jenis uang pribadi di usaha (25 Des 2026)
--
-- Dari Rekap klaim, catatan sendiri bisa diganti jenisnya, banyak sekaligus:
--   loan    = pinjaman (usaha berutang ke saya)
--   capital = modal (tidak ditagih, tercatat sebagai modal)
--   move    = pindah dana saja (tidak ditagih, bukan modal)
-- Saldo semua kantong dan biaya usaha TIDAK berubah. Yang berubah hanya utang usaha ke saya dan catatan modal.
-- Talangan: pengeluarannya tetap tercatat di buku usaha, dan uang pribadinya menjadi pindah dana ke kantong usaha itu.
-- Tidak mengubah catatan yang sudah ada saat dijalankan. Butuh SQL 032, 114, 115.
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run. Aman dijalankan ulang.
-- =====================================================================
create or replace function public.fin_set_own_kind(p_txs uuid[], p_to text) returns int
language plpgsql set search_path = '' as $$
declare t record; v_id uuid; v_book uuid; v_pname text; v_who text; v_cat text; v_books uuid[] := '{}'; v_n int := 0;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_to not in ('loan', 'capital', 'move') then raise exception 'Jenis tidak dikenal'; end if;
  if coalesce(array_length(p_txs, 1), 0) = 0 or array_length(p_txs, 1) > 300 then raise exception 'Centang dulu catatannya (paling banyak 300)'; end if;
  v_cat := case p_to when 'loan' then 'pinjam_usaha' when 'capital' then 'tambah_modal' else 'pindah' end;
  select split_part(coalesce(nullif(trim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
  for v_id in select distinct unnest(p_txs) loop
    select id, user_id, kind, category, amount, pocket_id, to_pocket_id, link_id, to_wallet into t from public.fin_transactions where id = v_id for update;
    if not found or t.user_id is distinct from auth.uid() then raise exception 'Hanya catatan yang Anda buat sendiri yang bisa diubah'; end if;
    if t.kind <> 'transfer' or t.category not in ('talangan', 'pinjam_usaha', 'tambah_modal', 'pindah') then raise exception 'Catatan ini tidak bisa diganti jenisnya'; end if;
    continue when t.category = v_cat;
    select name into v_pname from public.fin_pockets where id = t.pocket_id and book_id is null and user_id = auth.uid() and wallet = 'personal';
    if v_pname is null then raise exception 'Uangnya harus dari kantong pribadi Anda'; end if;
    select book_id into v_book from public.fin_pockets where id = t.to_pocket_id;
    if v_book is null then raise exception 'Tujuannya harus kantong usaha/buku bersama'; end if;
    if coalesce(public.fin_book_role(v_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku'; end if;
    if p_to = 'capital' and t.to_wallet is distinct from 'business' then raise exception 'Modal hanya untuk buku usaha'; end if;
    -- Talangan: lepaskan dari pengeluarannya. Pengeluaran tetap ada dan dibayar dari kantong usaha yang baru saja diisi.
    if t.link_id is not null then
      update public.fin_transactions set link_id = null, payer_label = null where id = t.link_id;
      if not found then raise exception 'Anda tidak punya akses untuk mengubah catatan ini'; end if;
    end if;
    update public.fin_transactions
      set category = v_cat, link_id = null, payer_label = case when p_to = 'loan' then left(v_pname || ' ' || coalesce(v_who, 'Anggota'), 80) end
      where id = t.id;
    if not found then raise exception 'Anda tidak punya akses untuk mengubah catatan ini'; end if;
    if p_to = 'loan' then
      if not exists (select 1 from public.fin_advances where tx_id = t.id and kind = 'lend') then
        insert into public.fin_advances (book_id, kind, amount, tx_id) values (v_book, 'lend', t.amount, t.id);
      end if;
    else
      delete from public.fin_advances where tx_id = t.id and kind = 'lend';
    end if;
    v_books := array_append(v_books, v_book);
    v_n := v_n + 1;
  end loop;
  -- Tidak boleh lebih kecil dari yang sudah dikembalikan usaha. Gagal = semua batal.
  for v_book in select distinct unnest(v_books) loop perform public.fin_edit_check(v_book); end loop;
  return v_n;
end $$;
revoke execute on function public.fin_set_own_kind(uuid[], text) from public, anon;
grant execute on function public.fin_set_own_kind(uuid[], text) to authenticated;

notify pgrst, 'reload schema';
