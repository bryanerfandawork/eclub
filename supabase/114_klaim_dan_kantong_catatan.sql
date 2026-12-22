-- =====================================================================
-- 114 · Klaim uang pribadi ke usaha + kantong "hanya dicatat" (22 Des 2026)
--
-- Kasus: pengelola menambah kas usaha dari uang pribadinya, lalu menagihnya ke pemilik usaha.
--   * Transfer pribadi ke kantong buku bisa ditandai "pinjaman": kategori menjadi 'pinjam_usaha' dan
--     tercatat di fin_advances (kind 'lend'), jadi ikut "Utang usaha ke saya", bukan modal.
--   * Fungsi yang sama mengubah transfer lama ("Tambah modal usaha" / "Pindah antar kantong") menjadi pinjaman.
--   * Belanja dari kas hasil top up tetap pengeluaran biasa: TIDAK menambah utang lagi (tidak dobel).
--   * Kantong buku bisa ditandai "hanya dicatat" (tracked_only): uangnya dipegang orang lain, misalnya rekening
--     pemilik usaha. Transaksinya tetap masuk omzet & laba rugi, tapi tidak dijumlahkan ke total uang.
-- Butuh SQL 029, 032, 034. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.
-- =====================================================================

create or replace function public.fin_transfer_to_loan(p_tx uuid) returns void
language plpgsql set search_path = '' as $$
declare t record; v_book uuid; v_pname text; v_who text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  select id, user_id, kind, category, amount, pocket_id, to_pocket_id into t
    from public.fin_transactions where id = p_tx for update;
  if not found or t.user_id is distinct from auth.uid() then raise exception 'Hanya transfer yang Anda catat sendiri yang bisa dijadikan pinjaman'; end if;
  if t.kind <> 'transfer' or t.category not in ('tambah_modal', 'pindah') then raise exception 'Catatan ini tidak bisa dijadikan pinjaman'; end if;
  select name into v_pname from public.fin_pockets where id = t.pocket_id and book_id is null and user_id = auth.uid() and wallet = 'personal';
  if v_pname is null then raise exception 'Uangnya harus dari kantong pribadi Anda'; end if;
  select book_id into v_book from public.fin_pockets where id = t.to_pocket_id;
  if v_book is null then raise exception 'Tujuannya harus kantong usaha/buku bersama'; end if;
  if coalesce(public.fin_book_role(v_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku'; end if;
  if exists (select 1 from public.fin_advances where tx_id = t.id) then raise exception 'Sudah tercatat sebagai pinjaman'; end if;
  select split_part(coalesce(nullif(trim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
  update public.fin_transactions
    set category = 'pinjam_usaha', payer_label = left(v_pname || ' ' || coalesce(v_who, 'Anggota'), 80)
    where id = t.id;
  if not found then raise exception 'Catatan ini tidak bisa diubah'; end if;
  insert into public.fin_advances (book_id, kind, amount, tx_id) values (v_book, 'lend', t.amount, t.id);
end $$;
revoke execute on function public.fin_transfer_to_loan(uuid) from public, anon;
grant execute on function public.fin_transfer_to_loan(uuid) to authenticated;

-- Kantong "hanya dicatat". Bawaan false: kantong yang sudah ada tidak berubah.
alter table public.fin_pockets add column if not exists tracked_only boolean not null default false;

-- Batas paket (Admin > Paket). Gratis: catat pinjaman & lihat total utang. Plus: rekap klaim per periode + PDF.
insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
values ('fin_claim', 'Rekap klaim uang pribadi', 'Rincian uang pribadi yang dipakai usaha (talangan & top up) per periode, siap ditagihkan ke pemilik usaha lewat PDF atau WhatsApp. Gratis: catat talangan & pinjaman dan lihat total utang usaha ke Anda.', 0, null, null, true, 34)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
