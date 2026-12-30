-- =====================================================================
-- 157 · Keuangan baru: cocokkan saldo + uang lewat (30 Des 2026)
--
--   1. Kantong mengingat kapan saldonya terakhir dicocokkan dengan bank (fin_pocket_match).
--      Selisihnya menjadi satu catatan: "Saldo awal" atau "Penyesuaian saldo". Hapus catatannya = batal.
--   2. "Uang lewat" (kategori lewat): uang orang lain yang hanya numpang di rekening Anda.
--      Bukan penghasilan, bukan belanja, bukan utang. fin_pass_keep: sisanya ternyata bagian saya.
--   3. Fungsi lama yang perlu mengenal uang lewat: ubah pindah dana (115), ubah jenis (127), pembersihan (132), pemulihan (139).
--   4. Nama kantong bawaan "Dompet pribadi" menjadi "Uang tunai". Hanya namanya; saldo dan catatan tetap.
-- Tidak mengubah nominal catatan yang sudah ada. Butuh SQL 022, 029, 056, 115, 127, 132, 139.
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run. Aman dijalankan ulang.
-- =====================================================================

-- 1. Cocokkan saldo
alter table public.fin_pockets add column if not exists checked_at timestamptz;

-- p_how: opening = uangnya sudah ada sebelum mulai mencatat, adjust = lupa dicatat, penyebabnya tidak diketahui.
-- Mengembalikan selisih yang dicatat (0 = sudah cocok). Memakai hak pemanggil: hanya pemilik/pengelola kantong.
create or replace function public.fin_pocket_match(p_pocket uuid, p_real bigint, p_how text default 'adjust') returns bigint
language plpgsql set search_path = '' as $$
declare k record; v_now bigint; v_diff bigint; v_day date := (now() at time zone 'Asia/Jakarta')::date; v_first date;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_real is null or p_real < 0 or p_real > 1000000000000 then raise exception 'Isi saldo asli Anda dulu'; end if;
  if p_how not in ('opening', 'adjust') then raise exception 'Pilih dulu asal selisihnya'; end if;
  select id, wallet, book_id into k from public.fin_pockets where id = p_pocket and not archived for update;
  if not found then raise exception 'Kantong tidak ditemukan, atau hanya pemilik/pengelola yang bisa mencocokkan saldonya'; end if;
  select balance into v_now from public.fin_pocket_balances() where pocket_id = p_pocket;
  v_diff := p_real - coalesce(v_now, 0);
  if v_diff <> 0 then
    if p_how = 'opening' then
      if v_diff < 0 then raise exception 'Saldo asli lebih kecil dari catatan, jadi ini bukan saldo awal'; end if;
      select min(tx_date) into v_first from public.fin_transactions where pocket_id = p_pocket or to_pocket_id = p_pocket;
      if v_first is not null then v_day := least(v_day, v_first - 1); end if;
    end if;
    insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, tx_date)
      values (k.wallet, case when v_diff > 0 then 'in' else 'out' end, abs(v_diff), case when p_how = 'opening' then 'saldo_awal' else 'penyesuaian' end,
        case when p_how = 'opening' then 'Uang yang sudah ada sebelum mulai mencatat' else 'Disesuaikan dengan saldo asli' end, p_pocket, v_day);
  end if;
  update public.fin_pockets set checked_at = now() where id = p_pocket;
  if not found then raise exception 'Hanya pemilik/pengelola yang bisa mencocokkan saldo kantong ini'; end if;
  return v_diff;
end $$;
revoke execute on function public.fin_pocket_match(uuid, bigint, text) from public, anon;
grant execute on function public.fin_pocket_match(uuid, bigint, text) to authenticated;

-- 2. Uang lewat: sisa yang masih dipegang (p_book null = Pribadi). Diterima - diteruskan.
create or replace function public.fin_pass_left(p_book uuid default null) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(case when t.kind = 'in' then t.amount else -t.amount end), 0)::bigint
  from public.fin_transactions t
  where t.category = 'lewat'
    and case when p_book is null then t.user_id = auth.uid() and (t.kind = 'transfer' or t.book_id is null)
             else t.book_id = p_book and t.kind in ('in', 'out') end;
$$;
revoke execute on function public.fin_pass_left(uuid) from public, anon;
grant execute on function public.fin_pass_left(uuid) to authenticated;

