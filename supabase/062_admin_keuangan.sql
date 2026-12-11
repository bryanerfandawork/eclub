-- 062: Admin > Keuangan — dashboard statistik keuangan EClub (khusus Super Admin).
-- Jalankan setelah PR-nya di-merge. Aman dijalankan ulang.
-- Isi: tabel biaya tetap (hanya Super Admin yang bisa lihat/ubah) + fungsi ringkasan keuangan.

-- 1. Daftar biaya (hosting, database, domain, WhatsApp, biaya QRIS, dll)
--    per: 'month' = per bulan, 'year' = per tahun, 'percent' = persen dari pemasukan (mis. biaya QRIS).
create table if not exists public.admin_costs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  amount numeric not null default 0 check (amount >= 0),
  per text not null default 'month' check (per in ('month', 'year', 'percent')),
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);
alter table public.admin_costs enable row level security;
drop policy if exists admin_costs_super on public.admin_costs;
create policy admin_costs_super on public.admin_costs for all
  using (public.my_role() = 'super_admin') with check (public.my_role() = 'super_admin');
revoke all on public.admin_costs from anon;
grant select, insert, update, delete on public.admin_costs to authenticated;

-- Contoh awal (nominal 0, tinggal diisi). Hanya diisi kalau tabel masih kosong.
insert into public.admin_costs (name, amount, per, note)
select * from (values
  ('Vercel (hosting aplikasi)', 0::numeric, 'month', 'Hobby = gratis. Pro ±US$20/bulan.'),
  ('Supabase (database)', 0::numeric, 'month', 'Free = gratis. Pro ±US$25/bulan.'),
  ('Domain eclub.co.id', 0::numeric, 'year', 'Biaya perpanjangan domain per tahun.'),
  ('WhatsApp (Fonnte)', 0::numeric, 'month', 'Biaya langganan pengirim WhatsApp.'),
  ('Biaya QRIS / pembayaran', 0::numeric, 'percent', 'Persen potongan dari setiap pembayaran masuk.')
) v(name, amount, per, note)
where not exists (select 1 from public.admin_costs);

-- Kurs dolar untuk menghitung biaya AI (bisa diubah di Admin > Keuangan)
insert into public.app_settings (key, value) values ('usd_idr_rate', '16500') on conflict (key) do nothing;

-- 2. Ringkasan keuangan
create or replace function public.admin_finance(p_months integer default 12) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  v_months integer := greatest(1, least(36, coalesce(p_months, 12)));
  v_start timestamptz := (date_trunc('month', now() at time zone 'Asia/Jakarta') - make_interval(months => v_months - 1)) at time zone 'Asia/Jakarta';
