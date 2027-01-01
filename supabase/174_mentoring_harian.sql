-- EClub SQL 174: Mentoring 1-on-1 terbuka setiap hari, dan paket Didampingi mendapat 1 sesi mentoring (1 Jan 2027)
-- Jalankan di Supabase SQL Editor sesudah SQL 170. Aman dijalankan ulang: pengaturan yang sudah diubah admin tidak ditimpa.
-- Sesudah ini jangan menjalankan ulang SQL 013, 168, atau 170.
--
--   * Setiap hari pukul 13, 14, 20, dan 21 WIB, masing-masing 1 jam, selalu terbuka 14 hari ke depan.
--   * Satu jam tidak bisa dipesan dua orang, walau ada slot lain yang waktunya bertumpuk.
--   * Admin bisa menutup satu hari, satu jam, atau membatalkan sesi. Member yang sesinya dibatalkan memilih jam baru tanpa membayar lagi.
--   * Harga Rp750.000, harga perkenalan Rp499.000 sampai 31 Januari 2027, member Plus dan Pro AI Rp399.000. Diubah di Admin.
--   * Didampingi dibatasi 10 orang. Sesi mentoringnya dipakai paling lambat 30 hari sesudah hari pelatihan.
--   * Pembeli paket Didampingi yang lama tetap mendapat bonus lamanya.

-- 1. Pengaturan jadwal harian (satu baris)
create table if not exists public.mentoring_schedule (
  id boolean primary key default true check (id),
  active boolean not null default true,
  hours integer[] not null default '{13,14,20,21}',
  duration_min integer not null default 60 check (duration_min between 15 and 240),
  days_ahead integer not null default 14 check (days_ahead between 1 and 60),
  mentor text not null default 'Bryan Erfanda Putra',
  topic text not null default 'Mentoring 1-on-1',
  meet_link text,
  price integer not null default 750000 check (price >= 0),
  plus_price integer not null default 399000 check (plus_price >= 0),
  -- Harga perkenalan: berlaku sampai intro_until, sesudah itu otomatis kembali ke price.
  intro_price integer check (intro_price > 0),
  intro_until timestamptz,
  check (intro_price is null or (intro_until is not null and intro_price < price))
);
insert into public.mentoring_schedule (id, intro_price, intro_until) values (true, 499000, '2027-02-01 00:00+07') on conflict (id) do nothing;
alter table public.mentoring_schedule enable row level security;
revoke all on public.mentoring_schedule from anon, authenticated;
grant select, update on public.mentoring_schedule to authenticated;
drop policy if exists "staf atur jadwal mentoring" on public.mentoring_schedule;
create policy "staf atur jadwal mentoring" on public.mentoring_schedule for all to authenticated using (public.is_staff()) with check (public.is_staff());

create table if not exists public.mentoring_off_days (day date primary key);
alter table public.mentoring_off_days enable row level security;
revoke all on public.mentoring_off_days from anon, authenticated;
grant select, insert, delete on public.mentoring_off_days to authenticated;
drop policy if exists "staf tutup hari mentoring" on public.mentoring_off_days;
create policy "staf tutup hari mentoring" on public.mentoring_off_days for all to authenticated using (public.is_staff()) with check (public.is_staff());

alter table public.mentoring_slots add column if not exists auto boolean not null default false;
alter table public.mentoring_slots add column if not exists closed boolean not null default false;
create unique index if not exists mentoring_slots_auto on public.mentoring_slots (starts_at) where auto;

-- 2. Sesi mentoring yang sudah dimiliki: bonus Didampingi, atau pengganti sesi yang dibatalkan admin
create table if not exists public.mentoring_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  booking_id uuid references public.mentoring_bookings (id) on delete set null,
  -- Kosong = bonus acara berlaku sampai 30 hari sesudah acara, sesi yang dibayar tidak ada batasnya.
  valid_until date,
  created_at timestamptz not null default now()
);
create index if not exists mentoring_credits_user on public.mentoring_credits (user_id);
alter table public.mentoring_credits enable row level security;
-- Hanya dibaca dan diubah lewat fungsi di bawah.
revoke all on public.mentoring_credits from anon, authenticated;

alter table public.events add column if not exists guided_mentoring boolean not null default false;

-- Nyala Lagi yang akan datang: Didampingi = bonus Mandiri (Plus 1 bulan) + 1 sesi mentoring, menggantikan Pro AI. Kuotanya 10 orang.
update public.events set guided_mentoring = true, bonus_guided = 'plus', guided_capacity = 10
  where slug = 'nyala-lagi' and starts_at > now() and bonus_guided = 'pro' and not guided_mentoring;

