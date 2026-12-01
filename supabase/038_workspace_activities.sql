-- 038 · Aktivitas: selain Perusahaan & Project, ruang kerja bisa berupa aktivitas lain
-- (kuliah, komunitas, pengajian, organisasi, keluarga, atau buatan sendiri) dengan ikon sendiri.
-- Aman dijalankan ulang.

alter table public.workspaces drop constraint if exists workspaces_kind_check;
alter table public.workspaces add constraint workspaces_kind_check check (kind in ('company', 'project', 'activity'));

alter table public.workspaces add column if not exists icon text check (icon is null or char_length(icon) between 1 and 16);
alter table public.workspaces add column if not exists act_type text check (act_type is null or act_type ~ '^[a-z]{2,20}$');
alter table public.workspaces add column if not exists kind_label text check (kind_label is null or char_length(kind_label) between 1 and 30);
alter table public.workspaces add column if not exists level_label text check (level_label is null or char_length(level_label) between 1 and 30);

-- Fungsi lama (5 parameter) diganti versi baru agar tidak ada dua versi yang bentrok.
drop function if exists public.ws_create(text, text, date, text, uuid);
create or replace function public.ws_create(
  p_name text, p_kind text, p_end date default null, p_desc text default null, p_dream uuid default null,
  p_icon text default null, p_act_type text default null, p_kind_label text default null, p_level_label text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid(); v_kind text;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Membuat aktivitas khusus member Plus'; end if;
  if (select count(*) from public.workspaces where owner_id = v_uid and not archived) >= 20 then
    raise exception 'Maksimal 20 aktivitas berjalan. Arsipkan yang sudah selesai.';
  end if;
  v_kind := case when p_kind in ('project', 'activity') then p_kind else 'company' end;
  if p_dream is not null and not exists (select 1 from public.dreams where id = p_dream and user_id = v_uid) then p_dream := null; end if;
  insert into public.workspaces (owner_id, name, kind, end_date, description, dream_id, icon, act_type, kind_label, level_label)
    values (v_uid, left(trim(p_name), 60), v_kind,
            case when v_kind in ('project', 'activity') then p_end else null end,
            nullif(left(trim(coalesce(p_desc, '')), 300), ''), p_dream,
            nullif(left(trim(coalesce(p_icon, '')), 16), ''),
            case when v_kind = 'activity' and p_act_type ~ '^[a-z]{2,20}$' then p_act_type else null end,
            case when v_kind = 'activity' then nullif(left(trim(coalesce(p_kind_label, '')), 30), '') else null end,
            case when v_kind = 'activity' then nullif(left(trim(coalesce(p_level_label, '')), 30), '') else null end)
    returning id into v_id;
  insert into public.workspace_members (workspace_id, user_id, role, status, joined_at) values (v_id, v_uid, 'owner', 'active', now());
  return v_id;
end $$;
grant execute on function public.ws_create(text, text, date, text, uuid, text, text, text, text) to authenticated;

-- Info undangan & daftar undangan ikut membawa ikon dan nama jenis aktivitas.
drop function if exists public.ws_invite_info(text);
create function public.ws_invite_info(p_code text)
returns table (id uuid, name text, kind text, owner_name text, members bigint, icon text, kind_label text)
language sql stable security definer set search_path = '' as $$
  select w.id, w.name, w.kind, p.full_name, (select count(*) from public.workspace_members m where m.workspace_id = w.id and m.status = 'active'), w.icon, w.kind_label
  from public.workspaces w join public.profiles p on p.id = w.owner_id
  where w.invite_code = p_code and not w.archived;
$$;
grant execute on function public.ws_invite_info(text) to anon, authenticated;

drop function if exists public.my_ws_invites();
create function public.my_ws_invites()
returns table (workspace_id uuid, name text, kind text, inviter text, created_at timestamptz, icon text, kind_label text)
language sql stable security definer set search_path = '' as $$
  select w.id, w.name, w.kind, coalesce(p.full_name, 'Pemilik'), m.created_at, w.icon, w.kind_label
  from public.workspace_members m join public.workspaces w on w.id = m.workspace_id
  left join public.profiles p on p.id = m.invited_by
  where m.user_id = auth.uid() and m.status = 'invited' and not w.archived
  order by m.created_at desc;
$$;
grant execute on function public.my_ws_invites() to authenticated;

notify pgrst, 'reload schema';