begin
  perform public.require_admin(true);
  return (
    with paid as (
      select o.user_id, o.product, o.amount, coalesce(o.discount, 0) as discount, o.coupon_code, o.paid_at,
             date_trunc('month', o.paid_at at time zone 'Asia/Jakarta')::date as m,
             case when o.product in ('plus_monthly', 'plus_yearly') then 'plus'
                  when o.product in ('plus_pro_monthly', 'plus_pro_yearly') then 'pro'
                  when o.product like 'ai_credit%' then 'credit'
                  else 'other' end as grp
      from public.orders o where o.status = 'paid' and o.paid_at is not null
    ),
    last_sub as (  -- pesanan langganan terakhir per orang
      select distinct on (user_id) user_id, product, amount from paid
      where grp in ('plus', 'pro') order by user_id, paid_at desc
    ),
    first_pay as (select user_id, min(m) as m from paid group by user_id),
    act as (  -- status paket sekarang
      select p.id, coalesce(p.pro_until > now(), false) as is_pro,
             coalesce(p.trial_ends_at > now() and coalesce(p.plan_expires_at, 'infinity') <= p.trial_ends_at
               and coalesce(p.pro_until, '-infinity') <= now(), false) as is_trial,
             ls.product
      from public.profiles p left join last_sub ls on ls.user_id = p.id
      where p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())
    ),
    months as (
      select generate_series(date_trunc('month', v_start at time zone 'Asia/Jakarta')::date,
                             date_trunc('month', now() at time zone 'Asia/Jakarta')::date, interval '1 month')::date as m
    )
    select json_build_object(
      'generated_at', now(),
      'members', json_build_object(
        'total', (select count(*) from public.profiles),
        'new_this_month', (select count(*) from public.profiles where created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'),
        'ever_paid', (select count(distinct user_id) from paid),
        'trial', (select count(*) from act where is_trial),
        'plus_monthly', (select count(*) from act where not is_pro and not is_trial and product = 'plus_monthly'),
        'plus_yearly', (select count(*) from act where not is_pro and not is_trial and product = 'plus_yearly'),
        'plus_granted', (select count(*) from act where not is_pro and not is_trial and (product is null or product not in ('plus_monthly', 'plus_yearly'))),
        'pro_monthly', (select count(*) from act where is_pro and product = 'plus_pro_monthly'),
        'pro_yearly', (select count(*) from act where is_pro and product = 'plus_pro_yearly'),
        'pro_granted', (select count(*) from act where is_pro and (product is null or product not in ('plus_pro_monthly', 'plus_pro_yearly')))
      ),
      -- Perkiraan pemasukan rutin per bulan dari langganan yang masih aktif (tahunan dibagi 12)
      'mrr', (select coalesce(round(sum(case when ls.product like '%yearly' then ls.amount / 12.0 else ls.amount end)), 0)
              from act a join last_sub ls on ls.user_id = a.id
              where not a.is_trial and ((a.is_pro and ls.product like 'plus_pro%') or (not a.is_pro and ls.product in ('plus_monthly', 'plus_yearly')))),
      'commission_owed', (select coalesce(sum(amount), 0) from public.affiliate_commissions where status = 'active')
                         - (select coalesce(sum(amount), 0) from public.affiliate_payouts where status = 'paid'),
      'months', (select coalesce(json_agg(r order by r.m), '[]'::json) from (
        select to_char(mm.m, 'YYYY-MM') as m,
          (select count(*) from public.profiles where date_trunc('month', created_at at time zone 'Asia/Jakarta')::date = mm.m) as new_users,
          (select count(*) from first_pay f where f.m = mm.m) as new_payers,
          (select count(*) from paid where paid.m = mm.m) as orders,
          (select coalesce(sum(amount), 0) from paid where paid.m = mm.m and grp = 'plus') as rev_plus,
          (select coalesce(sum(amount), 0) from paid where paid.m = mm.m and grp = 'pro') as rev_pro,
          (select coalesce(sum(amount), 0) from paid where paid.m = mm.m and grp = 'credit') as rev_credit,
          (select coalesce(sum(amount), 0) from paid where paid.m = mm.m and grp = 'other') as rev_other,
          (select coalesce(sum(discount), 0) from paid where paid.m = mm.m) as discount,
          (select count(*) from paid where paid.m = mm.m and coupon_code is not null) as coupon_orders,
          (select coalesce(sum(c.amount), 0) from public.affiliate_commissions c
             where c.status = 'active' and date_trunc('month', c.created_at at time zone 'Asia/Jakarta')::date = mm.m) as commission,
          (select coalesce(sum(pp.amount), 0) from public.affiliate_payouts pp
             where pp.status = 'paid' and date_trunc('month', coalesce(pp.processed_at, pp.created_at) at time zone 'Asia/Jakarta')::date = mm.m) as payouts,
          (select coalesce(json_agg(t), '[]'::json) from (
             select u.model, sum(coalesce(u.input_tokens, 0)) as tokens_in, sum(coalesce(u.output_tokens, 0)) as tokens_out, count(*) as uses
             from public.ai_usage u where date_trunc('month', u.created_at at time zone 'Asia/Jakarta')::date = mm.m group by u.model) t) as ai
        from months mm) r)
    )
  );
end $$;
revoke execute on function public.admin_finance from public, anon;
grant execute on function public.admin_finance to authenticated;
