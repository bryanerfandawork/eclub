-- =====================================================================
-- 122 · Laporan uang tim: banyak item sekaligus, ACC per item, minta revisi, batalkan (23 Des 2026)
--
--   * Satu laporan berisi banyak item uang masuk dan keluar, tiap item dengan kantong / QRIS sendiri.
--   * Bisa dari tugas yang selesai, atau terpisah tanpa tugas (halaman Laporan uang di aktivitas).
--   * Semua item menunggu ACC dulu (bisa dimatikan per aktivitas: ws_fin_links.need_acc).
--       QRIS rekening pribadi : pemegang rekeningnya. Kantong usaha: pemilik / pengelola buku.
--       Yang melapor adalah orang yang berhak ACC → langsung tercatat.
--   * status: pending → recorded (di-ACC) / rejected (perlu revisi, diperbaiki pelapor lalu diajukan lagi) / cancelled (dibatalkan).
--   * Membatalkan wajib beralasan. Yang sudah di-ACC hanya bisa dibatalkan oleh yang berhak ACC, catatannya di buku
--     ikut dihapus, dan ditolak bila uangnya sudah disetor (bereskan setorannya dulu).
--   * Yang berhak ACC boleh meminta persetujuan pembuat laporan sebelum membatalkan (cancel_ask). Pembuat laporan setuju → dibatalkan;
--     tidak setuju → wajib menulis alasannya (cancel_reply), lalu yang berhak ACC memutuskan lagi.
-- Butuh SQL 121. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.
-- =====================================================================
do $$ begin
  if to_regclass('public.fin_routes') is null then raise exception 'Jalankan SQL 121 dulu, lalu jalankan file ini lagi.'; end if;
end $$;

-- 1. Kolom ---------------------------------------------------------------
alter table public.ws_fin_links add column if not exists need_acc boolean not null default true;
alter table public.ws_task_fin add column if not exists pocket_id uuid references public.fin_pockets (id) on delete set null;
alter table public.ws_task_fin add column if not exists decided_by uuid references auth.users (id) on delete set null;
alter table public.ws_task_fin add column if not exists tx_date date;
alter table public.ws_task_fin add column if not exists cancel_ask text;
alter table public.ws_task_fin add column if not exists cancel_by uuid references auth.users (id) on delete set null;
alter table public.ws_task_fin add column if not exists cancel_reply text;
alter table public.ws_task_fin drop constraint if exists ws_task_fin_status_check;
alter table public.ws_task_fin add constraint ws_task_fin_status_check check (status in ('pending', 'recorded', 'rejected', 'cancelled'));
create index if not exists ws_task_fin_wait_idx on public.ws_task_fin (book_id) where status = 'pending';

