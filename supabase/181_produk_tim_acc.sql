-- 181: Tim bisnis boleh MENGAJUKAN tambah / hapus produk, pemilik yang ACC (Ridha, 1 Jan 2027).
--   - Peran operator baru "produk". Pemilik menyalakannya per orang di Bisnisku > Tim.
--   - Anggota tim tidak pernah menulis ke shop_products. Yang dibuat hanya ajuan; produk baru ada / hilang setelah pemilik ACC.
--   - Pemilik mendapat pemberitahuan, yang padam sendiri begitu semua ajuan sudah diputuskan.
-- Butuh SQL 098, 107, 133, 136, 138, 167. Aman dijalankan ulang.

-- 1. Peran baru
alter table public.shop_operators drop constraint if exists shop_operators_roles_chk;
alter table public.shop_operators add constraint shop_operators_roles_chk
  check (roles <@ array['kasir', 'stok', 'laporan', 'gaji', 'acc', 'produk']::text[] and cardinality(roles) between 1 and 6);

create or replace function public.shop_operator_set(p_shop uuid, p_username text, p_roles text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare s public.shops; v uuid; v_name text; r text[];
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid();
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Operator bisnis khusus pemilik Plus'; end if;
  select array_agg(distinct x) into r from unnest(coalesce(p_roles, '{}')) x where x in ('kasir', 'stok', 'laporan', 'gaji', 'acc', 'produk');
  if r is null then raise exception 'Pilih minimal satu peran'; end if;
  select id, full_name into v, v_name from public.profiles where lower(username) = lower(ltrim(btrim(coalesce(p_username, '')), '@'));
  if v is null then raise exception 'Username tidak ditemukan'; end if;
  if v = s.owner_id then raise exception 'Itu akun Anda sendiri'; end if;
  insert into public.shop_operators (shop_id, user_id, owner_id, roles) values (s.id, v, s.owner_id, r)
  on conflict (shop_id, user_id) do update set roles = excluded.roles;
  insert into public.notifications (user_id, title, body, url)
  values (v, 'Anda jadi operator ' || s.name, 'Peran: ' || replace(array_to_string(r, ', '), 'acc', 'atasan') || '. Buka Bisnisku untuk mulai.', '/api/bisnis/pilih?id=' || s.id);
  return coalesce(v_name, 'Operator');
end $$;
revoke execute on function public.shop_operator_set(uuid, text, text[]) from public, anon;
grant execute on function public.shop_operator_set(uuid, text, text[]) to authenticated;

-- 2. Ajuan
create table if not exists public.shop_product_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('add', 'delete')),
  product_id uuid references public.shop_products (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  price bigint not null default 0 check (price >= 0 and price < 100000000000),
  -- add: isi produk yang diajukan. delete: {"reason": "..."}.
  data jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  by_user uuid references auth.users (id) on delete set null,
  by_name text,
  reply text check (reply is null or char_length(reply) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists shop_product_requests_shop_idx on public.shop_product_requests (shop_id, created_at desc);
create unique index if not exists shop_product_requests_del_one on public.shop_product_requests (product_id) where status = 'pending' and kind = 'delete';
alter table public.shop_product_requests enable row level security;
drop policy if exists shop_product_requests_select on public.shop_product_requests;
create policy shop_product_requests_select on public.shop_product_requests for select using (owner_id = auth.uid() or by_user = auth.uid());
revoke all on public.shop_product_requests from anon, authenticated;
grant select on public.shop_product_requests to authenticated;
grant all on public.shop_product_requests to service_role;

-- 3. Mengajukan. Penulisan hanya lewat fungsi di bawah.
create or replace function public.shop_product_ask(p_shop uuid, p_kind text, p_product uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.shops; pr public.shop_products; v_uid uuid := auth.uid(); v_by text; v_name text; v_price bigint := 0; v_data jsonb; v_photos jsonb; v_stock numeric; v_id uuid;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null or v_uid is null or s.owner_id = v_uid or not public.shop_can(p_shop, 'produk') then raise exception 'Anda belum diberi izin mengubah produk bisnis ini'; end if;
  if (select count(*) from public.shop_product_requests where shop_id = s.id and by_user = v_uid and status = 'pending') >= 30 then
    raise exception 'Masih ada 30 ajuan yang menunggu. Tunggu pemilik memeriksanya dulu.';
  end if;
  if p_kind = 'add' then
    v_name := left(btrim(coalesce(p ->> 'name', '')), 80);
    if v_name = '' then raise exception 'Isi nama produk'; end if;
    if exists (select 1 from public.shop_product_requests where shop_id = s.id and status = 'pending' and kind = 'add' and lower(name) = lower(v_name)) then
      raise exception 'Produk dengan nama ini sudah diajukan dan menunggu ACC';
    end if;
    v_price := greatest(0, least(99999999999, coalesce((p ->> 'price')::bigint, 0)));
    -- Foto hanya dari folder unggahan pengaju sendiri.
    select coalesce(jsonb_agg(u), '[]'::jsonb) into v_photos from (
      select u from jsonb_array_elements_text(case when jsonb_typeof(p -> 'photos') = 'array' then p -> 'photos' else '[]'::jsonb end) u
      where u like 'https://%/storage/v1/object/public/shop/' || v_uid || '/%' limit 5) x;
    if coalesce(p ->> 'stock', '') <> '' then v_stock := greatest(0, least(999999, round((p ->> 'stock')::numeric, 2))); end if;
    v_data := jsonb_build_object('description', left(nullif(btrim(p ->> 'description'), ''), 2000), 'unit', left(nullif(btrim(p ->> 'unit'), ''), 20),
      'section', left(nullif(btrim(p ->> 'section'), ''), 40), 'photos', v_photos, 'stock', v_stock);
    p_product := null;
  elsif p_kind = 'delete' then
    select * into pr from public.shop_products where id = p_product and shop_id = s.id and parent_id is null;
    if pr.id is null then raise exception 'Produk ini sudah tidak ada'; end if;
    if exists (select 1 from public.shop_product_requests where product_id = pr.id and status = 'pending' and kind = 'delete') then raise exception 'Hapus produk ini sudah diajukan'; end if;
    v_name := pr.name; v_price := pr.price;
    v_data := jsonb_build_object('reason', left(nullif(btrim(p ->> 'reason'), ''), 300));
    if v_data ->> 'reason' is null then raise exception 'Tulis alasannya dulu'; end if;
  else
    raise exception 'Jenis ajuan tidak dikenal';
  end if;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Tim'), 60) into v_by from public.profiles where id = v_uid;
  insert into public.shop_product_requests (shop_id, owner_id, kind, product_id, name, price, data, by_user, by_name)
  values (s.id, s.owner_id, p_kind, p_product, v_name, v_price, v_data, v_uid, v_by) returning id into v_id;
  perform public.biz_alert(s.id, s.owner_id, '🟡 Perlu ACC: produk ' || s.name,
    coalesce(v_by, 'Tim') || case p_kind when 'add' then ' mengajukan produk baru: ' else ' minta menghapus produk: ' end || v_name, '/api/bisnis/pilih?id=' || s.id || '&ke=produk');
  return v_id;
end $$;
revoke execute on function public.shop_product_ask(uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.shop_product_ask(uuid, text, uuid, jsonb) to authenticated;

-- 4. Keputusan pemilik
create or replace function public.shop_product_decide(p_req uuid, p_ok boolean, p_reply text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.shop_product_requests; v_reply text := left(nullif(btrim(coalesce(p_reply, '')), ''), 300); v_id uuid; v_track boolean;
begin
  select * into r from public.shop_product_requests where id = p_req for update;
  if r.id is null or r.owner_id is distinct from auth.uid() then raise exception 'Hanya pemilik yang bisa memutuskan ajuan ini'; end if;
  if r.status <> 'pending' then raise exception 'Ajuan ini sudah diputuskan'; end if;
  update public.shop_product_requests set status = case when p_ok then 'approved' else 'rejected' end, reply = v_reply, decided_at = now() where id = r.id;
  if p_ok and r.kind = 'add' then
    v_track := coalesce(r.data ->> 'stock', '') <> '';
    insert into public.shop_products (shop_id, owner_id, name, description, price, unit, section, photos, track_stock, stock)
    values (r.shop_id, r.owner_id, r.name, r.data ->> 'description', r.price, r.data ->> 'unit', r.data ->> 'section',
      coalesce((select array_agg(x) from jsonb_array_elements_text(r.data -> 'photos') x), '{}'), v_track, case when v_track then (r.data ->> 'stock')::numeric else 0 end)
    returning id into v_id;
    update public.shop_product_requests set product_id = v_id where id = r.id;
    update public.shops set updated_at = now() where id = r.shop_id;
  elsif p_ok and r.product_id is not null then
    delete from public.shop_products where id = r.product_id and shop_id = r.shop_id;
    update public.shops set updated_at = now() where id = r.shop_id;
  end if;
  if r.by_user is not null then
    perform public.biz_alert(r.shop_id, r.by_user,
      case when p_ok then '✅ Disetujui: ' else '❌ Ditolak: ' end || case r.kind when 'add' then 'produk baru ' else 'hapus produk ' end || r.name,
      case when p_ok then 'Pemilik sudah menyetujui ajuan Anda.' else 'Pemilik belum menyetujui ajuan Anda.' end || coalesce(' ' || v_reply, ''),
      '/api/bisnis/pilih?id=' || r.shop_id || '&ke=produk');
  end if;
end $$;
revoke execute on function public.shop_product_decide(uuid, boolean, text) from public, anon;
grant execute on function public.shop_product_decide(uuid, boolean, text) to authenticated;

create or replace function public.shop_product_request_cancel(p_req uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.shop_product_requests set status = 'cancelled', decided_at = now() where id = p_req and by_user = auth.uid() and status = 'pending';
  if not found then raise exception 'Ajuan ini sudah diputuskan'; end if;
end $$;
revoke execute on function public.shop_product_request_cancel(uuid) from public, anon;
grant execute on function public.shop_product_request_cancel(uuid) to authenticated;

-- 5. Kabar pemilik padam sendiri bila tidak ada lagi ajuan yang menunggu.
create or replace function public.shop_product_request_done() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.shop_product_requests where shop_id = new.shop_id and status = 'pending') then
    update public.notifications set resolved_at = now(), read_at = coalesce(read_at, now())
      where user_id = new.owner_id and resolved_at is null and title like '🟡 Perlu ACC: produk %'
        and split_part(url, '#', 1) = '/api/bisnis/pilih?id=' || new.shop_id || '&ke=produk';
  end if;
  return null;
end $$;
drop trigger if exists zz_notif_product_request on public.shop_product_requests;
create trigger zz_notif_product_request after update of status on public.shop_product_requests
  for each row when (old.status = 'pending' and new.status <> 'pending') execute function public.shop_product_request_done();

-- Produk dihapus langsung oleh pemilik: ajuan hapusnya dianggap selesai.
create or replace function public.shop_product_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.shop_product_requests set status = 'approved', decided_at = now() where product_id = old.id and status = 'pending' and kind = 'delete';
  return old;
end $$;
drop trigger if exists shop_product_gone on public.shop_products;
create trigger shop_product_gone before delete on public.shop_products for each row execute function public.shop_product_gone();

revoke execute on function public.shop_product_request_done(), public.shop_product_gone() from public, anon, authenticated;

notify pgrst, 'reload schema';

select 'SQL 181 selesai: tim bisnis bisa mengajukan tambah / hapus produk, pemilik yang ACC.' as hasil;
