-- 166: Tumbu tumbuh karena disuapi, dan 4 laporan terisi dari semua aktivitas (Ridha, 31 Des 2026).
--   * daily_reports = SATU aturan untuk "4 laporan" (rencana/tugas, kebiasaan, syukur, uang). Dipakai poin, Musim, Papan Juara, dan suapan,
--     supaya tidak ada dua tempat yang menghitung berbeda. Pasangannya di aplikasi: getConsistencyRaw (src/lib/data.ts).
--       - Tugas     = rencana selesai, atau pekerjaan Aktivitas dan bisnis (selesai, ACC, jualan, stok, produksi).
--       - Kebiasaan = kebiasaan dicentang, tantangan diisi, atau dzikir, doa, baca Al-Qur'an, amalan.
--       - Syukur    = hanya yang ditulis sendiri.
--       - Uang      = catatan uang, atau tanda "tidak ada uang masuk atau keluar".
--     Perluasan ini berlaku mulai 31 Des 2026. Hari sebelumnya dihitung seperti dulu, jadi poin lama tidak berubah.
--   * tumbu_meals = makanan yang SUDAH disuapkan. Laporan yang terisi hanya menyiapkan makanan, Tumbu baru tumbuh setelah disuapi.
--     Makanan menunggu sampai 2 hari sesudahnya. Satu suapan = 1 gizi, paling banyak 4 sehari (dulu sampai 8, tanpa disuapi).
--   * tumbu_growth = gizi awal per orang. Ridha memilih "Kecilkan Tumbu semua member" (31 Des 2026): gizi lama dihitung ulang dengan
--     aturan pelan yang sama dari semua aktivitas nyata sejak Tumbu lahir: 1 per jenis, paling banyak 4 sehari, tanpa bonus.
--     Tidak ada yang membesar, kebanyakan mengecil. Poin, koleksi, dan lencana tidak berubah. Nilai lama disimpan di old_base.
--     Mengembalikan ukuran lama: update public.tumbu_growth set base = old_base;
-- Butuh SQL 101, 116, 147, 165. Aman dijalankan ulang.

create or replace function public.daily_reports(p_users uuid[], p_from date, p_to date)
returns table (user_id uuid, day date, kind text)
language sql stable security definer set search_path = '' as $$
  select a.user_id, a.action_date, 'rencana' from public.daily_actions a where a.user_id = any(p_users) and a.done and a.action_date between p_from and p_to
  union select h.user_id, h.log_date, 'kebiasaan' from public.habit_logs h where h.user_id = any(p_users) and h.log_date between p_from and p_to
  union select g.user_id, g.entry_date, 'syukur' from public.gratitude_entries g where g.user_id = any(p_users) and g.entry_date between p_from and p_to
  union select t.user_id, t.tx_date, 'uang' from public.fin_transactions t where t.user_id = any(p_users) and t.tx_date between p_from and p_to
  union select c.user_id, c.check_date, 'uang' from public.fin_checks c where c.user_id = any(p_users) and c.check_date between p_from and p_to
  union select f.user_id, f.day, case when f.kind = 'ibadah' then 'kebiasaan' else 'rencana' end from public.tumbu_feeds f
    where f.user_id = any(p_users) and f.kind in ('kerja', 'bisnis', 'ibadah') and f.day between greatest(p_from, date '2026-12-31') and p_to
  union select l.user_id, l.log_date, 'kebiasaan' from public.challenge_logs l
    where l.user_id = any(p_users) and l.done and l.log_date between greatest(p_from, date '2026-12-31') and p_to
$$;
revoke execute on function public.daily_reports(uuid[], date, date) from public, anon, authenticated;

create table if not exists public.tumbu_meals (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('rencana', 'kebiasaan', 'syukur', 'uang', 'belajar', 'mimpi', 'cerita')),
  eaten_at timestamptz not null default now(),
  primary key (user_id, day, kind)
);
create table if not exists public.tumbu_growth (
  user_id uuid primary key references auth.users (id) on delete cascade,
  base int not null default 0,
  since timestamptz not null default '-infinity',
  -- Gizi menurut aturan lama (SQL 147), disimpan supaya ukuran lama bisa dikembalikan.
  old_base int
);
alter table public.tumbu_meals enable row level security;
alter table public.tumbu_growth enable row level security;
drop policy if exists tumbu_meals_select on public.tumbu_meals;
create policy tumbu_meals_select on public.tumbu_meals for select using (auth.uid() = user_id);
drop policy if exists tumbu_growth_select on public.tumbu_growth;
create policy tumbu_growth_select on public.tumbu_growth for select using (auth.uid() = user_id);
revoke all on public.tumbu_meals, public.tumbu_growth from anon, authenticated;
grant select on public.tumbu_meals, public.tumbu_growth to authenticated;
grant all on public.tumbu_meals, public.tumbu_growth to service_role;

