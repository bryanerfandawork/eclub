-- 184: Shift ikut ditutup dengan jam yang benar (Ridha, 1 Jan 2027: tugas sudah dikirim 19.05, shift masih berjalan 22.19).
--   A. shift_bridge: menghitung tugas milik sendiri, terpisah dari tugas orang lain yang ia bantu.
--   B. shift_end: jam selesai yang sebenarnya bisa dipilih saat telat menutup. closed_at = kapan tombolnya ditekan.
--   C. Pengingat menutup shift: saat jam selesai, 30 menit kemudian, lalu ke pemilik setelah 1 jam.
--   D. Kabar itu hilang sendiri begitu shift ditutup.
-- Butuh SQL 135, 156, 158, dan 172. Aman dijalankan ulang. Tidak mengubah data lama.

do $$ begin
  if to_regprocedure('public.shop_shift_grace(uuid)') is null then raise exception 'Jalankan SQL 158 dulu, lalu jalankan file ini lagi.'; end if;
  if to_regprocedure('public.notif_book_debt_trg()') is null then raise exception 'Jalankan SQL 172 dulu, lalu jalankan file ini lagi.'; end if;
end $$;

alter table public.shop_shifts add column if not exists closed_at timestamptz;
alter table public.shop_shifts add column if not exists end_step int not null default 0;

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
    select t.id, t.workspace_id, t.title, w.name as ws_name, w.work_mode, t.started_at is not null as started, t.assignee_id is not distinct from auth.uid() as own, t.plan_date, t.created_at,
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
    'own', (select count(*) from tk where own),
    'running', exists (select 1 from public.ws_time_logs g where g.user_id = auth.uid() and g.ended_at is null),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'ws', x.workspace_id, 'title', x.title, 'ws_name', x.ws_name, 'timer', x.work_mode = 'task', 'started', x.started) order by x.started desc, x.plan_date, x.created_at) from (select * from tk order by started desc, plan_date, created_at limit 4) x), '[]'::jsonb));
$$;
revoke execute on function public.shift_bridge(uuid, uuid) from public, anon;
grant execute on function public.shift_bridge(uuid, uuid) to authenticated;

