-- 105: Pemberitahuan tugas otomatis terbaca saat tugas selesai/ditutup. Aman dijalankan berulang.
create or replace function public.ws_task_done_clear() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('done', 'closed') and old.status is distinct from new.status then
    update public.notifications set read_at = now()
     where read_at is null and url like '%/tugas/' || new.id::text || '%';
  end if;
  return new;
end $$;
drop trigger if exists ws_task_done_clear on public.ws_tasks;
create trigger ws_task_done_clear after update of status on public.ws_tasks
  for each row execute function public.ws_task_done_clear();

-- Bersihkan yang sudah terlanjur menumpuk.
update public.notifications n set read_at = now()
 from public.ws_tasks t
 where n.read_at is null and t.status in ('done', 'closed') and n.url like '%/tugas/' || t.id::text || '%';
