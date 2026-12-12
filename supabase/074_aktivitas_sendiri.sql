-- EClub tahap 74: "Pekerjaan & aktivitas" (Langkah 4) digabung ke menu Aktivitas sebagai "Aktivitas sendiri".
--   1. workspaces.solo = aktivitas pribadi tanpa tim. Gratis untuk semua akun (maks. 12 berjalan),
--      tidak dihitung dalam batas aktivitas tim. "Ajak tim" (solo -> tim) khusus Plus.
--   2. daily_actions.workspace_id = rencana harian "Bagian dari" aktivitas mana (pengganti work_id).
--   3. Semua data Pekerjaan lama (tabel works) dipindah otomatis jadi Aktivitas sendiri, termasuk yang
--      diarsipkan, dan rencana harian lama ikut tersambung. Tabel works TIDAK dihapus (cadangan).
-- Butuh SQL 021, 024, 038, 040. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang (data tidak dobel).

alter table public.workspaces add column if not exists solo boolean not null default false;
alter table public.daily_actions add column if not exists workspace_id uuid references public.workspaces (id) on delete set null;
alter table public.works add column if not exists workspace_id uuid references public.workspaces (id) on delete set null;
create index if not exists daily_actions_ws_idx on public.daily_actions (workspace_id) where workspace_id is not null;

-- 1. Pindahkan Pekerjaan lama -> Aktivitas sendiri (sekali per baris works).
do $$
declare r record; v_id uuid;
begin
  for r in select * from public.works where workspace_id is null order by created_at loop
    insert into public.workspaces (owner_id, name, kind, solo, dream_id, icon, act_type, kind_label, archived, created_at)
      values (r.user_id, r.name, 'activity', true, r.dream_id, '💼', 'custom', 'Pribadi', r.archived, r.created_at)
      returning id into v_id;
    insert into public.workspace_members (workspace_id, user_id, role, status, joined_at)
      values (v_id, r.user_id, 'owner', 'active', r.created_at)
      on conflict do nothing;
    update public.works set workspace_id = v_id where id = r.id;
  end loop;
end $$;

-- 2. Rencana harian lama ikut tersambung ke aktivitasnya.
update public.daily_actions d set workspace_id = w.workspace_id
  from public.works w
  where d.work_id = w.id and d.workspace_id is null and w.workspace_id is not null;

