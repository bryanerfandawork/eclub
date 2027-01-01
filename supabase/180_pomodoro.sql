-- 180: Pomodoro di timer kerja (Ridha, 1 Jan 2027).
-- Aman dijalankan berulang. Butuh 076 (timer kerja) dan 135 (shift tim) sudah dijalankan.
--
-- Satu baris = satu siklus fokus (25/5 atau 50/10) milik satu orang: mengerjakan apa, jam berapa,
-- berapa lama. Siklus yang terjadi saat shift berjalan ikut tercatat di rincian shift.

do $$ begin
  if to_regclass('public.ws_time_logs') is null then raise exception 'Jalankan SQL 076 dulu, lalu jalankan file ini lagi.'; end if;
  if to_regclass('public.shop_shifts') is null then raise exception 'Jalankan SQL 135 dulu, lalu jalankan file ini lagi.'; end if;
end $$;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('pomodoro_plus', 'Pomodoro 50/10 & semua musik fokus',
  'Pomodoro 25/5 dengan suara hujan gratis untuk semua. Paket Plus: irama 50/10, musik lofi, up-beat, ombak, dan suasana hutan. Berlaku juga untuk anggota tim saat shift atau mengerjakan tugas di Aktivitas milik anggota Plus.',
  0, null, null, null, true, 45)
on conflict (key) do nothing;

create table if not exists public.pomodoros (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid references public.ws_tasks (id) on delete set null,
  workspace_id uuid references public.workspaces (id) on delete set null,
  shift_id uuid references public.shop_shifts (id) on delete set null,
  -- Rencana pribadi (termasuk langkah mimpi) yang dikerjakan. Tidak masuk jam kerja Aktivitas.
  plan_id uuid references public.daily_actions (id) on delete set null,
  label text not null check (char_length(label) between 1 and 120),
  preset smallint not null check (preset in (25, 50)),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  seconds int not null check (seconds between 0 and 3000),
  complete boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists pomodoros_user_idx on public.pomodoros (user_id, started_at desc);
create index if not exists pomodoros_shift_idx on public.pomodoros (shift_id) where shift_id is not null;
create index if not exists pomodoros_task_idx on public.pomodoros (task_id) where task_id is not null;
create index if not exists pomodoros_ws_idx on public.pomodoros (workspace_id, started_at) where workspace_id is not null;

-- Pemilik bisnis / peran Laporan boleh melihat siklus di shift timnya. Judul tugas dari Aktivitas
-- yang tidak terhubung ke bisnis itu tidak ikut terlihat (urusan pribadi anggota).
create or replace function public.pomo_shift_boss(p_shift uuid, p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.shop_shifts x
    where x.id = p_shift and (x.owner_id = auth.uid() or public.shop_shift_boss(x.shop_id))
      and (p_ws is null or p_ws in (select public.shop_ws_ids(x.shop_id))));
$$;
revoke execute on function public.pomo_shift_boss(uuid, uuid) from public, anon;
grant execute on function public.pomo_shift_boss(uuid, uuid) to authenticated;

alter table public.pomodoros enable row level security;
drop policy if exists pomodoros_select on public.pomodoros;
create policy pomodoros_select on public.pomodoros for select using (
  user_id = auth.uid()
  or (workspace_id is not null and public.ws_is_manager(workspace_id))
  or (shift_id is not null and public.pomo_shift_boss(shift_id, workspace_id))
);
-- Tulis hanya lewat pomo_save (jam tidak bisa dikarang bebas), kecuali pemulihan backup di bawah.
revoke update, delete on public.pomodoros from authenticated;
grant select on public.pomodoros to authenticated;
grant all on public.pomodoros to service_role;

-- Pemulihan backup (SQL 139) berjalan dengan kunci loker anggota: boleh memasukkan siklus miliknya sendiri
-- hanya saat memulihkan. Tautan ke tugas / shift / rencana yang sudah tidak ada atau bukan miliknya dikosongkan.
create or replace function public.pomo_restore_clean() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('eclub.restoring', true), '') <> '1' then return new; end if;
  if not exists (select 1 from public.ws_tasks t join public.workspace_members m on m.workspace_id = t.workspace_id
                 where t.id = new.task_id and m.user_id = new.user_id and m.status = 'active') then new.task_id := null; end if;
  if not exists (select 1 from public.workspace_members m where m.workspace_id = new.workspace_id and m.user_id = new.user_id and m.status = 'active') then new.workspace_id := null; end if;
  if not exists (select 1 from public.shop_shifts x where x.id = new.shift_id and x.user_id = new.user_id) then new.shift_id := null; end if;
  if not exists (select 1 from public.daily_actions a where a.id = new.plan_id and a.user_id = new.user_id) then new.plan_id := null; end if;
  return new;
