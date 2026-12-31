-- 159: nomor / nama pelanggan yang salah dibetulkan sekali, ikut berubah di semua tempat (Ridha, 31 Des 2026).
--   1. Pelanggan diubah: pesanan, nota, dan piutangnya memakai nama dan nomor yang baru.
--   2. Pesanan yang sudah selesai juga bisa dibetulkan nama dan nomornya. Uang, stok, dan isi pesanan tidak berubah. Jejaknya disimpan.
--   3. Nomor yang ternyata sudah dipakai pelanggan lain: keduanya bisa digabung.
--   4. Judul tugas dari pesanan bisa diubah, dan poin template bisa ditambahkan, langsung dari halaman Pesanan.
-- Aman dijalankan ulang.

-- Jejak pembetulan: [{ at, by, name, wa }] = isi SEBELUM diubah.
alter table public.shop_orders add column if not exists buyer_log jsonb not null default '[]'::jsonb;

-- Nomor dalam bentuk 62xxxx. null = bukan nomor HP Indonesia yang lengkap (sama dengan normWa di aplikasi).
create or replace function public.shop_wa(p text) returns text
language sql immutable set search_path = '' as $$
  select case when x ~ '^62\d{8,13}$' then x end
  from (select regexp_replace(regexp_replace(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '^0', '62'), '^8', '628') as x) q;
$$;

-- 1a. Pesanan: catat isi lama, lalu samakan piutangnya.
create or replace function public.shop_order_buyer_log() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_by text;
begin
  new.buyer_log := old.buyer_log;
  if auth.uid() is null or (new.buyer_name is not distinct from old.buyer_name and new.buyer_wa is not distinct from old.buyer_wa) then return new; end if;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Tim'), 60) into v_by from public.profiles where id = auth.uid();
  new.buyer_log := (case when jsonb_array_length(old.buyer_log) >= 20 then old.buyer_log - 0 else old.buyer_log end)
    || jsonb_build_array(jsonb_build_object('at', now(), 'by', v_by, 'name', old.buyer_name, 'wa', old.buyer_wa));
  return new;
end $$;
revoke execute on function public.shop_order_buyer_log() from public, anon, authenticated;
drop trigger if exists shop_order_buyer_log on public.shop_orders;
create trigger shop_order_buyer_log before update of buyer_name, buyer_wa, buyer_log on public.shop_orders for each row execute function public.shop_order_buyer_log();

create or replace function public.shop_order_buyer_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Nama atau nomor piutang yang pernah diubah sendiri oleh pemilik tidak ditimpa.
  update public.fin_book_debts d set
    party_name = case when d.party_name is not distinct from left(old.buyer_name, 60) then left(new.buyer_name, 60) else d.party_name end,
    name = case when d.name = left('Pesanan #' || old.code || ' · ' || old.buyer_name, 80) then left('Pesanan #' || new.code || ' · ' || new.buyer_name, 80) else d.name end,
    party_wa = case when d.party_wa is null or coalesce(public.shop_wa(d.party_wa), d.party_wa) = coalesce(public.shop_wa(old.buyer_wa), old.buyer_wa) then coalesce(public.shop_wa(new.buyer_wa), d.party_wa) else d.party_wa end
  where d.order_id = new.id;
  return null;
end $$;
revoke execute on function public.shop_order_buyer_sync() from public, anon, authenticated;
drop trigger if exists shop_order_buyer_sync on public.shop_orders;
create trigger shop_order_buyer_sync after update of buyer_name, buyer_wa on public.shop_orders for each row
  when (old.buyer_name is distinct from new.buyer_name or old.buyer_wa is distinct from new.buyer_wa) execute function public.shop_order_buyer_sync();

-- 1b. Pelanggan: semua pesanan yang masih memakai nama / nomor lamanya ikut berubah.
create or replace function public.shop_customer_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.shop_orders o set
    buyer_name = case when lower(btrim(o.buyer_name)) = lower(btrim(old.name)) then new.name else o.buyer_name end,
    buyer_wa = case when new.wa is not null and (o.buyer_wa is null or coalesce(public.shop_wa(o.buyer_wa), o.buyer_wa) = coalesce(public.shop_wa(old.wa), old.wa)) then new.wa else o.buyer_wa end
  where o.customer_id = new.id and o.shop_id = new.shop_id;
  return null;
