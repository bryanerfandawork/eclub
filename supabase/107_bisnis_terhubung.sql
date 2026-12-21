-- 107: Bisnis terhubung penuh (Ridha, 21 Des 2026).
--   - "Saya hanya mengelola": uang & stok bisnis tidak masuk kekayaan bersih pemilik akun
--     (buku keuangan yang terhubung ikut ditandai managed_only).
--   - Satu bisnis terhubung ke BANYAK Aktivitas (produksi, marketing, ...) dan BANYAK buku keuangan (shop_links).
--   - Bahan baku + resep produk → HPP per pcs otomatis (shop_materials, shop_products.recipe).
--   - Produksi (shop_productions): stok menipis → usulan produksi + notifikasi ke tim produksi;
--     jadikan tugas di Aktivitas produksi; selesai → konfirmasi jumlah jadi → stok bertambah, bahan berkurang, HPP ikut.
--   - Pengaturan bentuk usaha (pajak), pembagian laba, dan checklist perizinan disimpan di shops.
-- Paket: semua ini bagian Bisnisku (Plus ke atas). Gratis hanya melihat contoh/mind map.
-- Butuh SQL 056, 057, 098. Aman dijalankan ulang.

-- =====================================================================
-- 1. Kolom baru di bisnis & produk
-- =====================================================================
alter table public.shops add column if not exists managed_only boolean not null default false;
alter table public.shops add column if not exists legal_form text not null default 'perorangan';
alter table public.shops add column if not exists legal_year smallint;
alter table public.shops add column if not exists tax_rate numeric(5, 2);
alter table public.shops add column if not exists split jsonb not null default '[]'::jsonb;
alter table public.shops add column if not exists permits jsonb not null default '{}'::jsonb;
alter table public.shops add column if not exists auto_produce boolean not null default true;
-- Kanal pemberitahuan bisnis selain lonceng: push (HP), wa (WhatsApp), email.
alter table public.shops add column if not exists alert_channels text[] not null default '{push,wa}';
alter table public.shops drop constraint if exists shops_legal_form_chk;
alter table public.shops add constraint shops_legal_form_chk
  check (legal_form in ('perorangan', 'pt_perorangan', 'koperasi', 'cv', 'firma', 'pt', 'yayasan'));

alter table public.shop_products add column if not exists recipe jsonb not null default '{}'::jsonb;
alter table public.shop_products add column if not exists produced boolean not null default false;
alter table public.shop_products add column if not exists reorder_qty numeric(12, 2) not null default 0;

alter table public.shop_stock_moves drop constraint if exists shop_stock_moves_kind_check;
alter table public.shop_stock_moves add constraint shop_stock_moves_kind_check check (kind in ('buy', 'sale', 'adjust', 'cancel', 'produce'));

-- =====================================================================
-- 1b. Kotak keluar pemberitahuan bisnis: lonceng langsung, HP/WhatsApp/email dikirim server tiap 5 menit
--     (/api/cron/acara) supaya stok menipis & produksi cepat sampai tanpa membuat tombol menunggu.
-- =====================================================================
create table if not exists public.biz_outbox (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  url text,
  channels text[] not null default '{push}',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists biz_outbox_pending_idx on public.biz_outbox (created_at) where sent_at is null;
alter table public.biz_outbox enable row level security;
grant all on public.biz_outbox to service_role;

-- Angka jumlah untuk teks pemberitahuan: 4 → "4", 2.5 → "2,5".
create or replace function public.biz_qty(p numeric) returns text
language sql immutable set search_path = '' as $$
  select replace(rtrim(rtrim(to_char(coalesce(p, 0), 'FM9999999990.99'), '0'), '.'), '.', ',');
$$;

create or replace function public.biz_alert(p_shop uuid, p_user uuid, p_title text, p_body text, p_url text) returns void
language plpgsql security definer set search_path = '' as $$
declare ch text[];
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, title, body, url) values (p_user, left(p_title, 120), left(p_body, 300), p_url);
  select alert_channels into ch from public.shops where id = p_shop;
  ch := coalesce(ch, '{push}');
  if cardinality(ch) > 0 then
    insert into public.biz_outbox (shop_id, user_id, title, body, url, channels) values (p_shop, p_user, left(p_title, 120), left(p_body, 300), p_url, ch);
  end if;
