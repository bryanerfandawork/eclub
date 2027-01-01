-- 172: Lanjutan 171. Pengingat bertahap untuk satu hal cukup menyala satu kali (yang terbaru), tagihan usaha dan langganan
--      ikut padam setelah beres, dan kabar biasa yang terlewat ikut padam.
--      Aturan Ridha: kabar terbaru yang belum dibereskan TETAP menyala, berapa pun umurnya.
-- Butuh SQL 171. Aman dijalankan berulang. Tidak menghapus data.

-- 1. Tagihan usaha: begitu dibayar, lunas, atau tanggalnya diganti, pengingatnya hilang untuk semua pengelola bukunya.
create or replace function public.notif_book_debt_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
    where resolved_at is null and split_part(url, '#', 1) = '/keuangan/tagihan?b=' || old.book_id
      and title ~ '^(🧾|🤲) Harus (dibayar|diterima) ' and right(title, length(old.name) + 2) = ': ' || old.name;
  return null;
exception when others then return null;
end $$;
drop trigger if exists zz_notif_book_debt on public.fin_book_debts;
create trigger zz_notif_book_debt after update of paid, paid_count, last_pay, status, due_date, due_day on public.fin_book_debts
  for each row when (new.paid > old.paid or new.paid_count > old.paid_count or new.status is distinct from old.status or new.due_date is distinct from old.due_date or new.due_day is distinct from old.due_day)
  execute function public.notif_book_debt_trg();
drop trigger if exists zz_notif_book_debt_del on public.fin_book_debts;
create trigger zz_notif_book_debt_del after delete on public.fin_book_debts for each row execute function public.notif_book_debt_trg();

