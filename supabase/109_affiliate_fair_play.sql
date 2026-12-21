-- =====================================================================
-- 109 · Affiliate adil ("fair play") · masa kunci pengajak (21 Des 2026)
--
-- Aturan baru:
-- 1. Orang baru daftar lewat link member Y  →  Y TERKUNCI sebagai pengajak selama
--    `affiliate_lock_days` hari (bawaan 60) sejak daftar.
-- 2. Selama masa kunci, pembelian apa pun (hari ke-1, ke-10, ke-59) komisinya ke Y,
--    walaupun pembeli membuka link orang lain atau mengetik kupon member lain.
--    (Diskon kupon tetap berlaku untuk pembeli, hanya komisinya yang ke Y.)
-- 3. Bila pembeli SUDAH membeli dalam masa kunci, Y tetap dapat komisi pembelian
--    berikutnya (perpanjangan) selama `affiliate_months` bulan sejak daftar (aturan lama).
-- 4. Lewat masa kunci tanpa pembelian  →  kunci lepas. Pembelian berikutnya:
--    kupon/link member yang dipakai saat bayar yang menang (dan ia jadi pengajak baru);
--    tanpa kupon/link member  →  tanpa komisi (masuk ke EClub).
-- 5. Bila Y sedang tidak aktif Plus/Pro AI saat pembelian dalam masa kunci, komisi
--    jatuh ke pemilik kupon yang dipakai (bila ada), supaya tidak hangus.
--
-- Isi: kolom referrals.converted_at + setelan affiliate_lock_days + trigger komisi baru
--      + my_affiliate() menambah jumlah & daftar teman yang masih dalam masa kunci.
-- Aman dijalankan ulang.
-- =====================================================================

-- 1. Tanda "teman sudah pernah membeli lewat pengajak ini"
alter table public.referrals add column if not exists converted_at timestamptz;

update public.referrals r set converted_at = x.first_at
  from (select referrer_id, buyer_id, min(created_at) as first_at
          from public.affiliate_commissions where status = 'active' group by referrer_id, buyer_id) x
  where r.converted_at is null and x.referrer_id = r.referrer_id and x.buyer_id = r.user_id;

-- 2. Setelan masa kunci (bisa diubah di Admin > Paket > Kupon & affiliate)
insert into public.app_settings (key, value) values ('affiliate_lock_days', '60'::jsonb)
  on conflict (key) do nothing;

-- 3. Komisi saat pesanan lunas
create or replace function public.affiliate_on_paid() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ref uuid; v_rate int; v_hold int; v_months int; v_lock int;
  r public.referrals; v_locked boolean := false; v_coupon uuid;
begin
  if new.product like 'ai_credit%' then return new; end if; -- Kredit AI: tanpa komisi (harga promo tipis)
  if new.status = 'paid' and old.status is distinct from 'paid' then
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate'), 20),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_hold_days'), 7),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_months'), 12),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_lock_days'), 60)
      into v_rate, v_hold, v_months, v_lock;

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

    insert into public.affiliate_commissions (order_id, referrer_id, buyer_id, product, order_amount, amount, available_at)
    values (new.id, v_ref, new.user_id, new.product, new.base_amount, floor(new.base_amount * v_rate / 100.0), now() + make_interval(days => v_hold))
    on conflict (order_id) do nothing;
  elsif old.status = 'paid' and new.status <> 'paid' then
    update public.affiliate_commissions set status = 'cancelled' where order_id = new.id;
  end if;
  return new;
end;
$$;

-- 4. Halaman Affiliate member: tambah teman dalam masa kunci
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
    'pending', b.pending, 'available', b.available, 'requested', b.requested, 'paid', b.paid,
    'commissions', coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
        select jsonb_build_object('created_at', c.created_at, 'product', c.product, 'amount', c.amount, 'status', c.status, 'available_at', c.available_at,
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
