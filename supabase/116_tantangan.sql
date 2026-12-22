-- 116: Tantangan dengan Mode Fokus, tahap 1 (Ridha, 22 Des 2026).
--   - challenges      : satu baris per tantangan (pilihan atau buatan sendiri), masing-masing dengan lama sendiri (goal_days = jumlah hari yang harus terisi).
--   - challenge_logs  : laporan harian (centang / angka / per waktu), perasaan, catatan.
--   - Hitungan = jumlah hari terisi. Hari bolong TIDAK mengulang dari nol; hari pengganti otomatis ada di akhir.
--   - Setiap tantangan memakai satu baris Kebiasaan (habits.from_challenge). Centang keduanya selalu sama lewat trigger dua arah,
--     jadi makanan Teman Tumbuh, poin, konsisten, dan centang lewat WhatsApp ikut jalan tanpa isi dua kali.
--   - Momen otomatis Linimasa "Semua kebiasaan selesai" tidak memuat kebiasaan dari tantangan (ibadah itu pribadi).
--   - Disiapkan untuk tahap 2 & 3 (belum dipakai): remind (pengingat), review (evaluasi).
-- Aman dijalankan ulang.

alter table public.habits add column if not exists from_challenge boolean not null default false;

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  tpl text,
  title text not null,
  emoji text not null default '🎯',
  category text not null default 'lainnya',
  kind text not null default 'check',
  unit text,
  target numeric,
  slots jsonb not null default '[]'::jsonb,
  weekdays smallint[],
  at_hour smallint,
  goal_days int not null,
  start_date date not null default (now() at time zone 'Asia/Jakarta')::date,
  resumed_on date not null default (now() at time zone 'Asia/Jakarta')::date,
  dream_id uuid references public.dreams (id) on delete set null,
  habit_id uuid references public.habits (id) on delete set null,
  promise text,
  feel_before smallint,
  status text not null default 'active',
  remind jsonb not null default '{}'::jsonb,
  review jsonb not null default '{}'::jsonb,
  finished_at timestamptz,
  celebrated_at timestamptz,
  created_at timestamptz not null default now()
);
do $$ begin
  alter table public.challenges add constraint challenges_chk check (
    char_length(title) between 1 and 60
    and char_length(emoji) between 1 and 16
    and (tpl is null or tpl ~ '^[a-z0-9_]{2,32}$')
    and category in ('ibadah', 'kesehatan', 'keuangan', 'belajar', 'keluarga', 'pekerjaan', 'lainnya')
    and kind in ('check', 'number', 'slots')
    and (unit is null or char_length(unit) between 1 and 16)
    and (kind <> 'number' or (target is not null and target > 0 and target <= 1000000000))
    and jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) <= 8 and pg_column_size(slots) < 2000
    and (kind <> 'slots' or jsonb_array_length(slots) >= 1)
    and (weekdays is null or (cardinality(weekdays) between 1 and 7 and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]))
    and (at_hour is null or at_hour between 0 and 23)
    and goal_days between 1 and 1830
    and (promise is null or char_length(promise) <= 200)
    and (feel_before is null or feel_before between 1 and 5)
    and status in ('active', 'paused', 'done', 'stopped')
    and pg_column_size(remind) < 4000 and pg_column_size(review) < 8000
  );
exception when duplicate_object then null; end $$;
create index if not exists challenges_user_idx on public.challenges (user_id, status);
create index if not exists challenges_habit_idx on public.challenges (habit_id) where habit_id is not null;

create table if not exists public.challenge_logs (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  log_date date not null,
  done boolean not null default false,
  value numeric,
  slots text[] not null default '{}',
  feel smallint,
  note text,
  updated_at timestamptz not null default now(),
  primary key (challenge_id, log_date)
);
do $$ begin
  alter table public.challenge_logs add constraint challenge_logs_chk check (
    (value is null or value between 0 and 1000000000)
    and cardinality(slots) <= 8
    and (feel is null or feel between 1 and 5)
    and (note is null or char_length(note) <= 500)
  );
exception when duplicate_object then null; end $$;
create index if not exists challenge_logs_user_idx on public.challenge_logs (user_id, log_date desc);

alter table public.challenges enable row level security;
alter table public.challenge_logs enable row level security;
drop policy if exists challenges_own on public.challenges;
create policy challenges_own on public.challenges for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (habit_id is null or exists (select 1 from public.habits h where h.id = habit_id and h.user_id = auth.uid()))
    and (dream_id is null or exists (select 1 from public.dreams d where d.id = dream_id and d.user_id = auth.uid()))
  );
drop policy if exists challenge_logs_own on public.challenge_logs;
create policy challenge_logs_own on public.challenge_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.challenges c where c.id = challenge_id and c.user_id = auth.uid()));
grant select, insert, update, delete on public.challenges, public.challenge_logs to authenticated;
grant all on public.challenges, public.challenge_logs to service_role;

