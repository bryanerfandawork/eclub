-- =====================================================================
-- 120 · Tindak lanjut di laporan Aktivitas (Ridha, 23 Des 2026)
--
--   * Saat melaporkan tugas (Pekerjaan Selesai), tim bisa menulis banyak poin "langkah berikutnya",
--     ditujukan ke anggota lain atau diri sendiri, dengan atau tanpa deadline.
--   * ws_followups : satu baris per poin. Tetap terbuka sampai dicentang, walaupun tugas asalnya sudah selesai,
--     diarsipkan, atau dihapus.
--   * Paket: bagian dari aktivitas tim (pemiliknya Plus / Pro AI). Anggota akun gratis ikut penuh.
-- Butuh SQL 024, 028, 040, 066, 074, 105. Aman dijalankan ulang.
-- =====================================================================

create table if not exists public.ws_followups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid references public.ws_tasks (id) on delete set null,
  task_title text check (task_title is null or char_length(task_title) <= 300),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  assignee_id uuid references auth.users (id) on delete set null,
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  done_by uuid references auth.users (id) on delete set null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ws_followups_ws_idx on public.ws_followups (workspace_id, done, created_at desc);
create index if not exists ws_followups_task_idx on public.ws_followups (task_id);
create index if not exists ws_followups_mine_idx on public.ws_followups (assignee_id) where not done;
alter table public.ws_followups enable row level security;

-- 1. Paket: ikut pemilik aktivitas.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('ws_followup', 'Tindak lanjut di laporan tugas', 'Saat melaporkan tugas, tulis langkah berikutnya untuk anggota lain atau diri sendiri, bisa banyak poin dan berdeadline. Poinnya muncul di Hari ini orangnya sampai selesai. Anggota yang diundang boleh akun gratis.', 0, null, null, null, true, 41)
on conflict (key) do nothing;

create or replace function public.ws_followup_ok(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_owner_active(p_ws) and exists (
    select 1 from public.workspaces w where w.id = p_ws and not w.solo
      and (public.ws_user_plus(w.owner_id)
           or exists (select 1 from public.plan_features f where f.key = 'ws_followup' and (f.free_limit is null or f.free_limit > 0)))
  );
$$;
revoke execute on function public.ws_followup_ok(uuid) from public, anon;
grant execute on function public.ws_followup_ok(uuid) to authenticated, service_role;

-- 2. Hak akses: semua anggota melihat; yang menulis = yang mengerjakan tugasnya, atasan, pemilik, Pengelola.
drop policy if exists wsf_select on public.ws_followups;
create policy wsf_select on public.ws_followups for select using (public.ws_is_member(workspace_id));
drop policy if exists wsf_insert on public.ws_followups;
create policy wsf_insert on public.ws_followups for insert with check (
  created_by = auth.uid() and public.ws_is_member(workspace_id) and public.ws_followup_ok(workspace_id)
  and exists (select 1 from public.ws_tasks t where t.id = task_id and t.workspace_id = ws_followups.workspace_id)
  and (public.ws_can_edit_task(task_id) or public.ws_can_acc(task_id, auth.uid()))
);
drop policy if exists wsf_update on public.ws_followups;
create policy wsf_update on public.ws_followups for update
  using (public.ws_is_member(workspace_id) and (assignee_id = auth.uid() or created_by = auth.uid() or public.ws_is_manager(workspace_id)))
  with check (public.ws_is_member(workspace_id));
drop policy if exists wsf_delete on public.ws_followups;
create policy wsf_delete on public.ws_followups for delete
  using (public.ws_is_member(workspace_id) and (created_by = auth.uid() or public.ws_is_manager(workspace_id)));
revoke all on public.ws_followups from anon;
grant select, insert, update, delete on public.ws_followups to authenticated;
grant all on public.ws_followups to service_role;

-- 3. Penjaga isi: orang yang dituju hanya boleh mencentang; isi, orang & deadline diubah penulis / pemilik / Pengelola.
create or replace function public.ws_followups_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.done then
    if tg_op = 'INSERT' or not old.done then
      new.done_at := case when tg_op = 'INSERT' then coalesce(new.done_at, now()) else now() end;
      new.done_by := coalesce(auth.uid(), new.done_by, new.assignee_id);
    end if;
  else
    new.done_at := null;
    new.done_by := null;
  end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.workspace_members m where m.workspace_id = new.workspace_id and m.user_id = new.assignee_id) then
    raise exception 'Tindak lanjut hanya bisa ditujukan ke anggota aktivitas ini';
  end if;
  if tg_op = 'INSERT' then
    new.title := btrim(new.title);
    if auth.uid() is not null then
      if new.assignee_id is null then new.assignee_id := auth.uid(); end if;
      new.task_title := (select left(t.title, 300) from public.ws_tasks t where t.id = new.task_id);
      if (select count(*) from public.ws_followups f where f.task_id = new.task_id) >= 50 then
        raise exception 'Satu tugas paling banyak 50 tindak lanjut';
      end if;
    end if;
    return new;
  end if;
  -- Perubahan dari database sendiri (tugas dihapus, anggota keluar) atau dari server.
  if pg_trigger_depth() > 1 or auth.uid() is null then return new; end if;
  if new.workspace_id <> old.workspace_id or new.task_id is distinct from old.task_id or new.created_by is distinct from old.created_by
     or new.created_at <> old.created_at or new.task_title is distinct from old.task_title then
    raise exception 'Asal tindak lanjut tidak bisa diubah';
  end if;
  if (new.title <> old.title or new.assignee_id is distinct from old.assignee_id or new.due_date is distinct from old.due_date)
     and old.created_by is distinct from auth.uid() and not public.ws_is_manager(old.workspace_id) then
    raise exception 'Anda hanya bisa menandai selesai';
  end if;
  return new;
