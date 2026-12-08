-- 056: Kartu Member EClub + Etalase Bisnis.
--   1. Nomor member untuk SEMUA member: 2 digit tahun gabung + kode plat daerah + 6 digit urutan se-Indonesia
--      (contoh 26AB000001). Member lama diberi nomor sesuai urutan tanggal daftar.
--   2. Etalase Bisnis (khusus Plus & Pro AI): halaman toko sendiri (eclub.co.id/toko/nama), produk + foto,
--      diskon khusus member per tingkat (Gratis / Plus / Pro AI, boleh 0), pesan lewat WhatsApp.
--   3. Pesanan tercatat di Bisnis Saya: ubah status, ubah item, lalu "Selesai" masuk ke kantong keuangan.
--   4. Etalase hanya tampil untuk umum selama pemiliknya masih Plus/Pro AI.
-- Butuh SQL 004, 005, 012, 013, 022, 024. Aman dijalankan ulang.

-- =====================================================================
-- 1. Nomor member
-- =====================================================================
create sequence if not exists public.member_seq;
alter table public.profiles add column if not exists member_seq bigint;
alter table public.profiles add column if not exists member_year smallint;
alter table public.profiles add column if not exists member_plate text;
alter table public.profiles add column if not exists avatar_url text;
create unique index if not exists profiles_member_seq_key on public.profiles (member_seq);
-- Foto profil (tampil di kartu member & saat QR dipindai merchant).
grant update (avatar_url) on public.profiles to authenticated;

-- Member lama: urut sesuai tanggal daftar.
do $$ declare r record; begin
  for r in select id, created_at from public.profiles where member_seq is null order by created_at, id loop
    update public.profiles
      set member_seq = nextval('public.member_seq'),
          member_year = (extract(year from r.created_at at time zone 'Asia/Jakarta')::int % 100)
      where id = r.id;
  end loop;
end $$;

create or replace function public.profiles_set_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.member_seq is null then new.member_seq := nextval('public.member_seq'); end if;
  if new.member_year is null then new.member_year := extract(year from now() at time zone 'Asia/Jakarta')::int % 100; end if;
  return new;
end $$;
drop trigger if exists profiles_member_trg on public.profiles;
create trigger profiles_member_trg before insert on public.profiles
  for each row execute function public.profiles_set_member();

-- Kode plat diisi sekali (dari kota di profil). Setelah terisi tidak bisa diubah sendiri.
create or replace function public.member_set_plate(p_plate text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_plate !~ '^[A-Z]{1,2}$' then raise exception 'Kode plat tidak valid'; end if;
  update public.profiles set member_plate = p_plate where id = auth.uid() and member_plate is null;
end $$;
grant execute on function public.member_set_plate(text) to authenticated;

-- Tingkat member saat ini: free / plus / pro.
create or replace function public.member_tier(p_uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now()) and p.pro_until is not null and p.pro_until > now() then 'pro'
    when p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now()) then 'plus'
    else 'free' end
  from public.profiles p where p.id = p_uid;
$$;
revoke execute on function public.member_tier(uuid) from public, anon;
grant execute on function public.member_tier(uuid) to authenticated, service_role;

