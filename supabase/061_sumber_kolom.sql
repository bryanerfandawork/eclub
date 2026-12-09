-- 061: Laporan sumber pendaftar dengan kolom lengkap (last_* + landing_page) untuk Google Sheet otomatis.
-- Jalankan setelah PR-nya di-merge. Aman dijalankan ulang. Butuh SQL 060.
create or replace function public.admin_acquisition_rows(p_from timestamptz, p_to timestamptz)
returns table (row_type text, signup_at timestamptz, first_utm_source text, first_utm_medium text, first_utm_campaign text,
  first_utm_content text, last_utm_source text, last_utm_medium text, last_utm_campaign text, last_utm_content text,
  landing_page text, heard_from text, upgraded boolean, paket text, kupon text, nominal integer, paid_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_staff() then raise exception 'Khusus admin'; end if;
  return query
  with up as (
    select o.user_id, o.product, o.coupon_code, o.amount, o.paid_at
    from public.orders o where o.status = 'paid' and o.product like 'plus%'
  )
  select 'daftar'::text, u.created_at, a.first_utm_source, a.first_utm_medium, a.first_utm_campaign, a.first_utm_content,
    a.last_utm_source, a.last_utm_medium, a.last_utm_campaign, a.last_utm_content, a.landing_page, a.heard_from,
    (x.user_id is not null), x.product, x.coupon_code, x.amount, x.paid_at
  from auth.users u
  left join public.user_acquisition a on a.user_id = u.id
  left join lateral (select * from up where up.user_id = u.id order by up.paid_at asc limit 1) x on true
  where u.created_at >= p_from and u.created_at < p_to
  union all
  select 'upgrade'::text, u.created_at, a.first_utm_source, a.first_utm_medium, a.first_utm_campaign, a.first_utm_content,
    a.last_utm_source, a.last_utm_medium, a.last_utm_campaign, a.last_utm_content, a.landing_page, a.heard_from,
    true, up.product, up.coupon_code, up.amount, up.paid_at
  from up join auth.users u on u.id = up.user_id
  left join public.user_acquisition a on a.user_id = u.id
  where up.paid_at >= p_from and up.paid_at < p_to and u.created_at < p_from
  order by 2, 17;
end;
$$;
revoke execute on function public.admin_acquisition_rows(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_acquisition_rows(timestamptz, timestamptz) to authenticated, service_role;