-- 2. Cocokkan semua pemberitahuan satu orang (menggantikan versi 171).
create or replace function public.notif_sync(p_user uuid, p_path text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_before int; v_after int; v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  -- Sudah dibuka tapi urusannya belum selesai: menyala lagi mulai besoknya, sekali sehari (Ridha, 1 Jan 2027). Tanpa bunyi di HP.
  -- Yang ternyata sudah beres langsung dipadamkan lagi oleh pencocokan di bawah. Yang digeser (resolved_at) tidak kembali.
  -- Hanya kabar yang dibuka sejak 1 Jan 2027, supaya kabar lama tidak menyala bersamaan. Tugas yang jadwalnya belum tiba menunggu harinya.
  update public.notifications n set read_at = null
    where n.user_id = p_user and n.resolved_at is null and n.read_at >= timestamptz '2027-01-01 00:00+07'
      and (n.read_at at time zone 'Asia/Jakarta')::date < v_today
      and (n.title like any (array['Tugas baru%', 'Tugas untuk Anda%', 'Tugas produksi baru%', 'Tugas dari rapat%', '📋 %', '🤝 Titipan pekerjaan%', '☑ Checklist lengkap%', '↩️ %', '⏰ %', '⏱️ Timer masih berjalan%',
          '🟡 %', '⚠️ %', '🚫 %', '🆘 %', '📝 Belum selesai%', '🔁 Ada poin ditunda%', '🗑️ Minta izin hapus%', '💰 Laporan uang%', 'Menunggu ACC Anda: #%', '% minta batal #%', '% minta ubah #%',
          '🛍️ Pesanan baru%', '📦 Stok masih menipis%', '🏭 Perlu produksi: %', 'Konfirmasi hasil produksi', 'Undangan bergabung%', '% mengajak Anda mengelola %', 'Ajakan berteman', '🌟 Ajakan mimpi bersama%',
          '🎁 Ada hadiah%', 'Permintaan bergabung ke %', '📅 Undangan acara', 'Shift % sudah selesai?%', '👷 Gajian %', '3 hari lagi: tagihan %', 'Besok jatuh tempo: %', 'Hari ini jatuh tempo: %', 'Hari ini jadwal % membayar%', '% jatuh tempo %'])
        or n.title ~ '^(🧾|🤲) Harus (dibayar|diterima) ' or (n.title like '📌 %' and n.title not like '%menyebut Anda%') or n.url ~ '^/pengingat/[0-9a-f-]{36}')
      and not exists (select 1 from public.notifications b where b.user_id = p_user and b.title = n.title and b.url is not distinct from n.url and (b.created_at, b.id) > (n.created_at, n.id))
      and not exists (select 1 from public.ws_tasks t where n.title like 'Tugas %' and split_part(n.url, '#', 1) = '/tim/' || t.workspace_id || '/tugas/' || t.id and t.plan_date > v_today);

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
      -- Tagihan usaha: sudah dibayar sesudah kabarnya, lunas, dihapus, atau tanggalnya diundur
      or (n.title ~ '^(🧾|🤲) Harus (dibayar|diterima) ' and not exists (select 1 from public.fin_book_debts d where n.url = '/keuangan/tagihan?b=' || d.book_id and d.status = 'active'
          and (right(n.title, length(d.name) + 2) = ': ' || d.name or length(n.title) = 120)
          and (d.last_pay is null or d.last_pay < (n.created_at at time zone 'Asia/Jakarta')::date)
          and (d.due_date is null or d.due_date <= (n.created_at at time zone 'Asia/Jakarta')::date + 3)))
      or (n.title like '👷 Gajian %' and not exists (select 1 from public.payroll_runs p where p.status = 'draft' and n.url = '/api/bisnis/pilih?id=' || p.shop_id || '&ke=gaji-' || p.period))
      -- Langganan: sudah diperpanjang, atau tanggalnya sudah lewat (kabar "sudah berakhir" menggantikannya)
      or (n.title ~ '^(Plus|Pro AI|Trial Plus) Anda sudah (berakhir|selesai)' and exists (select 1 from public.profiles p where p.id = p_user
          and coalesce(case when n.title like 'Pro AI%' then p.pro_until end, p.plan_expires_at) > now() and (n.title not like 'Pro AI%' or p.pro_until > now())))
      or (n.title ~ '^(Plus Anda|Pro AI Anda|Trial Plus|Langganan Plus) berakhir ' and exists (
          select 1 from public.profiles p cross join lateral (select case when n.title like '%hari ini%' then 0 when n.title like '%besok%' then 1 else coalesce(substring(n.title from '([0-9]+) hari lagi')::int, 30) end as d) x
          where p.id = p_user and (n.created_at < now() - make_interval(days => x.d + 1)
            or (case when n.title like 'Pro AI%' then coalesce(p.pro_until, p.plan_expires_at) else p.plan_expires_at end) > n.created_at + make_interval(days => x.d + 2))))
      -- Undangan dan ajakan yang sudah dijawab
      or (n.title like 'Undangan bergabung%' and not exists (select 1 from public.workspace_members m where m.user_id = p_user and m.status = 'invited'))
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
      or (n.url = '/shift' and n.title not like 'Shift % sudah selesai?%' and n.created_at < now() - interval '16 hours')
      or (n.title like 'Shift % sudah selesai?%' and not exists (select 1 from public.shop_shifts x where x.user_id = p_user and x.ended_at is null))
      or (n.title like '% belum mulai shift %' and n.created_at < now() - interval '16 hours')
      -- Deposito sudah dicatat, dicairkan, atau diperpanjang
      or (n.url = '/keuangan/kekayaan' and n.title like '% jatuh tempo %' and not exists (select 1 from public.fin_assets a where a.user_id = p_user and a.status = 'active' and a.value_at <= n.created_at
          and starts_with(n.title, a.name || ' jatuh tempo ') and a.maturity_date <= (n.created_at at time zone 'Asia/Jakarta')::date + 3))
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

  -- Pengingat bertahap untuk hal yang sama (3 hari lagi, besok, hari ini, lewat): cukup yang terbaru.
  with s as (
    select id, created_at, case
      when title ~ '^(🧾|🤲) Harus (dibayar|diterima) ' then left(title, 1) || coalesce(url, '') || substring(title from ': (.*)$')
      when title like '👷 Gajian %' then '👷' || coalesce(url, '')
      when title ~ '^(3 hari lagi: tagihan|Besok jatuh tempo:|Hari ini jatuh tempo:) ' then 'tagihan' || regexp_replace(title, '^(3 hari lagi: tagihan|Besok jatuh tempo:|Hari ini jatuh tempo:) ', '')
      when title like 'Tagihan jatuh tempo hari ini%' then 'tagihan' || split_part(coalesce(body, ''), ': Rp', 1)
      when url = '/keuangan/kekayaan' and title like '% jatuh tempo %' then 'deposito' || regexp_replace(title, ' jatuh tempo .*$', '')
      when title like '💬%' then 'komentar' || coalesce(url, '')
      when title like '📦 Stok masih menipis%' then 'stok' || coalesce(url, '')
      when title ~ '^(Plus Anda|Pro AI Anda|Trial Plus|Langganan Plus)( Anda)? (sudah )?(berakhir|selesai)' then 'langganan'
      when title like '📌 %' and title not like '%menyebut Anda%' and url like '%#tindak-lanjut' then 'lanjut' || url
      when title like '🟡 Perlu ACC%' or title like '⏰ Masih menunggu ACC%' then 'acc' || coalesce(url, '')
      when url ~ '^/pengingat/[0-9a-f-]{36}' then url
      end as k
    from public.notifications where user_id = p_user and read_at is null and resolved_at is null)
  update public.notifications n set resolved_at = now(), read_at = now() from s a
    where n.id = a.id and a.k is not null and exists (select 1 from s b where b.k = a.k and (b.created_at, b.id) > (a.created_at, a.id));

  -- Tugasnya sudah mulai dikerjakan dan belum lewat harinya: kabar "ada tugas" tidak perlu menyala.
  update public.notifications n set read_at = now() from public.ws_tasks t
    where n.user_id = p_user and n.read_at is null and t.started_at is not null and (t.plan_date is null or t.plan_date >= v_today) and split_part(n.url, '#', 1) = '/tim/' || t.workspace_id || '/tugas/' || t.id
      and n.title like any (array['Tugas baru%', 'Tugas untuk Anda%', 'Tugas produksi baru%']);

  -- Komentar dan sebutan: padam kalau sudah dibalas (atau dibuka). Yang belum tetap menyala, berapa pun umurnya.
  update public.notifications n set read_at = now()
    where n.user_id = p_user and n.read_at is null and (n.title like '💬%' or n.title like '%menyebut Anda%')
      and exists (select 1 from public.ws_comments c where c.user_id = p_user and c.created_at > n.created_at
        and case when c.task_id is null then n.url like '/tim/' || c.workspace_id || '?tab=diskusi%' else split_part(n.url, '#', 1) = '/tim/' || c.workspace_id || '/tugas/' || c.task_id end);

  -- Kabar biasa (tidak ada yang perlu dikerjakan): tetap ada di daftar, tapi berhenti menyala setelah 1 hari.
  update public.notifications n set read_at = now()
    where n.user_id = p_user and n.read_at is null and n.created_at < now() - interval '1 day'
      and n.title like any (array['✅%', '👍%', '⏭️%', '✖️%', '❌%', '📅 Tugas dijadwal ulang%', 'Anda jadi operator %', '📅 Lanjut %', '📝 Hasil rapat%', '🔁 Tugas rutin baru%', '% mencatat di %', 'Produksi dimulai%', 'Produksi selesai%', 'Pekerjaan pesanan selesai%',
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

revoke execute on function public.notif_book_debt_trg(), public.notif_sync(uuid, text) from public, anon, authenticated;

-- 3. Bereskan sekarang untuk semua orang.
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
