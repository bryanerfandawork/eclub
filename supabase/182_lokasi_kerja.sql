-- 182: Lokasi kerja, opsional (Ridha, 1 Jan 2027).
-- Aman dijalankan berulang. Butuh 076 (timer kerja), 135 (shift tim), dan 137 (jam kerja per Aktivitas) sudah dijalankan.
--
-- Pemilik Aktivitas atau bisnis boleh menentukan titik lokasi dan jaraknya. Selama menyala, anggota tim
-- hanya bisa mulai kerja (Mulai kerjakan, Lanjut, centang poin pertama, Mulai shift) di sekitar titik itu.
--   * Bawaannya mati. Pemilik sendiri dan orang yang dikecualikan tidak pernah dicek.
--   * Dicek hanya saat menekan mulai. Koordinat anggota TIDAK disimpan, hanya nama tempat dan jaraknya.
--   * Penjaganya trigger di tabel, jadi berlaku untuk semua tombol mulai, sekarang maupun nanti.
--   * Aktivitas dengan jam kerja "shift" mengikuti lokasi shift bisnisnya; "tanpa jam kerja" tidak dicek.

do $$ begin
  if to_regclass('public.ws_time_logs') is null then raise exception 'Jalankan SQL 076 dulu, lalu jalankan file ini lagi.'; end if;
  if to_regclass('public.shop_shifts') is null then raise exception 'Jalankan SQL 135 dulu, lalu jalankan file ini lagi.'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'workspaces' and column_name = 'work_mode') then raise exception 'Jalankan SQL 137 dulu, lalu jalankan file ini lagi.'; end if;
end $$;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('work_geo', 'Lokasi kerja tim',
  'Tentukan titik lokasi dan jaraknya, lalu tim hanya bisa mulai kerja di sekitar situ. Untuk Aktivitas dan shift bisnis, bisa dinyalakan atau dimatikan kapan saja. Dihitung dari paket pemilik; anggota tim boleh akun gratis.',
  0, null, null, null, true, 44)
on conflict (key) do nothing;

-- Satu baris = aturan lokasi milik satu Aktivitas ATAU satu bisnis.
create table if not exists public.work_geo (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid unique references public.workspaces (id) on delete cascade,
  shop_id uuid unique references public.shops (id) on delete cascade,
  active boolean not null default false,
  radius int not null default 100 check (radius between 30 and 5000),
  places jsonb not null default '[]'::jsonb, -- [{name, lat, lng}], maksimal 10
  free_users uuid[] not null default '{}'::uuid[], -- boleh mulai dari mana saja
  updated_at timestamptz not null default now(),
  check (num_nonnulls(workspace_id, shop_id) = 1)
);

-- Hasil cek terakhir per orang per aturan. Berlaku 3 menit. Koordinatnya sengaja tidak disimpan.
create table if not exists public.work_geo_pass (
  user_id uuid not null references auth.users (id) on delete cascade,
  geo_id uuid not null references public.work_geo (id) on delete cascade,
  place text not null,
  dist int not null,
  at timestamptz not null default now(),
  primary key (user_id, geo_id)
);

alter table public.ws_time_logs add column if not exists place text;
alter table public.shop_shifts add column if not exists place text;

alter table public.work_geo enable row level security;
alter table public.work_geo_pass enable row level security;
revoke all on public.work_geo, public.work_geo_pass from anon, authenticated;
-- Titiknya hanya terlihat oleh pemilik. Menyimpan hanya lewat work_geo_save, hasil cek hanya lewat work_geo_check.
drop policy if exists work_geo_select on public.work_geo;
create policy work_geo_select on public.work_geo for select using (
  exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  or exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid())
);
grant select on public.work_geo to authenticated;
grant all on public.work_geo, public.work_geo_pass to service_role;

-- Apakah paket pemilik mencakup lokasi kerja.
create or replace function public.work_geo_paid(p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select not f.enforced
      or exists (select 1 from public.profiles p where p.id = p_owner and p.role in ('admin', 'super_admin'))
      or coalesce(case public.member_tier(p_owner) when 'pro' then f.pro_limit when 'plus' then f.plus_limit else f.free_limit end, 1) > 0
    from public.plan_features f where f.key = 'work_geo'), false);
$$;

