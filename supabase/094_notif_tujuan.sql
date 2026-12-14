-- 094: Pemberitahuan langsung membuka kartu tugasnya (bukan halaman Hari ini).
-- Aman dijalankan berulang. Butuh SQL 066 + 077 sudah jalan.

-- 1. Alamat tujuan per penerima: anggota aktivitas -> kartu tugas; atasan dari Aktivitas Induk
--    (bukan anggota, tidak bisa membuka kartu) -> daftar di Hari ini seperti sebelumnya.
create or replace function public.ws_notice_url(p_user uuid, p_ws uuid, p_task uuid, p_fallback text) returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = p_user and m.status = 'active')
              then '/tim/' || p_ws || '/tugas/' || p_task else p_fallback end;
$$;
revoke execute on function public.ws_notice_url(uuid, uuid, uuid, text) from public, anon, authenticated;

-- 2. "Perlu ACC" -> kartu tugas.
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
    select x, left('🟡 Perlu ACC · ' || t.ws_name, 120), left(coalesce(v_name, 'Anggota') || ' menyelesaikan: ' || t.title || '. Cek lalu setujui atau kembalikan.', 300), public.ws_notice_url(x, t.workspace_id, t.id, '/today#acc')
    from unnest(v_to) x;
  return v_to;
end $$;

-- 3. "Masih menunggu ACC" (pengingat 2 hari) -> kartu tugas. Hasil juga membawa id tugas untuk notifikasi HP.
create or replace function public.ws_acc_remind() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t record; v_to uuid[]; v_out jsonb := '[]'::jsonb;
begin
  for t in
    select tk.id, tk.title, tk.workspace_id, tk.submitted_by, w.name as ws_name from public.ws_tasks tk join public.workspaces w on w.id = tk.workspace_id
    where tk.status = 'review' and not tk.archived and not w.archived
      and tk.review_at < now() - interval '2 days'
      and (tk.review_reminded_at is null or tk.review_reminded_at < now() - interval '2 days')
    limit 200
  loop
    select coalesce(array_agg(x), '{}') into v_to from unnest(public.ws_task_approvers(t.id)) x where public.ws_can_acc(t.id, x);
    update public.ws_tasks set review_reminded_at = now() where id = t.id;
    if cardinality(v_to) > 0 then
      insert into public.notifications (user_id, title, body, url)
        select x, left('⏰ Masih menunggu ACC · ' || t.ws_name, 120), left(t.title || ' sudah 2 hari menunggu ACC Anda.', 300), public.ws_notice_url(x, t.workspace_id, t.id, '/today#acc') from unnest(v_to) x;
      v_out := v_out || jsonb_build_object('to', to_jsonb(v_to), 'title', t.title, 'ws_name', t.ws_name, 'id', t.id, 'ws', t.workspace_id);
    end if;
  end loop;
  return v_out;
end $$;

