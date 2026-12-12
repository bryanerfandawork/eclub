-- EClub tahap 76: ARSIP OTOMATIS + URUTAN AREA KERJA + TIMER KERJA (jam kerja / presensi).
--   1. Tugas yang sudah selesai (dan sudah di-ACC bila perlu ACC) atau dibatalkan/terlewat pindah sendiri ke tab Arsip.
--      Pilihan per aktivitas (Pengaturan): 'next' = besoknya (bawaan), 'now' = langsung, 'off' = manual.
--      "Kembalikan" dari arsip → tugas tetap di daftar aktif (archive_hold) sampai statusnya berubah lagi.
--   2. Timer kerja: "Mulai kerjakan" menyalakan timer per orang, bisa Jeda / Lanjut. Saat tugas selesai,
--      dikirim ke ACC, atau dibatalkan, semua timer tugas itu berhenti sendiri. Satu orang hanya punya
--      satu timer berjalan: memulai tugas lain otomatis menjeda tugas sebelumnya.
--      Timer yang lupa dihentikan dihitung maksimal 12 jam.
--   3. ws_tasks.work_seconds = total waktu pengerjaan (semua orang), dipakai di daftar & laporan.
-- Urutan area kerja memakai kolom ws_sections.sort yang sudah ada (tidak perlu SQL).
-- Butuh SQL 024-028, 054, 066. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

alter table public.workspaces add column if not exists auto_archive text not null default 'next';
alter table public.workspaces drop constraint if exists workspaces_auto_archive_check;
alter table public.workspaces add constraint workspaces_auto_archive_check check (auto_archive in ('next', 'now', 'off'));

alter table public.ws_tasks add column if not exists archive_hold boolean not null default false;
alter table public.ws_tasks add column if not exists archived_at timestamptz;
alter table public.ws_tasks add column if not exists work_seconds int not null default 0;
create index if not exists ws_tasks_ws_archived_idx on public.ws_tasks (workspace_id, archived);

-- 1. Aturan arsip saat status berubah. Nama diawali zz supaya berjalan SETELAH trigger ACC (done → review).
create or replace function public.ws_tasks_archive_rules() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    new.archive_hold := false;
    if new.status in ('open', 'review') then
      new.archived := false;
    elsif not new.archived and exists (select 1 from public.workspaces w where w.id = new.workspace_id and w.auto_archive = 'now') then
      new.archived := true;
    end if;
  elsif old.archived and not new.archived then
    -- Dikembalikan dari arsip secara manual: jangan diarsip otomatis lagi.
    new.archive_hold := new.status in ('done', 'closed');
  end if;
  if new.archived and not old.archived then new.archived_at := now(); end if;
  if not new.archived then new.archived_at := null; end if;
  return new;
end $$;
drop trigger if exists zz_ws_tasks_archive_trg on public.ws_tasks;
create trigger zz_ws_tasks_archive_trg before update on public.ws_tasks for each row execute function public.ws_tasks_archive_rules();

-- 2. Catatan waktu kerja per orang per tugas.
create table if not exists public.ws_time_logs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.ws_tasks (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  -- pause = dijeda, switch = pindah ke tugas lain, done = tugas selesai/ACC, cancel = dibatalkan/terlewat, auto = lupa dihentikan
  end_reason text check (end_reason in ('pause', 'switch', 'done', 'cancel', 'auto')),
  created_at timestamptz not null default now()
);
create unique index if not exists ws_time_one_running on public.ws_time_logs (user_id) where ended_at is null;
create index if not exists ws_time_ws_idx on public.ws_time_logs (workspace_id, started_at);
create index if not exists ws_time_task_idx on public.ws_time_logs (task_id);

alter table public.ws_time_logs enable row level security;
drop policy if exists wstime_select on public.ws_time_logs;
create policy wstime_select on public.ws_time_logs for select using (
  user_id = auth.uid()
  or public.ws_is_manager(workspace_id)
  or exists (select 1 from public.ws_tasks t where t.id = task_id
             and (t.assignee_id = auth.uid() or auth.uid() = any (coalesce(t.helpers, '{}'::uuid[]))))
);
-- Tulis hanya lewat fungsi di bawah (tidak bisa mengubah jam sendiri).
revoke insert, update, delete on public.ws_time_logs from authenticated;
grant select on public.ws_time_logs to authenticated;
grant all on public.ws_time_logs to service_role;

