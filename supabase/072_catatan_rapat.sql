-- EClub tahap 72: CATATAN RAPAT di Aktivitas.
--   1. Setiap Aktivitas punya tab "Rapat": catat rapat lengkap (judul, tanggal, jam mulai/selesai + timer, tempat/link,
--      peserta hadir/izin termasuk tamu, agenda) dengan 3 kotak: Dibahas, Diputuskan, Tindak lanjut.
--   2. Yang boleh menulis: pemilik (Plus), Pengelola, dan anggota Plus yang DITUNJUK pemilik/Pengelola (meet_writers).
--      Semua anggota boleh membaca & berdiskusi. Rapat "Rahasia" hanya terlihat oleh pembuat + peserta.
--   3. Setelah ditutup tetap bisa diubah (pembuat, pemilik, Pengelola). Setiap perubahan tercatat: siapa, kapan,
--      dan bagian apa yang berubah (ws_meeting_revisions).
--   4. Hasil rapat (action plan) dicatat di ws_meeting_actions: tugas baru, poin ke tugas yang ada, tahapan baru, acara.
--      Usulan dari penulis yang bukan pengelola menunggu persetujuan pemilik/Pengelola.
--   5. Rapat bisa disambung ke rapat sebelumnya (prev_id) → Riwayat rapat & "Tindak lanjut rapat lalu".
--   6. Pimpinan Aktivitas Induk melihat ringkasan rapat tim di bawah (tanpa rapat rahasia).
--   7. Fitur "ws_meeting" (Plus) dan "ai_rapat" (Pro AI) di Admin > Paket.
-- Butuh SQL 024-028, 042, 052, 059. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

-- =====================================================================
-- 1. Kolom & tabel
-- =====================================================================
alter table public.workspaces add column if not exists meet_writers uuid[] not null default '{}';

create table if not exists public.ws_meetings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 160),
  meet_date date not null default (now() at time zone 'Asia/Jakarta')::date,
  started_at timestamptz,
  ended_at timestamptz,
  place text check (place is null or char_length(place) <= 300),
  agenda text check (agenda is null or char_length(agenda) <= 4000),
  discussed text check (discussed is null or char_length(discussed) <= 12000),
  decided text check (decided is null or char_length(decided) <= 8000),
  followup text check (followup is null or char_length(followup) <= 8000),
  status text not null default 'draft' check (status in ('draft', 'live', 'closed')),
  secret boolean not null default false,
  agenda_id uuid references public.agenda (id) on delete set null,
  prev_id uuid references public.ws_meetings (id) on delete set null,
  template text check (template is null or char_length(template) <= 40),
  closed_at timestamptz,
  closed_by uuid references auth.users (id) on delete set null,
  edited_at timestamptz,
  edited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at is null or started_at is null or ended_at >= started_at)
);
create index if not exists ws_meetings_ws_idx on public.ws_meetings (workspace_id, meet_date desc);
create index if not exists ws_meetings_prev_idx on public.ws_meetings (prev_id);
create index if not exists ws_meetings_agenda_idx on public.ws_meetings (agenda_id);