-- 3. Mengisi jadwal ke depan. Dipanggil setiap daftar dibuka, jadi tidak perlu tugas terjadwal.
create or replace function public._mentoring_fill() returns void
language plpgsql security definer set search_path = '' as $$
declare c public.mentoring_schedule;
begin
  select * into c from public.mentoring_schedule;
  if not found or not c.active then return; end if;
  insert into public.mentoring_slots (mentor, topic, starts_at, duration_min, price, plus_price, meet_link, auto)
  select c.mentor, c.topic, t.at, c.duration_min, c.price, c.plus_price, c.meet_link, true
  from generate_series(0, c.days_ahead) d
  cross join unnest(c.hours) h
  cross join lateral (select (((now() at time zone 'Asia/Jakarta')::date + d)::timestamp + make_interval(hours => h)) at time zone 'Asia/Jakarta' as at) t
  where t.at > now()
    and not exists (select 1 from public.mentoring_slots s where s.auto and s.starts_at = t.at)
  on conflict (starts_at) where auto do nothing;
end;
$$;
revoke all on function public._mentoring_fill() from public, anon, authenticated;

-- Slot masih dibuka: tidak ditutup admin, bukan hari libur, dan jamnya masih ada di pengaturan.
create or replace function public._slot_open(s public.mentoring_slots) returns boolean
language sql stable security definer set search_path = '' as $$
  select not s.closed
    and not exists (select 1 from public.mentoring_off_days o where o.day = (s.starts_at at time zone 'Asia/Jakarta')::date)
    and (not s.auto or exists (select 1 from public.mentoring_schedule c where c.active
      and extract(hour from s.starts_at at time zone 'Asia/Jakarta')::int = any (c.hours)));
$$;
revoke all on function public._slot_open(public.mentoring_slots) from public, anon, authenticated;

-- Terpakai bila ada pesanan lain di waktu yang bertumpuk, termasuk di slot lain (mentornya satu orang).
create or replace function public._slot_taken(p_slot uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mentoring_slots s
    join public.mentoring_slots x on x.starts_at < s.starts_at + make_interval(mins => s.duration_min) and x.starts_at + make_interval(mins => x.duration_min) > s.starts_at
    join public.mentoring_bookings b on b.slot_id = x.id
    left join public.orders o on o.id = b.order_id
    where s.id = p_slot and (b.status in ('confirmed', 'done') or (b.status = 'pending' and o.status = 'pending' and o.expires_at > now() and b.user_id <> coalesce(auth.uid(), gen_random_uuid())))
  );
$$;
revoke all on function public._slot_taken(uuid) from public, anon, authenticated;

-- Harga umum yang berlaku sekarang. Slot harian mengikuti pengaturan, slot buatan admin memakai harganya sendiri.
create or replace function public._mentoring_price(s public.mentoring_slots, p_plus boolean) returns integer
language sql stable security definer set search_path = '' as $$
  select case when not s.auto then case when p_plus then s.plus_price else s.price end
    else (select case when p_plus then least(c.plus_price, n.now) else n.now end from public.mentoring_schedule c
      cross join lateral (select case when c.intro_price is not null and c.intro_until > now() then c.intro_price else c.price end as now) n) end;
$$;
revoke all on function public._mentoring_price(public.mentoring_slots, boolean) from public, anon, authenticated;

-- Semua sesi yang belum dipakai: berlaku mulai hari acaranya sampai 30 hari sesudahnya. Kosong = tanpa batas.
create or replace function public._mentoring_credits_open() returns table (id uuid, user_id uuid, title text, from_date date, until_date date)
language sql stable security definer set search_path = '' as $$
  select k.id, k.user_id, e.title, (e.starts_at at time zone 'Asia/Jakarta')::date, coalesce(k.valid_until, (e.starts_at at time zone 'Asia/Jakarta')::date + 30)
  from public.mentoring_credits k
  join public.orders o on o.id = k.order_id and o.status = 'paid'
  left join public.events e on e.id = k.event_id
  left join public.mentoring_bookings b on b.id = k.booking_id
  where b.id is null or b.status = 'cancelled';
$$;
revoke all on function public._mentoring_credits_open() from public, anon, authenticated;

