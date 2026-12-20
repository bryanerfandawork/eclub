-- 103: Revisi Linimasa (Ridha, 20 Des 2026). Jalankan setelah 102.
--   - Foto profil Linimasa (tl_settings.avatar_path) bisa diganti, terlihat oleh teman (sama seperti sampul).
--   - Momen otomatis baru dari capaian harian: syukur (isi Jurnal Syukur) dan kebiasaan (semua kebiasaan hari ini selesai).
-- Aman dijalankan ulang.

alter table public.tl_settings add column if not exists avatar_path text;
alter table public.tl_settings drop constraint if exists tl_settings_chk;
alter table public.tl_settings add constraint tl_settings_chk check (
  auto_kinds <@ array['mimpi_baru', 'mimpi_tercapai', 'lulus_langkah', 'aktivitas_baru', 'syukur', 'kebiasaan']::text[]
  and (cover_path is null or (cover_path ~ '^[0-9a-f-]{36}/cover-[A-Za-z0-9._-]{1,80}$' and split_part(cover_path, '/', 1) = user_id::text))
  and (avatar_path is null or (avatar_path ~ '^[0-9a-f-]{36}/avatar-[A-Za-z0-9._-]{1,80}$' and split_part(avatar_path, '/', 1) = user_id::text))
);

-- Sampul + foto profil teman (hanya path; tautan sementara dibuat di server).
drop function if exists public.tl_covers(uuid[]);
create function public.tl_covers(p_ids uuid[]) returns table (user_id uuid, cover_path text, avatar_path text)
language sql stable security definer set search_path = '' as $$
  select s.user_id, s.cover_path, s.avatar_path from public.tl_settings s
   where s.user_id = any (p_ids[1:200]) and (s.cover_path is not null or s.avatar_path is not null)
     and (s.user_id = auth.uid() or public.tl_is_friend(auth.uid(), s.user_id));
$$;
revoke execute on function public.tl_covers(uuid[]) from public, anon;
grant execute on function public.tl_covers(uuid[]) to authenticated;

drop policy if exists "linimasa dibaca teman" on storage.objects;
create policy "linimasa dibaca teman" on storage.objects for select to authenticated
  using (bucket_id = 'linimasa' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.tl_moments m where m.photo_path = name)
    or ((storage.filename(name) like 'cover-%' or storage.filename(name) like 'avatar-%') and exists (
      select 1 from public.tl_friends f where f.status = 'accepted'
        and ((f.user_id = auth.uid() and f.friend_id::text = (storage.foldername(name))[1])
          or (f.friend_id = auth.uid() and f.user_id::text = (storage.foldername(name))[1]))))
  ));

-- Syukur: isi Jurnal Syukur hari ini jadi momen (sekali per hari, isinya ikut diperbarui).
-- Dilewati bila hari itu sudah membagikan momen "bersyukur" sendiri (syukurnya berasal dari Linimasa).
create or replace function public.tl_auto_syukur() returns trigger
language plpgsql security definer set search_path = '' as $$
declare txt text;
begin
  if cardinality(new.items) = 0 then return null; end if;
  txt := 'Bersyukur hari ini: ' || array_to_string(new.items[1:6], ' · ') || ' 🤲';
  if exists (select 1 from public.tl_moments where user_id = new.user_id and auto_kind = 'syukur' and source_id = new.id) then
    update public.tl_moments set body = left(txt, 500) where user_id = new.user_id and auto_kind = 'syukur' and source_id = new.id;
  elsif not exists (
    select 1 from public.tl_moments where user_id = new.user_id and kind <> 'auto' and feeling = 'bersyukur'
      and (created_at at time zone 'Asia/Jakarta')::date = new.entry_date) then
    perform public.tl_auto(new.user_id, 'syukur', txt, new.id);
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists tl_auto_syukur on public.gratitude_entries;
create trigger tl_auto_syukur after insert or update of items on public.gratitude_entries for each row execute function public.tl_auto_syukur();

-- Kebiasaan: semua kebiasaan aktif hari ini sudah dicentang (sekali per hari).
create or replace function public.tl_auto_habit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare total int; done int; icons text;
begin
  select count(*), string_agg(h.emoji, '' order by h.created_at) into total, icons from public.habits h where h.user_id = new.user_id and not h.archived;
  select count(*) into done from public.habit_logs l join public.habits h on h.id = l.habit_id
   where l.user_id = new.user_id and l.log_date = new.log_date and not h.archived;
  if total > 0 and done >= total then
    perform public.tl_auto(new.user_id, 'kebiasaan', 'Semua kebiasaan hari ini selesai (' || total || ') ' || coalesce(icons, '✅'),
      md5(new.user_id::text || new.log_date::text)::uuid);
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists tl_auto_habit on public.habit_logs;
create trigger tl_auto_habit after insert on public.habit_logs for each row execute function public.tl_auto_habit();

notify pgrst, 'reload schema';
