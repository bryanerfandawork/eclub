-- EClub tahap 86: Papan Juara mingguan (game tahap 4), KHUSUS yang memilih ikut.
--  * profiles.leaderboard: member memilih tampil di papan (bawaan: tidak).
--  * leaderboard_week(): 20 besar poin 7 hari terakhir dari laporan harian + misi, hanya member yang ikut.
--    Nama ditampilkan singkat (nama depan + inisial). Peringkat sendiri ikut dikirim.
-- Butuh SQL 081, 082. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.

alter table public.profiles add column if not exists leaderboard boolean not null default false;
grant update (leaderboard) on public.profiles to authenticated;
create index if not exists profiles_leaderboard_idx on public.profiles (id) where leaderboard;

create or replace function public.leaderboard_week()
returns table (rank int, name text, avatar jsonb, points int, me boolean)
language sql stable security definer set search_path = public as $$
  with u as (
    select id, full_name, avatar from public.profiles where leaderboard
  ), lo as (
    select ((now() at time zone 'Asia/Jakarta')::date - 6) as d0, (now() at time zone 'Asia/Jakarta')::date as d1
  ), d as (
    select a.user_id, a.action_date as day, 'r' as t from public.daily_actions a, lo where a.done and a.action_date between lo.d0 and lo.d1 and a.user_id in (select id from u)
    union
    select h.user_id, h.log_date, 'k' from public.habit_logs h, lo where h.log_date between lo.d0 and lo.d1 and h.user_id in (select id from u)
    union
    select g.user_id, g.entry_date, 's' from public.gratitude_entries g, lo where g.entry_date between lo.d0 and lo.d1 and g.user_id in (select id from u)
    union
    select f.user_id, f.tx_date, 'u' from public.fin_transactions f, lo where f.tx_date between lo.d0 and lo.d1 and f.user_id in (select id from u)
    union
    select c.user_id, c.check_date, 'u' from public.fin_checks c, lo where c.check_date between lo.d0 and lo.d1 and c.user_id in (select id from u)
  ), per_day as (
    select user_id, day, count(distinct t) as n from d group by user_id, day
  ), pts as (
    select u.id,
      coalesce((select sum(n * 10 + case when n = 4 then 20 else 0 end) from per_day p where p.user_id = u.id), 0)
      + coalesce((select sum(points) from public.game_claims gc, lo where gc.user_id = u.id and gc.day between lo.d0 and lo.d1), 0) as points
    from u
  ), ranked as (
    select u.id, u.full_name, u.avatar, pts.points::int as points,
      (row_number() over (order by pts.points desc, u.id))::int as rank
    from u join pts on pts.id = u.id
  )
  select r.rank,
    trim(split_part(coalesce(nullif(trim(r.full_name), ''), 'Member'), ' ', 1) || ' ' ||
      coalesce(nullif(left(split_part(trim(r.full_name), ' ', 2), 1), '') || '.', '')) as name,
    r.avatar, r.points, r.id = auth.uid() as me
  from ranked r
  where r.rank <= 20 or r.id = auth.uid()
  order by r.rank;
$$;
revoke execute on function public.leaderboard_week() from public, anon;
grant execute on function public.leaderboard_week() to authenticated;

notify pgrst, 'reload schema';
