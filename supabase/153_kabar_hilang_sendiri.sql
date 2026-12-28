-- 153: Pemberitahuan hilang sendiri begitu pekerjaannya beres, siapa pun yang mengerjakannya
--      (atasan lain, pengelola lain, kasir lain). Juga dipakai saat pemberitahuan digeser untuk dihapus.
-- Aman dijalankan berulang. Tidak menghapus data: barisnya hanya diberi waktu beres (resolved_at) dan tidak ditampilkan lagi.

alter table public.notifications add column if not exists resolved_at timestamptz;
-- Dicari lewat alamat tanpa bagian #..., jadi satu tugas ketemu semua kabarnya.
create index if not exists notifications_base_url_idx on public.notifications (split_part(url, '#', 1)) where resolved_at is null;

-- 1. Atasan dari Aktivitas Induk (bukan anggota): alamat cadangannya kini menyebut tugasnya, supaya kabarnya bisa dibereskan satu per satu.
create or replace function public.ws_notice_url(p_user uuid, p_ws uuid, p_task uuid, p_fallback text) returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = p_user and m.status = 'active')
              then '/tim/' || p_ws || '/tugas/' || p_task
              when p_fallback like '/today#%' then '/today?tugas=' || p_task || '#' || split_part(p_fallback, '#', 2)
              else p_fallback end;
$$;
revoke execute on function public.ws_notice_url(uuid, uuid, uuid, text) from public, anon, authenticated;

