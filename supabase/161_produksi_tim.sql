-- =====================================================================
-- 161 · Ruang produksi untuk tim (Ridha, 31 Des 2026)
--
--   * Anggota Aktivitas yang terhubung ke Bisnisku dengan peran "Produksi" bisa melihat produk,
--     bahan baku, dan stoknya (TANPA harga bahan, modal, atau HPP).
--   * Mereka bisa menekan "Mulai produksi": tugasnya langsung dibuat atas nama mereka, pemilik diberi tahu,
--     dan setelah selesai mereka mengisi jumlah jadi (aturan SQL 107, penanggung jawab boleh mengonfirmasi).
-- Butuh SQL 107, 138, dan 143. Aman dijalankan ulang.
-- =====================================================================

-- Bisnis yang memberi Aktivitas ini peran produksi, pemiliknya masih Plus, dan penanya anggota aktifnya.
create or replace function public.ws_production_kit(p_ws uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'shop_id', s.id,
    'shop_name', s.name,
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'unit', p.unit,
        'photo', coalesce(to_jsonb(p.photos) ->> 0, (select to_jsonb(x.photos) ->> 0 from public.shop_products x where x.id = p.parent_id)),
        'stock', p.stock, 'track', p.track_stock, 'min', p.min_stock, 'reorder', p.reorder_qty,
        'yield', coalesce(p.recipe -> 'yield', '1'::jsonb),
        'lines', coalesce((select jsonb_agg(jsonb_build_object('m', l -> 'm', 'name', l -> 'name', 'qty', l -> 'qty', 'unit', l -> 'unit'))
                           from jsonb_array_elements(coalesce(p.recipe -> 'lines', '[]'::jsonb)) l), '[]'::jsonb)
      ) order by p.sort, p.created_at)
      from public.shop_products p
      where p.shop_id = s.id and not p.has_variants and p.bundle = '[]'::jsonb
    ), '[]'::jsonb),
    'materials', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'unit', m.unit, 'stock', m.stock, 'track', m.track_stock, 'min', m.min_stock) order by m.name)
      from public.shop_materials m where m.shop_id = s.id
    ), '[]'::jsonb)
  ) order by s.name), '[]'::jsonb)
  from public.shops s
  where public.ws_is_member(p_ws)
    and public.shop_owner_active(s.owner_id)
    and exists (select 1 from public.shop_links l where l.shop_id = s.id and l.kind = 'activity' and l.ref_id = p_ws and l.role = 'produksi');
$$;
revoke execute on function public.ws_production_kit(uuid) from public, anon;
grant execute on function public.ws_production_kit(uuid) to authenticated;

create or replace function public.ws_production_start(p_ws uuid, p_product uuid, p_qty numeric, p_due date default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare prod public.shop_products; s public.shops; pr public.shop_productions; tid uuid; who text; wsn text;
begin
  if not coalesce(public.ws_is_member(p_ws), false) then raise exception 'Anda bukan anggota Aktivitas ini'; end if;
  if p_qty is null or p_qty <= 0 or p_qty > 9999999 then raise exception 'Isi jumlah yang akan dibuat'; end if;
  select * into prod from public.shop_products where id = p_product;
  select * into s from public.shops where id = prod.shop_id;
  if s.id is null or prod.has_variants or prod.bundle <> '[]'::jsonb or not public.shop_owner_active(s.owner_id)
     or not exists (select 1 from public.shop_links where shop_id = s.id and kind = 'activity' and ref_id = p_ws and role = 'produksi') then
    raise exception 'Produk ini tidak bisa diproduksi dari Aktivitas ini';
  end if;
  -- Kunci per produk supaya dua ketukan bersamaan tidak membuat dua produksi dari satu usulan.
  perform pg_advisory_xact_lock(hashtext(prod.id::text));
  if (select count(*) from public.shop_productions where shop_id = s.id and status in ('suggest', 'plan')) >= 60 then
    raise exception 'Terlalu banyak produksi yang belum selesai. Selesaikan dulu yang sedang dibuat.';
  end if;
  -- Ada usulan yang belum jadi tugas untuk produk ini → itu yang dikerjakan.
  select * into pr from public.shop_productions
    where product_id = prod.id and status = 'suggest' and task_id is null and (workspace_id is null or workspace_id = p_ws)
    order by created_at limit 1 for update;
  if pr.id is null then
    insert into public.shop_productions (shop_id, owner_id, product_id, product_name, unit, qty_plan, unit_cost, status, workspace_id, note)
    values (s.id, s.owner_id, prod.id, prod.name, prod.unit, p_qty, coalesce((prod.recipe ->> 'hpp')::numeric::bigint, prod.cost, 0), 'plan', p_ws, left(nullif(trim(p_note), ''), 400))
    returning * into pr;
  else
    update public.shop_productions set qty_plan = p_qty, note = coalesce(left(nullif(trim(p_note), ''), 400), note) where id = pr.id returning * into pr;
  end if;
  insert into public.ws_tasks (workspace_id, title, description, assignee_id, created_by, due_date)
  values (p_ws, left('Produksi: buat ' || pr.product_name || ' ' || public.biz_qty(p_qty) || ' ' || coalesce(pr.unit, 'pcs'), 160),
    left('Dimulai dari ruang produksi. Setelah selesai, buka tugas ini lalu isi "jumlah yang jadi" supaya stok bertambah otomatis.' || coalesce(E'\n' || pr.note, ''), 2000),
    auth.uid(), auth.uid(), p_due)
  returning id into tid;
  update public.shop_productions set task_id = tid, workspace_id = p_ws, status = 'plan' where id = pr.id;
  if s.owner_id <> auth.uid() then
    select coalesce(nullif(full_name, ''), 'Anggota tim') into who from public.profiles where id = auth.uid();
    select name into wsn from public.workspaces where id = p_ws;
    perform public.biz_alert(s.id, s.owner_id, 'Produksi dimulai: ' || left(pr.product_name, 60),
      left(coalesce(who, 'Anggota tim') || ' (' || coalesce(wsn, 'tim produksi') || ') membuat ' || public.biz_qty(p_qty) || ' ' || coalesce(pr.unit, 'pcs') || '.', 300), '/bisnis/produksi');
  end if;
  return tid;
end $$;
revoke execute on function public.ws_production_start(uuid, uuid, numeric, date, text) from public, anon;
grant execute on function public.ws_production_start(uuid, uuid, numeric, date, text) to authenticated;

notify pgrst, 'reload schema';
