-- =====================================================================
-- 121 · QRIS / rekening usaha yang uangnya masuk ke kantong pribadi + ACC pemegang rekening (23 Des 2026)
--
-- Kasus: QRIS toko tertaut ke rekening pribadi pemilik/pengelola. Tim melaporkan uang masuk saat tugas selesai.
--   * fin_routes          : "QRIS MU" → kantong pribadi pemegangnya. Hanya pemegang yang bisa menautkan kantongnya sendiri.
--   * ws_task_fin.status  : pending (menunggu ACC, BELUM masuk saldo) → recorded (sudah di-ACC) / rejected (ditolak + alasan).
--   * ws_task_fin_report  : tim melapor. ws_fin_decide : pemegang ACC / tolak.
--   * Saat ACC            : lewat fin_hold_receive (SQL 071), jadi masuk uang pribadi, omzet usaha,
--     dan "uang usaha di kantong pribadi" sekaligus.
--   * Tim hanya melihat NAMA QRIS dan nama depan pemegangnya, tidak pernah kantong pribadi atau saldonya.
-- Butuh SQL 070, 071, 075, 108. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.
-- =====================================================================

-- 1. Tabel -------------------------------------------------------------
create table if not exists public.fin_routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  book_id uuid not null references public.fin_books (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  personal_pocket_id uuid references public.fin_pockets (id) on delete set null,
  pocket_id uuid references public.fin_pockets (id) on delete set null,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists fin_routes_book_idx on public.fin_routes (book_id) where not archived;
alter table public.fin_routes enable row level security;
-- Baris mentah (berisi kantong pribadi) hanya untuk pemegangnya. Orang lain lewat fungsi, tanpa kantong pribadi.
drop policy if exists fin_routes_own on public.fin_routes;
create policy fin_routes_own on public.fin_routes for select using (user_id = auth.uid());
revoke all on public.fin_routes from anon, authenticated;
grant select on public.fin_routes to authenticated;
grant all on public.fin_routes to service_role;

alter table public.ws_fin_links add column if not exists route_ids uuid[];

alter table public.ws_task_fin add column if not exists status text not null default 'recorded';
alter table public.ws_task_fin drop constraint if exists ws_task_fin_status_check;
alter table public.ws_task_fin add constraint ws_task_fin_status_check check (status in ('pending', 'recorded', 'rejected'));
alter table public.ws_task_fin add column if not exists route_id uuid references public.fin_routes (id) on delete set null;
alter table public.ws_task_fin add column if not exists holder_id uuid references auth.users (id) on delete set null;
alter table public.ws_task_fin add column if not exists category text;
alter table public.ws_task_fin add column if not exists reason text;
alter table public.ws_task_fin add column if not exists decided_at timestamptz;
create index if not exists ws_task_fin_pending_idx on public.ws_task_fin (holder_id) where status = 'pending';

drop policy if exists wstf_select on public.ws_task_fin;
create policy wstf_select on public.ws_task_fin for select using (
  created_by = auth.uid() or holder_id = auth.uid() or public.ws_is_manager(workspace_id)
  or (book_id is not null and public.fin_book_role(book_id) in ('owner', 'manager'))
);

-- 2. Mengatur QRIS / rekening penerima ----------------------------------
-- Masih bisa dipakai? Pemegang masih pemilik/pengelola buku dan kantong pribadinya masih ada.
create or replace function public.fin_route_live(p_route uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.fin_routes r
    join public.fin_book_members m on m.book_id = r.book_id and m.user_id = r.user_id and m.status = 'active' and m.role in ('owner', 'manager')
    join public.fin_pockets p on p.id = r.personal_pocket_id and p.user_id = r.user_id and p.book_id is null and p.wallet = 'personal' and not p.archived
    where r.id = p_route and not r.archived
  );
$$;

create or replace function public.fin_route_save(p_id uuid, p_book uuid, p_name text, p_personal uuid, p_pocket uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_book uuid := p_book; v_name text := left(btrim(coalesce(p_name, '')), 40);
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  if p_id is not null then
    select book_id into v_book from public.fin_routes where id = p_id and user_id = auth.uid() and not archived;
    if not found then raise exception 'Hanya pemegang rekeningnya yang bisa mengubah QRIS ini'; end if;
  end if;
  if coalesce(public.fin_book_role(v_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku yang bisa menghubungkan QRIS'; end if;
  if not exists (select 1 from public.fin_books where id = v_book and kind in ('business', 'fund') and not archived) then raise exception 'Pilih buku usaha atau kas bersama'; end if;
  if p_id is null and not public.ws_money_allowed(v_book) then raise exception 'Fitur ini untuk pemilik buku Plus'; end if;
  if v_name = '' then raise exception 'Beri nama, misal: QRIS Toko'; end if;
  if exists (select 1 from public.fin_routes where book_id = v_book and not archived and lower(name) = lower(v_name) and id is distinct from p_id) then
    raise exception 'Nama ini sudah dipakai di buku ini';
  end if;
  if not exists (select 1 from public.fin_pockets where id = p_personal and user_id = auth.uid() and book_id is null and wallet = 'personal' and not archived) then
    raise exception 'Pilih kantong pribadi Anda';
  end if;
  if not exists (select 1 from public.fin_pockets where id = p_pocket and book_id = v_book and not archived) then raise exception 'Pilih kantong usaha'; end if;
  if p_id is null then
    insert into public.fin_routes (user_id, book_id, name, personal_pocket_id, pocket_id)
      values (auth.uid(), v_book, v_name, p_personal, p_pocket) returning id into v_id;
  else
    update public.fin_routes set name = v_name, personal_pocket_id = p_personal, pocket_id = p_pocket where id = p_id returning id into v_id;
  end if;
  return v_id;
end $$;

-- Lepas QRIS. Laporan yang sudah masuk tetap bisa di-ACC / ditolak.
create or replace function public.fin_route_remove(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.fin_routes set archived = true
    where id = p_id and (user_id = auth.uid() or coalesce(public.fin_book_role(book_id), '') = 'owner');
  if not found then raise exception 'Hanya pemegang rekening atau pemilik buku yang bisa melepas'; end if;
end $$;

-- Semua QRIS di buku yang saya kelola. Kantong pribadi hanya terlihat oleh pemegangnya.
create or replace function public.fin_routes_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'book_id', r.book_id, 'name', r.name, 'mine', r.user_id = auth.uid(),
    'holder', split_part(coalesce(nullif(btrim(p.full_name), ''), 'Anggota'), ' ', 1),
    'live', public.fin_route_live(r.id), 'pocket_id', r.pocket_id,
    'personal_id', case when r.user_id = auth.uid() then r.personal_pocket_id end,
    'personal_name', case when r.user_id = auth.uid() then pp.name end
  ) order by r.created_at), '[]'::jsonb)
  from public.fin_routes r
  left join public.profiles p on p.id = r.user_id
  left join public.fin_pockets pp on pp.id = r.personal_pocket_id
  where not r.archived and public.fin_book_role(r.book_id) in ('owner', 'manager');
$$;

-- 3. Tautan aktivitas: QRIS mana yang boleh dipilih tim (kosong = semua) --
drop function if exists public.ws_fin_link_set(uuid, uuid, text, uuid[]);
create or replace function public.ws_fin_link_set(p_ws uuid, p_book uuid, p_ask text default 'must', p_pockets uuid[] default null, p_routes uuid[] default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_cur uuid; v_kind text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select book_id into v_cur from public.ws_fin_links where workspace_id = p_ws;
  if p_book is null then
    if v_cur is null then return; end if;
    if not (public.ws_fin_can_link(p_ws) or coalesce(public.fin_book_role(v_cur), '') in ('owner', 'manager')) then
      raise exception 'Hanya pemilik aktivitas atau pengelola buku yang bisa melepas';
    end if;
    delete from public.ws_fin_links where workspace_id = p_ws;
    update public.fin_books set workspace_id = null where id = v_cur and workspace_id = p_ws;
    return;
  end if;
  if coalesce(public.fin_book_role(p_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku yang bisa menghubungkan'; end if;
  if not public.ws_fin_can_link(p_ws) then raise exception 'Anda bukan pemilik/Pengelola aktivitas ini'; end if;
  -- Project punya keuangan sendiri (SQL 033), tidak memakai buku.
  if exists (select 1 from public.workspaces where id = p_ws and kind = 'project') then raise exception 'Project memakai tab Keuangan project sendiri'; end if;
  select kind into v_kind from public.fin_books where id = p_book and not archived;
  if v_kind is null or v_kind not in ('business', 'fund') then raise exception 'Pilih buku usaha atau kas bersama'; end if;
  if not public.ws_money_allowed(p_book) then raise exception 'Fitur ini untuk pemilik buku Plus'; end if;
  if p_ask not in ('must', 'ask', 'off') then p_ask := 'must'; end if;
  -- Kantong & QRIS harus milik buku ini. Kosong = semua.
  if p_pockets is not null and cardinality(p_pockets) = 0 then p_pockets := null; end if;
  if p_pockets is not null then
    select array_agg(id) into p_pockets from public.fin_pockets where id = any (p_pockets) and book_id = p_book;
  end if;
  if p_routes is not null and cardinality(p_routes) = 0 then p_routes := null; end if;
  if p_routes is not null then
    select array_agg(id) into p_routes from public.fin_routes where id = any (p_routes) and book_id = p_book and not archived;
  end if;
  insert into public.ws_fin_links (workspace_id, book_id, ask, pocket_ids, route_ids, linked_by)
  values (p_ws, p_book, p_ask, p_pockets, p_routes, auth.uid())
  on conflict (workspace_id) do update set book_id = excluded.book_id, ask = excluded.ask, pocket_ids = excluded.pocket_ids, route_ids = excluded.route_ids;
  -- Tautan utama lama (dipakai halaman lain) tetap terisi.
  update public.fin_books set workspace_id = p_ws where id = p_book and workspace_id is null;
end $$;

create or replace function public.ws_fin_info(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l record; v_name text; v_kind text; v_pockets jsonb; v_routes jsonb;
begin
  if not (public.ws_is_member(p_ws) or public.ws_fin_can_link(p_ws)) then return null; end if;
  select * into l from public.ws_fin_links where workspace_id = p_ws;
  if not found then return null; end if;
  select name, kind into v_name, v_kind from public.fin_books where id = l.book_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'type', p.type) order by p.created_at), '[]'::jsonb) into v_pockets
    from public.fin_pockets p
    where p.book_id = l.book_id and not p.archived and (l.pocket_ids is null or p.id = any (l.pocket_ids));
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name,
      'holder', split_part(coalesce(nullif(btrim(p.full_name), ''), 'Anggota'), ' ', 1)) order by r.created_at), '[]'::jsonb) into v_routes
    from public.fin_routes r left join public.profiles p on p.id = r.user_id
    where r.book_id = l.book_id and public.fin_route_live(r.id) and (l.route_ids is null or r.id = any (l.route_ids));
  return jsonb_build_object('book_id', l.book_id, 'book_name', v_name, 'book_kind', v_kind, 'ask', l.ask,
    'pocket_ids', to_jsonb(l.pocket_ids), 'route_ids', to_jsonb(l.route_ids), 'pockets', v_pockets, 'routes', v_routes,
    'allowed', public.ws_money_allowed(l.book_id));