create table if not exists public.ws_meeting_people (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.ws_meetings (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  guest_name text check (guest_name is null or char_length(guest_name) between 1 and 80),
  status text not null default 'hadir' check (status in ('hadir', 'izin', 'absen')),
  created_at timestamptz not null default now(),
  check (user_id is not null or guest_name is not null)
);
create unique index if not exists ws_meeting_people_user_uq on public.ws_meeting_people (meeting_id, user_id) where user_id is not null;
create index if not exists ws_meeting_people_user_idx on public.ws_meeting_people (user_id);

create table if not exists public.ws_meeting_comments (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.ws_meetings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists ws_meeting_comments_idx on public.ws_meeting_comments (meeting_id, created_at);

-- Riwayat perubahan setelah rapat ditutup. changes = {"decided": {"b": "sebelum", "a": "sesudah"}, ...}
create table if not exists public.ws_meeting_revisions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.ws_meetings (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  changes jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists ws_meeting_revisions_idx on public.ws_meeting_revisions (meeting_id, created_at desc);

-- Hasil rapat. status: proposed = usulan menunggu pengelola, done = sudah dibuat, dropped = tidak jadi.
create table if not exists public.ws_meeting_actions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.ws_meetings (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null check (kind in ('task', 'item', 'section', 'agenda', 'repeat')),
  title text not null check (char_length(title) between 1 and 200),
  data jsonb not null default '{}',
  status text not null default 'done' check (status in ('proposed', 'done', 'dropped')),
  ref_task uuid references public.ws_tasks (id) on delete set null,
  ref_section uuid references public.ws_sections (id) on delete set null,
  ref_agenda uuid references public.agenda (id) on delete set null,
  ref_repeat uuid,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ws_meeting_actions_meet_idx on public.ws_meeting_actions (meeting_id);
create index if not exists ws_meeting_actions_ws_idx on public.ws_meeting_actions (workspace_id, status);
create index if not exists ws_meeting_actions_task_idx on public.ws_meeting_actions (ref_task);

-- =====================================================================
-- 2. Fungsi hak akses
-- =====================================================================
-- Catatan rapat = fitur Plus (Admin > Paket, fitur ws_meeting). Gratis 0 = khusus Plus.
create or replace function public.ws_meet_plan_ok(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_user_plus(p_user)
      or coalesce((select f.free_limit is distinct from 0 from public.plan_features f where f.key = 'ws_meeting'), false);
$$;

-- Boleh menulis catatan rapat di aktivitas ini?
create or replace function public.ws_meet_can_write(p_ws uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m join public.workspaces w on w.id = m.workspace_id
    where m.workspace_id = p_ws and m.user_id = p_user and m.status = 'active' and not w.archived
      and (
        (m.role = 'owner' and public.ws_meet_plan_ok(p_user))
        or (m.role = 'admin' and public.ws_admin_ok(p_ws, p_user))
        or (p_user = any (w.meet_writers) and public.ws_meet_plan_ok(p_user))
      )
  );
$$;

create or replace function public.ws_meet_can_see(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ws_meetings mt
    join public.workspace_members m on m.workspace_id = mt.workspace_id and m.user_id = auth.uid() and m.status = 'active'
    where mt.id = p_meeting
      and (not mt.secret or mt.created_by = auth.uid()
           or exists (select 1 from public.ws_meeting_people p where p.meeting_id = mt.id and p.user_id = auth.uid()))
  );
$$;

create or replace function public.ws_meet_is_person(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ws_meeting_people p where p.meeting_id = p_meeting and p.user_id = auth.uid());
$$;

-- Mengubah catatan: pembuat (selama masih anggota) atau pemilik/Pengelola yang boleh menulis.
create or replace function public.ws_meet_can_edit(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ws_meetings mt
    where mt.id = p_meeting
      and public.ws_meet_can_see(mt.id)
      and (mt.created_by = auth.uid()
           or (public.ws_is_manager(mt.workspace_id) and public.ws_meet_can_write(mt.workspace_id)))
  );
$$;

revoke execute on function public.ws_meet_plan_ok, public.ws_meet_can_write, public.ws_meet_can_see, public.ws_meet_is_person, public.ws_meet_can_edit from public, anon;
grant execute on function public.ws_meet_plan_ok, public.ws_meet_can_write, public.ws_meet_can_see, public.ws_meet_is_person, public.ws_meet_can_edit to authenticated;

-- Pemilik / Pengelola menunjuk anggota yang boleh menulis catatan rapat.
create or replace function public.ws_meet_set_writer(p_ws uuid, p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.ws_is_manager(p_ws) then raise exception 'Hanya pemilik atau Pengelola yang bisa menunjuk penulis catatan rapat'; end if;
  if not exists (select 1 from public.workspace_members where workspace_id = p_ws and user_id = p_user and status = 'active') then
    raise exception 'Orang ini belum menjadi anggota aktif';
  end if;
  if p_on and not public.ws_meet_plan_ok(p_user) then
    raise exception 'Penulis catatan rapat minimal berlangganan Plus';
  end if;
  update public.workspaces
     set meet_writers = case when p_on then array(select distinct unnest(meet_writers || p_user))
                             else array_remove(meet_writers, p_user) end
   where id = p_ws;
end $$;
revoke execute on function public.ws_meet_set_writer from public, anon;
grant execute on function public.ws_meet_set_writer to authenticated;

-- =====================================================================
-- 3. Aturan keamanan (RLS)
-- =====================================================================
alter table public.ws_meetings enable row level security;
alter table public.ws_meeting_people enable row level security;
alter table public.ws_meeting_comments enable row level security;
alter table public.ws_meeting_revisions enable row level security;
alter table public.ws_meeting_actions enable row level security;

grant select, insert, update, delete on public.ws_meetings, public.ws_meeting_people, public.ws_meeting_comments, public.ws_meeting_actions to authenticated;
grant select on public.ws_meeting_revisions to authenticated;
grant all on public.ws_meetings, public.ws_meeting_people, public.ws_meeting_comments, public.ws_meeting_revisions, public.ws_meeting_actions to service_role;

drop policy if exists wsm_select on public.ws_meetings;
-- Dibaca dari kolom baris itu sendiri (bukan fungsi yang membaca ulang tabel), supaya baris yang baru dibuat langsung terbaca.
create policy wsm_select on public.ws_meetings for select using (
  public.ws_is_member(workspace_id)
  and (not secret or created_by = auth.uid() or public.ws_meet_is_person(id))
);
drop policy if exists wsm_insert on public.ws_meetings;
create policy wsm_insert on public.ws_meetings for insert with check (created_by = auth.uid() and public.ws_meet_can_write(workspace_id));
drop policy if exists wsm_update on public.ws_meetings;
create policy wsm_update on public.ws_meetings for update using (public.ws_meet_can_edit(id));
drop policy if exists wsm_delete on public.ws_meetings;
create policy wsm_delete on public.ws_meetings for delete using (created_by = auth.uid() or public.ws_role(workspace_id) = 'owner');

drop policy if exists wsmp_select on public.ws_meeting_people;
create policy wsmp_select on public.ws_meeting_people for select using (public.ws_meet_can_see(meeting_id));
drop policy if exists wsmp_write on public.ws_meeting_people;
create policy wsmp_write on public.ws_meeting_people for all using (public.ws_meet_can_edit(meeting_id)) with check (public.ws_meet_can_edit(meeting_id));

drop policy if exists wsmc_select on public.ws_meeting_comments;
create policy wsmc_select on public.ws_meeting_comments for select using (public.ws_meet_can_see(meeting_id));
drop policy if exists wsmc_insert on public.ws_meeting_comments;
create policy wsmc_insert on public.ws_meeting_comments for insert with check (user_id = auth.uid() and public.ws_meet_can_see(meeting_id));
drop policy if exists wsmc_delete on public.ws_meeting_comments;
create policy wsmc_delete on public.ws_meeting_comments for delete using (user_id = auth.uid() or public.ws_meet_can_edit(meeting_id));

drop policy if exists wsmr_select on public.ws_meeting_revisions;
create policy wsmr_select on public.ws_meeting_revisions for select using (public.ws_meet_can_see(meeting_id));

drop policy if exists wsma_select on public.ws_meeting_actions;
create policy wsma_select on public.ws_meeting_actions for select using (public.ws_meet_can_see(meeting_id));
drop policy if exists wsma_insert on public.ws_meeting_actions;
create policy wsma_insert on public.ws_meeting_actions for insert with check (
  public.ws_meet_can_edit(meeting_id)
  and workspace_id = (select mt.workspace_id from public.ws_meetings mt where mt.id = meeting_id)
);
drop policy if exists wsma_update on public.ws_meeting_actions;
create policy wsma_update on public.ws_meeting_actions for update using (public.ws_meet_can_edit(meeting_id) or public.ws_is_manager(workspace_id));
drop policy if exists wsma_delete on public.ws_meeting_actions;
create policy wsma_delete on public.ws_meeting_actions for delete using (public.ws_meet_can_edit(meeting_id) or public.ws_is_manager(workspace_id));

-- =====================================================================
-- 4. Pemicu: kunci kolom, catat perubahan setelah rapat ditutup
-- =====================================================================
create or replace function public.ws_meetings_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_changes jsonb := '{}'; v_key text; v_old jsonb; v_new jsonb;
begin
  if tg_op = 'INSERT' then
    if new.prev_id is not null and not exists (select 1 from public.ws_meetings p where p.id = new.prev_id and p.workspace_id = new.workspace_id) then
      new.prev_id := null;
    end if;
    if new.status = 'closed' then new.closed_at := coalesce(new.closed_at, now()); new.closed_by := coalesce(new.closed_by, auth.uid()); end if;
    return new;
  end if;
  new.workspace_id := old.workspace_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.updated_at := now();
  if new.prev_id is not null and (new.prev_id = new.id or not exists (select 1 from public.ws_meetings p where p.id = new.prev_id and p.workspace_id = new.workspace_id)) then
    new.prev_id := old.prev_id;
  end if;
  if new.status = 'closed' and old.status <> 'closed' then
    new.closed_at := now();
    new.closed_by := auth.uid();
  end if;
  -- Sudah ditutup: setiap perubahan isi dicatat (siapa, kapan, bagian apa).
  if old.status = 'closed' and new.status = 'closed' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    foreach v_key in array array['title', 'meet_date', 'started_at', 'ended_at', 'place', 'agenda', 'discussed', 'decided', 'followup', 'secret'] loop
      if (v_old -> v_key) is distinct from (v_new -> v_key) then
        v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('b', v_old -> v_key, 'a', v_new -> v_key));
      end if;
    end loop;
    if v_changes <> '{}' then
      insert into public.ws_meeting_revisions (meeting_id, user_id, changes) values (new.id, auth.uid(), v_changes);
      new.edited_at := now();
      new.edited_by := auth.uid();
    end if;
  end if;
  return new;
end $$;
drop trigger if exists ws_meetings_guard_trg on public.ws_meetings;
create trigger ws_meetings_guard_trg before insert or update on public.ws_meetings for each row execute function public.ws_meetings_guard();

-- Peserta: harus anggota aktivitas (atau tamu dengan nama). Perubahan setelah ditutup juga dicatat.
create or replace function public.ws_meeting_people_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_ws uuid; v_status text; v_row public.ws_meeting_people; v_name text; v_b text; v_a text;
begin
  v_row := case when tg_op = 'DELETE' then old else new end;
  select workspace_id, status into v_ws, v_status from public.ws_meetings where id = v_row.meeting_id;
  if tg_op <> 'DELETE' and new.user_id is not null then
    if not exists (select 1 from public.workspace_members where workspace_id = v_ws and user_id = new.user_id) then
      raise exception 'Peserta harus anggota aktivitas ini. Untuk orang luar, tulis sebagai tamu.';
    end if;
    new.guest_name := null;
  end if;
  if v_status = 'closed' and auth.uid() is not null then
    select coalesce(nullif(btrim(p.full_name), ''), '@' || p.username, 'Anggota') into v_name from public.profiles p where p.id = v_row.user_id;
    v_name := coalesce(v_name, v_row.guest_name, 'Tamu');
    v_b := case when tg_op = 'INSERT' then null else v_name || ' (' || old.status || ')' end;
    v_a := case when tg_op = 'DELETE' then null else v_name || ' (' || new.status || ')' end;
    if v_b is distinct from v_a then
      insert into public.ws_meeting_revisions (meeting_id, user_id, changes)
      values (v_row.meeting_id, auth.uid(), jsonb_build_object('peserta', jsonb_build_object('b', v_b, 'a', v_a)));
      update public.ws_meetings set edited_at = now(), edited_by = auth.uid() where id = v_row.meeting_id;
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists ws_meeting_people_guard_trg on public.ws_meeting_people;
create trigger ws_meeting_people_guard_trg before insert or update or delete on public.ws_meeting_people for each row execute function public.ws_meeting_people_guard();

-- =====================================================================
-- 5. Laporan untuk pimpinan Aktivitas Induk (tanpa isi rapat rahasia)
-- =====================================================================
-- Ringkasan rapat per tim di bawah: jumlah rapat 7 & 30 hari, keputusan, tindak lanjut selesai, rapat terakhir.
create or replace function public.ws_meet_child_stats(p_parent uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.ws_is_leader(p_parent) then '[]'::jsonb else coalesce((
    select jsonb_agg(jsonb_build_object(
      'child_id', l.child_id,
      'week', (select count(*) from public.ws_meetings mt where mt.workspace_id = l.child_id and mt.status = 'closed' and mt.meet_date >= current_date - 7),
      'month', (select count(*) from public.ws_meetings mt where mt.workspace_id = l.child_id and mt.status = 'closed' and mt.meet_date >= current_date - 30),
      'decisions', (select coalesce(sum(array_length(array_remove(regexp_split_to_array(coalesce(mt.decided, ''), '\s*\n\s*'), ''), 1)), 0)
                      from public.ws_meetings mt where mt.workspace_id = l.child_id and mt.status = 'closed' and mt.meet_date >= current_date - 30),
      'actions', (select count(*) from public.ws_meeting_actions a join public.ws_meetings mt on mt.id = a.meeting_id
                    where a.workspace_id = l.child_id and a.status = 'done' and a.ref_task is not null and mt.meet_date >= current_date - 30),
      'actions_done', (select count(*) from public.ws_meeting_actions a join public.ws_meetings mt on mt.id = a.meeting_id
                         join public.ws_tasks t on t.id = a.ref_task
                         where a.workspace_id = l.child_id and a.status = 'done' and t.status = 'done' and mt.meet_date >= current_date - 30),
      'last', (select jsonb_build_object('title', mt.title, 'date', mt.meet_date) from public.ws_meetings mt
                 where mt.workspace_id = l.child_id and mt.status = 'closed' and not mt.secret order by mt.meet_date desc, mt.created_at desc limit 1)
    ))
    from public.ws_links l where l.parent_id = p_parent and l.status = 'active'
  ), '[]'::jsonb) end;
$$;
revoke execute on function public.ws_meet_child_stats from public, anon;
grant execute on function public.ws_meet_child_stats to authenticated;

-- Daftar rapat (bukan rahasia, 90 hari terakhir) satu tim di bawah, untuk dibaca pimpinan.
create or replace function public.ws_child_meetings(p_parent uuid, p_child uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.ws_is_leader(p_parent)
              or not exists (select 1 from public.ws_links l where l.parent_id = p_parent and l.child_id = p_child and l.status = 'active')
         then '[]'::jsonb else coalesce((
    select jsonb_agg(x order by x->>'meet_date' desc) from (
      select jsonb_build_object(
        'id', mt.id, 'title', mt.title, 'meet_date', mt.meet_date, 'started_at', mt.started_at, 'ended_at', mt.ended_at,
        'decided', mt.decided,
        'present', (select count(*) from public.ws_meeting_people p where p.meeting_id = mt.id and p.status = 'hadir'),
        'actions', (select count(*) from public.ws_meeting_actions a where a.meeting_id = mt.id and a.status = 'done' and a.ref_task is not null),
        'actions_done', (select count(*) from public.ws_meeting_actions a join public.ws_tasks t on t.id = a.ref_task where a.meeting_id = mt.id and a.status = 'done' and t.status = 'done')
      ) as x
      from public.ws_meetings mt
      where mt.workspace_id = p_child and mt.status = 'closed' and not mt.secret and mt.meet_date >= current_date - 90
      order by mt.meet_date desc limit 30
    ) s
  ), '[]'::jsonb) end;
$$;
revoke execute on function public.ws_child_meetings from public, anon;
grant execute on function public.ws_child_meetings to authenticated;

-- =====================================================================
-- 6. Fitur di Admin > Paket
-- =====================================================================
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values
  ('ws_meeting', 'Catatan rapat', 'Catat rapat tim lengkap (peserta hadir/izin, durasi, Dibahas, Diputuskan, Tindak lanjut), diskusi, riwayat rapat, lalu jadikan tugas, tahapan, dan acara sekali tekan. Ringkasan terkirim ke peserta.', 0, null, null, null, true, 41),
  ('ai_rapat', 'Action plan AI dari rapat', 'AI membaca catatan rapat lalu mengusulkan tugas lengkap (PIC, tenggat, checklist, bukti, ACC), tahapan baru, dan acara. Anda tinggal setujui atau ubah.', 0, 0, 10, 'kali/hari', true, 67)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
