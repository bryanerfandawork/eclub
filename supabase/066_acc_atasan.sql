-- EClub tahap 66: ACC Atasan (persetujuan tugas selesai).
--   1. Pemilik aktivitas menyalakan "Tugas selesai perlu ACC atasan": Tidak / Semua tugas / Hanya tugas tertentu.
--   2. Atasan = orang yang ditunjuk (per aktivitas atau per tahapan). Kalau tidak ditunjuk: pemilik + Pengelola.
--      Pemilik selalu bisa ACC. Pimpinan Aktivitas Induk bisa ikut ACC (opsional).
--   3. Anggota menandai selesai (atau centang poin checklist terakhir) → status 'review' = "Menunggu ACC".
--      Atasan Setujui → 'done' (resmi selesai). Kembalikan + catatan → 'open' lagi.
--   4. Orang tidak bisa meng-ACC tugasnya sendiri (kecuali pemilik aktivitas).
-- Butuh SQL 024-028, 052, 054, 059. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

-- 1. Kolom baru
alter table public.workspaces add column if not exists approval text not null default 'off';
alter table public.workspaces drop constraint if exists workspaces_approval_check;
alter table public.workspaces add constraint workspaces_approval_check check (approval in ('off', 'all', 'some'));
alter table public.workspaces add column if not exists approvers uuid[] not null default '{}';
alter table public.workspaces add column if not exists approval_parent boolean not null default false;

alter table public.ws_sections add column if not exists approver_id uuid references auth.users (id) on delete set null;
alter table public.ws_repeats add column if not exists need_approval boolean not null default false;

alter table public.ws_tasks add column if not exists need_approval boolean not null default false;
alter table public.ws_tasks add column if not exists review_at timestamptz;          -- kapan diajukan
alter table public.ws_tasks add column if not exists submitted_by uuid references auth.users (id) on delete set null;
alter table public.ws_tasks add column if not exists reviewed_by uuid references auth.users (id) on delete set null; -- siapa yang ACC
alter table public.ws_tasks add column if not exists reviewed_at timestamptz;        -- kapan di-ACC
alter table public.ws_tasks add column if not exists review_note text;               -- catatan saat dikembalikan
alter table public.ws_tasks add column if not exists review_count int not null default 0; -- berapa kali dikembalikan
alter table public.ws_tasks add column if not exists review_reminded_at timestamptz;

alter table public.ws_tasks drop constraint if exists ws_tasks_status_check;
alter table public.ws_tasks add constraint ws_tasks_status_check check (status in ('open', 'done', 'closed', 'review'));
create index if not exists ws_tasks_review_idx on public.ws_tasks (workspace_id, review_at) where status = 'review';

-- 2. Baris di tabel perbandingan paket (Admin > Paket). Gratis 0 = khusus Plus.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('ws_approval', 'ACC atasan untuk tugas', 'Tugas yang selesai dicek dulu oleh atasan: disetujui, atau dikembalikan dengan catatan perbaikan.', 0, null, null, null, true, 41)
on conflict (key) do nothing;

