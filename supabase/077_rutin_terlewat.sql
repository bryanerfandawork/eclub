-- EClub tahap 77: TUGAS RUTIN YANG TERLEWAT / KURANG POIN.
--   Sebelumnya: tugas rutin kemarin yang belum selesai langsung ditutup "terlewat" begitu jadwal baru muncul.
--   Sekarang:
--   1. Tugas rutin yang belum beres di harinya TETAP TERBUKA selama "tenggat penyelesaian" (bawaan 1 hari).
--      Muncul merah paling atas di Hari ini ("Kemarin kurang 1 poin"). Kalau diselesaikan → "Selesai terlambat".
--   2. Lewat tenggat → "Terlewat" (status closed, late_state 'missed'), lalu ikut Arsip otomatis (SQL 076).
--   3. Tenggat diatur pemilik / Pengelola: per aktivitas (workspaces.late_days) atau per tugas rutin
--      (ws_repeats.late_days, kosong = ikut aktivitas). 0 = hari itu saja, -1 = tanpa batas.
--   4. Atasan (sama dengan atasan ACC: atasan tahapan / atasan aktivitas / Pengelola + pemilik) dapat pemberitahuan
--      "Nia: SA Daily Report kurang 1 poin (Upload TikTok)" dan bisa memilih Terima saja atau Minta lengkapi.
--   5. late_state dipakai laporan & hitungan rutin: ontime (tepat waktu), late (selesai terlambat),
--      accepted (diterima atasan walau kurang), missed (terlewat).
--   Jadwal rutin hari ini tetap dibuat seperti biasa, jadi tidak ada tugas dobel.
-- Butuh SQL 054 dan 066. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

alter table public.workspaces add column if not exists late_days smallint not null default 1;
alter table public.workspaces drop constraint if exists workspaces_late_days_check;
alter table public.workspaces add constraint workspaces_late_days_check check (late_days between -1 and 30);

alter table public.ws_repeats add column if not exists late_days smallint;
alter table public.ws_repeats drop constraint if exists ws_repeats_late_days_check;
alter table public.ws_repeats add constraint ws_repeats_late_days_check check (late_days is null or late_days between -1 and 30);

alter table public.ws_tasks add column if not exists late_state text;
alter table public.ws_tasks drop constraint if exists ws_tasks_late_state_check;
alter table public.ws_tasks add constraint ws_tasks_late_state_check check (late_state is null or late_state in ('ontime', 'late', 'accepted', 'missed'));
-- Batas terakhir menyelesaikan (dihitung ulang tiap kali dirapikan; null = tanpa batas / belum lewat hari).
alter table public.ws_tasks add column if not exists late_until date;
-- Perpanjangan dari atasan ("Minta lengkapi", dibuka lagi, dikembalikan saat ACC).
alter table public.ws_tasks add column if not exists late_extend date;
alter table public.ws_tasks add column if not exists late_notified_at timestamptz;
alter table public.ws_tasks add column if not exists late_asked_at timestamptz;
create index if not exists ws_tasks_repeat_late_idx on public.ws_tasks (status, repeat_date) where repeat_id is not null;

