-- 102: Linimasa ala Path di Aktivitas (Ridha, 19-20 Des 2026).
--   - tl_friends: pertemanan 2 arah (minta -> terima), maks 150 teman per orang. Hanya lewat fungsi.
--   - tl_moments: momen (pikiran, foto, check-in lokasi asli, sama siapa, dengar/baca/nonton, tidur/bangun, momen otomatis).
--     Check-in HANYA lewat server (tempat dicek ulang dari OpenStreetMap dekat GPS), lokasi disimpan kasar (2 desimal, ~1 km).
--   - tl_reactions (5 reaksi), tl_comments, tl_seen (dilihat oleh), tl_settings (momen otomatis yang dibagikan + sampul).
--   - Momen otomatis dari capaian: mimpi baru, mimpi tercapai, lulus langkah, aktivitas baru. Hanya yang dipilih pemilik. Uang tidak pernah tampil.
--   - Paket (fitur linimasa): Gratis 0 = lihat, beri reaksi, terima ajakan berteman. Plus/Pro AI = semua (posting, komentar, tambah teman).
-- Aman dijalankan ulang.

-- 1. Pertemanan ---------------------------------------------------------------
create table if not exists public.tl_friends (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_id, friend_id)
);
do $$ begin
  alter table public.tl_friends add constraint tl_friends_chk check (user_id <> friend_id and status in ('pending', 'accepted'));
exception when duplicate_object then null; end $$;
create unique index if not exists tl_friends_pair on public.tl_friends (least(user_id, friend_id), greatest(user_id, friend_id));
create index if not exists tl_friends_friend on public.tl_friends (friend_id, status);
alter table public.tl_friends enable row level security;
drop policy if exists tl_friends_select on public.tl_friends;
create policy tl_friends_select on public.tl_friends for select using (auth.uid() in (user_id, friend_id));
grant select on public.tl_friends to authenticated;