create or replace function public.ws_approval_allowed(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_user_plus(p_user)
      or exists (select 1 from public.plan_features where key = 'ws_approval' and (free_limit is null or free_limit > 0));
$$;

-- Menyalakan ACC butuh pemilik Plus.
create or replace function public.ws_approval_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.approval <> 'off' and (tg_op = 'INSERT' or old.approval = 'off') and not public.ws_approval_allowed(new.owner_id) then
    raise exception 'ACC atasan butuh EClub Plus';
  end if;
  if new.approval_parent and (tg_op = 'INSERT' or not old.approval_parent) and not public.ws_approval_allowed(new.owner_id) then
    raise exception 'ACC atasan butuh EClub Plus';
  end if;
  return new;
end $$;
drop trigger if exists ws_approval_guard_trg on public.workspaces;
create trigger ws_approval_guard_trg before insert or update on public.workspaces for each row execute function public.ws_approval_guard();

-- 3. Apakah tugas ini perlu ACC?
create or replace function public.ws_task_needs_acc(p_ws uuid, p_need boolean, p_repeat uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = p_ws and w.approval <> 'off' and public.ws_approval_allowed(w.owner_id)
      and (w.approval = 'all' or p_need
           or (p_repeat is not null and exists (select 1 from public.ws_repeats r where r.id = p_repeat and r.need_approval)))
  );
$$;

-- 4. Siapa saja atasan sebuah tugas (tanpa melihat siapa yang login; dipakai fungsi lain & cron).
create or replace function public.ws_task_approvers(p_task uuid) returns uuid[]
language plpgsql stable security definer set search_path = '' as $$
declare t record; v uuid[]; v_parent uuid;
begin
  select tk.workspace_id, w.owner_id, w.approvers, w.approval_parent, s.approver_id as sec
    into t
    from public.ws_tasks tk
    join public.workspaces w on w.id = tk.workspace_id
    left join public.ws_sections s on s.id = tk.section_id
    where tk.id = p_task;
  if not found then return '{}'; end if;
  if t.sec is not null then
    v := array[t.sec];
  elsif coalesce(cardinality(t.approvers), 0) > 0 then
    v := t.approvers;
  else
    select coalesce(array_agg(m.user_id), '{}') into v from public.workspace_members m
      where m.workspace_id = t.workspace_id and m.status = 'active' and m.role = 'admin' and public.ws_admin_ok(t.workspace_id, m.user_id);
  end if;
  -- Hanya anggota aktif; pemilik selalu termasuk.
  select coalesce(array_agg(m.user_id), '{}') into v from public.workspace_members m
    where m.workspace_id = t.workspace_id and m.status = 'active' and m.user_id = any (v);
  v := array_append(v, t.owner_id);
  -- Pimpinan Aktivitas Induk (opsional).
  if t.approval_parent then
    select l.parent_id into v_parent from public.ws_links l where l.child_id = t.workspace_id and l.status = 'active';
    if v_parent is not null and exists (select 1 from public.workspaces pw where pw.id = v_parent and not pw.archived and public.ws_parent_allowed(pw.owner_id)) then
      v := v || coalesce((
        select array_agg(m.user_id) from public.workspace_members m
        where m.workspace_id = v_parent and m.status = 'active'
          and (m.role = 'owner' or (m.role = 'admin' and public.ws_admin_ok(v_parent, m.user_id)))
      ), '{}');
    end if;
  end if;
  return coalesce((select array_agg(distinct x) from unnest(v) x where x is not null), '{}');
end $$;

-- Boleh orang ini meng-ACC tugas ini? Pemilik selalu; atasan lain asal bukan tugasnya sendiri.
create or replace function public.ws_can_acc(p_task uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null and exists (
    select 1 from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
    where t.id = p_task
      and (w.owner_id = p_user
           or (p_user = any (public.ws_task_approvers(p_task)) and p_user is distinct from t.assignee_id and p_user is distinct from t.submitted_by))
  );
$$;

-- 5. Saat ditandai selesai: kalau perlu ACC → "Menunggu ACC" (kecuali yang menandai adalah atasannya).
create or replace function public.ws_tasks_acc() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  if coalesce(current_setting('eclub.ws_acc', true), '') = '1' then return new; end if;
  if new.status = 'done' and old.status <> 'done' and public.ws_task_needs_acc(new.workspace_id, new.need_approval, new.repeat_id) then
    select owner_id into v_owner from public.workspaces where id = new.workspace_id;
    if auth.uid() is not null and (auth.uid() = v_owner
         or (auth.uid() = any (public.ws_task_approvers(new.id)) and auth.uid() is distinct from new.assignee_id)) then
      -- Atasan sendiri yang menandai selesai = langsung disetujui.
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
      new.review_at := coalesce(new.review_at, now());
    else
      new.status := 'review';
      new.review_at := now();
      new.submitted_by := coalesce(auth.uid(), new.assignee_id);
      new.review_reminded_at := null;
    end if;
  elsif new.status = 'review' and old.status <> 'review' then
    -- Pengajuan langsung ke 'review' (mis. dari aplikasi).
    if not public.ws_task_needs_acc(new.workspace_id, new.need_approval, new.repeat_id) then
      new.status := 'done';
    else
      new.review_at := now();
      new.submitted_by := coalesce(auth.uid(), new.assignee_id);
      new.review_reminded_at := null;
    end if;
  elsif old.status = 'review' and new.status = 'done' then
    -- Dari Menunggu ACC ke selesai hanya lewat atasan.
    if not public.ws_can_acc(new.id, auth.uid()) then new.status := 'review'; end if;
  end if;
  if new.status = 'done' and old.status <> 'done' and new.reviewed_by is null and public.ws_task_needs_acc(new.workspace_id, new.need_approval, new.repeat_id) then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end $$;
-- Nama diawali "acc" supaya jalan sebelum ws_tasks_guard (yang mengisi done_at).
drop trigger if exists ws_tasks_acc_trg on public.ws_tasks;
create trigger ws_tasks_acc_trg before update on public.ws_tasks for each row execute function public.ws_tasks_acc();

-- 6. Kirim pemberitahuan "perlu ACC" ke atasan. Mengembalikan daftar penerima (untuk notifikasi HP).
create or replace function public.ws_acc_notify(p_task uuid, p_actor uuid default null) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare t record; v_to uuid[]; v_actor uuid := coalesce(auth.uid(), p_actor); v_name text;
begin
  select tk.id, tk.title, tk.workspace_id, tk.status, tk.assignee_id, tk.submitted_by, w.name as ws_name
    into t from public.ws_tasks tk join public.workspaces w on w.id = tk.workspace_id where tk.id = p_task;
  if not found or t.status <> 'review' then return '{}'; end if;
  if auth.uid() is not null and not public.ws_is_member(t.workspace_id) then return '{}'; end if;
  select coalesce(array_agg(x), '{}') into v_to from unnest(public.ws_task_approvers(p_task)) x
    where public.ws_can_acc(p_task, x) and x is distinct from v_actor;
  if cardinality(v_to) = 0 then return '{}'; end if;
  select coalesce(nullif(full_name, ''), 'Anggota') into v_name from public.profiles where id = coalesce(t.assignee_id, v_actor);
  insert into public.notifications (user_id, title, body, url)
    select x, left('🟡 Perlu ACC · ' || t.ws_name, 120), left(coalesce(v_name, 'Anggota') || ' menyelesaikan: ' || t.title || '. Cek lalu setujui atau kembalikan.', 300), '/today#acc'
    from unnest(v_to) x;
  return v_to;
end $$;

-- 7. Atasan memutuskan: setujui atau kembalikan dengan catatan.
create or replace function public.ws_acc_decide(p_task uuid, p_ok boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t record; v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), ''); v_to uuid[]; v_name text;
begin
  select tk.id, tk.title, tk.workspace_id, tk.status, tk.assignee_id, tk.submitted_by, tk.created_by, w.name as ws_name
    into t from public.ws_tasks tk join public.workspaces w on w.id = tk.workspace_id where tk.id = p_task;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  if t.status <> 'review' then raise exception 'Tugas ini sudah tidak menunggu ACC'; end if;
  if not public.ws_can_acc(p_task, auth.uid()) then raise exception 'Anda bukan atasan untuk tugas ini'; end if;
  if not p_ok and v_note is null then raise exception 'Tulis catatan perbaikannya dulu'; end if;
  perform set_config('eclub.ws_acc', '1', true);
  perform set_config('eclub.ws_bypass', '1', true);
  if p_ok then
    update public.ws_tasks set status = 'done', reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note where id = p_task;
  else
    update public.ws_tasks set status = 'open', reviewed_by = auth.uid(), reviewed_at = now(), review_note = v_note,
      review_count = review_count + 1, review_at = null where id = p_task;
  end if;
  perform set_config('eclub.ws_acc', '', true);
  perform set_config('eclub.ws_bypass', '', true);
  select coalesce(nullif(full_name, ''), 'Atasan') into v_name from public.profiles where id = auth.uid();
  select coalesce(array_agg(distinct x), '{}') into v_to from unnest(array[t.assignee_id, t.submitted_by]) x where x is not null and x <> auth.uid();
  insert into public.notifications (user_id, title, body, url)
    select x,
      left(case when p_ok then '✅ Di-ACC · ' else '↩️ Dikembalikan · ' end || t.ws_name, 120),
      left(coalesce(v_name, 'Atasan') || case when p_ok then ' menyetujui: ' || t.title || coalesce('. Catatan: ' || v_note, '') else ' minta diperbaiki: ' || t.title || '. Catatan: ' || v_note end, 300),
      '/tim/' || t.workspace_id || '/tugas/' || t.id
    from unnest(v_to) x;
  return jsonb_build_object('ws', t.workspace_id, 'to', to_jsonb(v_to), 'title', t.title, 'ws_name', t.ws_name, 'by', v_name);
end $$;

-- 8. Daftar "Perlu ACC" milik saya (Hari ini, lonceng).
create or replace function public.ws_acc_queue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'review_at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', t.id, 'ws', w.id, 'ws_name', w.name, 'title', t.title, 'review_at', t.review_at,
      'who', coalesce(nullif(p.full_name, ''), 'Anggota'),
      'proof_link', t.proof_link, 'proof_note', t.proof_note, 'review_count', t.review_count,
      'items_done', (select count(*) from public.ws_task_items i where i.task_id = t.id and i.done and not i.is_heading),
      'items_total', (select count(*) from public.ws_task_items i where i.task_id = t.id and not i.is_heading),
      'member', public.ws_is_member(w.id)
    ) as x
    from public.ws_tasks t
    join public.workspaces w on w.id = t.workspace_id
    left join public.profiles p on p.id = coalesce(t.assignee_id, t.submitted_by)
    where t.status = 'review' and not t.archived and not w.archived
      and (public.ws_is_member(w.id)
           or exists (select 1 from public.ws_links l where l.child_id = w.id and l.status = 'active' and public.ws_is_leader(l.parent_id)))
      and public.ws_can_acc(t.id, auth.uid())
    limit 50
  ) q;