-- Sesi milik member yang bisa dipakai untuk satu jadwal. Yang paling cepat habis dipakai lebih dulu.
create or replace function public._mentoring_credit(p_user uuid, p_at timestamptz) returns uuid
language sql stable security definer set search_path = '' as $$
  select k.id from public._mentoring_credits_open() k
  where k.user_id = p_user
    and (p_at at time zone 'Asia/Jakarta')::date >= coalesce(k.from_date, '-infinity')
    and (p_at at time zone 'Asia/Jakarta')::date <= coalesce(k.until_date, 'infinity')
  order by k.until_date nulls last limit 1;
$$;
revoke all on function public._mentoring_credit(uuid, timestamptz) from public, anon, authenticated;

-- Untuk kartu di Hari ini dan Mentoring: sesi yang belum dipakai dan belum lewat batasnya.
create or replace function public.my_mentoring_credits() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', k.title, 'from', k.from_date, 'until', k.until_date) order by k.until_date nulls last), '[]'::jsonb)
  from public._mentoring_credits_open() k
  where k.user_id = auth.uid() and coalesce(k.until_date, 'infinity') >= (now() at time zone 'Asia/Jakarta')::date;
$$;
revoke all on function public.my_mentoring_credits() from public, anon;
grant execute on function public.my_mentoring_credits() to authenticated;

-- Pengingat harian: sesi yang habis 7 atau 2 hari lagi, dan yang baru terbuka hari ini atau kemarin. Hanya dipanggil server.
create or replace function public.mentoring_credits_due() returns table (id uuid, user_id uuid, title text, until_date date, stage text)
language sql stable security definer set search_path = '' as $$
  select k.id, k.user_id, k.title, k.until_date,
    case when k.until_date - t.d <= 2 then 'h2' when k.until_date - t.d <= 7 then 'h7' else 'buka' end
  from public._mentoring_credits_open() k cross join (select (now() at time zone 'Asia/Jakarta')::date as d) t
  where k.from_date is not null and t.d > k.from_date and k.until_date >= t.d
    and (k.until_date - t.d <= 7 or t.d - k.from_date <= 2);
$$;
revoke all on function public.mentoring_credits_due() from public, anon, authenticated;
grant execute on function public.mentoring_credits_due() to service_role;
grant select on public.mentoring_schedule to service_role;

-- 4. Daftar untuk member
create or replace function public.mentoring_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  perform public._mentoring_fill();
  return jsonb_build_object(
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'mentor', s.mentor, 'topic', s.topic, 'starts_at', s.starts_at, 'duration_min', s.duration_min,
        'price', public._mentoring_price(s, false), 'plus_price', public._mentoring_price(s, true),
        'list_price', case when s.auto then (select c.price from public.mentoring_schedule c) else s.price end,
        'owned', public._mentoring_credit(auth.uid(), s.starts_at) is not null) order by s.starts_at)
      from public.mentoring_slots s where s.starts_at > now() + interval '2 hours' and public._slot_open(s) and not public._slot_taken(s.id)), '[]'::jsonb),
    'mine', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'status', b.status, 'goal', b.goal, 'order_id', b.order_id, 'order_status', o.status,
        'mentor', s.mentor, 'topic', s.topic, 'starts_at', s.starts_at, 'duration_min', s.duration_min,
        'meet_link', case when b.status in ('confirmed', 'done') then s.meet_link end) order by s.starts_at desc)
      from public.mentoring_bookings b join public.mentoring_slots s on s.id = b.slot_id left join public.orders o on o.id = b.order_id
      where b.user_id = auth.uid() and b.status <> 'cancelled' and (b.status <> 'pending' or (o.status = 'pending' and o.expires_at > now()))), '[]'::jsonb),
    'intro_until', (select c.intro_until from public.mentoring_schedule c where c.active and c.intro_price is not null and c.intro_until > now()),
    'credits', public.my_mentoring_credits()
  );
end;
$$;
revoke all on function public.mentoring_overview() from public, anon;
grant execute on function public.mentoring_overview() to authenticated;

-- Halaman publik: beberapa jadwal terdekat tanpa data pribadi. Hanya dipanggil server.
create or replace function public.public_mentoring(p_limit integer default 6) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public._mentoring_fill();
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at) from (
    select s.id, s.mentor, s.topic, s.starts_at, s.duration_min, public._mentoring_price(s, false) as price, public._mentoring_price(s, true) as plus_price,
      case when s.auto then (select c.price from public.mentoring_schedule c) else s.price end as list_price
    from public.mentoring_slots s where s.starts_at > now() + interval '2 hours' and public._slot_open(s) and not public._slot_taken(s.id)
    order by s.starts_at limit least(greatest(p_limit, 1), 20)) x), '[]'::jsonb);
