-- 052: Pengelola Aktivitas (dulu "Editor").
--   1. Pemilik yang Plus boleh mengangkat SIAPA SAJA (termasuk akun gratis, misal asisten) menjadi Pengelola.
--      Pengelola boleh menambah & mengubah tugas, tahapan, target, dan mengundang.
--      Hak ini ikut Plus pemilik ATAU Plus si Pengelola sendiri.
--   2. Menghapus tugas: hanya pemilik. Pengelola mengajukan "minta hapus", pemilik menyetujui / menolak.
-- Nilai di database tetap 'admin'. Butuh SQL 024-028. Aman dijalankan ulang.

-- 1. Pengelola aktif = Plus sendiri, atau pemilik aktivitasnya Plus.
create or replace function public.ws_admin_ok(p_ws uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_user_plus(p_user)
      or exists (select 1 from public.workspaces w where w.id = p_ws and public.ws_user_plus(w.owner_id));
$$;
revoke execute on function public.ws_admin_ok from public, anon;
grant execute on function public.ws_admin_ok to authenticated;

create or replace function public.ws_is_manager(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = p_ws and user_id = auth.uid() and status = 'active'
      and (role = 'owner' or (role = 'admin' and public.ws_admin_ok(p_ws, auth.uid())))
  );
$$;

create or replace function public.ws_set_role(p_ws uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.ws_role(p_ws) is distinct from 'owner' then raise exception 'Hanya pemilik yang bisa mengubah peran'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Peran tidak valid'; end if;
  if p_role = 'admin' then
    if not exists (select 1 from public.workspace_members where workspace_id = p_ws and user_id = p_user and status = 'active') then
      raise exception 'Orang ini belum menerima undangan';
    end if;
    if not public.ws_admin_ok(p_ws, p_user) then raise exception 'Menjadikan Pengelola butuh EClub Plus (pemilik atau orangnya)'; end if;
  end if;
  update public.workspace_members set role = p_role where workspace_id = p_ws and user_id = p_user and role <> 'owner';
end $$;

-- Kolom "plus" di daftar orang sekarang berarti: bisa menjadi Pengelola di aktivitas ini.
create or replace function public.ws_people(p_ws uuid)
returns table (user_id uuid, full_name text, username text, role text, status text, joined_at timestamptz, plus boolean)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.full_name, p.username, m.role, m.status, m.joined_at, public.ws_admin_ok(p_ws, m.user_id)
  from public.workspace_members m join public.profiles p on p.id = m.user_id
  where m.workspace_id = p_ws and public.ws_is_member(p_ws)
  order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end, m.status, p.full_name;
$$;

-- 2. Minta hapus tugas.
alter table public.ws_tasks add column if not exists delete_requested_by uuid references auth.users (id) on delete set null;
alter table public.ws_tasks add column if not exists delete_requested_at timestamptz;

create or replace function public.ws_task_owner_only(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspaces w where w.id = p_ws and w.owner_id = auth.uid());
$$;
revoke execute on function public.ws_task_owner_only from public, anon;
grant execute on function public.ws_task_owner_only to authenticated;

drop policy if exists wst_delete on public.ws_tasks;
create policy wst_delete on public.ws_tasks for delete using (public.ws_task_owner_only(workspace_id));

grant select, insert, update, delete on public.ws_tasks to authenticated;

notify pgrst, 'reload schema';