create or replace function public.tl_is_friend(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select a is not null and b is not null and exists (
    select 1 from public.tl_friends f
    where f.status = 'accepted' and ((f.user_id = a and f.friend_id = b) or (f.user_id = b and f.friend_id = a))
  );
$$;
revoke execute on function public.tl_is_friend(uuid, uuid) from public, anon;
grant execute on function public.tl_is_friend(uuid, uuid) to authenticated;

create or replace function public.tl_friend_count(p uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.tl_friends f where f.status = 'accepted' and p in (f.user_id, f.friend_id);
$$;
revoke execute on function public.tl_friend_count(uuid) from public, anon, authenticated;

-- Minta berteman lewat username. Hanya Plus. Bila orang itu sudah lebih dulu mengajak, langsung jadi teman.
create or replace function public.tl_request(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v uuid;
  v_name text;
begin
  if me is null then raise exception 'Silakan masuk dulu.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Menambah teman di Linimasa khusus member Plus.'; end if;
  select id, coalesce(full_name, username) into v, v_name from public.profiles
   where lower(username) = lower(trim(both '@ ' from coalesce(p_username, '')));
  if v is null then raise exception 'Username tidak ditemukan.'; end if;
  if v = me then raise exception 'Itu username Anda sendiri.'; end if;
  if exists (select 1 from public.tl_friends where user_id = v and friend_id = me and status = 'pending') then
    if public.tl_friend_count(me) >= 150 or public.tl_friend_count(v) >= 150 then raise exception 'Teman sudah penuh (maks 150).'; end if;
    update public.tl_friends set status = 'accepted', accepted_at = now() where user_id = v and friend_id = me;
    insert into public.notifications (user_id, title, body, url)
      values (v, 'Ajakan berteman diterima', coalesce((select full_name from public.profiles where id = me), 'Teman') || ' sekarang berteman dengan Anda di Linimasa.', '/tim/linimasa');
    return 'accepted';
  end if;
  if exists (select 1 from public.tl_friends where least(user_id, friend_id) = least(me, v) and greatest(user_id, friend_id) = greatest(me, v)) then
    return 'exists';
  end if;
  if public.tl_friend_count(me) >= 150 then raise exception 'Teman Anda sudah 150 (batas Linimasa).'; end if;
  if (select count(*) from public.tl_friends where user_id = me and status = 'pending' and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Terlalu banyak ajakan hari ini. Coba lagi besok.';
  end if;
  insert into public.tl_friends (user_id, friend_id) values (me, v);
  insert into public.notifications (user_id, title, body, url)
    values (v, 'Ajakan berteman', coalesce((select full_name from public.profiles where id = me), 'Seseorang') || ' ingin berteman di Linimasa.', '/tim/linimasa?tab=teman');
  return 'sent';
end $$;
revoke execute on function public.tl_request(text) from public, anon;
grant execute on function public.tl_request(text) to authenticated;

-- Terima / tolak ajakan (semua paket, termasuk Gratis).
create or replace function public.tl_respond(p_from uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Silakan masuk dulu.'; end if;
  if not exists (select 1 from public.tl_friends where user_id = p_from and friend_id = me and status = 'pending') then return; end if;
  if not p_accept then
    delete from public.tl_friends where user_id = p_from and friend_id = me;
    return;
  end if;
  if public.tl_friend_count(me) >= 150 or public.tl_friend_count(p_from) >= 150 then raise exception 'Teman sudah penuh (maks 150).'; end if;
  update public.tl_friends set status = 'accepted', accepted_at = now() where user_id = p_from and friend_id = me;
  insert into public.notifications (user_id, title, body, url)
    values (p_from, 'Ajakan berteman diterima', coalesce((select full_name from public.profiles where id = me), 'Teman') || ' sekarang berteman dengan Anda di Linimasa.', '/tim/linimasa');
end $$;
revoke execute on function public.tl_respond(uuid, boolean) from public, anon;
grant execute on function public.tl_respond(uuid, boolean) to authenticated;

create or replace function public.tl_unfriend(p_other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.tl_friends
   where (user_id = auth.uid() and friend_id = p_other) or (user_id = p_other and friend_id = auth.uid());
$$;
revoke execute on function public.tl_unfriend(uuid) from public, anon;
grant execute on function public.tl_unfriend(uuid) to authenticated;

-- Nama orang: hanya diri sendiri, teman, dan yang sedang saling mengajak.
create or replace function public.tl_people(p_ids uuid[]) returns table (id uuid, full_name text, username text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.username from public.profiles p
   where p.id = any (p_ids[1:300])
     and (p.id = auth.uid() or exists (
       select 1 from public.tl_friends f
        where (f.user_id = auth.uid() and f.friend_id = p.id) or (f.user_id = p.id and f.friend_id = auth.uid())));
$$;
revoke execute on function public.tl_people(uuid[]) from public, anon;
grant execute on function public.tl_people(uuid[]) to authenticated;

-- 2. Momen ---------------------------------------------------------------------
create table if not exists public.tl_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null,
  body text,
  feeling text,
  media_type text,
  media_title text,
  place_name text,
  place_area text,
  place_ref text,
  lat numeric(5, 2),
  lng numeric(5, 2),
  with_ids uuid[] not null default '{}',
  photo_path text,
  auto_kind text,
  source_id uuid,
  visibility text not null default 'friends',
  created_at timestamptz not null default now()
);
do $$ begin
  alter table public.tl_moments add constraint tl_moments_chk check (
    kind in ('thought', 'photo', 'checkin', 'with', 'media', 'sleep', 'wake', 'auto')
    and (body is null or char_length(body) <= 500)
    and (feeling is null or feeling ~ '^[a-z_]{2,16}$')
    and (media_type is null or media_type in ('dengar', 'baca', 'nonton'))
    and (media_title is null or char_length(media_title) between 1 and 120)
    and (place_name is null or char_length(place_name) between 1 and 120)
    and (place_area is null or char_length(place_area) <= 120)
    and (place_ref is null or place_ref ~ '^[nwr][0-9]{1,15}$')
    and cardinality(with_ids) <= 10
    and (photo_path is null or (photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' and split_part(photo_path, '/', 1) = user_id::text))
    and (auto_kind is null or auto_kind ~ '^[a-z_]{2,24}$')
    and visibility in ('friends', 'private')
    and (kind <> 'checkin' or (place_name is not null and place_ref is not null))
    and (kind <> 'media' or (media_type is not null and media_title is not null))
  );
exception when duplicate_object then null; end $$;
create index if not exists tl_moments_user_time on public.tl_moments (user_id, created_at desc);
create unique index if not exists tl_moments_auto_once on public.tl_moments (user_id, auto_kind, source_id) where auto_kind is not null;
alter table public.tl_moments enable row level security;

drop policy if exists tl_moments_select on public.tl_moments;
create policy tl_moments_select on public.tl_moments for select
  using (user_id = auth.uid() or (visibility = 'friends' and public.tl_is_friend(auth.uid(), user_id)));
-- Dari aplikasi: hanya momen biasa (bukan check-in / otomatis; keduanya dibuat server).
drop policy if exists tl_moments_insert on public.tl_moments;
create policy tl_moments_insert on public.tl_moments for insert
  with check (user_id = auth.uid() and kind not in ('checkin', 'auto') and place_ref is null and place_name is null
    and lat is null and lng is null and auto_kind is null and source_id is null);
drop policy if exists tl_moments_delete on public.tl_moments;
create policy tl_moments_delete on public.tl_moments for delete using (user_id = auth.uid());
grant select, insert, delete on public.tl_moments to authenticated;

-- Penjaga: posting khusus Plus (server/service role sudah mengecek sendiri), teman yang ditandai harus teman.
create or replace function public.tl_moments_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare x uuid;
begin
  if auth.uid() is not null and new.kind <> 'auto' and not (public.has_plus() or public.is_staff()) then
    raise exception 'Membagikan momen di Linimasa khusus member Plus.';
  end if;
  new.with_ids := coalesce((select array_agg(distinct w) from unnest(new.with_ids) w where w <> new.user_id), '{}');
  foreach x in array new.with_ids loop
    if not public.tl_is_friend(new.user_id, x) then raise exception 'Hanya teman Linimasa yang bisa ditandai.'; end if;
  end loop;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists tl_moments_guard on public.tl_moments;
create trigger tl_moments_guard before insert on public.tl_moments for each row execute function public.tl_moments_guard();

-- Kabari teman yang ditandai "sama siapa".
create or replace function public.tl_moments_tagged() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if cardinality(new.with_ids) > 0 and new.visibility = 'friends' then
    insert into public.notifications (user_id, title, body, url)
      select w, 'Anda ditandai di Linimasa', coalesce((select full_name from public.profiles where id = new.user_id), 'Teman') || ' sedang bersama Anda.', '/tim/linimasa#m-' || new.id
        from unnest(new.with_ids) w;
  end if;
  return null;
end $$;
drop trigger if exists tl_moments_tagged on public.tl_moments;
create trigger tl_moments_tagged after insert on public.tl_moments for each row execute function public.tl_moments_tagged();

-- 3. Reaksi, komentar, dilihat --------------------------------------------------
create table if not exists public.tl_reactions (
  moment_id uuid not null references public.tl_moments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (moment_id, user_id)
);
do $$ begin
  alter table public.tl_reactions add constraint tl_reactions_chk check (emoji in ('senang', 'tawa', 'kaget', 'sedih', 'cinta'));
exception when duplicate_object then null; end $$;
alter table public.tl_reactions enable row level security;
drop policy if exists tl_reactions_select on public.tl_reactions;
create policy tl_reactions_select on public.tl_reactions for select
  using (exists (select 1 from public.tl_moments m where m.id = moment_id));
drop policy if exists tl_reactions_insert on public.tl_reactions;
create policy tl_reactions_insert on public.tl_reactions for insert
  with check (user_id = auth.uid() and exists (select 1 from public.tl_moments m where m.id = moment_id));
drop policy if exists tl_reactions_update on public.tl_reactions;
create policy tl_reactions_update on public.tl_reactions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists tl_reactions_delete on public.tl_reactions;
create policy tl_reactions_delete on public.tl_reactions for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.tl_reactions to authenticated;

create table if not exists public.tl_comments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.tl_moments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  body text not null,
  created_at timestamptz not null default now()
);
do $$ begin
  alter table public.tl_comments add constraint tl_comments_chk check (char_length(body) between 1 and 500);
exception when duplicate_object then null; end $$;
create index if not exists tl_comments_moment on public.tl_comments (moment_id, created_at);
alter table public.tl_comments enable row level security;
drop policy if exists tl_comments_select on public.tl_comments;
create policy tl_comments_select on public.tl_comments for select
  using (exists (select 1 from public.tl_moments m where m.id = moment_id));
drop policy if exists tl_comments_insert on public.tl_comments;
create policy tl_comments_insert on public.tl_comments for insert
  with check (user_id = auth.uid() and (public.has_plus() or public.is_staff())
    and exists (select 1 from public.tl_moments m where m.id = moment_id));
drop policy if exists tl_comments_delete on public.tl_comments;
create policy tl_comments_delete on public.tl_comments for delete
  using (user_id = auth.uid() or exists (select 1 from public.tl_moments m where m.id = moment_id and m.user_id = auth.uid()));
grant select, insert, delete on public.tl_comments to authenticated;

create table if not exists public.tl_seen (
  moment_id uuid not null references public.tl_moments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (moment_id, user_id)
);
alter table public.tl_seen enable row level security;
drop policy if exists tl_seen_select on public.tl_seen;
create policy tl_seen_select on public.tl_seen for select
  using (exists (select 1 from public.tl_moments m where m.id = moment_id and m.user_id = auth.uid()));
grant select on public.tl_seen to authenticated;

-- Tandai dilihat (sekali per orang per momen, hanya momen teman yang memang terlihat).
create or replace function public.tl_mark_seen(p_ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  insert into public.tl_seen (moment_id, user_id)
  select m.id, auth.uid() from public.tl_moments m
   where m.id = any (p_ids[1:60]) and m.user_id <> auth.uid() and m.visibility = 'friends'
     and public.tl_is_friend(auth.uid(), m.user_id)
  on conflict do nothing;
$$;
revoke execute on function public.tl_mark_seen(uuid[]) from public, anon;
grant execute on function public.tl_mark_seen(uuid[]) to authenticated;

-- Lonceng untuk pemilik momen (reaksi pertama orang itu + komentar).
create or replace function public.tl_notify_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; who text;
begin
  select user_id into owner from public.tl_moments where id = new.moment_id;
  if owner is null or owner = new.user_id then return null; end if;
  who := coalesce((select full_name from public.profiles where id = new.user_id), 'Teman');
  if tg_table_name = 'tl_comments' then
    insert into public.notifications (user_id, title, body, url)
      values (owner, who || ' berkomentar', left(new.body, 120), '/tim/linimasa#m-' || new.moment_id);
  elsif not exists (select 1 from public.notifications n where n.user_id = owner and n.read_at is null and n.url = '/tim/linimasa#m-' || new.moment_id and n.title = 'Reaksi baru di momen Anda') then
    insert into public.notifications (user_id, title, body, url)
      values (owner, 'Reaksi baru di momen Anda', who || ' memberi reaksi.', '/tim/linimasa#m-' || new.moment_id);
  end if;
  return null;
end $$;
drop trigger if exists tl_reactions_notify on public.tl_reactions;
create trigger tl_reactions_notify after insert on public.tl_reactions for each row execute function public.tl_notify_owner();
drop trigger if exists tl_comments_notify on public.tl_comments;
create trigger tl_comments_notify after insert on public.tl_comments for each row execute function public.tl_notify_owner();

-- 4. Pengaturan + momen otomatis -----------------------------------------------
create table if not exists public.tl_settings (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  auto_kinds text[] not null default '{}',
  cover_path text,
  updated_at timestamptz not null default now()
);
do $$ begin
  alter table public.tl_settings add constraint tl_settings_chk check (
    auto_kinds <@ array['mimpi_baru', 'mimpi_tercapai', 'lulus_langkah', 'aktivitas_baru']::text[]
    and (cover_path is null or (cover_path ~ '^[0-9a-f-]{36}/cover-[A-Za-z0-9._-]{1,80}$' and split_part(cover_path, '/', 1) = user_id::text))
  );
exception when duplicate_object then null; end $$;
alter table public.tl_settings enable row level security;
drop policy if exists tl_settings_own on public.tl_settings;
create policy tl_settings_own on public.tl_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.tl_settings to authenticated;

-- Sampul teman (hanya path, dipakai membuat tautan foto sementara di server).
create or replace function public.tl_covers(p_ids uuid[]) returns table (user_id uuid, cover_path text)
language sql stable security definer set search_path = '' as $$
  select s.user_id, s.cover_path from public.tl_settings s
   where s.user_id = any (p_ids[1:200]) and s.cover_path is not null
     and (s.user_id = auth.uid() or public.tl_is_friend(auth.uid(), s.user_id));
$$;
revoke execute on function public.tl_covers(uuid[]) from public, anon;
grant execute on function public.tl_covers(uuid[]) to authenticated;

create or replace function public.tl_auto(p_user uuid, p_kind text, p_body text, p_source uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.tl_settings where user_id = p_user and p_kind = any (auto_kinds)) then return; end if;
  if not public.ws_user_plus(p_user) then return; end if;
  insert into public.tl_moments (user_id, kind, body, auto_kind, source_id)
    values (p_user, 'auto', left(p_body, 500), p_kind, p_source)
    on conflict do nothing;
exception when others then null; -- jangan pernah menggagalkan fitur utama
end $$;
revoke execute on function public.tl_auto(uuid, text, text, uuid) from public, anon, authenticated;

create or replace function public.tl_auto_dreams() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.tl_auto(new.user_id, 'mimpi_baru', 'Menuliskan mimpi baru: ' || new.title, new.id);
  elsif new.status = 'achieved' and old.status is distinct from 'achieved' then
    perform public.tl_auto(new.user_id, 'mimpi_tercapai', 'Mimpi tercapai: ' || new.title || ' 🎉', new.id);
  end if;
  return null;
end $$;
drop trigger if exists tl_auto_dreams on public.dreams;
create trigger tl_auto_dreams after insert or update of status on public.dreams for each row execute function public.tl_auto_dreams();

create or replace function public.tl_auto_cert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.tl_auto(new.user_id, 'lulus_langkah', 'Lulus langkah ' || case new.step
      when 'personal_mapping' then 'Personal Mapping' when 'acquisition' then 'Acquisition'
      when 'systemation' then 'Systemation' when 'transformation' then 'Transformation' else 'Investation' end
    || ' di Perjalanan 5 Langkah 🎓', new.id);
  return null;
end $$;
drop trigger if exists tl_auto_cert on public.certificates;
create trigger tl_auto_cert after insert on public.certificates for each row execute function public.tl_auto_cert();

create or replace function public.tl_auto_ws() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.tl_auto(new.owner_id, 'aktivitas_baru', 'Memulai aktivitas baru: ' || new.name, new.id);
  return null;
end $$;
drop trigger if exists tl_auto_ws on public.workspaces;
create trigger tl_auto_ws after insert on public.workspaces for each row execute function public.tl_auto_ws();

-- 5. Kilas balik (Hari ini): momen sendiri di tanggal yang sama setahun lalu (atau bulan lalu bila belum ada).
create or replace function public.tl_flashback() returns table (id uuid, kind text, body text, media_type text, media_title text, place_name text, photo_path text, auto_kind text, created_at timestamptz, ago text)
language sql stable security definer set search_path = '' as $$
  with t as (select (now() at time zone 'Asia/Jakarta')::date d)
  select * from (
    select m.id, m.kind, m.body, m.media_type, m.media_title, m.place_name, m.photo_path, m.auto_kind, m.created_at,
           case when (m.created_at at time zone 'Asia/Jakarta')::date = (t.d - interval '1 month')::date then 'bulan' else 'tahun' end as ago
      from public.tl_moments m, t
     where m.user_id = auth.uid()
       and (m.created_at at time zone 'Asia/Jakarta')::date in (
         (t.d - interval '1 year')::date, (t.d - interval '2 years')::date, (t.d - interval '3 years')::date, (t.d - interval '1 month')::date)
  ) x
  order by (x.ago = 'tahun') desc, x.created_at desc
  limit 3;
$$;
revoke execute on function public.tl_flashback() from public, anon;
grant execute on function public.tl_flashback() to authenticated;

-- 6. Folder foto (privat; dibuka lewat tautan sementara dari server) --------------
insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
  values ('linimasa', 'linimasa', false, array['image/png', 'image/jpeg', 'image/webp'], 3145728)
  on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types, file_size_limit = excluded.file_size_limit;
drop policy if exists "linimasa unggah sendiri" on storage.objects;
create policy "linimasa unggah sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'linimasa' and (storage.foldername(name))[1] = auth.uid()::text and (public.has_plus() or public.is_staff()));
drop policy if exists "linimasa hapus sendiri" on storage.objects;
create policy "linimasa hapus sendiri" on storage.objects for delete to authenticated
  using (bucket_id = 'linimasa' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "linimasa dibaca teman" on storage.objects;
create policy "linimasa dibaca teman" on storage.objects for select to authenticated
  using (bucket_id = 'linimasa' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.tl_moments m where m.photo_path = name)
    or (storage.filename(name) like 'cover-%' and exists (
      select 1 from public.tl_friends f where f.status = 'accepted'
        and ((f.user_id = auth.uid() and f.friend_id::text = (storage.foldername(name))[1])
          or (f.friend_id = auth.uid() and f.user_id::text = (storage.foldername(name))[1]))))
  ));

-- 7. Paket -------------------------------------------------------------------------
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('linimasa', 'Linimasa ala Path',
    'Bagikan momen ke teman dekat (maks 150): pikiran, foto, check-in lokasi asli, sama siapa, dengar/baca/nonton, tidur/bangun, dan capaian otomatis. Gratis: melihat, memberi reaksi, dan menerima ajakan berteman. Plus: semuanya (posting, komentar, tambah teman). Pro AI: rangkuman bulanan AI.',
    0, 150, 150, 'teman', true, 19)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
