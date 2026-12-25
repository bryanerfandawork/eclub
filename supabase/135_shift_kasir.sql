-- 135: Shift tim + Kasir lengkap (Ridha, 25 Des 2026).
--   A. Shift untuk SEMUA peran di tim bisnis (kasir, stok, produksi, siapa pun yang ikut bekerja):
--      jadwal per shift, orangnya, libur/tukar per tanggal, mulai & selesai, terlambat, dan rincian tiap shift.
--   B. Kasir: cara bayar buatan sendiri (Tunai, QRIS, Transfer, apa pun) yang masing-masing menuju kantong Keuangan,
--      bisa dibagi beberapa cara bayar, uang laci dihitung saat tutup shift, nama kasir & jam tercatat di setiap penjualan.
--   C. Satu kali simpan = penjualan, stok, pelanggan, uang, piutang, dan shift tercatat bersama (atau batal semua).
--   Jam shift ikut saran gaji (Bisnisku > Gaji) dan ringkasannya dikirim ke pemilik.
-- Butuh SQL 098, 099, 107, 132, 134. Tidak mengubah penjualan atau saldo yang sudah ada. Aman dijalankan ulang.

do $$ begin
  if to_regclass('public.shop_crew') is null then raise exception 'Jalankan SQL 134 dulu, lalu jalankan file ini lagi.'; end if;
  if to_regclass('public.fin_book_debts') is null then raise exception 'Jalankan SQL 132 dulu, lalu jalankan file ini lagi.'; end if;
end $$;

-- =====================================================================
-- 1. Paket + pengaturan kasir per bisnis
-- =====================================================================
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('shop_shift', 'Shift tim & kasir',
  'Jadwal shift untuk semua anggota tim bisnis, mulai/selesai shift, hitung uang laci, dan rincian tiap shift. Dihitung dari paket pemilik bisnis; anggota tim boleh akun gratis.',
  0, null, null, null, true, 44)
on conflict (key) do nothing;

-- pos = { require_shift, paper: 58|80, footer }
alter table public.shops add column if not exists pos jsonb not null default '{}'::jsonb;

