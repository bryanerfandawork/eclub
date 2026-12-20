-- 104: Diary / Buku Harian (Ridha, 20 Des 2026).
--   - diary_entries: catatan pribadi (judul opsional, isi, suasana hati, jenis kertas, tanggal & jam, sematkan).
--     HANYA pemilik yang bisa membaca/mengubah (RLS). Tidak pernah tampil ke orang lain atau Linimasa,
--     kecuali pemilik sendiri menekan "Bagikan ke Linimasa" (salinan teks, bukan catatan aslinya).
--   - diary_settings: PIN kunci Diary (disimpan sebagai hash bcrypt, bukan angka aslinya), kertas bawaan,
--     dan status terbuka. Saat Diary dikunci, database TIDAK mengirim isi catatan (dicek di RLS), jadi
--     orang yang memegang HP yang sudah login tetap tidak bisa membaca tanpa PIN.
--   - 5x salah PIN = Diary terkunci 5 menit. Lupa PIN: masuk ulang ke akun lalu atur PIN baru dalam 10 menit.
--   - Menulis Diary ikut menghitung hari terisi (konsisten) lewat diary_active_days (hanya tanggal).
--   - Paket: fitur diary (Gratis 20 catatan/bulan, kertas Bergaris & Polos. Plus/Pro AI tanpa batas + semua kertas).
-- Aman dijalankan ulang.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.diary_settings (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  pin_hash text,
  unlocked_until timestamptz,
  fail_count int not null default 0,
  fail_until timestamptz,
  paper text not null default 'garis',
  updated_at timestamptz not null default now()
);

create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text,
  body text not null,
  mood text,
  paper text not null default 'garis',
  pinned boolean not null default false,
  entry_at timestamptz not null default now(),
  day date not null default (now() at time zone 'Asia/Jakarta')::date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
do $$ begin
  alter table public.diary_entries add constraint diary_entries_chk check (
    char_length(body) between 1 and 20000
    and (title is null or char_length(title) <= 120)
    and (mood is null or mood ~ '^[a-z_]{2,20}$')
    and paper ~ '^[a-z_]{2,20}$'
  );
exception when duplicate_object then null; end $$;
create index if not exists diary_entries_user_at on public.diary_entries (user_id, entry_at desc);

-- Diary terbuka bila belum memakai PIN, atau PIN sudah dimasukkan dan masih dalam waktu terbuka.
create or replace function public.diary_open() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select s.pin_hash is null or s.unlocked_until > now() from public.diary_settings s where s.user_id = auth.uid()), true);
$$;

alter table public.diary_settings enable row level security;
drop policy if exists diary_settings_select on public.diary_settings;
create policy diary_settings_select on public.diary_settings for select using (auth.uid() = user_id);
revoke all on public.diary_settings from authenticated, anon;
grant select (user_id, unlocked_until, fail_until, paper, updated_at) on public.diary_settings to authenticated;

alter table public.diary_entries enable row level security;
drop policy if exists diary_entries_select on public.diary_entries;
create policy diary_entries_select on public.diary_entries for select using (auth.uid() = user_id and public.diary_open());
drop policy if exists diary_entries_insert on public.diary_entries;
create policy diary_entries_insert on public.diary_entries for insert with check (auth.uid() = user_id and public.diary_open());
drop policy if exists diary_entries_update on public.diary_entries;
create policy diary_entries_update on public.diary_entries for update using (auth.uid() = user_id and public.diary_open()) with check (auth.uid() = user_id);
drop policy if exists diary_entries_delete on public.diary_entries;
create policy diary_entries_delete on public.diary_entries for delete using (auth.uid() = user_id and public.diary_open());
grant select, insert, update, delete on public.diary_entries to authenticated;

-- Status untuk layar Diary: sudah pakai PIN? sedang terbuka? sedang ditahan karena salah PIN?
create or replace function public.diary_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'has_pin', coalesce(s.pin_hash is not null, false),
    'open', coalesce(s.pin_hash is null or s.unlocked_until > now(), true),
    'until', s.unlocked_until,
    'wait_until', case when s.fail_until > now() then s.fail_until end,
    'paper', coalesce(s.paper, 'garis')
  )
  from (select 1) x left join public.diary_settings s on s.user_id = auth.uid();
$$;