-- Total detik per tugas (cache di ws_tasks.work_seconds).
create or replace function public.ws_time_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_task uuid := coalesce(new.task_id, old.task_id);
  v_prev text := coalesce(current_setting('eclub.ws_bypass', true), '');
begin
  perform set_config('eclub.ws_bypass', '1', true);
  update public.ws_tasks set work_seconds = coalesce((
    select sum(greatest(0, extract(epoch from (l.ended_at - l.started_at))))::int
    from public.ws_time_logs l where l.task_id = v_task and l.ended_at is not null), 0)
  where id = v_task;
  perform set_config('eclub.ws_bypass', v_prev, true);
  return null;
end $$;
drop trigger if exists ws_time_sync_trg on public.ws_time_logs;
create trigger ws_time_sync_trg after insert or update of ended_at or delete on public.ws_time_logs
  for each row execute function public.ws_time_sync();

-- Mulai / lanjut timer saya di tugas ini. Timer saya di tugas lain otomatis dijeda.
create or replace function public.ws_time_start(p_task uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  t record;
  v_at timestamptz;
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

-- Jeda timer saya di tugas ini.
create or replace function public.ws_time_pause(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.ws_time_logs set ended_at = now(), end_reason = 'pause'
    where user_id = auth.uid() and task_id = p_task and ended_at is null;
end $$;
revoke execute on function public.ws_time_pause(uuid) from public, anon;
grant execute on function public.ws_time_pause(uuid) to authenticated;

-- Tugas selesai / dikirim ACC / dibatalkan → semua timer tugas itu berhenti.
create or replace function public.ws_tasks_time_stop() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'open' and new.status <> 'open' then
    update public.ws_time_logs
      set ended_at = least(now(), started_at + interval '12 hours'),
          end_reason = case when new.status = 'closed' then 'cancel' else 'done' end
      where task_id = new.id and ended_at is null;
  end if;
  return null;
end $$;
drop trigger if exists ws_tasks_time_stop_trg on public.ws_tasks;
create trigger ws_tasks_time_stop_trg after update of status on public.ws_tasks for each row execute function public.ws_tasks_time_stop();

-- 3. Rapikan: arsip otomatis + hentikan timer yang lupa dimatikan (maks 12 jam).
-- p_ws null + dipanggil pengguna = semua aktivitas yang ia ikuti; dari jadwal otomatis (tanpa login) = semua.
create or replace function public.ws_tidy(p_ws uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_uid uuid := auth.uid();
  v_n int;
begin
  update public.ws_time_logs l set ended_at = l.started_at + interval '12 hours', end_reason = 'auto'
    where l.ended_at is null and l.started_at < now() - interval '12 hours'
      and (p_ws is null or l.workspace_id = p_ws)
      and (v_uid is null or l.user_id = v_uid or public.ws_is_member(l.workspace_id));
  perform set_config('eclub.ws_bypass', '1', true);
  update public.ws_tasks t set archived = true
    from public.workspaces w
    where w.id = t.workspace_id and w.auto_archive <> 'off'
      and not t.archived and not t.archive_hold and t.status in ('done', 'closed')
      and (w.auto_archive = 'now' or (coalesce(t.done_at, t.updated_at) at time zone 'Asia/Jakarta')::date < v_today)
      and (p_ws is null or t.workspace_id = p_ws)
      and (v_uid is null or exists (select 1 from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = v_uid and m.status = 'active'));
  get diagnostics v_n = row_count;
  perform set_config('eclub.ws_bypass', '', true);
  return v_n;
end $$;
revoke execute on function public.ws_tidy(uuid) from public, anon;
grant execute on function public.ws_tidy(uuid) to authenticated, service_role;

-- Jadwal otomatis tiap hari 00.03 WIB (17.03 UTC), setelah tugas rutin dibuat.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'eclub-rapikan-tugas';
  perform cron.schedule('eclub-rapikan-tugas', '3 17 * * *', 'select public.ws_tidy(null)');
exception when others then
  raise notice 'Jadwal otomatis belum aktif (%). Tidak apa-apa: arsip tetap dirapikan saat aplikasi dibuka.', sqlerrm;
end $$;

-- Rapikan sekali sekarang (tugas lama yang sudah selesai langsung masuk Arsip).
select public.ws_tidy(null);

notify pgrst, 'reload schema';
