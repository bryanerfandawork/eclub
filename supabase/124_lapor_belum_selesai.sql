-- =====================================================================
-- 124 · Lapor pekerjaan belum selesai (Ridha, 23 Des 2026)
--
--   * Waktu kerja habis tapi tugas / checklist belum beres: yang mengerjakan memilih
--     tomorrow = lanjut besok, date = lanjut tanggal lain, not_done = tidak dikerjakan,
--     blocked = ada kendala, other = lainnya. Tiga yang terakhir wajib memakai alasan.
--   * Poin checklist yang masih kosong ikut tercatat di laporannya.
--   * not_done / blocked / other menunggu keputusan atasan: sudah dibaca, kerjakan besok, atau batalkan / lewati.
--   * Tugas rutin tidak dipindah tanggal (besok punya jadwal sendiri): "tomorrow" = dilengkapi besok,
--     hanya bila masih dalam tenggat (SQL 077).
--   * Paket: bagian dari aktivitas tim (pemiliknya Plus / Pro AI). Anggota akun gratis ikut penuh.
-- Butuh SQL 066, 077, 094, 095, 097. Aman dijalankan ulang.
-- =====================================================================

create table if not exists public.ws_task_reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null references public.ws_tasks (id) on delete cascade,
  task_title text not null,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('tomorrow', 'date', 'not_done', 'blocked', 'other')),
  note text check (note is null or char_length(note) <= 500),
  report_date date not null,
  -- Jadwal tugas saat dilaporkan, dan jadwal lanjutannya (bila ada).
  plan_date date not null,
  next_date date,
  items_total int not null default 0,
  items_left int not null default 0,
  missing text[] not null default '{}',
  -- Keputusan atasan. 'replaced' = sudah diganti laporan yang lebih baru.
  decision text check (decision in ('ok', 'tomorrow', 'cancel', 'replaced')),
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ws_task_reports_task_idx on public.ws_task_reports (task_id, created_at desc);
create index if not exists ws_task_reports_ws_idx on public.ws_task_reports (workspace_id, report_date);
create index if not exists ws_task_reports_user_idx on public.ws_task_reports (user_id, created_at desc);
create index if not exists ws_task_reports_wait_idx on public.ws_task_reports (created_at) where decided_at is null;
alter table public.ws_task_reports enable row level security;

-- Alasan bisa bersifat pribadi: hanya pelapor, pemilik / Pengelola, dan atasan tugasnya yang melihat.
drop policy if exists wstr_select on public.ws_task_reports;
create policy wstr_select on public.ws_task_reports for select
  using (user_id = auth.uid() or public.ws_is_manager(workspace_id) or public.ws_can_acc(task_id, auth.uid()));
-- Tulis hanya lewat fungsi di bawah.
revoke all on public.ws_task_reports from anon, authenticated;
grant select on public.ws_task_reports to authenticated;
grant all on public.ws_task_reports to service_role;

-- 1. Paket: ikut pemilik aktivitas.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('ws_unfinished', 'Lapor pekerjaan belum selesai', 'Waktu kerja habis tapi tugas belum beres? Pilih lanjut besok, tanggal lain, tidak dikerjakan, atau ada kendala, lengkap dengan alasannya. Atasan langsung tahu dan memutuskan. Anggota yang diundang boleh akun gratis.', 0, null, null, null, true, 42)
on conflict (key) do nothing;

create or replace function public.ws_unfinished_ok(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_owner_active(p_ws) and exists (
    select 1 from public.workspaces w where w.id = p_ws and not w.solo and not w.archived
      and (public.ws_user_plus(w.owner_id)
           or exists (select 1 from public.plan_features f where f.key = 'ws_unfinished' and (f.free_limit is null or f.free_limit > 0)))
  );
$$;
revoke execute on function public.ws_unfinished_ok(uuid) from public, anon;
grant execute on function public.ws_unfinished_ok(uuid) to authenticated, service_role;

-- Aktivitas saya yang bisa memakai laporan ini (Hari ini).
create or replace function public.ws_unfinished_mine() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.workspace_id), '{}') from public.workspace_members m
  where m.user_id = auth.uid() and m.status = 'active' and public.ws_unfinished_ok(m.workspace_id);
