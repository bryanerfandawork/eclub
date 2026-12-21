-- =====================================================================
-- 110 · Bonus jaringan affiliate 3 tingkat (21 Des 2026, Ridha)
--
-- Rina ajak Joko, Joko ajak Dini, Dini ajak Ari:
--   Ari membeli  ->  Dini 20% (tingkat 1), Joko 5% (tingkat 2), Rina 2% (tingkat 3).
-- Aturan aman (bukan skema rekrut):
--   * Hanya dari PEMBELIAN NYATA. Tidak ada bayaran karena merekrut, tidak ada biaya daftar.
--   * Maksimal 3 tingkat. Persen bisa diubah di Admin > Paket (affiliate_rate, _l2, _l3).
--   * Penerima wajib sedang aktif Plus / Pro AI. Bila tidak, bagiannya tetap milik EClub.
--   * Kunci 60 hari (SQL 109) menentukan tingkat 1; tingkat 2/3 ikut catatan pengajak (referrals).
--   * Kredit AI tanpa komisi (sama seperti sebelumnya).
-- Butuh SQL 109 sudah dijalankan. Aman dijalankan ulang.
-- =====================================================================

-- 1. Komisi per tingkat: 1 pesanan bisa punya sampai 3 baris komisi.
alter table public.affiliate_commissions add column if not exists level int not null default 1;
alter table public.affiliate_commissions drop constraint if exists affiliate_commissions_level_check;
alter table public.affiliate_commissions add constraint affiliate_commissions_level_check check (level between 1 and 3);
alter table public.affiliate_commissions drop constraint if exists affiliate_commissions_order_id_key;
create unique index if not exists aff_comm_order_level_uq on public.affiliate_commissions (order_id, level);

-- 2. Setelan persen tingkat 2 dan 3
insert into public.app_settings (key, value) values ('affiliate_rate_l2', '5'::jsonb), ('affiliate_rate_l3', '2'::jsonb)
  on conflict (key) do nothing;

-- 3. Komisi saat pesanan lunas (versi 109 + bonus jaringan)
create or replace function public.affiliate_on_paid() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ref uuid; v_rate int; v_hold int; v_months int; v_lock int;
  r public.referrals; v_locked boolean := false; v_coupon uuid;
  v_up uuid; v_seen uuid[]; v_lvl int; v_pct int; v_r2 int; v_r3 int;
