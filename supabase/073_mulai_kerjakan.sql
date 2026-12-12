-- EClub tahap 73: status "Sedang dikerjakan" yang jujur di semua akun.
--   1. ws_tasks.started_by = siapa yang mulai mengerjakan (tampil "Dimulai oleh … · jam").
--   2. Begitu poin checklist pertama dicentang, tugas otomatis dianggap "sedang dikerjakan"
--      (started_at + started_by diisi), jadi akun lain tidak lagi melihat tombol "Mulai kerjakan".
--   3. Tugas berjalan yang sudah punya poin tercentang diperbaiki sekali (backfill).
-- Butuh SQL 026 dan 065. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

alter table public.ws_tasks add column if not exists started_by uuid references auth.users (id) on delete set null;

-- 1. Saat started_at baru diisi, catat siapa yang memulai.
create or replace function public.ws_task_started_by() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.started_at is not null and old.started_at is null and new.started_by is null then
    new.started_by := auth.uid();
  end if;
  return new;
end $$;
drop trigger if exists ws_task_started_by_trg on public.ws_tasks;
create trigger ws_task_started_by_trg before update of started_at on public.ws_tasks
  for each row execute function public.ws_task_started_by();

-- 2. Poin checklist dicentang → tugas otomatis "sedang dikerjakan".
create or replace function public.ws_items_autostart() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not new.done or old.done or new.is_heading then return new; end if;
  if exists (select 1 from public.ws_tasks t where t.id = new.task_id and t.status = 'open' and t.started_at is null) then
    perform set_config('eclub.ws_bypass', '1', true);
    update public.ws_tasks set started_at = now(), started_by = coalesce(auth.uid(), started_by)
      where id = new.task_id and status = 'open' and started_at is null;
    perform set_config('eclub.ws_bypass', '', true);
  end if;
  return new;
end $$;
drop trigger if exists ws_items_autostart_trg on public.ws_task_items;
create trigger ws_items_autostart_trg after update of done on public.ws_task_items
  for each row execute function public.ws_items_autostart();

-- 3. Perbaiki tugas berjalan yang sudah ada poin tercentang tapi belum "dimulai".
update public.ws_tasks t set started_at = now()
  where t.status = 'open' and t.started_at is null
    and exists (select 1 from public.ws_task_items i where i.task_id = t.id and i.done and not i.is_heading);

notify pgrst, 'reload schema';
