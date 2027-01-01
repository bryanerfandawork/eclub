-- EClub SQL 168: event dengan harga awal, dua paket, dan halaman sendiri (webinar Nyala Lagi, Ridha, 31 Des 2026)
-- Jalankan di Supabase SQL Editor. Aman dijalankan ulang. Event lama tidak berubah harganya.
--
--   * Harga awal (early_price) berlaku sampai early_until, sesudah itu otomatis harga normal (price).
--   * Paket Didampingi (guided_price): termasuk EClub Plus 1 bulan, aktif sendiri saat pesanan lunas.
--   * Harga selalu dihitung di sini, bukan di halaman.

-- 1. Kolom baru
alter table public.events add column if not exists slug text;
alter table public.events add column if not exists early_price integer check (early_price >= 0);
alter table public.events add column if not exists early_until timestamptz;
alter table public.events add column if not exists guided_price integer check (guided_price > 0);
alter table public.events add column if not exists guided_capacity integer check (guided_capacity > 0);
create unique index if not exists events_slug_key on public.events (slug);

alter table public.event_registrations add column if not exists tier text not null default 'solo';
alter table public.event_registrations drop constraint if exists event_registrations_tier_check;
alter table public.event_registrations add constraint event_registrations_tier_check check (tier in ('solo', 'guided'));
alter table public.orders add column if not exists ref_tier text;

-- 2. Harga umum yang berlaku saat ini
create or replace function public._event_price(e public.events) returns integer
language sql stable set search_path = '' as $$
  select case when e.early_price is not null and e.early_until > now() then e.early_price else e.price end;
$$;
revoke all on function public._event_price(public.events) from public, anon, authenticated;

-- 3. Daftar event, dengan pilihan paket
drop function if exists public.register_event(uuid);
create or replace function public.register_event(p_event uuid, p_tier text default 'solo') returns uuid
language plpgsql security definer set search_path = '' as $$
declare e public.events; v_price integer; v_order public.orders; v_seats integer; v_guided integer; r public.event_registrations; v_tier text := coalesce(p_tier, 'solo');
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if v_tier not in ('solo', 'guided') then raise exception 'Paket tidak dikenal'; end if;
  perform pg_advisory_xact_lock(hashtext(p_event::text));
  select * into e from public.events where id = p_event and published;
  if not found or e.starts_at + make_interval(mins => e.duration_min) < now() then raise exception 'Event sudah selesai'; end if;
  if v_tier = 'guided' and e.guided_price is null then raise exception 'Paket Didampingi tidak tersedia di event ini'; end if;

  select * into r from public.event_registrations where event_id = p_event and user_id = auth.uid();
  if r.status = 'confirmed' then
    if v_tier = 'guided' and r.tier = 'solo' then raise exception 'Anda sudah terdaftar di paket Mandiri. Hubungi admin untuk pindah ke Didampingi.'; end if;
    return null;
  end if;

  select count(*), count(*) filter (where tier = 'guided') into v_seats, v_guided
    from public.event_registrations where event_id = p_event and status = 'confirmed';
  if e.capacity is not null and v_seats >= e.capacity then raise exception 'Maaf, kursi sudah penuh'; end if;
  if v_tier = 'guided' and e.guided_capacity is not null and v_guided >= e.guided_capacity then
    raise exception 'Kursi paket Didampingi sudah penuh. Paket Mandiri masih bisa dipilih.';
  end if;

  v_price := case when v_tier = 'guided' then e.guided_price when public.has_plus() then e.plus_price else public._event_price(e) end;
  if v_price <= 0 then
    insert into public.event_registrations (event_id, user_id, status, tier) values (p_event, auth.uid(), 'confirmed', v_tier)
    on conflict (event_id, user_id) do update set status = 'confirmed', tier = excluded.tier;
    return null;
  end if;

  -- Ganti paket sebelum membayar: pesanan paket yang lama ditutup supaya nominalnya tidak terpakai.
  update public.orders set status = 'cancelled'
    where user_id = auth.uid() and product = 'event' and ref_id = p_event and status = 'pending' and coalesce(ref_tier, 'solo') <> v_tier;
  v_order := public._make_order('event', p_event, 'Event · ' || e.title || case when v_tier = 'guided' then ' (Didampingi)' else '' end, v_price);
  update public.orders set ref_tier = v_tier where id = v_order.id;
  insert into public.event_registrations (event_id, user_id, order_id, status, tier) values (p_event, auth.uid(), v_order.id, 'pending', v_tier)
  on conflict (event_id, user_id) do update set order_id = excluded.order_id, tier = excluded.tier;
  return v_order.id;