$$;
revoke execute on function public.ws_unfinished_mine() from public, anon;
grant execute on function public.ws_unfinished_mine() to authenticated;

-- 2. Melapor. Hasil: id laporan + siapa yang perlu dikabari ke HP (loncengnya sudah diisi di sini).
create or replace function public.ws_unfinished_report(p_task uuid, p_kind text, p_note text default null, p_date date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_next date;
  v_d int;
  v_total int;
  v_missing text[];
  v_to uuid[];
  v_who text;
  v_title text;
  v_body text;
  v_id uuid;
  t record;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu'; end if;
  if p_kind is null or p_kind not in ('tomorrow', 'date', 'not_done', 'blocked', 'other') then raise exception 'Pilih dulu keterangannya'; end if;
  select tk.*, w.name as ws_name into t from public.ws_tasks tk join public.workspaces w on w.id = tk.workspace_id where tk.id = p_task for update of tk;
  if t.id is null or not public.ws_is_member(t.workspace_id) then raise exception 'Tugas tidak ditemukan'; end if;
  if not public.ws_unfinished_ok(t.workspace_id) then raise exception 'Lapor pekerjaan belum selesai aktif bila pemilik aktivitas ini memakai Plus'; end if;
  if not (t.assignee_id is null or t.assignee_id = v_uid or v_uid = any (coalesce(t.helpers, '{}'::uuid[]))) then
    raise exception 'Laporan ini diisi oleh yang mengerjakan tugasnya';
  end if;
  if t.status <> 'open' or t.archived then raise exception 'Tugas ini tidak sedang berjalan'; end if;
  if t.plan_date > v_today then raise exception 'Tugas ini belum waktunya dikerjakan'; end if;
  if p_kind in ('not_done', 'blocked', 'other') and char_length(coalesce(v_note, '')) < 3 then raise exception 'Tulis dulu alasannya'; end if;

  if p_kind = 'tomorrow' then
    v_next := v_today + 1;
  elsif p_kind = 'date' then
    if p_date is null or p_date <= v_today or p_date > v_today + 366 then raise exception 'Pilih tanggal mulai besok'; end if;
    if t.repeat_id is not null then raise exception 'Tugas rutin tidak bisa dipindah tanggal, karena sudah ada jadwal berikutnya'; end if;
    v_next := p_date;
  end if;
  if t.repeat_id is not null and p_kind = 'tomorrow' then
    v_d := public.ws_task_late_days(t.id);
    if v_d >= 0 and greatest(coalesce(t.repeat_date, t.plan_date) + v_d, coalesce(t.late_extend, t.plan_date)) < v_next then
      raise exception 'Batas waktu tugas rutin ini hari ini. Pilih keterangan lain supaya atasan tahu.';
    end if;
  end if;

  select count(*), coalesce(array_agg(left(public.ws_item_plain(i.title), 160) order by i.sort, i.created_at) filter (where not i.done), '{}')
    into v_total, v_missing
    from public.ws_task_items i where i.task_id = t.id and not coalesce(i.is_heading, false);

  update public.ws_task_reports set decision = 'replaced', decided_at = now() where task_id = t.id and decided_at is null;
  insert into public.ws_task_reports (workspace_id, task_id, task_title, user_id, kind, note, report_date, plan_date, next_date, items_total, items_left, missing)
    values (t.workspace_id, t.id, left(t.title, 300), v_uid, p_kind, v_note, v_today, t.plan_date, v_next, v_total, cardinality(v_missing), v_missing)
    returning id into v_id;

  -- Waktu kerja selesai: timer saya di tugas ini berhenti.
  update public.ws_time_logs set ended_at = least(now(), started_at + interval '12 hours'), end_reason = 'stop'
    where user_id = v_uid and task_id = t.id and ended_at is null;
  if v_next is not null and t.repeat_id is null then
    perform set_config('eclub.ws_bypass', '1', true);
    update public.ws_tasks set plan_date = v_next, followups = coalesce(followups, 0) + 1 where id = t.id;
    perform set_config('eclub.ws_bypass', '', true);
  end if;

  -- Kabari atasan + pembuat tugas.
  select coalesce(array_agg(distinct x), '{}') into v_to
    from unnest(public.ws_task_approvers(t.id) || t.created_by) x
    where x is not null and x <> v_uid
      and (x = any (public.ws_task_approvers(t.id))
           or exists (select 1 from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = x and m.status = 'active'));
  select coalesce(nullif(btrim(p.full_name), ''), 'Anggota') into v_who from public.profiles p where p.id = v_uid;
  v_title := left(case p_kind when 'tomorrow' then '⏭️ Lanjut besok' when 'date' then '📅 Lanjut ' || to_char(v_next, 'DD/MM')
                    when 'not_done' then '🚫 Tidak dikerjakan' when 'blocked' then '🆘 Ada kendala' else '📝 Belum selesai' end || ' · ' || t.ws_name, 120);
  v_body := left(coalesce(v_who, 'Anggota') || ': ' || left(t.title, 120)
                 || case when cardinality(v_missing) > 0 then ' (kurang ' || cardinality(v_missing) || ' poin)' else '' end
                 || case when v_note is not null then '. ' || v_note else '' end, 300);
  insert into public.notifications (user_id, title, body, url)
    select x, v_title, v_body, public.ws_notice_url(x, t.workspace_id, t.id, '/today#laporan-belum') from unnest(v_to) x;
  return jsonb_build_object('id', v_id, 'ws', t.workspace_id, 'to', to_jsonb(v_to), 'title', v_title, 'body', v_body);
end $$;
revoke execute on function public.ws_unfinished_report(uuid, text, text, date) from public, anon;
grant execute on function public.ws_unfinished_report(uuid, text, text, date) to authenticated;

-- Laporan yang masih perlu diputuskan: tugasnya masih terbuka dan belum dijadwal ulang / diminta lengkapi setelah dilaporkan.
create or replace function public.ws_unfinished_waiting(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ws_task_reports r join public.ws_tasks t on t.id = r.task_id join public.workspaces w on w.id = t.workspace_id
    where r.id = p_id and r.decided_at is null and r.kind in ('not_done', 'blocked', 'other')
      and t.status = 'open' and not t.archived and not w.archived and t.plan_date = r.plan_date
      and (t.late_asked_at is null or t.late_asked_at < r.created_at)
  );
$$;
revoke execute on function public.ws_unfinished_waiting(uuid) from public, anon, authenticated;

-- 3. Daftar untuk atasan.
create or replace function public.ws_unfinished_queue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'created_at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', r.id, 'task', t.id, 'ws', w.id, 'ws_name', w.name, 'title', t.title, 'kind', r.kind, 'note', r.note,
      'report_date', r.report_date, 'items_total', r.items_total, 'items_left', r.items_left, 'missing', to_jsonb(r.missing),
      'routine', t.repeat_id is not null, 'who', coalesce(nullif(btrim(p.full_name), ''), 'Anggota'),
      'member', public.ws_is_member(w.id), 'created_at', r.created_at
    ) as x
    from public.ws_task_reports r
    join public.ws_tasks t on t.id = r.task_id
    join public.workspaces w on w.id = t.workspace_id
    left join public.profiles p on p.id = r.user_id
    where r.decided_at is null and r.created_at > now() - interval '30 days'
      and r.user_id is distinct from auth.uid()
      and (public.ws_is_member(w.id)
           or exists (select 1 from public.ws_links l where l.child_id = w.id and l.status = 'active' and public.ws_is_leader(l.parent_id)))
      and public.ws_unfinished_waiting(r.id)
      and public.ws_can_acc(t.id, auth.uid())
    limit 50
  ) q;