end $$;
revoke execute on function public.biz_alert(uuid, uuid, text, text, text) from public, anon, authenticated;

-- =====================================================================
-- 2. Hubungan bisnis ↔ Aktivitas / buku keuangan
-- =====================================================================
create table if not exists public.shop_links (
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('activity', 'book')),
  ref_id uuid not null,
  role text not null default 'lainnya' check (role in ('produksi', 'marketing', 'penjualan', 'keuangan', 'gudang', 'lainnya')),
  -- Nama peran yang diketik sendiri (mis. "Tim Konten", "Cabang Sleman"). role tetap menentukan perilaku (produksi = notifikasi stok).
  label text check (label is null or char_length(label) <= 40),
  created_at timestamptz not null default now(),
  primary key (shop_id, kind, ref_id)
);
alter table public.shop_links add column if not exists label text check (label is null or char_length(label) <= 40);
create index if not exists shop_links_ref_idx on public.shop_links (kind, ref_id);
alter table public.shop_links enable row level security;
drop policy if exists shop_links_select on public.shop_links;
create policy shop_links_select on public.shop_links for select using (public.shop_can(shop_id, 'any'));
drop policy if exists shop_links_write on public.shop_links;
create policy shop_links_write on public.shop_links for all
  using (owner_id = auth.uid() and public.shop_owner(shop_id) = auth.uid())
  with check (owner_id = auth.uid() and public.shop_owner(shop_id) = auth.uid() and (public.has_plus() or public.is_staff()));
grant select, insert, update, delete on public.shop_links to authenticated;
grant all on public.shop_links to service_role;

-- =====================================================================
-- 3. Bahan baku
-- =====================================================================
create table if not exists public.shop_materials (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  unit text not null default 'pcs' check (char_length(unit) between 1 and 20),
  price bigint not null default 0 check (price >= 0 and price < 100000000000),
  track_stock boolean not null default false,
  stock numeric(14, 3) not null default 0,
  min_stock numeric(14, 3) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists shop_materials_shop_idx on public.shop_materials (shop_id, name);
alter table public.shop_materials enable row level security;
drop policy if exists shop_materials_select on public.shop_materials;
create policy shop_materials_select on public.shop_materials for select using (public.shop_can(shop_id, 'any'));
drop policy if exists shop_materials_write on public.shop_materials;
create policy shop_materials_write on public.shop_materials for all
  using (public.shop_owner(shop_id) = auth.uid() or public.shop_can(shop_id, 'stok'))
  with check (owner_id = public.shop_owner(shop_id) and public.shop_work_ok(shop_id, 'stok'));
grant select, insert, update, delete on public.shop_materials to authenticated;
grant all on public.shop_materials to service_role;

-- =====================================================================
-- 4. Produksi
-- =====================================================================
create table if not exists public.shop_productions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid references public.shop_products (id) on delete set null,
  -- Disalin supaya tim produksi (bukan operator) tetap bisa membaca nama produk.
  product_name text not null,
  unit text,
  qty_plan numeric(12, 2) not null check (qty_plan > 0),
  qty_made numeric(12, 2),
  unit_cost bigint not null default 0,
  status text not null default 'plan' check (status in ('suggest', 'plan', 'done', 'cancel')),
  auto boolean not null default false,
  workspace_id uuid references public.workspaces (id) on delete set null,
  task_id uuid references public.ws_tasks (id) on delete set null,
  note text check (note is null or char_length(note) <= 400),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  done_by uuid references auth.users (id) on delete set null
);
create index if not exists shop_productions_shop_idx on public.shop_productions (shop_id, status, created_at desc);
create index if not exists shop_productions_ws_idx on public.shop_productions (workspace_id, status);
create index if not exists shop_productions_task_idx on public.shop_productions (task_id);
alter table public.shop_productions enable row level security;
drop policy if exists shop_productions_select on public.shop_productions;
create policy shop_productions_select on public.shop_productions for select
  using (public.shop_can(shop_id, 'any') or (workspace_id is not null and public.ws_is_member(workspace_id)));
