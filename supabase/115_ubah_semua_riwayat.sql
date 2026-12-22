-- =====================================================================
-- 115 · Semua catatan di Riwayat bisa diubah (22 Des 2026)
--
-- Sebelumnya pindah dana, modal, pinjaman, talangan & uang usaha di kantong pribadi harus dihapus lalu dicatat ulang.
--   * fin_tx_edit_move : ubah pindah dana (nominal, tanggal, keterangan, kantong, modal <-> pinjaman).
--   * fin_tx_edit_pair : ubah pemasukan/pengeluaran buku yang berpasangan dengan kantong pribadi (talangan / titipan),
--     termasuk memasang atau melepas pasangannya ("Dibayar pakai" / "Diterima di").
-- Semua perubahan terjadi sekaligus: catatan utang (fin_advances) & uang usaha (fin_holds) ikut berubah, atau batal semua.
-- Fungsi memakai hak pemanggil (RLS tetap berlaku).
-- Butuh SQL 032, 034, 071, 091, 114. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.
-- =====================================================================

-- Tolak perubahan yang membuat pengembalian lebih besar daripada utangnya.
create or replace function public.fin_edit_check(p_book uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if p_book is null then return; end if;
  if public.fin_advance_left(p_book) < 0 then raise exception 'Uang pribadi di buku ini sudah diganti lebih besar dari hasil perubahan. Ubah atau hapus dulu catatan pengembaliannya.'; end if;
  if public.fin_hold_left(p_book) < 0 then raise exception 'Uang usaha di buku ini sudah disetor lebih besar dari hasil perubahan. Ubah atau hapus dulu catatan setorannya.'; end if;
end $$;
revoke execute on function public.fin_edit_check(uuid) from public, anon;
grant execute on function public.fin_edit_check(uuid) to authenticated;

create or replace function public.fin_tx_edit_move(p_tx uuid, p_amount bigint, p_date date, p_note text, p_detail text, p_from uuid, p_to uuid, p_loan boolean default null) returns void
language plpgsql set search_path = '' as $$
declare t record; a record; b record; v_cat text; v_old uuid; v_label text; v_personal boolean; v_who text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  select * into t from public.fin_transactions where id = p_tx for update;
  if not found then raise exception 'Catatan tidak ditemukan atau Anda tidak punya akses'; end if;
  if t.kind <> 'transfer' or t.link_id is not null or t.category not in ('gaji_diri', 'tambah_modal', 'pindah', 'pinjam_usaha', 'talangan_kembali', 'titipan_setor') then
    raise exception 'Catatan ini bukan pindah dana biasa';
  end if;
  if p_from is null or p_to is null or p_from = p_to then raise exception 'Pilih kantong asal dan tujuan yang berbeda'; end if;
  if (p_amount <> t.amount or p_from is distinct from t.pocket_id or p_to is distinct from t.to_pocket_id)
     and exists (select 1 from public.fin_dream_funds where tx_id = t.id) then
    raise exception 'Pindah dana ini membawa tabungan mimpi, jadi nominal dan kantongnya tidak bisa diubah. Keterangan dan tanggal tetap bisa.';
  end if;
  select id, name, wallet, book_id, user_id into a from public.fin_pockets where id = p_from;
  if not found then raise exception 'Kantong asal tidak bisa dipakai'; end if;
  select id, name, wallet, book_id, user_id into b from public.fin_pockets where id = p_to;
  if not found then raise exception 'Kantong tujuan tidak bisa dipakai'; end if;
  v_cat := t.category;
  v_label := t.payer_label;
  -- Uang pribadi saya ke kantong buku: boleh berganti antara modal dan pinjaman.
  v_personal := a.book_id is null and a.wallet = 'personal' and a.user_id = auth.uid() and b.book_id is not null;

  if t.category in ('pinjam_usaha', 'talangan_kembali', 'titipan_setor') and t.user_id is distinct from auth.uid() then
    raise exception 'Hanya yang mencatat yang bisa mengubah catatan ini';
  end if;
  if t.category = 'gaji_diri' and not (a.wallet = 'business' and b.wallet = 'personal') then
    raise exception 'Gaji diri: dari kantong usaha ke kantong pribadi';
  elsif t.category in ('tambah_modal', 'pinjam_usaha') and not v_personal
        and (p_from is distinct from t.pocket_id or p_to is distinct from t.to_pocket_id)
        and not (t.category = 'tambah_modal' and a.wallet = 'personal' and b.wallet = 'business') then
    raise exception 'Modal atau pinjaman: dari kantong pribadi ke kantong usaha';
  elsif t.category = 'talangan_kembali' then
    select book_id into v_old from public.fin_advances where tx_id = t.id limit 1;
    if v_old is not null and a.book_id is distinct from v_old then raise exception 'Pengembalian harus dari kantong buku yang sama'; end if;
    if not (b.book_id is null and b.wallet = 'personal' and b.user_id = auth.uid()) then raise exception 'Pilih kantong pribadi Anda'; end if;
  elsif t.category = 'titipan_setor' then
    select book_id into v_old from public.fin_holds where tx_id = t.id limit 1;
    if v_old is not null and b.book_id is distinct from v_old then raise exception 'Setoran harus ke kantong buku yang sama'; end if;
    if not (a.book_id is null and a.wallet = 'personal' and a.user_id = auth.uid()) then raise exception 'Pilih kantong pribadi Anda'; end if;
  end if;

  if t.category in ('tambah_modal', 'pindah', 'pinjam_usaha') then
    select book_id into v_old from public.fin_advances where tx_id = t.id limit 1;
    if coalesce(p_loan, t.category = 'pinjam_usaha') then
      if not v_personal or t.user_id is distinct from auth.uid() then raise exception 'Pinjaman harus dari kantong pribadi Anda ke kantong usaha'; end if;
      if coalesce(public.fin_book_role(b.book_id), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku'; end if;
      select split_part(coalesce(nullif(trim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
      v_cat := 'pinjam_usaha';
      v_label := left(a.name || ' ' || coalesce(v_who, 'Anggota'), 80);
    elsif t.category = 'pinjam_usaha' then
      v_cat := case when b.wallet = 'business' then 'tambah_modal' else 'pindah' end;
      v_label := null;
    end if;
  end if;

  update public.fin_transactions
    set amount = p_amount, tx_date = coalesce(p_date, t.tx_date), note = p_note, detail = p_detail,
        category = v_cat, payer_label = v_label,
        pocket_id = p_from, to_pocket_id = p_to, wallet = a.wallet, to_wallet = b.wallet
    where id = t.id;
  if not found then raise exception 'Anda tidak punya akses untuk mengubah catatan ini'; end if;

  if v_cat = 'pinjam_usaha' then
    update public.fin_advances set amount = p_amount, book_id = b.book_id where tx_id = t.id and kind = 'lend';
    if not found then insert into public.fin_advances (book_id, kind, amount, tx_id) values (b.book_id, 'lend', p_amount, t.id); end if;
  elsif t.category = 'pinjam_usaha' then
    delete from public.fin_advances where tx_id = t.id and kind = 'lend';
  elsif t.category = 'talangan_kembali' then
    update public.fin_advances set amount = p_amount where tx_id = t.id and kind = 'repay';
  elsif t.category = 'titipan_setor' then
    update public.fin_holds set amount = p_amount where tx_id = t.id and kind = 'deposit';
  end if;
  if t.category in ('pinjam_usaha', 'talangan_kembali', 'titipan_setor') then perform public.fin_edit_check(v_old); end if;
end $$;
revoke execute on function public.fin_tx_edit_move(uuid, bigint, date, text, text, uuid, uuid, boolean) from public, anon;
grant execute on function public.fin_tx_edit_move(uuid, bigint, date, text, text, uuid, uuid, boolean) to authenticated;

-- p_tx = catatan pemasukan/pengeluaran (bukan pasangannya). p_personal null = tidak lagi memakai kantong pribadi.
create or replace function public.fin_tx_edit_pair(p_tx uuid, p_kind text, p_amount bigint, p_category text, p_date date, p_note text, p_detail text, p_pocket uuid, p_personal uuid default null) returns void
language plpgsql set search_path = '' as $$
declare t record; m record; k record; v_old uuid; v_label text; v_who text; v_pname text; v_day date; v_cat text; v_at timestamptz; v_note text; v_from uuid; v_to uuid; v_wf text; v_wt text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if p_kind not in ('in', 'out') then raise exception 'Jenis transaksi tidak valid'; end if;
  select * into t from public.fin_transactions where id = p_tx for update;
  if not found or t.kind not in ('in', 'out') then raise exception 'Catatan tidak ditemukan atau Anda tidak punya akses'; end if;
  if t.user_id is distinct from auth.uid() then raise exception 'Hanya yang mencatat yang bisa mengubah catatan ini, karena memakai kantong pribadinya'; end if;
  if t.category in ('aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima') then raise exception 'Catatan ini terhubung ke investasi atau tagihan'; end if;
  select id, wallet, book_id into k from public.fin_pockets where id = p_pocket;
  if not found then raise exception 'Kantong tidak bisa dipakai'; end if;
  v_day := coalesce(p_date, t.tx_date);

  if t.link_id is not null then
    select * into m from public.fin_transactions where id = t.link_id for update;
    if not found or m.kind <> 'transfer' or m.category not in ('talangan', 'titipan') then raise exception 'Pasangan catatan ini tidak ditemukan. Hapus lalu catat ulang.'; end if;
    select x.book_id, x.created_at into v_old, v_at from (
      select book_id, created_at from public.fin_advances where tx_id = m.id
      union all select book_id, created_at from public.fin_holds where tx_id = m.id) x limit 1;
    delete from public.fin_advances where tx_id = m.id;
    delete from public.fin_holds where tx_id = m.id;
  end if;

  if p_personal is not null then
    if k.book_id is null then raise exception 'Pilih kantong buku usaha/keluarga'; end if;
    if coalesce(public.fin_book_role(k.book_id), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku yang bisa memakai kantong pribadi'; end if;
    select name into v_pname from public.fin_pockets where id = p_personal and book_id is null and user_id = auth.uid() and wallet = 'personal';
    if v_pname is null then raise exception 'Pilih kantong pribadi Anda'; end if;
    select split_part(coalesce(nullif(trim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
    v_label := left(v_pname || ' ' || coalesce(v_who, 'Anggota'), 80);
    if p_kind = 'out' then
      v_cat := 'talangan'; v_from := p_personal; v_to := k.id; v_wf := 'personal'; v_wt := k.wallet;
      v_note := left(coalesce(p_note, 'Talangan biaya'), 200);
    else
      v_cat := 'titipan'; v_from := k.id; v_to := p_personal; v_wf := k.wallet; v_wt := 'personal';
      v_note := left(coalesce(p_note, 'Uang usaha diterima di kantong pribadi'), 200);
    end if;
    if t.link_id is not null then
      update public.fin_transactions
        set category = v_cat, amount = p_amount, note = v_note, tx_date = v_day, payer_label = v_label,
            pocket_id = v_from, to_pocket_id = v_to, wallet = v_wf, to_wallet = v_wt
        where id = m.id;
      if not found then raise exception 'Anda tidak punya akses untuk mengubah catatan ini'; end if;
      v_from := m.id;
    else
      insert into public.fin_transactions (kind, wallet, to_wallet, pocket_id, to_pocket_id, category, amount, note, tx_date, link_id, payer_label)
        values ('transfer', v_wf, v_wt, v_from, v_to, v_cat, p_amount, v_note, v_day, t.id, v_label) returning id into v_from;
    end if;
    if p_kind = 'out' then
      insert into public.fin_advances (book_id, kind, amount, tx_id, created_at) values (k.book_id, 'lend', p_amount, v_from, coalesce(v_at, now()));
    else
      insert into public.fin_holds (book_id, kind, amount, tx_id, created_at) values (k.book_id, 'hold', p_amount, v_from, coalesce(v_at, now()));
    end if;
  else
    v_from := null;
    if t.link_id is not null then delete from public.fin_transactions where id = m.id; end if;
  end if;

  update public.fin_transactions
    set kind = p_kind, wallet = k.wallet, to_wallet = null, pocket_id = k.id, to_pocket_id = null,
        category = p_category, amount = p_amount, note = p_note, detail = p_detail, tx_date = v_day,
        link_id = v_from, payer_label = v_label
    where id = t.id;
  if not found then raise exception 'Anda tidak punya akses untuk mengubah catatan ini'; end if;
  perform public.fin_edit_check(v_old);
end $$;
revoke execute on function public.fin_tx_edit_pair(uuid, text, bigint, text, date, text, text, uuid, uuid) from public, anon;
grant execute on function public.fin_tx_edit_pair(uuid, text, bigint, text, date, text, text, uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
