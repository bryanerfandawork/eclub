-- 082: Poin, level, misi harian & Layar Mulai Hari (game tahap 2). Ridha, 13 Des 2026.
--  * Poin dasar dihitung dari laporan harian yang sudah ada (tidak ada tulisan baru setiap buka halaman):
--      10 poin per jenis laporan per hari (rencana, kebiasaan, syukur, uang) + 20 poin bila keempatnya lengkap.
--  * game_claims: hadiah yang DIAMBIL member dengan menekan tombol (misi harian, peti misi, hadiah Layar Mulai Hari).
--    Hanya untuk hari ini (WIB), sekali per jenis per hari, maksimal 50 poin per baris.
--  * profiles.start_screen: Layar Mulai Hari (Plus) bisa dimatikan di Profil.
--  * Fitur paket 'start_screen': Gratis 0 (khusus Plus).
-- Aman dijalankan ulang.

create table if not exists public.game_claims (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null default (now() at time zone 'Asia/Jakarta')::date,
  kind text not null,
  points int not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day, kind)
);
do $$ begin
  alter table public.game_claims add constraint game_claims_kind_chk check (kind ~ '^[a-z_]{2,24}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.game_claims add constraint game_claims_points_chk check (points between 0 and 50);
exception when duplicate_object then null; end $$;

alter table public.game_claims enable row level security;
drop policy if exists game_claims_select on public.game_claims;
create policy game_claims_select on public.game_claims for select using (auth.uid() = user_id);
drop policy if exists game_claims_insert on public.game_claims;
create policy game_claims_insert on public.game_claims for insert
  with check (auth.uid() = user_id and day = (now() at time zone 'Asia/Jakarta')::date);
grant select, insert on public.game_claims to authenticated;

-- Poin dasar seumur akun dari laporan harian. Membaca data milik pemanggil saja.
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
    'claimed', (select coalesce(sum(points), 0) from public.game_claims where user_id = auth.uid())
  ) from per_day;
$$;
grant execute on function public.game_base_points() to authenticated;

alter table public.profiles add column if not exists start_screen boolean not null default true;
grant update (start_screen) on public.profiles to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('start_screen', 'Layar Mulai Hari', 'Sapaan game setiap pagi saat pertama membuka EClub: misi hari ini, api semangat, dan hadiah kejutan. Bisa dimatikan di Profil.', 0, null, null, null, true, 16)
  on conflict (key) do nothing;
