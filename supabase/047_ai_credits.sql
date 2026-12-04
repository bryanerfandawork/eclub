-- 047: Batas wajar bulanan Pro AI + Kredit AI tambahan (top-up).
-- Jalankan SETELAH PR-nya di-merge (dan setelah 046). Aman dijalankan ulang.
--
-- Cara kerjanya:
-- - Pro AI dapat sejumlah Kredit AI per bulan (ai_monthly_credits, bawaan 750). 1 pesan = 1 kredit,
--   Coach & Rapor AI = 25 kredit. Batas harian per fitur tetap berlaku sebagai batas wajar.
-- - Bila kuota harian/bulanan habis, member bisa membeli Kredit AI tambahan (3 paket, harga coret).
-- - Kredit tambahan berlaku selama Pro AI aktif. Bila Pro AI berakhir lalu berlangganan lagi, sisa lama hangus.
-- - Kredit AI tanpa kupon & tanpa komisi affiliate.

-- 1. Pemakaian: berapa kredit & dari mana (kuota paket / kredit tambahan)
alter table public.ai_usage add column if not exists credits integer not null default 1;
alter table public.ai_usage add column if not exists source text not null default 'plan';
create index if not exists ai_usage_user_month on public.ai_usage (user_id, created_at);

-- 2. Buku saldo Kredit AI tambahan (hanya bisa diubah lewat fungsi di bawah)
create table if not exists public.ai_credits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null,
  reason text,
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ai_credits_user on public.ai_credits (user_id, created_at);
create unique index if not exists ai_credits_order on public.ai_credits (order_id) where order_id is not null and delta > 0;
alter table public.ai_credits enable row level security;
drop policy if exists ai_credits_own on public.ai_credits;
create policy ai_credits_own on public.ai_credits for select using (auth.uid() = user_id);
revoke insert, update, delete on public.ai_credits from anon, authenticated;
grant select on public.ai_credits to authenticated;

-- Saldo: 0 bila Pro AI sudah tidak aktif (kredit hanya berlaku selama Pro AI berjalan).
create or replace function public.ai_credit_balance() returns integer
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.profiles where id = auth.uid() and pro_until > now())
    then coalesce((select sum(delta) from public.ai_credits where user_id = auth.uid()), 0)::integer
    else 0 end;
$$;
revoke execute on function public.ai_credit_balance from public, anon;
grant execute on function public.ai_credit_balance to authenticated;

-- Pakai kredit (dipanggil server saat kuota paket habis). true = berhasil.
create or replace function public.ai_credit_spend(n integer, what text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_bal integer;
begin
  if auth.uid() is null or n is null or n <= 0 or n > 1000 then return false; end if;
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || auth.uid()::text));
  select public.ai_credit_balance() into v_bal;
  if v_bal < n then return false; end if;
  insert into public.ai_credits (user_id, delta, reason) values (auth.uid(), -n, coalesce('Pakai: ' || what, 'Pakai'));
  return true;
end;
$$;
revoke execute on function public.ai_credit_spend from public, anon;
grant execute on function public.ai_credit_spend to authenticated;