end $$;
drop trigger if exists pomo_restore_clean_trg on public.pomodoros;
create trigger pomo_restore_clean_trg before insert on public.pomodoros for each row execute function public.pomo_restore_clean();
drop policy if exists pomodoros_restore on public.pomodoros;
create policy pomodoros_restore on public.pomodoros for insert with check (user_id = auth.uid() and current_setting('eclub.restoring', true) = '1');
grant insert on public.pomodoros to authenticated;

-- Boleh 50/10 dan semua musik? Plus sendiri, admin, sedang shift, atau tugas di Aktivitas tim milik anggota Plus.
create or replace function public.pomo_allow(p_task uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_plus() or public.is_staff()
    or exists (select 1 from public.shop_shifts x where x.user_id = auth.uid() and x.ended_at is null and public.shop_owner_active(x.owner_id))
    or exists (select 1 from public.ws_tasks t
               join public.workspaces w on w.id = t.workspace_id
               join public.workspace_members m on m.workspace_id = w.id and m.user_id = auth.uid() and m.status = 'active'
               where t.id = p_task and not coalesce(w.solo, false) and public.shop_owner_active(w.owner_id));
$$;
revoke execute on function public.pomo_allow(uuid) from public, anon;
grant execute on function public.pomo_allow(uuid) to authenticated;

-- Simpan satu siklus. Akhirnya dipotong bila timer kerja atau shift sudah berhenti lebih dulu.
create or replace function public.pomo_save(p_id uuid, p_task uuid, p_label text, p_preset int, p_started timestamptz, p_ended timestamptz, p_plan uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_shift uuid;
  v_shift_end timestamptz;
  v_stop timestamptz;
  v_end timestamptz;
  v_sec int;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu'; end if;
  if p_preset not in (25, 50) then raise exception 'Irama tidak dikenal'; end if;
  if p_started < now() - interval '13 hours' or p_started > now() + interval '2 minutes' then return; end if;
  v_end := least(p_ended, now(), p_started + make_interval(mins => p_preset));

  if p_task is not null then
    select t.workspace_id into v_ws from public.ws_tasks t
      join public.workspace_members m on m.workspace_id = t.workspace_id and m.user_id = v_uid and m.status = 'active'
      where t.id = p_task;
    if v_ws is null then return; end if;
    if not exists (select 1 from public.ws_time_logs l where l.user_id = v_uid and l.task_id = p_task and l.ended_at is null) then
      select max(l.ended_at) into v_stop from public.ws_time_logs l where l.user_id = v_uid and l.task_id = p_task;
      if v_stop >= p_started then v_end := least(v_end, v_stop); end if;
    end if;
  end if;

  -- Shift yang sedang berjalan saat siklus ini dimulai.
  select x.id, x.ended_at into v_shift, v_shift_end from public.shop_shifts x
    where x.user_id = v_uid and x.started_at <= p_started + interval '1 minute'
      and (x.ended_at is null or x.ended_at > p_started)
    order by x.started_at desc limit 1;
  if v_shift_end is not null then v_end := least(v_end, v_shift_end); end if;

  v_sec := floor(extract(epoch from (v_end - p_started)))::int;
  if v_sec < 60 then return; end if;
  insert into public.pomodoros (id, user_id, task_id, workspace_id, shift_id, plan_id, label, preset, started_at, ended_at, seconds, complete)
  values (p_id, v_uid, p_task, v_ws, v_shift,
    (select a.id from public.daily_actions a where a.id = p_plan and a.user_id = v_uid), left(coalesce(nullif(btrim(p_label), ''), 'Fokus'), 120), p_preset, p_started, v_end, v_sec, v_sec >= p_preset * 60 - 5)
  on conflict (id) do nothing;
end $$;
revoke execute on function public.pomo_save(uuid, uuid, text, int, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.pomo_save(uuid, uuid, text, int, timestamptz, timestamptz, uuid) to authenticated;

notify pgrst, 'reload schema';
