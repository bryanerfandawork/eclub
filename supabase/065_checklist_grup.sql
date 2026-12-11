-- 065: Checklist bergrup di tugas Aktivitas.
--   - Checklist bisa diberi JUDUL GRUP (mis. "Konten", "Kebersihan"); poin di bawahnya ikut grup itu.
--   - Tiap poin bisa di-CC ke anggota + diberi DEADLINE (kolom plan_date yang sudah ada, kini boleh tanpa CC).
--   - Tugas OTOMATIS SELESAI saat semua poin dicentang (kecuali aktivitas wajib bukti & bukti belum diisi).
--   - Teks "# Judul" atau "#Judul" di template / Tugas Rutin otomatis jadi judul grup.
-- Butuh SQL 026 & 028. Aman dijalankan ulang.

-- 1. Kolom judul grup
alter table public.ws_task_items add column if not exists is_heading boolean not null default false;

-- 2. Penjaga poin checklist (versi 028 + judul grup + deadline tanpa CC)
create or replace function public.ws_items_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- "# Konten" → judul grup "Konten" (dipakai template & Tugas Rutin).
  if tg_op = 'INSERT' and not new.is_heading and new.title ~ '^#+\s*\S' then
    new.is_heading := true;
    new.title := left(btrim(regexp_replace(new.title, '^#+\s*', '')), 160);
  end if;
  if new.is_heading then
    new.done := false;
    new.assignee_id := null;
    new.plan_date := null;
  end if;
  if new.done and (tg_op = 'INSERT' or not old.done) then new.done_at := now(); end if;
  if not new.done then new.done_at := null; end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.workspace_members m where m.workspace_id = new.workspace_id and m.user_id = new.assignee_id) then
    raise exception 'Hanya bisa di-CC ke anggota tim';
  end if;
  -- Orang yang di-CC (bukan pengelola tugas) hanya boleh mencentang.
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.ws_can_edit_task(old.task_id)
     and (new.title <> old.title or new.assignee_id is distinct from old.assignee_id or new.plan_date is distinct from old.plan_date
          or new.task_id <> old.task_id or new.sort <> old.sort or new.is_heading <> old.is_heading) then
    raise exception 'Anda hanya bisa mencentang langkah ini';
  end if;
  return new;
end $$;
drop trigger if exists ws_items_guard_trg on public.ws_task_items;
create trigger ws_items_guard_trg before insert or update on public.ws_task_items for each row execute function public.ws_items_guard();

-- 3. Semua poin dicentang → tugas otomatis selesai.
create or replace function public.ws_items_autodone() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  if not new.done or old.done or new.is_heading then return new; end if;
  if exists (select 1 from public.ws_task_items i where i.task_id = new.task_id and not i.done and not i.is_heading) then
    return new;
  end if;
  select t.status, t.proof_link, t.proof_note, coalesce(w.require_proof, false) as need_proof into v
    from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
    where t.id = new.task_id;
  if not found or v.status <> 'open' then return new; end if;
  if v.need_proof and v.proof_link is null and v.proof_note is null then return new; end if;
  perform set_config('eclub.ws_bypass', '1', true);
  update public.ws_tasks set status = 'done' where id = new.task_id and status = 'open';
  perform set_config('eclub.ws_bypass', '', true);
  return new;
end $$;
drop trigger if exists ws_items_autodone_trg on public.ws_task_items;
create trigger ws_items_autodone_trg after update of done on public.ws_task_items for each row execute function public.ws_items_autodone();

-- 3b. Poin lama yang ditulis "#Judul" / "# Judul" → jadi judul grup (perbaikan 11 Des).
update public.ws_task_items
  set is_heading = true, done = false, assignee_id = null, plan_date = null,
      title = left(btrim(regexp_replace(title, '^#+\s*', '')), 160)
  where not is_heading and title ~ '^#+\s*\S';

create index if not exists ws_task_items_due_idx on public.ws_task_items (plan_date) where not done and not is_heading;

-- 4. Hak akses eksplisit (Grant API access mati)
grant select, insert, update, delete on public.ws_task_items to authenticated;
grant all on public.ws_task_items to service_role;

notify pgrst, 'reload schema';
