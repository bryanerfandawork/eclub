-- EClub SQL 170: Nyala Lagi jadi kegiatan rutin, harga baru, dan bonus peserta (1 Jan 2027)
-- Jalankan di Supabase SQL Editor sesudah SQL 168. Aman dijalankan ulang.
-- Peserta dan pesanan yang sudah ada tidak berubah. Sesudah ini jangan menjalankan ulang SQL 168.
--
--   * Satu halaman acara boleh punya banyak jadwal.
--   * Harga Nyala Lagi: Rp149.000 sampai 20 Jan, lalu Rp199.000. Member Plus/Pro AI Rp119.000. Didampingi Rp349.000.
--   * Bonus per paket, diatur di Admin > Jadwal. Mandiri: EClub Plus 1 bulan sesudah aktif 7 hari. Didampingi: EClub Pro AI 1 bulan.
--   * Link bahan peserta (lembar kerja dan bahan bonus), hanya terlihat oleh peserta yang terdaftar.

-- 1. Banyak jadwal untuk satu halaman
drop index if exists public.events_slug_key;
create index if not exists events_slug_starts on public.events (slug, starts_at) where slug is not null;

-- 2. Bonus dan bahan peserta
alter table public.events add column if not exists bonus_solo text check (bonus_solo in ('plus', 'pro'));
alter table public.events add column if not exists bonus_guided text check (bonus_guided in ('plus', 'pro'));
-- Syarat bonus paket Mandiri: mengisi EClub di sekian hari berbeda, dihitung sejak hari acara. 0 = langsung.
alter table public.events add column if not exists bonus_days integer not null default 7 check (bonus_days between 0 and 30);
alter table public.events add column if not exists materials_url text;

create table if not exists public.event_bonuses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  title text not null,
  kind text not null check (kind in ('plus', 'pro')),
  need_days integer not null default 0,
  from_date date not null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists event_bonuses_user on public.event_bonuses (user_id);
alter table public.event_bonuses enable row level security;
-- Hanya dibaca dan diubah lewat fungsi di bawah.
revoke all on public.event_bonuses from anon, authenticated;

-- 3. Jadwal Nyala Lagi yang akan datang. Harga hanya diganti bila masih harga lama (belum diubah admin).
update public.events set price = 199000, early_price = 149000, plus_price = 119000, guided_price = 349000
  where slug = 'nyala-lagi' and starts_at > now() and price = 149000 and early_price = 99000 and plus_price = 49000 and guided_price = 249000;
update public.events set bonus_solo = 'plus', bonus_guided = 'pro', bonus_days = 7
  where slug = 'nyala-lagi' and starts_at > now() and bonus_solo is null and bonus_guided is null;

-- 4. Pesanan lunas: bonus dicatat dari pengaturan acara. Bonus yang sudah diberikan ke pembeli lama tidak disentuh.
create or replace function public.orders_fulfill_items() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e public.events; v_tier text := coalesce(new.ref_tier, 'solo'); v_kind text;
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    if new.product = 'mentoring' then
      begin
        update public.mentoring_bookings set status = 'confirmed' where order_id = new.id and status = 'pending';
      exception when unique_violation then null; -- slot sudah diambil orang lain: admin menjadwalkan ulang manual
      end;
    elsif new.product = 'event' then
      select * into e from public.events where id = new.ref_id;
      if not found then return new; end if;
      insert into public.event_registrations (event_id, user_id, order_id, status, tier) values (new.ref_id, new.user_id, new.id, 'confirmed', v_tier)
      on conflict (event_id, user_id) do update set status = 'confirmed', order_id = excluded.order_id,
        tier = case when public.event_registrations.status = 'confirmed' and public.event_registrations.tier = 'guided' then 'guided' else excluded.tier end;
      v_kind := case when v_tier = 'guided' then e.bonus_guided else e.bonus_solo end;
      if v_kind is not null then
        insert into public.event_bonuses (user_id, event_id, order_id, title, kind, need_days, from_date)
        values (new.user_id, e.id, new.id, e.title, v_kind, case when v_tier = 'guided' then 0 else e.bonus_days end, (e.starts_at at time zone 'Asia/Jakarta')::date)
        on conflict (order_id) do nothing;
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- 5. Hari terisi sejak tanggal tertentu. Cara hitungnya sama dengan syarat Trial Plus (SQL 148).
create or replace function public._filled_days(p_user uuid, p_from date) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from (
    select action_date as day from public.daily_actions where user_id = p_user and done
    union select log_date from public.habit_logs where user_id = p_user
    union select entry_date from public.gratitude_entries where user_id = p_user
    union select tx_date from public.fin_transactions where user_id = p_user
    union select check_date from public.fin_checks where user_id = p_user
    union select day from public.tumbu_feeds where user_id = p_user
  ) d where d.day between p_from and (now() at time zone 'Asia/Jakarta')::date;
