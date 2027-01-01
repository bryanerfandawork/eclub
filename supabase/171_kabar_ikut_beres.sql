-- 171: Pemberitahuan dicocokkan dengan keadaan pekerjaannya setiap kali aplikasi dibuka, jadi angka lonceng ikut turun
--      walaupun pekerjaannya dibereskan dari tempat lain, oleh orang lain, atau sebelum SQL 153 ada.
-- Butuh SQL 153. Aman dijalankan berulang. Tidak menghapus data.

-- 1. Tugas (melengkapi 153): laporan yang menunggu keputusan, checklist lengkap, timer, dan tugas yang dialihkan.
create or replace function public.notif_check_task(p_ws uuid, p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.ws_tasks;
  v_urls text[] := array['/tim/' || p_ws || '/tugas/' || p_task, '/tim/' || p_ws || '/tugas/' || p_task || '?selesai=1', '/today?tugas=' || p_task];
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
      or (not v_wait and n.title like any (array['🚫 Tidak dikerjakan%', '🚫 Ada yang tidak dikerjakan%', '🆘 Ada kendala%', '📝 Belum selesai%', '🔁 Ada poin ditunda%', '% Laporan tim menunggu keputusan Anda']))
      or (t.delete_requested_by is null and n.title like '🗑️ Minta izin hapus%')
      -- Pekerjaannya selesai atau ditutup
      or ((t.archived or t.status in ('done', 'closed')) and n.title like any (array['Tugas baru%', 'Tugas untuk Anda%', 'Tugas produksi baru%', 'Poin baru%', 'Judul tugas pesanan diubah%', '☑ Checklist lengkap%', '📅 Tugas dijadwal ulang%',
            '⏰ Lengkapi tugas rutin%', '⏰ Produksi %', '📋 Poin checklist%', '⏰ % poin checklist deadline%', '🤝 Titipan pekerjaan%', '↩️ Dikembalikan%', '↩️ Minta dilengkapi%']))
      -- Sudah dikerjakan dan diajukan (lagi)
      or (t.status = 'review' and n.title like any (array['↩️ Dikembalikan%', '↩️ Minta dilengkapi%', '☑ Checklist lengkap%', '⏰ Lengkapi tugas rutin%']))
      -- Tugasnya dialihkan ke orang lain
      or (n.title like any (array['Tugas baru%', 'Tugas untuk Anda%', 'Tugas produksi baru%', '📅 Tugas dijadwal ulang%', '⏰ Lengkapi tugas rutin%', '☑ Checklist lengkap%'])
          and t.assignee_id is distinct from n.user_id and not (n.user_id = any (t.helpers)) and n.user_id is distinct from t.created_by)
      -- Timer sudah dijeda atau dihentikan
      or (n.title like '⏱️ Timer masih berjalan%' and not exists (select 1 from public.ws_time_logs l where l.task_id = p_task and l.user_id = n.user_id and l.ended_at is null))
      -- Poin untuk orang ini sudah dicentang atau dialihkan, siapa pun yang melakukannya
      or (n.title like any (array['📋 Poin checklist%', '⏰ % poin checklist deadline%', '🤝 Titipan pekerjaan%'])
          and exists (select 1 from public.ws_task_items i where i.task_id = p_task)
          and not exists (select 1 from public.ws_task_items i where i.task_id = p_task and not i.is_heading and not i.done and i.outcome is null
            and (i.assignee_id = n.user_id or (i.assignee_id is null and t.assignee_id = n.user_id))))
    );
end $$;

drop trigger if exists zz_notif_task on public.ws_tasks;
create trigger zz_notif_task after update of status, late_state, late_asked_at, reviewed_at, plan_date, archived, delete_requested_by, assignee_id, helpers on public.ws_tasks
  for each row when (old.* is distinct from new.*) execute function public.notif_task_trg();
drop trigger if exists zz_notif_timer on public.ws_time_logs;
create trigger zz_notif_timer after update of ended_at on public.ws_time_logs for each row when (old.ended_at is null and new.ended_at is not null) execute function public.notif_task_trg();