-- Sekali saja (tabel masih kosong): gizi awal dihitung ulang dari aktivitas nyata sejak Tumbu lahir.
do $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if exists (select 1 from public.tumbu_growth) or exists (select 1 from public.tumbu_meals) then return; end if;
  insert into public.tumbu_growth (user_id, base, since, old_base)
  with u as (
    select id, ((avatar ->> 'born_at')::timestamptz at time zone 'Asia/Jakarta')::date as born
    from public.profiles where coalesce(avatar ->> 'born_at', '') <> ''
  ), d as (
    select a.user_id, a.action_date as day, 'r' as t from public.daily_actions a where a.done
    union select h.user_id, h.log_date, 'k' from public.habit_logs h
    union select g.user_id, g.entry_date, 's' from public.gratitude_entries g
    union select t.user_id, t.tx_date, 'u' from public.fin_transactions t
    union select c.user_id, c.check_date, 'u' from public.fin_checks c
  ), main as (
    select d.user_id, d.day, count(distinct d.t) as n from d join u on u.id = d.user_id
    where d.day between u.born and v_today group by 1, 2
  ), snack as (
    select f.user_id, f.day, least(count(*), 3) as n from public.tumbu_feeds f join u on u.id = f.user_id
    where f.day >= u.born group by 1, 2
  ), baru as (
    -- Aturan baru untuk hari-hari lama: kerja dan bisnis = Tugas, ibadah = Kebiasaan.
    select x.user_id, x.day, least(count(distinct x.t), 4) as n from (
      select d.user_id, d.day, d.t from d
      union select f.user_id, f.day, case when f.kind in ('kerja', 'bisnis') then 'r' when f.kind = 'ibadah' then 'k' else f.kind end from public.tumbu_feeds f
    ) x join u on u.id = x.user_id
    where x.day between u.born and v_today group by 1, 2
  ), lama as (
    select u.id, (coalesce((select sum(m.n + case when m.n = 4 then 1 else 0 end) from main m where m.user_id = u.id), 0)
                + coalesce((select sum(s.n) from snack s where s.user_id = u.id), 0))::int as gizi from u
  )
  select l.id, least(l.gizi, coalesce((select sum(b.n) from baru b where b.user_id = l.id), 0))::int, now(), l.gizi
  from lama l;
  -- Laporan sebelum hari ini sudah termasuk gizi awal, jadi dianggap sudah dimakan.
  insert into public.tumbu_meals (user_id, day, kind, eaten_at)
  select r.user_id, r.day, r.kind, now() - interval '1 second'
    from public.daily_reports(array(select user_id from public.tumbu_growth), v_today - 2, v_today - 1) r
  union
  select f.user_id, f.day, f.kind, now() - interval '1 second' from public.tumbu_feeds f join public.tumbu_growth g on g.user_id = f.user_id
    where f.kind in ('belajar', 'mimpi', 'cerita') and f.day between v_today - 2 and v_today - 1;
end $$;

-- Menyuapi. p_day dan p_kind kosong = semua makanan yang menunggu. Mengembalikan jumlah suapan baru.
create or replace function public.tumbu_eat(p_day date default null, p_kind text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_today date := (now() at time zone 'Asia/Jakarta')::date; n int;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and coalesce(avatar ->> 'born_at', '') <> '') then return 0; end if;
  insert into public.tumbu_meals (user_id, day, kind)
  select v_uid, x.day, x.kind from (
    select r.day, r.kind from public.daily_reports(array[v_uid], v_today - 2, v_today) r
    union
    select f.day, f.kind from public.tumbu_feeds f where f.user_id = v_uid and f.kind in ('belajar', 'mimpi', 'cerita') and f.day between v_today - 2 and v_today
  ) x
  where (p_day is null or x.day = p_day) and (p_kind is null or x.kind = p_kind)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.tumbu_eat(date, text) from public, anon;
grant execute on function public.tumbu_eat(date, text) to authenticated;

-- Gizi = gizi awal + suapan (1 per suapan, paling banyak 4 untuk satu hari). p_since tidak dipakai lagi, disimpan supaya versi lama tetap jalan.
create or replace function public.growth_score(p_since date) returns int
language sql stable security invoker set search_path = public as $$
  with g as (
    select coalesce((select base from public.tumbu_growth where user_id = auth.uid()), 0) as base,
           coalesce((select since from public.tumbu_growth where user_id = auth.uid()), '-infinity'::timestamptz) as since
  )
  select (g.base + coalesce((select sum(d.n) from (
    select least(count(*), 4) as n from public.tumbu_meals m where m.user_id = auth.uid() and m.eaten_at >= g.since group by m.day
  ) d), 0))::int from g;
