-- =====================================================================
-- 128 · Aturan affiliate baru (24 Des 2026, Ridha)
--
-- 1. Admin bisa memasang / memindahkan / melepas pengajak seorang member
--    (admin_set_referrer). Dicegah berputar (A mengajak B, B mengajak A). Semua perubahan dicatat
--    di referral_changes. Pengajak dari admin langsung tetap (tidak ikut masa kunci).
--    Berlaku untuk transaksi berikutnya; komisi lama tidak berubah.
-- 2. Komisi SELAMANYA: setelah pembayaran pertama, pengajak tetap untuk semua transaksi
--    berikutnya (affiliate_months tidak dipakai lagi). Hanya admin yang bisa memindahkan.
--    Penerima wajib aktif Plus / Pro AI saat transaksi; kalau sedang Gratis, komisinya hangus
--    (milik EClub), tidak dialihkan ke orang lain. Aktif lagi = komisi berikutnya jalan lagi.
--    Pencairan juga wajib sedang aktif Plus / Pro AI.
-- 3. Masa kunci link (affiliate_lock_days): kupon umum / kupon platform (NEWECLUB dll) dan kode
--    ulang tahun TIDAK mengubah pengajak. Kupon pribadi member lain MENGALIHKAN pengajak ke
--    pemilik kupon itu (sebelum pembayaran pertama).
--    Lewat masa kunci tanpa pembelian: kupon/link member saat bayar yang menang; tanpa itu tanpa komisi.
-- Bonus jaringan tingkat 2/3 (SQL 110) tetap. Butuh SQL 109-111. Aman dijalankan ulang.
-- =====================================================================

-- 1. Kolom & catatan perubahan
alter table public.referrals add column if not exists fixed_by_admin boolean not null default false;