-- 4. "Rutin belum lengkap / terlewat" untuk atasan -> kartu tugas.
create or replace function public.ws_repeat_late(p_ws uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_uid uuid := auth.uid();
  t record;
  v_until date;
  v_left int;
  v_total int;
  v_names text;
  v_who text;
  v_to uuid[];
  v_n int := 0;
  v_url text;
begin
  perform set_config('eclub.ws_bypass', '1', true);
  perform set_config('eclub.ws_late', '1', true);
  for t in
    select tk.id, tk.title, tk.workspace_id, tk.assignee_id, tk.repeat_date, tk.late_until, tk.late_extend, tk.late_notified_at,
           w.name as ws_name, coalesce(r.late_days, w.late_days, 1)::int as d
    from public.ws_tasks tk
    join public.workspaces w on w.id = tk.workspace_id
    left join public.ws_repeats r on r.id = tk.repeat_id
    where tk.repeat_id is not null and tk.status = 'open' and tk.repeat_date < v_today and not w.archived
      and (p_ws is null or tk.workspace_id = p_ws)
      and (v_uid is null or exists (select 1 from public.workspace_members m where m.workspace_id = tk.workspace_id and m.user_id = v_uid and m.status = 'active'))
    for update of tk skip locked
  loop
    -- -1 = tanpa batas. Selain itu: tanggal jadwal + tenggat, atau perpanjangan dari atasan bila lebih lama.
    v_until := case when t.d >= 0 then greatest(t.repeat_date + t.d, coalesce(t.late_extend, t.repeat_date + t.d)) end;
    v_url := '/tim/' || t.workspace_id || '/tugas/' || t.id;
    select count(*) filter (where not i.done), count(*),
           string_agg(public.ws_item_plain(i.title), ', ' order by i.sort, i.created_at) filter (where not i.done)
      into v_left, v_total, v_names
      from public.ws_task_items i where i.task_id = t.id and not coalesce(i.is_heading, false);
    select coalesce(nullif(p.full_name, ''), 'Anggota') into v_who from public.profiles p where p.id = t.assignee_id;
    v_who := coalesce(v_who, 'Tim');

    if v_until is not null and v_until < v_today then
      update public.ws_tasks set status = 'closed', late_state = 'missed', late_until = v_until where id = t.id;
      v_n := v_n + 1;
      if t.late_notified_at is null then
        select coalesce(array_agg(x), '{}') into v_to from unnest(public.ws_task_approvers(t.id)) x where x is distinct from t.assignee_id;
        insert into public.notifications (user_id, title, body, url)
          select x, left('⚠️ Rutin terlewat · ' || t.ws_name, 120),
                 left(v_who || ': ' || t.title || ' (' || to_char(t.repeat_date, 'DD/MM') || ') terlewat'
                      || case when v_left > 0 then ', kurang ' || v_left || ' poin (' || left(v_names, 120) || ')' else '' end
                      || '. Pilih Terima saja atau Minta lengkapi.', 300),
                 public.ws_notice_url(x, t.workspace_id, t.id, '/today#rutin-kurang')
          from unnest(v_to) x;
        update public.ws_tasks set late_notified_at = now() where id = t.id;
      end if;
    else
      if t.late_until is distinct from v_until then
        update public.ws_tasks set late_until = v_until where id = t.id;
      end if;
      if t.late_notified_at is null then
        select coalesce(array_agg(x), '{}') into v_to from unnest(public.ws_task_approvers(t.id)) x where x is distinct from t.assignee_id;
        insert into public.notifications (user_id, title, body, url)
          select x, left('⚠️ Rutin belum lengkap · ' || t.ws_name, 120),
                 left(v_who || ': ' || t.title || ' (' || to_char(t.repeat_date, 'DD/MM') || ') '
                      || case when v_left > 0 then 'kurang ' || v_left || ' poin (' || left(v_names, 120) || ')' else 'belum ditandai selesai' end
                      || '. Pilih Terima saja atau Minta lengkapi.', 300),
                 public.ws_notice_url(x, t.workspace_id, t.id, '/today#rutin-kurang')
          from unnest(v_to) x;
        if t.assignee_id is not null then
          insert into public.notifications (user_id, title, body, url)
          values (t.assignee_id, left('⏰ Lengkapi tugas rutin · ' || t.ws_name, 120),
                  left(t.title || ' (' || to_char(t.repeat_date, 'DD/MM') || ') '
                       || case when v_left > 0 then 'kurang ' || v_left || ' poin' else 'belum ditandai selesai' end
                       || case when v_until is null then '. Masih bisa diselesaikan.' else '. Masih bisa diselesaikan sampai ' || to_char(v_until, 'DD/MM') || '.' end, 300),
                  v_url);
        end if;
        update public.ws_tasks set late_notified_at = now() where id = t.id;
      end if;
    end if;
  end loop;
  perform set_config('eclub.ws_late', '', true);
  perform set_config('eclub.ws_bypass', '', true);
  return v_n;
end $$;
revoke execute on function public.ws_repeat_late(uuid) from public, anon;
grant execute on function public.ws_repeat_late(uuid) to authenticated, service_role;
grant execute on function public.ws_acc_notify, public.ws_acc_remind to service_role;

-- 5. Pemberitahuan lama yang masih menunjuk ke Hari ini: cari tugasnya dari nama aktivitas + judul tugas.
update public.notifications n
   set url = coalesce((
     select '/tim/' || tk.workspace_id || '/tugas/' || tk.id
       from public.ws_tasks tk
       join public.workspaces w on w.id = tk.workspace_id
       join public.workspace_members m on m.workspace_id = w.id and m.user_id = n.user_id and m.status = 'active'
      where n.title like '%· ' || w.name
        and position(tk.title in coalesce(n.body, '')) > 0
        and (n.url = '/today#acc' or (tk.repeat_date is not null and position('(' || to_char(tk.repeat_date, 'DD/MM') || ')' in coalesce(n.body, '')) > 0))
        and tk.created_at <= n.created_at
      order by length(tk.title) desc, tk.created_at desc
      limit 1
   ), n.url)
 where n.url in ('/today#acc', '/today#rutin-kurang');
