-- 042 · Acara (agenda) di menu Aktivitas.
--   - Acara pribadi atau bersama: judul, tanggal & jam, lokasi, catatan, pengingat (push).
--   - Bisa dikaitkan ke Aktivitas (ruang kerja), tugas, atau mimpi. Bisa mengundang orang lain.
--   - Sambung kalender: tautan langganan .ics (EClub → Google/Apple Calendar)
--     dan impor dari alamat rahasia iCal Google Calendar (Google → EClub).
--   - Pengingat dikirim tiap 5 menit lewat pg_cron (bagian 6).
-- Aman dijalankan ulang.

-- =====================================================================
-- 1. Tabel
-- =====================================================================
create table if not exists public.agenda (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  description text check (description is null or char_length(description) <= 1000),
  location text check (location is null or char_length(location) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  workspace_id uuid references public.workspaces (id) on delete set null,
  task_id uuid references public.ws_tasks (id) on delete set null,
  dream_id uuid references public.dreams (id) on delete set null,
  -- Menit sebelum mulai, mis. {1440, 60}. 0 = saat acara dimulai.
  remind int[] not null default '{60}',
  source text not null default 'manual' check (source in ('manual', 'task', 'import')),
  -- Untuk acara hasil impor kalender: UID dari kalender asal. edited = sudah diubah di EClub (tidak ditimpa lagi).
  ext_uid text,
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index if not exists agenda_owner_idx on public.agenda (owner_id, starts_at);
create index if not exists agenda_start_idx on public.agenda (starts_at);
create index if not exists agenda_ws_idx on public.agenda (workspace_id, starts_at);
-- NULL tidak saling bentrok, jadi acara biasa (ext_uid kosong) aman.
create unique index if not exists agenda_ext_uq on public.agenda (owner_id, ext_uid);

create table if not exists public.agenda_guests (
  agenda_id uuid not null references public.agenda (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'going', 'maybe', 'declined')),
  created_at timestamptz not null default now(),
  primary key (agenda_id, user_id)
);
create index if not exists agenda_guests_user_idx on public.agenda_guests (user_id);

-- Catatan pengingat yang sudah terkirim (hanya server).
create table if not exists public.agenda_reminded (
  agenda_id uuid not null references public.agenda (id) on delete cascade,
  minutes int not null,
  starts_at timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (agenda_id, minutes, starts_at)
);

-- Sambungan kalender per orang.
create table if not exists public.calendar_links (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  -- Kunci rahasia untuk tautan langganan .ics (siapa pun yang punya tautan bisa membaca acaranya).
  feed_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  import_url text check (import_url is null or char_length(import_url) <= 600),
  last_import_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 2. Fungsi bantu & aturan keamanan
-- =====================================================================
create or replace function public.agenda_can_see(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agenda a where a.id = p_id and a.owner_id = auth.uid())
      or exists (select 1 from public.agenda_guests g where g.agenda_id = p_id and g.user_id = auth.uid());
$$;
create or replace function public.agenda_is_owner(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agenda a where a.id = p_id and a.owner_id = auth.uid());
$$;

alter table public.agenda enable row level security;
alter table public.agenda_guests enable row level security;
alter table public.agenda_reminded enable row level security;
alter table public.calendar_links enable row level security;
revoke all on public.agenda_reminded from anon, authenticated;
-- Izin akses aplikasi (perlu karena "Grant API access" tidak dicentang di proyek ini).
grant select, insert, update, delete on public.agenda to authenticated;
grant select, insert, update, delete on public.agenda_guests to authenticated;
grant select, insert, update, delete on public.calendar_links to authenticated;
grant all on public.agenda, public.agenda_guests, public.agenda_reminded, public.calendar_links to service_role;

drop policy if exists ag_select on public.agenda;
create policy ag_select on public.agenda for select using (public.agenda_can_see(id));
drop policy if exists ag_insert on public.agenda;
create policy ag_insert on public.agenda for insert with check (
  owner_id = auth.uid() and (workspace_id is null or public.ws_is_member(workspace_id))
);
drop policy if exists ag_update on public.agenda;
create policy ag_update on public.agenda for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (workspace_id is null or public.ws_is_member(workspace_id)));
drop policy if exists ag_delete on public.agenda;
create policy ag_delete on public.agenda for delete using (owner_id = auth.uid());

drop policy if exists agg_select on public.agenda_guests;
create policy agg_select on public.agenda_guests for select using (public.agenda_can_see(agenda_id));
-- Tamu hanya bisa mengubah jawabannya sendiri. Menambah tamu lewat fungsi agenda_add_guests / agenda_invite.
drop policy if exists agg_update on public.agenda_guests;
create policy agg_update on public.agenda_guests for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists agg_delete on public.agenda_guests;
create policy agg_delete on public.agenda_guests for delete using (user_id = auth.uid() or public.agenda_is_owner(agenda_id));

drop policy if exists cal_own on public.calendar_links;
create policy cal_own on public.calendar_links for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Tamu hanya boleh mengubah status, bukan pindah acara/orang.
create or replace function public.agenda_guests_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.agenda_id := old.agenda_id;
  new.user_id := old.user_id;
  return new;
end $$;
drop trigger if exists agenda_guests_guard_trg on public.agenda_guests;
create trigger agenda_guests_guard_trg before update on public.agenda_guests for each row execute function public.agenda_guests_guard();

create or replace function public.agenda_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists agenda_touch_trg on public.agenda;
create trigger agenda_touch_trg before update on public.agenda for each row execute function public.agenda_touch();

-- =====================================================================
-- 3. Undang orang
-- =====================================================================
-- Tambah tamu dari sesama anggota Aktivitas (orang yang satu ruang kerja dengan saya).
create or replace function public.agenda_add_guests(p_id uuid, p_users uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare n int; t text;
begin
  if not public.agenda_is_owner(p_id) then raise exception 'Hanya pembuat acara yang bisa mengundang'; end if;
  select title into t from public.agenda where id = p_id;
  with ok as (
    select distinct u from unnest(p_users) u
    where u <> auth.uid()
      and exists (
        select 1 from public.workspace_members a join public.workspace_members b on a.workspace_id = b.workspace_id
        where a.user_id = auth.uid() and a.status = 'active' and b.user_id = u
      )
  ), ins as (
    insert into public.agenda_guests (agenda_id, user_id) select p_id, u from ok
    on conflict do nothing returning user_id
  ), note as (
    insert into public.notifications (user_id, title, body, url)
    select user_id, '📅 Undangan acara', left(t, 200), '/tim/acara/' || p_id from ins returning 1
  )
  select count(*) into n from note;
  return n;
end $$;

-- Undang lewat username EClub. Mengembalikan id orangnya (untuk notifikasi HP).
create or replace function public.agenda_invite(p_id uuid, p_username text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; t text;
begin
  if not public.agenda_is_owner(p_id) then raise exception 'Hanya pembuat acara yang bisa mengundang'; end if;
  select id into v from public.profiles where lower(username) = lower(trim(both '@ ' from coalesce(p_username, '')));
  if v is null then raise exception 'Username tidak ditemukan. Cek lagi ejaannya.'; end if;
  if v = auth.uid() then raise exception 'Itu username Anda sendiri.'; end if;
  if (select count(*) from public.agenda_guests where agenda_id = p_id) >= 100 then raise exception 'Maksimal 100 tamu per acara.'; end if;
  select title into t from public.agenda where id = p_id;
  insert into public.agenda_guests (agenda_id, user_id) values (p_id, v) on conflict do nothing;
  if found then
    insert into public.notifications (user_id, title, body, url) values (v, '📅 Undangan acara', left(t, 200), '/tim/acara/' || p_id);
  end if;
  return v;
end $$;

-- Daftar orang di acara (pembuat + tamu), untuk ditampilkan.
create or replace function public.agenda_people(p_id uuid)
returns table (user_id uuid, full_name text, username text, status text)
language sql stable security definer set search_path = '' as $$
  select a.owner_id, p.full_name, p.username, 'owner'::text
    from public.agenda a join public.profiles p on p.id = a.owner_id
    where a.id = p_id and public.agenda_can_see(p_id)
  union all
  select g.user_id, p.full_name, p.username, g.status
    from public.agenda_guests g join public.profiles p on p.id = g.user_id
    where g.agenda_id = p_id and public.agenda_can_see(p_id);
$$;

revoke execute on function public.agenda_add_guests, public.agenda_invite, public.agenda_people, public.agenda_can_see, public.agenda_is_owner from public, anon;
grant execute on function public.agenda_add_guests, public.agenda_invite, public.agenda_people, public.agenda_can_see, public.agenda_is_owner to authenticated;

-- =====================================================================
-- 4. Batas paket (bisa diubah di Admin > Paket)
-- =====================================================================
insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
  values ('agenda', 'Acara & pengingat', 'Buat acara (rapat, kajian, janji temu) dengan tanggal, jam, pengingat HP, dan undang orang lain. Yang diundang boleh akun gratis: tetap bisa menjawab hadir, diingatkan, dan melihatnya di Hari ini. Gratis = 0 berarti membuat acara khusus Plus.', 0, null, 'acara mendatang', true, 39)
  on conflict (key) do nothing;
insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
  values ('calendar_sync', 'Sambung Google Calendar', 'Acara EClub tampil di Google/Apple Calendar, dan acara dari Google Calendar otomatis masuk ke EClub.', 0, null, null, true, 40)
  on conflict (key) do nothing;

-- =====================================================================
-- 5. Kunci untuk pemanggil pengingat otomatis (hanya server yang bisa membaca).
-- =====================================================================
insert into public.push_secrets (key, value) values ('cron_token', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
  on conflict (key) do nothing;

-- =====================================================================
-- 6. Jadwal tiap 5 menit: panggil https://www.eclub.co.id/api/cron/acara
--    (kirim pengingat acara + ambil acara Google Calendar).
--    Kalau bagian ini gagal (ekstensi belum aktif), bagian lain tetap tersimpan.
-- =====================================================================
do $$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.unschedule(jobid) from cron.job where jobname = 'eclub-acara';
  perform cron.schedule('eclub-acara', '*/5 * * * *', $job$
    select net.http_get(
      url := 'https://www.eclub.co.id/api/cron/acara',
      headers := jsonb_build_object('x-cron-token', (select value from public.push_secrets where key = 'cron_token')),
      timeout_milliseconds := 55000
    );
  $job$);
exception when others then
  raise notice 'Jadwal otomatis belum aktif: %. Aktifkan pg_cron & pg_net di Database > Extensions, lalu jalankan ulang file ini.', sqlerrm;
end $$;