$$;
revoke execute on function public.growth_score(date) from public, anon;
grant execute on function public.growth_score(date) to authenticated;

-- Poin: tarif tetap, sumbernya daily_reports. security definer karena daily_reports tidak boleh dipanggil langsung; hanya data pemanggil.
create or replace function public.game_base_points() returns json
language sql stable security definer set search_path = '' as $$
  with per_day as (
    select r.day, count(*) as n
    from public.daily_reports(array[auth.uid()], date '2020-01-01', (now() at time zone 'Asia/Jakarta')::date) r
    group by r.day
  )
  select json_build_object(
    'reports', coalesce(sum(n), 0),
    'full_days', coalesce(sum(case when n = 4 then 1 else 0 end), 0),
    'base', coalesce(sum(
      case when day < date '2026-12-21' then n * 10 + case when n = 4 then 20 else 0 end
           else n * 4 + case when n = 4 then 8 else 0 end end), 0),
    'claimed', (select coalesce(sum(points), 0) from public.game_claims where user_id = auth.uid())
  ) from per_day;
$$;
revoke execute on function public.game_base_points() from public, anon;
grant execute on function public.game_base_points() to authenticated;

create or replace function public.season_progress(p_key text) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); y int; q int; d0 date; d1 date; v_act int; v_full int; v_chest int;
begin
  if p_key !~ '^\d{4}-Q[1-4]$' then raise exception 'Musim tidak valid.'; end if;
  y := left(p_key, 4)::int; q := right(p_key, 1)::int;
  d0 := make_date(y, (q - 1) * 3 + 1, 1); d1 := (d0 + interval '3 months' - interval '1 day')::date;
  with d as (
    select r.day, r.kind as t from public.daily_reports(array[v_uid], d0, d1) r
    union select f.day, 'camilan' from public.tumbu_feeds f where f.user_id = v_uid and f.day between d0 and d1
  ), per as (select day, count(*) filter (where t <> 'camilan') n from d group by day)
  select count(*), count(*) filter (where n = 4) into v_act, v_full from per;
  select count(*) into v_chest from public.game_claims where user_id = v_uid and kind = 'peti' and day between d0 and d1;
  return json_build_object('active', v_act, 'full', v_full, 'chests', v_chest,
    'free', exists (select 1 from public.point_moves where user_id = v_uid and reason = 'musim_' || p_key),
    'gold', exists (select 1 from public.point_moves where user_id = v_uid and reason = 'musim_emas_' || p_key));
end $$;
revoke execute on function public.season_progress(text) from public, anon;
grant execute on function public.season_progress(text) to authenticated;

-- Papan Juara: sumber dan tarif poin sama dengan game_base_points (dulu masih memakai tarif sebelum 21 Des 2026).
create or replace function public.leaderboard_week()
returns table (rank int, name text, avatar jsonb, points int, me boolean)
language sql stable security definer set search_path = public as $$
  with u as (
    select id, full_name, avatar from public.profiles where leaderboard
  ), lo as (
    select ((now() at time zone 'Asia/Jakarta')::date - 6) as d0, (now() at time zone 'Asia/Jakarta')::date as d1
  ), per_day as (
    select r.user_id, r.day, count(*) as n
    from lo, public.daily_reports(array(select id from u), lo.d0, lo.d1) r group by 1, 2
  ), pts as (
    select u.id,
      coalesce((select sum(case when p.day < date '2026-12-21' then n * 10 + case when n = 4 then 20 else 0 end
                                else n * 4 + case when n = 4 then 8 else 0 end end) from per_day p where p.user_id = u.id), 0)
      + coalesce((select sum(gc.points) from public.game_claims gc, lo where gc.user_id = u.id and gc.day between lo.d0 and lo.d1), 0) as points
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

update public.plan_features set description = 'Belajar, langkah mimpi, dan cerita memberi camilan untuk Teman Tumbuh di semua paket. Yang dibatasi hanya poinnya: Gratis ambil poin 1 camilan per hari, Plus & Pro AI semua camilan.'
  where key = 'tumbu_camilan';

notify pgrst, 'reload schema';

select 'SQL 166 selesai: ' || count(*) || ' Tumbu dihitung ulang, ' || count(*) filter (where base < old_base) || ' mengecil. Mulai sekarang Tumbu tumbuh setelah disuapi.' as hasil from public.tumbu_growth;