-- Sisa uang lewat ternyata bagian saya: catatan penerimaannya dipecah. Saldo kantong tidak berubah.
create or replace function public.fin_pass_keep(p_book uuid, p_amount bigint, p_category text) returns void
language plpgsql set search_path = '' as $$
declare t record; v_left bigint := p_amount; v_take bigint;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if coalesce(p_category, '') !~ '^[a-z0-9_]{2,60}$' or p_category in ('lewat', 'saldo_awal', 'penyesuaian') then raise exception 'Pilih jenis pemasukannya'; end if;
  if p_amount > public.fin_pass_left(p_book) then raise exception 'Melebihi sisa uang lewat yang masih Anda pegang'; end if;
  for t in select * from public.fin_transactions
    where category = 'lewat' and kind = 'in' and (case when p_book is null then book_id is null and user_id = auth.uid() else book_id = p_book end)
    order by tx_date desc, created_at desc for update
  loop
    exit when v_left <= 0;
    v_take := least(v_left, t.amount);
    if v_take = t.amount then
      update public.fin_transactions set category = p_category where id = t.id;
    else
      update public.fin_transactions set amount = t.amount - v_take where id = t.id;
      insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, tx_date, source)
        values (t.wallet, 'in', v_take, p_category, t.note, t.pocket_id, t.tx_date, t.source);
    end if;
    v_left := v_left - v_take;
  end loop;
  if v_left > 0 then raise exception 'Catatan uang lewatnya tidak cukup'; end if;
end $$;
revoke execute on function public.fin_pass_keep(uuid, bigint, text) from public, anon;
grant execute on function public.fin_pass_keep(uuid, bigint, text) to authenticated;

-- 3a. Ubah pindah dana (SQL 115) + uang lewat
create or replace function public.fin_tx_edit_move(p_tx uuid, p_amount bigint, p_date date, p_note text, p_detail text, p_from uuid, p_to uuid, p_loan boolean default null) returns void
language plpgsql set search_path = '' as $$
declare t record; a record; b record; v_cat text; v_old uuid; v_label text; v_personal boolean; v_who text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  select * into t from public.fin_transactions where id = p_tx for update;
  if not found then raise exception 'Catatan tidak ditemukan atau Anda tidak punya akses'; end if;
  if t.kind <> 'transfer' or t.link_id is not null or t.category not in ('gaji_diri', 'tambah_modal', 'pindah', 'pinjam_usaha', 'talangan_kembali', 'titipan_setor', 'lewat') then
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
  elsif t.category = 'lewat' and not v_personal and (p_from is distinct from t.pocket_id or p_to is distinct from t.to_pocket_id) then
    raise exception 'Uang lewat: dari kantong pribadi Anda ke kantong usaha';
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