-- 2. Tugas: cocokkan kabar dengan keadaan tugasnya sekarang.
create or replace function public.notif_check_task(p_ws uuid, p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.ws_tasks;
  v_urls text[] := array['/tim/' || p_ws || '/tugas/' || p_task, '/today?tugas=' || p_task];
  v_wait boolean;
begin
  select * into t from public.ws_tasks where id = p_task;
  if t.id is null then
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and split_part(url, '#', 1) = any (v_urls);
    return;
  end if;
  v_wait := exists (select 1 from public.ws_task_reports r where r.task_id = p_task and r.decided_at is null and public.ws_unfinished_waiting(r.id));
  update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
    where n.resolved_at is null and split_part(n.url, '#', 1) = any (v_urls) and (
      -- Sudah di-ACC / dikembalikan oleh salah satu atasan
      (t.status <> 'review' and n.title like any (array['🟡 Perlu ACC%', '⏰ Masih menunggu ACC%']))
      -- Rutin terlewat / belum lengkap sudah diputuskan
      or (n.title like '⚠️ Rutin%' and ((t.status in ('done', 'closed') and t.late_state is distinct from 'missed') or t.late_asked_at >= n.created_at))
      -- Laporan "belum selesai" sudah dijawab
      or (not v_wait and n.title like any (array['🚫 Tidak dikerjakan%', '🚫 Ada yang tidak dikerjakan%', '🆘 Ada kendala%', '📝 Belum selesai%', '🔁 Ada poin ditunda%']))
      or (t.delete_requested_by is null and n.title like '🗑️ Minta izin hapus%')
      -- Pekerjaannya selesai atau ditutup
      or (t.status in ('done', 'closed') and n.title like any (array['Tugas baru%', 'Tugas untuk Anda%', 'Tugas produksi baru%', 'Poin baru · %', '📅 Tugas dijadwal ulang%',
            '⏰ Lengkapi tugas rutin%', '⏰ Produksi %', '📋 Poin checklist%', '⏰ % poin checklist deadline%', '🤝 Titipan pekerjaan%', '↩️ Dikembalikan%', '↩️ Minta dilengkapi%']))
      -- Sudah diperbaiki dan diajukan lagi
      or (t.status = 'review' and n.title like any (array['↩️ Dikembalikan%', '↩️ Minta dilengkapi%']))
      -- Poin untuk orang ini sudah dicentang atau dialihkan, siapa pun yang melakukannya
      or (n.title like any (array['📋 Poin checklist%', '⏰ % poin checklist deadline%', '🤝 Titipan pekerjaan%'])
          and t.assignee_id is distinct from n.user_id
          and not exists (select 1 from public.ws_task_items i where i.task_id = p_task and i.assignee_id = n.user_id and not i.done and i.outcome is null))
    );
end $$;

create or replace function public.notif_task_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'ws_tasks' then
    perform public.notif_check_task(old.workspace_id, old.id);
  elsif old.task_id is not null then
    perform public.notif_check_task(old.workspace_id, old.task_id);
  end if;
  return null;
exception when others then return null; -- membereskan kabar tidak boleh menggagalkan pekerjaannya
end $$;
drop trigger if exists zz_notif_task on public.ws_tasks;
create trigger zz_notif_task after update of status, late_state, late_asked_at, reviewed_at, plan_date, archived, delete_requested_by on public.ws_tasks
  for each row when (old.* is distinct from new.*) execute function public.notif_task_trg();
drop trigger if exists zz_notif_task_del on public.ws_tasks;
create trigger zz_notif_task_del after delete on public.ws_tasks for each row execute function public.notif_task_trg();
drop trigger if exists zz_notif_item on public.ws_task_items;
create trigger zz_notif_item after update of done, outcome, assignee_id on public.ws_task_items
  for each row when (old.done is distinct from new.done or old.outcome is distinct from new.outcome or old.assignee_id is distinct from new.assignee_id) execute function public.notif_task_trg();
drop trigger if exists zz_notif_item_del on public.ws_task_items;
create trigger zz_notif_item_del after delete on public.ws_task_items for each row execute function public.notif_task_trg();
drop trigger if exists zz_notif_report on public.ws_task_reports;
create trigger zz_notif_report after update of decided_at on public.ws_task_reports for each row execute function public.notif_task_trg();

-- Tugas selesai: kabar lain di tugas itu ditandai terbaca (versi 120). "Konfirmasi hasil produksi" justru muncul saat tugas selesai, jadi dikecualikan.
create or replace function public.ws_task_done_clear() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('done', 'closed') and old.status is distinct from new.status then
    update public.notifications set read_at = now()
     where read_at is null and url like '%/tugas/' || new.id::text || '%' and url not like '%#tindak-lanjut' and title <> 'Konfirmasi hasil produksi';
  end if;
  return new;
end $$;

-- 3. Tindak lanjut: semua poin orang itu di tugas tersebut beres atau dialihkan.
create or replace function public.ws_followups_clear() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.assignee_id is null or old.task_id is null or old.done then return null; end if;
  if tg_op = 'UPDATE' and not new.done and new.assignee_id is not distinct from old.assignee_id then return null; end if;
  if not exists (select 1 from public.ws_followups f where f.task_id = old.task_id and f.assignee_id = old.assignee_id and not f.done) then
    update public.notifications set read_at = coalesce(read_at, now()), resolved_at = now()
     where user_id = old.assignee_id and resolved_at is null and url = '/tim/' || old.workspace_id || '/tugas/' || old.task_id || '#tindak-lanjut'
       and title not like '✅%';
  end if;
  return null;
end $$;

-- 4. Laporan uang: hilang untuk semua yang berhak ACC begitu tidak ada lagi yang menunggu mereka.
create or replace function public.notif_check_money(p_users uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
    where n.resolved_at is null and split_part(n.url, '#', 1) = '/keuangan' and n.url = '/keuangan#lapor-uang' and n.user_id = any (p_users)
      and n.title not like '🚫%' and n.title not like '✋%'
      and not exists (
        select 1 from public.ws_task_fin f where f.status = 'pending' and (f.holder_id = n.user_id or (f.holder_id is null and exists (
          select 1 from public.fin_book_members m where m.book_id = f.book_id and m.user_id = n.user_id and m.status = 'active' and m.role in ('owner', 'manager')))));
$$;
create or replace function public.notif_money_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status <> 'pending' then return null; end if;
  perform public.notif_check_money(array(
    select old.holder_id where old.holder_id is not null
    union select m.user_id from public.fin_book_members m where old.holder_id is null and m.book_id = old.book_id));
  return null;
exception when others then return null;
end $$;
drop trigger if exists zz_notif_money on public.ws_task_fin;
create trigger zz_notif_money after update of status, holder_id, book_id on public.ws_task_fin for each row execute function public.notif_money_trg();
drop trigger if exists zz_notif_money_del on public.ws_task_fin;
create trigger zz_notif_money_del after delete on public.ws_task_fin for each row execute function public.notif_money_trg();

-- 5. Bisnisku: permintaan ubah/batal, pesanan online, stok, produksi, shift.
create or replace function public.notif_shop_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'shop_order_requests' then
    if new.status = 'pending' then return null; end if;
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and split_part(url, '#', 1) = '/api/bisnis/pilih?id=' || new.shop_id || '&ke=acc'
        and (title = 'Menunggu ACC Anda: #' || new.code or title like '% minta batal #' || new.code or title like '% minta ubah #' || new.code);
  elsif tg_table_name = 'shop_orders' then
    if new.status = 'new' then return null; end if;
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and split_part(url, '#', 1) = '/bisnis/pesanan/' || new.id and title like '🛍️ Pesanan baru%';
  elsif tg_table_name = 'shop_products' then
    if new.track_stock and new.stock <= new.min_stock then return null; end if;
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and split_part(url, '#', 1) in ('/bisnis/stok', '/bisnis/produksi') and user_id = new.owner_id
        and title in ('⚠️ Stok menipis: ' || left(new.name, 60), '⚠️ Stok menipis: ' || left(old.name, 60));
    update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
      where n.resolved_at is null and split_part(n.url, '#', 1) = '/bisnis/stok' and n.user_id = new.owner_id and n.title like '📦 Stok masih menipis%'
        and not exists (select 1 from public.shop_products p where p.owner_id = new.owner_id and p.track_stock and p.min_stock > 0 and p.stock <= p.min_stock);
  elsif tg_table_name = 'shop_productions' then
    if new.status <> 'suggest' then
      update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
        where resolved_at is null and title = '🏭 Perlu produksi: ' || left(new.product_name, 60)
          and split_part(url, '#', 1) in (select '/tim/' || l.ref_id from public.shop_links l where l.shop_id = new.shop_id and l.kind = 'activity');
    end if;
    if new.status not in ('suggest', 'plan') and new.task_id is not null then
      update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
        where resolved_at is null and split_part(url, '#', 1) = (select '/tim/' || t.workspace_id || '/tugas/' || t.id from public.ws_tasks t where t.id = new.task_id)
          and (title = 'Konfirmasi hasil produksi' or title like '⏰ Produksi %');
    end if;
  elsif tg_table_name = 'shop_shifts' then
    -- Orangnya sudah mulai shift: pengingat untuknya dan kabar ke pemilik ikut hilang.
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and created_at > now() - interval '1 day' and (
        (split_part(url, '#', 1) = '/shift' and user_id = new.user_id and (title like 'Shift ' || new.plan_name || ' mulai %' or title = 'Sudah di tempat? Mulai shift ' || new.plan_name))
        or (split_part(url, '#', 1) = '/api/bisnis/pilih?id=' || new.shop_id || '&ke=shift' and user_id = new.owner_id
            and title = (select split_part(coalesce(nullif(btrim(p.full_name), ''), p.username, 'Anggota'), ' ', 1) from public.profiles p where p.id = new.user_id) || ' belum mulai shift ' || new.plan_name));
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists zz_notif_request on public.shop_order_requests;
create trigger zz_notif_request after update of status on public.shop_order_requests for each row execute function public.notif_shop_trg();
drop trigger if exists zz_notif_order on public.shop_orders;
create trigger zz_notif_order after update of status on public.shop_orders for each row when (old.status is distinct from new.status) execute function public.notif_shop_trg();
drop trigger if exists zz_notif_stock on public.shop_products;
create trigger zz_notif_stock after update of stock, min_stock, track_stock on public.shop_products
  for each row when (old.track_stock and old.min_stock > 0 and old.stock <= old.min_stock) execute function public.notif_shop_trg();
drop trigger if exists zz_notif_production on public.shop_productions;
create trigger zz_notif_production after update of status on public.shop_productions for each row when (old.status is distinct from new.status) execute function public.notif_shop_trg();
drop trigger if exists zz_notif_shift on public.shop_shifts;
create trigger zz_notif_shift after insert on public.shop_shifts for each row execute function public.notif_shop_trg();

-- 6. Bukti yang akan dihapus: hilang setelah semua file yang disebut kabar itu di-backup (oleh siapa pun) atau sudah dihapus.
--    File yang disebut = yang waktu pengingatnya tercatat sesaat setelah kabarnya dibuat.
create or replace function public.notif_check_proof(p_url text) returns void
language sql security definer set search_path = '' as $$
  update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
    where n.resolved_at is null and split_part(n.url, '#', 1) = p_url and n.title like 'Bukti %akan dihapus%'
      and not exists (
        select 1 from public.proof_files f left join public.fin_transactions x on x.id = f.tx_id
        where f.deleted_at is null and f.backed_up_at is null
          and case when p_url like '/bukti?ws=%' then f.kind = 'tugas' and f.workspace_id::text = split_part(p_url, '=', 2)
                   else f.kind = split_part(p_url, '=', 2) and coalesce(x.user_id, f.owner_id) = n.user_id end
          and (f.reminded_at between n.created_at and n.created_at + interval '15 minutes' or f.reminded2_at between n.created_at and n.created_at + interval '15 minutes'));
$$;
create or replace function public.notif_proof_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  for v in select distinct case when o.kind = 'tugas' and o.workspace_id is not null then '/bukti?ws=' || o.workspace_id else '/bukti?kind=' || o.kind end from old_rows o loop
    perform public.notif_check_proof(v);
  end loop;
  return null;
exception when others then return null;
end $$;
drop trigger if exists zz_notif_proof on public.proof_files;
create trigger zz_notif_proof after update on public.proof_files referencing old table as old_rows for each statement execute function public.notif_proof_trg();
drop trigger if exists zz_notif_proof_del on public.proof_files;
create trigger zz_notif_proof_del after delete on public.proof_files referencing old table as old_rows for each statement execute function public.notif_proof_trg();

-- 7. Usulan rapat, izin hapus tahapan/target, dan Pengingat.
create or replace function public.notif_misc_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'ws_meeting_actions' then
    if old.status <> 'proposed' or exists (select 1 from public.ws_meeting_actions a where a.meeting_id = old.meeting_id and a.status = 'proposed') then return null; end if;
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and split_part(url, '#', 1) = '/tim/' || old.workspace_id || '/rapat/' || old.meeting_id and title like '🟡 Usulan dari rapat%';
  elsif tg_table_name = 'reminders' then
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and split_part(url, '#', 1) = '/pengingat/' || old.id;
  else
    -- ws_sections dan ws_goals: permintaan hapus sudah dijawab pemilik atau dibatalkan.
    if old.delete_requested_by is null then return null; end if;
    if tg_op = 'UPDATE' then
      if new.delete_requested_by is not null then return null; end if;
    end if;
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where resolved_at is null and split_part(url, '#', 1) in ('/tim/' || old.workspace_id || '?tab=target', '/tim/' || old.workspace_id || '?tab=tugas') and title like '🗑️ Minta izin hapus%'
        and strpos(body, ': ' || coalesce(to_jsonb(old) ->> 'name', to_jsonb(old) ->> 'title') || '. Setujui') > 0;
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists zz_notif_meeting on public.ws_meeting_actions;
create trigger zz_notif_meeting after update of status or delete on public.ws_meeting_actions for each row execute function public.notif_misc_trg();
drop trigger if exists zz_notif_section on public.ws_sections;
create trigger zz_notif_section after update of delete_requested_by or delete on public.ws_sections for each row execute function public.notif_misc_trg();
drop trigger if exists zz_notif_goal on public.ws_goals;
create trigger zz_notif_goal after update of delete_requested_by or delete on public.ws_goals for each row execute function public.notif_misc_trg();
drop trigger if exists zz_notif_reminder on public.reminders;
create trigger zz_notif_reminder after update of due_date, status on public.reminders
  for each row when (new.due_date > old.due_date or new.status is distinct from old.status) execute function public.notif_misc_trg();
drop trigger if exists zz_notif_reminder_del on public.reminders;
create trigger zz_notif_reminder_del after delete on public.reminders for each row execute function public.notif_misc_trg();

revoke execute on function public.notif_check_task(uuid, uuid), public.notif_task_trg(), public.notif_check_money(uuid[]), public.notif_money_trg(),
  public.notif_shop_trg(), public.notif_check_proof(text), public.notif_proof_trg(), public.notif_misc_trg() from public, anon, authenticated;

-- 8. Bereskan yang sudah terlanjur menumpuk.
do $$
declare r record;
begin
  for r in
    select distinct split_part(split_part(url, '#', 1), '/', 3) as ws, split_part(split_part(url, '#', 1), '/', 5) as task from public.notifications
    where resolved_at is null and url ~ '^/tim/[0-9a-f-]{36}/tugas/[0-9a-f-]{36}(#.*)?$'
  loop
    perform public.notif_check_task(r.ws::uuid, r.task::uuid);
  end loop;
  perform public.notif_check_money(array(select distinct user_id from public.notifications where url = '/keuangan#lapor-uang' and resolved_at is null));
  for r in select distinct split_part(url, '#', 1) as u from public.notifications where resolved_at is null and url like '/bukti?%' loop
    perform public.notif_check_proof(r.u);
  end loop;
end $$;
-- Atasan Aktivitas Induk, alamat lama tanpa nama tugas: beres bila tidak ada lagi tugas bernama itu yang menunggu.
update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
  where n.resolved_at is null and (
    (n.url = '/today#acc' and not exists (select 1 from public.ws_tasks t where t.status = 'review' and strpos(n.body, t.title) > 0))
    or (n.url = '/today#rutin-kurang' and not exists (select 1 from public.ws_tasks t where t.repeat_id is not null and (t.status = 'open' or t.late_state = 'missed') and strpos(n.body, t.title) > 0))
    or (n.url = '/today#laporan-belum' and not exists (select 1 from public.ws_task_reports x where x.decided_at is null and strpos(n.body, left(x.task_title, 100)) > 0)));
update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
  from public.shop_orders o where n.resolved_at is null and n.url = '/bisnis/pesanan/' || o.id and o.status <> 'new' and n.title like '🛍️ Pesanan baru%';
update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
  from public.shop_order_requests q where n.resolved_at is null and n.url = '/api/bisnis/pilih?id=' || q.shop_id || '&ke=acc' and q.status <> 'pending'
    and (n.title = 'Menunggu ACC Anda: #' || q.code or n.title like '% minta batal #' || q.code or n.title like '% minta ubah #' || q.code)
    and not exists (select 1 from public.shop_order_requests p where p.shop_id = q.shop_id and p.code = q.code and p.status = 'pending');
update public.notifications n set resolved_at = now(), read_at = coalesce(n.read_at, now())
  from public.shop_products p where n.resolved_at is null and n.user_id = p.owner_id and n.title = '⚠️ Stok menipis: ' || left(p.name, 60) and p.stock > p.min_stock
    and not exists (select 1 from public.shop_products q where q.owner_id = p.owner_id and q.name = p.name and q.track_stock and q.min_stock > 0 and q.stock <= q.min_stock);

notify pgrst, 'reload schema';