end $$;
revoke execute on function public.shop_customer_sync() from public, anon, authenticated;
drop trigger if exists shop_customer_sync on public.shop_customers;
create trigger shop_customer_sync after update of name, wa on public.shop_customers for each row
  when (old.name is distinct from new.name or old.wa is distinct from new.wa) execute function public.shop_customer_sync();

-- 2. Betulkan pelanggan. Nomornya milik pelanggan lain: { dup: { name, visits } } dulu, lalu digabung bila p_merge.
create or replace function public.shop_customer_fix(p_customer uuid, p_name text, p_wa text, p_note text, p_merge boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.shop_customers; y public.shop_customers; w text := public.shop_wa(p_wa); n text := left(btrim(coalesce(p_name, '')), 80); v_note text := left(nullif(btrim(coalesce(p_note, '')), ''), 400);
begin
  select * into c from public.shop_customers where id = p_customer for update;
  if c.id is null or not (public.shop_can(c.shop_id, 'kasir') or public.shop_can(c.shop_id, 'acc')) then raise exception 'Pelanggan tidak ditemukan'; end if;
  if n = '' then raise exception 'Isi nama pelanggan'; end if;
  if w is null and nullif(btrim(coalesce(p_wa, '')), '') is not null then raise exception 'Nomor HP belum benar. Contoh: 081234567890'; end if;
  if w is not null then select * into y from public.shop_customers where shop_id = c.shop_id and wa = w and id <> c.id for update; end if;
  if y.id is null then
    update public.shop_customers set name = n, wa = w, note = v_note where id = c.id;
    return jsonb_build_object('id', c.id);
  end if;
  if not coalesce(p_merge, false) then return jsonb_build_object('dup', jsonb_build_object('name', y.name, 'visits', y.visits)); end if;
  if c.member_id is not null and y.member_id is not null then raise exception 'Nomor ini milik member lain (%), jadi tidak bisa digabung', y.name; end if;
  -- Pesanan pelanggan lama pindah ke pemilik nomor yang benar.
  update public.shop_orders o set customer_id = y.id,
    buyer_name = case when lower(btrim(o.buyer_name)) = lower(btrim(c.name)) then n else o.buyer_name end,
    buyer_wa = case when o.buyer_wa is null or coalesce(public.shop_wa(o.buyer_wa), o.buyer_wa) = coalesce(public.shop_wa(c.wa), c.wa) then w else o.buyer_wa end
  where o.customer_id = c.id;
  delete from public.shop_customers where id = c.id;
  update public.shop_customers set name = n, visits = y.visits + c.visits, total_spent = y.total_spent + c.total_spent, last_at = greatest(y.last_at, c.last_at),
    note = left(nullif(concat_ws(' · ', y.note, case when v_note is distinct from y.note then v_note end), ''), 400),
    member_id = coalesce(y.member_id, c.member_id), member_no = coalesce(y.member_no, c.member_no), member_tier = coalesce(y.member_tier, c.member_tier)
  where id = y.id;
  return jsonb_build_object('id', y.id, 'merged', true);
end $$;
revoke execute on function public.shop_customer_fix(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.shop_customer_fix(uuid, text, text, text, boolean) to authenticated;

-- Pesanan lain milik pelanggan yang sama, supaya layar bisa menanyakan "ubah semuanya?".
create or replace function public.shop_order_same_buyer(p_order uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.shop_orders o join public.shop_orders x on x.customer_id = o.customer_id and x.id <> o.id
  where o.id = p_order and (public.shop_can(o.shop_id, 'kasir') or public.shop_can(o.shop_id, 'acc'));
$$;
revoke execute on function public.shop_order_same_buyer(uuid) from public, anon;
grant execute on function public.shop_order_same_buyer(uuid) to authenticated;

-- 3. Betulkan nama / nomor dari satu pesanan, juga yang sudah selesai.
--    p_all: nomor pelanggannya memang salah, betulkan di semua transaksinya. Bukan p_all: hanya pesanan ini yang salah orang.
create or replace function public.shop_order_buyer_fix(p_order uuid, p_name text, p_wa text, p_all boolean default true, p_merge boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; c public.shop_customers; w text := public.shop_wa(p_wa); n text := left(btrim(coalesce(p_name, '')), 80); v_other int := 0; r jsonb; v_new uuid;
begin
  select * into o from public.shop_orders where id = p_order for update;
  if o.id is null or not (public.shop_can(o.shop_id, 'kasir') or public.shop_can(o.shop_id, 'acc')) then raise exception 'Pesanan tidak ditemukan'; end if;
  if n = '' then raise exception 'Isi nama pelanggannya dulu'; end if;
  if w is null then raise exception 'Nomor HP belum benar. Contoh: 081234567890'; end if;
  if o.customer_id is not null then
    select * into c from public.shop_customers where id = o.customer_id for update;
    select count(*) into v_other from public.shop_orders x where x.customer_id = o.customer_id and x.id <> o.id;
  end if;
  if c.id is not null and (coalesce(p_all, true) or v_other = 0) then
    -- Hanya bagian yang benar-benar diubah yang dibawa ke data pelanggan.
    r := public.shop_customer_fix(c.id, case when n = o.buyer_name then c.name else n end, case when w = public.shop_wa(o.buyer_wa) then coalesce(c.wa, w) else w end, c.note, p_merge);
    if r ? 'dup' then return r; end if;
  elsif c.id is not null and w is distinct from c.wa then
    -- Pesanan ini milik orang lain: pindahkan kunjungan dan belanjanya.
    if o.status = 'done' then
      update public.shop_customers set visits = greatest(0, visits - 1), total_spent = greatest(0, total_spent - o.total) where id = c.id;
      v_new := public.shop_touch_customer(o.shop_id, o.owner_id, null, n, w, null, o.total);
    end if;
    update public.shop_orders set customer_id = v_new where id = o.id;
  end if;
  update public.shop_orders set buyer_name = n, buyer_wa = w where id = o.id and (buyer_name is distinct from n or buyer_wa is distinct from w);
  return jsonb_build_object('ok', true, 'name', n, 'wa', w);
end $$;
revoke execute on function public.shop_order_buyer_fix(uuid, text, text, boolean, boolean) from public, anon;
grant execute on function public.shop_order_buyer_fix(uuid, text, text, boolean, boolean) to authenticated;

-- 4. Yang sudah terlanjur: nomor pelanggan sudah dibetulkan, pesanannya belum ikut.
--    Member dilewati, karena member boleh memakai nomor lain saat memesan.
update public.shop_orders o set buyer_wa = c.wa
from public.shop_customers c
where c.id = o.customer_id and c.shop_id = o.shop_id and c.member_id is null and c.wa is not null
  and public.shop_wa(c.wa) is not null and public.shop_wa(o.buyer_wa) is distinct from public.shop_wa(c.wa);

-- 5. Tugas dari pesanan: ubah judul dan / atau tambah poin (mis. dari template). p = { title, items: [teks], template }.
create or replace function public.shop_order_task_edit(p_order uuid, p_task uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; t public.ws_tasks; v_title text := left(btrim(coalesce(p ->> 'title', '')), 160); v_items jsonb := case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end; v_sort int; v_n int := 0; line text; u uuid; v_ren boolean;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not public.shop_work_ok(o.shop_id, 'kasir') then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status = 'cancel' then raise exception 'Pesanan ini sudah dibatalkan'; end if;
  select k.* into t from public.ws_tasks k where k.id = p_task and exists (select 1 from public.shop_order_tasks x where x.task_id = k.id and x.order_id = o.id) for update;
  if t.id is null or not coalesce(public.shop_task_ws_ok(o.shop_id, t.workspace_id), false) then raise exception 'Tugas tidak ditemukan'; end if;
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

-- 6. Jumlah tugas per pesanan untuk daftar Pesanan.
create or replace function public.shop_order_task_counts(p_shop uuid) returns table (order_id uuid, n int, done int)
language sql stable security definer set search_path = '' as $$
  select x.order_id, count(distinct x.task_id)::int, count(distinct x.task_id) filter (where t.status = 'done')::int
  from public.shop_order_tasks x join public.ws_tasks t on t.id = x.task_id
  where x.shop_id = p_shop and (public.shop_can(p_shop, 'kasir') or public.shop_can(p_shop, 'acc')) group by 1;
$$;
revoke execute on function public.shop_order_task_counts(uuid) from public, anon;
grant execute on function public.shop_order_task_counts(uuid) to authenticated;

notify pgrst, 'reload schema';
