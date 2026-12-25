-- 134: Tim bisnis dari Aktivitas yang terhubung (Ridha, 25 Des 2026).
--   - Semua anggota Aktivitas yang terhubung ke bisnis tampil di Bisnisku > Tim, bisa diklik dan diberi tugas.
--   - Akun gratis yang ikut bekerja di bisnis (operator atau diberi tugas dari halaman bisnis) dibatasi per bisnis:
--     fitur shop_crew_free di Admin > Paket (bawaan: pemilik Plus 2, Pro AI 5). Akun Plus/Pro AI tidak dihitung.
--     Yang sudah ada tidak dikeluarkan; batas hanya dicek saat menambah orang baru.
-- Butuh SQL 098 + 107. Aman dijalankan ulang.

-- =====================================================================
-- 1. Batas akun gratis per bisnis (Admin > Paket)
-- =====================================================================
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('shop_crew_free', 'Akun gratis di tim bisnis',
  'Anggota Aktivitas yang terhubung ke bisnis tampil di Tim bisnis dan bisa diberi tugas atau peran (kasir, stok, laporan, gaji). Akun gratis boleh ikut bekerja, dibatasi per bisnis. Anggota Plus & Pro AI tidak dihitung.',
  0, 2, 5, 'akun gratis', true, 43)
on conflict (key) do nothing;

-- =====================================================================
-- 2. Anggota tim yang diberi tugas dari halaman bisnis (tanpa akses kasir/stok)
-- =====================================================================
create table if not exists public.shop_crew (
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);
create index if not exists shop_crew_user_idx on public.shop_crew (user_id);
alter table public.shop_crew enable row level security;
drop policy if exists shop_crew_select on public.shop_crew;
create policy shop_crew_select on public.shop_crew for select using (owner_id = auth.uid() or user_id = auth.uid());
drop policy if exists shop_crew_delete on public.shop_crew;
create policy shop_crew_delete on public.shop_crew for delete using (owner_id = auth.uid());
grant select, delete on public.shop_crew to authenticated;
grant all on public.shop_crew to service_role;