drop policy if exists shop_productions_insert on public.shop_productions;
create policy shop_productions_insert on public.shop_productions for insert
  with check (owner_id = public.shop_owner(shop_id) and public.shop_work_ok(shop_id, 'stok'));
drop policy if exists shop_productions_update on public.shop_productions;
create policy shop_productions_update on public.shop_productions for update
  using (public.shop_can(shop_id, 'stok') or (workspace_id is not null and public.ws_role(workspace_id) in ('owner', 'admin')))
  with check (owner_id = public.shop_owner(shop_id) and status <> 'done');
drop policy if exists shop_productions_delete on public.shop_productions;
create policy shop_productions_delete on public.shop_productions for delete using (public.shop_owner(shop_id) = auth.uid() and status <> 'done');
grant select, insert, update, delete on public.shop_productions to authenticated;
grant all on public.shop_productions to service_role;

-- Selesai produksi: konfirmasi jumlah jadi → stok produk bertambah, HPP rata-rata diperbarui,
-- bahan baku (yang dipantau) berkurang sesuai resep, tugas Aktivitas ikut selesai.
-- Boleh: pemilik, operator stok, penanggung jawab tugas, atau pemilik/Pengelola Aktivitas produksi.
create or replace function public.shop_production_finish(p_id uuid, p_qty numeric, p_note text default null) returns numeric
language plpgsql security definer set search_path = '' as $$
declare pr public.shop_productions; prod public.shop_products; t public.ws_tasks; ok boolean; ln jsonb; yld numeric; use_qty numeric;
begin
  select * into pr from public.shop_productions where id = p_id for update;
  if pr.id is null then raise exception 'Produksi tidak ditemukan'; end if;
  if pr.status = 'done' then return pr.qty_made; end if;
  if pr.status = 'cancel' then raise exception 'Produksi ini sudah dibatalkan'; end if;
  if p_qty is null or p_qty < 0 or p_qty > 9999999 then raise exception 'Isi jumlah jadi yang benar'; end if;
  if pr.task_id is not null then select * into t from public.ws_tasks where id = pr.task_id; end if;
  ok := coalesce(public.shop_work_ok(pr.shop_id, 'stok'), false)
     or coalesce(t.id is not null and t.assignee_id = auth.uid(), false)
     or coalesce(pr.workspace_id is not null and public.ws_role(pr.workspace_id) in ('owner', 'admin'), false);
  if not ok then raise exception 'Hanya pemilik, operator stok, penanggung jawab, atau pengelola produksi yang bisa mengonfirmasi'; end if;

  if pr.product_id is not null and p_qty > 0 then
    select * into prod from public.shop_products where id = pr.product_id;
    if prod.id is not null then
      update public.shop_products set
        stock = stock + p_qty,
        track_stock = true,
        cost = case when pr.unit_cost <= 0 then cost
                    when stock > 0 and cost > 0 then round((stock * cost + p_qty * pr.unit_cost) / (stock + p_qty))
                    else pr.unit_cost end
      where id = prod.id;
      insert into public.shop_stock_moves (shop_id, owner_id, product_id, kind, qty, unit_cost, total, note)
      values (pr.shop_id, pr.owner_id, prod.id, 'produce', p_qty, pr.unit_cost, round(pr.unit_cost * p_qty), left('Hasil produksi' || coalesce(' · ' || nullif(trim(p_note), ''), ''), 200));
      -- Bahan baku berkurang sesuai resep (per 1 pcs = qty bahan / hasil).
      yld := greatest(coalesce((prod.recipe->>'yield')::numeric, 1), 0.0001);
      for ln in select * from jsonb_array_elements(coalesce(prod.recipe->'lines', '[]'::jsonb)) loop
        if (ln->>'m') ~ '^[0-9a-f-]{36}$' then
          use_qty := coalesce((ln->>'qty')::numeric, 0) * p_qty / yld;
          update public.shop_materials set stock = stock - use_qty
          where id = (ln->>'m')::uuid and shop_id = pr.shop_id and track_stock;
        end if;
      end loop;
    end if;
  end if;

  update public.shop_productions set status = 'done', qty_made = p_qty, done_at = now(), done_by = auth.uid(),
    note = coalesce(left(nullif(trim(p_note), ''), 400), note)
  where id = pr.id;
  if t.id is not null and t.status <> 'done' then
    update public.ws_tasks set status = 'done', done_at = now(), updated_at = now() where id = t.id;
  end if;
  if pr.owner_id <> auth.uid() then
    perform public.biz_alert(pr.shop_id, pr.owner_id, 'Produksi selesai ✓', left(pr.product_name || ': jadi ' || public.biz_qty(p_qty) || ' ' || coalesce(pr.unit, 'pcs') || '. Stok sudah bertambah.', 300), '/bisnis/produksi');
  end if;
  return p_qty;