-- Admin: beri/kurangi kredit (misal kompensasi atau uji coba).
create or replace function public.admin_grant_ai_credits(target uuid, n integer, note text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if n is null or n = 0 then return; end if;
  insert into public.ai_credits (user_id, delta, reason) values (target, n, coalesce(note, 'Diberikan admin'));
end;
$$;
revoke execute on function public.admin_grant_ai_credits from public, anon;
grant execute on function public.admin_grant_ai_credits to authenticated;

-- 3. Pengaturan bawaan (semua bisa diubah di Admin > Paket)
insert into public.app_settings (key, value) values
  ('ai_monthly_credits', '750'),
  ('ai_credit_s_qty', '200'), ('ai_credit_s_list', '29000'), ('ai_credit_s_price', '19000'),
  ('ai_credit_m_qty', '500'), ('ai_credit_m_list', '69000'), ('ai_credit_m_price', '45000'),
  ('ai_credit_l_qty', '1000'), ('ai_credit_l_list', '129000'), ('ai_credit_l_price', '79000')
on conflict (key) do nothing;

-- 4. Produk pesanan: Kredit AI
alter table public.orders drop constraint if exists orders_product_check;
alter table public.orders add constraint orders_product_check
  check (product in ('plus_monthly', 'plus_yearly', 'plus_pro_monthly', 'plus_pro_yearly', 'ai_credit_s', 'ai_credit_m', 'ai_credit_l', 'course', 'disc_report', 'mentoring', 'event'));

create or replace function public.create_order(p_product text, p_course_slug text default null)
returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_base integer;
  v_title text;
  v_course uuid;
  v_code integer;
  v_hours integer;
  v_qty integer;
  v_order public.orders;
begin
  if auth.uid() is null then raise exception 'Silakan masuk terlebih dahulu'; end if;

  if p_product = 'plus_monthly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'plus_price_monthly';
    v_title := 'EClub Plus · 1 bulan';
  elsif p_product = 'plus_yearly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'plus_price_yearly';
    v_title := 'EClub Plus · 1 tahun';
  elsif p_product = 'plus_pro_monthly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'pro_price_monthly';
    v_title := 'EClub Pro AI · 1 bulan';
  elsif p_product = 'plus_pro_yearly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'pro_price_yearly';
    v_title := 'EClub Pro AI · 1 tahun';
  elsif p_product in ('ai_credit_s', 'ai_credit_m', 'ai_credit_l') then
    -- Kredit AI tambahan: hanya untuk member Pro AI yang masih aktif.
    if not exists (select 1 from public.profiles where id = auth.uid() and pro_until > now()) then
      raise exception 'Kredit AI khusus member EClub Pro AI yang masih aktif';
    end if;
    select (value #>> '{}')::integer into v_base from public.app_settings where key = p_product || '_price';
    select coalesce((value #>> '{}')::integer, 0) into v_qty from public.app_settings where key = p_product || '_qty';
    if coalesce(v_qty, 0) <= 0 then raise exception 'Paket kredit belum diatur'; end if;
    v_title := 'Kredit AI · ' || v_qty || ' kredit';
  elsif p_product = 'disc_report' then
    if exists (select 1 from public.report_unlocks where user_id = auth.uid() and report_key = 'disc') then
      raise exception 'Anda sudah memiliki laporan ini';
    end if;
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'disc_report_price';
    v_title := 'Laporan Lengkap DISC';
  elsif p_product = 'course' then
    select id, price, title into v_course, v_base, v_title from public.courses
      where slug = p_course_slug and status = 'published' and access = 'purchase';
    if v_course is null then raise exception 'Course tidak tersedia untuk dibeli'; end if;
    if exists (select 1 from public.course_entitlements where user_id = auth.uid() and course_id = v_course) then
      raise exception 'Anda sudah memiliki course ini';
    end if;
  else
    raise exception 'Produk tidak dikenal';
  end if;
  if coalesce(v_base, 0) <= 0 then raise exception 'Harga belum diatur'; end if;

  select * into v_order from public.orders
    where user_id = auth.uid() and product = p_product and coalesce(course_id::text, '') = coalesce(v_course::text, '')
      and status = 'pending' and expires_at > now()
    order by created_at desc limit 1;
  if found then return v_order; end if;

  update public.orders set status = 'expired' where status = 'pending' and expires_at <= now();

  select coalesce((value #>> '{}')::integer, 24) into v_hours from public.app_settings where key = 'order_expiry_hours';
  for i in 1..50 loop
    v_code := 1 + floor(random() * 499)::integer;
    exit when not exists (select 1 from public.orders where status = 'pending' and amount = v_base + v_code);
    v_code := null;
  end loop;
  if v_code is null then raise exception 'Sistem sedang sibuk, coba lagi sebentar'; end if;

  insert into public.orders (user_id, product, course_id, title, base_amount, unique_code, amount, expires_at)
  values (auth.uid(), p_product, v_course, v_title, v_base, v_code, v_base + v_code, now() + make_interval(hours => coalesce(v_hours, 24)))
  returning * into v_order;
  return v_order;
end;
$$;
revoke execute on function public.create_order from public, anon;
grant execute on function public.create_order to authenticated;

create or replace function public.fulfill_order(p_order uuid, p_provider text, p_ref text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  base_time timestamptz;
  v_len interval;
  v_pro timestamptz;
  v_qty integer;
  v_bal integer;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.status = 'paid' then return; end if;
  update public.orders set status = 'paid', paid_at = now(), provider = p_provider, provider_ref = p_ref where id = o.id;

  if o.product in ('plus_monthly', 'plus_yearly') then
    select greatest(now(), coalesce(case when plan = 'plus' then plan_expires_at end, now())) into base_time
      from public.profiles where id = o.user_id;
    update public.profiles
      set plan = 'plus',
          plan_expires_at = base_time + case when o.product = 'plus_yearly' then interval '1 year' else interval '1 month' end,
          updated_at = now()
      where id = o.user_id;
  elsif o.product in ('plus_pro_monthly', 'plus_pro_yearly') then
    -- Pro AI dihitung dari sekarang (atau sambung dari Pro yang masih aktif). Masa Plus ikut minimal sepanjang Pro.
    v_len := case when o.product = 'plus_pro_yearly' then interval '1 year' else interval '1 month' end;
    -- Kredit AI sisa dari masa Pro AI sebelumnya yang sudah berakhir: hangus.
    if exists (select 1 from public.profiles where id = o.user_id and pro_until is not null and pro_until <= now()) then
      select coalesce(sum(delta), 0) into v_bal from public.ai_credits where user_id = o.user_id;
      if v_bal > 0 then
        insert into public.ai_credits (user_id, delta, reason) values (o.user_id, -v_bal, 'Hangus: masa Pro AI sebelumnya sudah berakhir');
      end if;
    end if;
    select greatest(now(), coalesce(pro_until, now())) + v_len into v_pro from public.profiles where id = o.user_id;
    update public.profiles
      set plan = 'plus',
          pro_until = v_pro,
          plan_expires_at = case when plan = 'plus' and plan_expires_at is null then null else greatest(coalesce(case when plan = 'plus' then plan_expires_at end, now()), v_pro) end,
          updated_at = now()
      where id = o.user_id;
  elsif o.product in ('ai_credit_s', 'ai_credit_m', 'ai_credit_l') then
    select coalesce((value #>> '{}')::integer, 0) into v_qty from public.app_settings where key = o.product || '_qty';
    -- Jumlah diambil dari judul pesanan (jumlah saat dipesan), cadangan: pengaturan sekarang.
    v_qty := coalesce(nullif(substring(o.title from '([0-9]+) kredit'), '')::integer, v_qty);
    if v_qty > 0 then
      insert into public.ai_credits (user_id, delta, reason, order_id) values (o.user_id, v_qty, 'Beli ' || o.title, o.id);
    end if;
  elsif o.product = 'course' and o.course_id is not null then
    insert into public.course_entitlements (user_id, course_id, source) values (o.user_id, o.course_id, 'order')
    on conflict do nothing;
  elsif o.product = 'disc_report' then
    insert into public.report_unlocks (user_id, report_key, source) values (o.user_id, 'disc', 'order')
    on conflict do nothing;
  end if;
end;
$$;
revoke execute on function public.fulfill_order from public, anon, authenticated;

-- 5. Kupon tidak berlaku untuk Kredit AI
create or replace function public.apply_coupon(p_order uuid, p_code text, p_ref text default null) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_owner uuid; v_pct int; v_base int; v_disc int; v_code int; v_c text := upper(trim(coalesce(p_code, ''))); v_general text;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  select * into o from public.orders where id = p_order and user_id = auth.uid() for update;
  if not found or o.status <> 'pending' or o.expires_at <= now() then raise exception 'Pesanan tidak bisa diubah'; end if;
  if o.coupon_code is not null then raise exception 'Kupon sudah dipakai di pesanan ini'; end if;
  if v_c = '' then raise exception 'Masukkan kode kupon'; end if;
  if o.product like 'ai_credit%' then raise exception 'Kupon tidak berlaku untuk Kredit AI (harganya sudah harga promo)'; end if;
  select upper(trim(coalesce((select value #>> '{}' from public.app_settings where key = 'general_coupon_code'), ''))) into v_general;

  if v_general <> '' and v_c = v_general then
    -- Kode umum: cari affiliate yang mengajak (link yang dibawa dulu, lalu catatan saat daftar).
    if p_ref is not null and trim(p_ref) <> '' then
      select id into v_owner from public.profiles
        where ref_code = upper(trim(p_ref)) and id <> auth.uid()
          and ((plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'));
    end if;
    if v_owner is null then
      select r.referrer_id into v_owner from public.referrals r where r.user_id = auth.uid();
    end if;
  else
    select id into v_owner from public.profiles
      where ref_code = v_c
        and ((plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'));
    if v_owner is null then raise exception 'Kode kupon tidak valid atau sudah tidak aktif'; end if;
    if v_owner = auth.uid() then raise exception 'Kupon milik sendiri tidak bisa dipakai'; end if;
  end if;

  if o.product like 'plus%' then
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'coupon_discount'), 50) into v_pct;
  else
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'coupon_discount_other'), 10) into v_pct;
  end if;
  v_disc := floor(o.base_amount * least(greatest(v_pct, 0), 90) / 100.0);
  v_base := o.base_amount - v_disc;
  for i in 1..50 loop
    v_code := 1 + floor(random() * 499)::integer;
    exit when not exists (select 1 from public.orders where status = 'pending' and amount = v_base + v_code and id <> o.id);
    v_code := null;
  end loop;
  if v_code is null then raise exception 'Sistem sedang sibuk, coba lagi sebentar'; end if;
  update public.orders set base_amount = v_base, discount = v_disc, unique_code = v_code, amount = v_base + v_code,
      coupon_code = v_c, coupon_referrer = case when v_owner = auth.uid() then null else v_owner end
    where id = o.id returning * into o;
  return o;
end;
$$;
revoke execute on function public.apply_coupon(uuid, text, text) from public, anon;
grant execute on function public.apply_coupon(uuid, text, text) to authenticated;

-- 6. Komisi affiliate tidak berlaku untuk Kredit AI
create or replace function public.affiliate_on_paid() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ref uuid; v_joined timestamptz; v_rate int; v_hold int; v_months int;
begin
  if new.product like 'ai_credit%' then return new; end if; -- Kredit AI: tanpa komisi (harga promo tipis)
  if new.status = 'paid' and old.status is distinct from 'paid' then
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate'), 20),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_hold_days'), 7),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_months'), 12)
      into v_rate, v_hold, v_months;
    if new.coupon_referrer is not null and new.coupon_referrer <> new.user_id then
      v_ref := new.coupon_referrer;
    else
      select referrer_id, created_at into v_ref, v_joined from public.referrals where user_id = new.user_id;
      if v_ref is null or v_joined < now() - make_interval(months => v_months) then return new; end if;
    end if;
    if not exists (select 1 from public.profiles where id = v_ref and (
         (plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'))) then
      return new;
    end if;
    insert into public.affiliate_commissions (order_id, referrer_id, buyer_id, product, order_amount, amount, available_at)
    values (new.id, v_ref, new.user_id, new.product, new.base_amount, floor(new.base_amount * v_rate / 100.0), now() + make_interval(days => v_hold))
    on conflict (order_id) do nothing;
  elsif old.status = 'paid' and new.status <> 'paid' then
    update public.affiliate_commissions set status = 'cancelled' where order_id = new.id;
  end if;
  return new;
end;
$$;

-- 7. Ringkasan admin: tambah kredit terjual & terpakai (30 hari)
create or replace function public.admin_ai_usage() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return json_build_object(
    'pro_members', (select count(*) from public.profiles where pro_until > now()),
    'today', (select coalesce(sum(units), 0) from public.ai_usage where created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'),
    'month', (select coalesce(sum(units), 0) from public.ai_usage where created_at >= now() - interval '30 days'),
    'users', (select count(distinct user_id) from public.ai_usage where created_at >= now() - interval '30 days'),
    'credits_sold', (select coalesce(sum(delta), 0) from public.ai_credits where delta > 0 and order_id is not null and created_at >= now() - interval '30 days'),
    'credits_used', (select coalesce(-sum(delta), 0) from public.ai_credits where delta < 0 and reason like 'Pakai%' and created_at >= now() - interval '30 days'),
    'by_model', (select coalesce(json_agg(r), '[]'::json) from (
        select model, sum(coalesce(input_tokens, 0)) as tokens_in, sum(coalesce(output_tokens, 0)) as tokens_out
        from public.ai_usage where created_at >= now() - interval '30 days' group by model) r)
  );
end $$;
revoke execute on function public.admin_ai_usage from public, anon;
grant execute on function public.admin_ai_usage to authenticated;