-- =====================================================================
-- 2. Etalase (toko) + produk
-- =====================================================================
-- Pemilik toko masih aktif (Plus/Pro AI, atau admin). Dipakai untuk menampilkan etalase ke umum.
create or replace function public.shop_owner_active(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = p_uid and ((plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'))
  );
$$;
grant execute on function public.shop_owner_active(uuid) to anon, authenticated;

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,29}$'),
  name text not null check (char_length(name) between 1 and 60),
  tagline text check (tagline is null or char_length(tagline) <= 120),
  about text check (about is null or char_length(about) <= 1500),
  category text not null default 'lainnya',
  logo_url text,
  cover_url text,
  whatsapp text,
  address text check (address is null or char_length(address) <= 300),
  maps_url text,
  province text,
  regency text,
  hours text check (hours is null or char_length(hours) <= 80),
  links jsonb not null default '{}'::jsonb,
  theme text not null default 'maroon',
  disc_free numeric(4, 1) not null default 0 check (disc_free between 0 and 90),
  disc_plus numeric(4, 1) not null default 0 check (disc_plus between 0 and 90),
  disc_pro numeric(4, 1) not null default 0 check (disc_pro between 0 and 90),
  pocket_id uuid references public.fin_pockets (id) on delete set null,
  dream_id uuid references public.dreams (id) on delete set null,
  workspace_id uuid references public.workspaces (id) on delete set null,
  published boolean not null default false,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shops_list_idx on public.shops (published, updated_at desc);
alter table public.shops enable row level security;

drop policy if exists shops_select on public.shops;
create policy shops_select on public.shops for select
  using (owner_id = auth.uid() or public.is_staff() or (published and public.shop_owner_active(owner_id)));
drop policy if exists shops_insert on public.shops;
create policy shops_insert on public.shops for insert
  with check (owner_id = auth.uid() and (public.has_plus() or public.is_staff()));
drop policy if exists shops_update on public.shops;
create policy shops_update on public.shops for update
  using (owner_id = auth.uid() or public.is_staff()) with check (owner_id = auth.uid() or public.is_staff());
drop policy if exists shops_delete on public.shops;
create policy shops_delete on public.shops for delete using (owner_id = auth.uid() or public.is_staff());

create table if not exists public.shop_products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (description is null or char_length(description) <= 2000),
  price bigint not null default 0 check (price >= 0 and price < 100000000000),
  compare_price bigint check (compare_price is null or compare_price >= 0),
  unit text check (unit is null or char_length(unit) <= 20),
  photos text[] not null default '{}',
  fin_product_id uuid references public.fin_products (id) on delete set null,
  available boolean not null default true,
  featured boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists shop_products_shop_idx on public.shop_products (shop_id, sort, created_at);
alter table public.shop_products enable row level security;

drop policy if exists shop_products_select on public.shop_products;
create policy shop_products_select on public.shop_products for select
  using (owner_id = auth.uid() or public.is_staff() or exists (
    select 1 from public.shops s where s.id = shop_id and s.published and public.shop_owner_active(s.owner_id)));
drop policy if exists shop_products_insert on public.shop_products;
create policy shop_products_insert on public.shop_products for insert
  with check (owner_id = auth.uid() and exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
drop policy if exists shop_products_update on public.shop_products;
create policy shop_products_update on public.shop_products for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
drop policy if exists shop_products_delete on public.shop_products;
create policy shop_products_delete on public.shop_products for delete using (owner_id = auth.uid() or public.is_staff());

-- =====================================================================
-- 3. Pesanan (dibuat lewat fungsi shop_place_order, harga dihitung di server)
-- =====================================================================
create table if not exists public.shop_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  buyer_id uuid references auth.users (id) on delete set null,
  buyer_name text not null check (char_length(buyer_name) between 1 and 80),
  buyer_wa text,
  buyer_address text check (buyer_address is null or char_length(buyer_address) <= 400),
  note text check (note is null or char_length(note) <= 400),
  items jsonb not null default '[]'::jsonb,
  subtotal bigint not null default 0,
  discount_pct numeric(4, 1) not null default 0,
  discount bigint not null default 0,
  total bigint not null default 0,
  buyer_tier text,
  buyer_member_no text,
  member_code text,
  code_member_id uuid references auth.users (id) on delete set null,
  status text not null default 'new' check (status in ('new', 'process', 'sent', 'done', 'cancel')),
  pocket_id uuid references public.fin_pockets (id) on delete set null,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_orders_owner_idx on public.shop_orders (owner_id, status, created_at desc);
create index if not exists shop_orders_shop_idx on public.shop_orders (shop_id, created_at desc);
create index if not exists shop_orders_code_idx on public.shop_orders (shop_id, code_member_id, created_at desc);
create index if not exists shop_orders_buyer_idx on public.shop_orders (buyer_id, created_at desc);
alter table public.shop_orders enable row level security;

drop policy if exists shop_orders_select on public.shop_orders;
create policy shop_orders_select on public.shop_orders for select
  using (owner_id = auth.uid() or buyer_id = auth.uid() or public.is_staff());
drop policy if exists shop_orders_update on public.shop_orders;
create policy shop_orders_update on public.shop_orders for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists shop_orders_delete on public.shop_orders;
create policy shop_orders_delete on public.shop_orders for delete using (owner_id = auth.uid());


-- Cari member dari kode diskon: username EClub atau nomor member (mis. 26AB000001).
create or replace function public.member_by_code(p_code text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare c text := lower(regexp_replace(coalesce(p_code, ''), '[\s@]', '', 'g')); v uuid; m text[];
begin
  if c = '' then return null; end if;
  m := regexp_match(upper(c), '^(\d{2})([A-Z]{1,2})(\d{6,})$');
  if m is not null then
    select id into v from public.profiles
      where member_seq = m[3]::bigint and lpad(coalesce(member_year, 0)::text, 2, '0') = m[1] and coalesce(member_plate, 'ID') = m[2];
    if v is not null then return v; end if;
  end if;
  select id into v from public.profiles where lower(username) = c;
  return v;
end $$;
revoke execute on function public.member_by_code(text) from public, anon, authenticated;

-- Cek kode diskon di sebuah etalase (dipakai tombol "Pakai" di halaman pesan). Nama disamarkan.
create or replace function public.shop_check_code(p_shop uuid, p_code text)
returns table (ok boolean, member_name text, tier text, pct numeric, message text)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shops; v uuid; t text; n text;
begin
  select * into s from public.shops where id = p_shop and published;
  if s.id is null then return query select false, null::text, null::text, 0::numeric, 'Etalase tidak ditemukan'; return; end if;
  v := public.member_by_code(p_code);
  if v is null then return query select false, null::text, null::text, 0::numeric, 'Kode tidak dikenal. Pakai username EClub atau nomor member.'; return; end if;
  if v = s.owner_id then return query select false, null::text, null::text, 0::numeric, 'Kode pemilik toko tidak bisa dipakai di tokonya sendiri.'; return; end if;
  t := public.member_tier(v);
  select split_part(coalesce(full_name, 'Member'), ' ', 1) || coalesce(' ' || left(nullif(split_part(full_name, ' ', 2), ''), 1) || '.', '') into n from public.profiles where id = v;
  return query select true, n, t, (case t when 'pro' then s.disc_pro when 'plus' then s.disc_plus else s.disc_free end)::numeric, null::text;
end $$;
grant execute on function public.shop_check_code(uuid, text) to anon, authenticated;

drop function if exists public.shop_place_order(uuid, jsonb, text, text, text, text);

-- Buat pesanan. p_items = [{"id": "<produk>", "qty": 2}, ...]. Bisa dipanggil tanpa login.
-- Pembeli yang login sebagai member otomatis mendapat diskon sesuai tingkatnya (bukan untuk tokonya sendiri).
-- p_code = kode diskon (username / nomor member) untuk pembeli yang tidak login. Maks 3x per kode per toko per hari.
create or replace function public.shop_place_order(p_shop uuid, p_items jsonb, p_name text, p_wa text, p_address text, p_note text, p_code text default null)
returns table (order_id uuid, order_code text, subtotal bigint, discount_pct numeric, discount bigint, total bigint, member_no text, tier text, code_name text)
language plpgsql security definer set search_path = '' as $$
declare
  s public.shops;
  it jsonb;
  pr public.shop_products;
  q int;
  lines jsonb := '[]'::jsonb;
  sub bigint := 0;
  pct numeric := 0;
  disc bigint := 0;
  v_tier text := null;
  v_no text := null;
  v_code text;
  v_id uuid;
  me uuid := auth.uid();
  v_member uuid := null;
  v_code_member uuid := null;
  v_code_name text := null;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null or not s.published or not public.shop_owner_active(s.owner_id) then raise exception 'Etalase tidak ditemukan atau sedang tutup'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Isi nama pemesan'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Pilih produk dulu'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Terlalu banyak jenis produk'; end if;
  if (select count(*) from public.shop_orders o where o.shop_id = p_shop and o.created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Terlalu banyak pesanan dalam waktu singkat. Coba lagi beberapa menit lagi.';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.shop_products where id = (it->>'id')::uuid and shop_id = p_shop and available;
    q := greatest(1, least(999, coalesce((it->>'qty')::int, 1)));
    if pr.id is not null then
      lines := lines || jsonb_build_object('id', pr.id, 'name', pr.name, 'price', pr.price, 'qty', q);
      sub := sub + pr.price * q;
    end if;
  end loop;
  if jsonb_array_length(lines) = 0 then raise exception 'Produk yang dipilih sudah tidak tersedia'; end if;
  -- Siapa member yang diskonnya dipakai: kode diskon (bila diisi), atau pembeli yang login.
  if coalesce(trim(p_code), '') <> '' then
    v_code_member := public.member_by_code(p_code);
    if v_code_member is null then raise exception 'Kode diskon tidak dikenal'; end if;
    if v_code_member = s.owner_id then raise exception 'Kode pemilik toko tidak bisa dipakai di tokonya sendiri'; end if;
    if (select count(*) from public.shop_orders o where o.shop_id = p_shop and o.code_member_id = v_code_member and o.created_at > now() - interval '1 day') >= 3 then
      raise exception 'Kode ini sudah dipakai 3 kali hari ini di toko ini';
    end if;
    v_member := v_code_member;
    select full_name into v_code_name from public.profiles where id = v_code_member;
  elsif me is not null and me <> s.owner_id then
    v_member := me;
  end if;
  if v_member is not null then
    select public.member_tier(v_member) into v_tier;
    select (lpad(coalesce(p.member_year, 0)::text, 2, '0') || coalesce(p.member_plate, 'ID') || lpad(p.member_seq::text, 6, '0'))
      into v_no from public.profiles p where p.id = v_member;
    pct := case v_tier when 'pro' then s.disc_pro when 'plus' then s.disc_plus else s.disc_free end;
    disc := floor(sub * pct / 100);
  end if;
  v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  insert into public.shop_orders (code, shop_id, owner_id, buyer_id, buyer_name, buyer_wa, buyer_address, note, items, subtotal, discount_pct, discount, total, buyer_tier, buyer_member_no, member_code, code_member_id)
  values (v_code, p_shop, s.owner_id, me, left(trim(p_name), 80), left(nullif(trim(p_wa), ''), 20), left(nullif(trim(p_address), ''), 400), left(nullif(trim(p_note), ''), 400),
          lines, sub, pct, disc, sub - disc, v_tier, v_no, left(nullif(trim(p_code), ''), 30), v_code_member)
  returning id into v_id;
  return query select v_id, v_code, sub, pct, disc, sub - disc, v_no, v_tier, v_code_name;
end $$;
grant execute on function public.shop_place_order(uuid, jsonb, text, text, text, text, text) to anon, authenticated;

-- Hitung kunjungan etalase.
create or replace function public.shop_view(p_shop uuid) returns void
language sql security definer set search_path = '' as $$
  update public.shops set views = views + 1 where id = p_shop and published;
$$;
grant execute on function public.shop_view(uuid) to anon, authenticated;

-- =====================================================================
-- 4. Foto produk & logo (bucket publik "shop", tiap member hanya ke foldernya sendiri)
-- =====================================================================
insert into storage.buckets (id, name, public) values ('shop', 'shop', true)
on conflict (id) do update set public = true;
drop policy if exists "shop dibaca publik" on storage.objects;
create policy "shop dibaca publik" on storage.objects for select using (bucket_id = 'shop');
drop policy if exists "shop unggah sendiri" on storage.objects;
create policy "shop unggah sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'shop' and (storage.foldername(name))[1] = auth.uid()::text
    and (public.has_plus() or public.is_staff() or storage.filename(name) like 'avatar-%'));
drop policy if exists "shop ubah sendiri" on storage.objects;
create policy "shop ubah sendiri" on storage.objects for update to authenticated
  using (bucket_id = 'shop' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "shop hapus sendiri" on storage.objects;
create policy "shop hapus sendiri" on storage.objects for delete to authenticated
  using (bucket_id = 'shop' and (storage.foldername(name))[1] = auth.uid()::text);

-- Pemilik usaha = sudah punya catatan pemasukan/pengeluaran di buku usaha miliknya sendiri
-- (bukan usaha yang hanya dikelola). Tanpa perlu pertanyaan tambahan.
create or replace function public.is_business_owner(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.fin_transactions t
    join public.fin_books b on b.id = t.book_id
    where b.owner_id = (case when public.is_staff() then coalesce(p_uid, auth.uid()) else auth.uid() end) and b.kind = 'business' and not coalesce(b.managed_only, false)
      and t.kind in ('in', 'out') and t.category <> 'saldo_awal'
  );
$$;
revoke execute on function public.is_business_owner(uuid) from public, anon;
grant execute on function public.is_business_owner(uuid) to authenticated, service_role;

-- =====================================================================
-- 5. Izin & paket
-- =====================================================================
grant select on public.shops, public.shop_products to anon;
grant select, insert, update, delete on public.shops, public.shop_products to authenticated;
grant select, update, delete on public.shop_orders to authenticated;
grant all on public.shops, public.shop_products, public.shop_orders to service_role;
grant usage on sequence public.member_seq to service_role;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('shop', 'Etalase Bisnis', 'Halaman toko online sendiri (link eclub.co.id/toko/nama): produk + foto, harga khusus member, pesan langsung ke WhatsApp, pesanan tercatat & masuk keuangan. Tampil di Etalase Bisnis Member EClub.', 0, null, null, null, true, 42)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