end $$;
revoke execute on function public.shop_production_finish(uuid, numeric, text) from public, anon;
grant execute on function public.shop_production_finish(uuid, numeric, text) to authenticated;

-- Stok produk turun sampai batas minimum → usulan produksi (bila produk dibuat sendiri)
-- + notifikasi ke pemilik dan anggota Aktivitas produksi. Sekali per penurunan (tidak spam).
create or replace function public.shop_low_stock_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.shops; ws uuid; q numeric; m record; open_id uuid; msg text;
begin
  if not new.track_stock or new.min_stock <= 0 or new.stock > new.min_stock then return new; end if;
  if old.track_stock and old.stock <= old.min_stock then return new; end if;
  select * into s from public.shops where id = new.shop_id;
  if s.id is null or not s.auto_produce then return new; end if;
  msg := new.name || ' sisa ' || public.biz_qty(new.stock) || ' ' || coalesce(new.unit, 'pcs') || ' (batas ' || public.biz_qty(new.min_stock) || ').';
  if new.produced then
    select id into open_id from public.shop_productions where product_id = new.id and status in ('suggest', 'plan') limit 1;
    if open_id is null then
      select ref_id into ws from public.shop_links where shop_id = s.id and kind = 'activity' and role = 'produksi' order by created_at limit 1;
      q := case when new.reorder_qty > 0 then new.reorder_qty else greatest(new.min_stock * 2 - new.stock, 1) end;
      insert into public.shop_productions (shop_id, owner_id, product_id, product_name, unit, qty_plan, unit_cost, status, auto, workspace_id)
      values (s.id, s.owner_id, new.id, new.name, new.unit, q, coalesce((new.recipe->>'hpp')::bigint, new.cost), 'suggest', true, ws);
      for m in
        select distinct wm.user_id, l.ref_id from public.shop_links l
        join public.workspace_members wm on wm.workspace_id = l.ref_id and wm.status = 'active'
        where l.shop_id = s.id and l.kind = 'activity' and l.role = 'produksi' and wm.user_id <> s.owner_id
      loop
        perform public.biz_alert(s.id, m.user_id, '🏭 Perlu produksi: ' || left(new.name, 60), left(msg || ' Usulan: buat ' || public.biz_qty(q) || ' ' || coalesce(new.unit, 'pcs') || '.', 300), '/tim/' || m.ref_id || '#produksi');
      end loop;
      msg := msg || ' Usulan produksi ' || public.biz_qty(q) || ' ' || coalesce(new.unit, 'pcs') || ' sudah dibuat.';
    else
      return new;
    end if;
  end if;
  perform public.biz_alert(s.id, s.owner_id, '⚠️ Stok menipis: ' || left(new.name, 60), left(msg, 300), case when new.produced then '/bisnis/produksi' else '/bisnis/stok' end);
  return new;
