-- 158: Pengingat dan tenggang waktu shift (Ridha, 31 Des 2026).
--   A. Tenggang waktu per bisnis: shops.pos.shift_grace (menit, bawaan 10). Mulai di dalam tenggang = tepat waktu.
--   B. Pengingat ke HP petugas: 30 menit dan sekitar 5 menit sebelum mulai, lalu sekali lagi setelah jam mulai.
--   C. Jadwal yang dibuat / diubah pada hari yang sama tetap diingatkan. Dulu jadwal yang disimpan setelah jam mulainya
--      tidak memunculkan pengingat apa pun, dan jadwal yang jamnya digeser tidak diingatkan ulang.
-- Butuh SQL 135 + 156. Aman dijalankan ulang.

create or replace function public.shop_shift_grace(p_shop uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when s.pos ->> 'shift_grace' ~ '^\d{1,2}$' then least(60, (s.pos ->> 'shift_grace')::int) end from public.shops s where s.id = p_shop), 10);
$$;
revoke execute on function public.shop_shift_grace(uuid) from public, anon, authenticated;

-- Dulu terlambat di bawah 10 menit dianggap tepat waktu; sekarang angkanya disimpan 0. Hanya saat pertama dijalankan.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'shop_shift_plans' and column_name = 'time_set_at') then
    update public.shop_shifts set late_min = 0 where late_min between 1 and 9;
  end if;
end $$;

-- Kapan jam mulai jadwal terakhir disimpan.
alter table public.shop_shift_plans add column if not exists time_set_at timestamptz;
update public.shop_shift_plans set time_set_at = created_at where time_set_at is null;
alter table public.shop_shift_plans alter column time_set_at set default now();
alter table public.shop_shift_plans alter column time_set_at set not null;

create or replace function public.shop_shift_time_set() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.start_time is distinct from old.start_time then
    new.time_set_at := now();
    delete from public.shop_shift_alerts where plan_id = new.id and kind <> 'open' and day >= current_date - 1;
  end if;
  return new;
end $$;
drop trigger if exists shop_shift_time_set on public.shop_shift_plans;
create trigger shop_shift_time_set before update of start_time on public.shop_shift_plans for each row execute function public.shop_shift_time_set();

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
    -- Jadwal yang jamnya baru dibuat / diubah setelah shift mulai: dihitung dari saat jadwal itu disimpan.
    v_late := greatest(0, floor(extract(epoch from (now() - greatest(v_from, pl.time_set_at))) / 60)::int);
    -- Masih dalam tenggang waktu = tepat waktu.
    if v_late <= public.shop_shift_grace(p_shop) then v_late := 0; end if;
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
      case when x.late_min > 0 then 'terlambat ' || case when x.late_min >= 60 then x.late_min / 60 || ' jam ' else '' end || x.late_min % 60 || ' menit' end);
    perform public.biz_alert(s.id, x.owner_id, x.user_name || ' selesai shift ' || x.plan_name, v_body, '/api/bisnis/pilih?id=' || s.id || '&ke=shift-' || x.id);
  elsif x.user_id is not null and x.user_id <> auth.uid() then
    perform public.biz_alert(s.id, x.user_id, 'Shift Anda ditutup pemilik', s.name || ', shift ' || x.plan_name || '.', '/shift');
  end if;
  return st;
end $$;
revoke execute on function public.shift_end(uuid, bigint, text) from public, anon;
grant execute on function public.shift_end(uuid, bigint, text) to authenticated;

