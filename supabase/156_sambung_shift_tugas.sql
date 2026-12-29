-- 156: Mulai dan selesai saling mengingatkan antara Shift dan Aktivitas (Ridha, 29 Des 2026).
--   A. shift_bridge: bisnis mana yang terhubung ke Aktivitas ini, dan tugas saya hari ini di Aktivitas bisnis itu.
--      Dipakai pop-up "Mulai shift juga?", "Mulai tugas juga?", dan "Selesaikan shift juga?".
--   B. shift_end: kasir yang mulai tanpa uang laci tetap bisa menghitung uang tunai yang ia terima.
--   C. shift_start: "tidak pegang laci" / Rp0 benar-benar tanpa uang laci. Dulu greatest(0, null) = 0, jadi tetap diminta menghitung laci.
-- Butuh SQL 135 + 137 + 154. Aman dijalankan ulang. Tidak mengubah data.

-- A.
create or replace function public.shift_bridge(p_ws uuid default null, p_shop uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with sh as (
    select s.id from public.shops s
    where public.shop_shift_ok(s.id) and (
      (p_shop is not null and s.id = p_shop)
      or (p_shop is null and p_ws is not null and public.ws_is_member(p_ws)
          and (s.workspace_id = p_ws or exists (select 1 from public.shop_links l where l.shop_id = s.id and l.kind = 'activity' and l.ref_id = p_ws))))
  ),
  ws as (select distinct z.id from sh cross join lateral public.shop_ws_ids(sh.id) z(id)),
  tk as (
    select t.id, t.workspace_id, t.title, w.name as ws_name, w.work_mode, t.started_at is not null as started, t.plan_date, t.created_at,
      exists (select 1 from public.ws_time_logs g where g.task_id = t.id and g.user_id = auth.uid() and g.ended_at is null) as running
    from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
    where t.workspace_id in (select id from ws) and not w.archived and not t.archived and t.status = 'open'
      and t.plan_date <= (now() at time zone 'Asia/Jakarta')::date
      and (t.assignee_id = auth.uid() or auth.uid() = any (t.helpers))
      and exists (select 1 from public.workspace_members m where m.workspace_id = t.workspace_id and m.user_id = auth.uid() and m.status = 'active')
  )
  select jsonb_build_object(
    'shops', coalesce((select jsonb_agg(id) from sh), '[]'::jsonb),
    'count', (select count(*) from tk),
    'running', exists (select 1 from public.ws_time_logs g where g.user_id = auth.uid() and g.ended_at is null),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'ws', x.workspace_id, 'title', x.title, 'ws_name', x.ws_name, 'timer', x.work_mode = 'task', 'started', x.started) order by x.started desc, x.plan_date, x.created_at) from (select * from tk order by started desc, plan_date, created_at limit 4) x), '[]'::jsonb));
$$;
revoke execute on function public.shift_bridge(uuid, uuid) from public, anon;
grant execute on function public.shift_bridge(uuid, uuid) to authenticated;