$$;

-- 9. Pengingat: menunggu ACC lebih dari 2 hari (dipanggil cron harian). Mengembalikan penerima per tugas.
create or replace function public.ws_acc_remind() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t record; v_to uuid[]; v_out jsonb := '[]'::jsonb;
begin
  for t in
    select tk.id, tk.title, tk.submitted_by, w.name as ws_name from public.ws_tasks tk join public.workspaces w on w.id = tk.workspace_id
    where tk.status = 'review' and not tk.archived and not w.archived
      and tk.review_at < now() - interval '2 days'
      and (tk.review_reminded_at is null or tk.review_reminded_at < now() - interval '2 days')
    limit 200
  loop
    select coalesce(array_agg(x), '{}') into v_to from unnest(public.ws_task_approvers(t.id)) x where public.ws_can_acc(t.id, x);
    update public.ws_tasks set review_reminded_at = now() where id = t.id;
    if cardinality(v_to) > 0 then
      insert into public.notifications (user_id, title, body, url)
        select x, left('⏰ Masih menunggu ACC · ' || t.ws_name, 120), left(t.title || ' sudah 2 hari menunggu ACC Anda.', 300), '/today#acc' from unnest(v_to) x;
      v_out := v_out || jsonb_build_object('to', to_jsonb(v_to), 'title', t.title, 'ws_name', t.ws_name);
    end if;
  end loop;
  return v_out;
end $$;

-- 10. Hak akses (Grant API access mati)
revoke execute on function public.ws_approval_allowed, public.ws_task_needs_acc, public.ws_task_approvers, public.ws_can_acc,
  public.ws_acc_notify, public.ws_acc_decide, public.ws_acc_queue, public.ws_acc_remind from public, anon;
grant execute on function public.ws_approval_allowed, public.ws_can_acc, public.ws_acc_notify, public.ws_acc_decide, public.ws_acc_queue to authenticated;
grant execute on function public.ws_acc_notify, public.ws_acc_remind, public.ws_task_approvers to service_role;
grant select, insert, update, delete on public.ws_tasks to authenticated;
grant select, insert, update, delete on public.ws_sections to authenticated;
grant select, insert, update, delete on public.ws_repeats to authenticated;
grant select, update on public.workspaces to authenticated;
grant all on public.ws_tasks, public.ws_sections, public.ws_repeats, public.workspaces to service_role;

notify pgrst, 'reload schema';
