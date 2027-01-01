-- =====================================================================
-- 185 · Pilihan Aktivitas untuk pesanan (Ridha, 1 Jan 2027)
--
--   * "Tambahkan ke Aktivitas" hanya menampilkan Aktivitas yang terhubung ke bisnis itu (Bisnisku > Terhubung).
--     Aktivitas lain milik pemilik tidak ikut muncul.
--   * Orangnya juga harus anggota aktif Aktivitas itu. Kasir yang hanya anggota satu Aktivitas hanya melihat yang satu itu.
--   * Aturan yang sama berlaku saat menyimpan, bukan hanya di daftar pilihan.
-- Butuh SQL 144 dan 159. Aman dijalankan ulang.
-- =====================================================================
do $$ begin
  if to_regprocedure('public.shop_order_task_edit(uuid, uuid, jsonb)') is null then raise exception 'Jalankan SQL 159_betulkan_pembeli dulu, baru SQL ini'; end if;
end $$;

-- Dipakai shop_order_task_options (daftar) dan shop_order_task_add (simpan) dari SQL 144.
-- Anggota biasa boleh, selama pemilik bisnis mengelola Aktivitas itu.
create or replace function public.shop_task_ws_ok(p_shop uuid, p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspaces w where w.id = p_ws and not coalesce(w.archived, false))
    and public.ws_owner_active(p_ws)
    and public.ws_is_member(p_ws)
    and exists (select 1 from public.shops s where s.id = p_shop
      and (s.workspace_id = p_ws or exists (select 1 from public.shop_links l where l.shop_id = s.id and l.kind = 'activity' and l.ref_id = p_ws))
      and (public.ws_is_manager(p_ws) or exists (
        select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = s.owner_id and m.status = 'active'
          and (m.role = 'owner' or (m.role = 'admin' and public.ws_admin_ok(p_ws, s.owner_id))))));
$$;
revoke execute on function public.shop_task_ws_ok(uuid, uuid) from public, anon, authenticated;

-- Sama dengan SQL 159. Bedanya: pengelola tetap bisa mengubah tugas lama yang Aktivitasnya sudah tidak terhubung.
create or replace function public.shop_order_task_edit(p_order uuid, p_task uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; t public.ws_tasks; v_title text := left(btrim(coalesce(p ->> 'title', '')), 160); v_items jsonb := case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end; v_sort int; v_n int := 0; line text; u uuid; v_ren boolean;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not public.shop_work_ok(o.shop_id, 'kasir') then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status = 'cancel' then raise exception 'Pesanan ini sudah dibatalkan'; end if;
  select k.* into t from public.ws_tasks k where k.id = p_task and exists (select 1 from public.shop_order_tasks x where x.task_id = k.id and x.order_id = o.id) for update;
  if t.id is null or not (coalesce(public.shop_task_ws_ok(o.shop_id, t.workspace_id), false) or coalesce(public.ws_is_manager(t.workspace_id), false)) then raise exception 'Tugas tidak ditemukan'; end if;
  if t.status <> 'open' or coalesce(t.archived, false) then raise exception 'Tugas ini sudah selesai, jadi tidak bisa diubah'; end if;
  if v_title = '' then raise exception 'Tulis judul tugasnya'; end if;
  if jsonb_array_length(v_items) > 200 then raise exception 'Terlalu banyak poin. Paling banyak 200.'; end if;
  v_ren := v_title is distinct from t.title;
  if v_ren then
    perform set_config('eclub.ws_bypass', '1', true);
    update public.ws_tasks set title = v_title where id = t.id;
    perform set_config('eclub.ws_bypass', '', true);
  end if;
  select coalesce(max(i.sort) + 1, 0) into v_sort from public.ws_task_items i where i.task_id = t.id;
  for line in select btrim(x) from jsonb_array_elements_text(v_items) x loop
    if coalesce(line, '') = '' then continue; end if;
    insert into public.ws_task_items (task_id, workspace_id, title, sort) values (t.id, t.workspace_id, left(line, 160), v_sort + v_n);
    v_n := v_n + 1;
  end loop;
  if v_n > 0 then update public.ws_templates set uses = uses + 1 where id::text = p ->> 'template' and kind = 'checklist' and (workspace_id = t.workspace_id or owner_id = auth.uid()); end if;
  if v_ren or v_n > 0 then
    for u in select distinct x from unnest(array_append(coalesce(t.helpers, '{}'), t.assignee_id)) x where x is not null and x is distinct from auth.uid() loop
      perform public.biz_alert(o.shop_id, u, case when v_n > 0 then 'Poin baru di tugas pesanan' else 'Judul tugas pesanan diubah' end, left(v_title, 300), '/tim/' || t.workspace_id || '/tugas/' || t.id);
    end loop;
  end if;
  return jsonb_build_object('ws', t.workspace_id, 'added', v_n);
end $$;
revoke execute on function public.shop_order_task_edit(uuid, uuid, jsonb) from public, anon;
grant execute on function public.shop_order_task_edit(uuid, uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
