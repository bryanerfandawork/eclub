-- 095: Daftar "butuh perhatianmu" di Hari ini hilang setelah atasan memutuskan.
-- Aman dijalankan berulang. Butuh SQL 066 + 077 (+ 094) sudah jalan.
--
-- Masalah: tugas rutin yang sudah "Dikembalikan" / "Minta lengkapi" berstatus terbuka lagi,
-- jadi tetap muncul di "Tugas rutin belum lengkap" padahal atasan sudah memutuskan.
-- Sekarang: selama orangnya masih diberi waktu memperbaiki, tugas itu tidak muncul di daftar atasan.
-- Muncul lagi hanya kalau ada hal baru: diajukan lagi (masuk Perlu ACC) atau lewat batas waktu (Terlewat).
-- Tugas rutin yang dijadwal ulang ke depan juga tidak muncul (dan batas waktunya ikut tanggal baru).

-- 1. Daftar "Tugas rutin belum lengkap" untuk atasan.
create or replace function public.ws_late_queue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'repeat_date', x->>'title'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', t.id, 'ws', w.id, 'ws_name', w.name, 'title', t.title, 'repeat_date', t.repeat_date,
      'status', t.status, 'late_until', t.late_until, 'asked_at', t.late_asked_at,
      'who', coalesce(nullif(p.full_name, ''), 'Anggota'),
      'items_done', (select count(*) from public.ws_task_items i where i.task_id = t.id and i.done and not coalesce(i.is_heading, false)),
      'items_total', (select count(*) from public.ws_task_items i where i.task_id = t.id and not coalesce(i.is_heading, false)),
      'missing', coalesce((select jsonb_agg(public.ws_item_plain(i.title) order by i.sort, i.created_at) from public.ws_task_items i
                           where i.task_id = t.id and not i.done and not coalesce(i.is_heading, false)), '[]'::jsonb),
      'member', public.ws_is_member(w.id)
    ) as x
    from public.ws_tasks t
    join public.workspaces w on w.id = t.workspace_id
    left join public.profiles p on p.id = t.assignee_id
    where t.repeat_id is not null and t.repeat_date < (now() at time zone 'Asia/Jakarta')::date and not w.archived
      and (t.status = 'open' or (t.status = 'closed' and t.late_state = 'missed' and not t.archived))
      -- Sudah diputuskan atasan (Dikembalikan / Minta lengkapi) dan masih dalam waktu perbaikan: tunggu orangnya.
      and not (t.status = 'open' and t.reviewed_at is not null and coalesce(t.review_count, 0) > 0 and t.review_note is not null
               and (t.late_until is null or t.late_until >= (now() at time zone 'Asia/Jakarta')::date))
      -- Dijadwal ulang ke hari ini / ke depan: belum perlu diputuskan.
      and not (t.status = 'open' and t.plan_date >= (now() at time zone 'Asia/Jakarta')::date)
      and t.assignee_id is distinct from auth.uid()
      and (public.ws_is_member(w.id)
           or exists (select 1 from public.ws_links l where l.child_id = w.id and l.status = 'active' and public.ws_is_leader(l.parent_id)))
      and public.ws_can_acc(t.id, auth.uid())
    limit 50
  ) q;
$$;
revoke execute on function public.ws_late_queue() from public, anon;
grant execute on function public.ws_late_queue() to authenticated;

-- 2. Batas waktu tugas rutin ikut tanggal jadwal ulang (kalau dijadwal ulang ke depan).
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
    select tk.id, tk.title, tk.workspace_id, tk.assignee_id, tk.repeat_date, greatest(tk.repeat_date, coalesce(tk.plan_date, tk.repeat_date)) as base_date, tk.late_until, tk.late_extend, tk.late_notified_at,
           w.name as ws_name, coalesce(r.late_days, w.late_days, 1)::int as d
    from public.ws_tasks tk
    join public.workspaces w on w.id = tk.workspace_id
    left join public.ws_repeats r on r.id = tk.repeat_id
    where tk.repeat_id is not null and tk.status = 'open' and tk.repeat_date < v_today and not w.archived
      and (p_ws is null or tk.workspace_id = p_ws)
      and (v_uid is null or exists (select 1 from public.workspace_members m where m.workspace_id = tk.workspace_id and m.user_id = v_uid and m.status = 'active'))
    for update of tk skip locked
  loop
    -- -1 = tanpa batas. Selain itu: tanggal jadwal (atau jadwal ulang) + tenggat, atau perpanjangan dari atasan bila lebih lama.
    v_until := case when t.d >= 0 then greatest(t.base_date + t.d, coalesce(t.late_extend, t.base_date + t.d)) end;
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

notify pgrst, 'reload schema';
