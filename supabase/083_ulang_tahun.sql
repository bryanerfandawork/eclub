-- 083: Hadiah ulang tahun (game tahap 2b). Ridha, 13 Des 2026.
--  * Setiap ulang tahun member mendapat kode pribadi ULTAH-xxxxxx, berlaku N hari (bawaan 3) sejak hari ulang tahun.
--  * Kode ini memberi diskon TAMBAHAN di atas diskon kupon (bawaan 40% di atas 50%), khusus Plus / Pro AI TAHUNAN.
--    Contoh: Plus tahunan 1.380.000 → 690.000 (kupon 50%) → 414.000 (ulang tahun 40%).
--  * Satu kode = satu pembelian lunas. Komisi tetap ke affiliate yang mengajak (seperti kode umum).
--  * Pengaturan di Admin > Paket: birthday_discount (%), birthday_days (hari).
-- Aman dijalankan ulang.

create table if not exists public.birthday_codes (
  user_id uuid not null references auth.users (id) on delete cascade,
  year int not null,
  code text not null unique,
  valid_until timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (user_id, year)
);
alter table public.birthday_codes enable row level security;
drop policy if exists birthday_codes_own on public.birthday_codes;
create policy birthday_codes_own on public.birthday_codes for select using (auth.uid() = user_id);
grant select on public.birthday_codes to authenticated;

-- Buat (atau ambil) kode ulang tahun tahun ini, hanya dalam masa berlaku sejak hari ulang tahun (WIB).
-- Member hanya untuk dirinya sendiri; cron (service role) boleh untuk siapa saja.
create or replace function public.birthday_code_for(p_user uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_birth date; v_today date := (now() at time zone 'Asia/Jakarta')::date; v_bday date; v_days int; v_row public.birthday_codes;
begin
  if auth.uid() is not null and auth.uid() <> p_user then raise exception 'Tidak diizinkan'; end if;
  select birth_date into v_birth from public.profiles where id = p_user;
  if v_birth is null then return null; end if;
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'birthday_days'), 3) into v_days;
  v_days := least(greatest(v_days, 1), 14);
  -- Ulang tahun tahun ini (29 Feb → 28 Feb di tahun biasa); cek juga tahun lalu untuk masa berlaku yang melewati tahun baru.
  for y in reverse extract(year from v_today)::int .. extract(year from v_today)::int - 1 loop
    begin
      v_bday := make_date(y, extract(month from v_birth)::int, extract(day from v_birth)::int);
    exception when others then
      v_bday := make_date(y, 2, 28);
    end;
    if v_today >= v_bday and v_today < v_bday + v_days then
      select * into v_row from public.birthday_codes where user_id = p_user and year = y;
      if not found then
        insert into public.birthday_codes (user_id, year, code, valid_until)
          values (p_user, y, 'ULTAH-' || upper(substr(md5(p_user::text || y::text || random()::text), 1, 6)),
                  ((v_bday + v_days)::timestamp at time zone 'Asia/Jakarta'))
          on conflict (user_id, year) do nothing;
        select * into v_row from public.birthday_codes where user_id = p_user and year = y;
      end if;
      return json_build_object('code', v_row.code, 'valid_until', v_row.valid_until, 'birthday', v_bday);
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function public.birthday_code_for(uuid) from public, anon;
grant execute on function public.birthday_code_for(uuid) to authenticated, service_role;

-- apply_coupon (versi 060) + kode ulang tahun.
create or replace function public.apply_coupon(p_order uuid, p_code text, p_ref text default null) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_owner uuid; v_pct int; v_base int; v_disc int; v_code int; v_c text := upper(trim(coalesce(p_code, ''))); v_general text;
  v_camp public.campaign_coupons; v_bday public.birthday_codes; v_extra int;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  select * into o from public.orders where id = p_order and user_id = auth.uid() for update;
  if not found or o.status <> 'pending' or o.expires_at <= now() then raise exception 'Pesanan tidak bisa diubah'; end if;
  if o.coupon_code is not null then raise exception 'Kupon sudah dipakai di pesanan ini'; end if;
  if v_c = '' then raise exception 'Masukkan kode kupon'; end if;
  if o.product like 'ai_credit%' then raise exception 'Kupon tidak berlaku untuk Kredit AI (harganya sudah harga promo)'; end if;
  select upper(trim(coalesce((select value #>> '{}' from public.app_settings where key = 'general_coupon_code'), ''))) into v_general;
  select * into v_camp from public.campaign_coupons where code = v_c and active;
  select * into v_bday from public.birthday_codes where code = v_c;

  if v_bday.code is not null then
    if v_bday.user_id <> auth.uid() then raise exception 'Kode ulang tahun ini milik member lain'; end if;
    if v_bday.valid_until <= now() then raise exception 'Kode ulang tahun sudah berakhir'; end if;
    if o.product not in ('plus_yearly', 'plus_pro_yearly') then raise exception 'Kode ulang tahun khusus Plus / Pro AI tahunan'; end if;
    if exists (select 1 from public.orders where coupon_code = v_c and status = 'paid') then raise exception 'Kode ulang tahun sudah dipakai'; end if;
    select r.referrer_id into v_owner from public.referrals r where r.user_id = auth.uid();
  elsif (v_general <> '' and v_c = v_general) or v_camp.code is not null then
    if v_camp.code is not null and o.product not like 'plus%' then
      raise exception 'Kupon ini khusus upgrade Plus / Pro AI';
    end if;
    -- Kode umum / kode platform: komisi tetap ke affiliate yang mengajak (link yang dibawa dulu, lalu catatan saat daftar).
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

  if v_camp.code is not null and v_camp.discount_pct is not null then
    v_pct := v_camp.discount_pct;
  elsif o.product like 'plus%' then
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'coupon_discount'), 50) into v_pct;
  else
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'coupon_discount_other'), 10) into v_pct;
  end if;
  if v_bday.code is not null then
    -- Diskon ulang tahun DI ATAS diskon kupon: 50% lalu 40% = total 70%.
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'birthday_discount'), 40) into v_extra;
    v_extra := least(greatest(v_extra, 0), 90);
    v_pct := 100 - round((100 - least(greatest(v_pct, 0), 90)) * (100 - v_extra) / 100.0)::int;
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
