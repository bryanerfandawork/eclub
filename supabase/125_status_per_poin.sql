-- ============================================================
-- SQL 125: Status per poin checklist (Ridha, 23 Des 2026)
-- Jalankan SETELAH 124. Aman dijalankan ulang.
--
-- Saat pekerjaan mau ditutup atau waktu kerja habis, setiap poin yang belum dicentang diberi status sendiri:
--   done     = ternyata sudah dikerjakan (lupa centang)
--   later    = belum selesai, dilanjutkan (besok / tanggal lain / jadwal rutin berikutnya)
--   handed   = dititipkan ke anggota lain (ganti shift)
--   not_done = tidak dikerjakan (alasan wajib di aktivitas tim)
--   blocked  = ada kendala (alasan wajib di aktivitas tim)
--
-- Ke mana poin "later" dan "handed" pergi:
--   Pekerjaan Selesai, tugas biasa → kartu "Lanjutan: …" untuk orang yang sama (atau yang dititipi).
--   Stop kerja / lapor, tugas biasa → kartunya tetap satu, hanya pindah tanggal. Tidak dipecah.
--   Tugas rutin → checklist jadwal berikutnya. Poin yang memang sudah ada di sana hanya diberi tanda, tidak dobel.
--   Tugas rutin yang tidak punya jadwal lagi → kartu lanjutan biasa.
--
-- Paket: ikut fitur 'ws_unfinished' (SQL 124): Gratis 0, Plus dan Pro AI tanpa batas, mengikuti PEMILIK aktivitas.
-- Aktivitas sendiri juga bisa memakainya (alasan tidak wajib).
-- ============================================================

-- 1. Hasil per poin.
alter table public.ws_task_items
  add column if not exists outcome text,
  add column if not exists outcome_note text,
  add column if not exists outcome_date date,
  add column if not exists outcome_by uuid references auth.users(id) on delete set null,
  add column if not exists outcome_at timestamptz,
  -- Sengaja tanpa foreign key: relasi kedua ke ws_tasks membuat kueri ws_tasks(...) dari poin jadi rancu di API.
  add column if not exists outcome_task uuid,
  -- Poin sisa: pertama kali tertinggal tanggal berapa, dan sudah ditunda berapa kali.
  add column if not exists carried_from date,
  add column if not exists carry_count smallint not null default 0,
  -- Titipan di tugas rutin: hanya untuk jadwal ini, tidak ikut masuk ke aturan rutinnya.
  add column if not exists extra boolean not null default false;
alter table public.ws_task_items drop constraint if exists ws_task_items_outcome_check;
alter table public.ws_task_items add constraint ws_task_items_outcome_check
  check (outcome is null or outcome in ('later', 'handed', 'not_done', 'blocked'));
create index if not exists ws_task_items_outcome_task_idx on public.ws_task_items (outcome_task) where outcome_task is not null;

alter table public.ws_tasks add column if not exists continues_id uuid references public.ws_tasks(id) on delete set null;
create index if not exists ws_tasks_continues_idx on public.ws_tasks (continues_id) where continues_id is not null;

alter table public.ws_task_reports add column if not exists points jsonb not null default '[]'::jsonb;
alter table public.ws_task_reports drop constraint if exists ws_task_reports_kind_check;
alter table public.ws_task_reports add constraint ws_task_reports_kind_check
  check (kind in ('tomorrow', 'date', 'not_done', 'blocked', 'other', 'points'));