-- Laporan tantangan -> centang Kebiasaan + tandai selesai bila hari terisi sudah cukup.
create or replace function public.challenge_log_sync() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare c public.challenges; n int;
begin
  select * into c from public.challenges where id = new.challenge_id;
  if not found then return null; end if;
  if pg_trigger_depth() = 1 and c.habit_id is not null then
    if new.done then
      insert into public.habit_logs (habit_id, user_id, log_date) values (c.habit_id, new.user_id, new.log_date) on conflict do nothing;
    elsif tg_op = 'UPDATE' and old.done then
      delete from public.habit_logs where habit_id = c.habit_id and log_date = new.log_date;
    end if;
  end if;
  select count(*) into n from public.challenge_logs where challenge_id = c.id and done;
  if c.status = 'active' and new.done and n >= c.goal_days then
    update public.challenges set status = 'done', finished_at = now(), celebrated_at = null where id = c.id;
  elsif c.status = 'done' and c.celebrated_at is null and n < c.goal_days then
    update public.challenges set status = 'active', finished_at = null where id = c.id;
  end if;
  return null;
end $$;
drop trigger if exists challenge_log_sync on public.challenge_logs;
create trigger challenge_log_sync after insert or update on public.challenge_logs for each row execute function public.challenge_log_sync();

-- Centang Kebiasaan dari tempat lain (Hari ini, WhatsApp, Cerita ke Tumbu) -> laporan tantangan.
-- Penghapusan catatan lama (retensi / hapus akun) tidak mengubah laporan tantangan: hanya hari ini & kemarin yang disamakan.
create or replace function public.challenge_habit_sync() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare c public.challenges; v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if tg_op = 'INSERT' then
    for c in select * from public.challenges where habit_id = new.habit_id and status = 'active' and start_date <= new.log_date loop
      insert into public.challenge_logs as l (challenge_id, user_id, log_date, done, value, slots)
      values (c.id, c.user_id, new.log_date, true, c.target, coalesce((select array_agg(s ->> 'k') from jsonb_array_elements(c.slots) s), '{}'))
      on conflict (challenge_id, log_date) do update
        set done = true, value = greatest(coalesce(l.value, 0), excluded.value), slots = excluded.slots, updated_at = now();
    end loop;
  elsif old.log_date >= v_today - 1 then
    update public.challenge_logs l set done = false, value = null, slots = '{}', updated_at = now()
      from public.challenges ch
     where ch.id = l.challenge_id and ch.habit_id = old.habit_id and l.log_date = old.log_date and l.done
       and (ch.status = 'active' or (ch.status = 'done' and ch.celebrated_at is null));
  end if;
  return null;
end $$;
drop trigger if exists challenge_habit_sync on public.habit_logs;
create trigger challenge_habit_sync after insert or delete on public.habit_logs for each row execute function public.challenge_habit_sync();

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
    'avatar', (select p.avatar from public.profiles p where p.id = auth.uid()),
    'gender', (select p.gender from public.profiles p where p.id = auth.uid())
  );
$$;
revoke execute on function public.challenge_state() from public, anon;
grant execute on function public.challenge_state() to authenticated;

-- Linimasa: kebiasaan dari tantangan tidak ikut momen otomatis (isi ibadah tetap pribadi).
create or replace function public.tl_auto_habit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare total int; done int; icons text;
begin
  select count(*), string_agg(h.emoji, '' order by h.created_at) into total, icons from public.habits h
   where h.user_id = new.user_id and not h.archived and not h.from_challenge;
  select count(*) into done from public.habit_logs l join public.habits h on h.id = l.habit_id
   where l.user_id = new.user_id and l.log_date = new.log_date and not h.archived and not h.from_challenge;
  if total > 0 and done >= total then
    perform public.tl_auto(new.user_id, 'kebiasaan', 'Semua kebiasaan hari ini selesai (' || total || ') ' || coalesce(icons, '✅'),
      md5(new.user_id::text || new.log_date::text)::uuid);
  end if;
  return null;
exception when others then return null;
end $$;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('challenge', 'Tantangan dengan Mode Fokus',
   'Tantang diri sendiri: ibadah, kesehatan, keuangan, belajar, keluarga, pekerjaan. Layar aplikasi berubah fokus ke tantangan, dengan laporan harian singkat dan penyemangat. Angka = jumlah tantangan yang berjalan bersamaan.',
   1, 3, 5, 'tantangan sekaligus', true, 19),
  ('challenge_days', 'Lama satu tantangan', 'Berapa lama satu tantangan boleh berjalan. Plus ke atas bebas: hari, bulan, atau tahun.', 7, null, null, 'hari', true, 19),
  ('challenge_custom', 'Tantangan buatan sendiri', 'Tulis tantangan sendiri lengkap dengan kategori, cara mengisi, target, dan harinya.', 0, null, null, null, true, 19)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
