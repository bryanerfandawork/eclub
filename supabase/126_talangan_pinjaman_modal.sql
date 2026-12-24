-- =====================================================================
-- 126 · Talangan, pinjaman, dan modal (24 Des 2026)
--
--   * talangan  = pengeluaran usaha yang dibayar pakai uang pribadi (SQL 032).
--   * pinjaman  = uang pribadi dipindah ke kas usaha dan harus dikembalikan (kategori 'pinjam_usaha', SQL 114).
--   * modal     = uang pribadi dipindah ke kas usaha dan tidak ditagih ('tambah_modal'), bisa diambil kembali ('modal_kembali').
-- Isi file ini:
--   1. payroll_pay: baris "Ganti talangan" di slip gaji sekarang mengurangi utang talangan karyawan itu, dan dicatat
--      terpisah dari biaya gaji (kategori 'talangan_ganti'), jadi biayanya tidak terhitung dua kali.
--   2. retention_old_tx: catatan modal & pinjaman tidak ikut diringkas saat data lama dibersihkan.
-- Tidak mengubah catatan atau saldo yang sudah ada.
-- Butuh SQL 032, 099, 108, 114. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.
-- =====================================================================

-- Talangan yang diganti lewat slip per karyawan: paling banyak sebesar sisa utangnya dan gaji bersihnya.
create or replace function public.payroll_advance_paid(p_run uuid, p_book uuid) returns table (user_id uuid, paid bigint)
language sql stable security definer set search_path = '' as $$
  select w.uid, greatest(0, least(w.asked, w.net, coalesce((
      select sum(case when a.kind = 'lend' then a.amount else -a.amount end) from public.fin_advances a where a.book_id = p_book and a.user_id = w.uid), 0)))::bigint
  from (
    select p.user_id as uid, sum(greatest(p.net, 0)) as net,
      sum((select coalesce(sum((l ->> 'amount')::numeric), 0) from jsonb_array_elements(p.lines) l where l ->> 'kind' = 'earn' and lower(btrim(l ->> 'label')) = 'ganti talangan')) as asked
    from public.payroll_slips p where p.run_id = p_run and p.user_id is not null group by p.user_id
  ) w;
$$;
revoke execute on function public.payroll_advance_paid(uuid, uuid) from public, anon, authenticated;

create or replace function public.payroll_pay(p_run uuid, p_pocket uuid, p_date date) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare r public.payroll_runs; s public.shops; v_total bigint; v_n int; v_wallet text; v_pname text; v_tx uuid; v_users uuid[]; v_book uuid; v_pbook uuid; v_adv bigint := 0; v_txa uuid; q record;
begin
  select * into r from public.payroll_runs where id = p_run for update;
  if r.id is null then raise exception 'Data gaji tidak ditemukan'; end if;
  select * into s from public.shops where id = r.shop_id;
  if s.owner_id <> auth.uid() then raise exception 'Hanya pemilik bisnis yang bisa membayar gaji'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Penggajian khusus Plus & Pro AI'; end if;
  if r.status = 'paid' then raise exception 'Gaji bulan ini sudah dibayar'; end if;
  select coalesce(sum(net), 0), count(*) into v_total, v_n from public.payroll_slips where run_id = r.id;
  if v_n = 0 then raise exception 'Belum ada slip gaji'; end if;
  if v_total < 0 then raise exception 'Total gaji tidak boleh minus. Periksa potongan.'; end if;
  select k.book_id into v_book from public.fin_pockets k where k.id = s.pocket_id;
  if p_pocket is not null and v_total > 0 then
    select k.wallet, k.name, k.book_id into v_wallet, v_pname, v_pbook from public.fin_pockets k left join public.fin_books b on b.id = k.book_id
    where k.id = p_pocket and not k.archived and ((k.book_id is null and k.user_id = auth.uid()) or b.owner_id = auth.uid());
    if v_wallet is null then raise exception 'Kantong tidak ditemukan'; end if;
    -- "Ganti talangan" di slip = melunasi utang usaha ke karyawan. Biayanya sudah tercatat saat ditalangi, jadi bukan biaya gaji lagi.
    if v_book is not null and v_pbook = v_book then
      select coalesce(sum(x.paid), 0) into v_adv from public.payroll_advance_paid(r.id, v_book) x;
      if v_adv > v_total then raise exception 'Ada slip yang minus. Periksa potongannya dulu.'; end if;
      if v_adv > 0 then
        insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
        values (v_wallet, 'out', v_adv, 'talangan_ganti', left('Ganti talangan lewat gaji ' || r.period || ' · ' || s.name, 200), p_pocket, 'gaji', coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date))
        returning id into v_txa;
      end if;
    end if;
    if v_total > v_adv then
    insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
    values (v_wallet, 'out', v_total - v_adv, case when v_wallet = 'business' then 'gaji_karyawan' else 'lain' end,
      left('Gaji ' || r.period || ' · ' || s.name || ' (' || v_n || ' orang)', 200), p_pocket, 'gaji', coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date))
    returning id into v_tx;
    end if;
  end if;
  -- Utang talangan karyawan berkurang. Hapus catatan "Ganti talangan" = utangnya kembali (tx_id cascade).
  if v_book is not null then
    for q in select x.user_id, x.paid from public.payroll_advance_paid(r.id, v_book) x where x.paid > 0 loop
      insert into public.fin_advances (user_id, book_id, kind, amount, tx_id) values (q.user_id, v_book, 'repay', q.paid, v_txa);
    end loop;
  end if;
  update public.payroll_runs set status = 'paid', total = v_total, tx_id = coalesce(v_tx, v_txa), pocket_name = v_pname, paid_at = now() where id = r.id;
  select array_agg(distinct user_id) into v_users from public.payroll_slips where run_id = r.id and user_id is not null;
  insert into public.notifications (user_id, title, body, url)
  select distinct user_id, 'Slip gaji ' || r.period || ' sudah terbit', 'Dari ' || s.name || '. Terima kasih atas kerja kerasnya!', '/profile/slip-gaji'
  from public.payroll_slips where run_id = r.id and user_id is not null;
  return coalesce(v_users, '{}');
end $$;
revoke execute on function public.payroll_pay(uuid, uuid, date) from public, anon;
grant execute on function public.payroll_pay(uuid, uuid, date) to authenticated;

create or replace function public.retention_old_tx(p_user uuid, p_cutoff date) returns setof public.fin_transactions
language sql stable security definer set search_path = public as $$
  select t.* from public.fin_transactions t
  where t.tx_date < p_cutoff
    and t.category <> 'saldo_awal'
    and t.link_id is null
    and t.category not in ('talangan', 'talangan_kembali', 'titipan', 'titipan_setor', 'aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima',
      'pinjam_usaha', 'talangan_ganti', 'tambah_modal', 'modal_kembali', 'modal', 'pinjaman_masuk', 'bayar_pinjaman')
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
    and not exists (select 1 from public.ws_task_fin x where x.tx_id = t.id);
$$;
revoke execute on function public.retention_old_tx(uuid, date) from public, anon, authenticated;
grant execute on function public.retention_old_tx(uuid, date) to service_role;

notify pgrst, 'reload schema';