-- 3b. Ubah jenis catatan (SQL 127) + pass = uang lewat
create or replace function public.fin_set_own_kind(p_txs uuid[], p_to text) returns int
language plpgsql set search_path = '' as $$
declare t record; v_id uuid; v_book uuid; v_pname text; v_who text; v_cat text; v_books uuid[] := '{}'; v_n int := 0;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if p_to not in ('loan', 'capital', 'move', 'pass') then raise exception 'Jenis tidak dikenal'; end if;
  if coalesce(array_length(p_txs, 1), 0) = 0 or array_length(p_txs, 1) > 300 then raise exception 'Centang dulu catatannya (paling banyak 300)'; end if;
  v_cat := case p_to when 'loan' then 'pinjam_usaha' when 'capital' then 'tambah_modal' when 'pass' then 'lewat' else 'pindah' end;
  select split_part(coalesce(nullif(trim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
  for v_id in select distinct unnest(p_txs) loop
    select id, user_id, kind, category, amount, pocket_id, to_pocket_id, link_id, to_wallet into t from public.fin_transactions where id = v_id for update;
    if not found or t.user_id is distinct from auth.uid() then raise exception 'Hanya catatan yang Anda buat sendiri yang bisa diubah'; end if;
    if t.kind <> 'transfer' or t.category not in ('talangan', 'pinjam_usaha', 'tambah_modal', 'pindah', 'lewat') then raise exception 'Catatan ini tidak bisa diganti jenisnya'; end if;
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

-- 3c. Pembersihan data lama (SQL 132): uang lewat tidak ikut diringkas, sisanya dihitung dari sana
create or replace function public.retention_old_tx(p_user uuid, p_cutoff date) returns setof public.fin_transactions
language sql stable security definer set search_path = public as $$
  select t.* from public.fin_transactions t
  where t.tx_date < p_cutoff
    and t.category <> 'saldo_awal'
    and t.link_id is null
    and t.category not in ('talangan', 'talangan_kembali', 'titipan', 'titipan_setor', 'aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima',
      'pinjam_usaha', 'talangan_ganti', 'tambah_modal', 'modal_kembali', 'modal', 'pinjaman_masuk', 'bayar_pinjaman', 'lewat')
    and (
      (t.book_id is null and t.user_id = p_user)
      or t.book_id in (
        select b.id from public.fin_books b
        where b.owner_id = p_user and not exists (select 1 from public.fin_book_members bm where bm.book_id = b.id and bm.user_id <> p_user)
      )
    )
    and not exists (select 1 from public.fin_advances x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_holds x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_asset_events x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_dream_funds x where x.tx_id = t.id)
    and not exists (select 1 from public.shop_orders x where x.tx_id = t.id)
    and not exists (select 1 from public.payroll_runs x where x.tx_id = t.id)
    and not exists (select 1 from public.ws_task_fin x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_book_debt_pays x where x.tx_id = t.id);
$$;
revoke execute on function public.retention_old_tx(uuid, date) from public, anon, authenticated;
grant execute on function public.retention_old_tx(uuid, date) to service_role;

-- 3d. Pemulihan backup (SQL 139): daftar yang sama dengan pembersihan di atas
create or replace function public.backup_restore_rows(p_table text, p_rows jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  v_cols text[];
  v_list text;
  v_sel text;
  v_where text := 'true';
  v_cut date;
  n int;
begin
  if auth.uid() is null then raise exception 'Silakan masuk lagi.'; end if;
  if p_table !~ '^[a-z_]+$' or to_regclass('public.' || p_table) is null then raise exception 'Tabel tidak dikenal.'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Data tidak valid.'; end if;
  v_cols := public.backup_cols(p_table, p_rows);
  if cardinality(v_cols) = 0 then return 0; end if;
  select string_agg(quote_ident(c), ', '), string_agg('r.' || quote_ident(c), ', ') into v_list, v_sel from unnest(v_cols) c;
  if p_table = 'fin_transactions' then
    v_cut := public.backup_purge_cutoff();
    if v_cut is not null then
      -- Sama dengan aturan pembersihan SQL 157: catatan lama sudah masuk "saldo awal".
      v_where := format($w$not (r.tx_date < %L::date and r.link_id is null and coalesce(r.category, '') not in
        ('saldo_awal', 'talangan', 'talangan_kembali', 'titipan', 'titipan_setor', 'aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima',
         'pinjam_usaha', 'talangan_ganti', 'tambah_modal', 'modal_kembali', 'modal', 'pinjaman_masuk', 'bayar_pinjaman', 'lewat'))$w$, v_cut);
    end if;
  end if;
  perform set_config('eclub.restoring', '1', true);
  perform set_config('eclub.fin_quiet', '1', true);
  execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) r where %s on conflict do nothing',
    p_table, v_list, v_sel, p_table, v_where) using p_rows;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.backup_restore_rows(text, jsonb) from public, anon;
grant execute on function public.backup_restore_rows(text, jsonb) to authenticated;

-- 3e. Pemilik usaha (SQL 056): cocokkan saldo dan uang lewat bukan tanda punya usaha
create or replace function public.is_business_owner(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.fin_transactions t
    join public.fin_books b on b.id = t.book_id
    where b.owner_id = (case when public.is_staff() then coalesce(p_uid, auth.uid()) else auth.uid() end) and b.kind = 'business' and not coalesce(b.managed_only, false)
      and t.kind in ('in', 'out') and t.category not in ('saldo_awal', 'penyesuaian', 'lewat')
  );
$$;
revoke execute on function public.is_business_owner(uuid) from public, anon;
grant execute on function public.is_business_owner(uuid) to authenticated, service_role;

-- 4. Istilah: "Buku" = Pribadi/usaha, "Kantong" = tempat uang
update public.fin_pockets p set name = 'Uang tunai'
  where p.name = 'Dompet pribadi' and p.type = 'cash' and p.book_id is null and p.wallet = 'personal'
    and not exists (select 1 from public.fin_pockets x where x.user_id = p.user_id and x.id <> p.id and x.book_id is null and lower(x.name) = 'uang tunai');

-- 5. Penjelasan paket (label dan batas tidak berubah, kecuali nama laporan)
update public.plan_features set description = 'Buku pribadi & usaha, perjalanan uang bulan ini, cocokkan saldo, uang lewat, laporan 1 halaman, kalkulator HPP' where key = 'finance';
update public.plan_features set description = 'Uang tunai, rekening bank, dan e-wallet (pribadi & usaha). Plus: pindah antar kantong, grafik & ekspor' where key = 'fin_pockets';
update public.plan_features set label = 'Laporan keuangan lengkap & simpan produk', description = 'Laba rugi, arus kas, neraca, umur piutang, dan perbandingan untuk semua buku dan periode (PDF & Excel), daftar produk & HPP' where key = 'finance_reports';

notify pgrst, 'reload schema';
