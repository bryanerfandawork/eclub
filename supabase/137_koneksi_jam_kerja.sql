-- 137: Koneksi bisnis satu tempat + jam kerja per Aktivitas (Ridha, 25 Des 2026).
--   A. Satu Aktivitas boleh punya BEBERAPA peran di satu bisnis (mis. Marketing + Operasional + Gudang),
--      termasuk beberapa peran yang diketik sendiri. Data lama tetap (1 baris = 1 peran).
--   B. Jam kerja per Aktivitas (workspaces.work_mode):
--      task  = seperti sekarang: Mulai kerjakan per tugas, timer per tugas (bawaan).
--      shift = jam kerja dari Mulai/Selesai shift (Bisnisku > Shift); tugas tinggal diselesaikan, tanpa timer.
--      none  = tanpa jam kerja; tugas langsung bisa diselesaikan.
--      Di mode shift/none tidak ada timer tugas yang tercatat, jadi jam kerja tidak terhitung dobel.
-- Butuh SQL 076 + 107. Aman dijalankan ulang.

-- =====================================================================
-- A. Banyak peran per Aktivitas
-- =====================================================================
alter table public.shop_links drop constraint if exists shop_links_pkey;
create unique index if not exists shop_links_uniq on public.shop_links (shop_id, kind, ref_id, role, coalesce(label, ''));
create index if not exists shop_links_shop_idx on public.shop_links (shop_id, kind);

-- =====================================================================
-- B. Jam kerja per Aktivitas
-- =====================================================================
alter table public.workspaces add column if not exists work_mode text not null default 'task';
alter table public.workspaces drop constraint if exists workspaces_work_mode_chk;
alter table public.workspaces add constraint workspaces_work_mode_chk check (work_mode in ('task', 'shift', 'none'));

-- Mulai / lanjut timer saya di tugas ini (SQL 076), sekarang mengikuti jam kerja aktivitas:
-- mode shift/none hanya menandai tugas "dikerjakan", tanpa timer.
create or replace function public.ws_time_start(p_task uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  t record;
  v_at timestamptz;
  v_mode text;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu'; end if;
  select * into t from public.ws_tasks where id = p_task;
  if t.id is null then raise exception 'Tugas tidak ditemukan'; end if;
  if t.status <> 'open' then raise exception 'Tugas ini tidak sedang berjalan'; end if;
  if not exists (select 1 from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = v_uid and m.status = 'active') then
    raise exception 'Anda bukan anggota aktivitas ini';
  end if;
  if not (t.assignee_id is null or t.assignee_id = v_uid or v_uid = any (coalesce(t.helpers, '{}'::uuid[]))) then
    raise exception 'Timer hanya untuk yang mengerjakan tugas ini';
  end if;
  select coalesce(work_mode, 'task') into v_mode from public.workspaces where id = t.workspace_id;
  if v_mode <> 'task' then
    v_at := coalesce(t.started_at, now());
    if t.started_at is null then
      perform set_config('eclub.ws_bypass', '1', true);
      update public.ws_tasks set started_at = v_at, started_by = coalesce(started_by, v_uid) where id = p_task and started_at is null;
      perform set_config('eclub.ws_bypass', '', true);
    end if;
    return v_at;
  end if;
  select started_at into v_at from public.ws_time_logs where user_id = v_uid and task_id = p_task and ended_at is null;
  if v_at is not null then return v_at; end if;
  update public.ws_time_logs set ended_at = now(), end_reason = 'switch' where user_id = v_uid and ended_at is null;
  insert into public.ws_time_logs (task_id, workspace_id, user_id) values (p_task, t.workspace_id, v_uid) returning started_at into v_at;
  if t.started_at is null then
    perform set_config('eclub.ws_bypass', '1', true);
    update public.ws_tasks set started_at = v_at, started_by = coalesce(started_by, v_uid) where id = p_task and started_at is null;
    perform set_config('eclub.ws_bypass', '', true);
  end if;
  return v_at;
end $$;
revoke execute on function public.ws_time_start(uuid) from public, anon;
grant execute on function public.ws_time_start(uuid) to authenticated;

-- Pindah ke mode shift/none: timer tugas yang masih berjalan di aktivitas itu dihentikan.
create or replace function public.ws_work_mode_stop() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.work_mode <> 'task' and old.work_mode is distinct from new.work_mode then
    update public.ws_time_logs set ended_at = now(), end_reason = 'stop' where workspace_id = new.id and ended_at is null;
  end if;
  return new;
end $$;
drop trigger if exists ws_work_mode_stop on public.workspaces;
create trigger ws_work_mode_stop after update of work_mode on public.workspaces for each row execute function public.ws_work_mode_stop();
