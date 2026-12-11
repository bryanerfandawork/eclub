-- EClub tahap 70: 1 BUKU KEUANGAN UNTUK BANYAK AKTIVITAS + "ADA UANG MASUK/KELUAR?" SAAT TUGAS SELESAI.
--   - Satu buku keuangan (usaha / kas bersama) bisa dihubungkan ke beberapa aktivitas,
--     mis. "Keuangan MUGOS" → "Head of MUGOS" + "MUGOS Store".
--   - Per aktivitas: Wajib dijawab / Ditanya saja / Mati, dan bisa dibatasi kantong (dompet) mana saja.
--   - Saat tugas selesai, yang ditugaskan (atau pemilik / Pengelola aktivitas) menjawab:
--     Tidak ada, atau Masuk/Keluar, berapa, untuk apa, dari kantong mana → tercatat di buku itu.
--   - Anggota TIDAK bisa melihat buku atau saldo: mereka hanya melihat NAMA kantong saat mengisi,
--     dan catatan dari tugas yang mereka isi sendiri.
--   - Butuh pemilik buku Plus (plan_features ws_money, Gratis 0).
-- Butuh SQL 029, 052, 059. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

-- =====================================================================
-- 1. Tabel
-- =====================================================================
-- Satu aktivitas → satu buku. Satu buku → banyak aktivitas.
create table if not exists public.ws_fin_links (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  book_id uuid not null references public.fin_books (id) on delete cascade,
  ask text not null default 'must' check (ask in ('must', 'ask', 'off')),
  pocket_ids uuid[],
  linked_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists ws_fin_links_book_idx on public.ws_fin_links (book_id);

-- Catatan uang yang dibuat dari tugas (salinan ringan, tanpa saldo).
create table if not exists public.ws_task_fin (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.ws_tasks (id) on delete set null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  book_id uuid references public.fin_books (id) on delete set null,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  kind text not null check (kind in ('in', 'out')),
  amount bigint not null check (amount > 0 and amount < 100000000000),
  note text check (note is null or char_length(note) <= 200),
  pocket_name text,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists ws_task_fin_task_idx on public.ws_task_fin (task_id);
create index if not exists ws_task_fin_ws_idx on public.ws_task_fin (workspace_id, created_at desc);

-- Jawaban per tugas: none = "Tidak ada", recorded = sudah dicatat.
alter table public.ws_tasks add column if not exists fin_state text check (fin_state is null or fin_state in ('none', 'recorded'));

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('ws_money', 'Uang dari tugas ke buku keuangan', 'Satu buku keuangan untuk beberapa aktivitas. Saat tugas selesai, tim mengisi uang masuk/keluar tanpa bisa melihat saldo.', 0, null, null, null, true, 42)
on conflict (key) do nothing;

-- Data lama: buku yang sudah terhubung ke 1 aktivitas ikut terdaftar (pertanyaan uang dimatikan dulu).
insert into public.ws_fin_links (workspace_id, book_id, ask, linked_by)
select b.workspace_id, b.id, 'off', b.owner_id
from public.fin_books b
where b.workspace_id is not null and b.kind in ('business', 'fund') and not b.archived
on conflict (workspace_id) do nothing;

-- =====================================================================
-- 2. Fungsi bantu
-- =====================================================================
create or replace function public.ws_money_allowed(p_book uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.fin_owner_plus(p_book)
      or exists (select 1 from public.plan_features where key = 'ws_money' and (free_limit is null or free_limit > 0));
$$;

-- Boleh mengatur tautan aktivitas ini? Pemilik/Pengelola aktivitas, atau pimpinan induknya (SQL 059).
create or replace function public.ws_fin_can_link(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_is_manager(p_ws)
      or exists (select 1 from public.workspaces w where w.id = p_ws and w.owner_id = auth.uid())
      or exists (select 1 from public.ws_links l where l.child_id = p_ws and l.status = 'active' and public.ws_is_manager(l.parent_id));
$$;

-- Boleh mencatat uang dari tugas ini? Yang ditugaskan, rekan di tugas, pemilik, atau Pengelola.
create or replace function public.ws_fin_can_record(p_task uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ws_tasks t
    where t.id = p_task
      and (public.ws_is_manager(t.workspace_id)
        or ((t.assignee_id = auth.uid() or auth.uid() = any (coalesce(t.helpers, '{}'::uuid[]))) and public.ws_is_member(t.workspace_id)))
  );
$$;

-- =====================================================================
-- 3. Aturan keamanan
-- =====================================================================
alter table public.ws_fin_links enable row level security;
alter table public.ws_task_fin enable row level security;

-- Tautan: dilihat anggota aktivitas (hanya nama buku lewat fungsi, bukan isinya) atau pengelola buku. Ubah lewat fungsi.
drop policy if exists wsfl_select on public.ws_fin_links;
create policy wsfl_select on public.ws_fin_links for select using (public.ws_is_member(workspace_id) or public.fin_book_role(book_id) in ('owner', 'manager'));
grant select on public.ws_fin_links to authenticated;
grant all on public.ws_fin_links to service_role;

-- Catatan dari tugas: yang mencatat, pemilik/Pengelola aktivitas, atau pemilik/pengelola buku.
drop policy if exists wstf_select on public.ws_task_fin;
create policy wstf_select on public.ws_task_fin for select using (
  created_by = auth.uid() or public.ws_is_manager(workspace_id) or (book_id is not null and public.fin_book_role(book_id) in ('owner', 'manager'))
);
grant select on public.ws_task_fin to authenticated;
grant all on public.ws_task_fin to service_role;

-- Kantong dari fungsi khusus tugas boleh dipakai walau pencatat bukan anggota buku.
create or replace function public.fin_tx_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_a uuid; v_b uuid; v_has_a boolean := false; v_has_b boolean := false;
  v_task_pocket text := coalesce(current_setting('eclub.ws_fin_pocket', true), '');
begin
  if tg_op = 'UPDATE' then new.user_id := old.user_id; end if;
  if new.pocket_id is not null then
    select book_id into v_a from public.fin_pockets where id = new.pocket_id;
    v_has_a := found;
  end if;
  if new.to_pocket_id is not null then
    select book_id into v_b from public.fin_pockets where id = new.to_pocket_id;
    v_has_b := found;
  end if;
  if v_uid is not null and not (tg_op = 'INSERT' and v_task_pocket <> '' and new.pocket_id::text = v_task_pocket and new.to_pocket_id is null) then
    if new.pocket_id is not null and (not v_has_a or not public.fin_can_pocket(new.pocket_id)) then raise exception 'Kantong tidak bisa dipakai'; end if;
    if new.to_pocket_id is not null and (not v_has_b or not public.fin_can_pocket(new.to_pocket_id)) then raise exception 'Kantong tujuan tidak bisa dipakai'; end if;
    -- Pindah dana antar buku (atau antara buku dan pribadi) hanya oleh pemilik/pengelola buku tersebut.
    if v_has_a and v_has_b and v_a is distinct from v_b then
      if v_a is not null and coalesce(public.fin_book_role(v_a), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola yang bisa memindahkan uang keluar dari buku ini'; end if;
      if v_b is not null and coalesce(public.fin_book_role(v_b), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola yang bisa memindahkan uang ke buku ini'; end if;
    end if;
  end if;
  new.book_id := coalesce(v_a, v_b);
  if tg_op = 'INSERT' and v_uid is not null then new.user_id := v_uid; end if;
  return new;
end $$;

-- =====================================================================
-- 4. Fungsi yang dipakai aplikasi
-- =====================================================================
-- Hubungkan / ubah / lepas. p_book null = lepas. Menghubungkan butuh pemilik/pengelola buku.
create or replace function public.ws_fin_link_set(p_ws uuid, p_book uuid, p_ask text default 'must', p_pockets uuid[] default null) returns void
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
  -- Kantong harus milik buku ini. Kosong = semua kantong.
  if p_pockets is not null and cardinality(p_pockets) = 0 then p_pockets := null; end if;
  if p_pockets is not null then
    select array_agg(id) into p_pockets from public.fin_pockets where id = any (p_pockets) and book_id = p_book;
  end if;
  insert into public.ws_fin_links (workspace_id, book_id, ask, pocket_ids, linked_by)
  values (p_ws, p_book, p_ask, p_pockets, auth.uid())
  on conflict (workspace_id) do update set book_id = excluded.book_id, ask = excluded.ask, pocket_ids = excluded.pocket_ids;
  -- Tautan utama lama (dipakai halaman lain) tetap terisi.
  update public.fin_books set workspace_id = p_ws where id = p_book and workspace_id is null;
end $$;

-- Info untuk anggota: nama buku, mode, dan NAMA kantong saja (tanpa saldo).
create or replace function public.ws_fin_info(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l record; v_name text; v_kind text; v_pockets jsonb;
begin
  if not (public.ws_is_member(p_ws) or public.ws_fin_can_link(p_ws)) then return null; end if;
  select * into l from public.ws_fin_links where workspace_id = p_ws;
  if not found then return null; end if;
  select name, kind into v_name, v_kind from public.fin_books where id = l.book_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'type', p.type) order by p.created_at), '[]'::jsonb) into v_pockets
    from public.fin_pockets p
    where p.book_id = l.book_id and not p.archived and (l.pocket_ids is null or p.id = any (l.pocket_ids));
  return jsonb_build_object('book_id', l.book_id, 'book_name', v_name, 'book_kind', v_kind, 'ask', l.ask,
    'pocket_ids', to_jsonb(l.pocket_ids), 'pockets', v_pockets, 'allowed', public.ws_money_allowed(l.book_id));
end $$;

-- Catat uang dari tugas. Mengembalikan id catatan keuangan.
create or replace function public.ws_task_fin_record(p_task uuid, p_kind text, p_amount bigint, p_note text, p_pocket uuid, p_category text default 'lain') returns uuid
language plpgsql security definer set search_path = '' as $$
declare t record; l record; v_wallet text; v_tx uuid; v_pname text; v_wname text; v_note text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk dulu'; end if;
  select id, workspace_id, title into t from public.ws_tasks where id = p_task;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  if not public.ws_fin_can_record(p_task) then raise exception 'Hanya yang ditugaskan, pemilik, atau Pengelola yang bisa mencatat uang tugas ini'; end if;
  select * into l from public.ws_fin_links where workspace_id = t.workspace_id;
  if not found or l.ask = 'off' then raise exception 'Aktivitas ini belum terhubung ke buku keuangan'; end if;
  if not public.ws_money_allowed(l.book_id) then raise exception 'Fitur ini butuh pemilik buku Plus'; end if;
  if p_kind not in ('in', 'out') then raise exception 'Pilih uang masuk atau keluar'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi jumlah uangnya'; end if;
  select name, wallet into v_pname, v_wallet from public.fin_pockets
    where id = p_pocket and book_id = l.book_id and not archived and (l.pocket_ids is null or id = any (l.pocket_ids));
  if v_pname is null then raise exception 'Pilih kantong yang tersedia'; end if;
  select name into v_wname from public.workspaces where id = t.workspace_id;
  v_note := left(coalesce(nullif(btrim(p_note), ''), t.title) || ' · Tugas: ' || t.title || ' (' || coalesce(v_wname, 'Aktivitas') || ')', 300);
  perform set_config('eclub.ws_fin_pocket', p_pocket::text, true);
  insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source)
  values (v_wallet, p_kind, p_amount, coalesce(nullif(btrim(p_category), ''), 'lain'), v_note, p_pocket, 'task')
  returning id into v_tx;
  perform set_config('eclub.ws_fin_pocket', '', true);
  insert into public.ws_task_fin (task_id, workspace_id, book_id, tx_id, kind, amount, note, pocket_name)
  values (p_task, t.workspace_id, l.book_id, v_tx, p_kind, p_amount, left(nullif(btrim(p_note), ''), 200), v_pname);
  update public.ws_tasks set fin_state = 'recorded' where id = p_task;
  return v_tx;
end $$;

-- Jawab "Tidak ada uang masuk/keluar".
create or replace function public.ws_task_fin_none(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.ws_fin_can_record(p_task) then raise exception 'Hanya yang ditugaskan, pemilik, atau Pengelola yang bisa menjawab'; end if;
  update public.ws_tasks set fin_state = 'none' where id = p_task and fin_state is null;
end $$;

-- Hapus catatan dari tugas (yang mencatat, pemilik/Pengelola aktivitas, atau pengelola buku). Catatan di buku ikut terhapus.
create or replace function public.ws_task_fin_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.ws_task_fin where id = p_id;
  if not found then return; end if;
  if not (r.created_by = auth.uid() or public.ws_is_manager(r.workspace_id) or (r.book_id is not null and coalesce(public.fin_book_role(r.book_id), '') in ('owner', 'manager'))) then
    raise exception 'Tidak bisa menghapus catatan ini';
  end if;
  if r.tx_id is not null then delete from public.fin_transactions where id = r.tx_id; end if;
  delete from public.ws_task_fin where id = p_id;
  if r.task_id is not null and not exists (select 1 from public.ws_task_fin where task_id = r.task_id) then
    update public.ws_tasks set fin_state = null where id = r.task_id;
  end if;
end $$;

revoke execute on function public.ws_money_allowed, public.ws_fin_can_link, public.ws_fin_can_record, public.ws_fin_link_set,
  public.ws_fin_info, public.ws_task_fin_record, public.ws_task_fin_none, public.ws_task_fin_delete from public, anon;
grant execute on function public.ws_money_allowed, public.ws_fin_can_link, public.ws_fin_can_record, public.ws_fin_link_set,
  public.ws_fin_info, public.ws_task_fin_record, public.ws_task_fin_none, public.ws_task_fin_delete to authenticated;