end $$;
drop trigger if exists ws_followups_guard_trg on public.ws_followups;
create trigger ws_followups_guard_trg before insert or update on public.ws_followups for each row execute function public.ws_followups_guard();

-- 4. Anggota keluar: poinnya jadi "Belum ditentukan" supaya bisa dialihkan.
create or replace function public.ws_followups_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.ws_followups set assignee_id = null where workspace_id = old.workspace_id and assignee_id = old.user_id and not done;
  return old;
end $$;
drop trigger if exists ws_followups_gone_trg on public.workspace_members;
create trigger ws_followups_gone_trg after delete on public.workspace_members for each row execute function public.ws_followups_gone();

-- 5. Lonceng: pemberitahuan tindak lanjut tetap belum dibaca walaupun tugas asalnya selesai,
--    dan otomatis terbaca setelah semua poin orang itu di tugas tersebut beres.
create or replace function public.ws_task_done_clear() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('done', 'closed') and old.status is distinct from new.status then
    update public.notifications set read_at = now()
     where read_at is null and url like '%/tugas/' || new.id::text || '%' and url not like '%#tindak-lanjut';
  end if;
  return new;
end $$;

create or replace function public.ws_followups_clear() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.assignee_id is null or old.task_id is null or old.done then return null; end if;
  if tg_op = 'UPDATE' and not new.done and new.assignee_id is not distinct from old.assignee_id then return null; end if;
  if not exists (select 1 from public.ws_followups f where f.task_id = old.task_id and f.assignee_id = old.assignee_id and not f.done) then
    update public.notifications set read_at = now()
     where user_id = old.assignee_id and read_at is null and url = '/tim/' || old.workspace_id || '/tugas/' || old.task_id || '#tindak-lanjut';
  end if;
  return null;
end $$;
drop trigger if exists ws_followups_clear_trg on public.ws_followups;
create trigger ws_followups_clear_trg after update or delete on public.ws_followups for each row execute function public.ws_followups_clear();

notify pgrst, 'reload schema';