end;
$$;
revoke all on function public.register_event(uuid, text) from public, anon;
grant execute on function public.register_event(uuid, text) to authenticated;

-- 4. Pesanan lunas. Pendaftaran dicari dari pesanannya sendiri, jadi QR lama yang telanjur dibayar tetap tercatat.
create or replace function public.orders_fulfill_items() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a record; v_tier text := coalesce(new.ref_tier, 'solo');
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    if new.product = 'mentoring' then
      begin
        update public.mentoring_bookings set status = 'confirmed' where order_id = new.id and status = 'pending';
      exception when unique_violation then null; -- slot sudah diambil orang lain: admin menjadwalkan ulang manual
      end;
    elsif new.product = 'event' and exists (select 1 from public.events where id = new.ref_id) then
      insert into public.event_registrations (event_id, user_id, order_id, status, tier) values (new.ref_id, new.user_id, new.id, 'confirmed', v_tier)
      on conflict (event_id, user_id) do update set status = 'confirmed', order_id = excluded.order_id,
        tier = case when public.event_registrations.status = 'confirmed' and public.event_registrations.tier = 'guided' then 'guided' else excluded.tier end;
      if v_tier = 'guided' then
        -- Bonus Plus 1 bulan, dengan hitungan yang sama seperti membeli Plus (SQL 146): masa yang masih berjalan disambung.
        perform 1 from public.profiles where id = new.user_id for update;
        select * into a from public._plan_after(new.user_id, 'plus_monthly');
        update public.profiles set plan = 'plus', plan_expires_at = a.plan_until, pro_until = a.pro_end, updated_at = now() where id = new.user_id;
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- 5. Daftar event untuk member dan halaman depan: harga yang berlaku sekarang + halaman event
create or replace function public.events_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'description', e.description, 'speaker', e.speaker, 'starts_at', e.starts_at,
      'duration_min', e.duration_min, 'price', public._event_price(e), 'plus_price', e.plus_price, 'capacity', e.capacity, 'regency', e.regency, 'location', e.location, 'slug', e.slug,
      'seats', (select count(*) from public.event_registrations r where r.event_id = e.id and r.status = 'confirmed'),
      'registered', r.status = 'confirmed',
      'tier', case when r.status = 'confirmed' then r.tier end,
      'meet_link', case when r.status = 'confirmed' then e.meet_link end,
      'recording_url', case when r.status = 'confirmed' or public.has_plus() then e.recording_url end) order by e.starts_at desc)
    from public.events e left join public.event_registrations r on r.event_id = e.id and r.user_id = auth.uid()
    where e.published and e.starts_at > now() - interval '120 days'), '[]'::jsonb);
end;
$$;

drop function if exists public.public_events();
create function public.public_events() returns table (id uuid, title text, speaker text, starts_at timestamptz, price integer, plus_price integer, regency text, location text, slug text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.speaker, e.starts_at, public._event_price(e), e.plus_price, e.regency, e.location, e.slug from public.events e
  where e.published and e.starts_at > now() order by e.starts_at limit 3;
$$;
grant execute on function public.public_events to anon, authenticated;

create or replace function public.admin_event_attendees(p_event uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('name', p.full_name, 'whatsapp', p.whatsapp, 'at', r.created_at, 'tier', r.tier) order by r.created_at)
    from public.event_registrations r left join public.profiles p on p.id = r.user_id where r.event_id = p_event and r.status = 'confirmed'), '[]'::jsonb);
end;
$$;

-- 6. Webinar Nyala Lagi. Harga, tanggal, kursi, dan link Zoom bisa diubah di Admin > Jadwal.
insert into public.events (slug, title, description, speaker, starts_at, duration_min, price, plus_price, early_price, early_until, guided_price, guided_capacity, capacity)
values ('nyala-lagi', 'Nyala Lagi: Dari Stuck dan Pusing, Jadi Tahu Mulai dari Mana',
  'Pelatihan pengembangan diri online 2,5 jam untuk Anda yang merasa stuck dan pusing harus mulai dari mana. Berisi fakta, data, dan cara nyala lagi, lalu Anda memilih satu fokus dan menyusun rencana 90 hari.',
  'Bryan Erfanda Putra', '2027-01-30 09:00+07', 150, 149000, 49000, 99000, '2027-01-21 00:00+07', 249000, 30, 100)
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
