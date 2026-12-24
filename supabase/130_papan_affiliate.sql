-- =====================================================================
-- 130 · Papan peringkat affiliate (25 Des 2026, Ridha)
--
-- Yang dihitung: ORANG berbeda yang diajak LANGSUNG (tingkat 1) dan SUDAH MEMBAYAR.
--   * Pendaftar yang belum membayar, bonus jaringan tingkat 2/3, dan perpanjangan tidak menambah angka.
--   * Pembayaran yang dibatalkan otomatis tidak dihitung lagi.
--   * "Bulan ini" = teman yang PERTAMA KALI membayar lewat affiliate itu di bulan ini (WIB).
--   * Jumlah sama: yang lebih dulu mencapainya ada di atas.
-- Yang tampil: affiliate yang sedang aktif Plus / Pro AI. Admin tidak ikut.
-- Privasi: nama & avatar hanya tampil bila pemiliknya mengizinkan (profiles.affiliate_board, bawaan: tidak).
--   Selain itu cukup huruf depan. Nominal komisi tidak pernah dikirim.
-- Butuh SQL 110. Aman dijalankan ulang.
-- =====================================================================

alter table public.profiles add column if not exists affiliate_board boolean not null default false;
grant update (affiliate_board) on public.profiles to authenticated;

create or replace function public.affiliate_board(p_period text default 'month') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_from timestamptz;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  v_from := case when p_period = 'all' then '-infinity'::timestamptz
                 else date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' end;
  return (
    with firsts as (
      select c.referrer_id, c.buyer_id, min(c.created_at) as first_paid
      from public.affiliate_commissions c
      where c.level = 1 and c.status = 'active'
      group by c.referrer_id, c.buyer_id
    ), counted as (
      select f.referrer_id, count(*)::int as buyers, max(f.first_paid) as reached
      from firsts f
      join public.profiles p on p.id = f.referrer_id
      where f.first_paid >= v_from
        and p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())
        and coalesce(p.role, '') not in ('admin', 'super_admin')
      group by f.referrer_id
    ), ranked as (
      select c.*, (row_number() over w)::int as rank, lag(c.buyers) over w as above
      from counted c
      window w as (order by c.buyers desc, c.reached asc, c.referrer_id)
    )
    select jsonb_build_object(
      'total', (select count(*) from ranked),
      'me', (select jsonb_build_object('rank', r.rank, 'buyers', r.buyers,
                'need', case when r.above is null then 0 else r.above - r.buyers + 1 end)
             from ranked r where r.referrer_id = v_uid),
      'rows', coalesce((select jsonb_agg(jsonb_build_object(
          'rank', r.rank,
          'buyers', r.buyers,
          'me', r.referrer_id = v_uid,
          'name', case
            when p.affiliate_board or r.referrer_id = v_uid then
              trim(split_part(coalesce(nullif(trim(p.full_name), ''), 'Member'), ' ', 1) || ' ' ||
                coalesce(nullif(left(split_part(trim(p.full_name), ' ', 2), 1), '') || '.', ''))
            else coalesce(nullif(left(trim(p.full_name), 1), ''), 'M') || '•••' end,
          'avatar', case when p.affiliate_board or r.referrer_id = v_uid then p.avatar end
        ) order by r.rank)
        from ranked r join public.profiles p on p.id = r.referrer_id
        where r.rank <= 10), '[]'::jsonb))
  );
end;
$$;
revoke all on function public.affiliate_board(text) from public, anon;
grant execute on function public.affiliate_board(text) to authenticated;

notify pgrst, 'reload schema';