-- 3. Membuat Aktivitas sendiri: semua akun boleh, maks. 12 yang berjalan.
create or replace function public.ws_create_solo(p_name text, p_dream uuid default null, p_icon text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Tulis nama aktivitasnya.'; end if;
  if (select count(*) from public.workspaces where owner_id = v_uid and solo and not archived) >= 12 then
    raise exception 'Maksimal 12 aktivitas sendiri yang berjalan. Arsipkan yang sudah tidak dijalani.';
  end if;
  if p_dream is not null and not exists (select 1 from public.dreams where id = p_dream and user_id = v_uid) then p_dream := null; end if;
  insert into public.workspaces (owner_id, name, kind, solo, dream_id, icon, act_type, kind_label)
    values (v_uid, left(trim(p_name), 60), 'activity', true, p_dream,
            coalesce(nullif(left(trim(coalesce(p_icon, '')), 16), ''), '💼'), 'custom', 'Pribadi')
    returning id into v_id;
  insert into public.workspace_members (workspace_id, user_id, role, status, joined_at) values (v_id, v_uid, 'owner', 'active', now());
  return v_id;
end $$;
revoke execute on function public.ws_create_solo(text, uuid, text) from public, anon;
grant execute on function public.ws_create_solo(text, uuid, text) to authenticated;

-- 4. ws_create (aktivitas tim): Aktivitas sendiri tidak ikut dihitung dalam batas.
create or replace function public.ws_create(
  p_name text, p_kind text, p_end date default null, p_desc text default null, p_dream uuid default null,
  p_icon text default null, p_act_type text default null, p_kind_label text default null, p_level_label text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid(); v_kind text; v_free boolean := false;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  v_kind := case when p_kind in ('project', 'activity') then p_kind else 'company' end;
  if not (public.has_plus() or public.is_staff()) then
    if v_kind <> 'project' or public.ws_free_limit() <= 0 then
      raise exception 'Akun gratis bisa membuat Aktivitas sendiri. Aktivitas bersama tim khusus member Plus.';
    end if;
    if (select count(*) from public.workspaces where owner_id = v_uid and not archived and not solo) >= public.ws_free_limit() then
      raise exception 'Akun gratis bisa punya % project berjalan. Arsipkan project yang sudah selesai, atau upgrade ke Plus untuk aktivitas tanpa batas.', public.ws_free_limit();
    end if;
    v_free := true;
  end if;
  if (select count(*) from public.workspaces where owner_id = v_uid and not archived and not solo) >= 20 then
    raise exception 'Maksimal 20 aktivitas tim berjalan. Arsipkan yang sudah selesai.';
  end if;
  if p_dream is not null and not exists (select 1 from public.dreams where id = p_dream and user_id = v_uid) then p_dream := null; end if;
  insert into public.workspaces (owner_id, name, kind, end_date, description, dream_id, icon, act_type, kind_label, level_label, free_slot)
    values (v_uid, left(trim(p_name), 60), v_kind,
            case when v_kind in ('project', 'activity') then p_end else null end,
            nullif(left(trim(coalesce(p_desc, '')), 300), ''), p_dream,
            nullif(left(trim(coalesce(p_icon, '')), 16), ''),
            case when v_kind = 'activity' and p_act_type ~ '^[a-z]{2,20}$' then p_act_type else null end,
            case when v_kind = 'activity' then nullif(left(trim(coalesce(p_kind_label, '')), 30), '') else null end,
            case when v_kind = 'activity' then nullif(left(trim(coalesce(p_level_label, '')), 30), '') else null end,
            v_free)
    returning id into v_id;
  insert into public.workspace_members (workspace_id, user_id, role, status, joined_at) values (v_id, v_uid, 'owner', 'active', now());
  return v_id;
end $$;
grant execute on function public.ws_create(text, text, date, text, uuid, text, text, text, text) to authenticated;

-- 5. Jaga Aktivitas sendiri: aktivitas tim tidak bisa diubah jadi "sendiri"; "Ajak tim" khusus Plus;
--    membuka arsip tetap dibatasi 12.
create or replace function public.ws_solo_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.solo and not old.solo then new.solo := false; end if;
  if old.solo and not new.solo and not (public.has_plus() or public.is_staff()) then
    raise exception 'Mengajak tim ke aktivitas khusus member Plus.';
  end if;
  if new.solo and old.archived and not new.archived
     and (select count(*) from public.workspaces where owner_id = old.owner_id and solo and not archived and id <> old.id) >= 12 then
    raise exception 'Maksimal 12 aktivitas sendiri yang berjalan. Arsipkan yang lain dulu.';
  end if;
  return new;
end $$;
drop trigger if exists ws_solo_guard_trg on public.workspaces;
create trigger ws_solo_guard_trg before update on public.workspaces for each row execute function public.ws_solo_guard();

-- 6. Undangan/kode gabung tidak berlaku untuk Aktivitas sendiri (harus "Ajak tim" dulu).
create or replace function public.ws_solo_member_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role <> 'owner' and exists (select 1 from public.workspaces where id = new.workspace_id and solo) then
    raise exception 'Aktivitas ini masih "sendiri". Pemilik perlu menekan "Ajak tim" dulu.';
  end if;
  return new;
end $$;
drop trigger if exists ws_solo_member_guard_trg on public.workspace_members;
create trigger ws_solo_member_guard_trg before insert on public.workspace_members for each row execute function public.ws_solo_member_guard();

-- 7. Admin > Paket: perjelas bahwa batas "Aktivitas" hanya untuk aktivitas bersama tim.
update public.plan_features
   set label = 'Aktivitas bersama tim',
       description = 'Aktivitas sendiri (tanpa tim) gratis untuk semua. Plus: buat aktivitas bersama tim atau tekan Ajak tim, undang orang, bagi tugas, checklist, laporan, ACC, dan rapat. Anggota yang diundang boleh akun gratis.'
 where key = 'team_workspace' and label = 'Aktivitas';

notify pgrst, 'reload schema';