end $$;
drop trigger if exists shop_low_stock_notify on public.shop_products;
create trigger shop_low_stock_notify after update of stock on public.shop_products
  for each row execute function public.shop_low_stock_notify();

-- Tugas produksi ditandai selesai/menunggu ACC tanpa konfirmasi jumlah → ingatkan untuk konfirmasi.
create or replace function public.shop_production_task_done() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pr record;
begin
  if new.status = old.status or new.status not in ('done', 'review') then return new; end if;
  for pr in select id, shop_id, owner_id, product_name from public.shop_productions where task_id = new.id and status = 'plan' loop
    perform public.biz_alert(pr.shop_id, u, 'Konfirmasi hasil produksi', pr.product_name || ': berapa jumlah yang jadi? Konfirmasi supaya stok bertambah otomatis.',
      '/tim/' || new.workspace_id || '/tugas/' || new.id)
    from (select distinct x as u from unnest(array[pr.owner_id, new.assignee_id]) as x where x is not null) q;
  end loop;
  return new;
exception when others then return new;
end $$;
drop trigger if exists shop_production_task_done on public.ws_tasks;
create trigger shop_production_task_done after update of status on public.ws_tasks
  for each row execute function public.shop_production_task_done();

-- Nama Aktivitas & buku yang terhubung (untuk operator yang tidak bisa membaca tabelnya).
drop function if exists public.shop_link_names(uuid);
create or replace function public.shop_link_names(p_shop uuid)
returns table (kind text, ref_id uuid, role text, label text, name text)
language sql stable security definer set search_path = '' as $$
  select l.kind, l.ref_id, l.role, l.label,
    coalesce(case when l.kind = 'activity' then (select w.name from public.workspaces w where w.id = l.ref_id)
                  else (select b.name from public.fin_books b where b.id = l.ref_id) end, '(terhapus)')
  from public.shop_links l where l.shop_id = p_shop and public.shop_can(p_shop, 'any')
  order by l.kind, l.created_at;
$$;
revoke execute on function public.shop_link_names(uuid) from public, anon;
grant execute on function public.shop_link_names(uuid) to authenticated;

