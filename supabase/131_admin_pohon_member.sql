-- =====================================================================
-- 131 · Admin atur pohon affiliate dari daftar SEMUA member (25 Des 2026, Ridha)
--
-- admin_member_referrers(q, filter, offset): semua member (Gratis maupun berbayar), 50 per halaman,
--   lengkap dengan paket, pengajak, dan status (sudah bayar / terkunci / dipasang admin).
--   filter: 'all' | 'free' | 'paid' | 'none' (belum punya pengajak).
-- Member tanpa pengajak = otomatis "di bawah Admin EClub": tidak ada baris referrals, jadi
--   komisinya tetap milik EClub (bukan komisi yang harus dibayar) dan sebelum pembayaran pertama
--   ia masih bisa beralih lewat link / kupon member (aturan SQL 128).
-- _find_member kini juga menerima id member (dipakai tombol "Ganti" di daftar).
-- Butuh SQL 128. Aman dijalankan ulang.
-- =====================================================================

create or replace function public._find_member(p text) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select id from public.profiles
       where trim(p) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and id = trim(p)::uuid limit 1),
    (select id from public.profiles where ref_code = upper(trim(p)) limit 1),
    (select id from auth.users where lower(email) = lower(trim(p)) limit 1),
    (select id from public.profiles where lower(username) = lower(trim(both '@' from trim(p))) limit 1));
$$;
revoke all on function public._find_member(text) from public, anon, authenticated;

create or replace function public.admin_member_referrers(p_q text default null, p_filter text default 'all', p_offset int default 0)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_lock int; v_q text := lower(trim(coalesce(p_q, ''))); v_total int; v_rows jsonb;
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = 'affiliate_lock_days'), 60) into v_lock;

  with m as (
    select p.id, p.full_name, p.username, p.ref_code, p.role, p.created_at, u.email,
      (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())) as paid,
      (p.pro_until is not null and p.pro_until > now()) as pro,
      (p.trial_ends_at is not null and p.trial_ends_at > now()) as trial,
      r.referrer_id, r.created_at as ref_at, r.converted_at, coalesce(r.fixed_by_admin, false) as by_admin,
      rp.full_name as ref_name, rp.ref_code as ref_code2
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join public.referrals r on r.user_id = p.id
    left join public.profiles rp on rp.id = r.referrer_id
    where p.role not in ('admin', 'super_admin')
      and (v_q = '' or lower(coalesce(p.full_name, '')) like '%' || v_q || '%' or lower(coalesce(u.email, '')) like '%' || v_q || '%'
           or lower(coalesce(p.username, '')) like '%' || v_q || '%' or lower(coalesce(p.ref_code, '')) like '%' || v_q || '%'
           or lower(coalesce(rp.full_name, '')) like '%' || v_q || '%')
  ), f as (
    select * from m where case coalesce(p_filter, 'all')
      when 'free' then not m.paid
      when 'paid' then m.paid
      when 'none' then m.referrer_id is null
      else true end
  )
  select (select count(*) from f),
    coalesce((select jsonb_agg(x) from (
      select jsonb_build_object(
        'id', f.id, 'name', f.full_name, 'username', f.username, 'email', f.email, 'code', f.ref_code,
        'joined', f.created_at,
        'tier', case when f.pro then 'pro' when f.paid then 'plus' when f.trial then 'trial' else 'free' end,
        'referrer', f.ref_name, 'referrer_code', f.ref_code2,
        'status', case
          when f.referrer_id is null then 'admin'
          when f.by_admin then 'fixed_admin'
          when f.converted_at is not null then 'bought'
          when f.ref_at > now() - make_interval(days => v_lock) then 'locked'
          else 'open' end,
        'locked_days', case when f.referrer_id is not null and f.converted_at is null and not f.by_admin
                              and f.ref_at > now() - make_interval(days => v_lock)
                            then ceil(extract(epoch from (f.ref_at + make_interval(days => v_lock) - now())) / 86400)::int end,
        'friends', (select count(*) from public.referrals r2 where r2.referrer_id = f.id)) as x
      from f order by f.created_at desc offset greatest(coalesce(p_offset, 0), 0) limit 50) s), '[]'::jsonb)
  into v_total, v_rows;

  return jsonb_build_object(
    'total', v_total,
    'rows', v_rows,
    'counts', jsonb_build_object(
      'all', (select count(*) from public.profiles where role not in ('admin', 'super_admin')),
      'none', (select count(*) from public.profiles p where p.role not in ('admin', 'super_admin')
                 and not exists (select 1 from public.referrals r where r.user_id = p.id))));
end;
$$;
revoke all on function public.admin_member_referrers(text, text, int) from public, anon;
grant execute on function public.admin_member_referrers(text, text, int) to authenticated;