-- 2. Fungsi dalam (tidak bisa dipanggil dari aplikasi) ----------------------
-- Boleh memutuskan item ini? QRIS = pemegangnya. Kantong usaha = pemilik / pengelola buku.
create or replace function public.ws_fin_can_decide(p_holder uuid, p_book uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_holder is not null then p_holder = auth.uid()
    else coalesce(public.fin_book_role(p_book), '') in ('owner', 'manager') end;
$$;

create or replace function public.ws_fin_rp(p bigint) returns text
language sql immutable set search_path = '' as $$ select 'Rp' || replace(to_char(p, 'FM999,999,999,999'), ',', '.') $$;

-- Tulis item ke buku keuangan. Hak akses sudah diperiksa pemanggilnya.
create or replace function public.ws_fin_apply(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f record; r record; v_title text; v_ws text; v_who text; v_note text; v_pocket uuid; v_wallet text; v_tx uuid; v_day date;
begin
  select * into f from public.ws_task_fin where id = p_id for update;
  select title into v_title from public.ws_tasks where id = f.task_id;
  select name into v_ws from public.workspaces where id = f.workspace_id;
  select split_part(coalesce(nullif(btrim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = f.created_by;
  v_day := coalesce(f.tx_date, (f.created_at at time zone 'Asia/Jakarta')::date);
  v_note := left(coalesce(f.note, v_title, f.pocket_name, 'Laporan uang') || case when f.route_id is not null then ' · ' || coalesce(f.pocket_name, 'QRIS') else '' end
    || coalesce(' · Tugas: ' || v_title, '') || ' (' || coalesce(v_ws, 'Aktivitas') || ', dilaporkan ' || coalesce(v_who, 'Anggota') || ')', 300);
  if f.holder_id is not null then
    select * into r from public.fin_routes where id = f.route_id;
    if not found then raise exception 'QRIS ini sudah tidak ada. Minta revisi supaya tim memilih yang lain.'; end if;
    -- Kantong usaha yang dulu dipilih sudah diarsipkan? Pakai kantong usaha lain yang masih aktif.
    select id into v_pocket from public.fin_pockets where book_id = r.book_id and not archived
      order by (id = r.pocket_id) desc nulls last, tracked_only, created_at limit 1;
    v_tx := public.fin_hold_receive(r.personal_pocket_id, v_pocket, f.amount, coalesce(f.category, 'lain'), v_note, v_day, 'task');
  else
    select wallet into v_wallet from public.fin_pockets where id = f.pocket_id and book_id = f.book_id and not archived;
    if v_wallet is null then raise exception 'Kantong % sudah tidak aktif. Minta revisi supaya tim memilih yang lain.', coalesce(f.pocket_name, 'ini'); end if;
    perform set_config('eclub.ws_fin_pocket', f.pocket_id::text, true);
    insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
      values (v_wallet, f.kind, f.amount, coalesce(f.category, 'lain'), v_note, f.pocket_id, 'task', v_day) returning id into v_tx;
    perform set_config('eclub.ws_fin_pocket', '', true);
  end if;
  update public.ws_task_fin set status = 'recorded', tx_id = v_tx, reason = null, cancel_ask = null, cancel_reply = null where id = p_id;
end $$;

-- Periksa isi satu item dan kembalikan bentuk rapinya.
create or replace function public.ws_fin_item(p_ws uuid, p_item jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l record; r record; v_amount bigint; v_note text; v_to text := coalesce(p_item->>'to', ''); v_kind text := p_item->>'dir'; v_name text; v_id uuid;
begin
  select * into l from public.ws_fin_links where workspace_id = p_ws;
  if not found or l.ask = 'off' then raise exception 'Aktivitas ini belum terhubung ke buku keuangan'; end if;
  if not public.ws_money_allowed(l.book_id) then raise exception 'Fitur ini butuh pemilik buku Plus'; end if;
  if v_kind is null or v_kind not in ('in', 'out') then raise exception 'Pilih uang masuk atau keluar'; end if;
  if coalesce(p_item->>'amount', '') !~ '^[0-9]{1,11}$' or (p_item->>'amount')::bigint <= 0 then raise exception 'Isi jumlah uang di semua item'; end if;
  v_amount := (p_item->>'amount')::bigint;
  v_note := left(nullif(btrim(coalesce(p_item->>'note', '')), ''), 200);
  if v_note is null then raise exception 'Tulis keterangan di semua item'; end if;
  if v_to !~ '^(r:)?[0-9a-f-]{36}$' then raise exception 'Pilih kantong atau QRIS di semua item'; end if;
  if v_to like 'r:%' then
    if v_kind <> 'in' then raise exception 'QRIS hanya untuk uang masuk'; end if;
    v_id := substr(v_to, 3)::uuid;
    select * into r from public.fin_routes where id = v_id and book_id = l.book_id and (l.route_ids is null or id = any (l.route_ids));
    if not found or not public.fin_route_live(v_id) then raise exception 'QRIS ini sudah tidak bisa dipakai. Pilih yang lain.'; end if;
    return jsonb_build_object('book', l.book_id, 'kind', v_kind, 'amount', v_amount, 'note', v_note, 'name', r.name, 'route', r.id, 'holder', r.user_id,
      'category', left(coalesce(nullif(btrim(p_item->>'category'), ''), 'lain'), 60));
  end if;
  v_id := v_to::uuid;
  select name into v_name from public.fin_pockets where id = v_id and book_id = l.book_id and not archived and (l.pocket_ids is null or id = any (l.pocket_ids));
  if v_name is null then raise exception 'Pilih kantong yang tersedia'; end if;
  return jsonb_build_object('book', l.book_id, 'kind', v_kind, 'amount', v_amount, 'note', v_note, 'name', v_name, 'pocket', v_id,
    'category', left(coalesce(nullif(btrim(p_item->>'category'), ''), 'lain'), 60));
end $$;

-- Kabari yang berhak ACC (satu pesan per orang, berapa pun itemnya). Mengembalikan daftar penerima untuk notifikasi HP.
create or replace function public.ws_fin_tell(p_ws uuid, p_ids uuid[], p_title text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_who text; v_ws text; g record; v_body text; v_out jsonb := '[]'::jsonb;
begin
  select split_part(coalesce(nullif(btrim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
  select name into v_ws from public.workspaces where id = p_ws;
  for g in
    select u.uid, count(*) n, coalesce(sum(f.amount) filter (where f.kind = 'in'), 0)::bigint masuk, coalesce(sum(f.amount) filter (where f.kind = 'out'), 0)::bigint keluar
    from public.ws_task_fin f
    cross join lateral (
      select f.holder_id as uid where f.holder_id is not null
      union
      select m.user_id from public.fin_book_members m where f.holder_id is null and m.book_id = f.book_id and m.status = 'active' and m.role in ('owner', 'manager')
    ) u
    where f.id = any (p_ids) and f.status = 'pending' and u.uid <> auth.uid()
    group by u.uid
  loop
    v_body := left(coalesce(v_who, 'Anggota') || ' · ' || coalesce(v_ws, 'Aktivitas') || ': ' || g.n || ' item'
      || case when g.masuk > 0 then ', masuk ' || public.ws_fin_rp(g.masuk) else '' end
      || case when g.keluar > 0 then ', keluar ' || public.ws_fin_rp(g.keluar) else '' end || '. Cek, lalu ACC atau minta revisi.', 300);
    insert into public.notifications (user_id, title, body, url) values (g.uid, p_title, v_body, '/keuangan#lapor-uang');
    v_out := v_out || jsonb_build_object('user', g.uid, 'title', p_title, 'body', v_body);
  end loop;
  return v_out;
end $$;

-- Tidak ada lagi yang menunggu saya? Loncengnya ikut ditandai terbaca.
create or replace function public.ws_fin_clear_bell() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and url = '/keuangan#lapor-uang' and read_at is null
    and not exists (select 1 from public.ws_task_fin f where f.status = 'pending' and public.ws_fin_can_decide(f.holder_id, f.book_id));
$$;

-- Jawaban uang di tugas mengikuti item yang masih berlaku.
create or replace function public.ws_fin_sync_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_task is null then return; end if;
  if exists (select 1 from public.ws_task_fin where task_id = p_task and status <> 'cancelled') then
    update public.ws_tasks set fin_state = 'recorded' where id = p_task and fin_state is distinct from 'recorded';
  else
    update public.ws_tasks set fin_state = null where id = p_task and fin_state = 'recorded';
  end if;
end $$;

-- 3. Melapor ---------------------------------------------------------------
-- p_task null = laporan terpisah, boleh oleh semua anggota aktif aktivitas itu.
-- p_items: [{dir:'in'|'out', amount, note, to:'<kantong>' | 'r:<qris>', category}]. Semua tersimpan, atau tidak sama sekali.
create or replace function public.ws_fin_report(p_ws uuid, p_task uuid, p_items jsonb, p_date date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date; v_acc boolean; x jsonb; i jsonb; v_id uuid; v_ids uuid[] := '{}'; v_all uuid[] := '{}'; v_holder uuid; v_mine boolean;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  if p_task is not null then
    if not exists (select 1 from public.ws_tasks where id = p_task and workspace_id = p_ws) then raise exception 'Tugas tidak ditemukan'; end if;
    if not public.ws_fin_can_record(p_task) then raise exception 'Hanya yang ditugaskan, pemilik, atau Pengelola yang bisa mencatat uang tugas ini'; end if;
  elsif not public.ws_is_member(p_ws) then
    raise exception 'Hanya anggota aktivitas ini yang bisa melapor';
  end if;
  if exists (select 1 from public.workspaces where id = p_ws and archived) then raise exception 'Aktivitas ini sudah diarsipkan'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Isi minimal satu item'; end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'Maksimal 30 item per laporan'; end if;
  if p_date is not null and (p_date > v_today or p_date < v_today - 60) then raise exception 'Tanggal laporan paling lama 60 hari lalu, dan tidak boleh setelah hari ini'; end if;
  select need_acc into v_acc from public.ws_fin_links where workspace_id = p_ws;
  for x in select * from jsonb_array_elements(p_items) loop
    i := public.ws_fin_item(p_ws, x);
    v_holder := (i->>'holder')::uuid;
    insert into public.ws_task_fin (task_id, workspace_id, book_id, kind, amount, note, pocket_name, status, route_id, holder_id, pocket_id, category, tx_date)
      values (p_task, p_ws, (i->>'book')::uuid, i->>'kind', (i->>'amount')::bigint, i->>'note', i->>'name', 'pending', (i->>'route')::uuid, v_holder, (i->>'pocket')::uuid, i->>'category', coalesce(p_date, v_today))
      returning id into v_id;
    v_all := v_all || v_id;
    v_mine := public.ws_fin_can_decide(v_holder, (i->>'book')::uuid);
    -- Langsung tercatat: pelapornya yang berhak ACC, atau ACC dimatikan (hanya kantong usaha, dan hanya dari tugas).
    if v_mine or (v_holder is null and not coalesce(v_acc, true) and p_task is not null) then
      perform public.ws_fin_apply(v_id);
      if v_mine then update public.ws_task_fin set decided_by = auth.uid(), decided_at = now() where id = v_id; end if;
    else
      v_ids := v_ids || v_id;
    end if;
  end loop;
  perform public.ws_fin_sync_task(p_task);
  return jsonb_build_object('pending', cardinality(v_ids), 'recorded', cardinality(v_all) - cardinality(v_ids),
    'to', public.ws_fin_tell(p_ws, v_ids, '💰 Laporan uang perlu dicek'));
end $$;

-- 4. ACC / minta revisi ------------------------------------------------------
create or replace function public.ws_fin_decide(p_id uuid, p_ok boolean, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f record; v_me text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select * into f from public.ws_task_fin where id = p_id for update;
  if not found or not public.ws_fin_can_decide(f.holder_id, f.book_id) then raise exception 'Laporan ini tidak ditemukan'; end if;
  if f.status <> 'pending' then raise exception 'Item ini sudah diputuskan atau sedang direvisi'; end if;
  p_reason := left(nullif(btrim(coalesce(p_reason, '')), ''), 200);
  if p_ok then
    perform public.ws_fin_apply(p_id);
  else
    if p_reason is null then raise exception 'Tulis apa yang perlu diperbaiki'; end if;
    update public.ws_task_fin set status = 'rejected', reason = p_reason, cancel_ask = null, cancel_reply = null where id = p_id;
  end if;
  update public.ws_task_fin set decided_by = auth.uid(), decided_at = now() where id = p_id;
  perform public.ws_fin_sync_task(f.task_id);
  perform public.ws_fin_clear_bell();
  select split_part(coalesce(nullif(btrim(full_name), ''), 'Atasan'), ' ', 1) into v_me from public.profiles where id = auth.uid();
  return public.ws_fin_note(p_id, f.created_by, case when p_ok then '✅ Laporan uang di-ACC' else '✏️ Laporan uang perlu direvisi' end,
    case when p_ok then 'dicek ' || coalesce(v_me, 'atasan') else p_reason end);
end $$;

-- 5. Pelapor memperbaiki item yang menunggu / perlu revisi, lalu diajukan lagi ----
create or replace function public.ws_fin_revise(p_id uuid, p_item jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f record; i jsonb;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select * into f from public.ws_task_fin where id = p_id for update;
  if not found or f.created_by is distinct from auth.uid() then raise exception 'Hanya yang melapor yang bisa memperbaiki item ini'; end if;
  if f.status not in ('pending', 'rejected') then raise exception 'Item ini sudah di-ACC atau dibatalkan'; end if;
  if not public.ws_is_member(f.workspace_id) then raise exception 'Anda bukan anggota aktivitas ini lagi'; end if;
  i := public.ws_fin_item(f.workspace_id, p_item);
  update public.ws_task_fin set book_id = (i->>'book')::uuid, kind = i->>'kind', amount = (i->>'amount')::bigint, note = i->>'note', pocket_name = i->>'name',
      route_id = (i->>'route')::uuid, holder_id = (i->>'holder')::uuid, pocket_id = (i->>'pocket')::uuid, category = i->>'category',
      status = 'pending', reason = null, decided_by = null, decided_at = null, cancel_ask = null, cancel_by = null, cancel_reply = null
    where id = p_id;
  perform public.ws_fin_sync_task(f.task_id);
  if public.ws_fin_can_decide((i->>'holder')::uuid, (i->>'book')::uuid) then
    perform public.ws_fin_decide(p_id, true);
    return jsonb_build_object('pending', 0, 'to', '[]'::jsonb);
  end if;
  return jsonb_build_object('pending', 1, 'to', case when f.status = 'rejected' or f.holder_id is distinct from (i->>'holder')::uuid
    then public.ws_fin_tell(f.workspace_id, array[p_id], '✏️ Laporan uang sudah direvisi') else '[]'::jsonb end);
end $$;

-- 6. Batalkan ----------------------------------------------------------------
-- Uang QRIS yang sudah disetor / diambil tidak bisa dibatalkan sebelum setorannya dibereskan.
create or replace function public.ws_fin_held(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select f.tx_id is not null and f.holder_id is not null and
    (select coalesce(sum(case when h.kind = 'hold' then h.amount else -h.amount end), 0) from public.fin_holds h where h.user_id = f.holder_id and h.book_id = f.book_id) < f.amount
  from public.ws_task_fin f where f.id = p_id;
$$;

-- Kabari satu orang soal satu item. Mengembalikan bahan notifikasi HP.
create or replace function public.ws_fin_note(p_id uuid, p_user uuid, p_head text, p_tail text, p_url text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f record; v_url text; v_body text; v_to uuid := case when p_user <> auth.uid() then p_user end;
begin
  select * into f from public.ws_task_fin where id = p_id;
  v_url := coalesce(p_url, case when f.task_id is not null then '/tim/' || f.workspace_id || '/tugas/' || f.task_id || '#uang' else '/tim/' || f.workspace_id || '/uang' end);
  v_body := left(case when f.kind = 'in' then 'Masuk ' else 'Keluar ' end || public.ws_fin_rp(f.amount) || ' · ' || coalesce(f.note, f.pocket_name, '') || ' · ' || p_tail, 300);
  if v_to is not null then insert into public.notifications (user_id, title, body, url) values (v_to, p_head, v_body, v_url); end if;
  return jsonb_build_object('ws', f.workspace_id, 'task', f.task_id, 'title', p_head, 'body', v_body, 'url', v_url, 'to', v_to);
end $$;

-- Benar-benar membatalkan. Hak akses sudah diperiksa pemanggilnya.
create or replace function public.ws_fin_drop(p_id uuid, p_reason text, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f record; v_link uuid;
begin
  select * into f from public.ws_task_fin where id = p_id for update;
  if public.ws_fin_held(p_id) then raise exception 'Uang ini sudah disetor ke usaha. Hapus dulu catatan setorannya, baru batalkan.'; end if;
  if f.tx_id is not null then
    select link_id into v_link from public.fin_transactions where id = f.tx_id;
    delete from public.fin_transactions where id = f.tx_id or id = v_link;
  end if;
  update public.ws_task_fin set status = 'cancelled', tx_id = null, reason = p_reason, decided_by = p_by, decided_at = now(), cancel_ask = null where id = p_id;
  perform public.ws_fin_sync_task(f.task_id);
  perform public.ws_fin_clear_bell();
end $$;

-- p_ask = minta persetujuan pembuat laporan dulu (hanya untuk yang berhak ACC).
create or replace function public.ws_fin_cancel(p_id uuid, p_reason text, p_ask boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f record; v_boss boolean;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select * into f from public.ws_task_fin where id = p_id for update;
  if not found then raise exception 'Laporan ini tidak ditemukan'; end if;
  if f.status = 'cancelled' then raise exception 'Item ini sudah dibatalkan'; end if;
  p_reason := left(nullif(btrim(coalesce(p_reason, '')), ''), 200);
  if p_reason is null then raise exception 'Tulis alasannya dengan jelas'; end if;
  v_boss := public.ws_fin_can_decide(f.holder_id, f.book_id);
  if not v_boss then
    if f.status = 'recorded' and (f.holder_id is not null or f.decided_by is not null) then raise exception 'Uang ini sudah di-ACC. Minta yang meng-ACC untuk membatalkan.'; end if;
    if not (f.created_by = auth.uid() or public.ws_is_manager(f.workspace_id) or (f.task_id is not null and public.ws_can_acc(f.task_id, auth.uid()))) then
      raise exception 'Tidak bisa membatalkan item ini';
    end if;
  end if;
  if v_boss and p_ask and f.created_by is not null and f.created_by <> auth.uid() then
    if public.ws_fin_held(p_id) then raise exception 'Uang ini sudah disetor ke usaha. Hapus dulu catatan setorannya, baru batalkan.'; end if;
    update public.ws_task_fin set cancel_ask = p_reason, cancel_by = auth.uid(), cancel_reply = null where id = p_id;
    return public.ws_fin_note(p_id, f.created_by, '❓ Setuju laporan uang ini dibatalkan?', p_reason) || jsonb_build_object('asked', true);
  end if;
  perform public.ws_fin_drop(p_id, p_reason, auth.uid());
  return public.ws_fin_note(p_id, f.created_by, '🚫 Laporan uang dibatalkan', p_reason);
end $$;

-- Pembuat laporan menjawab permintaan pembatalan.
create or replace function public.ws_fin_cancel_reply(p_id uuid, p_ok boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f record;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select * into f from public.ws_task_fin where id = p_id for update;
  if not found or f.created_by is distinct from auth.uid() then raise exception 'Laporan ini tidak ditemukan'; end if;
  if f.cancel_ask is null or f.status = 'cancelled' then raise exception 'Permintaan pembatalan ini sudah selesai'; end if;
  if p_ok then
    perform public.ws_fin_drop(p_id, f.cancel_ask, f.cancel_by);
    return public.ws_fin_note(p_id, f.cancel_by, '🚫 Pembatalan disetujui pembuat laporan', f.cancel_ask, '/keuangan#lapor-uang');
  end if;
  p_note := left(nullif(btrim(coalesce(p_note, '')), ''), 200);
  if p_note is null then raise exception 'Tulis kenapa tidak setuju'; end if;
  update public.ws_task_fin set cancel_ask = null, cancel_reply = p_note where id = p_id;
  return public.ws_fin_note(p_id, f.cancel_by, '✋ Pembuat laporan tidak setuju dibatalkan', p_note, '/keuangan#lapor-uang');
end $$;

-- 7. Daftar yang menunggu (versi 121 + kantong usaha + uang keluar) dan yang sudah di-ACC -------------
create or replace function public.ws_fin_row(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', f.id, 'status', f.status, 'mine', public.ws_fin_can_decide(f.holder_id, f.book_id), 'kind', f.kind, 'amount', f.amount, 'note', f.note, 'route', f.pocket_name, 'at', f.created_at,
    'date', coalesce(f.tx_date, (f.created_at at time zone 'Asia/Jakarta')::date), 'qris', f.holder_id is not null,
    'cancel_ask', f.cancel_ask, 'cancel_reply', f.cancel_reply, 'own', f.created_by = auth.uid(),
    'book_id', f.book_id, 'book', b.name, 'ws', f.workspace_id, 'ws_name', w.name, 'task', f.task_id, 'title', t.title,
    'who', split_part(coalesce(nullif(btrim(p.full_name), ''), 'Anggota'), ' ', 1),
    'holder', case when f.holder_id is null then 'pengelola buku' else split_part(coalesce(nullif(btrim(h.full_name), ''), 'Anggota'), ' ', 1) end,
    'personal', case when f.holder_id = auth.uid() then pp.name end,
    'member', public.ws_is_member(f.workspace_id),
    'proof', case when public.ws_is_member(f.workspace_id) then t.proof_link end)
  from public.ws_task_fin f
  join public.workspaces w on w.id = f.workspace_id
  left join public.fin_books b on b.id = f.book_id
  left join public.ws_tasks t on t.id = f.task_id
  left join public.fin_routes r on r.id = f.route_id
  left join public.fin_pockets pp on pp.id = r.personal_pocket_id
  left join public.profiles p on p.id = f.created_by
  left join public.profiles h on h.id = f.holder_id
  where f.id = p_id;
$$;
create or replace function public.ws_fin_pending() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.ws_fin_row(q.id) order by q.created_at), '[]'::jsonb) from (
    select f.id, f.created_at from public.ws_task_fin f
    where f.status = 'pending' and (f.holder_id = auth.uid() or public.fin_book_role(f.book_id) in ('owner', 'manager'))
    order by f.created_at limit 300
  ) q;
$$;
-- Yang sudah di-ACC 60 hari terakhir dan masih bisa saya batalkan.
create or replace function public.ws_fin_recent() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.ws_fin_row(q.id) order by (q.cancel_ask is null), q.created_at desc), '[]'::jsonb) from (
    select f.id, f.created_at, f.cancel_ask from public.ws_task_fin f
    where f.status = 'recorded' and f.tx_id is not null and f.created_at > now() - interval '60 days' and public.ws_fin_can_decide(f.holder_id, f.book_id)
    order by f.created_at desc limit 50
  ) q;
$$;

-- 8. Nyalakan / matikan ACC per aktivitas (pemilik / pengelola buku) --------------
create or replace function public.ws_fin_acc_set(p_ws uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.ws_fin_links set need_acc = coalesce(p_on, true)
    where workspace_id = p_ws and coalesce(public.fin_book_role(book_id), '') in ('owner', 'manager');
  if not found then raise exception 'Hanya pemilik/pengelola buku yang bisa mengatur ACC uang'; end if;
end $$;

-- 9. Fungsi lama memakai aturan baru, supaya ACC tidak bisa dilewati ----------------
create or replace function public.ws_task_fin_record(p_task uuid, p_kind text, p_amount bigint, p_note text, p_pocket uuid, p_category text default 'lain') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_ws uuid;
begin
  select workspace_id into v_ws from public.ws_tasks where id = p_task;
  perform public.ws_fin_report(v_ws, p_task, jsonb_build_array(jsonb_build_object('dir', p_kind, 'amount', p_amount, 'note', p_note, 'to', p_pocket, 'category', p_category)));
  return null;
end $$;
create or replace function public.ws_task_fin_report(p_task uuid, p_route uuid, p_amount bigint, p_note text, p_category text default 'lain') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ws uuid; r jsonb;
begin
  select workspace_id into v_ws from public.ws_tasks where id = p_task;
  r := public.ws_fin_report(v_ws, p_task, jsonb_build_array(jsonb_build_object('dir', 'in', 'amount', p_amount, 'note', p_note, 'to', 'r:' || p_route, 'category', p_category)));
  return jsonb_build_object('status', case when (r->>'pending')::int > 0 then 'pending' else 'recorded' end,
    'to', r->'to'->0->>'user', 'title', r->'to'->0->>'title', 'body', r->'to'->0->>'body');
end $$;
create or replace function public.ws_task_fin_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.ws_fin_cancel(p_id, 'Dihapus', false);
end $$;

-- 10. Hak akses eksplisit (Grant API access mati) ------------------------------------
revoke execute on function public.ws_fin_can_decide(uuid, uuid), public.ws_fin_rp(bigint), public.ws_fin_apply(uuid), public.ws_fin_item(uuid, jsonb),
  public.ws_fin_tell(uuid, uuid[], text), public.ws_fin_clear_bell(), public.ws_fin_sync_task(uuid),
  public.ws_fin_held(uuid), public.ws_fin_note(uuid, uuid, text, text, text), public.ws_fin_drop(uuid, text, uuid), public.ws_fin_row(uuid) from public, anon, authenticated;
revoke execute on function public.ws_fin_report(uuid, uuid, jsonb, date), public.ws_fin_decide(uuid, boolean, text), public.ws_fin_revise(uuid, jsonb),
  public.ws_fin_cancel(uuid, text, boolean), public.ws_fin_cancel_reply(uuid, boolean, text), public.ws_fin_pending(), public.ws_fin_recent(), public.ws_fin_acc_set(uuid, boolean) from public, anon;
grant execute on function public.ws_fin_report(uuid, uuid, jsonb, date), public.ws_fin_decide(uuid, boolean, text), public.ws_fin_revise(uuid, jsonb),
  public.ws_fin_cancel(uuid, text, boolean), public.ws_fin_cancel_reply(uuid, boolean, text), public.ws_fin_pending(), public.ws_fin_recent(), public.ws_fin_acc_set(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