-- Poin rutin yang menunggu jadwal berikutnya. Barisnya dihapus begitu poinnya masuk ke checklist.
create table if not exists public.ws_item_carry (
  id uuid primary key default gen_random_uuid(),
  repeat_id uuid not null references public.ws_repeats(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  item_id uuid references public.ws_task_items(id) on delete set null,
  title text not null,
  proof_kind text,
  assignee_id uuid references auth.users(id) on delete set null,
  carried_from date not null,
  carry_count smallint not null default 1,
  after_date date not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ws_item_carry_repeat_idx on public.ws_item_carry (repeat_id, after_date);
alter table public.ws_item_carry enable row level security;
revoke all on public.ws_item_carry from anon, authenticated;
grant all on public.ws_item_carry to service_role;

-- Hasil per poin hanya diisi lewat fungsi di bawah. Mencentang poin "tidak dikerjakan" / "ada kendala" menghapus statusnya.
create or replace function public.ws_items_outcome() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('eclub.ws_points', true), '') = '1' or auth.uid() is null then
    if new.done and new.outcome in ('not_done', 'blocked') then
      new.outcome := null; new.outcome_note := null; new.outcome_by := null; new.outcome_at := null;
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not public.ws_is_manager(new.workspace_id) then
      new.outcome := null; new.outcome_note := null; new.outcome_date := null; new.outcome_by := null; new.outcome_at := null;
      new.outcome_task := null; new.carried_from := null; new.carry_count := 0; new.extra := false;
    end if;
    return new;
  end if;
  new.outcome := old.outcome; new.outcome_note := old.outcome_note; new.outcome_date := old.outcome_date; new.outcome_by := old.outcome_by;
  new.outcome_at := old.outcome_at; new.outcome_task := old.outcome_task;
  new.carried_from := old.carried_from; new.carry_count := old.carry_count; new.extra := old.extra;
  if new.done and not old.done and old.outcome is not null then
    if old.outcome in ('later', 'handed') then raise exception 'Poin ini sudah dipindah ke pekerjaan berikutnya. Centang di sana.'; end if;
    new.outcome := null; new.outcome_note := null; new.outcome_date := null; new.outcome_by := null; new.outcome_at := null;
  end if;
  return new;
end $$;
drop trigger if exists ws_items_outcome_trg on public.ws_task_items;
create trigger ws_items_outcome_trg before insert or update on public.ws_task_items for each row execute function public.ws_items_outcome();

-- 2. Boleh dipakai di aktivitas ini? Sama dengan SQL 124, ditambah aktivitas sendiri.
create or replace function public.ws_points_ok(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_owner_active(p_ws) and exists (
    select 1 from public.workspaces w where w.id = p_ws and not w.archived
      and (public.ws_user_plus(w.owner_id)
           or exists (select 1 from public.plan_features f where f.key = 'ws_unfinished' and (f.free_limit is null or f.free_limit > 0)))
  );
$$;
revoke execute on function public.ws_points_ok(uuid) from public, anon;
grant execute on function public.ws_points_ok(uuid) to authenticated, service_role;

-- Jadwal rutin berikutnya setelah tanggal p_after (null = tidak ada lagi: dijeda, dihapus, atau sudah berakhir).
create or replace function public.ws_repeat_next(p_repeat uuid, p_after date) returns date
language sql stable security definer set search_path = '' as $$
  select min(p_after + n) from public.ws_repeats r cross join generate_series(1, 62) n
  where r.id = p_repeat and r.active and p_after + n >= r.start_date and (r.end_date is null or p_after + n <= r.end_date)
    and public.ws_repeat_due(r.freq, r.days, r.start_date, p_after + n);
$$;
revoke execute on function public.ws_repeat_next(uuid, date) from public, anon;
grant execute on function public.ws_repeat_next(uuid, date) to authenticated, service_role;

-- 3. Masukkan poin titipan ke satu jadwal rutin. Judul yang sama tidak dobel, cukup diberi tanda "sisa dari tanggal …".
create or replace function public.ws_carry_place(p_task uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  t record;
  c record;
  v_item uuid;
  v_sort int;
  v_head boolean;
  v_n int := 0;
begin
  select * into t from public.ws_tasks where id = p_task;
  if t.repeat_id is null or t.status <> 'open' then return 0; end if;
  perform set_config('eclub.ws_points', '1', true);
  for c in select * from public.ws_item_carry x where x.repeat_id = t.repeat_id and x.after_date < t.repeat_date order by x.after_date, x.sort for update loop
    select i.id into v_item from public.ws_task_items i
      where i.task_id = t.id and not i.is_heading and lower(public.ws_item_plain(i.title)) = lower(c.title) order by i.sort limit 1;
    if v_item is not null then
      update public.ws_task_items i set carried_from = least(i.carried_from, c.carried_from), carry_count = greatest(i.carry_count, c.carry_count),
          assignee_id = coalesce(i.assignee_id, c.assignee_id), proof_kind = coalesce(i.proof_kind, c.proof_kind)
        where i.id = v_item and not i.done;
    else
      select coalesce(max(i.sort), -1) + 1, coalesce(bool_or(i.is_heading), false) into v_sort, v_head from public.ws_task_items i where i.task_id = t.id;
      if v_head and not exists (select 1 from public.ws_task_items i where i.task_id = t.id and i.is_heading and i.extra) then
        insert into public.ws_task_items (task_id, workspace_id, title, is_heading, extra, sort) values (t.id, t.workspace_id, 'Sisa sebelumnya', true, true, v_sort);
        v_sort := v_sort + 1;
      end if;
      insert into public.ws_task_items (task_id, workspace_id, title, proof_kind, assignee_id, carried_from, carry_count, extra, sort)
        values (t.id, t.workspace_id, c.title, c.proof_kind,
                (select m.user_id from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = c.assignee_id and m.status = 'active'),
                c.carried_from, c.carry_count, true, v_sort);
    end if;
    update public.ws_task_items set outcome_task = t.id, outcome_date = t.repeat_date where id = c.item_id;
    delete from public.ws_item_carry where id = c.id;
    v_n := v_n + 1;
  end loop;
  perform set_config('eclub.ws_points', '', true);
  return v_n;
end $$;
revoke execute on function public.ws_carry_place(uuid) from public, anon, authenticated;

-- 4. Pindahkan beberapa poin dari satu tugas. p_routine = ke jadwal rutin berikutnya, selain itu ke kartu lanjutan.
--    Dipanggil dari fungsi lain saja. Hasil: id kartu tujuan (null = menunggu jadwal rutin berikutnya).
create or replace function public.ws_points_carry(p_task uuid, p_items uuid[], p_who uuid, p_date date, p_routine boolean, p_as text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t record;
  i record;
  v_to uuid;
  v_sort int;
  v_head text;
  v_last text;
  v_rule_who uuid;
begin
  select * into t from public.ws_tasks where id = p_task;
  if p_routine then
    select r.assignee_id into v_rule_who from public.ws_repeats r where r.id = t.repeat_id;
    insert into public.ws_item_carry (repeat_id, workspace_id, item_id, title, proof_kind, assignee_id, carried_from, carry_count, after_date, sort)
      -- Menempel ke yang mengerjakan: bila rutinnya bukan atas namanya, poinnya di-CC ke dia.
      select t.repeat_id, t.workspace_id, x.id, left(public.ws_item_plain(x.title), 160), x.proof_kind,
             coalesce(x.assignee_id, case when v_rule_who is distinct from p_who then p_who end),
             coalesce(x.carried_from, t.repeat_date, t.plan_date), x.carry_count + 1, coalesce(t.repeat_date, t.plan_date), x.sort
      from public.ws_task_items x where x.id = any (p_items);
    -- Jadwal berikutnya sudah terbuka (mis. yang kemarin baru dibereskan hari ini): langsung masuk.
    select n.id into v_to from public.ws_tasks n
      where n.repeat_id = t.repeat_id and n.status = 'open' and not n.archived and n.repeat_date > coalesce(t.repeat_date, t.plan_date)
      order by n.repeat_date limit 1;
  else
    select n.id into v_to from public.ws_tasks n
      where n.continues_id = t.id and n.status = 'open' and n.started_at is null and not n.archived and n.assignee_id = p_who and n.plan_date = p_date
      limit 1;
    if v_to is null then
      insert into public.ws_tasks (workspace_id, title, description, assignee_id, helpers, created_by, plan_date, due_date, section_id, goal_id, important, need_approval, continues_id)
        values (t.workspace_id, left('Lanjutan: ' || regexp_replace(t.title, '^Lanjutan: ', ''), 160), t.description, p_who,
                case when p_as = 'handed' then '{}'::uuid[] else array(select h from unnest(coalesce(t.helpers, '{}'::uuid[])) h
                  where h <> p_who and exists (select 1 from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = h and m.status = 'active')) end,
                case when p_as = 'handed' then coalesce(auth.uid(), t.created_by) else t.created_by end,
                p_date, case when t.repeat_id is null and t.due_date >= p_date then t.due_date end, t.section_id, t.goal_id, t.important,
                t.need_approval or exists (select 1 from public.ws_repeats r where r.id = t.repeat_id and r.need_approval), t.id)
        returning id into v_to;
    end if;
    perform set_config('eclub.ws_points', '1', true);
    select coalesce(max(x.sort), -1) + 1 into v_sort from public.ws_task_items x where x.task_id = v_to;
    select h.title into v_last from public.ws_task_items h where h.task_id = v_to and h.is_heading order by h.sort desc limit 1;
    for i in select x.* from public.ws_task_items x where x.id = any (p_items) order by x.sort, x.created_at loop
      select h.title into v_head from public.ws_task_items h where h.task_id = t.id and h.is_heading and h.sort < i.sort order by h.sort desc limit 1;
      if v_head is not null and v_head is distinct from v_last then
        insert into public.ws_task_items (task_id, workspace_id, title, is_heading, sort) values (v_to, t.workspace_id, v_head, true, v_sort);
        v_sort := v_sort + 1;
      end if;
      v_last := v_head;
      insert into public.ws_task_items (task_id, workspace_id, title, proof_kind, assignee_id, plan_date, carried_from, carry_count, sort)
        values (v_to, t.workspace_id, left(public.ws_item_plain(i.title), 160), i.proof_kind,
                case when p_as = 'handed' then null else (select m.user_id from public.workspace_members m
                  where m.workspace_id = t.workspace_id and m.user_id = i.assignee_id and m.user_id <> p_who and m.status = 'active') end,
                case when i.plan_date is not null then greatest(i.plan_date, p_date) end,
                coalesce(i.carried_from, t.plan_date), i.carry_count + case when p_as = 'handed' then 0 else 1 end, v_sort);
      v_sort := v_sort + 1;
    end loop;
  end if;
  perform set_config('eclub.ws_points', '1', true);
  update public.ws_task_items x set outcome = p_as, outcome_date = p_date, outcome_task = v_to, outcome_by = coalesce(auth.uid(), x.outcome_by), outcome_at = now()
    where x.id = any (p_items);
  if p_routine and v_to is not null then perform public.ws_carry_place(v_to); end if;
  perform set_config('eclub.ws_points', '', true);
  return v_to;
end $$;
revoke execute on function public.ws_points_carry(uuid, uuid[], uuid, date, boolean, text) from public, anon, authenticated;

-- 5. Kirim status semua poin yang belum dicentang.
--    p_rows = [{"id": poin, "do": done|later|handed|not_done|blocked, "note": …, "date": …, "to": anggota}]
--    p_finish = true dari Pekerjaan Selesai (kartu ini ditutup), false dari Stop kerja / lapor (kartu tetap jalan).
create or replace function public.ws_points_submit(p_task uuid, p_rows jsonb, p_finish boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_solo boolean;
  v_routine boolean;
  v_split boolean;
  v_next date;
  v_who uuid;
  v_name text;
  v_do text;
  v_note text;
  v_date date;
  v_to uuid;
  v_min date;
  v_total int;
  v_done int;
  v_missing text[];
  v_points jsonb := '[]'::jsonb;
  v_nl int := 0; v_nh int := 0; v_nn int := 0; v_nb int := 0; v_worst int := 0;
  v_reasons text[] := '{}';
  v_tell uuid[] := '{}';
  v_handed uuid[] := '{}';
  v_title text;
  v_body text;
  v_id uuid;
  t record;
  i record;
  g record;
  r jsonb;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 300 then raise exception 'Status poin tidak terbaca'; end if;
  select tk.*, w.name as ws_name, w.solo as ws_solo into t from public.ws_tasks tk join public.workspaces w on w.id = tk.workspace_id where tk.id = p_task for update of tk;
  if t.id is null or not public.ws_is_member(t.workspace_id) then raise exception 'Tugas tidak ditemukan'; end if;
  if not public.ws_points_ok(t.workspace_id) then raise exception 'Status per poin aktif bila pemilik aktivitas ini memakai Plus'; end if;
  if not (t.assignee_id is null or public.ws_can_edit_task(t.id)) then raise exception 'Status poin diisi oleh yang mengerjakan tugasnya'; end if;
  if t.status <> 'open' or t.archived then raise exception 'Tugas ini tidak sedang berjalan'; end if;
  if t.plan_date > v_today then raise exception 'Tugas ini belum waktunya dikerjakan'; end if;
  v_solo := coalesce(t.ws_solo, false);
  if t.assignee_id is null then
    perform set_config('eclub.ws_bypass', '1', true);
    update public.ws_tasks set assignee_id = v_uid where id = t.id;
    perform set_config('eclub.ws_bypass', '', true);
  end if;
  v_who := coalesce((select m.user_id from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = t.assignee_id and m.status = 'active'), v_uid);
  v_next := case when t.repeat_id is null then null
                 when exists (select 1 from public.ws_tasks n where n.repeat_id = t.repeat_id and n.status = 'open' and not n.archived and n.repeat_date > coalesce(t.repeat_date, t.plan_date) and n.repeat_date <= v_today) then v_today
                 else public.ws_repeat_next(t.repeat_id, v_today) end;
  v_routine := v_next is not null;
  -- Tugas biasa yang belum ditutup tidak dipecah: poinnya tetap di kartu ini.
  v_split := p_finish or t.repeat_id is not null;

  create temp table if not exists ws_pts (item uuid, act text, who uuid, day date) on commit drop;
  truncate pg_temp.ws_pts;

  for i in select x.* from public.ws_task_items x where x.task_id = t.id and not x.is_heading and not x.done and x.outcome is null order by x.sort, x.created_at for update loop
    v_name := left(public.ws_item_plain(i.title), 160);
    select e into r from jsonb_array_elements(p_rows) e where e->>'id' = i.id::text limit 1;
    v_do := r->>'do';
    if v_do is null or v_do not in ('done', 'later', 'handed', 'not_done', 'blocked') then raise exception 'Pilih dulu status poin "%"', left(v_name, 60); end if;
    v_note := nullif(left(btrim(coalesce(r->>'note', '')), 300), '');
    v_date := case when r->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then (r->>'date')::date end;
    v_to := null;
    if v_do = 'done' then
      update public.ws_task_items set done = true where id = i.id;
      continue;
    elsif v_do = 'later' then
      if v_routine then v_date := v_next;
      else
        v_date := coalesce(v_date, v_today + 1);
        if v_date <= v_today or v_date > v_today + 366 then raise exception 'Pilih tanggal mulai besok untuk poin "%"', left(v_name, 60); end if;
      end if;
      v_nl := v_nl + 1;
      v_worst := greatest(v_worst, i.carry_count + 1);
    elsif v_do = 'handed' then
      if v_solo then raise exception 'Aktivitas sendiri tidak punya anggota lain'; end if;
      select m.user_id into v_to from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id::text = r->>'to' and m.status = 'active';
      if v_to is null then raise exception 'Pilih anggota untuk poin "%"', left(v_name, 60); end if;
      v_date := coalesce(v_date, v_today);
      if v_date < v_today or v_date > v_today + 366 then raise exception 'Tanggal poin "%" sudah lewat', left(v_name, 60); end if;
      v_nh := v_nh + 1;
      if v_to <> v_uid and not v_to = any (v_handed) then v_handed := v_handed || v_to; end if;
    else
      if not v_solo and char_length(coalesce(v_note, '')) < 3 then raise exception 'Tulis dulu alasan poin "%"', left(v_name, 60); end if;
      v_date := null;
      if v_do = 'blocked' then v_nb := v_nb + 1; else v_nn := v_nn + 1; end if;
      if v_note is not null and not v_note = any (v_reasons) then v_reasons := v_reasons || v_note; end if;
    end if;
    v_min := least(v_min, v_date);
    insert into pg_temp.ws_pts values (i.id, v_do, v_to, v_date);
    v_points := v_points || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', i.id, 'title', v_name, 'do', v_do, 'note', v_note, 'date', v_date, 'to', v_to,
      'to_name', (select coalesce(nullif(btrim(p.full_name), ''), 'Anggota') from public.profiles p where p.id = v_to),
      'count', case when v_do = 'later' and i.carry_count > 0 then i.carry_count + 1 end)));
    perform set_config('eclub.ws_points', '1', true);
    if v_do in ('not_done', 'blocked') then
      update public.ws_task_items set outcome = v_do, outcome_note = v_note, outcome_by = v_uid, outcome_at = now() where id = i.id;
    elsif v_split then
      update public.ws_task_items set outcome_note = v_note where id = i.id;
    elsif v_do = 'handed' then
      update public.ws_task_items set assignee_id = v_to, plan_date = v_date, outcome_note = v_note, carried_from = coalesce(carried_from, t.plan_date) where id = i.id;
    else
      update public.ws_task_items set outcome_note = v_note, carried_from = coalesce(carried_from, t.plan_date), carry_count = carry_count + 1 where id = i.id;
    end if;
    perform set_config('eclub.ws_points', '', true);
  end loop;

  select count(*), count(*) filter (where x.done), coalesce(array_agg(left(public.ws_item_plain(x.title), 160) order by x.sort, x.created_at) filter (where not x.done), '{}')
    into v_total, v_done, v_missing from public.ws_task_items x where x.task_id = t.id and not x.is_heading;
  if p_finish and v_done = 0 then
    raise exception 'Belum ada poin yang dikerjakan, jadi kartunya belum bisa ditutup. Pakai "Waktu kerja habis, belum selesai?" di bawah tombol.';
  end if;
  if jsonb_array_length(v_points) = 0 then return jsonb_build_object('ws', t.workspace_id, 'left', 0, 'to', '[]'::jsonb, 'handed', '[]'::jsonb); end if;

  if v_split then
    for g in select p.act, coalesce(p.who, v_who) as who, p.day, array_agg(p.item) as items from pg_temp.ws_pts p where p.act in ('later', 'handed') group by 1, 2, 3 loop
      perform public.ws_points_carry(t.id, g.items, g.who, g.day, v_routine and g.act = 'later', g.act);
    end loop;
  else
    -- Poin yang tanggalnya lebih lambat dari kartunya memakai deadline sendiri.
    update public.ws_task_items x set plan_date = p.day from pg_temp.ws_pts p where p.item = x.id and p.act = 'later' and p.day > v_min;
    if v_min > t.plan_date then
      perform set_config('eclub.ws_bypass', '1', true);
      update public.ws_tasks set plan_date = v_min, due_date = case when due_date < v_min then v_min else due_date end, followups = coalesce(followups, 0) + 1 where id = t.id;
      perform set_config('eclub.ws_bypass', '', true);
    end if;
  end if;

  -- Laporan lama yang belum diputuskan: poin yang masih menunggu ikut ke laporan baru ini.
  select v_points || coalesce(jsonb_agg(e), '[]'::jsonb) into v_points
    from public.ws_task_reports o cross join lateral jsonb_array_elements(o.points) e
    join public.ws_task_items x on x.id::text = e->>'id'
    where o.task_id = t.id and o.decided_at is null and o.kind = 'points' and x.outcome in ('not_done', 'blocked')
      and not exists (select 1 from jsonb_array_elements(v_points) n where n->>'id' = e->>'id');
  update public.ws_task_reports set decision = 'replaced', decided_at = now() where task_id = t.id and decided_at is null;
  insert into public.ws_task_reports (workspace_id, task_id, task_title, user_id, kind, report_date, plan_date, next_date, items_total, items_left, missing, points)
    values (t.workspace_id, t.id, left(t.title, 300), v_uid, 'points', v_today, (select plan_date from public.ws_tasks where id = t.id), v_min, v_total, cardinality(v_missing), v_missing, v_points)
    returning id into v_id;
  update public.ws_time_logs set ended_at = least(now(), started_at + interval '12 hours'), end_reason = 'stop'
    where user_id = v_uid and task_id = t.id and ended_at is null;

  -- Tidak ada yang dikerjakan, semua poin sudah punya status, dan tidak ada yang perlu diputuskan orang lain: kartunya ditutup.
  if not p_finish and v_done = 0
     and not exists (select 1 from public.ws_task_items x where x.task_id = t.id and not x.is_heading and x.outcome is null)
     and not exists (select 1 from jsonb_array_elements(v_points) e where e->>'do' in ('not_done', 'blocked') and not v_solo and public.ws_role(t.workspace_id) <> 'owner') then
    perform set_config('eclub.ws_bypass', '1', true);
    update public.ws_tasks set status = 'closed' where id = t.id;
    perform set_config('eclub.ws_bypass', '', true);
  end if;

  select coalesce(nullif(btrim(p.full_name), ''), 'Anggota') into v_name from public.profiles p where p.id = v_uid;
  v_name := coalesce(v_name, 'Anggota');
  -- Yang dititipi.
  insert into public.notifications (user_id, title, body, url)
    select x, left('🤝 Titipan pekerjaan · ' || t.ws_name, 120),
           left(v_name || ' menitipkan ' || (select count(*) from pg_temp.ws_pts p where p.who = x) || ' poin: ' || t.title, 300),
           '/tim/' || t.workspace_id || '/tugas/' || coalesce((select y.outcome_task from pg_temp.ws_pts p join public.ws_task_items y on y.id = p.item where p.who = x and y.outcome_task is not null limit 1), t.id)
    from unnest(v_handed) x;
  -- Atasan + pembuat tugas. Bila kartunya diajukan ACC, atasan sudah dikabari lewat ACC.
  -- Saat kartu ditutup, dikabari hanya bila ada yang perlu dibaca (alasan, kendala, atau poin yang sudah 3x ditunda).
  if not v_solo and not (p_finish and (public.ws_task_needs_acc(t.workspace_id, t.need_approval, t.repeat_id) or (v_nn + v_nb = 0 and v_worst < 3))) then
    select coalesce(array_agg(distinct x), '{}') into v_tell
      from unnest(public.ws_task_approvers(t.id) || t.created_by) x
      where x is not null and x <> v_uid and not x = any (v_handed)
        and (x = any (public.ws_task_approvers(t.id))
             or exists (select 1 from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = x and m.status = 'active'));
  end if;
  v_title := left(case when v_nb > 0 then '🆘 Ada kendala' when v_worst >= 3 then '🔁 Ada poin ditunda ' || v_worst || 'x' when v_nn > 0 then '🚫 Ada yang tidak dikerjakan' else '⏭️ Dilanjutkan' end || ' · ' || t.ws_name, 120);
  v_body := left(v_name || ': ' || left(t.title, 100) || '. ' || concat_ws(', ',
      case when v_nl > 0 then v_nl || ' poin dilanjut' end, case when v_nh > 0 then v_nh || ' dititipkan' end,
      case when v_nn > 0 then v_nn || ' tidak dikerjakan' end, case when v_nb > 0 then v_nb || ' ada kendala' end)
      || case when cardinality(v_reasons) > 0 then ' (' || array_to_string(v_reasons, '; ') || ')' else '' end, 300);
  insert into public.notifications (user_id, title, body, url)
    select x, v_title, v_body, public.ws_notice_url(x, t.workspace_id, t.id, '/today#laporan-belum') from unnest(v_tell) x;
  return jsonb_build_object('id', v_id, 'ws', t.workspace_id, 'left', jsonb_array_length(v_points), 'next', v_min, 'routine', v_routine and v_nl > 0,
    'closed', exists (select 1 from public.ws_tasks x where x.id = t.id and x.status = 'closed'), 'done', v_done,
    'to', to_jsonb(v_tell), 'title', v_title, 'body', v_body, 'handed', to_jsonb(v_handed), 'who', v_name, 'task_title', t.title, 'ws_name', t.ws_name);
end $$;
revoke execute on function public.ws_points_submit(uuid, jsonb, boolean) from public, anon;
grant execute on function public.ws_points_submit(uuid, jsonb, boolean) to authenticated;

-- 6. Laporan per poin yang perlu diputuskan: ada poin tidak dikerjakan / kendala yang belum dibereskan.
--    Kartunya boleh sudah selesai (bahkan sudah diarsipkan). Bila sudah di-ACC sesudah laporan, dianggap sudah dibaca.
create or replace function public.ws_unfinished_waiting(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ws_task_reports r join public.ws_tasks t on t.id = r.task_id join public.workspaces w on w.id = t.workspace_id
    where r.id = p_id and r.decided_at is null and not w.archived
      and ((r.kind in ('not_done', 'blocked', 'other')
            and t.status = 'open' and not t.archived and t.plan_date = r.plan_date
            and (t.late_asked_at is null or t.late_asked_at < r.created_at))
        or (r.kind = 'points' and t.status in ('open', 'done') and (t.reviewed_at is null or t.reviewed_at < r.created_at)
            and exists (select 1 from jsonb_array_elements(r.points) e join public.ws_task_items i on i.id::text = e->>'id'
                        where i.outcome in ('not_done', 'blocked') and e->>'do' in ('not_done', 'blocked'))))
  );
$$;
revoke execute on function public.ws_unfinished_waiting(uuid) from public, anon, authenticated;

create or replace function public.ws_unfinished_queue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'created_at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', r.id, 'task', t.id, 'ws', w.id, 'ws_name', w.name, 'title', t.title, 'kind', r.kind, 'note', r.note,
      'report_date', r.report_date, 'items_total', r.items_total, 'items_left', r.items_left, 'missing', to_jsonb(r.missing), 'points', r.points,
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

-- 7. Keputusan atasan. Untuk laporan per poin: ok = diterima, tomorrow = poin yang tidak dikerjakan / terkendala
--    dikerjakan lagi (jadwal rutin berikutnya, atau besok) oleh orang yang melapor.
create or replace function public.ws_unfinished_decide(p_id uuid, p_do text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_title text;
  v_body text;
  v_to uuid[] := '{}';
  v_items uuid[];
  v_who uuid;
  v_next date;
  v_day date := (now() at time zone 'Asia/Jakarta')::date + 1;
  v_go uuid;
  r record;
begin
  if p_do is null or p_do not in ('ok', 'tomorrow', 'cancel') then raise exception 'Pilihan tidak valid'; end if;
  select x.*, t.repeat_id, t.status as t_status, t.assignee_id as t_who, coalesce(t.repeat_date, t.plan_date) as t_day, w.name as ws_name into r
    from public.ws_task_reports x join public.ws_tasks t on t.id = x.task_id join public.workspaces w on w.id = x.workspace_id
    where x.id = p_id for update of x, t;
  if r.id is null or v_uid is null or not public.ws_can_acc(r.task_id, v_uid) then raise exception 'Laporan tidak ditemukan'; end if;
  if r.user_id = v_uid then raise exception 'Laporan sendiri diputuskan oleh atasan'; end if;
  if not public.ws_unfinished_waiting(p_id) then raise exception 'Laporan ini sudah diputuskan'; end if;
  if r.kind = 'points' and p_do = 'cancel' then raise exception 'Pilihan tidak valid'; end if;
  if p_do = 'tomorrow' and r.repeat_id is not null and r.kind <> 'points' then raise exception 'Tugas rutin sudah punya jadwal berikutnya'; end if;

  v_go := r.task_id;
  if r.kind = 'points' and p_do = 'tomorrow' then
    select array_agg(i.id) into v_items from public.ws_task_items i
      where i.task_id = r.task_id and i.outcome in ('not_done', 'blocked') and i.id::text in (select e->>'id' from jsonb_array_elements(r.points) e);
    v_who := coalesce((select m.user_id from public.workspace_members m where m.workspace_id = r.workspace_id and m.user_id = r.user_id and m.status = 'active'), r.t_who, v_uid);
    if r.repeat_id is null and r.t_status = 'open' then
      perform set_config('eclub.ws_points', '1', true);
      update public.ws_task_items set outcome = null, outcome_by = null, outcome_at = null, carried_from = coalesce(carried_from, r.report_date), carry_count = carry_count + 1 where id = any (v_items);
      perform set_config('eclub.ws_points', '', true);
      perform set_config('eclub.ws_bypass', '1', true);
      update public.ws_tasks set plan_date = greatest(plan_date, v_day), due_date = case when due_date < v_day then v_day else due_date end where id = r.task_id returning plan_date into v_day;
      perform set_config('eclub.ws_bypass', '', true);
    else
      if r.repeat_id is not null then
        v_next := case when exists (select 1 from public.ws_tasks n where n.repeat_id = r.repeat_id and n.status = 'open' and not n.archived and n.repeat_date > r.t_day and n.repeat_date <= v_today) then v_today
                       else public.ws_repeat_next(r.repeat_id, v_today) end;
      end if;
      v_day := coalesce(v_next, v_day);
      v_go := coalesce(public.ws_points_carry(r.task_id, v_items, v_who, v_day, v_next is not null, 'later'), r.task_id);
    end if;
  end if;

  update public.ws_task_reports set decision = p_do, decision_note = v_note, decided_by = v_uid, decided_at = now(),
      next_date = case when p_do = 'tomorrow' then v_day else next_date end
    where id = p_id;
  if p_do <> 'ok' and r.kind <> 'points' then
    perform set_config('eclub.ws_bypass', '1', true);
    if p_do = 'tomorrow' then
      update public.ws_tasks set plan_date = v_today + 1, followups = coalesce(followups, 0) + 1 where id = r.task_id;
    else
      update public.ws_tasks set status = 'closed' where id = r.task_id;
    end if;
    perform set_config('eclub.ws_bypass', '', true);
  end if;

  -- Diterima, dan memang tidak ada satu poin pun yang dikerjakan atau tersisa: kartunya ditutup supaya tidak menggantung.
  if r.kind = 'points' and p_do = 'ok' and r.t_status = 'open' and not exists (
       select 1 from public.ws_task_items i where i.task_id = r.task_id and not i.is_heading and (i.done or i.outcome is null)) then
    perform set_config('eclub.ws_bypass', '1', true);
    update public.ws_tasks set status = 'closed' where id = r.task_id;
    perform set_config('eclub.ws_bypass', '', true);
  end if;

  if exists (select 1 from public.workspace_members m where m.workspace_id = r.workspace_id and m.user_id = r.user_id and m.status = 'active') then
    v_to := array[r.user_id];
  end if;
  v_title := left(case p_do when 'ok' then '👍 Laporan Anda sudah dibaca'
                    when 'tomorrow' then '⏭️ Dikerjakan ' || case when v_day = v_today + 1 then 'besok' when v_day = v_today then 'hari ini' else to_char(v_day, 'DD/MM') end
                    else case when r.repeat_id is not null then '✅ Jadwal ini dilewati' else '✖️ Tugas dibatalkan' end end || ' · ' || r.ws_name, 120);
  v_body := left(case when cardinality(v_items) > 0 then cardinality(v_items) || ' poin dari ' else '' end || left(r.task_title, 150) || case when v_note is not null then '. ' || v_note else '' end, 300);
  insert into public.notifications (user_id, title, body, url)
    select x, v_title, v_body, '/tim/' || r.workspace_id || '/tugas/' || v_go from unnest(v_to) x;
  return jsonb_build_object('ws', r.workspace_id, 'task', r.task_id, 'go', v_go, 'to', to_jsonb(v_to), 'title', v_title, 'body', v_body);
end $$;
revoke execute on function public.ws_unfinished_decide(uuid, text, text) from public, anon;
grant execute on function public.ws_unfinished_decide(uuid, text, text) to authenticated;

-- 8. Tugas rutin harian (sama dengan SQL 077, ditambah poin titipan dari jadwal sebelumnya).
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
  -- Yang belum beres di harinya: diberi tenggat, lalu "Terlewat" bila lewat tenggat.
  perform public.ws_repeat_late(p_ws);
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
        perform public.ws_carry_place(v_new);
        perform set_config('eclub.ws_bypass', '1', true);
        v_made := v_made + 1;
      end if;
    end if;
    update public.ws_repeats set last_date = v_today where id = r.id;
  end loop;
  perform set_config('eclub.ws_bypass', '', true);
  return v_made;
end $$;
revoke execute on function public.ws_repeat_run(uuid) from public, anon;
grant execute on function public.ws_repeat_run(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