-- B.
create or replace function public.shift_end(p_shift uuid, p_counted bigint, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare x public.shop_shifts; s public.shops; st jsonb; v_diff bigint; v_body text;
begin
  select * into x from public.shop_shifts where id = p_shift for update;
  if x.id is null or not (x.user_id = auth.uid() or x.owner_id = auth.uid()) then raise exception 'Shift tidak ditemukan'; end if;
  if x.ended_at is not null then return x.summary; end if;
  if x.opening_cash is not null and p_counted is null and x.user_id = auth.uid() then raise exception 'Hitung uang di laci dulu, lalu isi jumlahnya'; end if;
  select * into s from public.shops where id = x.shop_id;
  -- Mulai tanpa uang laci, tapi menerima uang tunai: uangnya tetap dihitung dan dicocokkan (modal awal 0).
  if x.opening_cash is null and p_counted is not null and x.user_id = auth.uid() and exists (select 1 from public.shop_payments p where p.shift_id = x.id and p.method_kind = 'cash') then
    update public.shop_shifts set opening_cash = 0 where id = x.id;
    x.opening_cash := 0;
  end if;
  st := public.shift_stats_raw(x.id);
  v_diff := case when x.opening_cash is null or p_counted is null then null else p_counted - (st ->> 'expected')::bigint end;
  st := st || jsonb_build_object('diff', v_diff);
  update public.shop_shifts set ended_at = now(), end_reason = case when x.user_id = auth.uid() then 'self' else 'owner' end, expected_cash = (st ->> 'expected')::bigint, counted_cash = case when x.opening_cash is null then null else p_counted end,
    note = left(nullif(btrim(coalesce(p_note, '')), ''), 500), summary = st where id = x.id;
  -- Timer tugas yang masih berjalan di Aktivitas bisnis ini ikut berhenti.
  update public.ws_time_logs l set ended_at = now(), end_reason = 'stop' where l.user_id = x.user_id and l.ended_at is null and l.workspace_id in (select public.shop_ws_ids(x.shop_id));
  if x.owner_id <> auth.uid() then
    v_body := concat_ws(' · ',
      to_char(x.started_at at time zone public.shop_tz(s.id), 'HH24.MI') || '–' || to_char(now() at time zone public.shop_tz(s.id), 'HH24.MI'),
      case when (st ->> 'orders')::int > 0 then (st ->> 'orders') || ' transaksi, omzet ' || public.biz_rp((st ->> 'sales')::bigint) end,
      case when v_diff = 0 then 'uang laci pas' when v_diff < 0 then 'uang laci KURANG ' || public.biz_rp(-v_diff) when v_diff > 0 then 'uang laci lebih ' || public.biz_rp(v_diff) end,
      case when jsonb_array_length(st -> 'tasks') > 0 then jsonb_array_length(st -> 'tasks') || ' tugas selesai' end,
      case when x.late_min >= 10 then 'terlambat ' || case when x.late_min >= 60 then x.late_min / 60 || ' jam ' else '' end || x.late_min % 60 || ' menit' end);
    perform public.biz_alert(s.id, x.owner_id, x.user_name || ' selesai shift ' || x.plan_name, v_body, '/api/bisnis/pilih?id=' || s.id || '&ke=shift-' || x.id);
  elsif x.user_id is not null and x.user_id <> auth.uid() then
    perform public.biz_alert(s.id, x.user_id, 'Shift Anda ditutup pemilik', s.name || ', shift ' || x.plan_name || '.', '/shift');
  end if;
  return st;
end $$;
revoke execute on function public.shift_end(uuid, bigint, text) from public, anon;
grant execute on function public.shift_end(uuid, bigint, text) to authenticated;

-- C.
create or replace function public.shift_start(p_shop uuid, p_plan uuid, p_opening bigint) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.shops; pl public.shop_shift_plans; v_id uuid; v_tz text; v_local timestamp; v_day date; v_from timestamptz; v_to timestamptz; v_late int := 0; v_name text; v_duty text;
begin
  if not public.shop_shift_ok(p_shop) then raise exception 'Anda belum masuk tim bisnis ini'; end if;
  select id into v_id from public.shop_shifts where user_id = auth.uid() and ended_at is null;
  if v_id is not null then
    if exists (select 1 from public.shop_shifts where id = v_id and shop_id = p_shop) then return v_id; end if;
    raise exception 'Anda masih punya shift yang berjalan di bisnis lain. Selesaikan dulu.';
  end if;
  select * into s from public.shops where id = p_shop;
  v_tz := public.shop_tz(p_shop); v_local := now() at time zone v_tz; v_day := v_local::date;
  if p_plan is not null then
    select * into pl from public.shop_shift_plans where id = p_plan and shop_id = p_shop and active;
    if pl.id is null then raise exception 'Jadwal shift tidak ditemukan'; end if;
    -- Shift malam yang dimulai lewat tengah malam tetap milik hari sebelumnya.
    if pl.end_time <= pl.start_time and v_local::time < pl.end_time then v_day := v_day - 1; end if;
    v_from := (v_day + pl.start_time) at time zone v_tz;
    v_to := ((case when pl.end_time <= pl.start_time then v_day + 1 else v_day end) + pl.end_time) at time zone v_tz;
    v_late := greatest(0, floor(extract(epoch from (now() - v_from)) / 60)::int);
    -- Sudah pernah masuk shift ini hari ini (mis. sehabis istirahat): tidak dihitung terlambat lagi.
    if exists (select 1 from public.shop_shifts x where x.user_id = auth.uid() and x.plan_id = pl.id and x.work_date = v_day) then v_late := 0; end if;
    select duty into v_duty from public.shop_shift_people where plan_id = pl.id and user_id = auth.uid();
  end if;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Anggota'), 60) into v_name from public.profiles where id = auth.uid();
  insert into public.shop_shifts (shop_id, owner_id, user_id, user_name, plan_id, plan_name, duty, work_date, plan_start, plan_end, late_min, opening_cash)
  values (s.id, s.owner_id, auth.uid(), v_name, pl.id, coalesce(pl.name, 'Tanpa jadwal'), v_duty, v_day, v_from, v_to, v_late,
    case when p_opening > 0 and public.shop_can(p_shop, 'kasir') then p_opening end)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.shift_start(uuid, uuid, bigint) from public, anon;
grant execute on function public.shift_start(uuid, uuid, bigint) to authenticated;
