-- =====================================================================
-- 132 · Utang & piutang untuk buku usaha, keluarga, dan kas (25 Des 2026)
--
--   1. fin_book_debts + fin_book_debt_pays: yang harus dibayar (supplier, sewa, pinjaman) dan yang harus diterima
--      (pelanggan, iuran, kasbon karyawan) per buku. Terpisah dari catatan pribadi (fin_assets).
--   2. Biaya dan pemasukan dihitung SEKALI, yaitu saat uangnya benar-benar dibayar atau diterima.
--      Menghapus catatan pembayaran di Riwayat otomatis mengembalikan sisa utangnya.
--   3. Terhubung ke Bisnisku: belanja stok & bahan "Bayar nanti", Kasir & pesanan "Bayar nanti / DP",
--      gaji yang belum dibayar, dan kasbon karyawan yang dipotong lewat slip gaji.
--   4. Batas paket: fitur fin_book_debts (Gratis 2 aktif, Plus & Pro AI tanpa batas).
--
-- Butuh SQL 029, 034, 070, 071, 098, 099, 107, 108, 126. Tidak mengubah catatan atau saldo yang sudah ada.
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run. Aman dijalankan ulang.
-- =====================================================================

-- =====================================================================
-- 1. Tabel
-- =====================================================================
create table if not exists public.fin_book_debts (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.fin_books (id) on delete cascade,
  shop_id uuid references public.shops (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  side text not null check (side in ('owe', 'lend')),
  -- expense = biaya yang belum dibayar · income = pemasukan yang belum diterima · loan = uang pinjaman (bukan biaya/pemasukan)
  kind text not null check (kind in ('expense', 'income', 'loan')),
  name text not null check (char_length(name) between 1 and 80),
  party_type text not null default 'lainnya' check (char_length(party_type) <= 20),
  party_name text check (party_name is null or char_length(party_name) <= 60),
  party_wa text check (party_wa is null or party_wa ~ '^\+?\d{6,18}$'),
  category text not null default 'lain' check (char_length(category) between 1 and 40),
  amount bigint not null check (amount > 0 and amount < 100000000000),
  paid bigint not null default 0,
  status text not null default 'active' check (status in ('active', 'done')),
  start_date date not null default (now() at time zone 'Asia/Jakarta')::date,
  due_date date,
  due_day int check (due_day is null or due_day between 1 and 31),
  installment bigint check (installment is null or installment > 0),
  tenor int check (tenor is null or tenor between 1 and 480),
  paid_before int not null default 0 check (paid_before between 0 and 480),
  paid_count int not null default 0,
  last_pay date,
  source text not null default 'manual' check (char_length(source) <= 20),
  order_id uuid references public.shop_orders (id) on delete set null,
  staff_id uuid references public.payroll_staff (id) on delete set null,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check ((side = 'owe' and kind in ('expense', 'loan')) or (side = 'lend' and kind in ('income', 'loan')))
);
create index if not exists fin_book_debts_book_idx on public.fin_book_debts (book_id, status);
create index if not exists fin_book_debts_shop_idx on public.fin_book_debts (shop_id) where shop_id is not null;
create index if not exists fin_book_debts_staff_idx on public.fin_book_debts (staff_id) where staff_id is not null;
create unique index if not exists fin_book_debts_order_uq on public.fin_book_debts (order_id) where order_id is not null;

create table if not exists public.fin_book_debt_pays (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.fin_book_debts (id) on delete cascade,
  book_id uuid references public.fin_books (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  -- pay = dibayar · adjust = sisa disesuaikan (boleh minus), tanpa uang berpindah
  kind text not null default 'pay' check (kind in ('pay', 'adjust')),
  amount bigint not null check (amount <> 0 and (kind = 'adjust' or amount > 0)),
  pay_date date not null default (now() at time zone 'Asia/Jakarta')::date,
  tx_id uuid references public.fin_transactions (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists fin_book_debt_pays_debt_idx on public.fin_book_debt_pays (debt_id, pay_date);
create index if not exists fin_book_debt_pays_tx_idx on public.fin_book_debt_pays (tx_id) where tx_id is not null;

alter table public.fin_book_debts enable row level security;
alter table public.fin_book_debt_pays enable row level security;

-- Pemilik & pengelola buku melihat semuanya. Operator kasir hanya melihat tagihan pelanggan dari pesanan tokonya.
drop policy if exists fin_book_debts_select on public.fin_book_debts;
create policy fin_book_debts_select on public.fin_book_debts for select using (
  public.fin_book_role(book_id) in ('owner', 'manager')
  or (order_id is not null and shop_id is not null and public.shop_can(shop_id, 'kasir'))
);
drop policy if exists fin_book_debts_insert on public.fin_book_debts;
create policy fin_book_debts_insert on public.fin_book_debts for insert with check (public.fin_book_role(book_id) in ('owner', 'manager'));
drop policy if exists fin_book_debts_update on public.fin_book_debts;
create policy fin_book_debts_update on public.fin_book_debts for update
  using (public.fin_book_role(book_id) in ('owner', 'manager')) with check (public.fin_book_role(book_id) in ('owner', 'manager'));
drop policy if exists fin_book_debts_delete on public.fin_book_debts;
create policy fin_book_debts_delete on public.fin_book_debts for delete using (public.fin_book_role(book_id) in ('owner', 'manager'));

drop policy if exists fin_book_debt_pays_select on public.fin_book_debt_pays;
create policy fin_book_debt_pays_select on public.fin_book_debt_pays for select using (exists (select 1 from public.fin_book_debts d where d.id = debt_id));
drop policy if exists fin_book_debt_pays_insert on public.fin_book_debt_pays;
create policy fin_book_debt_pays_insert on public.fin_book_debt_pays for insert
  with check (exists (select 1 from public.fin_book_debts d where d.id = debt_id and public.fin_book_role(d.book_id) in ('owner', 'manager')));

revoke all on public.fin_book_debts, public.fin_book_debt_pays from anon, authenticated;
grant select, insert, delete on public.fin_book_debts to authenticated;
-- Jumlah, sisa, dan status tidak bisa diubah langsung: selalu dihitung dari catatan pembayarannya.
grant update (name, party_type, party_name, party_wa, category, due_date, due_day, installment, tenor, note) on public.fin_book_debts to authenticated;
grant select, insert on public.fin_book_debt_pays to authenticated;
grant all on public.fin_book_debts, public.fin_book_debt_pays to service_role;

-- =====================================================================
-- 2. Sisa utang selalu dihitung dari pembayarannya
-- =====================================================================
create or replace function public.fin_book_debt_calc(p_debt uuid) returns void
language sql security definer set search_path = '' as $$
  update public.fin_book_debts d set
    paid = x.total,
    paid_count = least(d.paid_before + x.n, coalesce(d.tenor, 100000)),
    last_pay = x.last,
    status = case when x.total >= d.amount then 'done' else 'active' end
  from (select coalesce(sum(p.amount), 0)::bigint as total, count(*) filter (where p.kind = 'pay')::int as n, max(p.pay_date) filter (where p.kind = 'pay') as last from public.fin_book_debt_pays p where p.debt_id = p_debt) x
  where d.id = p_debt;
$$;
revoke execute on function public.fin_book_debt_calc(uuid) from public, anon, authenticated;

create or replace function public.fin_book_debt_pays_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then perform public.fin_book_debt_calc(old.debt_id); end if;
  if tg_op <> 'DELETE' then perform public.fin_book_debt_calc(new.debt_id); end if;
  return null;
end $$;
drop trigger if exists fin_book_debt_pays_sync on public.fin_book_debt_pays;
create trigger fin_book_debt_pays_sync after insert or update or delete on public.fin_book_debt_pays for each row execute function public.fin_book_debt_pays_sync();

-- Nominal pembayaran diubah dari Riwayat: sisa utang ikut berubah.
create or replace function public.fin_book_debt_tx_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.amount is distinct from old.amount or new.tx_date is distinct from old.tx_date then
    update public.fin_book_debt_pays p set amount = new.amount, pay_date = new.tx_date
    where p.tx_id = new.id and p.kind = 'pay' and (select count(*) from public.fin_book_debt_pays q where q.tx_id = new.id) = 1;
  end if;
  return null;
end $$;
drop trigger if exists fin_book_debt_tx_sync on public.fin_transactions;
create trigger fin_book_debt_tx_sync after update of amount, tx_date on public.fin_transactions for each row execute function public.fin_book_debt_tx_sync();

-- =====================================================================
-- 3. Batas paket (dihitung untuk pemilik buku) + baris di Admin > Paket
-- =====================================================================
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('fin_book_debts', 'Utang & piutang usaha',
  'Catat supplier, sewa, dan pinjaman yang belum dibayar, serta pelanggan yang belum melunasi. Dihitung per pemilik buku, yang masih berjalan saja.',
  2, null, null, 'catatan aktif', true, 27)
on conflict (key) do nothing;

create or replace function public.fin_book_debts_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_lim int; v_n int; f public.plan_features;
begin
  -- Angka ini selalu dihitung dari pembayaran, bukan dari isian aplikasi.
  new.paid := 0; new.paid_count := new.paid_before; new.last_pay := null; new.status := 'active';
  if auth.uid() is not null then new.created_by := auth.uid(); end if;
  if new.shop_id is not null and public.shop_owner(new.shop_id) is distinct from (select owner_id from public.fin_books where id = new.book_id) then new.shop_id := null; end if;
  if new.shop_id is null then new.order_id := null; new.staff_id := null; end if;
  if new.staff_id is not null and not exists (select 1 from public.payroll_staff s where s.id = new.staff_id and s.shop_id = new.shop_id) then new.staff_id := null; end if;
  if new.order_id is not null and not exists (select 1 from public.shop_orders o where o.id = new.order_id and o.shop_id = new.shop_id) then new.order_id := null; end if;
  if new.tx_id is not null and not exists (select 1 from public.fin_transactions t where t.id = new.tx_id and t.book_id = new.book_id) then new.tx_id := null; end if;
  select owner_id into v_owner from public.fin_books where id = new.book_id;
  if exists (select 1 from public.profiles where id = v_owner and role in ('admin', 'super_admin')) then return new; end if;
  select * into f from public.plan_features where key = 'fin_book_debts';
  if f.key is null or not f.enforced then return new; end if;
  v_lim := case public.member_tier(v_owner) when 'pro' then f.pro_limit when 'plus' then f.plus_limit else f.free_limit end;
  if v_lim is null then return new; end if;
  select count(*) into v_n from public.fin_book_debts d join public.fin_books b on b.id = d.book_id where b.owner_id = v_owner and d.status = 'active';
  if v_n >= v_lim then raise exception 'Paket gratis bisa mencatat % utang/piutang usaha yang masih berjalan. Dengan Plus, catat semuanya.', v_lim; end if;
  return new;
end $$;
drop trigger if exists fin_book_debts_guard on public.fin_book_debts;
create trigger fin_book_debts_guard before insert on public.fin_book_debts for each row execute function public.fin_book_debts_guard();

-- Pembayaran hanya boleh menunjuk catatan uang di buku yang sama.
create or replace function public.fin_book_debt_pays_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then new.created_by := auth.uid(); end if;
  select d.book_id into new.book_id from public.fin_book_debts d where d.id = new.debt_id;
  if new.tx_id is not null and not exists (select 1 from public.fin_transactions t where t.id = new.tx_id and t.book_id = new.book_id) then new.tx_id := null; end if;
  return new;
end $$;
drop trigger if exists fin_book_debt_pays_guard on public.fin_book_debt_pays;
create trigger fin_book_debt_pays_guard before insert on public.fin_book_debt_pays for each row execute function public.fin_book_debt_pays_guard();

-- =====================================================================
-- 4. Fungsi dalam (tidak bisa dipanggil langsung dari aplikasi)
-- =====================================================================
-- Catat uang ke satu kantong buku. Hak aksesnya sudah dicek pemanggil.
create or replace function public.fin_book_tx(p_pocket uuid, p_kind text, p_amount bigint, p_category text, p_note text, p_date date, p_source text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_wallet text; v uuid;
begin
  select k.wallet into v_wallet from public.fin_pockets k where k.id = p_pocket and not k.archived;
  if v_wallet is null then raise exception 'Kantong tidak ditemukan'; end if;
  perform set_config('eclub.ws_fin_pocket', p_pocket::text, true);
  insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
  values (v_wallet, p_kind, p_amount, p_category, left(p_note, 200), p_pocket, p_source, coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date))
  returning id into v;
  perform set_config('eclub.ws_fin_pocket', '', true);
  return v;
end $$;
revoke execute on function public.fin_book_tx(uuid, text, bigint, text, text, date, text) from public, anon, authenticated;

-- Kategori catatan uang saat utang dibayar / piutang diterima.
create or replace function public.fin_book_debt_cat(p_side text, p_kind text, p_category text) returns text
language sql immutable set search_path = '' as $$
  select case when p_kind <> 'loan' then p_category when p_side = 'owe' then 'utang_bayar' else 'piutang_terima' end;
$$;

-- Buku tempat uang bisnis dicatat: buku kantong bisnis, atau buku usaha tertua milik pemiliknya.
create or replace function public.shop_book(p_shop uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select b.id from public.shops s join public.fin_pockets k on k.id = s.pocket_id and not k.archived join public.fin_books b on b.id = k.book_id and not b.archived and b.owner_id = s.owner_id where s.id = p_shop),
    (select b.id from public.shops s join public.fin_books b on b.owner_id = s.owner_id and b.kind = 'business' and not b.archived where s.id = p_shop order by b.created_at limit 1));
$$;
revoke execute on function public.shop_book(uuid) from public, anon, authenticated;

-- Buku bisnis untuk pemilik & pengelolanya (dipakai tombol di Bisnisku).
create or replace function public.shop_debt_book(p_shop uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select b from public.shop_book(p_shop) b where public.fin_book_role(b) in ('owner', 'manager');
$$;
revoke execute on function public.shop_debt_book(uuid) from public, anon;
grant execute on function public.shop_debt_book(uuid) to authenticated;

-- =====================================================================
-- 5. Catat, bayar, dan sesuaikan
-- =====================================================================
-- p = { book, side, kind, name, party_type, party_name, party_wa, category, amount, start_date, due_date, due_day, installment, tenor, paid_before, staff, note, pocket }
--   pocket diisi: uang pinjamannya baru diterima / baru diberikan (hanya untuk kind = loan).
create or replace function public.fin_debt_add(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_book uuid := (p ->> 'book')::uuid; v_tx uuid; v_pocket uuid := nullif(p ->> 'pocket', '')::uuid; v_amount bigint := (p ->> 'amount')::bigint;
  v_side text := p ->> 'side'; v_kind text := p ->> 'kind'; v_shop uuid; v_staff uuid := nullif(p ->> 'staff', '')::uuid; v_day date := coalesce(nullif(p ->> 'start_date', '')::date, (now() at time zone 'Asia/Jakarta')::date);
begin
  if coalesce(public.fin_book_role(v_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik atau pengelola buku yang bisa mencatat utang dan piutang'; end if;
  if coalesce(v_amount, 0) <= 0 then raise exception 'Isi jumlahnya dulu'; end if;
  if v_staff is not null then
    select s.shop_id into v_shop from public.payroll_staff s where s.id = v_staff and public.shop_book(s.shop_id) = v_book;
    if v_shop is null then raise exception 'Karyawan tidak ditemukan di bisnis ini'; end if;
  end if;
  if v_pocket is not null then
    if v_kind <> 'loan' then raise exception 'Kantong hanya untuk uang pinjaman'; end if;
    if not exists (select 1 from public.fin_pockets k where k.id = v_pocket and k.book_id = v_book and not k.archived) then raise exception 'Pilih kantong dari buku ini'; end if;
    v_tx := public.fin_book_tx(v_pocket, case when v_side = 'owe' then 'in' else 'out' end, v_amount, case when v_side = 'owe' then 'utang_masuk' else 'piutang_beri' end, p ->> 'name', v_day, 'utang');
  end if;
  insert into public.fin_book_debts (book_id, shop_id, side, kind, name, party_type, party_name, party_wa, category, amount, start_date, due_date, due_day, installment, tenor, paid_before, staff_id, tx_id, note)
  values (v_book, v_shop, v_side, v_kind, left(p ->> 'name', 80), coalesce(nullif(p ->> 'party_type', ''), 'lainnya'), left(nullif(p ->> 'party_name', ''), 60), nullif(p ->> 'party_wa', ''),
    case when v_kind = 'loan' then 'pinjaman' else coalesce(nullif(p ->> 'category', ''), 'lain') end, v_amount, v_day,
    nullif(p ->> 'due_date', '')::date, nullif(p ->> 'due_day', '')::int, nullif(p ->> 'installment', '')::bigint, nullif(p ->> 'tenor', '')::int, coalesce(nullif(p ->> 'paid_before', '')::int, 0), v_staff, v_tx, left(nullif(p ->> 'note', ''), 300))
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.fin_debt_add(jsonb) from public, anon;
grant execute on function public.fin_debt_add(jsonb) to authenticated;

-- Bayar utang / terima piutang. p_pocket: kantong buku ini, atau kantong pribadi pembayar
--   (utang jadi talangan, piutang jadi uang usaha di kantong pribadi: dicatat otomatis lewat SQL 034/071).
-- Operator kasir boleh menerima pelunasan pesanan; uangnya selalu masuk kantong bisnis (p_pocket diabaikan).
create or replace function public.fin_debt_pay(p_debt uuid, p_pocket uuid, p_amount bigint, p_fee bigint default 0, p_date date default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare d public.fin_book_debts; v_boss boolean; v_book uuid; v_owner uuid; v_any uuid; v_tx uuid; v_cat text; v_fee bigint := greatest(0, coalesce(p_fee, 0)); v_pocket uuid := p_pocket; v_kind text; v_note text;
begin
  select * into d from public.fin_book_debts where id = p_debt for update;
  if d.id is null then raise exception 'Catatan tidak ditemukan'; end if;
  v_boss := coalesce(public.fin_book_role(d.book_id), '') in ('owner', 'manager');
  if not v_boss then
    if d.order_id is null or d.shop_id is null or not public.shop_work_ok(d.shop_id, 'kasir') then raise exception 'Catatan tidak ditemukan'; end if;
    select k.id into v_pocket from public.shops s join public.fin_pockets k on k.id = s.pocket_id and k.book_id = d.book_id and not k.archived where s.id = d.shop_id;
    if v_pocket is null then raise exception 'Pemilik belum memilih kantong bisnis di Pengaturan toko'; end if;
    v_fee := 0;
  end if;
  if d.status = 'done' then raise exception 'Catatan ini sudah lunas'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  if p_amount > d.amount - d.paid then raise exception 'Sisanya hanya Rp%. Isi paling banyak sebesar itu.', replace(to_char(d.amount - d.paid, 'FM999,999,999,999'), ',', '.'); end if;
  v_cat := public.fin_book_debt_cat(d.side, d.kind, d.category);
  v_kind := case when d.side = 'owe' then 'out' else 'in' end;
  v_note := left(case when d.side = 'owe' then 'Bayar: ' else 'Pelunasan: ' end || d.name || case when d.party_name is not null and position(lower(d.party_name) in lower(d.name)) = 0 then ' · ' || d.party_name else '' end, 200);
  select k.book_id, k.user_id into v_book, v_owner from public.fin_pockets k where k.id = v_pocket and not k.archived;
  if not found then raise exception 'Pilih kantongnya dulu'; end if;
  if v_book = d.book_id then
    v_tx := public.fin_book_tx(v_pocket, v_kind, p_amount, v_cat, v_note, p_date, 'utang');
  elsif v_book is null and v_owner = auth.uid() then
    select k.id into v_any from public.fin_pockets k where k.book_id = d.book_id and not k.archived order by k.created_at limit 1;
    if v_any is null then raise exception 'Buku ini belum punya kantong'; end if;
    if d.side = 'owe' then v_tx := public.fin_advance_pay(v_pocket, v_any, p_amount, v_cat, v_note, p_date, 'utang');
    else v_tx := public.fin_hold_receive(v_pocket, v_any, p_amount, v_cat, v_note, p_date, 'utang'); end if;
  else
    raise exception 'Pilih kantong dari buku ini atau kantong pribadi Anda';
  end if;
  insert into public.fin_book_debt_pays (debt_id, kind, amount, pay_date, tx_id) values (d.id, 'pay', p_amount, coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date), v_tx);
  -- Bunga / denda = biaya, dicatat terpisah dan tidak mengurangi pokok.
  if v_fee > 0 and d.side = 'owe' then
    v_cat := (select case b.kind when 'business' then 'biaya_bank' when 'fund' then 'biaya_admin' else 'cicilan' end from public.fin_books b where b.id = d.book_id);
    if v_book = d.book_id then perform public.fin_book_tx(v_pocket, 'out', v_fee, v_cat, 'Bunga/denda ' || d.name, p_date, 'utang');
    else perform public.fin_advance_pay(v_pocket, v_any, v_fee, v_cat, 'Bunga/denda ' || d.name, p_date, 'utang'); end if;
  end if;
  return d.amount - d.paid - p_amount;
end $$;
revoke execute on function public.fin_debt_pay(uuid, uuid, bigint, bigint, date) from public, anon;
grant execute on function public.fin_debt_pay(uuid, uuid, bigint, bigint, date) to authenticated;

-- Ubah sisa (dapat potongan, salah catat, atau diikhlaskan). Tidak ada uang yang berpindah.
create or replace function public.fin_debt_set_left(p_debt uuid, p_left bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.fin_book_debts; v bigint;
begin
  select * into d from public.fin_book_debts where id = p_debt for update;
  if d.id is null or coalesce(public.fin_book_role(d.book_id), '') not in ('owner', 'manager') then raise exception 'Catatan tidak ditemukan'; end if;
  if p_left is null or p_left < 0 then raise exception 'Isi sisanya dulu'; end if;
  v := d.amount - d.paid - p_left;
  -- Sisa lebih besar dari jumlah awal: jumlah utangnya yang bertambah.
  if d.paid + v < 0 then
    update public.fin_book_debts set amount = p_left + d.paid where id = d.id;
    perform public.fin_book_debt_calc(d.id);
  elsif v <> 0 then
    insert into public.fin_book_debt_pays (debt_id, kind, amount) values (d.id, 'adjust', v);
  end if;
end $$;
revoke execute on function public.fin_debt_set_left(uuid, bigint) from public, anon;
grant execute on function public.fin_debt_set_left(uuid, bigint) to authenticated;

-- Pinjaman usaha lama (kategori "Pinjaman usaha" di Catat) dijadikan catatan utang supaya bisa diberi jatuh tempo.
--   Saldo kantong tidak berubah; hanya kategorinya yang jadi terhubung ke catatan utang.
create or replace function public.fin_debt_from_loans(p_book uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_in bigint; v_out bigint; v_first date; v_id uuid;
begin
  if coalesce(public.fin_book_role(p_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik atau pengelola buku'; end if;
  perform 1 from public.fin_books where id = p_book for update;
  select coalesce(sum(amount) filter (where category = 'pinjaman_masuk'), 0), coalesce(sum(amount) filter (where category = 'bayar_pinjaman'), 0), min(tx_date) filter (where category = 'pinjaman_masuk')
    into v_in, v_out, v_first from public.fin_transactions where book_id = p_book and category in ('pinjaman_masuk', 'bayar_pinjaman');
  if v_in - v_out <= 0 then raise exception 'Tidak ada pinjaman usaha yang masih berjalan'; end if;
  insert into public.fin_book_debts (book_id, side, kind, name, party_type, category, amount, start_date) values (p_book, 'owe', 'loan', 'Pinjaman usaha', 'bank', 'pinjaman', v_in, v_first) returning id into v_id;
  insert into public.fin_book_debt_pays (debt_id, kind, amount, pay_date, tx_id)
    select v_id, 'pay', amount, tx_date, id from public.fin_transactions where book_id = p_book and category = 'bayar_pinjaman';
  update public.fin_transactions set category = case category when 'pinjaman_masuk' then 'utang_masuk' else 'utang_bayar' end where book_id = p_book and category in ('pinjaman_masuk', 'bayar_pinjaman');
  return v_id;
end $$;
revoke execute on function public.fin_debt_from_loans(uuid) from public, anon;
grant execute on function public.fin_debt_from_loans(uuid) to authenticated;

-- =====================================================================
-- 6. Belanja stok & bahan: bayar sekarang, bayar nanti, atau DP
-- =====================================================================
-- p_items = [{id, qty, cost}] produk · p_materials = [{id, qty, total}] bahan
-- p_pay = { mode: 'now' | 'later' | 'none', pocket, supplier, wa, due, down, date }
create or replace function public.shop_buy(p_shop uuid, p_items jsonb, p_materials jsonb, p_note text, p_pay jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.shops; m public.shop_materials; it jsonb; q numeric; t bigint; v_total bigint := 0; v_ids uuid[] := '{}'; v_names text := ''; v_mode text := coalesce(p_pay ->> 'mode', 'none');
  v_owner boolean; v_pocket uuid := nullif(p_pay ->> 'pocket', '')::uuid; v_down bigint := greatest(0, coalesce((p_pay ->> 'down')::bigint, 0)); v_date date := nullif(p_pay ->> 'date', '')::date;
  v_book uuid; v_pbook uuid; v_wallet text; v_tx uuid; v_debt uuid; v_sup text := left(nullif(btrim(coalesce(p_pay ->> 'supplier', '')), ''), 60); v_label text;
begin
  select * into s from public.shops where id = p_shop;
  if s.id is null or not public.shop_work_ok(p_shop, 'stok') then raise exception 'Tidak punya akses stok bisnis ini'; end if;
  v_owner := s.owner_id = auth.uid();
  if jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 0 then
    select x.total, x.move_ids into v_total, v_ids from public.shop_stock_in(p_shop, p_items, 'buy', p_note) x;
    select string_agg(public.biz_qty((i ->> 'qty')::numeric) || 'x ' || p.name, ', ') into v_names from jsonb_array_elements(p_items) i join public.shop_products p on p.id = (i ->> 'id')::uuid and p.shop_id = s.id;
  end if;
  if jsonb_typeof(p_materials) = 'array' then
    for it in select * from jsonb_array_elements(p_materials) loop
      select * into m from public.shop_materials where id = (it ->> 'id')::uuid and shop_id = s.id for update;
      q := coalesce((it ->> 'qty')::numeric, 0); t := greatest(0, coalesce((it ->> 'total')::bigint, 0));
      if m.id is null or q <= 0 then continue; end if;
      update public.shop_materials set stock = stock + q, track_stock = true, price = case when t > 0 then round(t / q) else price end where id = m.id;
      v_total := v_total + t;
      v_names := concat_ws(', ', nullif(v_names, ''), public.biz_qty(q) || ' ' || m.unit || ' ' || m.name);
    end loop;
  end if;
  if coalesce(v_names, '') = '' then raise exception 'Isi jumlah barang yang dibeli'; end if;
  v_label := left('Belanja stok' || coalesce(' (' || nullif(btrim(coalesce(p_note, '')), '') || ')', '') || ': ' || v_names, 200);
  if v_total <= 0 or v_mode = 'none' then return jsonb_build_object('total', v_total); end if;

  -- Kantong pembayaran: pemilik memilih sendiri, operator selalu kantong bisnis (tanpa melihat saldo).
  if not v_owner then
    select k.id into v_pocket from public.fin_pockets k join public.fin_books b on b.id = k.book_id where k.id = s.pocket_id and not k.archived and not b.archived and b.owner_id = s.owner_id;
  elsif v_pocket is not null and not public.fin_can_pocket(v_pocket) then raise exception 'Kantong tidak ditemukan';
  end if;
  if v_pocket is not null then select book_id, wallet into v_pbook, v_wallet from public.fin_pockets where id = v_pocket and not archived; end if;

  if v_mode = 'now' then
    if v_pocket is null then return jsonb_build_object('total', v_total); end if;
    v_tx := public.fin_book_tx(v_pocket, 'out', v_total, case when v_wallet = 'business' then 'bahan' else 'lain' end, v_label, v_date, 'stok');
    update public.shop_stock_moves set tx_id = v_tx where id = any (v_ids);
    return jsonb_build_object('total', v_total, 'tx', v_tx);
  end if;

  if v_sup is null then raise exception 'Isi nama supplier yang akan dibayar nanti'; end if;
  if v_down >= v_total then raise exception 'Uang muka harus lebih kecil dari total belanja'; end if;
  v_book := public.shop_book(p_shop);
  if v_book is null then raise exception 'Buat buku usaha dulu di Keuangan supaya utangnya bisa dicatat'; end if;
  insert into public.fin_book_debts (book_id, shop_id, side, kind, name, party_type, party_name, party_wa, category, amount, start_date, due_date, source, note)
  values (v_book, s.id, 'owe', 'expense', left('Belanja stok ' || v_sup, 80), 'supplier', v_sup, nullif(regexp_replace(coalesce(p_pay ->> 'wa', ''), '\D', '', 'g'), ''),
    case when (select kind from public.fin_books where id = v_book) = 'business' then 'bahan' else 'lain' end, v_total, coalesce(v_date, (now() at time zone 'Asia/Jakarta')::date), nullif(p_pay ->> 'due', '')::date, 'stok', left(v_label, 300))
  returning id into v_debt;
  if v_down > 0 then
    if v_pocket is null or v_pbook is distinct from v_book then raise exception 'Pilih kantong buku usaha untuk uang muka'; end if;
    v_tx := public.fin_book_tx(v_pocket, 'out', v_down, 'bahan', 'Uang muka: ' || v_label, v_date, 'stok');
    insert into public.fin_book_debt_pays (debt_id, amount, pay_date, tx_id) values (v_debt, v_down, coalesce(v_date, (now() at time zone 'Asia/Jakarta')::date), v_tx);
  end if;
  if not v_owner then
    perform public.biz_alert(s.id, s.owner_id, 'Belanja dicatat sebagai utang', v_sup || ': Rp' || replace(to_char(v_total - v_down, 'FM999,999,999,999'), ',', '.') || ' belum dibayar. ' || v_names, '/keuangan/tagihan?b=' || v_book);
  end if;
  return jsonb_build_object('total', v_total, 'debt', v_debt, 'left', v_total - v_down);
end $$;
revoke execute on function public.shop_buy(uuid, jsonb, jsonb, text, jsonb) from public, anon;
grant execute on function public.shop_buy(uuid, jsonb, jsonb, text, jsonb) to authenticated;

-- =====================================================================
-- 7. Kasir & pesanan: pelanggan bayar nanti atau baru DP
-- =====================================================================
create or replace function public.shop_order_credit(p_order uuid, p_down bigint, p_pocket uuid, p_due date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.shop_orders; s public.shops; v_book uuid; v_pocket uuid := p_pocket; v_down bigint := greatest(0, coalesce(p_down, 0)); v_id uuid; v_tx uuid; v_cat text; v_label text;
begin
  select * into o from public.shop_orders where id = p_order for update;
  if o.id is null or not public.shop_work_ok(o.shop_id, 'kasir') then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.tx_id is not null or exists (select 1 from public.fin_book_debts where order_id = o.id) then raise exception 'Uang pesanan ini sudah dicatat'; end if;
  if o.status = 'cancel' then raise exception 'Pesanan ini sudah dibatalkan'; end if;
  if v_down >= o.total then raise exception 'Uang muka harus lebih kecil dari total'; end if;
  select * into s from public.shops where id = o.shop_id;
  v_book := public.shop_book(s.id);
  if s.owner_id = auth.uid() then
    if v_pocket is not null then
      select k.book_id into v_book from public.fin_pockets k join public.fin_books b on b.id = k.book_id where k.id = v_pocket and not k.archived and b.owner_id = s.owner_id;
      if v_book is null then raise exception 'Pilih kantong buku usaha untuk uang muka'; end if;
    end if;
  else
    v_pocket := s.pocket_id;
    if v_down > 0 and not exists (select 1 from public.fin_pockets k where k.id = v_pocket and k.book_id = v_book and not k.archived) then raise exception 'Pemilik belum memilih kantong bisnis di Pengaturan toko'; end if;
  end if;
  if v_book is null then raise exception 'Buat buku usaha dulu di Keuangan supaya piutangnya bisa dicatat'; end if;
  if v_down > 0 and v_pocket is null then raise exception 'Pilih kantong untuk uang muka'; end if;
  v_cat := case when (select kind from public.fin_books where id = v_book) = 'business' then 'penjualan' else 'lain' end;
  v_label := '#' || o.code || ' · ' || o.buyer_name;
  insert into public.fin_book_debts (book_id, shop_id, side, kind, name, party_type, party_name, party_wa, category, amount, due_date, source, order_id)
  values (v_book, s.id, 'lend', 'income', left('Pesanan ' || v_label, 80), 'pelanggan', left(o.buyer_name, 60), nullif(regexp_replace(coalesce(o.buyer_wa, ''), '\D', '', 'g'), ''), v_cat, o.total, p_due, case when o.channel = 'pos' then 'kasir' else 'pesanan' end, o.id)
  returning id into v_id;
  if v_down > 0 then
    v_tx := public.fin_book_tx(v_pocket, 'in', v_down, v_cat, 'Uang muka ' || v_label, null, 'kasir');
    insert into public.fin_book_debt_pays (debt_id, amount, tx_id) values (v_id, v_down, v_tx);
  end if;
  return v_id;
end $$;
revoke execute on function public.shop_order_credit(uuid, bigint, uuid, date) from public, anon;
grant execute on function public.shop_order_credit(uuid, bigint, uuid, date) to authenticated;

-- Pesanan dibatalkan: piutang dan uang yang sudah diterima dari pesanan itu ikut dihapus.
create or replace function public.shop_order_credit_void() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancel' and old.status is distinct from 'cancel' then
    delete from public.fin_transactions t using public.fin_book_debt_pays p, public.fin_book_debts d
      where d.order_id = new.id and p.debt_id = d.id and (t.id = p.tx_id or t.link_id = p.tx_id);
    delete from public.fin_book_debts where order_id = new.id;
  end if;
  return null;
end $$;
drop trigger if exists shop_order_credit_void on public.shop_orders;
create trigger shop_order_credit_void after update of status on public.shop_orders for each row execute function public.shop_order_credit_void();

-- =====================================================================
-- 8. Gaji: tanggal gajian, gaji belum dibayar, dan kasbon
-- =====================================================================
alter table public.payroll_runs add column if not exists due_date date;
drop policy if exists payroll_runs_update_due on public.payroll_runs;
create policy payroll_runs_update_due on public.payroll_runs for update using (public.payroll_ok(shop_id) and status = 'draft') with check (public.payroll_ok(shop_id) and status = 'draft');
-- Hanya tanggal gajian yang bisa diubah langsung; status dan total tetap lewat payroll_pay.
grant update (due_date) on public.payroll_runs to authenticated;

-- Gaji yang sudah dihitung tapi belum dibayar, per buku. Tidak disalin jadi catatan utang, jadi tidak pernah dobel.
create or replace function public.payroll_unpaid() returns table (run_id uuid, shop_id uuid, shop_name text, book_id uuid, period text, total bigint, people int, due_date date)
language sql stable security definer set search_path = '' as $$
  select r.id, s.id, s.name, b.id, r.period, x.total, x.n, r.due_date
  from public.payroll_runs r
  join public.shops s on s.id = r.shop_id
  join lateral (select coalesce(sum(greatest(p.net, 0)), 0)::bigint as total, count(*)::int as n from public.payroll_slips p where p.run_id = r.id) x on x.total > 0
  join lateral (select public.shop_book(s.id) as id) b on b.id is not null
  where r.status = 'draft' and b.id in (select m.book_id from public.fin_book_members m where m.user_id = auth.uid() and m.status = 'active' and m.role in ('owner', 'manager'))
  order by r.period;
$$;
revoke execute on function public.payroll_unpaid() from public, anon;
grant execute on function public.payroll_unpaid() to authenticated;

-- Sisa kasbon per karyawan, untuk yang menyiapkan gaji.
create or replace function public.payroll_kasbon(p_shop uuid) returns table (staff_id uuid, left_amount bigint)
language sql stable security definer set search_path = '' as $$
  select d.staff_id, sum(d.amount - d.paid)::bigint from public.fin_book_debts d
  where d.shop_id = p_shop and d.staff_id is not null and d.side = 'lend' and d.kind = 'loan' and d.status = 'active' and public.payroll_ok(p_shop)
  group by d.staff_id;
$$;
revoke execute on function public.payroll_kasbon(uuid) from public, anon;
grant execute on function public.payroll_kasbon(uuid) to authenticated;

-- Kasbon yang dipotong di satu periode gaji: paling banyak sebesar sisa kasbonnya.
create or replace function public.payroll_kasbon_cut(p_run uuid) returns table (staff_id uuid, cut bigint)
language sql stable security definer set search_path = '' as $$
  select w.sid, least(w.asked, coalesce((select sum(d.amount - d.paid) from public.fin_book_debts d where d.staff_id = w.sid and d.side = 'lend' and d.kind = 'loan' and d.status = 'active'), 0))::bigint
  from (
    select p.staff_id as sid, sum((select coalesce(sum((l ->> 'amount')::numeric), 0) from jsonb_array_elements(p.lines) l where l ->> 'kind' = 'deduct' and lower(btrim(l ->> 'label')) = 'kasbon')) as asked
    from public.payroll_slips p where p.run_id = p_run and p.staff_id is not null group by p.staff_id
  ) w where w.asked > 0;
$$;
revoke execute on function public.payroll_kasbon_cut(uuid) from public, anon, authenticated;

-- Versi baru dari SQL 126: ditambah potongan kasbon (gaji dicatat penuh, kasbonnya masuk sebagai piutang dibayar).
create or replace function public.payroll_pay(p_run uuid, p_pocket uuid, p_date date) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare r public.payroll_runs; s public.shops; v_total bigint; v_n int; v_wallet text; v_pname text; v_tx uuid; v_users uuid[]; v_book uuid; v_pbook uuid; v_adv bigint := 0; v_txa uuid; q record;
  v_kas bigint := 0; v_txk uuid; c record; d record; v_left bigint; v_day date := coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date);
begin
  select * into r from public.payroll_runs where id = p_run for update;
  if r.id is null then raise exception 'Data gaji tidak ditemukan'; end if;
  select * into s from public.shops where id = r.shop_id;
  if s.owner_id <> auth.uid() then raise exception 'Hanya pemilik bisnis yang bisa membayar gaji'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Penggajian khusus Plus & Pro AI'; end if;
  if r.status = 'paid' then raise exception 'Gaji bulan ini sudah dibayar'; end if;
  select coalesce(sum(net), 0), count(*) into v_total, v_n from public.payroll_slips where run_id = r.id;
  if v_n = 0 then raise exception 'Belum ada slip gaji'; end if;
  if v_total < 0 then raise exception 'Total gaji tidak boleh minus. Periksa potongan.'; end if;
  select k.book_id into v_book from public.fin_pockets k where k.id = s.pocket_id;
  if p_pocket is not null then
    select k.wallet, k.name, k.book_id into v_wallet, v_pname, v_pbook from public.fin_pockets k left join public.fin_books b on b.id = k.book_id
    where k.id = p_pocket and not k.archived and ((k.book_id is null and k.user_id = auth.uid()) or b.owner_id = auth.uid());
    if v_wallet is null then raise exception 'Kantong tidak ditemukan'; end if;
    -- Kasbon hanya dicatat sebagai uang bila gajinya dibayar dari buku tempat kasbon itu dicatat.
    if v_pbook is not null and not exists (
      select 1 from public.payroll_kasbon_cut(r.id) x join public.fin_book_debts b on b.staff_id = x.staff_id and b.status = 'active' and b.side = 'lend' and b.kind = 'loan' where x.cut > 0 and b.book_id <> v_pbook
    ) then select coalesce(sum(x.cut), 0) into v_kas from public.payroll_kasbon_cut(r.id) x; end if;
  end if;
  if p_pocket is not null and v_total + v_kas > 0 then
    -- "Ganti talangan" di slip = melunasi utang usaha ke karyawan. Biayanya sudah tercatat saat ditalangi, jadi bukan biaya gaji lagi.
    if v_book is not null and v_pbook = v_book then
      select coalesce(sum(x.paid), 0) into v_adv from public.payroll_advance_paid(r.id, v_book) x;
      if v_adv > v_total then raise exception 'Ada slip yang minus. Periksa potongannya dulu.'; end if;
      if v_adv > 0 then
        insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
        values (v_wallet, 'out', v_adv, 'talangan_ganti', left('Ganti talangan lewat gaji ' || r.period || ' · ' || s.name, 200), p_pocket, 'gaji', v_day)
        returning id into v_txa;
      end if;
    end if;
    if v_total + v_kas > v_adv then
    insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
    values (v_wallet, 'out', v_total + v_kas - v_adv, case when v_wallet = 'business' then 'gaji_karyawan' else 'lain' end,
      left('Gaji ' || r.period || ' · ' || s.name || ' (' || v_n || ' orang)' || case when v_kas > 0 then ', sebelum dipotong kasbon' else '' end, 200), p_pocket, 'gaji', v_day)
    returning id into v_tx;
    end if;
    if v_kas > 0 then
      insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
      values (v_wallet, 'in', v_kas, 'piutang_terima', left('Kasbon dipotong lewat gaji ' || r.period || ' · ' || s.name, 200), p_pocket, 'gaji', v_day)
      returning id into v_txk;
    end if;
  end if;
  -- Sisa kasbon berkurang, mulai dari yang paling lama.
  for c in select x.staff_id, x.cut from public.payroll_kasbon_cut(r.id) x where x.cut > 0 loop
    v_left := c.cut;
    for d in select b.id, b.amount - b.paid as sisa from public.fin_book_debts b where b.staff_id = c.staff_id and b.side = 'lend' and b.kind = 'loan' and b.status = 'active' order by b.start_date, b.created_at loop
      exit when v_left <= 0;
      insert into public.fin_book_debt_pays (debt_id, kind, amount, pay_date, tx_id) values (d.id, case when v_txk is null then 'adjust' else 'pay' end, least(v_left, d.sisa), v_day, v_txk);
      v_left := v_left - least(v_left, d.sisa);
    end loop;
  end loop;
  -- Utang talangan karyawan berkurang. Hapus catatan "Ganti talangan" = utangnya kembali (tx_id cascade).
  if v_book is not null then
    for q in select x.user_id, x.paid from public.payroll_advance_paid(r.id, v_book) x where x.paid > 0 loop
      insert into public.fin_advances (user_id, book_id, kind, amount, tx_id) values (q.user_id, v_book, 'repay', q.paid, v_txa);
    end loop;
  end if;
  update public.payroll_runs set status = 'paid', total = v_total, tx_id = coalesce(v_tx, v_txa), pocket_name = v_pname, paid_at = now() where id = r.id;
  select array_agg(distinct user_id) into v_users from public.payroll_slips where run_id = r.id and user_id is not null;
  insert into public.notifications (user_id, title, body, url)
  select distinct user_id, 'Slip gaji ' || r.period || ' sudah terbit', 'Dari ' || s.name || '. Terima kasih atas kerja kerasnya!', '/profile/slip-gaji'
  from public.payroll_slips where run_id = r.id and user_id is not null;
  return coalesce(v_users, '{}');
end $$;
revoke execute on function public.payroll_pay(uuid, uuid, date) from public, anon;
grant execute on function public.payroll_pay(uuid, uuid, date) to authenticated;

-- =====================================================================
-- 9. Pengingat bertahap untuk pemilik & pengelola buku (pemilik buku Plus / Pro AI)
--    Sore: H-3 dan H-1. Pagi: hari H, lalu 1, 3, dan 7 hari setelah lewat. Dikirim lewat lonceng + kotak keluar (HP, WhatsApp, email).
-- =====================================================================
create or replace function public.fin_book_debt_reminders(p_offsets int[]) returns int
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Jakarta')::date; r record; u uuid; n int := 0; v_when text; v_title text; v_body text; v_rp text; v_ch text[];
begin
  for r in
    select d.book_id, d.name, d.party_name, d.side, least(coalesce(d.installment, d.amount - d.paid), d.amount - d.paid) as due_amount, o.off, null::text as period, b.name as book_name, b.owner_id, '/keuangan/tagihan?b=' || b.id as url
    from public.fin_book_debts d join public.fin_books b on b.id = d.book_id and not b.archived cross join unnest(p_offsets) as o(off)
    where d.status = 'active' and public.fin_owner_plus(b.id)
      and case when d.due_day is null then d.due_date = today + o.off
        else o.off >= 0 and extract(day from today + o.off) = least(d.due_day, extract(day from date_trunc('month', today + o.off) + interval '1 month - 1 day'))
          and (d.tenor is null or d.paid_count < d.tenor) and (d.last_pay is null or d.last_pay <= today + o.off - 25) end
    union all
    select b.id, 'Gaji ' || p.period, s.name, 'owe', x.total, o.off, p.period, b.name, b.owner_id, '/api/bisnis/pilih?id=' || s.id || '&ke=gaji-' || p.period
    from public.payroll_runs p join public.shops s on s.id = p.shop_id join public.fin_books b on b.id = public.shop_book(s.id) cross join unnest(p_offsets) as o(off)
      cross join lateral (select coalesce(sum(greatest(k.net, 0)), 0)::bigint as total from public.payroll_slips k where k.run_id = p.id) x
    where p.status = 'draft' and p.due_date = today + o.off and x.total > 0 and public.fin_owner_plus(b.id)
  loop
    v_when := case when r.off = 0 then 'hari ini' when r.off = 1 then 'besok' when r.off > 1 then r.off || ' hari lagi' else 'lewat ' || -r.off || ' hari' end;
    v_rp := 'Rp' || replace(to_char(r.due_amount, 'FM999,999,999,999'), ',', '.');
    if r.period is not null then
      v_title := '👷 Gajian ' || v_when; v_body := r.party_name || ': ' || v_rp || ' belum dibayar. Bayar sekali tekan, slipnya langsung terkirim.';
    elsif r.side = 'owe' then
      v_title := '🧾 Harus dibayar ' || v_when || ': ' || r.name; v_body := v_rp || ' dari ' || r.book_name || '. Sudah dibayar? Catat di EClub supaya sisanya ikut berkurang.';
    else
      v_title := '🤲 Harus diterima ' || v_when || ': ' || r.name; v_body := v_rp || ' untuk ' || r.book_name || '. Belum diterima? Tagih dengan sopan lewat WhatsApp dari EClub.';
    end if;
    select s.alert_channels into v_ch from public.shops s where s.owner_id = r.owner_id and public.shop_book(s.id) = r.book_id order by s.created_at limit 1;
    v_ch := coalesce(v_ch, '{push,email}');
    for u in select m.user_id from public.fin_book_members m where m.book_id = r.book_id and m.status = 'active' and m.role in ('owner', 'manager') and (r.period is null or m.user_id = r.owner_id) loop
      insert into public.notifications (user_id, title, body, url) values (u, left(v_title, 120), left(v_body, 300), r.url);
      if cardinality(v_ch) > 0 then
        insert into public.biz_outbox (user_id, title, body, url, channels) values (u, left(v_title, 120), left(v_body, 300), r.url, v_ch);
      end if;
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;
revoke execute on function public.fin_book_debt_reminders(int[]) from public, anon, authenticated;
grant execute on function public.fin_book_debt_reminders(int[]) to service_role;

-- =====================================================================
-- 10. Pembersihan data lama: pembayaran utang/piutang buku tidak ikut diringkas (sisanya dihitung dari sana)
-- =====================================================================
create or replace function public.retention_old_tx(p_user uuid, p_cutoff date) returns setof public.fin_transactions
language sql stable security definer set search_path = public as $$
  select t.* from public.fin_transactions t
  where t.tx_date < p_cutoff
    and t.category <> 'saldo_awal'
    and t.link_id is null
    and t.category not in ('talangan', 'talangan_kembali', 'titipan', 'titipan_setor', 'aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima',
      'pinjam_usaha', 'talangan_ganti', 'tambah_modal', 'modal_kembali', 'modal', 'pinjaman_masuk', 'bayar_pinjaman')
    and (
      (t.book_id is null and t.user_id = p_user)
      or t.book_id in (
        select b.id from public.fin_books b
        where b.owner_id = p_user and not exists (select 1 from public.fin_book_members bm where bm.book_id = b.id and bm.user_id <> p_user)
      )
    )
    and not exists (select 1 from public.fin_advances x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_holds x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_asset_events x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_dream_funds x where x.tx_id = t.id)
    and not exists (select 1 from public.shop_orders x where x.tx_id = t.id)
    and not exists (select 1 from public.payroll_runs x where x.tx_id = t.id)
    and not exists (select 1 from public.ws_task_fin x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_book_debt_pays x where x.tx_id = t.id);
$$;
revoke execute on function public.retention_old_tx(uuid, date) from public, anon, authenticated;
grant execute on function public.retention_old_tx(uuid, date) to service_role;

notify pgrst, 'reload schema';
