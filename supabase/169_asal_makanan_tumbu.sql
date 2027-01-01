-- 169: Makanan Tumbu hanya dari yang benar-benar dikerjakan orangnya, dan asalnya terlihat (Ridha, 1 Jan 2027).
--   Yang dulu menyiapkan makanan tanpa diisi orangnya:
--     1. Penjualan atau pembatalan oleh kasir berjalan atas nama pemilik (SQL 135, 136, 144, 155), jadi pemilik ikut dianggap mengerjakan.
--     2. Uang yang tercatat otomatis dari kasir, ACC laporan uang tugas, dan belanja stok mengisi "Uang", padahal kerjanya sudah mengisi "Tugas".
--        Mulai 1 Jan 2027 satu pekerjaan = satu makanan: Uang hanya dari catatan uang sendiri atau tanda "tidak ada uang". Poin hari sebelumnya tetap.
--     3. Acara dari Google Kalender yang masuk otomatis dihitung sebagai Tugas.
--   Baru: ACC laporan uang tim = Tugas bagi yang meng-ACC. tumbu_sources() = asal setiap makanan, untuk ditampilkan di Taman.
-- Butuh SQL 166. Aman dijalankan ulang.

create or replace function public.daily_reports(p_users uuid[], p_from date, p_to date)
returns table (user_id uuid, day date, kind text)
language sql stable security definer set search_path = '' as $$
  select a.user_id, a.action_date, 'rencana' from public.daily_actions a where a.user_id = any(p_users) and a.done and a.action_date between p_from and p_to
  union select h.user_id, h.log_date, 'kebiasaan' from public.habit_logs h where h.user_id = any(p_users) and h.log_date between p_from and p_to
  union select g.user_id, g.entry_date, 'syukur' from public.gratitude_entries g where g.user_id = any(p_users) and g.entry_date between p_from and p_to
  union select t.user_id, t.tx_date, 'uang' from public.fin_transactions t where t.user_id = any(p_users) and t.tx_date between p_from and p_to
    and (t.tx_date < date '2027-01-01' or t.source not in ('kasir', 'task', 'stok'))
  union select c.user_id, c.check_date, 'uang' from public.fin_checks c where c.user_id = any(p_users) and c.check_date between p_from and p_to
  union select f.user_id, f.day, case when f.kind = 'ibadah' then 'kebiasaan' else 'rencana' end from public.tumbu_feeds f
    where f.user_id = any(p_users) and f.kind in ('kerja', 'bisnis', 'ibadah') and f.day between greatest(p_from, date '2026-12-31') and p_to
  union select l.user_id, l.log_date, 'kebiasaan' from public.challenge_logs l
    where l.user_id = any(p_users) and l.done and l.log_date between greatest(p_from, date '2026-12-31') and p_to
$$;
revoke execute on function public.daily_reports(uuid[], date, date) from public, anon, authenticated;

alter table public.tumbu_feeds add column if not exists src text;
alter table public.tumbu_feeds add column if not exists at timestamptz;

create or replace function public.tumbu_feed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_today date := (now() at time zone 'Asia/Jakarta')::date; v_day date := v_today; v_claims text;
begin
  begin
    -- Fungsi kasir meminjam nama pemilik: isinya hanya sub dan role. Sesi login asli selalu punya exp.
    v_claims := nullif(current_setting('request.jwt.claims', true), '');
    if v_user is not null and v_claims is not null and not (v_claims::jsonb ? 'exp') then
      if tg_argv[1] in ('', 'owner_id') then return null; end if;
      v_user := null;
    end if;
    if v_user is null and tg_argv[1] <> '' then
      execute format('select ($1).%I', tg_argv[1]) into v_user using new;
    end if;
    if tg_nargs > 2 and tg_argv[2] <> '' then
      execute format('select ($1).%I', tg_argv[2]) into v_day using new;
    end if;
    if v_user is not null and v_day <= v_today then
      insert into public.tumbu_feeds (user_id, day, kind, src, at) values (v_user, v_day, tg_argv[0], replace(tg_name, 'tumbu_', ''), now()) on conflict do nothing;
    end if;
  exception when others then
    raise warning 'tumbu_feed %: %', tg_table_name, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.tumbu_feed() from public, anon, authenticated;

