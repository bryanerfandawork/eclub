-- 060: Lacak sumber pendaftar & upgrade (UTM), pertanyaan "Tahu EClub dari mana?",
--      kupon per platform (NEWECLUB-IG/TT/TH/FB/YT/WA), dan laporan mingguan untuk Admin.
-- Jalankan SETELAH PR-nya di-merge. Aman dijalankan ulang.

-- 1. Asal pendaftar (satu baris per akun). Tanpa nama/email/HP.
create table if not exists public.user_acquisition (
  user_id uuid primary key references auth.users (id) on delete cascade,
  first_utm_source text, first_utm_medium text, first_utm_campaign text, first_utm_content text,
  last_utm_source text, last_utm_medium text, last_utm_campaign text, last_utm_content text,
  landing_page text,
  first_seen_at timestamptz,
  heard_from text,
  signup_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists user_acquisition_signup_idx on public.user_acquisition (signup_at);
alter table public.user_acquisition enable row level security;
drop policy if exists "acq admin baca" on public.user_acquisition;
create policy "acq admin baca" on public.user_acquisition for select using (public.is_staff());
grant select on public.user_acquisition to authenticated;
grant all on public.user_acquisition to service_role;

-- Simpan/lengkapi asal pendaftar. Data "first_*" tidak pernah ditimpa; "last_*" ditimpa bila ada yang baru.
-- Hanya dipanggil server (service role).
create or replace function public.acq_record(p_user uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_signup timestamptz;
begin
  select created_at into v_signup from auth.users where id = p_user;
  if v_signup is null then return; end if;
  insert into public.user_acquisition as a (user_id, first_utm_source, first_utm_medium, first_utm_campaign, first_utm_content,
      last_utm_source, last_utm_medium, last_utm_campaign, last_utm_content, landing_page, first_seen_at, heard_from, signup_at)
  values (p_user,
    nullif(left(p->>'first_utm_source', 100), ''), nullif(left(p->>'first_utm_medium', 100), ''),
    nullif(left(p->>'first_utm_campaign', 100), ''), nullif(left(p->>'first_utm_content', 100), ''),
    nullif(left(p->>'last_utm_source', 100), ''), nullif(left(p->>'last_utm_medium', 100), ''),
    nullif(left(p->>'last_utm_campaign', 100), ''), nullif(left(p->>'last_utm_content', 100), ''),
    nullif(left(p->>'landing_page', 200), ''), (nullif(p->>'first_seen_at', ''))::timestamptz,
    nullif(left(p->>'heard_from', 40), ''), v_signup)
  on conflict (user_id) do update set
    first_utm_source = coalesce(a.first_utm_source, excluded.first_utm_source),
    first_utm_medium = case when a.first_utm_source is null then excluded.first_utm_medium else a.first_utm_medium end,
    first_utm_campaign = case when a.first_utm_source is null then excluded.first_utm_campaign else a.first_utm_campaign end,
    first_utm_content = case when a.first_utm_source is null then excluded.first_utm_content else a.first_utm_content end,
    landing_page = case when a.first_utm_source is null then coalesce(excluded.landing_page, a.landing_page) else a.landing_page end,
    first_seen_at = case when a.first_utm_source is null then coalesce(excluded.first_seen_at, a.first_seen_at) else a.first_seen_at end,
    last_utm_source = coalesce(excluded.last_utm_source, a.last_utm_source),
    last_utm_medium = case when excluded.last_utm_source is not null then excluded.last_utm_medium else a.last_utm_medium end,
    last_utm_campaign = case when excluded.last_utm_source is not null then excluded.last_utm_campaign else a.last_utm_campaign end,
    last_utm_content = case when excluded.last_utm_source is not null then excluded.last_utm_content else a.last_utm_content end,
    heard_from = coalesce(excluded.heard_from, a.heard_from),
    updated_at = now();
end;
$$;
revoke execute on function public.acq_record(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.acq_record(uuid, jsonb) to service_role;

-- 2. Kupon per platform. Diskon kosong = ikut "Diskon kupon paket Plus" di Admin > Pengaturan.
--    Nilai diskon diputuskan Bryan: ubah di Admin > Sumber.
create table if not exists public.campaign_coupons (
  code text primary key check (code = upper(code)),
  platform text not null,
  discount_pct integer check (discount_pct between 0 and 90),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.campaign_coupons enable row level security;
drop policy if exists "kupon kampanye admin" on public.campaign_coupons;
create policy "kupon kampanye admin" on public.campaign_coupons for all using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.campaign_coupons to authenticated;
grant all on public.campaign_coupons to service_role;
insert into public.campaign_coupons (code, platform) values
  ('NEWECLUB-IG', 'instagram'), ('NEWECLUB-TT', 'tiktok'), ('NEWECLUB-TH', 'threads'),
  ('NEWECLUB-FB', 'facebook'), ('NEWECLUB-YT', 'youtube'), ('NEWECLUB-WA', 'whatsapp')
on conflict (code) do nothing;

-- 3. apply_coupon: tambah kupon per platform (khusus upgrade Plus / Pro AI).
create or replace function public.apply_coupon(p_order uuid, p_code text, p_ref text default null) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_owner uuid; v_pct int; v_base int; v_disc int; v_code int; v_c text := upper(trim(coalesce(p_code, ''))); v_general text;
  v_camp public.campaign_coupons;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  select * into o from public.orders where id = p_order and user_id = auth.uid() for update;
  if not found or o.status <> 'pending' or o.expires_at <= now() then raise exception 'Pesanan tidak bisa diubah'; end if;
  if o.coupon_code is not null then raise exception 'Kupon sudah dipakai di pesanan ini'; end if;
  if v_c = '' then raise exception 'Masukkan kode kupon'; end if;
  if o.product like 'ai_credit%' then raise exception 'Kupon tidak berlaku untuk Kredit AI (harganya sudah harga promo)'; end if;
  select upper(trim(coalesce((select value #>> '{}' from public.app_settings where key = 'general_coupon_code'), ''))) into v_general;
  select * into v_camp from public.campaign_coupons where code = v_c and active;

  if (v_general <> '' and v_c = v_general) or v_camp.code is not null then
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

-- 4. Laporan: pendaftar baru + upgrade berbayar pada rentang waktu. Tanpa nama/email/HP.
--    row_type 'daftar' = akun dibuat di rentang ini (upgrade-nya ikut bila ada);
--    row_type 'upgrade' = akun lama yang membayar Plus/Pro AI di rentang ini.
create or replace function public.admin_acquisition_report(p_from timestamptz, p_to timestamptz)
returns table (row_type text, signup_at timestamptz, first_utm_source text, first_utm_medium text, first_utm_campaign text,
  first_utm_content text, last_utm_source text, heard_from text, upgraded boolean, paket text, kupon text, nominal integer, paid_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_staff() then raise exception 'Khusus admin'; end if;
  return query
  with up as (
    select o.user_id, o.product, o.coupon_code, o.amount, o.paid_at
    from public.orders o where o.status = 'paid' and o.product like 'plus%'
  )
  select 'daftar'::text, u.created_at, a.first_utm_source, a.first_utm_medium, a.first_utm_campaign, a.first_utm_content,
    a.last_utm_source, a.heard_from, (x.user_id is not null), x.product, x.coupon_code, x.amount, x.paid_at
  from auth.users u
  left join public.user_acquisition a on a.user_id = u.id
  left join lateral (select * from up where up.user_id = u.id order by up.paid_at asc limit 1) x on true
  where u.created_at >= p_from and u.created_at < p_to
  union all
  select 'upgrade'::text, u.created_at, a.first_utm_source, a.first_utm_medium, a.first_utm_campaign, a.first_utm_content,
    a.last_utm_source, a.heard_from, true, up.product, up.coupon_code, up.amount, up.paid_at
  from up join auth.users u on u.id = up.user_id
  left join public.user_acquisition a on a.user_id = u.id
  where up.paid_at >= p_from and up.paid_at < p_to and u.created_at < p_from
  order by 2, 13;
end;
$$;
revoke execute on function public.admin_acquisition_report(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_acquisition_report(timestamptz, timestamptz) to authenticated, service_role;