end;
$$;
revoke all on function public.public_mentoring(integer) from public, anon, authenticated;
grant execute on function public.public_mentoring(integer) to service_role;

-- 5. Pesan sesi. Null = langsung terkonfirmasi (gratis atau memakai sesi yang dimiliki), selain itu id pesanan.
create or replace function public.book_mentoring(p_slot uuid, p_goal text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.mentoring_slots; v_price integer; v_order public.orders; v_existing uuid; v_credit uuid; v_booking uuid;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  -- Satu kunci untuk semua slot, karena slot yang berbeda bisa bertumpuk waktunya.
  perform pg_advisory_xact_lock(hashtext('mentoring'));
  select * into s from public.mentoring_slots where id = p_slot;
  if not found or s.starts_at <= now() + interval '2 hours' or not public._slot_open(s) then raise exception 'Jadwal ini sudah tidak tersedia'; end if;
  if public._slot_taken(p_slot) then raise exception 'Maaf, jadwal ini baru saja dipesan orang lain'; end if;
  v_credit := public._mentoring_credit(auth.uid(), s.starts_at);
  v_price := case when v_credit is not null then 0 else public._mentoring_price(s, public.has_plus()) end;
  select id into v_existing from public.mentoring_bookings where slot_id = p_slot and user_id = auth.uid() and status = 'pending';
  if v_price <= 0 then
    if v_existing is not null then
      update public.orders set status = 'cancelled' where id = (select order_id from public.mentoring_bookings where id = v_existing) and status = 'pending';
      update public.mentoring_bookings set status = 'confirmed', order_id = null, goal = left(p_goal, 500) where id = v_existing returning id into v_booking;
    else
      insert into public.mentoring_bookings (slot_id, user_id, goal, status) values (p_slot, auth.uid(), left(p_goal, 500), 'confirmed') returning id into v_booking;
    end if;
    if v_credit is not null then update public.mentoring_credits set booking_id = v_booking where id = v_credit; end if;
    return null;
  end if;
  v_order := public._make_order('mentoring', p_slot, 'Mentoring 1-on-1 · ' || s.mentor || ' · ' || to_char(s.starts_at at time zone 'Asia/Jakarta', 'DD/MM HH24:MI'), v_price);
  if v_existing is not null then
    update public.mentoring_bookings set order_id = v_order.id, goal = left(p_goal, 500) where id = v_existing;
  else
    insert into public.mentoring_bookings (slot_id, user_id, order_id, goal) values (p_slot, auth.uid(), v_order.id, left(p_goal, 500));
  end if;
  return v_order.id;
end;
$$;
revoke all on function public.book_mentoring(uuid, text) from public, anon;
grant execute on function public.book_mentoring(uuid, text) to authenticated;

-- 6. Pesanan lunas. Dasarnya sama dengan SQL 170, ditambah sesi mentoring.
create or replace function public.orders_fulfill_items() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e public.events; v_tier text := coalesce(new.ref_tier, 'solo'); v_kind text; b public.mentoring_bookings;
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    if new.product = 'mentoring' then
      perform pg_advisory_xact_lock(hashtext('mentoring'));
      select * into b from public.mentoring_bookings where order_id = new.id and status = 'pending';
      -- Terlambat membayar dan jamnya sudah dipakai orang lain: uangnya menjadi satu sesi, member memilih jam baru.
      if b.id is null or exists (select 1 from public.mentoring_slots s
          join public.mentoring_slots x on x.starts_at < s.starts_at + make_interval(mins => s.duration_min) and x.starts_at + make_interval(mins => x.duration_min) > s.starts_at
          join public.mentoring_bookings o on o.slot_id = x.id and o.status in ('confirmed', 'done') where s.id = b.slot_id) then
        update public.mentoring_bookings set status = 'cancelled' where id = b.id;
        insert into public.mentoring_credits (user_id, order_id) values (new.user_id, new.id) on conflict (order_id) do nothing;
      else
        update public.mentoring_bookings set status = 'confirmed' where id = b.id;
      end if;
    elsif new.product = 'event' then
      select * into e from public.events where id = new.ref_id;
      if not found then return new; end if;
      insert into public.event_registrations (event_id, user_id, order_id, status, tier) values (new.ref_id, new.user_id, new.id, 'confirmed', v_tier)
      on conflict (event_id, user_id) do update set status = 'confirmed', order_id = excluded.order_id,
        tier = case when public.event_registrations.status = 'confirmed' and public.event_registrations.tier = 'guided' then 'guided' else excluded.tier end;
      v_kind := case when v_tier = 'guided' then e.bonus_guided else e.bonus_solo end;
      if v_kind is not null then
        -- Syarat hari aktif berlaku untuk bonus Plus di kedua paket. Pro AI di Didampingi tetap tanpa syarat.
        insert into public.event_bonuses (user_id, event_id, order_id, title, kind, need_days, from_date)
        values (new.user_id, e.id, new.id, e.title, v_kind, case when v_tier = 'guided' and v_kind = 'pro' then 0 else e.bonus_days end, (e.starts_at at time zone 'Asia/Jakarta')::date)
        on conflict (order_id) do nothing;
      end if;
      if v_tier = 'guided' and e.guided_mentoring then
        insert into public.mentoring_credits (user_id, order_id, event_id) values (new.user_id, new.id, e.id) on conflict (order_id) do nothing;
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- 7. Admin
create or replace function public.admin_mentoring() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  perform public._mentoring_fill();
  -- Slot harian yang lewat tanpa pesanan tidak perlu disimpan.
  delete from public.mentoring_slots s where s.auto and s.starts_at < now() - interval '1 day' and not exists (select 1 from public.mentoring_bookings b where b.slot_id = s.id);
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'mentor', s.mentor, 'topic', s.topic, 'starts_at', s.starts_at, 'duration_min', s.duration_min,
      'price', public._mentoring_price(s, false), 'plus_price', public._mentoring_price(s, true), 'meet_link', s.meet_link, 'auto', s.auto, 'open', public._slot_open(s), 'closed', s.closed,
      'booking', (select jsonb_build_object('id', b.id, 'name', p.full_name, 'whatsapp', p.whatsapp, 'goal', b.goal, 'status', b.status)
                  from public.mentoring_bookings b left join public.profiles p on p.id = b.user_id
                  where b.slot_id = s.id and b.status in ('confirmed', 'done') limit 1)) order by s.starts_at desc)
    from public.mentoring_slots s where s.starts_at > now() - interval '60 days'), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_mentoring() from public, anon;