drop trigger if exists tumbu_kerja_acara on public.agenda;
create trigger tumbu_kerja_acara after insert on public.agenda for each row
  when (new.ext_uid is null) execute function public.tumbu_feed('kerja', 'owner_id', '');
drop trigger if exists tumbu_kerja_uang on public.ws_task_fin;
create trigger tumbu_kerja_uang after update of decided_by on public.ws_task_fin for each row
  when (new.decided_by is not null and new.status = 'recorded' and old.decided_by is distinct from new.decided_by) execute function public.tumbu_feed('kerja', 'decided_by', '');

-- SQL 165: catatan otomatis bertanggal lain juga tidak menandai uang hari ini.
drop trigger if exists fin_mark_today_tx on public.fin_transactions;
create trigger fin_mark_today_tx after insert on public.fin_transactions for each row
  when (new.tx_date <> (now() at time zone 'Asia/Jakarta')::date and new.source not in ('kasir', 'task', 'stok')) execute function public.fin_mark_today();

-- Tanda otomatis mulai 1 Jan 2027 yang hanya berasal dari catatan otomatis dihapus.
delete from public.fin_checks c where c.auto and c.check_date >= date '2027-01-01'
  and not exists (select 1 from public.fin_transactions t where t.user_id = c.user_id and t.tx_date <> c.check_date and t.source not in ('kasir', 'task', 'stok')
    and (t.created_at at time zone 'Asia/Jakarta')::date = c.check_date)
  and not exists (select 1 from public.fin_dream_funds f where f.user_id = c.user_id and f.kind = 'save' and (f.created_at at time zone 'Asia/Jakarta')::date = c.check_date)
  and not exists (select 1 from public.fin_pockets p where p.user_id = c.user_id and (p.checked_at at time zone 'Asia/Jakarta')::date >= c.check_date);

-- Asal makanan hari ini dan 2 hari sebelumnya, hanya milik pemanggil. Aturannya sama dengan daily_reports.
create or replace function public.tumbu_sources() returns table (day date, kind text, src text, note text, at timestamptz)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id, (now() at time zone 'Asia/Jakarta')::date as d1, (now() at time zone 'Asia/Jakarta')::date - 2 as d0)
  select a.action_date, 'rencana', 'rencana', left(a.title, 60), null::timestamptz from public.daily_actions a, me where a.user_id = me.id and a.done and a.action_date between me.d0 and me.d1
  union all select f.day, case when f.kind in ('kerja', 'bisnis') then 'rencana' when f.kind = 'ibadah' then 'kebiasaan' else f.kind end, coalesce(f.src, f.kind), null, f.at
    from public.tumbu_feeds f, me where f.user_id = me.id and f.day between me.d0 and me.d1
  union all select l.log_date, 'kebiasaan', 'kebiasaan', left(h.name, 60), null from public.habit_logs l join public.habits h on h.id = l.habit_id, me
    where l.user_id = me.id and l.log_date between me.d0 and me.d1
  union all select l.log_date, 'kebiasaan', 'tantangan', left(c.title, 60), null from public.challenge_logs l join public.challenges c on c.id = l.challenge_id, me
    where l.user_id = me.id and l.done and l.log_date between me.d0 and me.d1
      and not exists (select 1 from public.habit_logs x where x.habit_id = c.habit_id and x.log_date = l.log_date)
  union all select g.entry_date, 'syukur', 'syukur', null, null from public.gratitude_entries g, me where g.user_id = me.id and g.entry_date between me.d0 and me.d1
  union all select t.tx_date, 'uang', 'uang', left(nullif(btrim(t.note), ''), 60), case when (t.created_at at time zone 'Asia/Jakarta')::date = t.tx_date then t.created_at end
    from public.fin_transactions t, me where t.user_id = me.id and t.tx_date between me.d0 and me.d1 and (t.tx_date < date '2027-01-01' or t.source not in ('kasir', 'task', 'stok'))
  union all select c.check_date, 'uang', case when c.auto then 'uang_rapi' else 'uang_nihil' end, null, null from public.fin_checks c, me where c.user_id = me.id and c.check_date between me.d0 and me.d1
$$;
revoke execute on function public.tumbu_sources() from public, anon;
grant execute on function public.tumbu_sources() to authenticated;

notify pgrst, 'reload schema';

select 'SQL 169 selesai: makanan Tumbu hanya dari yang benar-benar dikerjakan, dan asalnya terlihat di Taman.' as hasil;
