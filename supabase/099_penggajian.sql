-- 099: Penggajian per bisnis + slip gaji.
--   - Karyawan per bisnis (boleh tanpa akun EClub; bila punya akun, slip tampil di Profil-nya).
--   - Gaji per bulan: semua angka diisi/diubah manual; saran (jam kerja, tugas selesai, talangan) hanya bantuan.
--   - Bayar gaji = 1 catatan uang keluar "Gaji karyawan" di kantong pilihan pemilik + slip terbit + pemberitahuan.
--   - Rahasia: hanya pemilik dan operator yang diberi peran "gaji" yang melihat semua slip; karyawan hanya slipnya sendiri.
-- Butuh SQL 098. Aman dijalankan ulang.

-- =====================================================================
-- 1. Peran operator "gaji"
-- =====================================================================
alter table public.shop_operators drop constraint if exists shop_operators_roles_chk;
alter table public.shop_operators add constraint shop_operators_roles_chk
  check (roles <@ array['kasir', 'stok', 'laporan', 'gaji']::text[] and cardinality(roles) between 1 and 4);

create or replace function public.shop_operator_set(p_shop uuid, p_username text, p_roles text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare s public.shops; v uuid; v_name text; r text[];
begin
  select * into s from public.shops where id = p_shop and owner_id = auth.uid();
  if s.id is null then raise exception 'Bisnis tidak ditemukan'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Operator bisnis khusus pemilik Plus'; end if;
  select array_agg(distinct x) into r from unnest(coalesce(p_roles, '{}')) x where x in ('kasir', 'stok', 'laporan', 'gaji');
  if r is null then raise exception 'Pilih minimal satu peran'; end if;
  select id, full_name into v, v_name from public.profiles where lower(username) = lower(ltrim(btrim(coalesce(p_username, '')), '@'));
  if v is null then raise exception 'Username tidak ditemukan'; end if;
  if v = s.owner_id then raise exception 'Itu akun Anda sendiri'; end if;
  insert into public.shop_operators (shop_id, user_id, owner_id, roles) values (s.id, v, s.owner_id, r)
  on conflict (shop_id, user_id) do update set roles = excluded.roles;
  insert into public.notifications (user_id, title, body, url)
  values (v, 'Anda jadi operator ' || s.name, 'Peran: ' || array_to_string(r, ', ') || '. Buka Bisnisku untuk mulai.', '/api/bisnis/pilih?id=' || s.id);
  return coalesce(v_name, 'Operator');
end $$;
revoke execute on function public.shop_operator_set(uuid, text, text[]) from public, anon;
grant execute on function public.shop_operator_set(uuid, text, text[]) to authenticated;

-- Boleh mengurus gaji bisnis ini? Pemilik (Plus) atau operator berperan gaji.
create or replace function public.payroll_ok(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.shop_work_ok(p_shop, 'gaji');
$$;
revoke execute on function public.payroll_ok(uuid) from public, anon;
grant execute on function public.payroll_ok(uuid) to authenticated, service_role;

-- =====================================================================
-- 2. Tabel
-- =====================================================================
create table if not exists public.payroll_staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  position text check (position is null or char_length(position) <= 60),
  base bigint not null default 0 check (base >= 0 and base < 10000000000),
  allowance bigint not null default 0 check (allowance >= 0 and allowance < 10000000000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists payroll_staff_shop_idx on public.payroll_staff (shop_id, active, name);
create index if not exists payroll_staff_owner_idx on public.payroll_staff (owner_id, active);
create unique index if not exists payroll_staff_user_uq on public.payroll_staff (shop_id, user_id) where user_id is not null;

create table if not exists public.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  period text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  status text not null default 'draft' check (status in ('draft', 'paid')),
  total bigint not null default 0,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  pocket_name text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, period)
);
create index if not exists payroll_runs_owner_idx on public.payroll_runs (owner_id, period desc);

-- lines = [{kind: 'earn'|'deduct', label, amount}] (gaji pokok, tunjangan, lembur, bonus / potongan, kasbon, PPh21, BPJS ...)
create table if not exists public.payroll_slips (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.payroll_runs (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  staff_id uuid references public.payroll_staff (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  position text,
  lines jsonb not null default '[]'::jsonb check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) <= 30),
  gross bigint not null default 0,
  deduct bigint not null default 0,
  net bigint not null default 0,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (run_id, staff_id)
);
create index if not exists payroll_slips_user_idx on public.payroll_slips (user_id, created_at desc);
create index if not exists payroll_slips_run_idx on public.payroll_slips (run_id);

-- Total dihitung dari lines (tidak percaya angka dari aplikasi). Akun penerima slip selalu dari data karyawan.
create or replace function public.payroll_slip_calc() returns trigger
language plpgsql security definer set search_path = '' as $$
declare l jsonb; g bigint := 0; d bigint := 0; a bigint; v_user uuid;
begin
  if new.staff_id is null then
    -- Karyawan dihapus setelah slip terbit: slip tetap milik penerimanya.
    if tg_op = 'INSERT' then new.user_id := null; else new.user_id := old.user_id; end if;
  else
    select user_id into v_user from public.payroll_staff where id = new.staff_id and shop_id = new.shop_id;
    if not found then raise exception 'Karyawan tidak ditemukan di bisnis ini'; end if;
    new.user_id := v_user;
  end if;
  for l in select * from jsonb_array_elements(new.lines) loop
    a := greatest(0, least(10000000000, coalesce((l->>'amount')::bigint, 0)));
    if l->>'kind' = 'deduct' then d := d + a; else g := g + a; end if;
  end loop;
  new.gross := g; new.deduct := d; new.net := g - d;
  return new;
end $$;
drop trigger if exists payroll_slip_calc on public.payroll_slips;
create trigger payroll_slip_calc before insert or update on public.payroll_slips for each row execute function public.payroll_slip_calc();

-- Slip & run yang sudah dibayar tidak bisa diubah langsung.
create or replace function public.payroll_run_draft(p_run uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.payroll_runs where id = p_run and status = 'draft');
$$;
revoke execute on function public.payroll_run_draft(uuid) from public, anon;
grant execute on function public.payroll_run_draft(uuid) to authenticated, service_role;

-- =====================================================================
-- 3. Aturan keamanan
-- =====================================================================
alter table public.payroll_staff enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.payroll_slips enable row level security;

drop policy if exists payroll_staff_all on public.payroll_staff;
create policy payroll_staff_all on public.payroll_staff for all
  using (public.payroll_ok(shop_id))
  with check (public.payroll_ok(shop_id) and owner_id = public.shop_owner(shop_id));

drop policy if exists payroll_runs_select on public.payroll_runs;
create policy payroll_runs_select on public.payroll_runs for select using (public.payroll_ok(shop_id));
drop policy if exists payroll_runs_insert on public.payroll_runs;
create policy payroll_runs_insert on public.payroll_runs for insert
  with check (public.payroll_ok(shop_id) and owner_id = public.shop_owner(shop_id) and status = 'draft' and tx_id is null and paid_at is null);
drop policy if exists payroll_runs_delete on public.payroll_runs;
create policy payroll_runs_delete on public.payroll_runs for delete using (public.payroll_ok(shop_id) and status = 'draft');

drop policy if exists payroll_slips_select on public.payroll_slips;
create policy payroll_slips_select on public.payroll_slips for select using (
  public.payroll_ok(shop_id)
  or (user_id = auth.uid() and exists (select 1 from public.payroll_runs r where r.id = run_id and r.status = 'paid'))
);
drop policy if exists payroll_slips_insert on public.payroll_slips;
create policy payroll_slips_insert on public.payroll_slips for insert
  with check (public.payroll_ok(shop_id) and owner_id = public.shop_owner(shop_id) and public.payroll_run_draft(run_id)
    and exists (select 1 from public.payroll_runs r where r.id = run_id and r.shop_id = payroll_slips.shop_id));
drop policy if exists payroll_slips_update on public.payroll_slips;
create policy payroll_slips_update on public.payroll_slips for update
  using (public.payroll_ok(shop_id) and public.payroll_run_draft(run_id))
  with check (public.payroll_ok(shop_id) and owner_id = public.shop_owner(shop_id) and public.payroll_run_draft(run_id));
drop policy if exists payroll_slips_delete on public.payroll_slips;
create policy payroll_slips_delete on public.payroll_slips for delete using (public.payroll_ok(shop_id) and public.payroll_run_draft(run_id));

grant select, insert, update, delete on public.payroll_staff to authenticated;
grant select, insert, delete on public.payroll_runs to authenticated;
grant select, insert, update, delete on public.payroll_slips to authenticated;
grant all on public.payroll_staff, public.payroll_runs, public.payroll_slips to service_role;

-- =====================================================================
-- 4. Paket: jumlah karyawan aktif (fitur payroll)
-- =====================================================================
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('payroll', 'Penggajian & slip gaji',
  'Hitung gaji karyawan per bisnis (gaji pokok, tunjangan, lembur, bonus, potongan, kasbon, PPh21/BPJS manual) dengan saran dari jam kerja, tugas selesai, dan talangan. Bayar sekali tekan, tercatat di Keuangan, slip PDF terkirim ke karyawan. Akun Gratis tetap menerima slip gajinya.',
  0, 10, null, 'karyawan', true, 44)
on conflict (key) do nothing;

create or replace function public.payroll_staff_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tier text; v_lim int; v_n int; f public.plan_features;
begin
  if not new.active or public.is_staff() then return new; end if;
  if tg_op = 'UPDATE' and old.active then return new; end if;
  select * into f from public.plan_features where key = 'payroll';
  if f.key is null or not f.enforced then return new; end if;
  v_tier := public.member_tier(new.owner_id);
  v_lim := case v_tier when 'pro' then f.pro_limit when 'plus' then f.plus_limit else f.free_limit end;
  if v_lim is null then return new; end if;
  select count(*) into v_n from public.payroll_staff where owner_id = new.owner_id and active and id <> new.id;
  if v_n >= v_lim then raise exception 'Batas karyawan paket Anda sudah tercapai (% orang)', v_lim; end if;
  return new;
end $$;
drop trigger if exists payroll_staff_guard on public.payroll_staff;
create trigger payroll_staff_guard before insert or update of active on public.payroll_staff for each row execute function public.payroll_staff_guard();

-- =====================================================================
-- 5. Fungsi yang dipakai aplikasi
-- =====================================================================
-- Saran (tidak mengikat) per karyawan untuk satu bulan: menit kerja (timer Aktivitas tim bisnis),
-- tugas selesai di Aktivitas itu, dan talangan yang belum diganti di buku usaha bisnis ini.
create or replace function public.payroll_suggest(p_shop uuid, p_period text)
returns table (staff_id uuid, work_minutes int, tasks_done int, talangan bigint)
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
        from public.fin_advances a where v_book is not null and a.book_id = v_book and a.user_id = st.user_id), 0)
    from public.payroll_staff st
    where st.shop_id = p_shop and st.active and st.user_id is not null;