-- Bisnis yang terhubung ke Aktivitas ini (dipakai kartu Produksi di halaman Aktivitas).
drop function if exists public.ws_shop_links(uuid);
create or replace function public.ws_shop_links(p_ws uuid)
returns table (shop_id uuid, shop_name text, role text, label text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, l.role, l.label from public.shop_links l join public.shops s on s.id = l.shop_id
  where l.kind = 'activity' and l.ref_id = p_ws and public.ws_is_member(p_ws);
$$;
revoke execute on function public.ws_shop_links(uuid) from public, anon;
grant execute on function public.ws_shop_links(uuid) to authenticated;

-- Tim produksi (Pengelola) menjadikan usulan sebagai tugas di Aktivitas. Pemilik bisnis juga boleh.
create or replace function public.shop_production_to_task(p_id uuid, p_ws uuid, p_assignee uuid, p_due date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare pr public.shop_productions; tid uuid;
begin
  select * into pr from public.shop_productions where id = p_id for update;
  if pr.id is null or pr.status not in ('suggest', 'plan') then raise exception 'Usulan produksi tidak ditemukan'; end if;
  if pr.task_id is not null then return pr.task_id; end if;
  if not exists (select 1 from public.shop_links where shop_id = pr.shop_id and kind = 'activity' and ref_id = p_ws) then
    raise exception 'Aktivitas ini belum terhubung ke bisnis';
  end if;
  if not (coalesce(public.shop_work_ok(pr.shop_id, 'stok'), false) or coalesce(public.ws_role(p_ws) in ('owner', 'admin'), false)) then
    raise exception 'Hanya pemilik bisnis atau pengelola Aktivitas yang bisa membuat tugas produksi';
  end if;
  if p_assignee is not null and not exists (select 1 from public.workspace_members where workspace_id = p_ws and user_id = p_assignee and status = 'active') then
    p_assignee := null;
  end if;
  insert into public.ws_tasks (workspace_id, title, description, assignee_id, created_by, due_date)
  values (p_ws, left('Produksi: buat ' || pr.product_name || ' ' || public.biz_qty(pr.qty_plan) || ' ' || coalesce(pr.unit, 'pcs'), 160),
    left('Tugas dari Bisnisku. Setelah selesai, buka tugas ini lalu isi "jumlah yang jadi" supaya stok bertambah otomatis.' || coalesce(E'\n' || pr.note, ''), 2000),
    p_assignee, auth.uid(), p_due)
  returning id into tid;
  update public.shop_productions set task_id = tid, workspace_id = p_ws, status = 'plan' where id = pr.id;
  if p_assignee is not null and p_assignee <> auth.uid() then
    perform public.biz_alert(pr.shop_id, p_assignee, 'Tugas produksi baru', left('Buat ' || pr.product_name || ' ' || public.biz_qty(pr.qty_plan) || ' ' || coalesce(pr.unit, 'pcs') || '.', 300), '/tim/' || p_ws || '/tugas/' || tid);
  end if;
  return tid;
end $$;
revoke execute on function public.shop_production_to_task(uuid, uuid, uuid, date) from public, anon;
grant execute on function public.shop_production_to_task(uuid, uuid, uuid, date) to authenticated;

-- Pengingat berjenjang harian (dipanggil /api/cron/daily, 06.00 WIB):
--   - Tugas produksi: H-3, H-1, dan hari H tenggat (ke penanggung jawab + pemilik), lalu "terlambat" H+1.
--   - Stok masih menipis 1 hari & 3 hari & 7 hari setelah peringatan pertama (ke pemilik).
create or replace function public.biz_daily_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Jakarta')::date; r record; n int := 0; d int; lbl text;
begin
  for r in
    select p.id, p.shop_id, p.owner_id, p.product_name, p.qty_plan, p.unit, t.id as task_id, t.workspace_id, t.assignee_id, t.due_date
    from public.shop_productions p join public.ws_tasks t on t.id = p.task_id
    where p.status = 'plan' and t.due_date is not null and t.status not in ('done', 'closed')
      and t.due_date - today in (3, 1, 0, -1)
  loop
    d := r.due_date - today;
    lbl := case d when 3 then '3 hari lagi' when 1 then 'besok' when 0 then 'hari ini' else 'terlambat 1 hari' end;
    perform public.biz_alert(r.shop_id, u, '⏰ Produksi ' || lbl || ': ' || left(r.product_name, 50),
      'Target buat ' || public.biz_qty(r.qty_plan) || ' ' || coalesce(r.unit, 'pcs') || '. Setelah selesai, isi jumlah yang jadi di tugasnya.',
      '/tim/' || r.workspace_id || '/tugas/' || r.task_id)
    from (select distinct x as u from unnest(array[r.owner_id, r.assignee_id]) as x where x is not null) q;
    n := n + 1;
  end loop;
  for r in
    select s.id, s.owner_id, count(*) as c, string_agg(pr.name, ', ' order by pr.stock) as names
    from public.shops s join public.shop_products pr on pr.shop_id = s.id
    where s.auto_produce and pr.track_stock and pr.min_stock > 0 and pr.stock <= pr.min_stock
      and exists (
        select 1 from public.notifications nt where nt.user_id = s.owner_id and nt.title like '⚠️ Stok menipis:%'
          and ((nt.created_at at time zone 'Asia/Jakarta')::date = today - 1 or (nt.created_at at time zone 'Asia/Jakarta')::date = today - 3 or (nt.created_at at time zone 'Asia/Jakarta')::date = today - 7))
    group by s.id, s.owner_id
  loop
    perform public.biz_alert(r.id, r.owner_id, '📦 Stok masih menipis (' || r.c || ' produk)', left(r.names, 200) || '. Belanja stok atau buat produksi sekarang.', '/bisnis/stok');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.biz_daily_reminders() from public, anon, authenticated;
grant execute on function public.biz_daily_reminders() to service_role;