-- B. Versi lama (3 isian) dibuang supaya tidak rancu; panggilan dengan 3 isian tetap jalan.
drop function if exists public.shift_end(uuid, bigint, text);
create or replace function public.shift_end(p_shift uuid, p_counted bigint, p_note text, p_ended timestamptz default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare x public.shop_shifts; s public.shops; st jsonb; v_diff bigint; v_body text; v_end timestamptz; v_last timestamptz; v_hours text;
begin
  select * into x from public.shop_shifts where id = p_shift for update;
  if x.id is null or not (x.user_id = auth.uid() or x.owner_id = auth.uid()) then raise exception 'Shift tidak ditemukan'; end if;
  if x.ended_at is not null then return x.summary; end if;
  if x.opening_cash is not null and p_counted is null and x.user_id = auth.uid() then raise exception 'Hitung uang di laci dulu, lalu isi jumlahnya'; end if;
  select * into s from public.shops where id = x.shop_id;
  -- Jam selesai yang sebenarnya, dipilih saat shift telat ditutup. Tidak boleh sebelum mulai, sesudah sekarang, atau sebelum transaksi terakhir.
  v_end := least(now(), coalesce(p_ended, now()));
  if v_end <= x.started_at then raise exception 'Jam selesai harus sesudah jam mulai shift (%)', to_char(x.started_at at time zone public.shop_tz(s.id), 'HH24.MI'); end if;
  if p_ended is not null then
    select max(t.at) into v_last from (select p.created_at as at from public.shop_payments p where p.shift_id = x.id union all select c.created_at from public.shop_shift_cash c where c.shift_id = x.id) t;
    if v_end < date_trunc('minute', v_last) then raise exception 'Masih ada transaksi jam % di shift ini. Pilih jam selesai sesudahnya.', to_char(v_last at time zone public.shop_tz(s.id), 'HH24.MI'); end if;
  end if;
  v_hours := to_char(x.started_at at time zone public.shop_tz(s.id), 'HH24.MI') || '–' || to_char(v_end at time zone public.shop_tz(s.id), 'HH24.MI')
    || case when now() - v_end > interval '5 minutes' then ' (ditutup ' || to_char(now() at time zone public.shop_tz(s.id), 'HH24.MI') || ')' else '' end;
  -- Mulai tanpa uang laci, tapi menerima uang tunai: uangnya tetap dihitung dan dicocokkan (modal awal 0).
  if x.opening_cash is null and p_counted is not null and x.user_id = auth.uid() and exists (select 1 from public.shop_payments p where p.shift_id = x.id and p.method_kind = 'cash') then
    update public.shop_shifts set opening_cash = 0 where id = x.id;
    x.opening_cash := 0;
  end if;
  st := public.shift_stats_raw(x.id);
  v_diff := case when x.opening_cash is null or p_counted is null then null else p_counted - (st ->> 'expected')::bigint end;
  st := st || jsonb_build_object('diff', v_diff);
  update public.shop_shifts set ended_at = v_end, closed_at = now(), end_reason = case when x.user_id = auth.uid() then 'self' else 'owner' end, expected_cash = (st ->> 'expected')::bigint, counted_cash = case when x.opening_cash is null then null else p_counted end,
    note = left(nullif(btrim(coalesce(p_note, '')), ''), 500), summary = st where id = x.id;
  -- Timer tugas yang masih berjalan di Aktivitas bisnis ini ikut berhenti.
  update public.ws_time_logs l set ended_at = greatest(l.started_at, v_end), end_reason = 'stop' where l.user_id = x.user_id and l.ended_at is null and l.workspace_id in (select public.shop_ws_ids(x.shop_id));
  if x.owner_id <> auth.uid() then
    v_body := concat_ws(' · ',
      v_hours,
      case when (st ->> 'orders')::int > 0 then (st ->> 'orders') || ' transaksi, omzet ' || public.biz_rp((st ->> 'sales')::bigint) end,
      case when v_diff = 0 then 'uang laci pas' when v_diff < 0 then 'uang laci KURANG ' || public.biz_rp(-v_diff) when v_diff > 0 then 'uang laci lebih ' || public.biz_rp(v_diff) end,
      case when jsonb_array_length(st -> 'tasks') > 0 then jsonb_array_length(st -> 'tasks') || ' tugas selesai' end,
      case when x.late_min > 0 then 'terlambat ' || case when x.late_min >= 60 then x.late_min / 60 || ' jam ' else '' end || x.late_min % 60 || ' menit' end);
    perform public.biz_alert(s.id, x.owner_id, x.user_name || ' selesai shift ' || x.plan_name, v_body, '/api/bisnis/pilih?id=' || s.id || '&ke=shift-' || x.id);
  elsif x.user_id is not null and x.user_id <> auth.uid() then
    perform public.biz_alert(s.id, x.user_id, 'Shift Anda ditutup pemilik', s.name || ', shift ' || x.plan_name || '. Jam kerja tercatat ' || v_hours || '.', '/shift');
  end if;
  return st;
end $$;
revoke execute on function public.shift_end(uuid, bigint, text, timestamptz) from public, anon;
grant execute on function public.shift_end(uuid, bigint, text, timestamptz) to authenticated;

-- C.
create or replace function public.shop_shift_tick() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_late_at timestamptz; v_kind text; v_n int := 0; v_ins int; st jsonb; v_end timestamptz; v_step int;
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

  -- Shift yang masih berjalan padahal jadwalnya sudah selesai (tanpa jadwal: sesudah 9 jam).
  -- Tahap 1 saat jam selesai, tahap 2 sesudah 30 menit (keduanya ke orangnya), tahap 3 sesudah 1 jam (ke pemilik), lalu ditutup otomatis.
  for r in
    select z.* from (
      select x.*, s.name as shop_name, public.shop_tz(s.id) as tz, case when x.plan_end is null then x.started_at + interval '9 hours' else greatest(x.plan_end, x.started_at + interval '1 hour') end as due
      from public.shop_shifts x join public.shops s on s.id = x.shop_id where x.ended_at is null and x.user_id is not null for update of x skip locked) z
    where now() >= z.due or now() > z.started_at + interval '16 hours'
  loop
    if now() > r.due + (case when r.plan_end is null then interval '3 hours' else interval '4 hours' end) or now() > r.started_at + interval '16 hours' then
      -- Jam kerja dihitung sampai jadwal selesai (bukan sampai ditutup otomatis).
      v_end := case when r.plan_end > r.started_at then r.plan_end else now() end;
      update public.shop_shifts set ended_at = v_end, closed_at = now() where id = r.id;
      st := public.shift_stats_raw(r.id);
      update public.shop_shifts set end_reason = 'auto', expected_cash = (st ->> 'expected')::bigint, summary = st || '{"diff": null}'::jsonb where id = r.id;
      perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' ditutup otomatis', 'Anda lupa menekan Selesai shift di ' || r.shop_name || '.' || case when r.opening_cash is not null then ' Uang laci belum dihitung, kabari pemilik.' else '' end, '/shift');
      if r.owner_id <> r.user_id then perform public.biz_alert(r.shop_id, r.owner_id, 'Shift ' || r.user_name || ' ditutup otomatis', 'Shift ' || r.plan_name || ' tidak ditutup.' || case when r.opening_cash is not null then ' Uang laci belum dihitung.' else '' end, '/api/bisnis/pilih?id=' || r.shop_id || '&ke=shift-' || r.id); end if;
      v_n := v_n + 1;
      continue;
    end if;
    v_step := case when now() >= r.due + interval '1 hour' then 3 when now() >= r.due + interval '30 minutes' then 2 else 1 end;
    if r.end_step >= v_step then continue; end if;
    update public.shop_shifts set end_step = v_step where id = r.id;
    if v_step = 1 then
      perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' sudah selesai?', case when r.plan_end is null then 'Shift Anda di ' || r.shop_name || ' sudah berjalan 9 jam.' else 'Jadwal ' || r.shop_name || ' sampai ' || to_char(r.plan_end at time zone r.tz, 'HH24.MI') || '.' end
        || ' Kalau sudah pulang, tekan di sini untuk Selesai shift' || case when r.opening_cash is not null then ' dan hitung uang laci' else '' end || '.', '/shift?selesai=1');
    elsif v_step = 2 then
      perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' sudah selesai? Masih berjalan', 'Jam kerja Anda di ' || r.shop_name || ' masih dihitung. Sudah pulang dari tadi? Tekan di sini, jam selesai yang sebenarnya bisa dipilih.', '/shift?selesai=1');
    elsif r.owner_id <> r.user_id then
      perform public.biz_alert(r.shop_id, r.owner_id, r.user_name || ' belum menutup shift ' || r.plan_name, r.shop_name || case when r.plan_end is null then ', sudah berjalan sejak ' || to_char(r.started_at at time zone r.tz, 'HH24.MI') else ', jadwalnya sampai ' || to_char(r.plan_end at time zone r.tz, 'HH24.MI') end
        || '. Masih bekerja, atau lupa? Anda bisa menutupnya dengan jam yang benar.', '/api/bisnis/pilih?id=' || r.shop_id || '&ke=shift-' || r.id);
    end if;
    v_n := v_n + 1;
  end loop;
  delete from public.shop_shift_alerts where day < current_date - 14;
  return v_n;