end $$;
revoke execute on function public.payroll_suggest(uuid, text) from public, anon;
grant execute on function public.payroll_suggest(uuid, text) to authenticated;

-- Hubungkan karyawan ke akun EClub lewat username (supaya slip tampil di Profil-nya).
create or replace function public.payroll_staff_link(p_staff uuid, p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare st public.payroll_staff; v uuid; v_name text;
begin
  select * into st from public.payroll_staff where id = p_staff;
  if st.id is null or not public.payroll_ok(st.shop_id) then raise exception 'Karyawan tidak ditemukan'; end if;
  if coalesce(btrim(p_username), '') = '' then
    update public.payroll_staff set user_id = null where id = p_staff;
    return null;
  end if;
  select id, full_name into v, v_name from public.profiles where lower(username) = lower(ltrim(btrim(p_username), '@'));
  if v is null then raise exception 'Username tidak ditemukan'; end if;
  update public.payroll_staff set user_id = v where id = p_staff;
  return coalesce(v_name, 'Karyawan');
end $$;
revoke execute on function public.payroll_staff_link(uuid, text) from public, anon;
grant execute on function public.payroll_staff_link(uuid, text) to authenticated;

-- Bayar gaji (hanya pemilik Plus): 1 uang keluar "Gaji karyawan" (bila kantong dipilih), slip terbit, karyawan diberi tahu.
-- Mengembalikan id akun karyawan yang slipnya terbit (untuk notifikasi HP).
create or replace function public.payroll_pay(p_run uuid, p_pocket uuid, p_date date) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare r public.payroll_runs; s public.shops; v_total bigint; v_n int; v_wallet text; v_pname text; v_tx uuid; v_users uuid[];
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
  if p_pocket is not null and v_total > 0 then
    select k.wallet, k.name into v_wallet, v_pname from public.fin_pockets k left join public.fin_books b on b.id = k.book_id
    where k.id = p_pocket and not k.archived and ((k.book_id is null and k.user_id = auth.uid()) or b.owner_id = auth.uid());
    if v_wallet is null then raise exception 'Kantong tidak ditemukan'; end if;
    insert into public.fin_transactions (wallet, kind, amount, category, note, pocket_id, source, tx_date)
    values (v_wallet, 'out', v_total, case when v_wallet = 'business' then 'gaji_karyawan' else 'lain' end,
      left('Gaji ' || r.period || ' · ' || s.name || ' (' || v_n || ' orang)', 200), p_pocket, 'gaji', coalesce(p_date, (now() at time zone 'Asia/Jakarta')::date))
    returning id into v_tx;
  end if;
  update public.payroll_runs set status = 'paid', total = v_total, tx_id = v_tx, pocket_name = v_pname, paid_at = now() where id = r.id;
  select array_agg(distinct user_id) into v_users from public.payroll_slips where run_id = r.id and user_id is not null;
  insert into public.notifications (user_id, title, body, url)
  select distinct user_id, 'Slip gaji ' || r.period || ' sudah terbit', 'Dari ' || s.name || '. Terima kasih atas kerja kerasnya!', '/profile/slip-gaji'
  from public.payroll_slips where run_id = r.id and user_id is not null;
  return coalesce(v_users, '{}');
end $$;
revoke execute on function public.payroll_pay(uuid, uuid, date) from public, anon;
grant execute on function public.payroll_pay(uuid, uuid, date) to authenticated;

-- Nama bisnis untuk slip (karyawan belum tentu bisa membaca data toko).
create or replace function public.payroll_shop_names(p_ids uuid[])
returns table (id uuid, name text, logo_url text, address text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.logo_url, s.address from public.shops s
  where s.id = any (p_ids)
    and (public.payroll_ok(s.id) or exists (select 1 from public.payroll_slips p where p.shop_id = s.id and p.user_id = auth.uid()));
$$;
revoke execute on function public.payroll_shop_names(uuid[]) from public, anon;
grant execute on function public.payroll_shop_names(uuid[]) to authenticated;
