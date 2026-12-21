-- =====================================================================
-- 111 · Admin > Affiliate: laporan per affiliate (21 Des 2026, Ridha)
--
-- admin_affiliate_report(): untuk staf.
--   affiliates : setiap member yang punya teman ajakan atau komisi: kode, status Plus,
--                jumlah orang tingkat 1/2/3, hasil per tingkat, saldo (menunggu, siap cair,
--                diproses, ditransfer), teman yang masih terkunci, dan siapa saja teman langsungnya.
--   recent     : 100 komisi terakhir (pembeli, penerima, tingkat, produk, status).
-- Butuh SQL 109 + 110. Aman dijalankan ulang.
-- =====================================================================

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
        'l1', (select count(*) from public.referrals r1 where r1.referrer_id = p.id),
        'l2', (select count(*) from public.referrals r2 join public.referrals r1 on r1.user_id = r2.referrer_id
                 where r1.referrer_id = p.id and r2.user_id <> p.id),
        'l3', (select count(*) from public.referrals r3 join public.referrals r2 on r2.user_id = r3.referrer_id
                 join public.referrals r1 on r1.user_id = r2.referrer_id
                 where r1.referrer_id = p.id and r3.user_id <> p.id and r2.user_id <> p.id),
        'in_window', (select count(*) from public.referrals r where r.referrer_id = p.id and r.converted_at is null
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
              'locked_days', case when r.converted_at is null and r.created_at > now() - make_interval(days => v_lock)
                               then ceil(extract(epoch from (r.created_at + make_interval(days => v_lock) - now())) / 86400)::int end,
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
