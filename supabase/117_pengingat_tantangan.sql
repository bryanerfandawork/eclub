-- 117: Pengingat Tantangan + waktu sholat sesuai lokasi, tahap 2 (Ridha, 22 Des 2026). Jalankan setelah 116.
--   - reminder_places     : lokasi pilihan anggota untuk waktu sholat (dibulatkan 2 angka, sekitar 1 km). Kosong = memakai kota di profil.
--   - challenge_reminded  : catatan pengingat yang sudah terkirim, supaya tidak dobel (hanya server).
--   - challenge_state()   : ditambah lokasi, kota profil, dan apakah ada HP yang menerima notifikasi.
--   - Pengiriman memakai jadwal 5 menit yang sudah ada (SQL 042), jadi tidak ada jadwal baru.
-- Aman dijalankan ulang.

create table if not exists public.reminder_places (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  lat numeric(5, 2) not null check (lat between -90 and 90),
  lng numeric(6, 2) not null check (lng between -180 and 180),
  -- Menit dari UTC: WIB 420, WITA 480, WIT 540.
  tz smallint not null check (tz between -720 and 840),
  label text not null check (char_length(label) between 1 and 80),
  updated_at timestamptz not null default now()
);
alter table public.reminder_places enable row level security;
drop policy if exists reminder_places_own on public.reminder_places;
create policy reminder_places_own on public.reminder_places for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.reminder_places from anon;
grant select, insert, update, delete on public.reminder_places to authenticated;
grant all on public.reminder_places to service_role;

create table if not exists public.challenge_reminded (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  log_date date not null,
  k text not null check (char_length(k) between 1 and 20),
  sent_at timestamptz not null default now(),
  primary key (challenge_id, log_date, k)
);
create index if not exists challenge_reminded_date_idx on public.challenge_reminded (log_date);
alter table public.challenge_reminded enable row level security;
revoke all on public.challenge_reminded from anon, authenticated;
grant all on public.challenge_reminded to service_role;

create index if not exists challenges_remind_idx on public.challenges (id) where status = 'active' and remind @> '{"on": true}'::jsonb;

-- Semua yang dibutuhkan layar tantangan dalam satu panggilan (dipakai di kerangka aplikasi, jadi harus ringan).
create or replace function public.challenge_state() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with t as (select (now() at time zone 'Asia/Jakarta')::date as d),
  c as (
    select ch.*, coalesce(s.n, 0) as done_count, s.last_done
      from public.challenges ch
      left join lateral (select count(*) filter (where l.done) as n, max(l.log_date) filter (where l.done) as last_done
                           from public.challenge_logs l where l.challenge_id = ch.id) s on true
     where ch.user_id = auth.uid()
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id' || jsonb_build_object(
        'dream', (select d.title from public.dreams d where d.id = c.dream_id),
        'logs', coalesce((select jsonb_object_agg(l.log_date, jsonb_build_object('done', l.done, 'value', l.value, 'slots', l.slots, 'feel', l.feel, 'note', l.note))
                            from public.challenge_logs l, t where l.challenge_id = c.id and l.log_date >= t.d - 1), '{}'::jsonb)
      ) order by c.created_at)
      from c where c.status in ('active', 'paused') or (c.status = 'done' and c.celebrated_at is null)), '[]'::jsonb),
    'best', coalesce((select max(done_count) from c), 0),
    'place', (select jsonb_build_object('lat', r.lat, 'lng', r.lng, 'tz', r.tz, 'label', r.label) from public.reminder_places r where r.user_id = auth.uid()),
    'regency', (select p.regency from public.profiles p where p.id = auth.uid()),
    'push', exists (select 1 from public.push_subscriptions s where s.user_id = auth.uid()),
    'avatar', (select p.avatar from public.profiles p where p.id = auth.uid()),
    'gender', (select p.gender from public.profiles p where p.id = auth.uid())
  );
$$;
revoke execute on function public.challenge_state() from public, anon;
grant execute on function public.challenge_state() to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('challenge_remind', 'Pengingat Tantangan',
   'Jumlah jam pengingat per tantangan lewat notifikasi HP. Lebih dari 1 = juga bisa diingatkan 5 sampai 15 menit sebelum waktu sholat. Pengingat 5 waktu sholat sesuai lokasi selalu terbuka untuk semua paket.',
   1, 3, 3, 'jam per hari', true, 19)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