create table if not exists public.referral_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  old_referrer uuid references auth.users (id) on delete set null,
  new_referrer uuid references auth.users (id) on delete set null,
  changed_by uuid references auth.users (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists referral_changes_user_idx on public.referral_changes (user_id, created_at desc);
alter table public.referral_changes enable row level security;
-- Hanya dibaca lewat fungsi admin (security definer). Tidak ada akses langsung.
revoke all on public.referral_changes from anon, authenticated;

-- 2. Komisi saat pesanan lunas
create or replace function public.affiliate_on_paid() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ref uuid; v_rate int; v_hold int; v_lock int; v_r2 int; v_r3 int;
  r public.referrals; v_fixed boolean := false; v_locked boolean := false; v_coupon uuid; v_personal boolean := false;
  v_up uuid; v_seen uuid[]; v_lvl int; v_pct int;
begin
  if new.product like 'ai_credit%' then return new; end if; -- Kredit AI: tanpa komisi
  if new.status = 'paid' and old.status is distinct from 'paid' then
    select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate'), 20),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_hold_days'), 7),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_lock_days'), 60),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate_l2'), 5),
           coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_rate_l3'), 2)
      into v_rate, v_hold, v_lock, v_r2, v_r3;

    v_coupon := case when new.coupon_referrer is not null and new.coupon_referrer <> new.user_id then new.coupon_referrer end;
    -- Kupon pribadi = kode yang dipakai adalah kode milik member itu sendiri (bukan kode umum/platform/ulang tahun).
    if v_coupon is not null then
      v_personal := exists (select 1 from public.profiles where id = v_coupon and ref_code = upper(trim(coalesce(new.coupon_code, ''))));
    end if;

    select * into r from public.referrals where user_id = new.user_id;
    if r.user_id is not null then
      v_fixed := r.converted_at is not null or r.fixed_by_admin;
      v_locked := not v_fixed and r.created_at > now() - make_interval(days => v_lock);
    end if;

    if v_fixed then
      v_ref := r.referrer_id;                                   -- sudah pernah bayar / dipasang admin: tetap selamanya
    elsif v_locked then
      v_ref := case when v_personal then v_coupon else r.referrer_id end; -- kupon member lain mengalihkan
    else
      v_ref := v_coupon;                                        -- kunci lepas / belum ada: kupon atau link saat bayar
    end if;
    if v_ref is null or v_ref = new.user_id then return new; end if;

    -- Pembayaran pertama mengikat pengajak selamanya (walau komisinya hangus karena ia sedang Gratis).
    if not v_fixed then
      insert into public.referrals (user_id, referrer_id, created_at, converted_at) values (new.user_id, v_ref, now(), now())
        on conflict (user_id) do update set
          referrer_id = excluded.referrer_id,
          created_at = case when public.referrals.referrer_id = excluded.referrer_id then public.referrals.created_at else excluded.created_at end,
          converted_at = excluded.converted_at;
      if r.user_id is not null and r.referrer_id <> v_ref then
        insert into public.referral_changes (user_id, old_referrer, new_referrer, note)
          values (new.user_id, r.referrer_id, v_ref, 'Kupon pribadi member lain dipakai saat bayar');
      end if;
    end if;

    -- Tingkat 1: penerima wajib aktif Plus/Pro AI; kalau tidak, hangus (milik EClub).
    if exists (select 1 from public.profiles where id = v_ref and (
         (plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'))) then
      insert into public.affiliate_commissions (order_id, referrer_id, buyer_id, product, order_amount, amount, available_at, level)
      values (new.id, v_ref, new.user_id, new.product, new.base_amount, floor(new.base_amount * v_rate / 100.0), now() + make_interval(days => v_hold), 1)
      on conflict (order_id, level) do nothing;
    end if;

    -- Bonus jaringan tingkat 2 dan 3 (aturan sama: penerima wajib aktif).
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

-- 3. Admin memasang / memindahkan / melepas pengajak.
--    p_member: email, kode affiliate, atau username member. p_referrer: kode / email / username; kosong = lepas.
create or replace function public._find_member(p text) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select id from public.profiles where ref_code = upper(trim(p)) limit 1),
    (select id from auth.users where lower(email) = lower(trim(p)) limit 1),
    (select id from public.profiles where lower(username) = lower(trim(both '@' from trim(p))) limit 1));
$$;
revoke all on function public._find_member(text) from public, anon, authenticated;

create or replace function public.admin_set_referrer(p_member text, p_referrer text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_ref uuid; v_old uuid; v_up uuid; i int;
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  v_user := public._find_member(coalesce(p_member, ''));
  if v_user is null then raise exception 'Member tidak ditemukan. Pakai email, kode affiliate, atau username.'; end if;
  select referrer_id into v_old from public.referrals where user_id = v_user;
  if coalesce(trim(p_referrer), '') = '' then
    if v_old is null then raise exception 'Member ini memang belum punya pengajak'; end if;
    delete from public.referrals where user_id = v_user;
  else
    v_ref := public._find_member(p_referrer);
    if v_ref is null then raise exception 'Pengajak tidak ditemukan. Pakai email, kode affiliate, atau username.'; end if;
    if v_ref = v_user then raise exception 'Member tidak bisa menjadi pengajak dirinya sendiri'; end if;
    -- Cegah berputar: pengajak baru tidak boleh berada di bawah member ini.
    v_up := v_ref;
    for i in 1..50 loop
      select referrer_id into v_up from public.referrals where user_id = v_up;
      exit when v_up is null;
      if v_up = v_user then raise exception 'Tidak bisa: pengajak itu ada di jaringan bawah member ini (pohonnya jadi berputar)'; end if;
    end loop;
    if v_old = v_ref then raise exception 'Pengajaknya sudah orang ini'; end if;
    insert into public.referrals (user_id, referrer_id, created_at, converted_at, fixed_by_admin) values (v_user, v_ref, now(), null, true)
      on conflict (user_id) do update set referrer_id = excluded.referrer_id, created_at = excluded.created_at, fixed_by_admin = true;
  end if;
  insert into public.referral_changes (user_id, old_referrer, new_referrer, changed_by, note)
    values (v_user, v_old, v_ref, auth.uid(), nullif(left(trim(coalesce(p_note, '')), 300), ''));
  return jsonb_build_object(
    'member', (select full_name from public.profiles where id = v_user),
    'referrer', (select full_name from public.profiles where id = v_ref));
end;
$$;
revoke all on function public.admin_set_referrer(text, text, text) from public, anon;
grant execute on function public.admin_set_referrer(text, text, text) to authenticated;

-- 4. Pencairan wajib sedang aktif Plus / Pro AI
create or replace function public.request_payout(p_amount bigint, p_bank text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_avail bigint; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and (
       (plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())) or role in ('admin', 'super_admin'))) then
    raise exception 'Pencairan komisi khusus member Plus atau Pro AI yang sedang aktif. Perpanjang dulu, saldo Anda tetap aman.';
  end if;
  if p_amount is null or p_amount < 100000 or p_amount % 100000 <> 0 then raise exception 'Pencairan harus kelipatan Rp100.000'; end if;
  if coalesce(length(trim(p_bank)), 0) < 8 then raise exception 'Isi bank, nomor rekening, dan nama pemilik'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  select available into v_avail from public.aff_balance(auth.uid());
  if p_amount > v_avail then raise exception 'Saldo yang bisa dicairkan belum cukup'; end if;
  insert into public.affiliate_payouts (user_id, amount, bank) values (auth.uid(), p_amount, left(trim(p_bank), 200)) returning id into v_id;
  return v_id;
end;
$$;
grant execute on function public.request_payout to authenticated;

-- 5. Halaman Affiliate member (pengajak dari admin tidak dihitung "terkunci")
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
    'in_window', (select count(*) from public.referrals where referrer_id = v_uid and converted_at is null and not fixed_by_admin
                    and created_at > now() - make_interval(days => v_lock)),
    'locked', coalesce((select jsonb_agg(x order by (x->>'days_left')::int) from (
        select jsonb_build_object(
          'name', coalesce(left(split_part(p.full_name, ' ', 1), 1) || repeat('•', 3), 'Teman'),
          'days_left', greatest(0, ceil(extract(epoch from (r.created_at + make_interval(days => v_lock) - now())) / 86400))::int) as x
        from public.referrals r left join public.profiles p on p.id = r.user_id
        where r.referrer_id = v_uid and r.converted_at is null and not r.fixed_by_admin and r.created_at > now() - make_interval(days => v_lock)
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

-- 6. Laporan admin (+ riwayat perubahan pengajak)
create or replace function public.admin_affiliate_report() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_lock int;
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_lock_days'), 60) into v_lock;
  return jsonb_build_object(
    'affiliates', coalesce((select jsonb_agg(a order by (a->>'earned_total')::bigint desc, (a->>'l1')::int desc) from (
      select jsonb_build_object(
        'id', p.id, 'name', p.full_name, 'code', p.ref_code, 'whatsapp', p.whatsapp,
        'plus', (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())) or p.role in ('admin', 'super_admin'),
        'upline', (select u.full_name from public.referrals r join public.profiles u on u.id = r.referrer_id where r.user_id = p.id),
        'upline_code', (select u.ref_code from public.referrals r join public.profiles u on u.id = r.referrer_id where r.user_id = p.id),
        'l1', (select count(*) from public.referrals r1 where r1.referrer_id = p.id),
        'l2', (select count(*) from public.referrals r2 join public.referrals r1 on r1.user_id = r2.referrer_id
                 where r1.referrer_id = p.id and r2.user_id <> p.id),
        'l3', (select count(*) from public.referrals r3 join public.referrals r2 on r2.user_id = r3.referrer_id
                 join public.referrals r1 on r1.user_id = r2.referrer_id
                 where r1.referrer_id = p.id and r3.user_id <> p.id and r2.user_id <> p.id),
        'in_window', (select count(*) from public.referrals r where r.referrer_id = p.id and r.converted_at is null and not r.fixed_by_admin
                        and r.created_at > now() - make_interval(days => v_lock)),
        'earned_l1', (select coalesce(sum(amount), 0) from public.affiliate_commissions where referrer_id = p.id and status = 'active' and level = 1),
        'earned_l2', (select coalesce(sum(amount), 0) from public.affiliate_commissions where referrer_id = p.id and status = 'active' and level = 2),
        'earned_l3', (select coalesce(sum(amount), 0) from public.affiliate_commissions where referrer_id = p.id and status = 'active' and level = 3),
        'earned_total', (select coalesce(sum(amount), 0) from public.affiliate_commissions where referrer_id = p.id and status = 'active'),
        'pending', b.pending, 'available', b.available, 'requested', b.requested, 'paid', b.paid,
        'friends', coalesce((select jsonb_agg(jsonb_build_object(
              'name', f.full_name,
              'joined', r.created_at,
              'bought', r.converted_at is not null,
              'locked_days', case when r.converted_at is null and not r.fixed_by_admin and r.created_at > now() - make_interval(days => v_lock)
                               then ceil(extract(epoch from (r.created_at + make_interval(days => v_lock) - now())) / 86400)::int end,
              'by_admin', r.fixed_by_admin,
              'plus', (f.plan = 'plus' and (f.plan_expires_at is null or f.plan_expires_at > now())),
              'sub', (select count(*) from public.referrals r2 where r2.referrer_id = r.user_id and r2.user_id <> p.id)
            ) order by r.created_at desc)
          from public.referrals r left join public.profiles f on f.id = r.user_id where r.referrer_id = p.id), '[]'::jsonb)
      ) as a
      from public.profiles p
      cross join lateral public.aff_balance(p.id) b
      where exists (select 1 from public.referrals r where r.referrer_id = p.id)
         or exists (select 1 from public.affiliate_commissions c where c.referrer_id = p.id)
      limit 500) s), '[]'::jsonb),
    'changes', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('at', c.created_at, 'member', m.full_name, 'old', o.full_name, 'new', n.full_name, 'by', b.full_name, 'note', c.note) as x
        from public.referral_changes c
        left join public.profiles m on m.id = c.user_id
        left join public.profiles o on o.id = c.old_referrer
        left join public.profiles n on n.id = c.new_referrer
        left join public.profiles b on b.id = c.changed_by
        order by c.created_at desc limit 50) s), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
      select jsonb_build_object('created_at', c.created_at, 'level', c.level, 'product', c.product, 'amount', c.amount,
          'order_amount', c.order_amount, 'status', c.status, 'earner', e.full_name, 'buyer', bu.full_name) as x
        from public.affiliate_commissions c
        left join public.profiles e on e.id = c.referrer_id
        left join public.profiles bu on bu.id = c.buyer_id
        order by c.created_at desc limit 100) s), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_affiliate_report() from public, anon;
grant execute on function public.admin_affiliate_report() to authenticated;
