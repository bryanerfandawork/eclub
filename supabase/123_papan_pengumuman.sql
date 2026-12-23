-- =====================================================================
-- 123 · Papan pengumuman di Aktivitas (Ridha, 23 Des 2026)
--
--   * Paling atas di halaman tiap aktivitas tim. Isinya info saja: yang perlu dikerjakan = Tugas, yang ada jamnya = Acara.
--   * ws_notices        : satu baris per pengumuman (judul, isi, foto, link, Penting, tanggal berakhir).
--   * ws_notice_targets : orang yang dituju bila pengumuman tidak untuk semua anggota.
--   * ws_notice_reads   : siapa yang sudah menekan "Sudah baca".
--   * include_children  : tampil juga di papan semua tim di bawahnya (Aktivitas Induk, SQL 059).
--   * Paket: menulis = pemilik & Pengelola di aktivitas yang pemiliknya Plus / Pro AI. Membaca = semua anggota, termasuk akun gratis.
--   * Semua tulis lewat fungsi di bawah; tabelnya hanya bisa dibaca.
-- Butuh SQL 024, 040, 052, 059, 074, 108. Aman dijalankan ulang.
-- =====================================================================

create table if not exists public.ws_notices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text check (body is null or char_length(body) <= 2000),
  link_url text check (link_url is null or (link_url ~* '^https?://' and char_length(link_url) <= 500)),
  photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  important boolean not null default false,
  ends_on date,
  audience text not null default 'all' check (audience in ('all', 'some')),
  include_children boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  published_at timestamptz not null default now(),
  edited_at timestamptz,
  reminded_at timestamptz
);
create index if not exists ws_notices_ws_idx on public.ws_notices (workspace_id, published_at desc);
create index if not exists ws_notices_photo_idx on public.ws_notices (photo_path) where photo_path is not null;

create table if not exists public.ws_notice_targets (
  notice_id uuid not null references public.ws_notices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (notice_id, user_id)
);
create table if not exists public.ws_notice_reads (
  notice_id uuid not null references public.ws_notices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notice_id, user_id)
);
create index if not exists ws_notice_reads_user_idx on public.ws_notice_reads (user_id);

-- 1. Paket: ikut pemilik aktivitas.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('ws_notice', 'Papan pengumuman tim', 'Info penting tampil paling atas di aktivitas dan di Hari ini semua anggota. Pembuatnya melihat siapa yang belum baca, bisa mengingatkan sekali tekan, dan bisa mengirim ke semua tim di bawahnya. Anggota yang diundang boleh akun gratis: membaca dan menekan Sudah baca.', 0, null, null, null, true, 41)
on conflict (key) do nothing;