-- Batas akun gratis untuk bisnis ini (null = tanpa batas).
create or replace function public.shop_crew_limit(p_shop uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when not coalesce(f.enforced, false) then null
    else case public.member_tier(s.owner_id) when 'pro' then f.pro_limit when 'plus' then f.plus_limit else f.free_limit end end
  from public.shops s left join public.plan_features f on f.key = 'shop_crew_free'
  where s.id = p_shop;
$$;

-- Akun gratis yang sudah ikut bekerja di bisnis ini (operator + diberi tugas), tanpa dobel.
create or replace function public.shop_crew_free_count(p_shop uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from (
    select user_id from public.shop_operators where shop_id = p_shop
    union
    select user_id from public.shop_crew where shop_id = p_shop
  ) u where public.member_tier(u.user_id) = 'free';
$$;
revoke execute on function public.shop_crew_limit(uuid), public.shop_crew_free_count(uuid) from public, anon;
grant execute on function public.shop_crew_limit(uuid), public.shop_crew_free_count(uuid) to authenticated, service_role;

-- Penjaga: orang BARU berakun gratis hanya boleh masuk bila kuota bisnis masih ada.
create or replace function public.shop_crew_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_lim int; v_owner uuid;
begin
  select owner_id into v_owner from public.shops where id = new.shop_id;
  if public.member_tier(new.user_id) <> 'free' then return new; end if;
  if exists (select 1 from public.profiles where id = v_owner and role in ('admin', 'super_admin')) then return new; end if;
  -- Sudah terhitung (operator ↔ tugas): tidak menambah kuota.
  if exists (select 1 from public.shop_operators where shop_id = new.shop_id and user_id = new.user_id)
     or exists (select 1 from public.shop_crew where shop_id = new.shop_id and user_id = new.user_id) then return new; end if;
  v_lim := public.shop_crew_limit(new.shop_id);
  if v_lim is not null and public.shop_crew_free_count(new.shop_id) >= v_lim then
    raise exception 'Kuota akun gratis di tim bisnis ini sudah penuh (% akun). Ajak dia upgrade ke Plus, atau lepas anggota gratis lain dulu.', v_lim;
  end if;
  return new;
end $$;
drop trigger if exists shop_crew_guard on public.shop_crew;
create trigger shop_crew_guard before insert on public.shop_crew for each row execute function public.shop_crew_guard();
drop trigger if exists shop_operators_crew_guard on public.shop_operators;
create trigger shop_operators_crew_guard before insert on public.shop_operators for each row execute function public.shop_crew_guard();

-- Pemilik memberi tugas dari halaman bisnis: pastikan orangnya anggota Aktivitas yang terhubung, lalu catat (cek kuota).
create or replace function public.shop_crew_add(p_shop uuid, p_user uuid, p_ws uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.shops;
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid();
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Tim bisnis khusus pemilik Plus'; end if;
  if p_user = s.owner_id then return; end if;
  if not (p_ws = s.workspace_id or exists (select 1 from public.shop_links l where l.shop_id = s.id and l.kind = 'activity' and l.ref_id = p_ws)) then
    raise exception 'Aktivitas ini belum terhubung ke bisnis';
  end if;
  if not exists (select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = p_user and m.status = 'active') then
    raise exception 'Orang ini bukan anggota aktivitas tersebut';
  end if;
  insert into public.shop_crew (shop_id, user_id, owner_id) values (s.id, p_user, s.owner_id) on conflict do nothing;
end $$;
revoke execute on function public.shop_crew_add(uuid, uuid, uuid) from public, anon;
grant execute on function public.shop_crew_add(uuid, uuid, uuid) to authenticated;

-- =====================================================================
-- 3. Semua anggota Aktivitas yang terhubung (untuk Bisnisku > Tim). Hanya pemilik.
-- =====================================================================
drop function if exists public.shop_team_people(uuid);
create or replace function public.shop_team_people(p_shop uuid)
returns table (user_id uuid, full_name text, username text, avatar_url text, tier text, ws_ids uuid[], ws_names text[], roles text[], crew boolean, open_tasks int)
language sql stable security definer set search_path = '' as $$
  with s as (select * from public.shops where id = p_shop and owner_id = auth.uid()),
  ws as (
    select s.workspace_id as id from s where s.workspace_id is not null
    union
    select l.ref_id from public.shop_links l join s on s.id = l.shop_id where l.kind = 'activity'
  ),
  mem as (
    select m.user_id, w.id as ws_id, w.name as ws_name
    from ws join public.workspaces w on w.id = ws.id and not coalesce(w.archived, false)
    join public.workspace_members m on m.workspace_id = w.id and m.status = 'active'
    where m.user_id <> (select owner_id from s)
  ),
  ppl as (select distinct m.user_id from mem m
          union select o.user_id from public.shop_operators o join s on s.id = o.shop_id
          union select c.user_id from public.shop_crew c join s on s.id = c.shop_id)
  select p.id, p.full_name, p.username, p.avatar_url, public.member_tier(p.id),
    coalesce((select array_agg(m.ws_id order by m.ws_name) from mem m where m.user_id = p.id), '{}'),
    coalesce((select array_agg(m.ws_name order by m.ws_name) from mem m where m.user_id = p.id), '{}'),
    coalesce((select o.roles from public.shop_operators o where o.shop_id = p_shop and o.user_id = p.id), '{}'),
    exists (select 1 from public.shop_crew c where c.shop_id = p_shop and c.user_id = p.id),
    (select count(*)::int from public.ws_tasks t
      where t.workspace_id in (select id from ws) and t.status in ('open', 'review') and not coalesce(t.archived, false)
        and (t.assignee_id = p.id))
  from ppl join public.profiles p on p.id = ppl.user_id
  order by p.full_name nulls last;
$$;
revoke execute on function public.shop_team_people(uuid) from public, anon;
grant execute on function public.shop_team_people(uuid) to authenticated;
