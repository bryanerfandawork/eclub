-- 054: Tugas Rutin (tugas berulang) di Aktivitas.
--   - Satu "aturan rutin": judul, siapa yang mengerjakan, jadwal (setiap hari / hari tertentu / setiap bulan),
--     dan checklist yang selalu ikut (mis. Ide, Desain, Caption, Posting).
--   - Tiap pagi (00.01 WIB) tugas hari itu dibuat otomatis, lengkap dengan checklist kosong.
--     Aplikasi juga memanggil pembuatnya saat halaman dibuka, jadi tetap jalan walau jadwal otomatis mati.
--   - Tugas kemarin yang belum selesai ditandai "terlewat" saat tugas baru muncul (masih bisa ditandai selesai).
--   - Semua tugas lama tersimpan sebagai riwayat → hitungan konsisten.
--   - Membuat / mengubah / menghentikan: pemilik & Pengelola. Menghapus aturan: hanya pemilik.
--   - Tugas lama yang memakai "berulang" versi lama otomatis dipindah ke aturan rutin.
-- Butuh SQL 024-028, 040, 052. Aman dijalankan ulang.

create table if not exists public.ws_repeats (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text,
  assignee_id uuid references auth.users (id) on delete set null,
  helpers uuid[] not null default '{}',
  section_id uuid references public.ws_sections (id) on delete set null,
  goal_id uuid references public.ws_goals (id) on delete set null,
  important boolean not null default false,
  freq text not null default 'daily' check (freq in ('daily', 'days', 'monthly')),
  -- Hari untuk freq 'days': 1 = Senin … 7 = Minggu.
  days smallint[] not null default '{}',
  items jsonb not null default '[]'::jsonb,
  start_date date not null default ((now() at time zone 'Asia/Jakarta')::date),
  end_date date,
  active boolean not null default true,
  last_date date,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ws_repeats_ws_idx on public.ws_repeats (workspace_id, active);
alter table public.ws_repeats enable row level security;

drop policy if exists wsr_select on public.ws_repeats;
create policy wsr_select on public.ws_repeats for select using (public.ws_is_member(workspace_id));
drop policy if exists wsr_insert on public.ws_repeats;
create policy wsr_insert on public.ws_repeats for insert with check (
  public.ws_is_manager(workspace_id) and public.ws_owner_active(workspace_id)
  and (assignee_id is null or exists (select 1 from public.workspace_members m where m.workspace_id = ws_repeats.workspace_id and m.user_id = assignee_id))
);
drop policy if exists wsr_update on public.ws_repeats;
create policy wsr_update on public.ws_repeats for update using (public.ws_is_manager(workspace_id)) with check (public.ws_is_manager(workspace_id));
drop policy if exists wsr_delete on public.ws_repeats;
create policy wsr_delete on public.ws_repeats for delete using (public.ws_task_owner_only(workspace_id));
grant select, insert, update, delete on public.ws_repeats to authenticated;
grant all on public.ws_repeats to service_role;

alter table public.ws_tasks add column if not exists repeat_id uuid references public.ws_repeats (id) on delete set null;
alter table public.ws_tasks add column if not exists repeat_date date;
create unique index if not exists ws_tasks_repeat_once on public.ws_tasks (repeat_id, repeat_date) where repeat_id is not null;

-- Apakah aturan r jatuh pada tanggal d?
create or replace function public.ws_repeat_due(p_freq text, p_days smallint[], p_start date, p_d date) returns boolean
language sql immutable set search_path = '' as $$
  select case p_freq
    when 'daily' then true
    when 'days' then extract(isodow from p_d)::smallint = any (p_days)
    when 'monthly' then extract(day from p_d) = least(extract(day from p_start),
                          extract(day from (date_trunc('month', p_d) + interval '1 month - 1 day')))
    else false end;
$$;

-- Buat tugas hari ini untuk semua aturan yang jatuh hari ini.
-- p_ws null + dipanggil pengguna = semua aktivitas yang ia ikuti; dari jadwal otomatis (tanpa login) = semua.
create or replace function public.ws_repeat_run(p_ws uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_uid uuid := auth.uid();
  r record;
  v_new uuid;
  v_who uuid;
  v_made int := 0;
begin
  perform set_config('eclub.ws_bypass', '1', true);
  for r in
    select x.* from public.ws_repeats x
    where x.active and x.start_date <= v_today and (x.end_date is null or x.end_date >= v_today)
      and (x.last_date is null or x.last_date < v_today)
      and (p_ws is null or x.workspace_id = p_ws)
      and (v_uid is null or exists (select 1 from public.workspace_members m where m.workspace_id = x.workspace_id and m.user_id = v_uid and m.status = 'active'))
    for update skip locked
  loop
    if public.ws_owner_active(r.workspace_id) and public.ws_repeat_due(r.freq, r.days, r.start_date, v_today) then
      -- Yang sebelumnya belum selesai: terlewat.
      update public.ws_tasks set status = 'closed'
        where repeat_id = r.id and status = 'open' and repeat_date < v_today and plan_date < v_today;
      v_who := case when r.assignee_id is not null and exists (select 1 from public.workspace_members m
                 where m.workspace_id = r.workspace_id and m.user_id = r.assignee_id and m.status = 'active') then r.assignee_id end;
      insert into public.ws_tasks (workspace_id, title, description, assignee_id, helpers, created_by, plan_date, due_date,
                                   section_id, goal_id, important, repeat_id, repeat_date)
        values (r.workspace_id, r.title, r.description, v_who,
                array(select h from unnest(r.helpers) h where exists (select 1 from public.workspace_members m
                      where m.workspace_id = r.workspace_id and m.user_id = h and m.status = 'active')),
                r.created_by, v_today, v_today,
                (select s.id from public.ws_sections s where s.id = r.section_id and not s.archived),
                r.goal_id, r.important, r.id, v_today)
        on conflict do nothing
        returning id into v_new;
      if v_new is not null then
        insert into public.ws_task_items (task_id, workspace_id, title, sort)
          select v_new, r.workspace_id, left(btrim(e.value), 160), (e.ordinality - 1)::int
          from jsonb_array_elements_text(r.items) with ordinality as e(value, ordinality)
          where btrim(e.value) <> '';
        v_made := v_made + 1;
      end if;
    end if;
    update public.ws_repeats set last_date = v_today where id = r.id;
  end loop;
  return v_made;
end $$;
revoke execute on function public.ws_repeat_run(uuid) from public, anon;
grant execute on function public.ws_repeat_run(uuid) to authenticated, service_role;

-- Penjaga: anggota biasa tidak boleh memindah tugas ke/dari aturan rutin.
create or replace function public.ws_tasks_repeat_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and coalesce(current_setting('eclub.ws_bypass', true), '') <> '1'
     and (new.repeat_id is distinct from old.repeat_id or new.repeat_date is distinct from old.repeat_date)
     and not public.ws_is_manager(old.workspace_id) then
    raise exception 'Hanya pemilik atau Pengelola yang boleh mengatur tugas rutin';
  end if;
  return new;
end $$;
drop trigger if exists ws_tasks_repeat_guard on public.ws_tasks;
create trigger ws_tasks_repeat_guard before update on public.ws_tasks for each row execute function public.ws_tasks_repeat_guard();

-- Cara lama ("buat tugas berikutnya saat selesai") dimatikan; diganti aturan rutin.
drop trigger if exists ws_tasks_repeat_trg on public.ws_tasks;

-- Pindahkan tugas berulang versi lama yang masih terbuka menjadi aturan rutin.
do $$
declare t record; v_rule uuid; v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  perform set_config('eclub.ws_bypass', '1', true);
  for t in select * from public.ws_tasks where repeat is not null and repeat_id is null and status = 'open' loop
    insert into public.ws_repeats (workspace_id, title, description, assignee_id, helpers, section_id, goal_id, important,
                                   freq, days, items, start_date, last_date, created_by)
      values (t.workspace_id, t.title, t.description, t.assignee_id, coalesce(t.helpers, '{}'), t.section_id, t.goal_id, coalesce(t.important, false),
              case t.repeat when 'weekly' then 'days' when 'monthly' then 'monthly' else 'daily' end,
              case when t.repeat = 'weekly' then array[extract(isodow from t.plan_date)::smallint] else '{}'::smallint[] end,
              coalesce((select jsonb_agg(i.title order by i.sort, i.created_at) from public.ws_task_items i where i.task_id = t.id), '[]'::jsonb),
              t.plan_date, greatest(t.plan_date, v_today), t.created_by)
      returning id into v_rule;
    update public.ws_tasks set repeat_id = v_rule, repeat_date = plan_date where id = t.id;
  end loop;
  update public.ws_tasks set repeat = null where repeat is not null;
end $$;

-- Jadwal otomatis tiap hari 00.01 WIB (17.01 UTC). Tidak perlu internet, cukup pg_cron.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'eclub-tugas-rutin';
  perform cron.schedule('eclub-tugas-rutin', '1 17 * * *', 'select public.ws_repeat_run(null)');
exception when others then
  raise notice 'Jadwal otomatis belum aktif (%). Tidak apa-apa: tugas rutin tetap dibuat saat aplikasi dibuka.', sqlerrm;
end $$;

notify pgrst, 'reload schema';