-- Zona waktu toko dari provinsinya (sama dengan shopZone di aplikasi).
create or replace function public.shop_tz(p_shop uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when coalesce(s.province, '') ~ '^(81|82|9[0-9])$' then 'Asia/Jayapura'
              when coalesce(s.province, '') ~ '^(5[1-3]|6[345]|7[0-9])$' then 'Asia/Makassar' else 'Asia/Jakarta' end
  from public.shops s where s.id = p_shop;
$$;
revoke execute on function public.shop_tz(uuid) from public, anon;
grant execute on function public.shop_tz(uuid) to authenticated, service_role;

-- Aktivitas yang terhubung ke bisnis.
create or replace function public.shop_ws_ids(p_shop uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.workspace_id from public.shops s where s.id = p_shop and s.workspace_id is not null
  union
  select l.ref_id from public.shop_links l where l.shop_id = p_shop and l.kind = 'activity';
$$;
revoke execute on function public.shop_ws_ids(uuid) from public, anon, authenticated;

-- Boleh ikut shift di bisnis ini? Pemilik, operator (semua peran), dan anggota tim yang ditunjuk (SQL 134).
create or replace function public.shop_shift_ok(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.shops s where s.id = p_shop and (
      (s.owner_id = auth.uid() and (public.has_plus() or public.is_staff()))
      or (public.shop_owner_active(s.owner_id) and (
        exists (select 1 from public.shop_operators o where o.shop_id = s.id and o.user_id = auth.uid())
        or exists (select 1 from public.shop_crew c where c.shop_id = s.id and c.user_id = auth.uid())))));
$$;
-- Pemilik atau peran Laporan: boleh melihat hasil shift semua orang.
create or replace function public.shop_shift_boss(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.shop_can(p_shop, 'laporan');
$$;
revoke execute on function public.shop_shift_ok(uuid), public.shop_shift_boss(uuid) from public, anon;
grant execute on function public.shop_shift_ok(uuid), public.shop_shift_boss(uuid) to authenticated, service_role;

-- =====================================================================
-- 2. Tabel shift
-- =====================================================================
create table if not exists public.shop_shift_plans (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  start_time time not null,
  -- end_time <= start_time = selesai keesokan harinya
  end_time time not null,
  -- 1 = Senin … 7 = Minggu
  days int[] not null default '{1,2,3,4,5,6,7}' check (cardinality(days) between 1 and 7 and days <@ array[1,2,3,4,5,6,7]),
  note text check (note is null or char_length(note) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists shop_shift_plans_shop_idx on public.shop_shift_plans (shop_id) where active;

create table if not exists public.shop_shift_people (
  plan_id uuid not null references public.shop_shift_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Tugasnya di shift itu, bebas: Kasir, Stok, Produksi, Kurir, …
  duty text check (duty is null or char_length(duty) <= 40),
  primary key (plan_id, user_id)
);
create index if not exists shop_shift_people_user_idx on public.shop_shift_people (user_id);

-- Perubahan untuk satu tanggal: libur (works = false) atau masuk menggantikan (works = true).
create table if not exists public.shop_shift_days (
  plan_id uuid not null references public.shop_shift_plans (id) on delete cascade,
  day date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  works boolean not null,
  primary key (plan_id, day, user_id)
);

create table if not exists public.shop_shifts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  user_name text not null,
  plan_id uuid references public.shop_shift_plans (id) on delete set null,
  plan_name text not null default 'Shift',
  duty text,
  work_date date not null,
  plan_start timestamptz,
  plan_end timestamptz,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text check (end_reason is null or end_reason in ('self', 'owner', 'auto')),
  late_min int not null default 0,
  -- Uang laci. null = shift tanpa laci.
  opening_cash bigint check (opening_cash is null or opening_cash >= 0),
  expected_cash bigint,
  counted_cash bigint check (counted_cash is null or counted_cash >= 0),
  settled_tx uuid references public.fin_transactions (id) on delete set null,
  settled_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  summary jsonb,
  created_at timestamptz not null default now()
);
create unique index if not exists shop_shifts_running_uq on public.shop_shifts (user_id) where ended_at is null;
create index if not exists shop_shifts_shop_idx on public.shop_shifts (shop_id, started_at desc);
create index if not exists shop_shifts_user_idx on public.shop_shifts (user_id, started_at desc);

-- Uang laci selain penjualan: masuk (tambah kembalian), keluar (beli es batu), setor (diserahkan ke pemilik / bank).
create table if not exists public.shop_shift_cash (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shop_shifts (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  kind text not null check (kind in ('in', 'out', 'drop')),
  amount bigint not null check (amount > 0 and amount < 100000000000),
  note text not null check (char_length(note) between 1 and 120),
  tx_id uuid references public.fin_transactions (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists shop_shift_cash_idx on public.shop_shift_cash (shift_id);

-- Supaya pengingat jadwal hanya terkirim sekali.
create table if not exists public.shop_shift_alerts (
  plan_id uuid not null references public.shop_shift_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null,
  created_at timestamptz not null default now(),
  primary key (plan_id, user_id, day, kind)
);

-- =====================================================================
-- 3. Cara bayar + pembayaran
-- =====================================================================
create table if not exists public.shop_pay_methods (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'other' check (kind in ('cash', 'qris', 'transfer', 'ewallet', 'card', 'other')),
  -- null = ikut kantong utama toko (shops.pocket_id)
  pocket_id uuid references public.fin_pockets (id) on delete set null,
  -- Keterangan untuk pembeli, mis. "BCA 123456 a.n. Budi". Ikut di tagihan WhatsApp.
  info text check (info is null or char_length(info) <= 160),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists shop_pay_methods_shop_idx on public.shop_pay_methods (shop_id, sort);

create table if not exists public.shop_payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null references public.shop_orders (id) on delete cascade,
  shift_id uuid references public.shop_shifts (id) on delete set null,
  method_id uuid references public.shop_pay_methods (id) on delete set null,
  method_name text not null,
  method_kind text not null default 'other',
  amount bigint not null check (amount > 0),
  -- sale = lunas saat jualan · down = uang muka · settle = pelunasan piutang
  stage text not null default 'sale' check (stage in ('sale', 'down', 'settle')),
  tx_id uuid references public.fin_transactions (id) on delete set null,
  by_user uuid references auth.users (id) on delete set null,
  by_name text,
  created_at timestamptz not null default now()
);
create index if not exists shop_payments_order_idx on public.shop_payments (order_id);
create index if not exists shop_payments_shift_idx on public.shop_payments (shift_id) where shift_id is not null;
create index if not exists shop_payments_shop_idx on public.shop_payments (shop_id, created_at desc);

alter table public.shop_orders add column if not exists cashier_id uuid references auth.users (id) on delete set null;
alter table public.shop_orders add column if not exists cashier_name text;
-- Tanpa foreign key: relasi kedua ke tabel shift tidak diperlukan dan backup lama tetap bisa dipulihkan.
alter table public.shop_orders add column if not exists shift_id uuid;
alter table public.shop_orders add column if not exists shift_name text;
alter table public.shop_orders add column if not exists client_ref text check (client_ref is null or char_length(client_ref) <= 60);
create unique index if not exists shop_orders_ref_uq on public.shop_orders (shop_id, client_ref) where client_ref is not null;
create index if not exists shop_orders_shift_idx on public.shop_orders (shift_id) where shift_id is not null;

alter table public.shop_stock_moves add column if not exists by_user uuid references auth.users (id) on delete set null;
alter table public.shop_stock_moves add column if not exists by_name text;
alter table public.shop_stock_moves add column if not exists shift_id uuid;
create index if not exists shop_stock_moves_shift_idx on public.shop_stock_moves (shift_id) where shift_id is not null;

-- Keamanan
alter table public.shop_shift_plans enable row level security;
alter table public.shop_shift_people enable row level security;
alter table public.shop_shift_days enable row level security;
alter table public.shop_shifts enable row level security;
alter table public.shop_shift_cash enable row level security;
alter table public.shop_shift_alerts enable row level security;
alter table public.shop_pay_methods enable row level security;
alter table public.shop_payments enable row level security;

drop policy if exists shop_shift_plans_select on public.shop_shift_plans;
create policy shop_shift_plans_select on public.shop_shift_plans for select using (owner_id = auth.uid() or public.shop_shift_ok(shop_id));
drop policy if exists shop_shift_people_select on public.shop_shift_people;
create policy shop_shift_people_select on public.shop_shift_people for select using (exists (select 1 from public.shop_shift_plans p where p.id = plan_id));
drop policy if exists shop_shift_days_select on public.shop_shift_days;
create policy shop_shift_days_select on public.shop_shift_days for select using (exists (select 1 from public.shop_shift_plans p where p.id = plan_id));
drop policy if exists shop_shifts_select on public.shop_shifts;
create policy shop_shifts_select on public.shop_shifts for select using (user_id = auth.uid() or owner_id = auth.uid() or public.shop_shift_boss(shop_id));
drop policy if exists shop_shift_cash_select on public.shop_shift_cash;
create policy shop_shift_cash_select on public.shop_shift_cash for select using (exists (select 1 from public.shop_shifts x where x.id = shift_id));
drop policy if exists shop_pay_methods_select on public.shop_pay_methods;
create policy shop_pay_methods_select on public.shop_pay_methods for select using (owner_id = auth.uid() or public.shop_can(shop_id, 'kasir') or public.shop_can(shop_id, 'laporan'));
drop policy if exists shop_payments_select on public.shop_payments;
create policy shop_payments_select on public.shop_payments for select using (public.shop_can(shop_id, 'kasir') or public.shop_can(shop_id, 'laporan'));

-- Semua tulis hanya lewat fungsi di bawah, supaya jam, nama, dan uang tidak bisa dikarang.
revoke all on public.shop_shift_plans, public.shop_shift_people, public.shop_shift_days, public.shop_shifts, public.shop_shift_cash, public.shop_shift_alerts, public.shop_pay_methods, public.shop_payments from anon, authenticated;
grant select on public.shop_shift_plans, public.shop_shift_people, public.shop_shift_days, public.shop_shifts, public.shop_shift_cash, public.shop_pay_methods, public.shop_payments to authenticated;
grant all on public.shop_shift_plans, public.shop_shift_people, public.shop_shift_days, public.shop_shifts, public.shop_shift_cash, public.shop_shift_alerts, public.shop_pay_methods, public.shop_payments to service_role;

-- Tiga cara bayar awal untuk setiap bisnis (bisa diubah atau dihapus pemilik).
create or replace function public.shop_pay_seed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shop_pay_methods (shop_id, owner_id, name, kind, sort)
  values (new.id, new.owner_id, 'Tunai', 'cash', 0), (new.id, new.owner_id, 'QRIS', 'qris', 1), (new.id, new.owner_id, 'Transfer bank', 'transfer', 2);
  return null;
end $$;
drop trigger if exists shop_pay_seed on public.shops;
create trigger shop_pay_seed after insert on public.shops for each row execute function public.shop_pay_seed();
insert into public.shop_pay_methods (shop_id, owner_id, name, kind, sort)
select s.id, s.owner_id, v.name, v.kind, v.sort from public.shops s
cross join (values ('Tunai', 'cash', 0), ('QRIS', 'qris', 1), ('Transfer bank', 'transfer', 2)) v(name, kind, sort)
where not exists (select 1 from public.shop_pay_methods m where m.shop_id = s.id);

-- Tambah / ubah / matikan cara bayar. Hanya pemilik; kantongnya harus kantong milik pemilik.
create or replace function public.shop_pay_method_save(p_shop uuid, p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.shops; v_id uuid := p_id; v_pocket uuid := nullif(p ->> 'pocket', '')::uuid; v_name text := left(btrim(coalesce(p ->> 'name', '')), 40);
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid();
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Kasir khusus pemilik Plus'; end if;
  if v_name = '' then raise exception 'Isi nama cara bayarnya'; end if;
  if v_pocket is not null and not exists (
    select 1 from public.fin_pockets k left join public.fin_books b on b.id = k.book_id
    where k.id = v_pocket and not k.archived and ((k.book_id is null and k.user_id = s.owner_id) or b.owner_id = s.owner_id)) then
    raise exception 'Pilih kantong milik Anda';
  end if;
  if v_id is null then
    if (select count(*) from public.shop_pay_methods where shop_id = s.id and active) >= 20 then raise exception 'Paling banyak 20 cara bayar'; end if;
    insert into public.shop_pay_methods (shop_id, owner_id, name, kind, pocket_id, info, sort)
    values (s.id, s.owner_id, v_name, coalesce(nullif(p ->> 'kind', ''), 'other'), v_pocket, left(nullif(btrim(coalesce(p ->> 'info', '')), ''), 160),
      (select coalesce(max(sort), 0) + 1 from public.shop_pay_methods where shop_id = s.id)) returning id into v_id;
  else
    update public.shop_pay_methods set name = v_name, kind = coalesce(nullif(p ->> 'kind', ''), 'other'), pocket_id = v_pocket,
      info = left(nullif(btrim(coalesce(p ->> 'info', '')), ''), 160), active = coalesce((p ->> 'active')::boolean, active)
    where id = v_id and shop_id = s.id;
    if not found then raise exception 'Cara bayar tidak ditemukan'; end if;
  end if;
  return v_id;
end $$;
revoke execute on function public.shop_pay_method_save(uuid, uuid, jsonb) from public, anon;
grant execute on function public.shop_pay_method_save(uuid, uuid, jsonb) to authenticated;

-- =====================================================================
-- 4. Cap nama kasir & shift, dan penjaga penjualan yang sudah selesai
-- =====================================================================
create or replace function public.shop_order_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_team boolean; v_in boolean := coalesce(current_setting('eclub.pos', true), '') = '1';
begin
  -- Pemulihan backup / cron: tidak ada yang sedang masuk, biarkan apa adanya.
  if v_uid is null then return new; end if;
  if tg_op = 'UPDATE' then
    new.shop_id := old.shop_id; new.owner_id := old.owner_id; new.client_ref := old.client_ref;
    if not v_in and old.status = 'done' and old.owner_id <> v_uid then
      -- Operator tidak bisa mengubah nilai atau membatalkan penjualan yang sudah selesai.
      new.status := old.status; new.done_at := old.done_at; new.channel := old.channel;
      new.subtotal := old.subtotal; new.discount := old.discount; new.extra_discount := old.extra_discount; new.discount_pct := old.discount_pct; new.total := old.total; new.paid := old.paid;
      if old.stock_done then new.items := old.items; new.cost_total := old.cost_total; end if;
    end if;
    if not (new.status = 'done' and old.status <> 'done') then
      new.cashier_id := old.cashier_id; new.cashier_name := old.cashier_name; new.shift_id := old.shift_id; new.shift_name := old.shift_name;
      return new;
    end if;
  elsif not v_in and new.owner_id = v_uid and new.created_at < now() - interval '5 minutes' then
    -- Pemilik memulihkan backup: baris lama tetap memakai nama kasir aslinya.
    return new;
  else
    new.cashier_id := null; new.cashier_name := null; new.shift_id := null; new.shift_name := null;
    if not v_in then new.client_ref := null; end if;
  end if;
  -- Pembeli dari etalase bukan kasir.
  v_team := new.owner_id = v_uid or exists (select 1 from public.shop_operators o where o.shop_id = new.shop_id and o.user_id = v_uid);
  if not v_team or (tg_op = 'INSERT' and new.channel = 'online' and not v_in) then return new; end if;
  new.cashier_id := v_uid;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Kasir'), 60) into new.cashier_name from public.profiles where id = v_uid;
  select x.id, x.plan_name into new.shift_id, new.shift_name from public.shop_shifts x where x.user_id = v_uid and x.shop_id = new.shop_id and x.ended_at is null;
  return new;
end $$;
drop trigger if exists shop_order_stamp on public.shop_orders;
create trigger shop_order_stamp before insert or update on public.shop_orders for each row execute function public.shop_order_stamp();

create or replace function public.shop_stock_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (new.owner_id = auth.uid() and new.created_at < now() - interval '5 minutes') then return new; end if;
  new.by_user := auth.uid();
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Anggota'), 60) into new.by_name from public.profiles where id = auth.uid();
  select x.id into new.shift_id from public.shop_shifts x where x.user_id = auth.uid() and x.shop_id = new.shop_id and x.ended_at is null;
  return new;
end $$;
drop trigger if exists shop_stock_stamp on public.shop_stock_moves;
create trigger shop_stock_stamp before insert on public.shop_stock_moves for each row execute function public.shop_stock_stamp();

-- Selama ada shift yang berjalan, pemilik cukup menerima satu ringkasan saat shift ditutup, bukan lonceng per penjualan.
create or replace function public.fin_tx_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text; v_book text;
begin
  if new.book_id is null then return new; end if;
  if coalesce(current_setting('eclub.fin_quiet', true), '') = '1' then return new; end if;
  select coalesce(full_name, 'Anggota') into v_name from public.profiles where id = new.user_id;
  select name into v_book from public.fin_books where id = new.book_id;
  insert into public.notifications (user_id, title, body, url)
    select m.user_id, left(v_name || ' mencatat di ' || coalesce(v_book, 'buku keuangan'), 120),
           case new.kind when 'in' then 'Uang masuk ' when 'out' then 'Uang keluar ' else 'Pindah dana ' end
             || 'Rp' || replace(to_char(new.amount, 'FM999,999,999,999'), ',', '.') || coalesce(' · ' || left(new.note, 80), ''),
           '/keuangan?b=' || new.book_id
    from public.fin_book_members m
    where m.book_id = new.book_id and m.status = 'active' and m.role in ('owner', 'manager') and m.user_id <> new.user_id;
  return new;
end $$;

-- =====================================================================
-- 5. Uang masuk dari kasir (fungsi dalam)
-- =====================================================================
create or replace function public.biz_rp(p bigint) returns text
language sql immutable set search_path = '' as $$
  select case when p < 0 then '-' else '' end || 'Rp' || replace(to_char(abs(p), 'FM999,999,999,999'), ',', '.');
$$;
revoke execute on function public.biz_rp(bigint) from public, anon;
grant execute on function public.biz_rp(bigint) to authenticated, service_role;

-- Catat uang ke kantong tujuan cara bayar.
--   Kantong buku usaha milik pemilik  = pemasukan buku.
--   Kantong pribadi pemilik           = pemasukan buku yang uangnya ada di kantong pribadi (SQL 071), dicatat atas nama pemilik
--                                       karena pemiliknya sendiri yang menautkan kantong itu.
--   p_debt diisi = uang muka / pelunasan piutang pesanan.
-- null = tidak ada kantong yang bisa dipakai.
create or replace function public.shop_money_in(p_shop uuid, p_pocket uuid, p_amount bigint, p_note text, p_date date, p_debt uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.shops; k public.fin_pockets; v_bowner uuid; v_book uuid; v_any uuid; v_tx uuid; v_cat text; v_claims text; v_sub text; d public.fin_book_debts;
begin
  select * into s from public.shops where id = p_shop;
  if p_pocket is null or coalesce(p_amount, 0) <= 0 then return null; end if;
  select * into k from public.fin_pockets where id = p_pocket and not archived;
  if k.id is null then return null; end if;
  if p_debt is not null then select * into d from public.fin_book_debts where id = p_debt; end if;
  if k.book_id is not null then
    select owner_id into v_bowner from public.fin_books where id = k.book_id and not archived;
    if v_bowner is distinct from s.owner_id then
      -- Buku orang lain hanya boleh dipilih langsung oleh pemilik bisnis yang juga boleh memakai kantong itu.
      if v_bowner is null or s.owner_id <> auth.uid() or not public.fin_can_pocket(k.id) then return null; end if;
    end if;
    if d.id is not null and d.book_id <> k.book_id then raise exception 'Kantong cara bayar ini beda buku dengan piutangnya. Pilih cara bayar lain.'; end if;
    v_cat := coalesce(d.category, case when k.wallet = 'business' then 'penjualan' else 'lain' end);
    perform set_config('eclub.fin_quiet', case when exists (select 1 from public.shop_shifts x where x.user_id = auth.uid() and x.shop_id = s.id and x.ended_at is null) then '1' else '' end, true);
    v_tx := public.fin_book_tx(k.id, 'in', p_amount, v_cat, p_note, p_date, 'kasir');
    perform set_config('eclub.fin_quiet', '', true);
  else
    if k.user_id <> s.owner_id then return null; end if;
    v_book := coalesce(d.book_id, public.shop_book(s.id));
    select id into v_any from public.fin_pockets where book_id = v_book and not archived order by created_at limit 1;
    v_claims := current_setting('request.jwt.claims', true); v_sub := current_setting('request.jwt.claim.sub', true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', s.owner_id, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', s.owner_id::text, true);
    if v_any is not null and k.wallet = 'personal' then
      v_tx := public.fin_hold_receive(k.id, v_any, p_amount, coalesce(d.category, case when (select wallet from public.fin_pockets where id = v_any) = 'business' then 'penjualan' else 'lain' end), left(p_note, 200), p_date, 'kasir');
    else
      insert into public.fin_transactions (kind, wallet, pocket_id, category, amount, note, tx_date, source)
      values ('in', k.wallet, k.id, case when k.wallet = 'business' then 'penjualan' else 'sampingan' end, p_amount, left(p_note, 200), coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date), 'kasir') returning id into v_tx;
    end if;
    perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
    perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  end if;
  if d.id is not null then
    insert into public.fin_book_debt_pays (debt_id, kind, amount, pay_date, tx_id) values (d.id, 'pay', p_amount, coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date), v_tx);
  end if;
  return v_tx;
end $$;
revoke execute on function public.shop_money_in(uuid, uuid, bigint, text, date, uuid) from public, anon, authenticated;

-- Simpan satu atau beberapa pembayaran untuk satu pesanan.
-- p_pays = [{ method, amount, pocket? }]. pocket hanya berlaku untuk pemilik (mengganti kantong khusus transaksi ini).
-- Mengembalikan jumlah uang yang TIDAK tercatat di Keuangan (kantong belum dipilih).
create or replace function public.shop_pays_save(p_order uuid, p_pays jsonb, p_expect bigint, p_stage text, p_debt uuid, p_record boolean, p_date date) returns bigint
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; s public.shops; it jsonb; m public.shop_pay_methods; a bigint; v_sum bigint := 0; v_miss bigint := 0; v_pocket uuid; v_tx uuid; v_shift uuid; v_name text; v_note text; v_names text; v_first uuid; v_fpocket uuid;
begin
  select * into o from public.shop_orders where id = p_order;
  select * into s from public.shops where id = o.shop_id;
  if jsonb_typeof(p_pays) is distinct from 'array' or jsonb_array_length(p_pays) = 0 then raise exception 'Pilih cara bayarnya dulu'; end if;
  if jsonb_array_length(p_pays) > 5 then raise exception 'Paling banyak 5 cara bayar sekaligus'; end if;
  select x.id into v_shift from public.shop_shifts x where x.user_id = auth.uid() and x.shop_id = s.id and x.ended_at is null;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Kasir'), 60) into v_name from public.profiles where id = auth.uid();
  select string_agg(public.biz_qty((i ->> 'qty')::numeric) || 'x ' || (i ->> 'name'), ', ') into v_names from jsonb_array_elements(o.items) i;
  for it in select * from jsonb_array_elements(p_pays) loop
    select * into m from public.shop_pay_methods where id = (it ->> 'method')::uuid and shop_id = s.id and active;
    if m.id is null then raise exception 'Cara bayar tidak ditemukan. Muat ulang halaman Kasir.'; end if;
    a := coalesce((it ->> 'amount')::bigint, 0);
    if a <= 0 then raise exception 'Isi nominal untuk %', m.name; end if;
    v_sum := v_sum + a;
    v_pocket := coalesce(m.pocket_id, s.pocket_id);
    if s.owner_id = auth.uid() and coalesce(it ->> 'pocket', '') <> '' then
      v_pocket := (it ->> 'pocket')::uuid;
      if not public.fin_can_pocket(v_pocket) then raise exception 'Kantong tidak ditemukan. Pilih lagi.'; end if;
    end if;
    v_tx := null;
    v_note := left(case p_stage when 'down' then 'Uang muka ' when 'settle' then 'Pelunasan ' else '' end || case when o.channel = 'pos' then 'Kasir #' else 'Pesanan #' end || o.code
      || case when p_stage = 'sale' and o.channel = 'pos' then '' else ' · ' || o.buyer_name end || ' (' || m.name || coalesce(', ' || split_part(v_name, ' ', 1), '') || '): ' || coalesce(v_names, ''), 200);
    if p_record or p_debt is not null then v_tx := public.shop_money_in(s.id, v_pocket, a, v_note, p_date, p_debt); end if;
    -- Uang muka & pelunasan wajib punya kantong, supaya sisa piutangnya benar.
    if v_tx is null and p_debt is not null then raise exception 'Cara bayar % belum terhubung ke kantong. Minta pemilik mengaturnya di Kasir > Pengaturan.', m.name; end if;
    if v_tx is null and p_record then v_miss := v_miss + a; end if;
    if v_first is null and v_tx is not null then v_first := v_tx; v_fpocket := v_pocket; end if;
    insert into public.shop_payments (shop_id, order_id, shift_id, method_id, method_name, method_kind, amount, stage, tx_id, by_user, by_name)
    values (s.id, o.id, v_shift, m.id, m.name, m.kind, a, p_stage, v_tx, auth.uid(), v_name);
  end loop;
  if v_sum <> p_expect then raise exception 'Jumlah pembayaran % belum sama dengan %', public.biz_rp(v_sum), public.biz_rp(p_expect); end if;
  if p_stage = 'sale' and v_first is not null then update public.shop_orders set tx_id = v_first, pocket_id = v_fpocket where id = o.id; end if;
  return v_miss;
end $$;
revoke execute on function public.shop_pays_save(uuid, jsonb, bigint, text, uuid, boolean, date) from public, anon, authenticated;

-- Ringkasan satu pesanan untuk nota.
create or replace function public.shop_order_brief(p_order uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('order_id', o.id, 'code', o.code, 'status', o.status, 'subtotal', o.subtotal, 'discount_pct', o.discount_pct, 'discount', o.discount, 'extra', o.extra_discount, 'total', o.total,
    'items', o.items, 'paid', o.paid, 'cashier', o.cashier_name, 'shift', o.shift_name, 'at', coalesce(o.done_at, o.created_at), 'member_no', o.buyer_member_no, 'name', o.buyer_name, 'wa', o.buyer_wa,
    'left', coalesce((select d.amount - d.paid from public.fin_book_debts d where d.order_id = o.id), 0),
    'pays', coalesce((select jsonb_agg(jsonb_build_object('name', p.method_name, 'kind', p.method_kind, 'amount', p.amount, 'stage', p.stage, 'recorded', p.tx_id is not null) order by p.created_at) from public.shop_payments p where p.order_id = o.id), '[]'::jsonb))
  from public.shop_orders o where o.id = p_order;
$$;
revoke execute on function public.shop_order_brief(uuid) from public, anon, authenticated;

-- Kasir (bukan pemilik) wajib membuka shift dulu, kecuali pemilik mematikan aturan ini.
create or replace function public.shop_need_shift(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select s.owner_id <> auth.uid() and coalesce((s.pos ->> 'require_shift')::boolean, true)
    and not exists (select 1 from public.shop_shifts x where x.user_id = auth.uid() and x.shop_id = s.id and x.ended_at is null)
  from public.shops s where s.id = p_shop;
$$;
revoke execute on function public.shop_need_shift(uuid) from public, anon;
grant execute on function public.shop_need_shift(uuid) to authenticated;

-- =====================================================================
-- 6. Penjualan kasir: satu kali simpan
-- =====================================================================
-- p = { ref, mode: 'counter' | 'wa', items: [{id, name, price, qty}], customer, name, wa, member, extra, note, address,
--       pays: [{method, amount, pocket}], given, credit: { due } | null, record }
--   counter = dibayar di tempat (atau bayar nanti / DP) · wa = pesanan online, tagihannya dikirim lewat WhatsApp.
--   ref = kode dari HP kasir: menekan simpan dua kali (sinyal jelek) tidak membuat penjualan dobel.
create or replace function public.pos_sale(p_shop uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.shops; it jsonb; pr public.shop_products; q numeric; price bigint; c bigint; lines jsonb := '[]'::jsonb; sub bigint := 0; pct numeric := 0; disc bigint := 0; tot bigint;
  extra bigint := greatest(0, coalesce((p ->> 'extra')::bigint, 0)); v_member uuid := nullif(p ->> 'member', '')::uuid; v_tier text; v_no text; v_code text; v_id uuid; v_cust uuid; v_wa boolean := coalesce(p ->> 'mode', '') = 'wa';
  v_ref text := left(nullif(btrim(coalesce(p ->> 'ref', '')), ''), 60); v_credit boolean := jsonb_typeof(p -> 'credit') = 'object'; v_debt uuid; v_down bigint := 0; v_miss bigint := 0; v_name text := left(btrim(coalesce(p ->> 'name', '')), 80);
  v_phone text := nullif(regexp_replace(coalesce(p ->> 'wa', ''), '\D', '', 'g'), '');
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not public.shop_work_ok(p_shop, 'kasir') then raise exception 'Kasir khusus pemilik Plus atau operator kasir'; end if;
  v_phone := case when v_phone like '0%' then '62' || substr(v_phone, 2) when v_phone like '8%' then '62' || v_phone else v_phone end;
  if v_phone !~ '^[0-9]{8,15}$' then raise exception 'Nomor WhatsApp belum benar. Contoh: 081234567890'; end if;
  if v_ref is not null then
    -- Kunci per kode supaya dua permintaan bersamaan pun hanya jadi satu penjualan.
    perform pg_advisory_xact_lock(hashtextextended(p_shop::text || v_ref, 0));
    select id into v_id from public.shop_orders where shop_id = p_shop and client_ref = v_ref;
    if v_id is not null then return public.shop_order_brief(v_id) || '{"dup": true}'::jsonb; end if;
  end if;
  if public.shop_need_shift(p_shop) then raise exception 'Mulai shift dulu sebelum mencatat penjualan'; end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then raise exception 'Keranjang masih kosong'; end if;
  if jsonb_array_length(p -> 'items') > 100 then raise exception 'Terlalu banyak jenis barang'; end if;
  for it in select * from jsonb_array_elements(p -> 'items') loop
    pr := null;
    if coalesce(it ->> 'id', '') ~ '^[0-9a-f-]{36}$' then select * into pr from public.shop_products where id = (it ->> 'id')::uuid and shop_id = s.id; end if;
    q := greatest(0.01, least(99999, coalesce((it ->> 'qty')::numeric, 1)));
    price := greatest(0, coalesce((it ->> 'price')::bigint, pr.price, 0));
    c := coalesce(pr.cost, 0);
    lines := lines || jsonb_build_object('id', pr.id, 'name', left(coalesce(pr.name, nullif(btrim(it ->> 'name'), ''), 'Item'), 80), 'price', price, 'qty', q, 'cost', c);
    sub := sub + round(price * q);
  end loop;
  if v_member = s.owner_id then v_member := null; end if;
  if v_member is not null then
    v_tier := public.member_tier(v_member);
    select lpad(coalesce(member_year, 0)::text, 2, '0') || coalesce(member_plate, 'ID') || lpad(member_seq::text, 6, '0') into v_no from public.profiles where id = v_member;
    pct := case v_tier when 'pro' then s.disc_pro when 'plus' then s.disc_plus else s.disc_free end;
    disc := floor(sub * pct / 100);
  end if;
  extra := least(extra, sub - disc);
  tot := sub - disc - extra;
  if (v_wa or v_credit) and v_name = '' then raise exception 'Isi nama pelanggannya dulu'; end if;
  if v_wa and v_phone is null then raise exception 'Isi nomor WhatsApp pembeli supaya tagihannya bisa dikirim'; end if;
  v_code := 'K' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
  perform set_config('eclub.pos', '1', true);
  if not v_wa then v_cust := public.shop_touch_customer(s.id, s.owner_id, nullif(p ->> 'customer', '')::uuid, v_name, v_phone, v_member, tot); end if;
  insert into public.shop_orders (code, shop_id, owner_id, buyer_name, buyer_wa, buyer_address, note, items, subtotal, discount_pct, discount, extra_discount, total,
    buyer_tier, buyer_member_no, code_member_id, status, done_at, channel, customer_id, paid, client_ref)
  values (v_code, s.id, s.owner_id, coalesce(nullif(v_name, ''), 'Pelanggan umum'), left(v_phone, 20), left(nullif(btrim(coalesce(p ->> 'address', '')), ''), 400), left(nullif(btrim(coalesce(p ->> 'note', '')), ''), 400),
    lines, sub, pct, disc + extra, extra, tot, v_tier, v_no, v_member, case when v_wa then 'process' else 'done' end, case when v_wa then null else now() end,
    case when v_wa then 'online' else 'pos' end, v_cust, case when (p ->> 'given')::bigint > 0 then (p ->> 'given')::bigint end, v_ref)
  returning id into v_id;
  if not v_wa then
    perform public.shop_stock_out(v_id);
    if v_credit and tot > 0 then
      v_down := coalesce((select sum((x ->> 'amount')::bigint) from jsonb_array_elements(case when jsonb_typeof(p -> 'pays') = 'array' then p -> 'pays' else '[]'::jsonb end) x), 0);
      if v_down >= tot then raise exception 'Uang muka sudah sama dengan total. Pilih Lunas saja.'; end if;
      v_debt := public.shop_order_credit(v_id, 0, null, nullif(p -> 'credit' ->> 'due', '')::date);
      if v_down > 0 then perform public.shop_pays_save(v_id, p -> 'pays', v_down, 'down', v_debt, true, null); end if;
    elsif tot > 0 then
      v_miss := public.shop_pays_save(v_id, p -> 'pays', tot, 'sale', null, s.owner_id <> auth.uid() or coalesce((p ->> 'record')::boolean, true), null);
    end if;
  end if;
  perform set_config('eclub.pos', '', true);
  return public.shop_order_brief(v_id) || jsonb_build_object('unrecorded', v_miss);
end $$;
revoke execute on function public.pos_sale(uuid, jsonb) from public, anon;
grant execute on function public.pos_sale(uuid, jsonb) to authenticated;

-- Selesaikan pesanan online: p = { pays, credit: {due} | null, record, date }.
create or replace function public.shop_order_finish(p_order uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; s public.shops; v_credit boolean := jsonb_typeof(p -> 'credit') = 'object'; v_debt uuid; v_down bigint; v_miss bigint := 0; v_date date := nullif(p ->> 'date', '')::date;
begin
  select * into o from public.shop_orders where id = p_order for update;
  if o.id is null or not public.shop_work_ok(o.shop_id, 'kasir') then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status = 'done' then return public.shop_order_brief(o.id) || '{"dup": true}'::jsonb; end if;
  if o.status = 'cancel' then raise exception 'Pesanan ini sudah dibatalkan'; end if;
  if public.shop_need_shift(o.shop_id) then raise exception 'Mulai shift dulu sebelum menyelesaikan pesanan'; end if;
  if v_date > (now() at time zone 'Asia/Jakarta')::date then v_date := null; end if;
  select * into s from public.shops where id = o.shop_id;
  perform set_config('eclub.pos', '1', true);
  update public.shop_orders set status = 'done', done_at = now(), updated_at = now() where id = o.id;
  perform public.shop_stock_out(o.id);
  if v_credit and o.total > 0 then
    v_down := coalesce((select sum((x ->> 'amount')::bigint) from jsonb_array_elements(case when jsonb_typeof(p -> 'pays') = 'array' then p -> 'pays' else '[]'::jsonb end) x), 0);
    if v_down >= o.total then raise exception 'Uang muka sudah sama dengan total. Pilih Lunas saja.'; end if;
    v_debt := public.shop_order_credit(o.id, 0, null, nullif(p -> 'credit' ->> 'due', '')::date);
    if v_down > 0 then perform public.shop_pays_save(o.id, p -> 'pays', v_down, 'down', v_debt, true, v_date); end if;
  elsif o.total > 0 then
    v_miss := public.shop_pays_save(o.id, p -> 'pays', o.total, 'sale', null, s.owner_id <> auth.uid() or coalesce((p ->> 'record')::boolean, true), v_date);
  end if;
  perform set_config('eclub.pos', '', true);
  return public.shop_order_brief(o.id) || jsonb_build_object('unrecorded', v_miss);
end $$;
revoke execute on function public.shop_order_finish(uuid, jsonb) from public, anon;
grant execute on function public.shop_order_finish(uuid, jsonb) to authenticated;

-- Pelanggan melunasi pesanan (semua atau sebagian). Uang tunainya ikut dihitung di laci shift.
create or replace function public.shop_order_settle(p_order uuid, p_pays jsonb, p_date date) returns bigint
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; d public.fin_book_debts; v_sum bigint;
begin
  select * into o from public.shop_orders where id = p_order;
  if o.id is null or not public.shop_work_ok(o.shop_id, 'kasir') then raise exception 'Pesanan tidak ditemukan'; end if;
  if public.shop_need_shift(o.shop_id) then raise exception 'Mulai shift dulu sebelum menerima uang'; end if;
  select * into d from public.fin_book_debts where order_id = o.id for update;
  if d.id is null or d.status = 'done' then raise exception 'Pesanan ini sudah lunas'; end if;
  select coalesce(sum((x ->> 'amount')::bigint), 0) into v_sum from jsonb_array_elements(p_pays) x;
  if v_sum <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if v_sum > d.amount - d.paid then raise exception 'Sisanya hanya %', public.biz_rp(d.amount - d.paid); end if;
  perform public.shop_pays_save(o.id, p_pays, v_sum, 'settle', d.id, true, case when p_date > (now() at time zone 'Asia/Jakarta')::date then null else p_date end);
  return d.amount - d.paid - v_sum;
end $$;
revoke execute on function public.shop_order_settle(uuid, jsonb, date) from public, anon;
grant execute on function public.shop_order_settle(uuid, jsonb, date) to authenticated;

-- Batalkan penjualan selesai (salah input / retur). Hanya pemilik: stok kembali, semua uangnya dihapus dari Keuangan.
create or replace function public.shop_order_void(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders;
begin
  select * into o from public.shop_orders where id = p_order for update;
  if o.id is null or o.owner_id <> auth.uid() then raise exception 'Hanya pemilik yang bisa membatalkan penjualan selesai'; end if;
  if o.status <> 'done' then return; end if;
  perform public.shop_stock_back(o.id);
  delete from public.fin_transactions t using public.shop_payments p where p.order_id = o.id and p.tx_id is not null and (t.id = p.tx_id or t.link_id = p.tx_id);
  if o.tx_id is not null then delete from public.fin_transactions t where t.id = o.tx_id or t.link_id = o.tx_id; end if;
  delete from public.shop_payments where order_id = o.id;
  update public.shop_orders set status = 'cancel', tx_id = null, done_at = null, updated_at = now() where id = o.id;
  update public.shop_customers set visits = greatest(0, visits - 1), total_spent = greatest(0, total_spent - o.total) where id = o.customer_id;
end $$;
revoke execute on function public.shop_order_void(uuid) from public, anon;
grant execute on function public.shop_order_void(uuid) to authenticated;

-- =====================================================================
-- 7. Jadwal shift
-- =====================================================================
-- p = { id, name, start, end, days: [1..7], note, people: [{ user, duty }] }
create or replace function public.shop_shift_plan_save(p_shop uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.shops; v_id uuid := nullif(p ->> 'id', '')::uuid; v_days int[]; v_lim int; f public.plan_features; it jsonb; u uuid; v_name text := left(btrim(coalesce(p ->> 'name', '')), 40); v_new boolean := false; v_keep uuid[] := '{}';
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid();
  if s.id is null then raise exception 'Hanya pemilik bisnis yang bisa mengatur jadwal shift'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Shift tim khusus pemilik Plus'; end if;
  if v_name = '' then raise exception 'Isi nama shiftnya, mis. Pagi'; end if;
  if coalesce(p ->> 'start', '') = '' or coalesce(p ->> 'end', '') = '' then raise exception 'Isi jam mulai dan jam selesai'; end if;
  if (p ->> 'start')::time = (p ->> 'end')::time then raise exception 'Jam mulai dan selesai tidak boleh sama'; end if;
  select array_agg(distinct x::int order by x::int) into v_days from jsonb_array_elements_text(p -> 'days') x where x ~ '^[1-7]$';
  if v_days is null then raise exception 'Pilih minimal satu hari'; end if;
  if v_id is null then
    select * into f from public.plan_features where key = 'shop_shift';
    if f.enforced and not public.is_staff() then
      v_lim := case public.member_tier(s.owner_id) when 'pro' then f.pro_limit when 'plus' then f.plus_limit else f.free_limit end;
      if v_lim is not null and (select count(*) from public.shop_shift_plans where shop_id = s.id and active) >= v_lim then raise exception 'Paket Anda bisa membuat % jadwal shift', v_lim; end if;
    end if;
    insert into public.shop_shift_plans (shop_id, owner_id, name, start_time, end_time, days, note)
    values (s.id, s.owner_id, v_name, (p ->> 'start')::time, (p ->> 'end')::time, v_days, left(nullif(btrim(coalesce(p ->> 'note', '')), ''), 500)) returning id into v_id;
  else
    update public.shop_shift_plans set name = v_name, start_time = (p ->> 'start')::time, end_time = (p ->> 'end')::time, days = v_days, note = left(nullif(btrim(coalesce(p ->> 'note', '')), ''), 500)
    where id = v_id and shop_id = s.id and active;
    if not found then raise exception 'Jadwal tidak ditemukan'; end if;
  end if;
  if jsonb_typeof(p -> 'people') = 'array' then
    for it in select * from jsonb_array_elements(p -> 'people') loop
      u := (it ->> 'user')::uuid;
      if u <> s.owner_id and not exists (select 1 from public.shop_operators where shop_id = s.id and user_id = u) then
        if not exists (select 1 from public.shop_crew where shop_id = s.id and user_id = u) then
          if not exists (select 1 from public.workspace_members m where m.user_id = u and m.status = 'active' and m.workspace_id in (select public.shop_ws_ids(s.id))) then
            raise exception 'Ada orang yang bukan anggota tim bisnis ini';
          end if;
          -- Ikut bekerja = masuk hitungan akun gratis tim bisnis (SQL 134).
          insert into public.shop_crew (shop_id, user_id, owner_id) values (s.id, u, s.owner_id);
        end if;
      end if;
      v_keep := v_keep || u;
      select not exists (select 1 from public.shop_shift_people where plan_id = v_id and user_id = u) into v_new;
      insert into public.shop_shift_people (plan_id, user_id, duty) values (v_id, u, left(nullif(btrim(coalesce(it ->> 'duty', '')), ''), 40))
      on conflict (plan_id, user_id) do update set duty = excluded.duty;
      if v_new and u <> auth.uid() then
        perform public.biz_alert(s.id, u, 'Jadwal shift baru: ' || v_name, s.name || ', jam ' || to_char((p ->> 'start')::time, 'HH24.MI') || '–' || to_char((p ->> 'end')::time, 'HH24.MI') || '. Tekan Mulai shift saat Anda tiba.', '/shift');
      end if;
    end loop;
    delete from public.shop_shift_people where plan_id = v_id and not (user_id = any (v_keep));
  end if;
  return v_id;
end $$;

create or replace function public.shop_shift_plan_off(p_plan uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.shop_shift_plans set active = false where id = p_plan and owner_id = auth.uid();
  if not found then raise exception 'Jadwal tidak ditemukan'; end if;
end $$;

-- Atur satu tanggal: p_works true = masuk, false = libur, null = kembali ke jadwal biasa.
create or replace function public.shop_shift_day_set(p_plan uuid, p_day date, p_user uuid, p_works boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare pl public.shop_shift_plans; v_shop text; v_usual boolean;
begin
  select * into pl from public.shop_shift_plans where id = p_plan and owner_id = auth.uid() and active;
  if pl.id is null then raise exception 'Jadwal tidak ditemukan'; end if;
  if p_user <> pl.owner_id and not exists (select 1 from public.shop_operators where shop_id = pl.shop_id and user_id = p_user) and not exists (select 1 from public.shop_crew where shop_id = pl.shop_id and user_id = p_user) then
    raise exception 'Orang ini belum masuk tim bisnis';
  end if;
  v_usual := extract(isodow from p_day)::int = any (pl.days) and exists (select 1 from public.shop_shift_people where plan_id = pl.id and user_id = p_user);
  if p_works is null or p_works = v_usual then
    delete from public.shop_shift_days where plan_id = pl.id and day = p_day and user_id = p_user;
  else
    insert into public.shop_shift_days (plan_id, day, user_id, works) values (pl.id, p_day, p_user, p_works) on conflict (plan_id, day, user_id) do update set works = excluded.works;
  end if;
  if p_works is not null and p_user <> auth.uid() then
    select name into v_shop from public.shops where id = pl.shop_id;
    perform public.biz_alert(pl.shop_id, p_user, case when p_works then 'Anda masuk shift ' else 'Anda libur shift ' end || pl.name || ' ' || to_char(p_day, 'DD/MM'), v_shop || ', jam ' || to_char(pl.start_time, 'HH24.MI') || '–' || to_char(pl.end_time, 'HH24.MI') || '.', '/shift');
  end if;
end $$;

-- Siapa bertugas, per tanggal. Dalam: tanpa cek hak akses.
create or replace function public.shop_roster_raw(p_shop uuid, p_from date, p_to date)
returns table (plan_id uuid, day date, user_id uuid, duty text, starts timestamptz, ends timestamptz)
language sql stable security definer set search_path = '' as $$
  with d as (select generate_series(p_from, least(p_to, p_from + 62), interval '1 day')::date as day),
  tz as (select public.shop_tz(p_shop) as z),
  pl as (select * from public.shop_shift_plans x where x.shop_id = p_shop and x.active),
  who as (
    select pl.id, d.day, pp.user_id, pp.duty from pl join d on extract(isodow from d.day)::int = any (pl.days) join public.shop_shift_people pp on pp.plan_id = pl.id
    where not exists (select 1 from public.shop_shift_days o where o.plan_id = pl.id and o.day = d.day and o.user_id = pp.user_id and not o.works)
    union
    select pl.id, o.day, o.user_id, (select pp.duty from public.shop_shift_people pp where pp.plan_id = pl.id and pp.user_id = o.user_id)
    from pl join public.shop_shift_days o on o.plan_id = pl.id and o.works join d on d.day = o.day
  )
  select w.id, w.day, w.user_id, w.duty, (w.day + pl.start_time) at time zone tz.z,
    ((case when pl.end_time <= pl.start_time then w.day + 1 else w.day end) + pl.end_time) at time zone tz.z
  from who w join pl on pl.id = w.id cross join tz
  -- Yang sudah dilepas dari tim bisnis tidak lagi terjadwal.
  where exists (select 1 from public.shops s where s.id = p_shop and s.owner_id = w.user_id)
     or exists (select 1 from public.shop_operators o where o.shop_id = p_shop and o.user_id = w.user_id)
     or exists (select 1 from public.shop_crew c where c.shop_id = p_shop and c.user_id = w.user_id);
$$;
revoke execute on function public.shop_roster_raw(uuid, date, date) from public, anon, authenticated;

create or replace function public.shop_shift_roster(p_shop uuid, p_from date, p_to date)
returns table (plan_id uuid, day date, user_id uuid, duty text, name text)
language sql stable security definer set search_path = '' as $$
  select r.plan_id, r.day, r.user_id, r.duty, coalesce(nullif(btrim(p.full_name), ''), p.username, 'Anggota')
  from public.shop_roster_raw(p_shop, p_from, p_to) r join public.profiles p on p.id = r.user_id
  where public.shop_shift_ok(p_shop) or public.shop_can(p_shop, 'any')
  order by r.day, 5;
$$;

revoke execute on function public.shop_shift_plan_save(uuid, jsonb), public.shop_shift_plan_off(uuid), public.shop_shift_day_set(uuid, date, uuid, boolean), public.shop_shift_roster(uuid, date, date) from public, anon;
grant execute on function public.shop_shift_plan_save(uuid, jsonb), public.shop_shift_plan_off(uuid), public.shop_shift_day_set(uuid, date, uuid, boolean), public.shop_shift_roster(uuid, date, date) to authenticated;

-- =====================================================================
-- 8. Mulai, uang laci, selesai
-- =====================================================================
create or replace function public.shift_start(p_shop uuid, p_plan uuid, p_opening bigint) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.shops; pl public.shop_shift_plans; v_id uuid; v_tz text; v_local timestamp; v_day date; v_from timestamptz; v_to timestamptz; v_late int := 0; v_name text; v_duty text;
begin
  if not public.shop_shift_ok(p_shop) then raise exception 'Anda belum masuk tim bisnis ini'; end if;
  select id into v_id from public.shop_shifts where user_id = auth.uid() and ended_at is null;
  if v_id is not null then
    if exists (select 1 from public.shop_shifts where id = v_id and shop_id = p_shop) then return v_id; end if;
    raise exception 'Anda masih punya shift yang berjalan di bisnis lain. Selesaikan dulu.';
  end if;
  select * into s from public.shops where id = p_shop;
  v_tz := public.shop_tz(p_shop); v_local := now() at time zone v_tz; v_day := v_local::date;
  if p_plan is not null then
    select * into pl from public.shop_shift_plans where id = p_plan and shop_id = p_shop and active;
    if pl.id is null then raise exception 'Jadwal shift tidak ditemukan'; end if;
    -- Shift malam yang dimulai lewat tengah malam tetap milik hari sebelumnya.
    if pl.end_time <= pl.start_time and v_local::time < pl.end_time then v_day := v_day - 1; end if;
    v_from := (v_day + pl.start_time) at time zone v_tz;
    v_to := ((case when pl.end_time <= pl.start_time then v_day + 1 else v_day end) + pl.end_time) at time zone v_tz;
    v_late := greatest(0, floor(extract(epoch from (now() - v_from)) / 60)::int);
    -- Sudah pernah masuk shift ini hari ini (mis. sehabis istirahat): tidak dihitung terlambat lagi.
    if exists (select 1 from public.shop_shifts x where x.user_id = auth.uid() and x.plan_id = pl.id and x.work_date = v_day) then v_late := 0; end if;
    select duty into v_duty from public.shop_shift_people where plan_id = pl.id and user_id = auth.uid();
  end if;
  select left(coalesce(nullif(btrim(full_name), ''), username, 'Anggota'), 60) into v_name from public.profiles where id = auth.uid();
  insert into public.shop_shifts (shop_id, owner_id, user_id, user_name, plan_id, plan_name, duty, work_date, plan_start, plan_end, late_min, opening_cash)
  values (s.id, s.owner_id, auth.uid(), v_name, pl.id, coalesce(pl.name, 'Tanpa jadwal'), v_duty, v_day, v_from, v_to, v_late,
    case when public.shop_can(p_shop, 'kasir') then greatest(0, p_opening) end)
  returning id into v_id;
  return v_id;
end $$;

-- Isi satu shift: penjualan, cara bayar, uang laci, stok, dan tugas yang selesai.
create or replace function public.shift_stats_raw(p_shift uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare x public.shop_shifts; v_end timestamptz; v_cash bigint; v_in bigint; v_out bigint; v_drop bigint;
begin
  select * into x from public.shop_shifts where id = p_shift;
  v_end := coalesce(x.ended_at, now());
  select coalesce(sum(amount) filter (where method_kind = 'cash'), 0) into v_cash from public.shop_payments where shift_id = x.id;
  select coalesce(sum(amount) filter (where kind = 'in'), 0), coalesce(sum(amount) filter (where kind = 'out'), 0), coalesce(sum(amount) filter (where kind = 'drop'), 0) into v_in, v_out, v_drop from public.shop_shift_cash where shift_id = x.id;
  return jsonb_build_object(
    'orders', (select count(*) from public.shop_orders o where o.shift_id = x.id and o.status = 'done'),
    'sales', (select coalesce(sum(o.total), 0) from public.shop_orders o where o.shift_id = x.id and o.status = 'done'),
    'methods', coalesce((select jsonb_agg(jsonb_build_object('name', m.method_name, 'kind', m.method_kind, 'amount', m.amt, 'n', m.n) order by m.amt desc) from (select method_name, method_kind, sum(amount) as amt, count(*) as n from public.shop_payments where shift_id = x.id group by 1, 2) m), '[]'::jsonb),
    'unpaid', (select coalesce(sum(d.amount - d.paid), 0) from public.fin_book_debts d join public.shop_orders o on o.id = d.order_id where o.shift_id = x.id and o.status = 'done'),
    'cash', v_cash, 'cash_in', v_in, 'cash_out', v_out, 'cash_drop', v_drop,
    'expected', case when x.opening_cash is null then null else x.opening_cash + v_cash + v_in - v_out - v_drop end,
    'stock_buy', (select count(*) from public.shop_stock_moves m where m.shift_id = x.id and m.kind = 'buy'),
    'stock_fix', (select count(*) from public.shop_stock_moves m where m.shift_id = x.id and m.kind = 'adjust'),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'ws', t.workspace_id, 'title', t.title) order by t.done_at) from (
      select k.id, k.workspace_id, k.title, k.done_at from public.ws_tasks k where x.user_id is not null and k.assignee_id = x.user_id and k.done_at >= x.started_at and k.done_at <= v_end and k.workspace_id in (select public.shop_ws_ids(x.shop_id)) order by k.done_at limit 50) t), '[]'::jsonb));
end $$;
revoke execute on function public.shift_stats_raw(uuid) from public, anon, authenticated;

create or replace function public.shift_stats(p_shift uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.shift_stats_raw(x.id) from public.shop_shifts x where x.id = p_shift and (x.user_id = auth.uid() or public.shop_shift_boss(x.shop_id));
$$;

-- Uang laci masuk / keluar / setor. Keluar = biaya usaha dari kantong Tunai; masuk & setor hanya memindahkan uang fisik.
create or replace function public.shift_cash(p_shift uuid, p_kind text, p_amount bigint, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.shop_shifts; s public.shops; v_pocket uuid; v_tx uuid; v_note text := left(btrim(coalesce(p_note, '')), 120);
begin
  select * into x from public.shop_shifts where id = p_shift and user_id = auth.uid() and ended_at is null for update;
  if x.id is null or x.opening_cash is null then raise exception 'Shift dengan uang laci tidak ditemukan'; end if;
  if not public.shop_work_ok(x.shop_id, 'kasir') then raise exception 'Uang laci khusus kasir'; end if;
  if p_kind not in ('in', 'out', 'drop') or coalesce(p_amount, 0) <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if v_note = '' then raise exception 'Isi keterangannya, supaya pemilik tahu untuk apa'; end if;
  if p_kind = 'out' then
    select * into s from public.shops where id = x.shop_id;
    select coalesce(m.pocket_id, s.pocket_id) into v_pocket from public.shop_pay_methods m where m.shop_id = s.id and m.kind = 'cash' and m.active order by m.sort limit 1;
    if exists (select 1 from public.fin_pockets k join public.fin_books b on b.id = k.book_id where k.id = v_pocket and not k.archived and not b.archived and b.owner_id = s.owner_id) then
      v_tx := public.fin_book_tx(v_pocket, 'out', p_amount, 'lain', 'Kas kecil shift ' || x.plan_name || ' (' || split_part(x.user_name, ' ', 1) || '): ' || v_note, null, 'kasir');
    end if;
  end if;
  insert into public.shop_shift_cash (shift_id, shop_id, kind, amount, note, tx_id) values (x.id, x.shop_id, p_kind, p_amount, v_note, v_tx);
end $$;

-- Selesai shift. Kasir menghitung uang laci dulu, baru selisihnya ditampilkan.
create or replace function public.shift_end(p_shift uuid, p_counted bigint, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare x public.shop_shifts; s public.shops; st jsonb; v_diff bigint; v_body text;
begin
  select * into x from public.shop_shifts where id = p_shift for update;
  if x.id is null or not (x.user_id = auth.uid() or x.owner_id = auth.uid()) then raise exception 'Shift tidak ditemukan'; end if;
  if x.ended_at is not null then return x.summary; end if;
  if x.opening_cash is not null and p_counted is null and x.user_id = auth.uid() then raise exception 'Hitung uang di laci dulu, lalu isi jumlahnya'; end if;
  select * into s from public.shops where id = x.shop_id;
  st := public.shift_stats_raw(x.id);
  v_diff := case when x.opening_cash is null or p_counted is null then null else p_counted - (st ->> 'expected')::bigint end;
  st := st || jsonb_build_object('diff', v_diff);
  update public.shop_shifts set ended_at = now(), end_reason = case when x.user_id = auth.uid() then 'self' else 'owner' end, expected_cash = (st ->> 'expected')::bigint, counted_cash = case when x.opening_cash is null then null else p_counted end,
    note = left(nullif(btrim(coalesce(p_note, '')), ''), 500), summary = st where id = x.id;
  -- Timer tugas yang masih berjalan di Aktivitas bisnis ini ikut berhenti.
  update public.ws_time_logs l set ended_at = now(), end_reason = 'stop' where l.user_id = x.user_id and l.ended_at is null and l.workspace_id in (select public.shop_ws_ids(x.shop_id));
  if x.owner_id <> auth.uid() then
    v_body := concat_ws(' · ',
      to_char(x.started_at at time zone public.shop_tz(s.id), 'HH24.MI') || '–' || to_char(now() at time zone public.shop_tz(s.id), 'HH24.MI'),
      case when (st ->> 'orders')::int > 0 then (st ->> 'orders') || ' transaksi, omzet ' || public.biz_rp((st ->> 'sales')::bigint) end,
      case when v_diff = 0 then 'uang laci pas' when v_diff < 0 then 'uang laci KURANG ' || public.biz_rp(-v_diff) when v_diff > 0 then 'uang laci lebih ' || public.biz_rp(v_diff) end,
      case when jsonb_array_length(st -> 'tasks') > 0 then jsonb_array_length(st -> 'tasks') || ' tugas selesai' end,
      case when x.late_min >= 10 then 'terlambat ' || case when x.late_min >= 60 then x.late_min / 60 || ' jam ' else '' end || x.late_min % 60 || ' menit' end);
    perform public.biz_alert(s.id, x.owner_id, x.user_name || ' selesai shift ' || x.plan_name, v_body, '/api/bisnis/pilih?id=' || s.id || '&ke=shift-' || x.id);
  elsif x.user_id is not null and x.user_id <> auth.uid() then
    perform public.biz_alert(s.id, x.user_id, 'Shift Anda ditutup pemilik', s.name || ', shift ' || x.plan_name || '.', '/shift');
  end if;
  return st;
end $$;

-- Pemilik mencatat selisih uang laci ke Keuangan, supaya saldo kantong Tunai sama dengan uang aslinya.
create or replace function public.shift_settle(p_shift uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.shop_shifts; v_diff bigint; v_pocket uuid; v_tx uuid;
begin
  select * into x from public.shop_shifts where id = p_shift and owner_id = auth.uid() for update;
  if x.id is null or x.ended_at is null or x.counted_cash is null then raise exception 'Shift tidak ditemukan'; end if;
  if x.settled_at is not null then return; end if;
  v_diff := x.counted_cash - x.expected_cash;
  if v_diff = 0 then return; end if;
  select coalesce(m.pocket_id, s.pocket_id) into v_pocket from public.shops s join public.shop_pay_methods m on m.shop_id = s.id and m.kind = 'cash' and m.active where s.id = x.shop_id order by m.sort limit 1;
  if v_pocket is null or not public.fin_can_pocket(v_pocket) then raise exception 'Pilih kantong untuk cara bayar Tunai dulu di Kasir > Pengaturan'; end if;
  v_tx := public.fin_book_tx(v_pocket, case when v_diff > 0 then 'in' else 'out' end, abs(v_diff), 'lain', 'Selisih uang laci shift ' || x.plan_name || ' ' || to_char(x.work_date, 'DD/MM') || ' (' || x.user_name || ')', null, 'kasir');
  update public.shop_shifts set settled_tx = v_tx, settled_at = now() where id = x.id;
end $$;

revoke execute on function public.shift_start(uuid, uuid, bigint), public.shift_stats(uuid), public.shift_cash(uuid, text, bigint, text), public.shift_end(uuid, bigint, text), public.shift_settle(uuid) from public, anon;
grant execute on function public.shift_start(uuid, uuid, bigint), public.shift_stats(uuid), public.shift_cash(uuid, text, bigint, text), public.shift_end(uuid, bigint, text), public.shift_settle(uuid) to authenticated;

-- Semua yang dibutuhkan halaman "Shift saya", kartu Hari ini, dan Kasir untuk saya sendiri.
create or replace function public.my_shift() returns jsonb
language sql stable security definer set search_path = '' as $$
  with sh as (
    select s.id, s.name, s.owner_id, s.owner_id = auth.uid() as mine, public.shop_can(s.id, 'kasir') as kasir, (now() at time zone public.shop_tz(s.id))::date as today
    from public.shops s where (s.owner_id = auth.uid() or s.id in (select o.shop_id from public.shop_operators o where o.user_id = auth.uid() union select c.shop_id from public.shop_crew c where c.user_id = auth.uid()))
      and public.shop_shift_ok(s.id)
  )
  select jsonb_build_object(
    'running', (select to_jsonb(x) - 'summary' || jsonb_build_object('shop_name', s.name) from public.shop_shifts x join public.shops s on s.id = x.shop_id where x.user_id = auth.uid() and x.ended_at is null),
    'shops', coalesce((select jsonb_agg(jsonb_build_object('id', sh.id, 'name', sh.name, 'mine', sh.mine, 'kasir', sh.kasir, 'today', sh.today,
      'last_cash', (select x.counted_cash from public.shop_shifts x where sh.kasir and x.shop_id = sh.id and x.counted_cash is not null order by x.ended_at desc limit 1),
      'plans', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'start', to_char(p.start_time, 'HH24:MI'), 'end', to_char(p.end_time, 'HH24:MI'), 'note', p.note) order by p.start_time) from public.shop_shift_plans p where p.shop_id = sh.id and p.active), '[]'::jsonb),
      'mine_days', coalesce((select jsonb_agg(jsonb_build_object('plan', r.plan_id, 'day', r.day, 'duty', r.duty, 'starts', r.starts, 'ends', r.ends,
          'done', exists (select 1 from public.shop_shifts x where x.user_id = auth.uid() and x.plan_id = r.plan_id and x.work_date = r.day)) order by r.starts)
        from public.shop_roster_raw(sh.id, sh.today - 1, sh.today + 7) r where r.user_id = auth.uid() and r.ends > now() - interval '1 hour'), '[]'::jsonb)) order by sh.mine, sh.name) from sh), '[]'::jsonb));
$$;
revoke execute on function public.my_shift() from public, anon;
grant execute on function public.my_shift() to authenticated;

-- Yang bertugas hari ini di bisnis yang terhubung ke Aktivitas ini (kartu di halaman Aktivitas). Tanpa angka uang.
create or replace function public.ws_shift_today(p_ws uuid)
returns table (shop_name text, user_id uuid, name text, plan_name text, duty text, starts timestamptz, ends timestamptz, started_at timestamptz, ended_at timestamptz, late_min int)
language sql stable security definer set search_path = '' as $$
  with sh as (select s.id, s.name, (now() at time zone public.shop_tz(s.id))::date as today from public.shops s
    where public.ws_is_member(p_ws) and public.shop_owner_active(s.owner_id) and (s.workspace_id = p_ws or exists (select 1 from public.shop_links l where l.shop_id = s.id and l.kind = 'activity' and l.ref_id = p_ws))),
  r as (select sh.name as shop_name, sh.today, z.* from sh cross join lateral public.shop_roster_raw(sh.id, sh.today, sh.today) z),
  live as (select sh.name as shop_name, x.* from sh join public.shop_shifts x on x.shop_id = sh.id and (x.work_date = sh.today or x.ended_at is null)),
  rows as (
    select l.shop_name, l.user_id, l.user_name as name, l.plan_name, l.duty, l.plan_start as starts, l.plan_end as ends, l.started_at, l.ended_at, l.late_min from live l
    union all
    select r.shop_name, r.user_id, coalesce(nullif(btrim(p.full_name), ''), p.username, 'Anggota'), pl.name, r.duty, r.starts, r.ends, null, null, 0
    from r join public.profiles p on p.id = r.user_id join public.shop_shift_plans pl on pl.id = r.plan_id
    where not exists (select 1 from live l where l.user_id = r.user_id and l.plan_id = r.plan_id)
  )
  -- Hanya anggota Aktivitas ini yang tampil.
  select * from rows w where exists (select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = w.user_id and m.status = 'active')
  order by coalesce(w.started_at, w.starts) limit 40;
$$;
revoke execute on function public.ws_shift_today(uuid) from public, anon;
grant execute on function public.ws_shift_today(uuid) to authenticated;

-- =====================================================================
-- 9. Pengingat bertahap (dipanggil tiap 5 menit oleh /api/cron/acara)
-- =====================================================================
--   30 menit sebelum mulai → orangnya · 10 menit lewat belum mulai → orangnya · 30 menit lewat → pemilik
--   30 menit setelah jam selesai belum ditutup → orangnya · 4 jam setelahnya (atau 16 jam) → ditutup otomatis
create or replace function public.shop_shift_tick() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_kind text; v_n int := 0; v_ins int; st jsonb; v_end timestamptz;
begin
  for r in
    select z.*, s.id as shop_id, s.name as shop_name, s.owner_id, pl.name as plan_name, public.shop_tz(s.id) as tz, split_part(coalesce(nullif(btrim(p.full_name), ''), p.username, 'Anggota'), ' ', 1) as who
    from public.shops s cross join lateral public.shop_roster_raw(s.id, (now() at time zone public.shop_tz(s.id))::date - 1, (now() at time zone public.shop_tz(s.id))::date) z
    join public.shop_shift_plans pl on pl.id = z.plan_id join public.profiles p on p.id = z.user_id
    where exists (select 1 from public.shop_shift_plans a where a.shop_id = s.id and a.active) and public.shop_owner_active(s.owner_id)
      and now() between z.starts - interval '30 minutes' and least(z.ends, z.starts + interval '2 hours')
      -- Jadwal yang baru dibuat setelah jam mulainya tidak dianggap terlambat.
      and pl.created_at < z.starts
      and not exists (select 1 from public.shop_shifts x where x.user_id = z.user_id and x.plan_id = z.plan_id and x.work_date = z.day)
  loop
    v_kind := case when now() < r.starts then 'soon' when now() >= r.starts + interval '30 minutes' then 'absent' when now() >= r.starts + interval '10 minutes' then 'late' end;
    if v_kind is null or (v_kind = 'absent' and r.user_id = r.owner_id) then continue; end if;
    insert into public.shop_shift_alerts (plan_id, user_id, day, kind) values (r.plan_id, r.user_id, r.day, v_kind) on conflict do nothing;
    get diagnostics v_ins = row_count;
    if v_ins = 0 then continue; end if;
    v_n := v_n + 1;
    if v_kind = 'soon' then perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' mulai ' || to_char(r.starts at time zone r.tz, 'HH24.MI'), r.shop_name || '. Tekan Mulai shift saat Anda tiba. Semangat!', '/shift');
    elsif v_kind = 'late' then perform public.biz_alert(r.shop_id, r.user_id, 'Sudah di tempat? Mulai shift ' || r.plan_name, 'Jadwal ' || r.shop_name || ' mulai ' || to_char(r.starts at time zone r.tz, 'HH24.MI') || '. Tekan Mulai shift supaya jam kerja Anda tercatat.', '/shift');
    else perform public.biz_alert(r.shop_id, r.owner_id, r.who || ' belum mulai shift ' || r.plan_name, r.shop_name || ', jadwalnya ' || to_char(r.starts at time zone r.tz, 'HH24.MI') || '. Mungkin perlu dihubungi atau diganti.', '/api/bisnis/pilih?id=' || r.shop_id || '&ke=shift'); end if;
  end loop;

  for r in select x.*, s.name as shop_name from public.shop_shifts x join public.shops s on s.id = x.shop_id where x.ended_at is null and x.user_id is not null and (now() > x.plan_end + interval '30 minutes' or now() > x.started_at + interval '12 hours') for update of x skip locked loop
    if now() > greatest(r.plan_end, r.started_at + interval '1 hour') + interval '4 hours' or now() > r.started_at + interval '16 hours' then
      -- Jam kerja dihitung sampai jadwal selesai (bukan sampai ditutup otomatis).
      v_end := case when r.plan_end > r.started_at then r.plan_end else now() end;
      update public.shop_shifts set ended_at = v_end where id = r.id;
      st := public.shift_stats_raw(r.id);
      update public.shop_shifts set end_reason = 'auto', expected_cash = (st ->> 'expected')::bigint, summary = st || '{"diff": null}'::jsonb where id = r.id;
      perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' ditutup otomatis', 'Anda lupa menekan Selesai shift di ' || r.shop_name || '.' || case when r.opening_cash is not null then ' Uang laci belum dihitung, kabari pemilik.' else '' end, '/shift');
      if r.owner_id <> r.user_id then perform public.biz_alert(r.shop_id, r.owner_id, 'Shift ' || r.user_name || ' ditutup otomatis', 'Shift ' || r.plan_name || ' tidak ditutup.' || case when r.opening_cash is not null then ' Uang laci belum dihitung.' else '' end, '/api/bisnis/pilih?id=' || r.shop_id || '&ke=shift-' || r.id); end if;
      v_n := v_n + 1;
    elsif r.plan_id is not null then
      insert into public.shop_shift_alerts (plan_id, user_id, day, kind) values (r.plan_id, r.user_id, r.work_date, 'open') on conflict do nothing;
      get diagnostics v_ins = row_count;
      if v_ins > 0 then
        perform public.biz_alert(r.shop_id, r.user_id, 'Shift ' || r.plan_name || ' sudah selesai?', 'Jangan lupa tekan Selesai shift' || case when r.opening_cash is not null then ' dan hitung uang laci' else '' end || ' di ' || r.shop_name || '. Terima kasih kerja kerasnya hari ini!', '/shift');
        v_n := v_n + 1;
      end if;
    end if;
  end loop;
  delete from public.shop_shift_alerts where day < current_date - 14;
  return v_n;
end $$;
revoke execute on function public.shop_shift_tick() from public, anon, authenticated;
grant execute on function public.shop_shift_tick() to service_role;

-- =====================================================================
-- 10. Jam shift ikut saran gaji
-- =====================================================================
drop function if exists public.payroll_suggest(uuid, text);
create or replace function public.payroll_suggest(p_shop uuid, p_period text)
returns table (staff_id uuid, work_minutes int, tasks_done int, talangan bigint, shift_minutes int, shift_count int, shift_late int)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shops; v_from timestamptz; v_to timestamptz; v_book uuid;
begin
  if not public.payroll_ok(p_shop) or p_period !~ '^\d{4}-(0[1-9]|1[0-2])$' then return; end if;
  select * into s from public.shops where id = p_shop;
  v_from := (p_period || '-01 00:00:00+07')::timestamptz;
  v_to := v_from + interval '1 month';
  select k.book_id into v_book from public.fin_pockets k where k.id = s.pocket_id;
  return query
    select st.id,
      coalesce((select sum(extract(epoch from (least(coalesce(t.ended_at, now()), v_to) - greatest(t.started_at, v_from))) / 60)::int
        from public.ws_time_logs t where s.workspace_id is not null and t.workspace_id = s.workspace_id and t.user_id = st.user_id
          and t.started_at < v_to and coalesce(t.ended_at, now()) > v_from), 0),
      coalesce((select count(*)::int from public.ws_tasks k where s.workspace_id is not null and k.workspace_id = s.workspace_id
          and k.assignee_id = st.user_id and k.status = 'done' and k.done_at >= v_from and k.done_at < v_to), 0),
      coalesce((select sum(case when a.kind = 'lend' then a.amount else -a.amount end)::bigint
        from public.fin_advances a where v_book is not null and a.book_id = v_book and a.user_id = st.user_id), 0),
      coalesce(h.mins, 0), coalesce(h.n, 0), coalesce(h.late, 0)
    from public.payroll_staff st
    left join lateral (
      select (sum(extract(epoch from (x.ended_at - x.started_at))) / 60)::int as mins, count(distinct (x.work_date, x.plan_name))::int as n, (count(*) filter (where x.late_min >= 10))::int as late
      from public.shop_shifts x where x.shop_id = p_shop and x.user_id = st.user_id and x.ended_at is not null and to_char(x.work_date, 'YYYY-MM') = p_period) h on true
    where st.shop_id = p_shop and st.active and st.user_id is not null;
end $$;
revoke execute on function public.payroll_suggest(uuid, text) from public, anon;
grant execute on function public.payroll_suggest(uuid, text) to authenticated;