-- 2. Tagihan, piutang, dan deposito: begitu dibayar, ditutup, atau tanggalnya diganti, pengingatnya hilang.
create or replace function public.notif_asset_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
    where resolved_at is null and user_id = old.user_id and split_part(url, '#', 1) in ('/keuangan/tagihan', '/keuangan/kekayaan')
      and (title in (left('Besok jatuh tempo: ' || old.name, 120), left('3 hari lagi: tagihan ' || old.name, 120)) or starts_with(title, old.name || ' jatuh tempo ') or starts_with(body, old.name || ': Rp'));
  return null;
exception when others then return null;
end $$;
drop trigger if exists zz_notif_asset on public.fin_assets;
create trigger zz_notif_asset after update of paid_count, status, value, due_day, maturity_date on public.fin_assets
  for each row when (new.paid_count > old.paid_count or new.status is distinct from old.status or (old.side = 'debt' or old.kind = 'receivable') and new.value < old.value
    or new.due_day is distinct from old.due_day or new.maturity_date is distinct from old.maturity_date) execute function public.notif_asset_trg();
drop trigger if exists zz_notif_asset_del on public.fin_assets;
create trigger zz_notif_asset_del after delete on public.fin_assets for each row execute function public.notif_asset_trg();

-- 3. Cocokkan semua pemberitahuan satu orang dengan keadaan sekarang. p_path = halaman yang sedang dibuka: kabar tentang halaman itu jadi terbaca.
create or replace function public.notif_sync(p_user uuid, p_path text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_before int; v_after int; v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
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
      -- Undangan dan ajakan yang sudah dijawab
      or (n.title = 'Undangan bergabung' and n.url = '/tim' and not exists (select 1 from public.workspace_members m where m.user_id = p_user and m.status = 'invited'))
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
      or (n.url = '/shift' and n.created_at < now() - interval '16 hours')
      or (n.title like '% belum mulai shift %' and n.created_at < now() - interval '16 hours')
      or ((n.title like 'Besok jatuh tempo: %' or n.title like '3 hari lagi: tagihan %' or n.title like '% jatuh tempo 3 hari lagi%') and n.created_at < now() - interval '4 days')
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

  -- Kabar biasa (tidak ada yang perlu dikerjakan): tetap ada di daftar, tapi berhenti menyala setelah 1 hari.
  update public.notifications n set read_at = now()
    where n.user_id = p_user and n.read_at is null and n.created_at < now() - interval '1 day'
      and n.title like any (array['✅%', '👍%', '⏭️%', '✖️%', '📅 Lanjut %', '📝 Hasil rapat%', '🔁 Tugas rutin baru%', '% mencatat di %', 'Produksi dimulai%', 'Produksi selesai%', 'Pekerjaan pesanan selesai%',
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

-- Dipanggil aplikasi untuk orang yang sedang masuk. Mengembalikan berapa pemberitahuan yang berhenti menyala.
create or replace function public.notif_refresh(p_path text default null) returns int
language sql security definer set search_path = '' as $$
  select case when auth.uid() is null then 0 else public.notif_sync(auth.uid(), left(p_path, 200)) end;
$$;
revoke execute on function public.notif_check_task(uuid, uuid), public.notif_asset_trg(), public.notif_sync(uuid, text), public.notif_refresh(text) from public, anon, authenticated;
grant execute on function public.notif_refresh(text) to authenticated;

-- 4. Bereskan sekarang untuk semua orang.
do $$
declare u uuid;
begin
  for u in select distinct user_id from public.notifications where read_at is null loop
    perform public.notif_sync(u);
  end loop;
end $$;

notify pgrst, 'reload schema';
-- Yang masih menyala setelah dibereskan, per jenis.
select regexp_replace(split_part(title, ' · ', 1), '[0-9]+', 'N', 'g') as jenis, count(*) as masih_menyala, min(created_at)::date as paling_lama
  from public.notifications where read_at is null group by 1 order by 2 desc limit 30;