end $$;

-- 4. ACC / tolak ---------------------------------------------------------
create or replace function public.ws_fin_decide(p_id uuid, p_ok boolean, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare f record; r record; v_title text; v_ws text; v_who text; v_me text; v_pocket uuid; v_tx uuid; v_url text; v_head text; v_body text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select * into f from public.ws_task_fin where id = p_id for update;
  if not found or f.holder_id is distinct from auth.uid() then raise exception 'Laporan ini tidak ditemukan'; end if;
  if f.status <> 'pending' then raise exception 'Laporan ini sudah diputuskan'; end if;
  p_reason := left(nullif(btrim(coalesce(p_reason, '')), ''), 200);
  select title into v_title from public.ws_tasks where id = f.task_id;
  select name into v_ws from public.workspaces where id = f.workspace_id;
  select split_part(coalesce(nullif(btrim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = f.created_by;
  select split_part(coalesce(nullif(btrim(full_name), ''), 'Pemegang rekening'), ' ', 1) into v_me from public.profiles where id = auth.uid();
  if p_ok then
    select * into r from public.fin_routes where id = f.route_id;
    if not found then raise exception 'QRIS ini sudah tidak ada. Tolak laporannya, lalu minta tim melapor ulang.'; end if;
    -- Kantong usaha yang dulu dipilih sudah diarsipkan? Pakai kantong usaha lain yang masih aktif.
    select id into v_pocket from public.fin_pockets where book_id = r.book_id and not archived
      order by (id = r.pocket_id) desc nulls last, tracked_only, created_at limit 1;
    v_tx := public.fin_hold_receive(r.personal_pocket_id, v_pocket, f.amount, coalesce(f.category, 'lain'),
      left(coalesce(f.note, v_title, r.name) || ' · ' || r.name || coalesce(' · Tugas: ' || v_title, '') || ' (' || coalesce(v_ws, 'Aktivitas') || ', dilaporkan ' || coalesce(v_who, 'Anggota') || ')', 300),
      (f.created_at at time zone 'Asia/Jakarta')::date, 'task');
    update public.ws_task_fin set status = 'recorded', tx_id = v_tx, decided_at = now(), reason = null where id = p_id;
  else
    if p_reason is null then raise exception 'Tulis alasannya, supaya tim tahu apa yang perlu diperbaiki'; end if;
    update public.ws_task_fin set status = 'rejected', decided_at = now(), reason = p_reason where id = p_id;
    -- Pertanyaan uang dibuka lagi supaya bisa dilaporkan ulang.
    if f.task_id is not null and not exists (select 1 from public.ws_task_fin where task_id = f.task_id and status <> 'rejected') then
      update public.ws_tasks set fin_state = null where id = f.task_id;
    end if;
  end if;
  -- Tidak ada lagi yang menunggu? Loncengnya ikut ditandai terbaca.
  if not exists (select 1 from public.ws_task_fin where holder_id = auth.uid() and status = 'pending') then
    update public.notifications set read_at = now() where user_id = auth.uid() and url = '/keuangan#lapor-uang' and read_at is null;
  end if;
  v_url := '/tim/' || f.workspace_id || coalesce('/tugas/' || f.task_id || '#uang', '');
  v_head := case when p_ok then '✅ Uang masuk di-ACC' else '↩️ Laporan uang ditolak' end;
  v_body := left('Rp' || replace(to_char(f.amount, 'FM999,999,999,999'), ',', '.') || ' lewat ' || coalesce(f.pocket_name, 'QRIS')
    || case when p_ok then ' sudah diterima ' || coalesce(v_me, '') else ': ' || p_reason end, 300);
  if f.created_by is not null and f.created_by <> auth.uid() then
    insert into public.notifications (user_id, title, body, url) values (f.created_by, v_head, v_body, v_url);
  end if;
  return jsonb_build_object('ws', f.workspace_id, 'task', f.task_id, 'title', v_head, 'body', v_body, 'url', v_url,
    'to', case when f.created_by <> auth.uid() then f.created_by end);
end $$;

-- Tim melaporkan uang masuk lewat QRIS. Belum menyentuh saldo siapa pun sampai pemegangnya ACC.
create or replace function public.ws_task_fin_report(p_task uuid, p_route uuid, p_amount bigint, p_note text, p_category text default 'lain') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t record; l record; r record; v_id uuid; v_who text; v_body text; v_title text := '📲 Uang masuk menunggu ACC Anda';
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select id, workspace_id, title into t from public.ws_tasks where id = p_task;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  if not public.ws_fin_can_record(p_task) then raise exception 'Hanya yang ditugaskan, pemilik, atau Pengelola yang bisa mencatat uang tugas ini'; end if;
  select * into l from public.ws_fin_links where workspace_id = t.workspace_id;
  if not found or l.ask = 'off' then raise exception 'Aktivitas ini belum terhubung ke buku keuangan'; end if;
  if not public.ws_money_allowed(l.book_id) then raise exception 'Fitur ini butuh pemilik buku Plus'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi jumlah uangnya'; end if;
  select * into r from public.fin_routes where id = p_route and book_id = l.book_id and (l.route_ids is null or id = any (l.route_ids));
  if not found or not public.fin_route_live(p_route) then raise exception 'QRIS ini sudah tidak bisa dipakai. Pilih yang lain.'; end if;
  insert into public.ws_task_fin (task_id, workspace_id, book_id, kind, amount, note, pocket_name, status, route_id, holder_id, category)
    values (p_task, t.workspace_id, l.book_id, 'in', p_amount, left(nullif(btrim(p_note), ''), 200), r.name, 'pending', r.id, r.user_id, coalesce(nullif(btrim(p_category), ''), 'lain'))
    returning id into v_id;
  update public.ws_tasks set fin_state = 'recorded' where id = p_task;
  -- Yang melapor adalah pemegang rekeningnya sendiri: tidak perlu ACC diri sendiri.
  if r.user_id = auth.uid() then
    perform public.ws_fin_decide(v_id, true);
    return jsonb_build_object('status', 'recorded');
  end if;
  select split_part(coalesce(nullif(btrim(full_name), ''), 'Anggota'), ' ', 1) into v_who from public.profiles where id = auth.uid();
  v_body := left(coalesce(v_who, 'Anggota') || ' melaporkan Rp' || replace(to_char(p_amount, 'FM999,999,999,999'), ',', '.') || ' lewat ' || r.name
    || coalesce(' · ' || nullif(btrim(p_note), ''), '') || '. Cek rekening Anda, lalu ACC atau tolak.', 300);
  insert into public.notifications (user_id, title, body, url) values (r.user_id, v_title, v_body, '/keuangan#lapor-uang');
  return jsonb_build_object('status', 'pending', 'to', r.user_id, 'title', v_title, 'body', v_body);
end $$;

-- Laporan yang menunggu: milik saya (perlu ACC), atau di buku yang saya kelola (hanya info).
create or replace function public.ws_fin_pending() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', f.id, 'mine', f.holder_id = auth.uid(), 'amount', f.amount, 'note', f.note, 'route', f.pocket_name, 'at', f.created_at,
      'book_id', f.book_id, 'book', b.name, 'ws', f.workspace_id, 'ws_name', w.name, 'task', f.task_id, 'title', t.title,
      'who', split_part(coalesce(nullif(btrim(p.full_name), ''), 'Anggota'), ' ', 1),
      'holder', split_part(coalesce(nullif(btrim(h.full_name), ''), 'Anggota'), ' ', 1),
      'personal', case when f.holder_id = auth.uid() then pp.name end,
      'member', public.ws_is_member(f.workspace_id),
      'proof', case when public.ws_is_member(f.workspace_id) then t.proof_link end
    ) as x
    from public.ws_task_fin f
    join public.workspaces w on w.id = f.workspace_id
    left join public.fin_books b on b.id = f.book_id
    left join public.ws_tasks t on t.id = f.task_id
    left join public.fin_routes r on r.id = f.route_id
    left join public.fin_pockets pp on pp.id = r.personal_pocket_id
    left join public.profiles p on p.id = f.created_by
    left join public.profiles h on h.id = f.holder_id
    where f.status = 'pending'
      and (f.holder_id = auth.uid() or public.fin_book_role(f.book_id) in ('owner', 'manager'))
    order by f.created_at limit 200
  ) q;
$$;

-- 5. Hapus catatan dari tugas (versi 075 + laporan QRIS) -------------------
create or replace function public.ws_task_fin_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_link uuid;
begin
  select * into r from public.ws_task_fin where id = p_id for update;
  if not found then return; end if;
  if not (r.created_by = auth.uid() or r.holder_id = auth.uid() or public.ws_is_manager(r.workspace_id)
          or (r.book_id is not null and coalesce(public.fin_book_role(r.book_id), '') in ('owner', 'manager'))
          or (r.task_id is not null and public.ws_can_acc(r.task_id, auth.uid()))) then
    raise exception 'Tidak bisa menghapus catatan ini';
  end if;
  -- Sudah di-ACC = uangnya sudah tercatat di kantong pribadi pemegang. Hanya dia yang boleh menghapus.
  if r.holder_id is not null and r.status = 'recorded' and r.tx_id is not null and r.holder_id is distinct from auth.uid() then
    raise exception 'Uang ini sudah di-ACC. Minta pemegang rekeningnya yang menghapus.';
  end if;
  if r.tx_id is not null then
    select link_id into v_link from public.fin_transactions where id = r.tx_id;
    delete from public.fin_transactions where id = r.tx_id or id = v_link;
    if r.holder_id = auth.uid() and public.fin_hold_left(r.book_id) < 0 then
      raise exception 'Uang ini sudah disetor ke usaha. Hapus dulu catatan setorannya.';
    end if;
  end if;
  delete from public.ws_task_fin where id = p_id;
  if r.task_id is not null and not exists (select 1 from public.ws_task_fin where task_id = r.task_id and status <> 'rejected') then
    update public.ws_tasks set fin_state = null where id = r.task_id and fin_state = 'recorded';
  end if;
end $$;

-- 6. Daftar "Perlu ACC" (versi 075 + status uang) --------------------------
create or replace function public.ws_acc_queue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'review_at'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', t.id, 'ws', w.id, 'ws_name', w.name, 'title', t.title, 'review_at', t.review_at,
      'who', coalesce(nullif(p.full_name, ''), 'Anggota'),
      'proof_link', t.proof_link, 'proof_note', t.proof_note, 'review_count', t.review_count,
      'items_done', (select count(*) from public.ws_task_items i where i.task_id = t.id and i.done and not i.is_heading),
      'items_total', (select count(*) from public.ws_task_items i where i.task_id = t.id and not i.is_heading),
      'item_proofs', (select coalesce(jsonb_agg(jsonb_build_object('title', i.title, 'kind', i.proof_kind, 'value', i.proof_value) order by i.sort, i.created_at), '[]'::jsonb)
                        from public.ws_task_items i where i.task_id = t.id and i.proof_value is not null),
      'fin_state', t.fin_state,
      'money_on', exists (select 1 from public.ws_fin_links l where l.workspace_id = w.id and l.ask <> 'off'),
      'money', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'kind', f.kind, 'amount', f.amount, 'note', f.note, 'pocket', f.pocket_name, 'status', f.status) order by f.created_at), '[]'::jsonb)
                  from public.ws_task_fin f where f.task_id = t.id),
      'edited', t.acc_edited_at is not null,
      'member', public.ws_is_member(w.id)
    ) as x
    from public.ws_tasks t
    join public.workspaces w on w.id = t.workspace_id
    left join public.profiles p on p.id = coalesce(t.assignee_id, t.submitted_by)
    where t.status = 'review' and not t.archived and not w.archived
      and (public.ws_is_member(w.id)
           or exists (select 1 from public.ws_links l where l.child_id = w.id and l.status = 'active' and public.ws_is_leader(l.parent_id)))
      and public.ws_can_acc(t.id, auth.uid())
    limit 50
  ) q;
$$;

-- 7. Hak akses eksplisit (Grant API access mati) ---------------------------
revoke execute on function public.fin_route_live(uuid) from public, anon, authenticated;
revoke execute on function public.fin_route_save(uuid, uuid, text, uuid, uuid), public.fin_route_remove(uuid), public.fin_routes_list(),
  public.ws_fin_link_set(uuid, uuid, text, uuid[], uuid[]), public.ws_fin_info(uuid), public.ws_fin_decide(uuid, boolean, text),
  public.ws_task_fin_report(uuid, uuid, bigint, text, text), public.ws_fin_pending(), public.ws_task_fin_delete(uuid), public.ws_acc_queue() from public, anon;
grant execute on function public.fin_route_save(uuid, uuid, text, uuid, uuid), public.fin_route_remove(uuid), public.fin_routes_list(),
  public.ws_fin_link_set(uuid, uuid, text, uuid[], uuid[]), public.ws_fin_info(uuid), public.ws_fin_decide(uuid, boolean, text),
  public.ws_task_fin_report(uuid, uuid, bigint, text, text), public.ws_fin_pending(), public.ws_task_fin_delete(uuid), public.ws_acc_queue() to authenticated;

notify pgrst, 'reload schema';