-- Aturan yang berlaku untuk orang ini, atau null bila bebas.
create or replace function public.work_geo_rule(p_ws uuid, p_shop uuid, p_user uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select g.id from public.work_geo g
  left join public.workspaces w on w.id = g.workspace_id
  left join public.shops s on s.id = g.shop_id
  where (g.workspace_id = p_ws or g.shop_id = p_shop)
    and g.active and jsonb_array_length(g.places) > 0
    and p_user is not null and p_user <> coalesce(w.owner_id, s.owner_id) and not (p_user = any (g.free_users))
    and (w.id is null or (w.work_mode = 'task' and not w.solo))
    and public.work_geo_paid(coalesce(w.owner_id, s.owner_id))
  limit 1;
$$;

-- Dipanggil penjaga di bawah. Lolos = keterangan tempat untuk laporan, bebas = null, belum di lokasi = ditolak.
create or replace function public.work_geo_guard(p_ws uuid, p_shop uuid, p_user uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_rule uuid := public.work_geo_rule(p_ws, p_shop, p_user); v_txt text;
begin
  if v_rule is null then return null; end if;
  select p.place || ' · ' || p.dist || ' m' into v_txt from public.work_geo_pass p
    where p.geo_id = v_rule and p.user_id = p_user and p.at > now() - interval '3 minutes';
  if v_txt is null then raise exception 'Mulai kerja hanya bisa di lokasi kerja. Nyalakan lokasi HP, lalu tekan sekali lagi dari tempat kerja.'; end if;
  return v_txt;
end $$;
revoke execute on function public.work_geo_paid(uuid), public.work_geo_rule(uuid, uuid, uuid), public.work_geo_guard(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.work_geo_rule(uuid, uuid, uuid) to service_role;

-- Penjaga 1: timer kerja mulai atau lanjut.
create or replace function public.work_geo_on_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then new.place := public.work_geo_guard(new.workspace_id, null, new.user_id); end if;
  return new;
end $$;
drop trigger if exists work_geo_on_log on public.ws_time_logs;
create trigger work_geo_on_log before insert on public.ws_time_logs for each row execute function public.work_geo_on_log();

-- Penjaga 2: tugas menjadi "sedang dikerjakan" (Mulai kerjakan atau poin checklist pertama).
create or replace function public.work_geo_on_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.started_at is null and new.started_at is not null and auth.uid() is not null then
    perform public.work_geo_guard(new.workspace_id, null, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists work_geo_on_task on public.ws_tasks;
create trigger work_geo_on_task before update of started_at on public.ws_tasks for each row execute function public.work_geo_on_task();

-- Penjaga 3: shift bisnis mulai.
create or replace function public.work_geo_on_shift() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then new.place := public.work_geo_guard(null, new.shop_id, new.user_id); end if;
  return new;
end $$;
drop trigger if exists work_geo_on_shift on public.shop_shifts;
create trigger work_geo_on_shift before insert on public.shop_shifts for each row execute function public.work_geo_on_shift();
revoke execute on function public.work_geo_on_log(), public.work_geo_on_task(), public.work_geo_on_shift() from public, anon, authenticated;

-- Aktivitas dan bisnis mana yang meminta lokasi dari saya. Kosong = tombol mulai bekerja seperti biasa.
create or replace function public.work_geo_mine() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(case when g.workspace_id is not null then 'ws:' || g.workspace_id else 'shop:' || g.shop_id end), '[]'::jsonb)
  from public.work_geo g
  where g.active and public.work_geo_rule(g.workspace_id, g.shop_id, auth.uid()) is not null
    and case when g.workspace_id is not null
      then exists (select 1 from public.workspace_members m where m.workspace_id = g.workspace_id and m.user_id = auth.uid() and m.status = 'active')
      else public.shop_shift_ok(g.shop_id) end;
$$;

-- Cek posisi saya sekarang. Ketelitian GPS ikut dihitung (paling banyak 50 m) supaya sinyal di dalam gedung tidak menyulitkan.
create or replace function public.work_geo_check(p_ws uuid, p_shop uuid, p_lat double precision, p_lng double precision, p_acc double precision) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.work_geo; v_name text; v_dist double precision; v_acc double precision := coalesce(p_acc, 9999);
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 or v_acc < 0 or v_acc = 'NaN' then raise exception 'Lokasi belum terbaca'; end if;
  if p_ws is not null and not exists (select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = auth.uid() and m.status = 'active') then raise exception 'Anda bukan anggota aktivitas ini'; end if;
  if p_shop is not null and not public.shop_shift_ok(p_shop) then raise exception 'Anda belum masuk tim bisnis ini'; end if;
  select * into g from public.work_geo where id = public.work_geo_rule(p_ws, p_shop, auth.uid());
  if g.id is null then return jsonb_build_object('ok', true); end if;
  select x.name, x.d into v_name, v_dist from (
    select e ->> 'name' as name, 2 * 6371000 * asin(least(1, sqrt(
      power(sin(radians((e ->> 'lat')::float8 - p_lat) / 2), 2)
      + cos(radians(p_lat)) * cos(radians((e ->> 'lat')::float8)) * power(sin(radians((e ->> 'lng')::float8 - p_lng) / 2), 2)))) as d
    from jsonb_array_elements(g.places) e) x order by x.d limit 1;
  delete from public.work_geo_pass where user_id = auth.uid() and (geo_id = g.id or at < now() - interval '1 hour');
  if v_acc > greatest(150, g.radius) then return jsonb_build_object('ok', false, 'why', 'weak', 'acc', round(least(v_acc, 99999))); end if;
  if v_dist - least(v_acc, 50) > g.radius then return jsonb_build_object('ok', false, 'why', 'far', 'place', v_name, 'dist', round(v_dist), 'radius', g.radius); end if;
  insert into public.work_geo_pass (user_id, geo_id, place, dist) values (auth.uid(), g.id, v_name, round(v_dist));
  return jsonb_build_object('ok', true, 'place', v_name, 'dist', round(v_dist));
end $$;

-- Pemilik menyimpan aturan. Mematikan selalu boleh, menyalakan butuh paket.
create or replace function public.work_geo_save(p_ws uuid, p_shop uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_on boolean := coalesce((p ->> 'active')::boolean, false); v_places jsonb; v_free uuid[]; v_radius int := coalesce((p ->> 'radius')::int, 100);
begin
  if num_nonnulls(p_ws, p_shop) <> 1 then raise exception 'Data belum lengkap'; end if;
  if not (exists (select 1 from public.workspaces w where w.id = p_ws and w.owner_id = auth.uid() and not w.solo) or exists (select 1 from public.shops s where s.id = p_shop and s.owner_id = auth.uid())) then
    raise exception 'Hanya pemilik yang bisa mengatur lokasi kerja';
  end if;
  if v_radius not between 30 and 5000 then raise exception 'Jarak harus antara 30 dan 5000 meter'; end if;
  if jsonb_typeof(p -> 'places') is distinct from 'array' or jsonb_array_length(p -> 'places') > 10 then raise exception 'Paling banyak 10 lokasi'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', left(coalesce(nullif(btrim(e ->> 'name'), ''), 'Lokasi kerja'), 60), 'lat', round((e ->> 'lat')::numeric, 6), 'lng', round((e ->> 'lng')::numeric, 6))), '[]'::jsonb)
    into v_places from jsonb_array_elements(p -> 'places') e
    where (e ->> 'lat')::float8 between -90 and 90 and (e ->> 'lng')::float8 between -180 and 180;
  if v_on and jsonb_array_length(v_places) = 0 then raise exception 'Isi minimal satu lokasi dulu'; end if;
  if v_on and not public.work_geo_paid(auth.uid()) then raise exception 'Lokasi kerja termasuk paket Plus'; end if;
  select coalesce(array_agg(distinct x::uuid), '{}'::uuid[]) into v_free from (select jsonb_array_elements_text(case when jsonb_typeof(p -> 'free') = 'array' then p -> 'free' else '[]'::jsonb end) as x limit 500) q;
  if p_ws is not null then
    insert into public.work_geo as g (workspace_id, active, radius, places, free_users) values (p_ws, v_on, v_radius, v_places, v_free)
    on conflict (workspace_id) do update set active = excluded.active, radius = excluded.radius, places = excluded.places, free_users = excluded.free_users, updated_at = now();
  else
    insert into public.work_geo as g (shop_id, active, radius, places, free_users) values (p_shop, v_on, v_radius, v_places, v_free)
    on conflict (shop_id) do update set active = excluded.active, radius = excluded.radius, places = excluded.places, free_users = excluded.free_users, updated_at = now();
  end if;
  -- Titik atau jarak berubah: hasil cek lama tidak berlaku lagi.
  delete from public.work_geo_pass x using public.work_geo g where x.geo_id = g.id and (g.workspace_id = p_ws or g.shop_id = p_shop);
end $$;

revoke execute on function public.work_geo_mine(), public.work_geo_check(uuid, uuid, double precision, double precision, double precision), public.work_geo_save(uuid, uuid, jsonb) from public, anon;
grant execute on function public.work_geo_mine(), public.work_geo_check(uuid, uuid, double precision, double precision, double precision), public.work_geo_save(uuid, uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';

select 'SQL 182 selesai: lokasi kerja siap dipakai. Bawaannya mati, pemilik yang menyalakan.' as hasil;