begin
  if new.product like 'ai_credit%' then return new; end if; -- Kredit AI: tanpa komisi (harga promo tipis)
  if new.status = 'paid' and old.status is distinct from 'paid' then
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate'), 20),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_hold_days'), 7),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_months'), 12),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_lock_days'), 60)
      into v_rate, v_hold, v_months, v_lock;
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate_l2'), 5),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate_l3'), 2)
      into v_r2, v_r3;

    v_coupon := case when new.coupon_referrer is not null and new.coupon_referrer <> new.user_id then new.coupon_referrer end;
    select * into r from public.referrals where user_id = new.user_id;
    if r.user_id is not null then
      v_locked := (r.converted_at is null and r.created_at > now() - make_interval(days => v_lock))
               or (r.converted_at is not null and r.created_at > now() - make_interval(months => v_months));
    end if;

    -- Pengajak terkunci didahulukan, asal masih aktif Plus/Pro AI.
    if v_locked and exists (select 1 from public.profiles where id = r.referrer_id and (
         (plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'))) then
      v_ref := r.referrer_id;
      if r.converted_at is null then
        update public.referrals set converted_at = now() where user_id = new.user_id;
      end if;
    elsif v_coupon is not null and exists (select 1 from public.profiles where id = v_coupon and (
         (plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'))) then
      v_ref := v_coupon;
      -- Kunci sudah lepas (atau belum pernah ada): pemilik kupon jadi pengajak baru.
      if not v_locked then
        insert into public.referrals (user_id, referrer_id, created_at, converted_at) values (new.user_id, v_coupon, now(), now())
          on conflict (user_id) do update set referrer_id = excluded.referrer_id, created_at = excluded.created_at, converted_at = excluded.converted_at;
      end if;
    else
      return new; -- tanpa pengajak yang sah: tanpa komisi
    end if;

    insert into public.affiliate_commissions (order_id, referrer_id, buyer_id, product, order_amount, amount, available_at, level)
    values (new.id, v_ref, new.user_id, new.product, new.base_amount, floor(new.base_amount * v_rate / 100.0), now() + make_interval(days => v_hold), 1)
    on conflict (order_id, level) do nothing;

    -- Bonus jaringan: pengajak dari pengajak (tingkat 2), lalu satu tingkat lagi (tingkat 3). Berhenti di 3.
    -- Hanya dari pembelian nyata. Penerima wajib aktif Plus/Pro AI; bila tidak, bagiannya tetap milik EClub.
    v_seen := array[new.user_id, v_ref];
    v_up := v_ref;
    for v_lvl in 2..3 loop
      select referrer_id into v_up from public.referrals where user_id = v_up;
      exit when v_up is null or v_up = any(v_seen);
      v_seen := v_seen || v_up;
      v_pct := case v_lvl when 2 then v_r2 else v_r3 end;
      if v_pct > 0 and exists (select 1 from public.profiles where id = v_up and (
           (plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'))) then
        insert into public.affiliate_commissions (order_id, referrer_id, buyer_id, product, order_amount, amount, available_at, level)
        values (new.id, v_up, new.user_id, new.product, new.base_amount, floor(new.base_amount * v_pct / 100.0), now() + make_interval(days => v_hold), v_lvl)
        on conflict (order_id, level) do nothing;
      end if;
    end loop;
  elsif old.status = 'paid' and new.status <> 'paid' then
    update public.affiliate_commissions set status = 'cancelled' where order_id = new.id;
  end if;
  return new;
end;
$$;

-- 4. Halaman Affiliate: jaringan, hasil per tingkat, pohon
create or replace function public.my_affiliate() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_code text; v_name text; b record; v_lock int;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  select ref_code, full_name into v_code, v_name from public.profiles where id = v_uid;
  if v_code is null then
    for i in 1..20 loop
      v_code := upper(left(regexp_replace(coalesce(split_part(v_name, ' ', 1), 'EC'), '[^A-Za-z]', '', 'g') || 'EC', 6)) || (100 + floor(random() * 900))::int;
      begin
        update public.profiles set ref_code = v_code where id = v_uid;
        exit;
      exception when unique_violation then v_code := null;
      end;
    end loop;
  end if;
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_lock_days'), 60) into v_lock;
  select * into b from public.aff_balance(v_uid);
  return jsonb_build_object(
    'code', v_code,
    'referrals', (select count(*) from public.referrals where referrer_id = v_uid),
    'buyers', (select count(distinct buyer_id) from public.affiliate_commissions where referrer_id = v_uid and status = 'active'),
    'lock_days', v_lock,
    'in_window', (select count(*) from public.referrals where referrer_id = v_uid and converted_at is null
                    and created_at > now() - make_interval(days => v_lock)),
    'locked', coalesce((select jsonb_agg(x order by (x->>'days_left')::int) from (
        select jsonb_build_object(
          'name', coalesce(left(split_part(p.full_name, ' ', 1), 1) || repeat('•', 3), 'Teman'),
          'days_left', greatest(0, ceil(extract(epoch from (r.created_at + make_interval(days => v_lock) - now())) / 86400))::int) as x
        from public.referrals r left join public.profiles p on p.id = r.user_id
        where r.referrer_id = v_uid and r.converted_at is null and r.created_at > now() - make_interval(days => v_lock)
        order by r.created_at limit 30) s), '[]'::jsonb),
    'rates', jsonb_build_array(
        coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate'), 20),
        coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate_l2'), 5),
        coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate_l3'), 2)),
    'net', jsonb_build_object(
        'l1', (select count(*) from public.referrals where referrer_id = v_uid),
        'l2', (select count(*) from public.referrals r2 join public.referrals r1 on r1.user_id = r2.referrer_id
                 where r1.referrer_id = v_uid and r2.user_id <> v_uid),
        'l3', (select count(*) from public.referrals r3 join public.referrals r2 on r2.user_id = r3.referrer_id
                 join public.referrals r1 on r1.user_id = r2.referrer_id
                 where r1.referrer_id = v_uid and r3.user_id <> v_uid and r2.user_id <> v_uid)),
    'earned', jsonb_build_object(
        'l1', (select coalesce(sum(amount), 0) from public.affiliate_commissions where referrer_id = v_uid and status = 'active' and level = 1),
        'l2', (select coalesce(sum(amount), 0) from public.affiliate_commissions where referrer_id = v_uid and status = 'active' and level = 2),
        'l3', (select coalesce(sum(amount), 0) from public.affiliate_commissions where referrer_id = v_uid and status = 'active' and level = 3)),
    -- Pohon jaringan: teman langsung (nama disamarkan) + berapa teman yang mereka ajak.
    'tree', coalesce((select jsonb_agg(x order by (x->>'sub')::int desc, x->>'name') from (
        select jsonb_build_object(
          'name', coalesce(left(split_part(p.full_name, ' ', 1), 1) || repeat('•', 3), 'Teman'),
          'plus', (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())),
          'sub', (select count(*) from public.referrals r2 where r2.referrer_id = r1.user_id and r2.user_id <> v_uid),
          'sub2', (select count(*) from public.referrals r3 join public.referrals r2 on r2.user_id = r3.referrer_id
                    where r2.referrer_id = r1.user_id and r3.user_id <> v_uid and r2.user_id <> v_uid)) as x
        from public.referrals r1 left join public.profiles p on p.id = r1.user_id
        where r1.referrer_id = v_uid order by r1.created_at desc limit 50) s), '[]'::jsonb),
    'pending', b.pending, 'available', b.available, 'requested', b.requested, 'paid', b.paid,
    'commissions', coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
        select jsonb_build_object('created_at', c.created_at, 'product', c.product, 'amount', c.amount, 'status', c.status, 'available_at', c.available_at, 'level', c.level,
          'buyer', coalesce(left(split_part(p.full_name, ' ', 1), 1) || repeat('•', 3), 'Member')) as x
        from public.affiliate_commissions c left join public.profiles p on p.id = c.buyer_id
        where c.referrer_id = v_uid order by c.created_at desc limit 50) s), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount, 'status', status, 'note', note, 'created_at', created_at) order by created_at desc)
        from public.affiliate_payouts where user_id = v_uid), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.my_affiliate() from public, anon;
grant execute on function public.my_affiliate() to authenticated;