grant execute on function public.admin_mentoring() to authenticated;

-- Membatalkan sesi yang sudah terkonfirmasi. Jamnya ditutup, dan member mendapat sesinya kembali. Mengembalikan id member.
create or replace function public.admin_cancel_mentoring(p_slot uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.mentoring_bookings;
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  perform pg_advisory_xact_lock(hashtext('mentoring'));
  select * into b from public.mentoring_bookings where slot_id = p_slot and status = 'confirmed' for update;
  if not found then raise exception 'Sesi ini tidak ditemukan'; end if;
  update public.mentoring_bookings set status = 'cancelled' where id = b.id;
  update public.mentoring_slots set closed = true where id = p_slot;
  -- Sesi dari bonus bisa dipakai lagi, dengan waktu paling sedikit 30 hari sejak dibatalkan. Sesi yang dibayar menjadi satu sesi baru.
  update public.mentoring_credits k set valid_until = greatest(k.valid_until, (now() at time zone 'Asia/Jakarta')::date + 30, (select (e.starts_at at time zone 'Asia/Jakarta')::date + 30 from public.events e where e.id = k.event_id))
    where k.booking_id = b.id and k.event_id is not null;
  if b.order_id is not null then
    insert into public.mentoring_credits (user_id, order_id) select b.user_id, o.id from public.orders o where o.id = b.order_id and o.status = 'paid'
    on conflict (order_id) do nothing;
  end if;
  return b.user_id;
end;
$$;
revoke all on function public.admin_cancel_mentoring(uuid) from public, anon;
grant execute on function public.admin_cancel_mentoring(uuid) to authenticated;

select public._mentoring_fill();
notify pgrst, 'reload schema';

select 'SQL 174 selesai. Slot mentoring terbuka: ' || (select count(*) from public.mentoring_slots s where s.starts_at > now() and public._slot_open(s))
  || '. Pembeli Didampingi lama (bonus lama tetap berlaku): ' || (select count(*) from public.event_registrations where status = 'confirmed' and tier = 'guided') as hasil;