$$;
revoke all on function public._filled_days(uuid, date) from public, anon, authenticated;

-- 6. Bonus milik saya. Tanggal mulai mengikuti jadwal acara yang berlaku (bila acaranya digeser).
create or replace function public.my_event_bonuses() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'event_id', b.event_id, 'title', b.title, 'kind', b.kind, 'need', b.need_days,
      'done', case when b.need_days = 0 then 0 else least(b.need_days, public._filled_days(b.user_id, f.d)) end,
      'from', f.d, 'claimed_at', b.claimed_at) order by b.created_at), '[]'::jsonb)
  from public.event_bonuses b
  join public.orders o on o.id = b.order_id and o.status = 'paid'
  left join public.events e on e.id = b.event_id
  cross join lateral (select coalesce((e.starts_at at time zone 'Asia/Jakarta')::date, b.from_date) as d) f
  where b.user_id = auth.uid();
$$;
revoke all on function public.my_event_bonuses() from public, anon;
grant execute on function public.my_event_bonuses() to authenticated;

-- 7. Mengaktifkan bonus. Masa aktif dihitung dengan aturan yang sama seperti membeli (SQL 146): masa yang masih berjalan disambung.
create or replace function public.claim_event_bonus(p_bonus uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare b public.event_bonuses; v_from date; v_done integer; a record; v_bal integer;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  select * into b from public.event_bonuses where id = p_bonus and user_id = auth.uid() for update;
  if not found or not exists (select 1 from public.orders where id = b.order_id and status = 'paid') then raise exception 'Bonus tidak ditemukan'; end if;
  if b.claimed_at is not null then raise exception 'Bonus ini sudah diaktifkan'; end if;
  if b.need_days > 0 then
    v_from := coalesce((select (starts_at at time zone 'Asia/Jakarta')::date from public.events where id = b.event_id), b.from_date);
    v_done := public._filled_days(b.user_id, v_from);
    if v_done < b.need_days then raise exception 'Bonus terbuka sesudah Anda mengisi EClub di % hari berbeda. Saat ini % hari.', b.need_days, v_done; end if;
  end if;
  perform 1 from public.profiles where id = b.user_id for update;
  if b.kind = 'pro' and exists (select 1 from public.profiles where id = b.user_id and pro_until is not null and pro_until <= now()) then
    -- Sama seperti membeli Pro AI: sisa kredit dari masa yang sudah berakhir hangus.
    select coalesce(sum(delta), 0) into v_bal from public.ai_credits where user_id = b.user_id;
    if v_bal > 0 then insert into public.ai_credits (user_id, delta, reason) values (b.user_id, -v_bal, 'Hangus: masa Pro AI sebelumnya sudah berakhir'); end if;
  end if;
  select * into a from public._plan_after(b.user_id, case when b.kind = 'pro' then 'plus_pro_monthly' else 'plus_monthly' end);
  update public.profiles set plan = 'plus', plan_expires_at = a.plan_until, pro_until = a.pro_end, updated_at = now() where id = b.user_id;
  update public.event_bonuses set claimed_at = now() where id = b.id;
  return b.kind;
end;
$$;
revoke all on function public.claim_event_bonus(uuid) from public, anon;
grant execute on function public.claim_event_bonus(uuid) to authenticated;

-- 8. Daftar event: ditambah harga normal, batas harga awal, paket Didampingi, dan link bahan untuk peserta
create or replace function public.events_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'description', e.description, 'speaker', e.speaker, 'starts_at', e.starts_at,
      'duration_min', e.duration_min, 'price', public._event_price(e), 'plus_price', e.plus_price, 'capacity', e.capacity, 'regency', e.regency, 'location', e.location, 'slug', e.slug,
      'guided_price', e.guided_price,
      'seats', (select count(*) from public.event_registrations r where r.event_id = e.id and r.status = 'confirmed'),
      'registered', r.status = 'confirmed',
      'tier', case when r.status = 'confirmed' then r.tier end,
      'meet_link', case when r.status = 'confirmed' then e.meet_link end,
      'materials_url', case when r.status = 'confirmed' then e.materials_url end,
      'recording_url', case when r.status = 'confirmed' or public.has_plus() then e.recording_url end) order by e.starts_at desc)
    from public.events e left join public.event_registrations r on r.event_id = e.id and r.user_id = auth.uid()
    where e.published and e.starts_at > now() - interval '120 days'), '[]'::jsonb);
end;
$$;

notify pgrst, 'reload schema';

select 'SQL 170 selesai. Jadwal Nyala Lagi: ' || coalesce(string_agg(to_char(starts_at at time zone 'Asia/Jakarta', 'DD Mon YYYY') || ', harga ' || price || ', harga awal ' || coalesce(early_price::text, '-') || ', member ' || plus_price || ', Didampingi ' || coalesce(guided_price::text, '-'), ' | '), 'belum ada') as hasil
  from public.events where slug = 'nyala-lagi' and starts_at > now();