-- Tenggat (hari) untuk satu tugas: aturan rutin dulu, lalu aktivitas.
create or replace function public.ws_task_late_days(p_task uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(r.late_days, w.late_days, 1)::int
  from public.ws_tasks t
  join public.workspaces w on w.id = t.workspace_id
  left join public.ws_repeats r on r.id = t.repeat_id
  where t.id = p_task;
$$;

-- 1. Aturan status tugas rutin (tepat waktu / terlambat). Nama ws_tasks_late* → berjalan SETELAH ws_tasks_acc_trg.
create or replace function public.ws_tasks_late_rules() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_sys boolean := coalesce(current_setting('eclub.ws_late', true), '') = '1';
  v_d int;
begin
  if not v_sys then
    -- Kolom ini hanya diisi sistem (tidak bisa diubah langsung dari aplikasi).
    new.late_state := old.late_state;
    new.late_until := old.late_until;
    new.late_extend := old.late_extend;
    new.late_notified_at := old.late_notified_at;
    new.late_asked_at := old.late_asked_at;
  end if;
  if new.repeat_id is null or v_sys or new.status is not distinct from old.status then return new; end if;

  if new.status in ('done', 'review') and old.status in ('open', 'closed') then
    -- Yang sudah "Terlewat" hanya boleh ditandai selesai oleh pemilik / Pengelola / atasan.
    if old.status = 'closed' and old.late_state = 'missed' and auth.uid() is not null
       and coalesce(current_setting('eclub.ws_bypass', true), '') <> '1'
       and not public.ws_is_manager(new.workspace_id) and not public.ws_can_acc(new.id, auth.uid()) then
      raise exception 'Batas waktunya sudah lewat. Minta atasan memilih "Minta lengkapi" supaya bisa diselesaikan.';
    end if;
    new.late_state := case when new.repeat_date is not null and v_today > new.repeat_date then 'late' else 'ontime' end;
  elsif new.status = 'open' then
    new.late_state := null;
    if new.repeat_date is not null and new.repeat_date < v_today then
      -- Dibuka lagi / dikembalikan atasan: beri waktu minimal sampai besok.
      v_d := public.ws_task_late_days(new.id);
      if v_d >= 0 then
        new.late_extend := greatest(coalesce(old.late_extend, new.repeat_date + v_d), v_today + greatest(v_d, 1));
        new.late_until := new.late_extend;
      end if;
    end if;
  elsif new.status = 'closed' then
    new.late_state := null; -- dibatalkan manual, bukan terlewat
  end if;
  return new;
end $$;
drop trigger if exists ws_tasks_late_trg on public.ws_tasks;
create trigger ws_tasks_late_trg before update on public.ws_tasks for each row execute function public.ws_tasks_late_rules();

-- Teks poin tanpa pengaturan "(bukti: …)", "(cc: …)", "(deadline: …)".
create or replace function public.ws_item_plain(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(coalesce(p, ''), '\s*\((bukti|cc|deadline)\s*:[^)]*\)', '', 'gi'));
$$;

-- 2. Rapikan tugas rutin yang lewat harinya: beri tahu atasan & orangnya sekali, tutup "Terlewat" bila lewat tenggat.
-- p_ws null + dipanggil pengguna = semua aktivitas yang ia ikuti; dari jadwal otomatis (tanpa login) = semua.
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
                 '/today#rutin-kurang'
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
                 '/today#rutin-kurang'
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

-- 3. Pembuat tugas rutin harian: sama seperti SQL 054, tapi yang kemarin TIDAK langsung ditutup.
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

-- 4. Pemilik / Pengelola mengatur tenggat untuk satu aktivitas.
create or replace function public.ws_set_late_days(p_ws uuid, p_days int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.ws_is_manager(p_ws) then raise exception 'Hanya pemilik atau Pengelola yang bisa mengatur tenggat'; end if;
  if p_days is null or p_days < -1 or p_days > 30 then raise exception 'Tenggat tidak valid'; end if;
  update public.workspaces set late_days = p_days where id = p_ws;
  perform public.ws_repeat_late(p_ws);
end $$;
revoke execute on function public.ws_set_late_days(uuid, int) from public, anon;
grant execute on function public.ws_set_late_days(uuid, int) to authenticated;

-- 5. Atasan memutuskan: Terima saja (anggap selesai) atau Minta lengkapi (dibuka lagi + diberi waktu).
create or replace function public.ws_late_decide(p_task uuid, p_ok boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t record;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_d int;
  v_until date;
  v_name text;
  v_to uuid[];
begin
  select tk.id, tk.title, tk.workspace_id, tk.status, tk.assignee_id, tk.repeat_id, tk.repeat_date, tk.late_state, w.name as ws_name
    into t from public.ws_tasks tk join public.workspaces w on w.id = tk.workspace_id where tk.id = p_task;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  if t.repeat_id is null or t.repeat_date is null or t.repeat_date >= v_today
     or not (t.status = 'open' or (t.status = 'closed' and t.late_state = 'missed')) then
    raise exception 'Tugas ini sudah tidak perlu diputuskan';
  end if;
  if not public.ws_can_acc(p_task, auth.uid()) then raise exception 'Anda bukan atasan untuk tugas ini'; end if;
  perform set_config('eclub.ws_acc', '1', true);
  perform set_config('eclub.ws_bypass', '1', true);
  perform set_config('eclub.ws_late', '1', true);
  if p_ok then
    update public.ws_tasks set status = 'done', late_state = 'accepted', reviewed_by = auth.uid(), reviewed_at = now(),
      review_at = coalesce(review_at, now()), review_note = coalesce(v_note, 'Diterima walau belum lengkap') where id = p_task;
  else
    v_d := public.ws_task_late_days(p_task);
    v_until := v_today + greatest(v_d, 1);
    update public.ws_tasks set status = 'open', late_state = null, late_extend = v_until, late_until = v_until, late_asked_at = now(),
      reviewed_by = auth.uid(), reviewed_at = now(), review_note = coalesce(v_note, 'Mohon dilengkapi poin yang belum dicentang.'),
      review_count = review_count + 1, review_at = null, archived = false where id = p_task;
  end if;
  perform set_config('eclub.ws_late', '', true);
  perform set_config('eclub.ws_acc', '', true);
  perform set_config('eclub.ws_bypass', '', true);
  select coalesce(nullif(full_name, ''), 'Atasan') into v_name from public.profiles where id = auth.uid();
  select coalesce(array_agg(distinct x), '{}') into v_to from unnest(array[t.assignee_id]) x where x is not null and x <> auth.uid();
  insert into public.notifications (user_id, title, body, url)
    select x,
      left(case when p_ok then '✅ Diterima · ' else '↩️ Minta dilengkapi · ' end || t.ws_name, 120),
      left(coalesce(v_name, 'Atasan') || case when p_ok then ' menerima: ' || t.title || ' (' || to_char(t.repeat_date, 'DD/MM') || ')'
           else ' minta dilengkapi: ' || t.title || ' (' || to_char(t.repeat_date, 'DD/MM') || '), sampai ' || to_char(v_until, 'DD/MM') end
           || coalesce('. Catatan: ' || v_note, ''), 300),
      '/tim/' || t.workspace_id || '/tugas/' || t.id
    from unnest(v_to) x;
  return jsonb_build_object('ws', t.workspace_id, 'to', to_jsonb(v_to), 'title', t.title, 'ws_name', t.ws_name, 'by', v_name, 'ok', p_ok);
end $$;
revoke execute on function public.ws_late_decide(uuid, boolean, text) from public, anon;
grant execute on function public.ws_late_decide(uuid, boolean, text) to authenticated;

-- 6. Daftar "Tugas rutin belum lengkap" untuk atasan (Hari ini #acc & halaman aktivitas).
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
      and t.assignee_id is distinct from auth.uid()
      and (public.ws_is_member(w.id)
           or exists (select 1 from public.ws_links l where l.child_id = w.id and l.status = 'active' and public.ws_is_leader(l.parent_id)))
      and public.ws_can_acc(t.id, auth.uid())
    limit 50
  ) q;
$$;
revoke execute on function public.ws_late_queue() from public, anon;
grant execute on function public.ws_late_queue() to authenticated;

-- 7. Data lama: isi status tepat waktu / terlambat / terlewat untuk riwayat tugas rutin.
do $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  perform set_config('eclub.ws_bypass', '1', true);
  perform set_config('eclub.ws_late', '1', true);
  perform set_config('eclub.ws_acc', '1', true);
  update public.ws_tasks set late_state = case
      when (coalesce(case when status = 'review' then review_at end, done_at, updated_at) at time zone 'Asia/Jakarta')::date > repeat_date then 'late'
      else 'ontime' end
    where repeat_id is not null and repeat_date is not null and status in ('done', 'review') and late_state is null;
  update public.ws_tasks set late_state = 'missed'
    where repeat_id is not null and status = 'closed' and late_state is null;
  -- Yang kemarin baru saja ditutup otomatis (cara lama) dibuka lagi supaya masih bisa dilengkapi hari ini.
  update public.ws_tasks t set status = 'open', late_state = null, archived = false
    from public.workspaces w
    where w.id = t.workspace_id and not w.archived and w.late_days <> 0
      and t.repeat_id is not null and t.status = 'closed' and t.repeat_date = v_today - 1
      and (t.updated_at at time zone 'Asia/Jakarta')::date = v_today;
  perform set_config('eclub.ws_acc', '', true);
  perform set_config('eclub.ws_late', '', true);
  perform set_config('eclub.ws_bypass', '', true);
end $$;

-- Jalankan sekali sekarang (beri tenggat + kirim pemberitahuan untuk yang masih belum lengkap).
select public.ws_repeat_late(null);

notify pgrst, 'reload schema';