$$;
revoke execute on function public.ws_unfinished_queue() from public, anon;
grant execute on function public.ws_unfinished_queue() to authenticated;

-- 4. Atasan memutuskan: ok = sudah dibaca, tomorrow = kerjakan besok, cancel = batalkan tugas / lewati jadwal rutin ini.
create or replace function public.ws_unfinished_decide(p_id uuid, p_do text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_title text;
  v_body text;
  v_to uuid[] := '{}';
  r record;
begin
  if p_do is null or p_do not in ('ok', 'tomorrow', 'cancel') then raise exception 'Pilihan tidak valid'; end if;
  select x.*, t.repeat_id, w.name as ws_name into r
    from public.ws_task_reports x join public.ws_tasks t on t.id = x.task_id join public.workspaces w on w.id = x.workspace_id
    where x.id = p_id for update of x, t;
  if r.id is null or v_uid is null or not public.ws_can_acc(r.task_id, v_uid) then raise exception 'Laporan tidak ditemukan'; end if;
  if r.user_id = v_uid then raise exception 'Laporan sendiri diputuskan oleh atasan'; end if;
  if not public.ws_unfinished_waiting(p_id) then raise exception 'Laporan ini sudah diputuskan'; end if;
  if p_do = 'tomorrow' and r.repeat_id is not null then raise exception 'Tugas rutin sudah punya jadwal berikutnya'; end if;

  update public.ws_task_reports set decision = p_do, decision_note = v_note, decided_by = v_uid, decided_at = now(),
      next_date = case when p_do = 'tomorrow' then v_today + 1 else next_date end
    where id = p_id;
  if p_do <> 'ok' then
    perform set_config('eclub.ws_bypass', '1', true);
    if p_do = 'tomorrow' then
      update public.ws_tasks set plan_date = v_today + 1, followups = coalesce(followups, 0) + 1 where id = r.task_id;
    else
      update public.ws_tasks set status = 'closed' where id = r.task_id;
    end if;
    perform set_config('eclub.ws_bypass', '', true);
  end if;

  if exists (select 1 from public.workspace_members m where m.workspace_id = r.workspace_id and m.user_id = r.user_id and m.status = 'active') then
    v_to := array[r.user_id];
  end if;
  v_title := left(case p_do when 'ok' then '👍 Laporan Anda sudah dibaca' when 'tomorrow' then '⏭️ Dikerjakan besok'
                    else case when r.repeat_id is not null then '✅ Jadwal ini dilewati' else '✖️ Tugas dibatalkan' end end || ' · ' || r.ws_name, 120);
  v_body := left(left(r.task_title, 150) || case when v_note is not null then '. ' || v_note else '' end, 300);
  insert into public.notifications (user_id, title, body, url)
    select x, v_title, v_body, '/tim/' || r.workspace_id || '/tugas/' || r.task_id from unnest(v_to) x;
  return jsonb_build_object('ws', r.workspace_id, 'task', r.task_id, 'to', to_jsonb(v_to), 'title', v_title, 'body', v_body);
end $$;
revoke execute on function public.ws_unfinished_decide(uuid, text, text) from public, anon;
grant execute on function public.ws_unfinished_decide(uuid, text, text) to authenticated;

-- 5. Pengingat ke atasan (jadwal harian, kunci service): laporan yang sudah 1 dan 3 hari belum diputuskan.
create or replace function public.ws_unfinished_remind() returns table (report_id uuid, user_id uuid, age int, title text, ws_name text, ws uuid, task uuid, kind text, member boolean, wa boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, a.uid, d.age, r.task_title, w.name, w.id, r.task_id, r.kind,
         exists (select 1 from public.workspace_members m where m.workspace_id = w.id and m.user_id = a.uid and m.status = 'active'),
         exists (select 1 from public.profiles p where p.id = a.uid and p.wa_opt_in)
  from public.ws_task_reports r
  join public.workspaces w on w.id = r.workspace_id
  cross join lateral (select ((now() at time zone 'Asia/Jakarta')::date - r.report_date) as age) d
  cross join lateral unnest(public.ws_task_approvers(r.task_id)) a(uid)
  where r.decided_at is null and d.age in (1, 3) and public.ws_unfinished_waiting(r.id)
    and a.uid is distinct from r.user_id and public.ws_can_acc(r.task_id, a.uid)
  limit 1000;
$$;
revoke execute on function public.ws_unfinished_remind() from public, anon, authenticated;
grant execute on function public.ws_unfinished_remind() to service_role;

notify pgrst, 'reload schema';