end $$;
revoke execute on function public.shop_shift_tick() from public, anon, authenticated;
grant execute on function public.shop_shift_tick() to service_role;

-- D.
create or replace function public.notif_shift_end_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
    where resolved_at is null and ((user_id = new.user_id and title like 'Shift % sudah selesai?%')
      or (user_id = new.owner_id and title like '% belum menutup shift %' and split_part(url, '#', 1) = '/api/bisnis/pilih?id=' || new.shop_id || '&ke=shift-' || new.id));
  return null;
exception when others then return null;
end $$;
revoke execute on function public.notif_shift_end_trg() from public, anon, authenticated;
drop trigger if exists zz_notif_shift_end on public.shop_shifts;
create trigger zz_notif_shift_end after update of ended_at on public.shop_shifts for each row when (old.ended_at is null and new.ended_at is not null) execute function public.notif_shift_end_trg();

-- Cocokkan semua pemberitahuan satu orang (menggantikan versi 172).
create or replace function public.notif_sync(p_user uuid, p_path text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_before int; v_after int; v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  -- Sudah dibuka tapi urusannya belum selesai: menyala lagi mulai besoknya, sekali sehari (Ridha, 1 Jan 2027). Tanpa bunyi di HP.
  -- Yang ternyata sudah beres langsung dipadamkan lagi oleh pencocokan di bawah. Yang digeser (resolved_at) tidak kembali.
  -- Hanya kabar yang dibuka sejak 1 Jan 2027, supaya kabar lama tidak menyala bersamaan. Tugas yang jadwalnya belum tiba menunggu harinya.
  update public.notifications n set read_at = null
    where n.user_id = p_user and n.resolved_at is null and n.read_at >= timestamptz '2027-01-01 00:00+07'
      and (n.read_at at time zone 'Asia/Jakarta')::date < v_today
      and (n.title like any (array['Tugas baru%', 'Tugas untuk Anda%', 'Tugas produksi baru%', 'Tugas dari rapat%', '📋 %', '🤝 Titipan pekerjaan%', '☑ Checklist lengkap%', '↩️ %', '⏰ %', '⏱️ Timer masih berjalan%',
          '🟡 %', '⚠️ %', '🚫 %', '🆘 %', '📝 Belum selesai%', '🔁 Ada poin ditunda%', '🗑️ Minta izin hapus%', '💰 Laporan uang%', 'Menunggu ACC Anda: #%', '% minta batal #%', '% minta ubah #%',
          '🛍️ Pesanan baru%', '📦 Stok masih menipis%', '🏭 Perlu produksi: %', 'Konfirmasi hasil produksi', 'Undangan bergabung%', '% mengajak Anda mengelola %', 'Ajakan berteman', '🌟 Ajakan mimpi bersama%',
          '🎁 Ada hadiah%', 'Permintaan bergabung ke %', '📅 Undangan acara', 'Shift % sudah selesai?%', '% belum menutup shift %', '👷 Gajian %', '3 hari lagi: tagihan %', 'Besok jatuh tempo: %', 'Hari ini jatuh tempo: %', 'Hari ini jadwal % membayar%', '% jatuh tempo %'])
        or n.title ~ '^(🧾|🤲) Harus (dibayar|diterima) ' or (n.title like '📌 %' and n.title not like '%menyebut Anda%') or n.url ~ '^/pengingat/[0-9a-f-]{36}')
      and not exists (select 1 from public.notifications b where b.user_id = p_user and b.title = n.title and b.url is not distinct from n.url and (b.created_at, b.id) > (n.created_at, n.id))
      and not exists (select 1 from public.ws_tasks t where n.title like 'Tugas %' and split_part(n.url, '#', 1) = '/tim/' || t.workspace_id || '/tugas/' || t.id and t.plan_date > v_today);

  select count(*) into v_before from public.notifications where user_id = p_user and read_at is null;
  if v_before = 0 then return 0; end if;

  if p_path is not null then
    update public.notifications set read_at = now() where user_id = p_user and read_at is null
      and p_path in (split_part(url, '#', 1), split_part(split_part(url, '#', 1), '?', 1));
  end if;

  for r in
    select distinct split_part(split_part(split_part(url, '#', 1), '?', 1), '/', 3) as ws, split_part(split_part(split_part(url, '#', 1), '?', 1), '/', 5) as task
    from public.notifications where user_id = p_user and read_at is null and url ~ '^/tim/[0-9a-f-]{36}/tugas/[0-9a-f-]{36}([#?].*)?$'
  loop
    perform public.notif_check_task(r.ws::uuid, r.task::uuid);
  end loop;
  for r in
    select distinct t.workspace_id as ws, t.id as task from public.notifications n join public.ws_tasks t on t.id::text = split_part(split_part(n.url, '#', 1), '=', 2)
    where n.user_id = p_user and n.read_at is null and n.url like '/today?tugas=%'
  loop
    perform public.notif_check_task(r.ws, r.task);
  end loop;
  for r in select distinct split_part(url, '#', 1) as u from public.notifications where user_id = p_user and read_at is null and url like '/bukti?%' loop
    perform public.notif_check_proof(r.u);
  end loop;
  perform public.notif_check_money(array[p_user]);

  -- Yang meminta tindakan dan ternyata sudah beres
  update public.notifications n set resolved_at = now(), read_at = now()
    where n.user_id = p_user and n.read_at is null and n.resolved_at is null and (
      -- Tindak lanjut
      (n.title like '📌%' and n.url like '%#tindak-lanjut' and not exists (select 1 from public.ws_followups f where f.assignee_id = p_user and not f.done
          and (n.url = '/today#tindak-lanjut' or (n.url like '/tim/' || f.workspace_id || '?%' and f.task_id is null) or starts_with(n.url, '/tim/' || f.workspace_id || '/tugas/' || f.task_id || '#'))))
      -- Poin checklist yang deadline hari itu
      or (n.url = '/today' and n.title like '⏰ % poin checklist deadline%' and not exists (select 1 from public.ws_task_items i join public.ws_tasks t on t.id = i.task_id
          where i.assignee_id = p_user and not i.done and i.outcome is null and i.plan_date <= (n.created_at at time zone 'Asia/Jakarta')::date and t.status = 'open' and not t.archived))
      -- Kumpulan tugas dari rapat atau template
      or ((n.title like 'Tugas dari rapat%' or n.title like '📋 % tugas baru%') and n.url like '/tim/%?tab=tugas%' and not exists (select 1 from public.ws_tasks t
          where t.assignee_id = p_user and t.status = 'open' and not t.archived and t.workspace_id::text = split_part(split_part(n.url, '?', 1), '/', 3)
            and t.created_at between n.created_at - interval '15 minutes' and n.created_at + interval '2 minutes'))
      or (n.title like '🗑️ Minta izin hapus tahapan%' and not exists (select 1 from public.ws_sections x where x.delete_requested_by is not null and starts_with(n.url, '/tim/' || x.workspace_id || '?')))
      or (n.title like '🗑️ Minta izin hapus target%' and not exists (select 1 from public.ws_goals x where x.delete_requested_by is not null and starts_with(n.url, '/tim/' || x.workspace_id || '?')))
      -- Tagihan dan piutang yang sudah dicatat dibayar, ditutup, atau dihapus
      or (split_part(n.url, '#', 1) = '/keuangan/tagihan' and not exists (select 1 from public.fin_assets a where a.user_id = p_user and a.status = 'active' and a.value_at <= n.created_at
          and (n.title in (left('Besok jatuh tempo: ' || a.name, 120), left('3 hari lagi: tagihan ' || a.name, 120)) or starts_with(n.body, a.name || ': Rp'))))
      -- Tagihan usaha: sudah dibayar sesudah kabarnya, lunas, dihapus, atau tanggalnya diundur
      or (n.title ~ '^(🧾|🤲) Harus (dibayar|diterima) ' and not exists (select 1 from public.fin_book_debts d where n.url = '/keuangan/tagihan?b=' || d.book_id and d.status = 'active'
          and (right(n.title, length(d.name) + 2) = ': ' || d.name or length(n.title) = 120)
          and (d.last_pay is null or d.last_pay < (n.created_at at time zone 'Asia/Jakarta')::date)
          and (d.due_date is null or d.due_date <= (n.created_at at time zone 'Asia/Jakarta')::date + 3)))
      or (n.title like '👷 Gajian %' and not exists (select 1 from public.payroll_runs p where p.status = 'draft' and n.url = '/api/bisnis/pilih?id=' || p.shop_id || '&ke=gaji-' || p.period))
      -- Langganan: sudah diperpanjang, atau tanggalnya sudah lewat (kabar "sudah berakhir" menggantikannya)
      or (n.title ~ '^(Plus|Pro AI|Trial Plus) Anda sudah (berakhir|selesai)' and exists (select 1 from public.profiles p where p.id = p_user
          and coalesce(case when n.title like 'Pro AI%' then p.pro_until end, p.plan_expires_at) > now() and (n.title not like 'Pro AI%' or p.pro_until > now())))
      or (n.title ~ '^(Plus Anda|Pro AI Anda|Trial Plus|Langganan Plus) berakhir ' and exists (
          select 1 from public.profiles p cross join lateral (select case when n.title like '%hari ini%' then 0 when n.title like '%besok%' then 1 else coalesce(substring(n.title from '([0-9]+) hari lagi')::int, 30) end as d) x
          where p.id = p_user and (n.created_at < now() - make_interval(days => x.d + 1)
            or (case when n.title like 'Pro AI%' then coalesce(p.pro_until, p.plan_expires_at) else p.plan_expires_at end) > n.created_at + make_interval(days => x.d + 2))))
      -- Undangan dan ajakan yang sudah dijawab
      or (n.title like 'Undangan bergabung%' and not exists (select 1 from public.workspace_members m where m.user_id = p_user and m.status = 'invited'))
      or (n.title like '% mengajak Anda mengelola %' and n.url = '/keuangan/buku' and not exists (select 1 from public.fin_book_members m where m.user_id = p_user and m.status = 'invited'))
      or (n.title = 'Ajakan berteman' and not exists (select 1 from public.tl_friends f where f.friend_id = p_user and f.status = 'pending'))
      or (n.title like '🌟 Ajakan mimpi bersama%' and not exists (select 1 from public.dream_members d where d.user_id = p_user and d.status = 'pending' and n.url = '/goals/' || d.dream_id))
      or (n.title like '🎁 Ada hadiah%' and not exists (select 1 from public.avatar_gifts g where g.to_user = p_user and g.status = 'pending'))
      or (n.title like 'Permintaan bergabung ke %' and n.url like '/tim/%?tab=bawah' and not exists (select 1 from public.ws_links l where l.status = 'pending' and n.url = '/tim/' || l.parent_id || '?tab=bawah'))
      or (n.title = '📅 Undangan acara' and not exists (select 1 from public.agenda a join public.agenda_guests g on g.agenda_id = a.id
          where g.user_id = p_user and g.status = 'invited' and n.url = '/tim/acara/' || a.id and coalesce(a.ends_at, a.starts_at + interval '1 day') > now()))
      or (n.title like '🟡 Usulan dari rapat%' and not exists (select 1 from public.ws_meeting_actions a where a.status = 'proposed' and split_part(n.url, '#', 1) = '/tim/' || a.workspace_id || '/rapat/' || a.meeting_id))
      or (n.url like '/pengingat/%' and not exists (select 1 from public.reminders q where n.url = '/pengingat/' || q.id and q.status <> 'done'))
      -- Waktunya sudah lewat
      or (n.url = '/shift' and n.title not like 'Shift % sudah selesai?%' and n.created_at < now() - interval '16 hours')
      or (n.title like 'Shift % sudah selesai?%' and not exists (select 1 from public.shop_shifts x where x.user_id = p_user and x.ended_at is null))
      or (n.title like '% belum menutup shift %' and not exists (select 1 from public.shop_shifts x where x.ended_at is null and split_part(n.url, '#', 1) = '/api/bisnis/pilih?id=' || x.shop_id || '&ke=shift-' || x.id))
      or (n.title like '% belum mulai shift %' and n.created_at < now() - interval '16 hours')
      -- Deposito sudah dicatat, dicairkan, atau diperpanjang
      or (n.url = '/keuangan/kekayaan' and n.title like '% jatuh tempo %' and not exists (select 1 from public.fin_assets a where a.user_id = p_user and a.status = 'active' and a.value_at <= n.created_at
          and starts_with(n.title, a.name || ' jatuh tempo ') and a.maturity_date <= (n.created_at at time zone 'Asia/Jakarta')::date + 3))
      -- Bisnisku
      or (n.title like '🛍️ Pesanan baru%' and not exists (select 1 from public.shop_orders o where o.status = 'new' and split_part(n.url, '#', 1) = '/bisnis/pesanan/' || o.id))
      or ((n.title like 'Menunggu ACC Anda: #%' or n.title like '% minta batal #%' or n.title like '% minta ubah #%') and not exists (select 1 from public.shop_order_requests q
          where q.status = 'pending' and split_part(n.url, '#', 1) = '/api/bisnis/pilih?id=' || q.shop_id || '&ke=acc' and right(n.title, length(q.code) + 1) = '#' || q.code))
      or (n.title like '⚠️ Stok menipis: %' and not exists (select 1 from public.shop_products p where p.owner_id = p_user and n.title = '⚠️ Stok menipis: ' || left(p.name, 60)
          and p.track_stock and p.min_stock > 0 and p.stock <= p.min_stock))
      or (n.title like '📦 Stok masih menipis%' and not exists (select 1 from public.shop_products p where p.owner_id = p_user and p.track_stock and p.min_stock > 0 and p.stock <= p.min_stock))
      or (n.title like '🏭 Perlu produksi: %' and not exists (select 1 from public.shop_productions p join public.shop_links l on l.shop_id = p.shop_id and l.kind = 'activity'
          where p.status = 'suggest' and split_part(n.url, '#', 1) = '/tim/' || l.ref_id and n.title = '🏭 Perlu produksi: ' || left(p.product_name, 60)))
      or (n.title = 'Konfirmasi hasil produksi' and not exists (select 1 from public.shop_productions p join public.ws_tasks t on t.id = p.task_id
          where p.status = 'plan' and split_part(n.url, '#', 1) = '/tim/' || t.workspace_id || '/tugas/' || t.id))
    );

  -- Pengingat bertahap untuk hal yang sama (3 hari lagi, besok, hari ini, lewat): cukup yang terbaru.
  with s as (
    select id, created_at, case
      when title ~ '^(🧾|🤲) Harus (dibayar|diterima) ' then left(title, 1) || coalesce(url, '') || substring(title from ': (.*)$')
      when title like 'Shift % sudah selesai?%' then 'tutup-shift'
      when title like '👷 Gajian %' then '👷' || coalesce(url, '')
      when title ~ '^(3 hari lagi: tagihan|Besok jatuh tempo:|Hari ini jatuh tempo:) ' then 'tagihan' || regexp_replace(title, '^(3 hari lagi: tagihan|Besok jatuh tempo:|Hari ini jatuh tempo:) ', '')
      when title like 'Tagihan jatuh tempo hari ini%' then 'tagihan' || split_part(coalesce(body, ''), ': Rp', 1)
      when url = '/keuangan/kekayaan' and title like '% jatuh tempo %' then 'deposito' || regexp_replace(title, ' jatuh tempo .*$', '')
      when title like '💬%' then 'komentar' || coalesce(url, '')
      when title like '📦 Stok masih menipis%' then 'stok' || coalesce(url, '')
      when title ~ '^(Plus Anda|Pro AI Anda|Trial Plus|Langganan Plus)( Anda)? (sudah )?(berakhir|selesai)' then 'langganan'
      when title like '📌 %' and title not like '%menyebut Anda%' and url like '%#tindak-lanjut' then 'lanjut' || url
      when title like '🟡 Perlu ACC%' or title like '⏰ Masih menunggu ACC%' then 'acc' || coalesce(url, '')
      when url ~ '^/pengingat/[0-9a-f-]{36}' then url
      end as k
    from public.notifications where user_id = p_user and read_at is null and resolved_at is null)
  update public.notifications n set resolved_at = now(), read_at = now() from s a
    where n.id = a.id and a.k is not null and exists (select 1 from s b where b.k = a.k and (b.created_at, b.id) > (a.created_at, a.id));

  -- Tugasnya sudah mulai dikerjakan dan belum lewat harinya: kabar "ada tugas" tidak perlu menyala.
  update public.notifications n set read_at = now() from public.ws_tasks t
    where n.user_id = p_user and n.read_at is null and t.started_at is not null and (t.plan_date is null or t.plan_date >= v_today) and split_part(n.url, '#', 1) = '/tim/' || t.workspace_id || '/tugas/' || t.id
      and n.title like any (array['Tugas baru%', 'Tugas untuk Anda%', 'Tugas produksi baru%']);

  -- Komentar dan sebutan: padam kalau sudah dibalas (atau dibuka). Yang belum tetap menyala, berapa pun umurnya.
  update public.notifications n set read_at = now()
    where n.user_id = p_user and n.read_at is null and (n.title like '💬%' or n.title like '%menyebut Anda%')
      and exists (select 1 from public.ws_comments c where c.user_id = p_user and c.created_at > n.created_at
        and case when c.task_id is null then n.url like '/tim/' || c.workspace_id || '?tab=diskusi%' else split_part(n.url, '#', 1) = '/tim/' || c.workspace_id || '/tugas/' || c.task_id end);

  -- Kabar biasa (tidak ada yang perlu dikerjakan): tetap ada di daftar, tapi berhenti menyala setelah 1 hari.
  update public.notifications n set read_at = now()
    where n.user_id = p_user and n.read_at is null and n.created_at < now() - interval '1 day'
      and n.title like any (array['✅%', '👍%', '⏭️%', '✖️%', '❌%', '📅 Tugas dijadwal ulang%', 'Anda jadi operator %', '📅 Lanjut %', '📝 Hasil rapat%', '🔁 Tugas rutin baru%', '% mencatat di %', 'Produksi dimulai%', 'Produksi selesai%', 'Pekerjaan pesanan selesai%',
        '% selesai shift %', 'Shift % ditutup%', 'Undangan diterima%', 'Anggota baru bergabung%', 'Ajakan berteman diterima%', 'Reaksi baru%', '🎁 Hadiah Anda diterima%', '🪙%',
        'Ringkasan tim minggu lalu%', '📄%', 'Pembayaran diterima%', 'Disetujui: %', 'Anda masuk shift %', 'Anda libur shift %', 'Jadwal shift baru%']);
  -- Komentar dan sebutan di tugas yang sudah selesai
  update public.notifications n set read_at = now()
    from public.ws_tasks t
    where n.user_id = p_user and n.read_at is null and n.created_at < now() - interval '1 day' and t.status in ('done', 'closed')
      and split_part(n.url, '#', 1) = '/tim/' || t.workspace_id || '/tugas/' || t.id and n.title not in ('Konfirmasi hasil produksi') and n.title not like '⚠️ Rutin%' and n.title not like '📌%'
      and n.title not like '% Laporan tim menunggu keputusan Anda' and n.title not like '🆘%' and n.title not like '🚫%' and n.title not like '🔁 Ada poin%';

  select count(*) into v_after from public.notifications where user_id = p_user and read_at is null;
  return v_before - v_after;
end $$;
revoke execute on function public.notif_sync(uuid, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
