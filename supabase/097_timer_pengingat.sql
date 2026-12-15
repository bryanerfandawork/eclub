-- 097: Timer kerja: tombol Stop + pengingat "timer masih berjalan" (Ridha, 15 Des 2026).
-- Aman dijalankan berulang. Butuh 076 (timer kerja) sudah dijalankan.
--
-- 1. Alasan berhenti baru 'stop' = "Stop kerja" (selesai kerja untuk sekarang, beda dengan Jeda istirahat).
-- 2. Pengingat ke HP + lonceng bila satu sesi timer berjalan terus melewati batas jam (bisa diatur
--    pemilik/Pengelola per aktivitas, bawaan 4 jam; 0 = mati). Diulang tiap kelipatan batas
--    sampai timer berhenti sendiri di 12 jam. Fitur ini gratis untuk semua (menjaga data jam kerja benar).

-- 1. Stop kerja
alter table public.ws_time_logs drop constraint if exists ws_time_logs_end_reason_check;
alter table public.ws_time_logs add constraint ws_time_logs_end_reason_check
  check (end_reason in ('pause', 'stop', 'switch', 'done', 'cancel', 'auto'));

create or replace function public.ws_time_stop(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.ws_time_logs set ended_at = now(), end_reason = 'stop'
    where user_id = auth.uid() and task_id = p_task and ended_at is null;
end $$;
revoke execute on function public.ws_time_stop(uuid) from public, anon;
grant execute on function public.ws_time_stop(uuid) to authenticated;

-- 2. Pengingat timer lupa dimatikan
alter table public.workspaces add column if not exists timer_alert_hours int not null default 4;
alter table public.workspaces drop constraint if exists workspaces_timer_alert_hours_check;
alter table public.workspaces add constraint workspaces_timer_alert_hours_check check (timer_alert_hours between 0 and 11);
alter table public.ws_time_logs add column if not exists alerted_at timestamptz;
alter table public.ws_time_logs add column if not exists alert_count int not null default 0;
create index if not exists ws_time_running_idx on public.ws_time_logs (started_at) where ended_at is null;

-- Dipanggil jadwal 5 menit (/api/cron/acara, kunci service). Menandai sesi yang perlu diingatkan
-- dan mengembalikannya, supaya satu sesi tidak diingatkan dua kali untuk jam yang sama.
create or replace function public.ws_time_alert_due() returns table (log_id uuid, user_id uuid, task_id uuid, workspace_id uuid, title text, ws_name text, hours int)
language plpgsql security definer set search_path = '' as $$
begin
  return query
  with due as (
    select l.id, floor(extract(epoch from (now() - l.started_at)) / 3600 / w.timer_alert_hours)::int as n
    from public.ws_time_logs l
    join public.workspaces w on w.id = l.workspace_id
    where l.ended_at is null and w.timer_alert_hours > 0
      and l.started_at < now() - make_interval(hours => w.timer_alert_hours)
      and l.started_at > now() - interval '12 hours'
  ), upd as (
    update public.ws_time_logs l set alerted_at = now(), alert_count = d.n
      from due d where l.id = d.id and d.n > l.alert_count
      returning l.id, l.user_id, l.task_id, l.workspace_id, l.started_at
  )
  select u.id, u.user_id, u.task_id, u.workspace_id, t.title, w.name,
         floor(extract(epoch from (now() - u.started_at)) / 3600)::int
  from upd u
  join public.ws_tasks t on t.id = u.task_id
  join public.workspaces w on w.id = u.workspace_id;
end $$;
revoke execute on function public.ws_time_alert_due() from public, anon, authenticated;
grant execute on function public.ws_time_alert_due() to service_role;

notify pgrst, 'reload schema';
