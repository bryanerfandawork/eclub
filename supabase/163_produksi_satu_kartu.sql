-- =====================================================================
-- 163 · Satu kartu produksi berisi banyak barang (Ridha, 31 Des 2026)
--
--   * Sekali "Mulai produksi" bisa berisi beberapa barang: satu kartu, satu tugas, poin nama barang + jumlah.
--   * Tiap barang tetap satu baris shop_productions. Yang menyatukan: batch_id (+ batch_title = judul kartu).
--   * Tugas baru selesai setelah SEMUA barang di kartunya dikonfirmasi jumlah jadinya.
-- Butuh SQL 161. Aman dijalankan ulang.
-- =====================================================================
alter table public.shop_productions add column if not exists batch_id uuid;
alter table public.shop_productions add column if not exists batch_title text check (batch_title is null or char_length(batch_title) <= 120);

-- p_items = [{"id": "<id produk>", "qty": 20}]. Pemilik/operator stok, atau anggota Aktivitas berperan Produksi.
-- p_self: tugasnya atas nama yang memulai (dipakai ruang produksi tim).
create or replace function public.shop_production_batch(p_items jsonb, p_ws uuid default null, p_self boolean default false, p_title text default null, p_due date default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  s public.shops; prod public.shop_products; pr public.shop_productions; it jsonb; q numeric;
  v_batch uuid := gen_random_uuid(); v_ids uuid[] := '{}'; v_lines text := ''; v_names text := ''; v_title text; v_boss boolean; tid uuid; who text;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Pilih 1 sampai 30 barang'; end if;
  select s2.* into s from public.shop_products p join public.shops s2 on s2.id = p.shop_id where p.id = (p_items -> 0 ->> 'id')::uuid;
  if s.id is null then raise exception 'Produk tidak ditemukan'; end if;
  v_boss := coalesce(public.shop_work_ok(s.id, 'stok'), false);
  if not v_boss then
    if p_ws is null or not coalesce(public.ws_is_member(p_ws), false) or not public.shop_owner_active(s.owner_id)
       or not exists (select 1 from public.shop_links where shop_id = s.id and kind = 'activity' and ref_id = p_ws and role = 'produksi') then
      raise exception 'Anda tidak bisa memulai produksi usaha ini';
    end if;
    p_self := true;
  elsif p_ws is not null and (not exists (select 1 from public.shop_links where shop_id = s.id and kind = 'activity' and ref_id = p_ws)
       or (p_self and not coalesce(public.ws_is_member(p_ws), false))) then
    raise exception 'Aktivitas ini belum terhubung ke bisnis';
  end if;
  if (select count(*) from public.shop_productions where shop_id = s.id and status in ('suggest', 'plan')) + jsonb_array_length(p_items) > 60 then
    raise exception 'Terlalu banyak produksi yang belum selesai. Selesaikan dulu yang sedang dibuat.';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    q := (it ->> 'qty')::numeric;
    if q is null or q <= 0 or q > 9999999 then raise exception 'Isi jumlah yang akan dibuat'; end if;
    select * into prod from public.shop_products where id = (it ->> 'id')::uuid and shop_id = s.id;
    if prod.id is null or prod.has_variants or prod.bundle <> '[]'::jsonb then raise exception 'Ada produk yang tidak bisa diproduksi'; end if;
    perform pg_advisory_xact_lock(hashtext(prod.id::text));
    select * into pr from public.shop_productions
      where product_id = prod.id and status = 'suggest' and task_id is null and (workspace_id is null or workspace_id = p_ws) and not (id = any (v_ids))
      order by created_at limit 1 for update;
    if pr.id is null then
      insert into public.shop_productions (shop_id, owner_id, product_id, product_name, unit, qty_plan, unit_cost, status, workspace_id, note)
      values (s.id, s.owner_id, prod.id, prod.name, prod.unit, q, coalesce((prod.recipe ->> 'hpp')::numeric::bigint, prod.cost, 0), 'plan', p_ws, left(nullif(trim(p_note), ''), 400))
      returning * into pr;
    else
      update public.shop_productions set qty_plan = q, status = 'plan', workspace_id = p_ws, note = coalesce(left(nullif(trim(p_note), ''), 400), note) where id = pr.id returning * into pr;
    end if;
    v_ids := v_ids || pr.id;
    v_lines := v_lines || E'\n• ' || pr.product_name || ': ' || public.biz_qty(q) || ' ' || coalesce(pr.unit, 'pcs');
    v_names := v_names || case when v_names = '' then '' else ', ' end || pr.product_name || ' ' || public.biz_qty(q);
  end loop;

  v_title := left(coalesce(nullif(trim(p_title), ''), 'Produksi ' || v_names), 120);
  update public.shop_productions set batch_id = v_batch, batch_title = v_title where id = any (v_ids);

  if p_ws is not null then
    insert into public.ws_tasks (workspace_id, title, description, assignee_id, created_by, due_date)
    values (p_ws, v_title,
      left('Barang yang dibuat:' || v_lines || E'\nSetelah selesai, isi "jumlah yang jadi" di kartu produksinya supaya stok bertambah otomatis.' || coalesce(E'\n' || nullif(trim(p_note), ''), ''), 2000),
      case when p_self then auth.uid() end, auth.uid(), p_due)
    returning id into tid;
    update public.shop_productions set task_id = tid where id = any (v_ids);
  end if;

  if s.owner_id <> auth.uid() then
    select coalesce(nullif(full_name, ''), 'Anggota tim') into who from public.profiles where id = auth.uid();
    perform public.biz_alert(s.id, s.owner_id, left('Produksi dimulai: ' || v_title, 120), left(coalesce(who, 'Anggota tim') || ' membuat ' || v_names || '.', 300), '/bisnis/produksi');
  end if;
  return v_batch;
end $$;
revoke execute on function public.shop_production_batch(jsonb, uuid, boolean, text, date, text) from public, anon;
grant execute on function public.shop_production_batch(jsonb, uuid, boolean, text, date, text) to authenticated;

-- Sama dengan SQL 107, kecuali tugas menunggu semua barang dikonfirmasi.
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
  -- Satu tugas bisa memuat banyak barang: selesai hanya setelah tidak ada lagi yang sedang dibuat.
  if t.id is not null and t.status <> 'done' and not exists (select 1 from public.shop_productions x where x.task_id = t.id and x.status in ('suggest', 'plan')) then
    update public.ws_tasks set status = 'done', done_at = now(), updated_at = now() where id = t.id;
  end if;
  if pr.owner_id <> auth.uid() then
    perform public.biz_alert(pr.shop_id, pr.owner_id, 'Produksi selesai ✓', left(pr.product_name || ': jadi ' || public.biz_qty(p_qty) || ' ' || coalesce(pr.unit, 'pcs') || '. Stok sudah bertambah.', 300), '/bisnis/produksi');
  end if;
  return p_qty;
end $$;

-- Sama dengan SQL 107, tetapi satu pengingat per kartu, bukan per barang.
create or replace function public.shop_production_task_done() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pr record;
begin
  if new.status = old.status or new.status not in ('done', 'review') then return new; end if;
  for pr in select shop_id, owner_id, string_agg(product_name, ', ' order by product_name) as product_name
    from public.shop_productions where task_id = new.id and status = 'plan' group by shop_id, owner_id loop
    perform public.biz_alert(pr.shop_id, u, 'Konfirmasi hasil produksi', pr.product_name || ': berapa jumlah yang jadi? Konfirmasi supaya stok bertambah otomatis.',
      '/tim/' || new.workspace_id || '/tugas/' || new.id)
    from (select distinct x as u from unnest(array[pr.owner_id, new.assignee_id]) as x where x is not null) q;
  end loop;
  return new;
exception when others then return new;
end $$;

notify pgrst, 'reload schema';
