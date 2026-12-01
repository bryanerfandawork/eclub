-- 040 · Akun gratis boleh membuat 1 Project (jumlahnya diatur di Admin > Paket, fitur "Aktivitas", kolom Gratis).
-- Perusahaan, Kuliah, Komunitas, Pengajian & jenis lain tetap khusus Plus. Bergabung sebagai anggota tetap gratis.
-- Aman dijalankan ulang.

-- Tanda: aktivitas ini dibuat memakai jatah akun gratis.
alter table public.workspaces add column if not exists free_slot boolean not null default false;

update public.plan_features
  set free_limit = 1,
      description = 'Buat aktivitas (perusahaan, project, kuliah, komunitas, pengajian, dll.), undang orang, bagi tugas & diskusi. Akun gratis: project berjalan sebanyak batas Gratis. Anggota yang diundang boleh akun gratis.'
  where key = 'team_workspace' and coalesce(free_limit, 0) = 0;

-- Batas project berjalan untuk akun gratis (dari Admin > Paket).
create or replace function public.ws_free_limit() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select free_limit from public.plan_features where key = 'team_workspace'), 1);
$$;

-- Pemilik "aktif": Plus/staf, ATAU project jatah gratis.
create or replace function public.ws_owner_active(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspaces w join public.profiles p on p.id = w.owner_id
    where w.id = p_ws and not w.archived
      and ((p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now()))
           or p.role in ('admin', 'super_admin')
           or (w.free_slot and w.kind = 'project'))
  );
$$;

-- Batas anggota: project gratis memakai "Maks. anggota · project gratis" (default 1, ubah di Admin > Paket).
create or replace function public.ws_member_cap(p_ws uuid) returns int
language plpgsql stable security definer set search_path = '' as $$
declare p record; v_month int; v_year int; v_free int;
begin
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'team_max_monthly'), 5),
         coalesce((select (value #>> '{}')::int from public.app_settings where key = 'team_max_yearly'), 15),
         coalesce((select (value #>> '{}')::int from public.app_settings where key = 'team_max_free'), 1)
    into v_month, v_year, v_free;
  select pr.role, pr.plan, pr.plan_expires_at, w.free_slot into p
    from public.workspaces w join public.profiles pr on pr.id = w.owner_id where w.id = p_ws;
  if p.role in ('admin', 'super_admin') then return v_year; end if;
  if not (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())) then
    return case when p.free_slot then v_free else v_month end;
  end if;
  if p.plan_expires_at is null or p.plan_expires_at > now() + interval '45 days' then return v_year; end if;
  return v_month;
end $$;

create or replace function public.ws_create(
  p_name text, p_kind text, p_end date default null, p_desc text default null, p_dream uuid default null,
  p_icon text default null, p_act_type text default null, p_kind_label text default null, p_level_label text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid(); v_kind text; v_free boolean := false;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  v_kind := case when p_kind in ('project', 'activity') then p_kind else 'company' end;
  if not (public.has_plus() or public.is_staff()) then
    if v_kind <> 'project' or public.ws_free_limit() <= 0 then
      raise exception 'Akun gratis bisa membuat Project. Perusahaan, Kuliah, Komunitas, Pengajian, dan jenis lain khusus member Plus.';
    end if;
    if (select count(*) from public.workspaces where owner_id = v_uid and not archived) >= public.ws_free_limit() then
      raise exception 'Akun gratis bisa punya % project berjalan. Arsipkan project yang sudah selesai, atau upgrade ke Plus untuk aktivitas tanpa batas.', public.ws_free_limit();
    end if;
    v_free := true;
  end if;
  if (select count(*) from public.workspaces where owner_id = v_uid and not archived) >= 20 then
    raise exception 'Maksimal 20 aktivitas berjalan. Arsipkan yang sudah selesai.';
  end if;
  if p_dream is not null and not exists (select 1 from public.dreams where id = p_dream and user_id = v_uid) then p_dream := null; end if;
  insert into public.workspaces (owner_id, name, kind, end_date, description, dream_id, icon, act_type, kind_label, level_label, free_slot)
    values (v_uid, left(trim(p_name), 60), v_kind,
            case when v_kind in ('project', 'activity') then p_end else null end,
            nullif(left(trim(coalesce(p_desc, '')), 300), ''), p_dream,
            nullif(left(trim(coalesce(p_icon, '')), 16), ''),
            case when v_kind = 'activity' and p_act_type ~ '^[a-z]{2,20}$' then p_act_type else null end,
            case when v_kind = 'activity' then nullif(left(trim(coalesce(p_kind_label, '')), 30), '') else null end,
            case when v_kind = 'activity' then nullif(left(trim(coalesce(p_level_label, '')), 30), '') else null end,
            v_free)
    returning id into v_id;
  insert into public.workspace_members (workspace_id, user_id, role, status, joined_at) values (v_id, v_uid, 'owner', 'active', now());
  return v_id;
end $$;
grant execute on function public.ws_create(text, text, date, text, uuid, text, text, text, text) to authenticated;

-- Jaga jatah gratis: tidak bisa diganti jenisnya, tidak bisa membuka lagi arsip melebihi batas.
create or replace function public.ws_free_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.free_slot is distinct from old.free_slot then new.free_slot := old.free_slot; end if;
  if not old.free_slot or public.has_plus() or public.is_staff() then return new; end if;
  if new.kind <> 'project' then
    raise exception 'Akun gratis hanya untuk Project. Upgrade ke Plus untuk mengubah jenis aktivitas.';
  end if;
  if old.archived and not new.archived
     and (select count(*) from public.workspaces where owner_id = old.owner_id and not archived and id <> old.id) >= public.ws_free_limit() then
    raise exception 'Akun gratis bisa punya % project berjalan. Arsipkan project lain dulu, atau upgrade ke Plus.', public.ws_free_limit();
  end if;
  return new;
end $$;
drop trigger if exists ws_free_guard on public.workspaces;
create trigger ws_free_guard before update on public.workspaces for each row execute function public.ws_free_guard();

grant execute on function public.ws_free_limit() to authenticated;
grant execute on function public.ws_owner_active(uuid), public.ws_member_cap(uuid) to authenticated;

notify pgrst, 'reload schema';
