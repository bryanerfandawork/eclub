-- 096: Lonceng tidak dobel (Ridha, 15 Des 2026).
-- Aman dijalankan berulang. Boleh dijalankan sebelum atau sesudah 095.
-- Pemberitahuan baru yang sama persis (judul + tujuan) dengan yang belum dibaca tidak ditambah lagi:
-- cukup yang lama diperbarui isinya & dinaikkan ke atas.
create index if not exists notifications_unread_same_idx on public.notifications (user_id, title) where read_at is null;
create or replace function public.notifications_no_double() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select n.id into v_id from public.notifications n
    where n.user_id = new.user_id and n.read_at is null and n.title = new.title and n.url is not distinct from new.url
    order by n.created_at desc limit 1;
  if v_id is null then return new; end if;
  update public.notifications set body = coalesce(new.body, body), created_at = now() where id = v_id;
  return null;
end $$;
drop trigger if exists notifications_no_double_trg on public.notifications;
create trigger notifications_no_double_trg before insert on public.notifications for each row execute function public.notifications_no_double();

-- Yang sudah terlanjur dobel: sisakan yang terbaru, yang lebih lama ditandai dibaca.
update public.notifications n set read_at = now()
  where n.read_at is null and exists (
    select 1 from public.notifications m
    where m.user_id = n.user_id and m.read_at is null and m.title = n.title and m.url is not distinct from n.url
      and (m.created_at, m.id) > (n.created_at, n.id));


notify pgrst, 'reload schema';