create or replace function public.shop_shift_tick() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_late_at timestamptz; v_kind text; v_n int := 0; v_ins int; st jsonb; v_end timestamptz;
begin
  for r in
    select z.*, s.id as shop_id, s.name as shop_name, s.owner_id, pl.name as plan_name, pl.time_set_at, public.shop_shift_grace(s.id) as grace, public.shop_tz(s.id) as tz, split_part(coalesce(nullif(btrim(p.full_name), ''), p.username, 'Anggota'), ' ', 1) as who
    from public.shops s cross join lateral public.shop_roster_raw(s.id, (now() at time zone public.shop_tz(s.id))::date - 1, (now() at time zone public.shop_tz(s.id))::date) z
    join public.shop_shift_plans pl on pl.id = z.plan_id join public.profiles p on p.id = z.user_id
    where exists (select 1 from public.shop_shift_plans a where a.shop_id = s.id and a.active) and public.shop_owner_active(s.owner_id)
      and now() between z.starts - interval '30 minutes' and least(z.ends, z.starts + interval '2 hours')
      and not exists (select 1 from public.shop_shifts x where x.user_id = z.user_id and x.plan_id = z.plan_id and x.work_date = z.day)
  loop
    v_late_at := r.starts + make_interval(mins => r.grace);
    v_kind := case when now() >= r.starts - interval '7 minutes' and now() < r.starts then 'near' when now() < r.starts then 'soon'
      -- Jadwal yang baru disimpan setelah jam mulainya: orangnya tetap diingatkan, pemilik tidak dikabari "belum mulai".
      when r.time_set_at < r.starts and now() >= r.starts + make_interval(mins => greatest(30, r.grace)) then 'absent'
      when now() >= r.starts + make_interval(mins => case when r.grace >= 10 then 5 else 0 end) then 'late' end;
    if v_kind is null or (v_kind = 'absent' and r.user_id = r.owner_id) then continue; end if;
    insert into public.shop_shift_alerts (plan_id, user_id, day, kind) values (r.plan_id, r.user_id, r.day, v_kind) on conflict do nothing;
    get diagnostics v_ins = row_count;
    if v_ins = 0 then continue; end if;
    v_n := v_n + 1;
    if v_kind = 'soon' then perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' mulai ' || to_char(r.starts at time zone r.tz, 'HH24.MI'), r.shop_name || '. Tekan Mulai shift saat Anda tiba. Semangat!', '/shift');
    elsif v_kind = 'near' then perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' mulai ' || to_char(r.starts at time zone r.tz, 'HH24.MI') || ', sebentar lagi', 'Sudah di ' || r.shop_name || '? Tekan di sini untuk mulai shift.', '/shift');
    elsif v_kind = 'late' then perform public.biz_alert(r.shop_id, r.user_id, 'Sudah di tempat? Mulai shift ' || r.plan_name, 'Jadwal ' || r.shop_name || ' mulai ' || to_char(r.starts at time zone r.tz, 'HH24.MI') || case when now() < v_late_at then '. Masih ada waktu sampai ' || to_char(v_late_at at time zone r.tz, 'HH24.MI') || ' sebelum dihitung terlambat.' else '. Tekan Mulai shift supaya jam kerja Anda tercatat.' end, '/shift');
    else perform public.biz_alert(r.shop_id, r.owner_id, r.who || ' belum mulai shift ' || r.plan_name, r.shop_name || ', jadwalnya ' || to_char(r.starts at time zone r.tz, 'HH24.MI') || '. Mungkin perlu dihubungi atau diganti.', '/api/bisnis/pilih?id=' || r.shop_id || '&ke=shift'); end if;
  end loop;

  for r in select x.*, s.name as shop_name from public.shop_shifts x join public.shops s on s.id = x.shop_id where x.ended_at is null and x.user_id is not null and (now() > x.plan_end + interval '30 minutes' or now() > x.started_at + interval '12 hours') for update of x skip locked loop
    if now() > greatest(r.plan_end, r.started_at + interval '1 hour') + interval '4 hours' or now() > r.started_at + interval '16 hours' then
      -- Jam kerja dihitung sampai jadwal selesai (bukan sampai ditutup otomatis).
      v_end := case when r.plan_end > r.started_at then r.plan_end else now() end;
      update public.shop_shifts set ended_at = v_end where id = r.id;
      st := public.shift_stats_raw(r.id);
      update public.shop_shifts set end_reason = 'auto', expected_cash = (st ->> 'expected')::bigint, summary = st || '{"diff": null}'::jsonb where id = r.id;
      perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' ditutup otomatis', 'Anda lupa menekan Selesai shift di ' || r.shop_name || '.' || case when r.opening_cash is not null then ' Uang laci belum dihitung, kabari pemilik.' else '' end, '/shift');
      if r.owner_id <> r.user_id then perform public.biz_alert(r.shop_id, r.owner_id, 'Shift ' || r.user_name || ' ditutup otomatis', 'Shift ' || r.plan_name || ' tidak ditutup.' || case when r.opening_cash is not null then ' Uang laci belum dihitung.' else '' end, '/api/bisnis/pilih?id=' || r.shop_id || '&ke=shift-' || r.id); end if;
      v_n := v_n + 1;
    elsif r.plan_id is not null then
      insert into public.shop_shift_alerts (plan_id, user_id, day, kind) values (r.plan_id, r.user_id, r.work_date, 'open') on conflict do nothing;
      get diagnostics v_ins = row_count;
      if v_ins > 0 then
        perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' sudah selesai?', 'Jangan lupa tekan Selesai shift' || case when r.opening_cash is not null then ' dan hitung uang laci' else '' end || ' di ' || r.shop_name || '. Terima kasih kerja kerasnya hari ini!', '/shift');
        v_n := v_n + 1;
      end if;
    end if;
  end loop;
  delete from public.shop_shift_alerts where day < current_date - 14;
  return v_n;
