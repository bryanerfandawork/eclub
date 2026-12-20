-- 101: Poin lebih hemat + Teman Tumbuh tumbuh pelan dari aktivitas nyata (Ridha, 20 Des 2026).
--   1. Poin laporan mulai 21 Des 2026 (WIB): 4 per jenis laporan/hari (dulu 10), +8 hari lengkap (dulu 20).
--      Poin yang sudah terkumpul sebelum tanggal itu TIDAK berkurang (saldo tidak bisa jadi minus).
--      Misi/peti/hadiah pagi/amalan dihitung di aplikasi saat diambil (game_claims), jadi otomatis ikut tarif baru.
--   2. growth_score(): "gizi" Teman Tumbuh = laporan harian SEJAK avatar lahir (bukan riwayat lama),
--      per hari: jumlah jenis laporan (0-4) + 1 bila lengkap + 1 bila main Doa & Afirmasi. Akun yang lama tidak
--      dibuka tidak tiba-tiba membesar.
--   3. profiles.amalan_mode: 'islam' (dzikir, doa, afirmasi) atau 'umum' (afirmasi positif saja). null = belum memilih.
-- Butuh SQL 082, 089, 100. Aman dijalankan ulang.

create or replace function public.game_base_points()
returns json
language sql
stable
security invoker
set search_path = public
as $$
  with d as (
    select action_date as day, 'r' as t from public.daily_actions where user_id = auth.uid() and done
    union
    select log_date, 'k' from public.habit_logs where user_id = auth.uid()
    union
    select entry_date, 's' from public.gratitude_entries where user_id = auth.uid()
    union
    select tx_date, 'u' from public.fin_transactions where user_id = auth.uid()
    union
    select check_date, 'u' from public.fin_checks where user_id = auth.uid()
  ), per_day as (
    select day, count(distinct t) as n from d
    where day <= (now() at time zone 'Asia/Jakarta')::date
    group by day
  )
  select json_build_object(
    'reports', coalesce(sum(n), 0),
    'full_days', coalesce(sum(case when n = 4 then 1 else 0 end), 0),
    -- Poin dasar berbobot: tarif lama sebelum 21 Des 2026, tarif baru sesudahnya.
    'base', coalesce(sum(
      case when day < date '2026-12-21' then n * 10 + case when n = 4 then 20 else 0 end
           else n * 4 + case when n = 4 then 8 else 0 end end), 0),
    'claimed', (select coalesce(sum(points), 0) from public.game_claims where user_id = auth.uid())
  ) from per_day;
$$;
grant execute on function public.game_base_points() to authenticated;

create or replace function public.point_balance() returns bigint
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); b json; v_earned bigint; v_spent bigint; v_moves bigint;
begin
  b := public.game_base_points();
  v_earned := coalesce((b->>'base')::bigint, 0) + coalesce((b->>'claimed')::bigint, 0);
  select coalesce(sum(price), 0) into v_spent from public.avatar_items where user_id = v_uid;
  select coalesce(sum(delta), 0) into v_moves from public.point_moves where user_id = v_uid;
  return v_earned - v_spent + v_moves;
end $$;
revoke execute on function public.point_balance() from public, anon;
grant execute on function public.point_balance() to authenticated;

-- Gizi Teman Tumbuh sejak tanggal lahir avatar (p_since). Hanya data milik pemanggil.
create or replace function public.growth_score(p_since date)
returns int
language sql
stable
security invoker
set search_path = public
as $$
  with d as (
    select action_date as day, 'r' as t from public.daily_actions where user_id = auth.uid() and done and action_date >= p_since
    union
    select log_date, 'k' from public.habit_logs where user_id = auth.uid() and log_date >= p_since
    union
    select entry_date, 's' from public.gratitude_entries where user_id = auth.uid() and entry_date >= p_since
    union
    select tx_date, 'u' from public.fin_transactions where user_id = auth.uid() and tx_date >= p_since
    union
    select check_date, 'u' from public.fin_checks where user_id = auth.uid() and check_date >= p_since
  ), per_day as (
    select day, count(distinct t) as n from d
    where day <= (now() at time zone 'Asia/Jakarta')::date
    group by day
  ), am as (
    select distinct day from public.amalan_logs where user_id = auth.uid() and day >= p_since
  ), days as (
    select day from per_day union select day from am
  )
  select coalesce(sum(
    coalesce(p.n, 0) + case when p.n = 4 then 1 else 0 end + case when a.day is not null then 1 else 0 end
  ), 0)::int
  from days x
  left join per_day p on p.day = x.day
  left join am a on a.day = x.day;
$$;
revoke execute on function public.growth_score(date) from public, anon;
grant execute on function public.growth_score(date) to authenticated;

alter table public.profiles add column if not exists amalan_mode text;
do $$ begin
  alter table public.profiles add constraint profiles_amalan_mode_chk check (amalan_mode is null or amalan_mode in ('islam', 'umum'));
exception when duplicate_object then null; end $$;
grant update (amalan_mode) on public.profiles to authenticated;

-- Deskripsi paket ikut aturan baru (Gratis hanya melihat).
update public.plan_features set description = 'Ucapkan dzikir, doa, atau afirmasi, avatar ikut bermain (lompat, potong buah, panah balon). Ada mode afirmasi positif saja untuk semua keyakinan. Gratis: bisa melihat semua pilihan, main khusus Plus ke atas. Plus: semua bacaan, permainan & level, plus Laporan Amalan. Pro AI: afirmasi pribadi dari mimpi & tugas Anda.'
  where key = 'amalan_game';

notify pgrst, 'reload schema';
