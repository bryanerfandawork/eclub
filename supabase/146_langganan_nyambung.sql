-- EClub SQL 146: masa langganan selalu nyambung (Ridha, 27 Des 2026)
-- Jalankan di Supabase SQL Editor. Aman dijalankan ulang. Tidak mengubah masa aktif siapa pun yang sudah berjalan.
--
-- Satu aturan untuk semua pembelian:
--   * Perpanjang paket yang sama  : masa baru ditambahkan di belakang masa yang masih berjalan.
--   * Plus lalu beli Pro AI       : Pro AI langsung mulai. Sisa Plus "dijeda" dan dilanjutkan sesudah Pro AI selesai.
--   * Pro AI lalu beli Plus       : Pro AI tetap jalan sampai habis, Plus dimulai sesudahnya.
-- Sebelumnya sisa Plus ikut terpakai selama Pro AI berjalan, dan Plus tanpa batas waktu bisa berubah jadi berbatas.

-- 1. Hitungan masa aktif sesudah membeli. Dipakai fulfill_order DAN pratinjau di aplikasi, jadi angkanya pasti sama.
create or replace function public._plan_after(p_user uuid, p_product text, out plan_until timestamptz, out pro_end timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  p record;
  v_len interval := case when p_product like '%yearly' then interval '1 year' else interval '1 month' end;
  v_active boolean;
  v_start timestamptz;
begin
  select plan, plan_expires_at, pro_until, trial_ends_at into p from public.profiles where id = p_user;
  v_active := coalesce(p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now()), false);
  pro_end := p.pro_until;

  if p_product in ('plus_monthly', 'plus_yearly') then
    if v_active and p.plan_expires_at is null then
      plan_until := null; -- tanpa batas waktu tetap tanpa batas waktu
    else
      plan_until := greatest(now(), case when v_active then p.plan_expires_at end, case when v_active then p.pro_until end) + v_len;
    end if;
  elsif p_product in ('plus_pro_monthly', 'plus_pro_yearly') then
    v_start := greatest(now(), case when v_active then p.pro_until end);
    pro_end := v_start + v_len;
    if v_active and p.plan_expires_at is null then
      plan_until := null;
    elsif v_active and p.plan_expires_at > v_start + interval '1 day' and p.plan_expires_at is distinct from p.trial_ends_at then
      plan_until := greatest(p.plan_expires_at + v_len, pro_end); -- sisa Plus yang sudah dibayar digeser, tidak hangus
    else
      plan_until := pro_end;
    end if;
  else
    raise exception 'Bukan produk langganan';
  end if;
end;
$$;
revoke all on function public._plan_after(uuid, text) from public, anon, authenticated;

-- 2. Pratinjau untuk member yang sedang login: "setelah bayar, aktif sampai ..."
create or replace function public.my_plan_preview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_object('plan_until', a.plan_until, 'pro_until', a.pro_end)), '{}'::jsonb)
  from unnest(array['plus_monthly', 'plus_yearly', 'plus_pro_monthly', 'plus_pro_yearly']) k
  cross join lateral public._plan_after(auth.uid(), k) a
  where auth.uid() is not null;
$$;
revoke all on function public.my_plan_preview() from public, anon;
grant execute on function public.my_plan_preview() to authenticated;

-- 3. Saat pesanan lunas (menggantikan versi SQL 047; bagian selain masa langganan tidak berubah)
create or replace function public.fulfill_order(p_order uuid, p_provider text, p_ref text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  a record;
  v_qty integer;
  v_bal integer;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.status = 'paid' then return; end if;
  update public.orders set status = 'paid', paid_at = now(), provider = p_provider, provider_ref = p_ref where id = o.id;

  if o.product in ('plus_monthly', 'plus_yearly', 'plus_pro_monthly', 'plus_pro_yearly') then
    -- Kunci baris member supaya dua pembayaran bersamaan tidak saling menimpa.
    perform 1 from public.profiles where id = o.user_id for update;
    if o.product like 'plus_pro%' then
      -- Kredit AI sisa dari masa Pro AI sebelumnya yang sudah berakhir: hangus.
      if exists (select 1 from public.profiles where id = o.user_id and pro_until is not null and pro_until <= now()) then
        select coalesce(sum(delta), 0) into v_bal from public.ai_credits where user_id = o.user_id;
        if v_bal > 0 then
          insert into public.ai_credits (user_id, delta, reason) values (o.user_id, -v_bal, 'Hangus: masa Pro AI sebelumnya sudah berakhir');
        end if;
      end if;
    end if;
    select * into a from public._plan_after(o.user_id, o.product);
    update public.profiles
      set plan = 'plus', plan_expires_at = a.plan_until, pro_until = a.pro_end, updated_at = now()
      where id = o.user_id;
  elsif o.product in ('ai_credit_s', 'ai_credit_m', 'ai_credit_l') then
    select coalesce((value #>> '{}')::integer, 0) into v_qty from public.app_settings where key = o.product || '_qty';
    -- Jumlah diambil dari judul pesanan (jumlah saat dipesan), cadangan: pengaturan sekarang.
    v_qty := coalesce(nullif(substring(o.title from '([0-9]+) kredit'), '')::integer, v_qty);
    if v_qty > 0 then
      insert into public.ai_credits (user_id, delta, reason, order_id) values (o.user_id, v_qty, 'Beli ' || o.title, o.id);
    end if;
  elsif o.product = 'course' and o.course_id is not null then
    insert into public.course_entitlements (user_id, course_id, source) values (o.user_id, o.course_id, 'order')
    on conflict do nothing;
  elsif o.product = 'disc_report' then
    insert into public.report_unlocks (user_id, report_key, source) values (o.user_id, 'disc', 'order')
    on conflict do nothing;
  end if;
end;
$$;
revoke execute on function public.fulfill_order(uuid, text, text) from public, anon, authenticated;
