-- 165: Mencatat uang hari ini selalu terbaca di Taman dan Hari ini (Ridha, 31 Des 2026).
--   Dulu "Uang" baru terisi kalau TANGGAL catatannya hari ini. Yang tidak terbaca walau dikerjakan hari ini:
--     * catatan yang tanggalnya bukan hari ini (misalnya baru sempat mencatat belanja kemarin),
--     * menyisihkan tabungan mimpi di kantong yang sama,
--     * mencocokkan saldo kantong.
--   Sekarang ketiganya menandai fin_checks hari ini dengan auto = true. auto = false tetap berarti "tidak ada transaksi".
--   Karena memakai fin_checks, poin, gizi, Musim, dan Papan Juara ikut membacanya tanpa perubahan fungsi.
--   Kalau penandaan gagal, catatan uangnya tetap tersimpan.
-- Butuh SQL 022, 023, 157. Aman dijalankan ulang.

alter table public.fin_checks add column if not exists auto boolean not null default false;

create or replace function public.fin_mark_today() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := coalesce(auth.uid(), new.user_id);
begin
  begin
    if v_user is not null then
      insert into public.fin_checks (user_id, check_date, auto)
        values (v_user, (now() at time zone 'Asia/Jakarta')::date, true) on conflict do nothing;
    end if;
  exception when others then
    raise warning 'fin_mark_today %: %', tg_table_name, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.fin_mark_today() from public, anon, authenticated;

drop trigger if exists fin_mark_today_tx on public.fin_transactions;
create trigger fin_mark_today_tx after insert on public.fin_transactions for each row
  when (new.tx_date <> (now() at time zone 'Asia/Jakarta')::date) execute function public.fin_mark_today();

drop trigger if exists fin_mark_today_dream on public.fin_dream_funds;
create trigger fin_mark_today_dream after insert on public.fin_dream_funds for each row
  when (new.kind = 'save') execute function public.fin_mark_today();

drop trigger if exists fin_mark_today_match on public.fin_pockets;
create trigger fin_mark_today_match after update of checked_at on public.fin_pockets for each row
  when (new.checked_at is not null and new.checked_at is distinct from old.checked_at) execute function public.fin_mark_today();

-- Yang sudah mencatat hari ini sebelum SQL ini dijalankan ikut terbaca. Hari-hari sebelumnya tidak diubah.
insert into public.fin_checks (user_id, check_date, auto)
select distinct x.u, (now() at time zone 'Asia/Jakarta')::date, true
from (
  select user_id as u, created_at as at from public.fin_transactions where tx_date <> (now() at time zone 'Asia/Jakarta')::date
  union all select user_id, created_at from public.fin_dream_funds where kind = 'save'
  union all select user_id, checked_at from public.fin_pockets where checked_at is not null
) x
where x.u is not null and (x.at at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date
on conflict do nothing;

notify pgrst, 'reload schema';

select 'SQL 165 selesai: ' || count(*) || ' orang tercatat sudah mengurus uang hari ini.' as hasil
from public.fin_checks where auto and check_date = (now() at time zone 'Asia/Jakarta')::date;