end $$;
revoke execute on function public.shop_shift_tick() from public, anon, authenticated;
grant execute on function public.shop_shift_tick() to service_role;

create or replace function public.payroll_suggest(p_shop uuid, p_period text)
returns table (staff_id uuid, work_minutes int, tasks_done int, talangan bigint, shift_minutes int, shift_count int, shift_late int)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shops; v_from timestamptz; v_to timestamptz; v_book uuid;
begin
  if not public.payroll_ok(p_shop) or p_period !~ '^\d{4}-(0[1-9]|1[0-2])$' then return; end if;
  select * into s from public.shops where id = p_shop;
  v_from := (p_period || '-01 00:00:00+07')::timestamptz;
  v_to := v_from + interval '1 month';
  select k.book_id into v_book from public.fin_pockets k where k.id = s.pocket_id;
  return query
    select st.id,
      coalesce((select sum(extract(epoch from (least(coalesce(t.ended_at, now()), v_to) - greatest(t.started_at, v_from))) / 60)::int
        from public.ws_time_logs t where s.workspace_id is not null and t.workspace_id = s.workspace_id and t.user_id = st.user_id
          and t.started_at < v_to and coalesce(t.ended_at, now()) > v_from), 0),
      coalesce((select count(*)::int from public.ws_tasks k where s.workspace_id is not null and k.workspace_id = s.workspace_id
          and k.assignee_id = st.user_id and k.status = 'done' and k.done_at >= v_from and k.done_at < v_to), 0),
      coalesce((select sum(case when a.kind = 'lend' then a.amount else -a.amount end)::bigint
        from public.fin_advances a where v_book is not null and a.book_id = v_book and a.user_id = st.user_id), 0),
      coalesce(h.mins, 0), coalesce(h.n, 0), coalesce(h.late, 0)
    from public.payroll_staff st
    left join lateral (
      select (sum(extract(epoch from (x.ended_at - x.started_at))) / 60)::int as mins, count(distinct (x.work_date, x.plan_name))::int as n, (count(*) filter (where x.late_min > 0))::int as late
      from public.shop_shifts x where x.shop_id = p_shop and x.user_id = st.user_id and x.ended_at is not null and to_char(x.work_date, 'YYYY-MM') = p_period) h on true
    where st.shop_id = p_shop and st.active and st.user_id is not null;
end $$;
revoke execute on function public.payroll_suggest(uuid, text) from public, anon;
grant execute on function public.payroll_suggest(uuid, text) to authenticated;