create or replace function public.ws_notice_ok(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_owner_active(p_ws) and exists (
    select 1 from public.workspaces w where w.id = p_ws and not w.solo
      and (public.ws_user_plus(w.owner_id)
           or exists (select 1 from public.plan_features f where f.key = 'ws_notice' and (f.free_limit is null or f.free_limit > 0)))
  );
$$;

-- 2. Jangkauan: aktivitas ini + semua tim aktif di bawahnya. "union" mencegah putaran.
create or replace function public.ws_notice_spaces(p_ws uuid) returns table (space_id uuid)
language sql stable security definer set search_path = '' as $$
  with recursive down (id) as (
    select p_ws
    union
    select l.child_id from down d
      join public.ws_links l on l.parent_id = d.id and l.status = 'active'
      join public.workspaces w on w.id = l.child_id and not w.archived
  )
  select id from down;
$$;

-- Orang yang diminta membaca, dan lewat aktivitas mana ia membukanya. Penulisnya tidak dihitung.
create or replace function public.ws_notice_people(p_id uuid) returns table (user_id uuid, via uuid)
language sql stable security definer set search_path = '' as $$
  select distinct on (m.user_id) m.user_id, m.workspace_id
  from public.ws_notices n
  join public.workspace_members m on m.status = 'active'
    and (m.workspace_id = n.workspace_id
         or (n.include_children and m.workspace_id in (select s.space_id from public.ws_notice_spaces(n.workspace_id) s)))
  where n.id = p_id and m.user_id is distinct from n.created_by
    and (n.audience = 'all' or exists (select 1 from public.ws_notice_targets t where t.notice_id = n.id and t.user_id = m.user_id))
  order by m.user_id, (m.workspace_id = n.workspace_id) desc, m.workspace_id;
$$;

-- Boleh melihat: yang dituju, penulisnya, dan pemilik / Pengelola.
create or replace function public.ws_notice_sees(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ws_notices n where n.id = p_id and (
      public.ws_is_manager(n.workspace_id)
      or (n.created_by = auth.uid() and public.ws_is_member(n.workspace_id))
      or exists (select 1 from public.ws_notice_people(n.id) p where p.user_id = auth.uid())
    )
  );
$$;

-- 3. Hak akses. Tidak ada izin tulis langsung.
alter table public.ws_notices enable row level security;
alter table public.ws_notice_targets enable row level security;
alter table public.ws_notice_reads enable row level security;
drop policy if exists wsn_select on public.ws_notices;
create policy wsn_select on public.ws_notices for select using (public.ws_notice_sees(id));
drop policy if exists wsnt_select on public.ws_notice_targets;
create policy wsnt_select on public.ws_notice_targets for select using (
  user_id = auth.uid() or exists (select 1 from public.ws_notices n where n.id = notice_id and public.ws_is_manager(n.workspace_id))
);
drop policy if exists wsnr_select on public.ws_notice_reads;
create policy wsnr_select on public.ws_notice_reads for select using (
  user_id = auth.uid() or exists (select 1 from public.ws_notices n where n.id = notice_id and public.ws_is_manager(n.workspace_id) and public.ws_notice_ok(n.workspace_id))
);
revoke all on public.ws_notices, public.ws_notice_targets, public.ws_notice_reads from anon, authenticated;
grant select on public.ws_notices, public.ws_notice_targets, public.ws_notice_reads to authenticated;
grant all on public.ws_notices, public.ws_notice_targets, public.ws_notice_reads to service_role;

-- 4. Lonceng untuk yang belum baca. Mengembalikan penerima + alamatnya, supaya server bisa mengirim notifikasi HP.
create or replace function public.ws_notice_ring(p_id uuid, p_remind boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_title text; v_body text; v_to jsonb;
begin
  select left('📣 ' || n.title, 120),
         left(case when p_remind then 'Belum Anda baca · ' else '' end || w.name || coalesce(': ' || nullif(regexp_replace(n.body, '\s+', ' ', 'g'), ''), ''), 300)
    into v_title, v_body
    from public.ws_notices n join public.workspaces w on w.id = n.workspace_id where n.id = p_id;
  with t as (
    select p.user_id, '/tim/' || p.via || '#pengumuman-' || p_id as url
    from public.ws_notice_people(p_id) p
    where not exists (select 1 from public.ws_notice_reads r where r.notice_id = p_id and r.user_id = p.user_id)
  ), ins as (
    insert into public.notifications (user_id, title, body, url) select t.user_id, v_title, v_body, t.url from t
  )
  select jsonb_agg(jsonb_build_object('user', t.user_id, 'url', t.url)) into v_to from t;
  return jsonb_build_object('title', v_title, 'body', v_body, 'to', coalesce(v_to, '[]'::jsonb));
end $$;

-- 5. Tulis atau ubah. p_reread = minta semua orang membaca ulang (setelah isinya berubah).
create or replace function public.ws_notice_save(
  p_ws uuid, p_id uuid, p_title text, p_body text, p_link text, p_photo text, p_important boolean, p_ends date,
  p_users uuid[], p_children boolean, p_reread boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_id; old public.ws_notices; v_today date := (now() at time zone 'Asia/Jakarta')::date; v_users uuid[]; v_some boolean; v_ring jsonb;
begin
  if not public.ws_is_manager(p_ws) then raise exception 'Hanya pemilik dan Pengelola yang bisa menulis pengumuman'; end if;
  if not public.ws_notice_ok(p_ws) then raise exception 'Menulis pengumuman butuh EClub Plus pemilik aktivitas'; end if;
  if coalesce(btrim(p_title), '') = '' then raise exception 'Tulis dulu judul pengumumannya'; end if;
  if p_ends is not null and p_ends < v_today then raise exception 'Tanggal berakhir sudah lewat'; end if;
  if p_photo is not null and p_photo not like p_ws || '/%' then raise exception 'Foto tidak dikenal'; end if;
  v_some := coalesce(cardinality(p_users), 0) > 0;
  if v_some then
    select array_agg(m.user_id) into v_users from public.workspace_members m
      where m.workspace_id = p_ws and m.status = 'active' and m.user_id = any (p_users);
    if v_users is null then raise exception 'Pilih anggota yang dituju'; end if;
  end if;
  if coalesce(p_children, false) then
    if v_some then raise exception 'Kirim ke tim di bawah hanya untuk pengumuman ke semua anggota'; end if;
    if not public.ws_is_leader(p_ws) then raise exception 'Mengirim ke tim di bawah butuh EClub Plus pemilik aktivitas'; end if;
  end if;

  if p_id is null then
    -- Kunci per aktivitas supaya batasnya tidak terlewati oleh kiriman bersamaan.
    perform 1 from public.workspaces where id = p_ws for update;
    if (select count(*) from public.ws_notices n where n.workspace_id = p_ws and (n.ends_on is null or n.ends_on >= v_today)) >= 20 then
      raise exception 'Papan sudah berisi 20 pengumuman. Hapus yang lama dulu supaya tetap mudah dibaca';
    end if;
    insert into public.ws_notices (workspace_id, title, body, link_url, photo_path, important, ends_on, audience, include_children, created_by)
      values (p_ws, btrim(p_title), nullif(btrim(p_body), ''), nullif(p_link, ''), p_photo, coalesce(p_important, false), p_ends,
              case when v_some then 'some' else 'all' end, coalesce(p_children, false), auth.uid())
      returning id into v_id;
  else
    select * into old from public.ws_notices where id = p_id and workspace_id = p_ws for update;
    if not found then raise exception 'Pengumuman ini sudah tidak ada'; end if;
    update public.ws_notices set title = btrim(p_title), body = nullif(btrim(p_body), ''), link_url = nullif(p_link, ''), photo_path = p_photo,
        important = coalesce(p_important, false), ends_on = p_ends, audience = case when v_some then 'some' else 'all' end,
        include_children = coalesce(p_children, false), edited_at = now(),
        published_at = case when p_reread then now() else published_at end
      where id = p_id;
    delete from public.ws_notice_targets where notice_id = p_id;
    if p_reread then delete from public.ws_notice_reads where notice_id = p_id; end if;
  end if;
  if v_some then insert into public.ws_notice_targets (notice_id, user_id) select v_id, u from unnest(v_users) u on conflict do nothing; end if;
  -- Yang tidak lagi dituju tidak perlu melihat loncengnya. Diminta baca ulang = lonceng lamanya diganti yang baru.
  if p_id is not null then
    update public.notifications x set read_at = now()
      where x.read_at is null and x.url like '%#pengumuman-' || v_id
        and (p_reread or not exists (select 1 from public.ws_notice_people(v_id) p where p.user_id = x.user_id));
  end if;
  if p_id is null or p_reread then v_ring := public.ws_notice_ring(v_id, false); end if;
  return coalesce(v_ring, '{"to": []}'::jsonb) || jsonb_build_object('id', v_id, 'old_photo', case when old.photo_path is distinct from p_photo then old.photo_path end);
end $$;

create or replace function public.ws_notice_delete(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_photo text;
begin
  delete from public.ws_notices n where n.id = p_id and public.ws_is_manager(n.workspace_id) returning coalesce(n.photo_path, '') into v_photo;
  if not found then raise exception 'Pengumuman ini tidak bisa dihapus'; end if;
  update public.notifications set read_at = now() where read_at is null and url like '%#pengumuman-' || p_id;
  return v_photo;
end $$;

-- 6. "Sudah baca": lonceng tentang pengumuman ini ikut terbaca.
create or replace function public.ws_notice_read(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.ws_notice_people(p_id) p where p.user_id = auth.uid()) then return false; end if;
  insert into public.ws_notice_reads (notice_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null and url like '%#pengumuman-' || p_id;
  return true;
end $$;

-- 7. Ingatkan yang belum baca, paling cepat sejam sekali.
create or replace function public.ws_notice_remind(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n public.ws_notices;
begin
  select * into n from public.ws_notices where id = p_id for update;
  if not found or not public.ws_is_manager(n.workspace_id) then raise exception 'Hanya pemilik dan Pengelola yang bisa mengingatkan'; end if;
  if not public.ws_notice_ok(n.workspace_id) then raise exception 'Mengingatkan anggota butuh EClub Plus pemilik aktivitas'; end if;
  if n.ends_on < (now() at time zone 'Asia/Jakarta')::date then raise exception 'Pengumuman ini sudah berakhir'; end if;
  if n.reminded_at > now() - interval '1 hour' then raise exception 'Baru saja diingatkan. Coba lagi satu jam lagi'; end if;
  update public.ws_notices set reminded_at = now() where id = p_id;
  return public.ws_notice_ring(p_id, true);
end $$;

-- 8. Isi papan satu aktivitas: miliknya sendiri + kiriman dari aktivitas di atasnya. Yang sudah berakhir: 20 terakhir.
create or replace function public.ws_notice_board(p_ws uuid)
returns table (id uuid, workspace_id uuid, from_name text, title text, body text, link_url text, photo_path text, important boolean, ends_on date,
               audience text, include_children boolean, targets uuid[], author text, mine boolean, created_at timestamptz, published_at timestamptz,
               edited_at timestamptz, reminded_at timestamptz, ended boolean, must_read boolean, read_at timestamptz, can_edit boolean, can_delete boolean,
               read_count int, total int)
language sql stable security definer set search_path = '' as $$
  with recursive up (id) as (
    select p_ws where public.ws_is_member(p_ws)
    union
    select l.parent_id from up u join public.ws_links l on l.child_id = u.id and l.status = 'active'
  ), base as (
    select n.*, coalesce(n.ends_on < (now() at time zone 'Asia/Jakarta')::date, false) as is_ended,
           public.ws_is_manager(n.workspace_id) as mgr,
           exists (select 1 from public.ws_notice_people(n.id) p where p.user_id = auth.uid()) as must
    from up join public.ws_notices n on n.workspace_id = up.id
    where n.workspace_id = p_ws or n.include_children
  ), ranked as (
    select b.*, b.mgr and public.ws_notice_ok(b.workspace_id) as edit,
           row_number() over (partition by b.is_ended order by b.published_at desc) as rn
    from base b where b.must or b.mgr or b.created_by = auth.uid()
  )
  select r.id, r.workspace_id, case when r.workspace_id <> p_ws then w.name end, r.title, r.body, r.link_url, r.photo_path, r.important, r.ends_on,
         r.audience, r.include_children,
         case when r.edit then (select array_agg(t.user_id) from public.ws_notice_targets t where t.notice_id = r.id) end,
         coalesce(nullif(btrim(a.full_name), ''), '@' || a.username, 'Pengelola'), coalesce(r.created_by = auth.uid(), false),
         r.created_at, r.published_at, r.edited_at, r.reminded_at, r.is_ended, r.must, me.read_at, r.edit, r.mgr,
         case when r.edit then c.done end, case when r.edit then c.total end
  from ranked r
  join public.workspaces w on w.id = r.workspace_id
  left join public.profiles a on a.id = r.created_by
  left join public.ws_notice_reads me on me.notice_id = r.id and me.user_id = auth.uid()
  left join lateral (
    select count(*)::int as total, count(x.user_id)::int as done
    from public.ws_notice_people(r.id) p left join public.ws_notice_reads x on x.notice_id = r.id and x.user_id = p.user_id
    where r.edit
  ) c on true
  where not r.is_ended or r.rn <= 20
  order by r.is_ended, r.important desc, r.published_at desc;
$$;

-- 9. Hari ini: pengumuman yang belum saya baca dari semua aktivitas saya.
create or replace function public.ws_my_notices()
returns table (id uuid, via uuid, ws_name text, title text, body text, important boolean, ends_on date, has_photo boolean, has_link boolean, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with recursive up (via, id) as (
    select m.workspace_id, m.workspace_id from public.workspace_members m
      join public.workspaces w on w.id = m.workspace_id and not w.archived
      where m.user_id = auth.uid() and m.status = 'active'
    union
    select u.via, l.parent_id from up u join public.ws_links l on l.child_id = u.id and l.status = 'active'
  ), hit as (
    select distinct on (n.id) n.id, up.via, n.workspace_id
    from up join public.ws_notices n on n.workspace_id = up.id and (up.via = up.id or n.include_children)
    where n.created_by is distinct from auth.uid()
      and (n.ends_on is null or n.ends_on >= (now() at time zone 'Asia/Jakarta')::date)
      and (n.audience = 'all' or exists (select 1 from public.ws_notice_targets t where t.notice_id = n.id and t.user_id = auth.uid()))
      and not exists (select 1 from public.ws_notice_reads r where r.notice_id = n.id and r.user_id = auth.uid())
    order by n.id, (up.via = up.id) desc, up.via
  )
  select n.id, h.via, w.name, n.title, n.body, n.important, n.ends_on, n.photo_path is not null, n.link_url is not null, n.published_at
  from hit h join public.ws_notices n on n.id = h.id join public.workspaces w on w.id = n.workspace_id and not w.archived
  order by n.important desc, n.published_at desc limit 50;
$$;

-- 10. Siapa yang sudah dan belum baca (pemilik & Pengelola).
create or replace function public.ws_notice_readers(p_id uuid)
returns table (user_id uuid, name text, team text, read_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.user_id, coalesce(nullif(btrim(f.full_name), ''), '@' || f.username, 'Anggota'),
         case when p.via <> n.workspace_id then w.name end, r.read_at
  from public.ws_notices n
  cross join lateral public.ws_notice_people(n.id) p
  join public.profiles f on f.id = p.user_id
  join public.workspaces w on w.id = p.via
  left join public.ws_notice_reads r on r.notice_id = n.id and r.user_id = p.user_id
  where n.id = p_id and public.ws_is_manager(n.workspace_id) and public.ws_notice_ok(n.workspace_id)
  order by r.read_at is not null, w.name, 2 limit 500;
$$;

-- 11. Pengingat harian (server): yang Penting dan belum dibaca, hari ke-1 dan ke-3. Lonceng pengumuman yang berakhir ikut dirapikan.
create or replace function public.ws_notice_due() returns table (notice_id uuid, title text, ws_name text, user_id uuid, url text, day int, wa boolean)
language plpgsql security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  update public.notifications x set read_at = now()
    from public.ws_notices n
    where x.read_at is null and n.ends_on = v_today - 1 and x.url like '%#pengumuman-' || n.id;
  return query
    select n.id, n.title, w.name, p.user_id, '/tim/' || p.via || '#pengumuman-' || n.id,
           v_today - (n.published_at at time zone 'Asia/Jakarta')::date, coalesce(f.wa_opt_in, false)
    from public.ws_notices n
    join public.workspaces w on w.id = n.workspace_id and not w.archived
    cross join lateral public.ws_notice_people(n.id) p
    join public.profiles f on f.id = p.user_id
    where n.important and (n.ends_on is null or n.ends_on >= v_today)
      and v_today - (n.published_at at time zone 'Asia/Jakarta')::date in (1, 3)
      and public.ws_notice_ok(n.workspace_id)
      and not exists (select 1 from public.ws_notice_reads r where r.notice_id = n.id and r.user_id = p.user_id);
end $$;

-- 12. Foto: folder privat <aktivitas>/<file>, dibuka lewat tautan sementara dari server.
create or replace function public.ws_notice_folder(p_name text, p_write boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v text := split_part(p_name, '/', 1);
begin
  if v !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return public.ws_is_manager(v::uuid) and (not p_write or public.ws_notice_ok(v::uuid));
end $$;
insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
  values ('pengumuman', 'pengumuman', false, array['image/png', 'image/jpeg', 'image/webp'], 3145728)
  on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types, file_size_limit = excluded.file_size_limit;
drop policy if exists "pengumuman unggah" on storage.objects;
create policy "pengumuman unggah" on storage.objects for insert to authenticated
  with check (bucket_id = 'pengumuman' and public.ws_notice_folder(name, true));
drop policy if exists "pengumuman hapus" on storage.objects;
create policy "pengumuman hapus" on storage.objects for delete to authenticated
  using (bucket_id = 'pengumuman' and public.ws_notice_folder(name, false));
drop policy if exists "pengumuman dibaca" on storage.objects;
create policy "pengumuman dibaca" on storage.objects for select to authenticated
  using (bucket_id = 'pengumuman' and (public.ws_notice_folder(name, false) or exists (select 1 from public.ws_notices n where n.photo_path = name)));

-- 13. Izin fungsi: pembantu di dalam tidak bisa dipanggil langsung dari aplikasi.
revoke execute on function public.ws_notice_spaces(uuid), public.ws_notice_people(uuid), public.ws_notice_ring(uuid, boolean), public.ws_notice_due() from public, anon, authenticated;
revoke execute on function public.ws_notice_ok(uuid), public.ws_notice_sees(uuid), public.ws_notice_folder(text, boolean),
  public.ws_notice_save(uuid, uuid, text, text, text, text, boolean, date, uuid[], boolean, boolean), public.ws_notice_delete(uuid), public.ws_notice_read(uuid),
  public.ws_notice_remind(uuid), public.ws_notice_board(uuid), public.ws_my_notices(), public.ws_notice_readers(uuid) from public, anon;
grant execute on function public.ws_notice_ok(uuid), public.ws_notice_sees(uuid), public.ws_notice_folder(text, boolean),
  public.ws_notice_save(uuid, uuid, text, text, text, text, boolean, date, uuid[], boolean, boolean), public.ws_notice_delete(uuid), public.ws_notice_read(uuid),
  public.ws_notice_remind(uuid), public.ws_notice_board(uuid), public.ws_my_notices(), public.ws_notice_readers(uuid) to authenticated, service_role;
grant execute on function public.ws_notice_due() to service_role;

notify pgrst, 'reload schema';