-- Atur / ganti PIN. Ganti PIN perlu PIN lama, kecuali baru masuk ulang ke akun (lupa PIN, maks 10 menit).
create or replace function public.diary_set_pin(p_old text, p_new text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
  v_recent boolean;
begin
  if v_uid is null then return 'login'; end if;
  if p_new !~ '^[0-9]{4,8}$' then return 'format'; end if;
  select pin_hash into v_hash from public.diary_settings where user_id = v_uid;
  select coalesce(max((a->>'timestamp')::bigint), 0) > extract(epoch from now()) - 600 into v_recent
    from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a;
  if v_hash is not null and not v_recent and (p_old is null or crypt(p_old, v_hash) <> v_hash) then return 'salah'; end if;
  insert into public.diary_settings (user_id, pin_hash, unlocked_until, fail_count, fail_until)
    values (v_uid, crypt(p_new, gen_salt('bf')), now() + interval '15 minutes', 0, null)
    on conflict (user_id) do update set pin_hash = excluded.pin_hash, unlocked_until = excluded.unlocked_until, fail_count = 0, fail_until = null, updated_at = now();
  return 'ok';
end $$;

-- Hapus PIN (perlu PIN yang benar).
create or replace function public.diary_remove_pin(p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text;
begin
  select pin_hash into v_hash from public.diary_settings where user_id = auth.uid();
  if v_hash is null then return 'ok'; end if;
  if p_pin is null or crypt(p_pin, v_hash) <> v_hash then return 'salah'; end if;
  update public.diary_settings set pin_hash = null, unlocked_until = null, fail_count = 0, fail_until = null, updated_at = now() where user_id = auth.uid();
  return 'ok';
end $$;

-- Buka Diary dengan PIN (terbuka 15 menit). 5x salah = tunggu 5 menit.
create or replace function public.diary_unlock(p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s public.diary_settings%rowtype;
begin
  select * into s from public.diary_settings where user_id = auth.uid();
  if not found or s.pin_hash is null then return 'ok'; end if;
  if s.fail_until > now() then return 'tunggu'; end if;
  if p_pin is not null and crypt(p_pin, s.pin_hash) = s.pin_hash then
    update public.diary_settings set unlocked_until = now() + interval '15 minutes', fail_count = 0, fail_until = null where user_id = s.user_id;
    return 'ok';
  end if;
  update public.diary_settings
    set fail_count = case when s.fail_count + 1 >= 5 then 0 else s.fail_count + 1 end,
        fail_until = case when s.fail_count + 1 >= 5 then now() + interval '5 minutes' else null end
    where user_id = s.user_id;
  return case when s.fail_count + 1 >= 5 then 'tunggu' else 'salah' end;
end $$;

create or replace function public.diary_lock() returns void
language sql security definer set search_path = public as $$
  update public.diary_settings set unlocked_until = null where user_id = auth.uid();
$$;

create or replace function public.diary_set_paper(p_paper text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_paper !~ '^[a-z_]{2,20}$' then return; end if;
  insert into public.diary_settings (user_id, paper) values (auth.uid(), p_paper)
    on conflict (user_id) do update set paper = excluded.paper, updated_at = now();
end $$;

-- Hanya tanggal (tanpa isi) untuk hitungan konsisten & batas paket, tetap jalan walau Diary terkunci.
create or replace function public.diary_active_days(p_from date) returns setof date
language sql stable security definer set search_path = public as $$
  select distinct day from public.diary_entries where user_id = auth.uid() and day >= p_from;
$$;

create or replace function public.diary_month_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.diary_entries
  where user_id = auth.uid() and created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
$$;

revoke all on function public.diary_open(), public.diary_status(), public.diary_set_pin(text, text), public.diary_remove_pin(text),
  public.diary_unlock(text), public.diary_lock(), public.diary_set_paper(text), public.diary_active_days(date), public.diary_month_count() from public, anon;
grant execute on function public.diary_open(), public.diary_status(), public.diary_set_pin(text, text), public.diary_remove_pin(text),
  public.diary_unlock(text), public.diary_lock(), public.diary_set_paper(text), public.diary_active_days(date), public.diary_month_count() to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('diary', 'Diary (buku harian rahasia)',
    'Tulis bebas cerita & keluh kesah, terkunci PIN, lengkap dengan hari, tanggal, jam, dan suasana hati. Gratis: 20 catatan/bulan, kertas Bergaris & Polos. Plus: tanpa batas, semua desain kertas, cari catatan, sematkan, Kilas Balik, jadikan syukur/rencana, bagikan ke Linimasa. Pro AI: ceritakan ke AI & ubah jadi rencana otomatis.',
    20, null, null, 'catatan/bulan', true, 27)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
