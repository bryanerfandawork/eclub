-- EClub tahap 59: Aktivitas Induk (aktivitas saling terhubung).
--   Aktivitas pimpinan (mis. "PT Maju - Direksi") menaungi aktivitas lain sebagai anak (mis. "Tim Marketing").
--   1. Pemilik aktivitas anak menekan "Laporkan ke aktivitas induk" → pemilik induk menyetujui. Tanpa izin, tidak ada yang bisa mengintip.
--   2. Pimpinan (pemilik & Pengelola induk) melihat ringkasan tiap anak: progres, tugas terlambat, selesai minggu ini, siapa paling sibuk.
--   3. Pimpinan bisa melihat daftar tugas anak (baca saja). Tugas tetap diubah di aktivitas anak.
--   4. Target induk bisa dipecah ke target anak; capaian anak otomatis dijumlah ke target induk.
-- Butuh SQL 024-028 dan 052. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

-- 1. Tautan induk-anak. Satu aktivitas hanya punya satu induk.
create table if not exists public.ws_links (
  child_id uuid primary key references public.workspaces (id) on delete cascade,
  parent_id uuid not null references public.workspaces (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active')),
  requested_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  check (child_id <> parent_id)
);
create index if not exists ws_links_parent_idx on public.ws_links (parent_id, status);
alter table public.ws_links enable row level security;
drop policy if exists wsl_select on public.ws_links;
-- Dilihat anggota anak atau anggota induk. Semua perubahan lewat fungsi di bawah.
create policy wsl_select on public.ws_links for select using (public.ws_is_member(child_id) or public.ws_is_member(parent_id));
grant select on public.ws_links to authenticated;

-- 2. Target anak yang merupakan bagian dari target induk.
alter table public.ws_goals add column if not exists parent_goal_id uuid references public.ws_goals (id) on delete set null;
create index if not exists ws_goals_parent_idx on public.ws_goals (parent_goal_id) where parent_goal_id is not null;

-- 3. Fitur di tabel perbandingan paket (Admin > Paket). Gratis 0 = khusus Plus.
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('ws_parent', 'Aktivitas Induk (pantau banyak tim)', 'Satu aktivitas pimpinan memantau progres, tugas terlambat, dan target semua tim di bawahnya secara langsung, tanpa laporan manual.', 0, null, null, null, true, 40)
on conflict (key) do nothing;

create or replace function public.ws_parent_allowed(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_user_plus(p_user)
      or exists (select 1 from public.plan_features where key = 'ws_parent' and (free_limit is null or free_limit > 0));
$$;

-- Induk boleh dilihat pimpinan: pemilik/Pengelola induk, dan pemilik induk punya hak fitur ini.
create or replace function public.ws_is_leader(p_parent uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ws_is_manager(p_parent)
     and exists (select 1 from public.workspaces w where w.id = p_parent and public.ws_parent_allowed(w.owner_id));
$$;

-- 4. Ajukan tautan. Dipanggil pemilik aktivitas anak. Induk dipilih dari aktivitas yang ia ikuti, atau dari kode undangan induk.
create or replace function public.ws_link_request(p_child uuid, p_parent uuid default null, p_code text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_parent uuid; v_owner uuid; v_name text; v_child text;
begin
  if not exists (select 1 from public.workspaces where id = p_child and owner_id = auth.uid() and not archived) then
    raise exception 'Hanya pemilik aktivitas yang bisa melaporkan ke aktivitas induk';
  end if;
  if p_parent is not null then
    select id into v_parent from public.workspaces where id = p_parent and not archived;
  elsif coalesce(trim(p_code), '') <> '' then
    -- Terima kode saja atau tautan undangan lengkap (…/gabung/kode).
    select id into v_parent from public.workspaces
      where invite_code = regexp_replace(trim(p_code), '^.*/', '') and not archived;
  end if;
  if v_parent is null then raise exception 'Aktivitas induk tidak ditemukan. Cek lagi kode atau tautannya.'; end if;
  if v_parent = p_child then raise exception 'Tidak bisa menautkan ke dirinya sendiri'; end if;
  -- Cegah putaran: induk (dan induk-induknya) tidak boleh berada di bawah aktivitas ini.
  if exists (
    with recursive up(id) as (
      select v_parent
      union
      select l.parent_id from public.ws_links l join up on l.child_id = up.id where l.status = 'active'
    ) select 1 from up where id = p_child
  ) then
    raise exception 'Aktivitas itu sudah berada di bawah aktivitas ini';
  end if;
  insert into public.ws_links (child_id, parent_id, status, requested_by, created_at, approved_at)
    values (p_child, v_parent, 'pending', auth.uid(), now(), null)
    on conflict (child_id) do update set parent_id = excluded.parent_id, status = 'pending', requested_by = excluded.requested_by, created_at = now(), approved_at = null;
  -- Pemilik induk = saya sendiri (dan punya hak fitur): langsung aktif tanpa menunggu.
  select owner_id, name into v_owner, v_name from public.workspaces where id = v_parent;
  select name into v_child from public.workspaces where id = p_child;
  if v_owner = auth.uid() and public.ws_parent_allowed(v_owner) then
    update public.ws_links set status = 'active', approved_at = now() where child_id = p_child;
  elsif v_owner <> auth.uid() then
    insert into public.notifications (user_id, title, body, url)
      values (v_owner, left('Permintaan bergabung ke ' || v_name, 120), left('"' || v_child || '" ingin melapor ke aktivitas Anda. Setujui supaya progresnya terlihat di tab Tim di bawah.', 300), '/tim/' || v_parent || '?tab=bawah');
  end if;
  return v_parent;
end $$;

-- 5. Setujui / tolak. Dipanggil pemilik induk.
create or replace function public.ws_link_decide(p_child uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.ws_links; v_child_owner uuid; v_parent text;
begin
  select * into l from public.ws_links where child_id = p_child;
  if l.child_id is null then raise exception 'Permintaan tidak ditemukan'; end if;
  if not exists (select 1 from public.workspaces where id = l.parent_id and owner_id = auth.uid()) then
    raise exception 'Hanya pemilik aktivitas induk yang bisa menyetujui';
  end if;
  select owner_id into v_child_owner from public.workspaces where id = p_child;
  select name into v_parent from public.workspaces where id = l.parent_id;
  if p_ok then
    if not public.ws_parent_allowed(auth.uid()) then raise exception 'Aktivitas Induk butuh EClub Plus'; end if;
    update public.ws_links set status = 'active', approved_at = now() where child_id = p_child;
  else
    delete from public.ws_links where child_id = p_child;
  end if;
  if v_child_owner <> auth.uid() then
    insert into public.notifications (user_id, title, body, url)
      values (v_child_owner,
              left(case when p_ok then 'Disetujui: melapor ke ' else 'Ditolak: ' end || v_parent, 120),
              case when p_ok then 'Progres aktivitas Anda sekarang terlihat oleh pimpinan. Tugas tetap dikerjakan di aktivitas Anda.' else 'Pemilik aktivitas induk belum menyetujui permintaan Anda.' end,
              '/tim/' || p_child || '?tab=pengaturan');
  end if;
end $$;

-- 6. Lepas tautan. Boleh pemilik anak atau pemilik induk. Target anak tidak lagi dijumlah ke induk.
create or replace function public.ws_link_remove(p_child uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.ws_links;
begin
  select * into l from public.ws_links where child_id = p_child;
  if l.child_id is null then return; end if;
  if not exists (select 1 from public.workspaces where id in (l.child_id, l.parent_id) and owner_id = auth.uid()) then
    raise exception 'Hanya pemilik yang bisa melepas tautan';
  end if;
  update public.ws_goals g set parent_goal_id = null
    where g.workspace_id = p_child and g.parent_goal_id in (select id from public.ws_goals where workspace_id = l.parent_id);
  delete from public.ws_links where child_id = p_child;
end $$;

-- 7. Info induk untuk halaman aktivitas anak (anggota anak).
create or replace function public.ws_parent_info(p_ws uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.ws_is_member(p_ws) then null else (
    select jsonb_build_object(
      'parent_id', w.id, 'name', w.name, 'icon', w.icon, 'status', l.status, 'created_at', l.created_at,
      'goals', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title, 'unit', g.unit, 'target_value', g.target_value) order by g.created_at)
                         from public.ws_goals g where g.workspace_id = w.id and g.status = 'active' and l.status = 'active'), '[]'::jsonb))
    from public.ws_links l join public.workspaces w on w.id = l.parent_id
    where l.child_id = p_ws
  ) end;
$$;

-- 8. Ringkasan semua anak untuk pimpinan induk (pemilik & Pengelola). Permintaan tertunda ikut tampil.
create or replace function public.ws_children(p_parent uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date; v_week timestamptz; v_ok boolean;
begin
  if not public.ws_is_manager(p_parent) then return null; end if;
  v_ok := public.ws_is_leader(p_parent);
  v_week := (date_trunc('week', v_today::timestamp) at time zone 'Asia/Jakarta');
  return jsonb_build_object(
    'allowed', v_ok,
    'children', coalesce((
      select jsonb_agg(x order by (x->>'status') desc, x->>'name') from (
        select jsonb_build_object(
          'id', w.id, 'name', w.name, 'icon', w.icon, 'kind', w.kind, 'kind_label', w.kind_label, 'archived', w.archived,
          'status', l.status, 'requested_at', l.created_at,
          'owner', (select coalesce(nullif(trim(p.full_name), ''), '@' || p.username, 'Anggota') from public.profiles p where p.id = w.owner_id),
          'members', (select count(*) from public.workspace_members m where m.workspace_id = w.id and m.status = 'active'),
          'stats', case when l.status = 'active' and v_ok then (
            select jsonb_build_object(
              'total', count(*) filter (where t.status <> 'closed'),
              'done', count(*) filter (where t.status = 'done'),
              'open', count(*) filter (where t.status = 'open'),
              'late', count(*) filter (where t.status = 'open' and (t.plan_date < v_today or t.due_date < v_today)),
              'done_week', count(*) filter (where t.status = 'done' and t.done_at >= v_week),
              'busiest', (
                select jsonb_build_object('name', coalesce(nullif(trim(p.full_name), ''), '@' || p.username, 'Anggota'), 'open', b.n)
                from (select t2.assignee_id, count(*) n from public.ws_tasks t2
                      where t2.workspace_id = w.id and t2.status = 'open' and not coalesce(t2.archived, false) and t2.assignee_id is not null
                      group by t2.assignee_id order by count(*) desc limit 1) b
                join public.profiles p on p.id = b.assignee_id))
            from public.ws_tasks t where t.workspace_id = w.id and not coalesce(t.archived, false)
          ) end
        ) x
        from public.ws_links l join public.workspaces w on w.id = l.child_id
        where l.parent_id = p_parent
      ) s), '[]'::jsonb),
    -- Target anak yang menjadi bagian target induk ini.
    'goals', case when v_ok then coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'workspace_id', g.workspace_id, 'title', g.title, 'target_value', g.target_value,
                                          'current_value', g.current_value, 'unit', g.unit, 'status', g.status, 'parent_goal_id', g.parent_goal_id))
      from public.ws_goals g join public.ws_links l on l.child_id = g.workspace_id and l.parent_id = p_parent and l.status = 'active'
      where g.status <> 'dropped' and g.parent_goal_id in (select id from public.ws_goals where workspace_id = p_parent)
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- 9. Daftar tugas satu anak, baca saja, untuk pimpinan induk.
create or replace function public.ws_child_tasks(p_parent uuid, p_child uuid)
returns table (id uuid, title text, status text, who text, helpers int, plan_date date, due_date date, important boolean, started_at timestamptz, done_at timestamptz, section text, repeat_id uuid)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.status,
         coalesce((select coalesce(nullif(trim(p.full_name), ''), '@' || p.username, 'Anggota') from public.profiles p where p.id = t.assignee_id), 'Belum ditentukan'),
         coalesce(cardinality(array_remove(t.helpers, t.assignee_id)), 0),
         t.plan_date, t.due_date, coalesce(t.important, false), t.started_at, t.done_at,
         (select s.name from public.ws_sections s where s.id = t.section_id), t.repeat_id
  from public.ws_tasks t
  where t.workspace_id = p_child and not coalesce(t.archived, false) and t.status <> 'closed'
    and exists (select 1 from public.ws_links l where l.child_id = p_child and l.parent_id = p_parent and l.status = 'active')
    and public.ws_is_leader(p_parent)
    and (t.status = 'open' or t.done_at >= now() - interval '30 days')
  order by (t.status = 'done'), coalesce(t.important, false) desc, t.plan_date, t.created_at
  limit 400;
$$;

-- 10. Pecah target induk ke target anak (dipanggil pimpinan induk). Pemilik anak diberi tahu.
create or replace function public.ws_goal_split(p_goal uuid, p_child uuid, p_target numeric, p_title text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g public.ws_goals; v_id uuid; v_owner uuid; v_child text;
begin
  select * into g from public.ws_goals where id = p_goal and status = 'active';
  if g.id is null then raise exception 'Target tidak ditemukan'; end if;
  if not public.ws_is_leader(g.workspace_id) then raise exception 'Hanya pimpinan aktivitas induk (Plus) yang bisa membagi target'; end if;
  if not exists (select 1 from public.ws_links where child_id = p_child and parent_id = g.workspace_id and status = 'active') then
    raise exception 'Tim ini belum terhubung ke aktivitas Anda';
  end if;
  insert into public.ws_goals (workspace_id, title, target_value, current_value, unit, due_date, status, created_by, parent_goal_id)
    values (p_child, left(coalesce(nullif(trim(p_title), ''), g.title), 120), case when g.target_value is null then null else greatest(p_target, 0) end, 0, g.unit, g.due_date, 'active', auth.uid(), g.id)
    returning id into v_id;
  select owner_id, name into v_owner, v_child from public.workspaces where id = p_child;
  if v_owner <> auth.uid() then
    insert into public.notifications (user_id, title, body, url)
      values (v_owner, left('Target baru untuk ' || v_child, 120), left('Pimpinan membagi target "' || g.title || '" ke tim Anda. Perbarui capaiannya di tab Progres.', 300), '/tim/' || p_child || '?tab=progres');
  end if;
  return v_id;
end $$;

-- 11. Kaitkan target anak yang sudah ada ke target induk (dipanggil pemilik/Pengelola anak). null = lepas.
create or replace function public.ws_goal_attach(p_goal uuid, p_parent_goal uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.ws_goals;
begin
  select * into g from public.ws_goals where id = p_goal;
  if g.id is null or not public.ws_is_manager(g.workspace_id) then raise exception 'Tidak diizinkan'; end if;
  if p_parent_goal is not null and not exists (
    select 1 from public.ws_goals pg join public.ws_links l on l.parent_id = pg.workspace_id and l.child_id = g.workspace_id and l.status = 'active'
    where pg.id = p_parent_goal and pg.status = 'active'
  ) then raise exception 'Target induk tidak ditemukan'; end if;
  update public.ws_goals set parent_goal_id = p_parent_goal where id = p_goal;
end $$;

-- 12. Capaian naik otomatis: target induk = jumlah capaian target anak (yang tidak dihapus).
create or replace function public.ws_goal_rollup(p_goal uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_goal is null then return; end if;
  update public.ws_goals pg set current_value = coalesce((
      select sum(c.current_value) from public.ws_goals c where c.parent_goal_id = pg.id and c.status <> 'dropped'), 0)
    where pg.id = p_goal and exists (select 1 from public.ws_goals c where c.parent_goal_id = pg.id);
end $$;

create or replace function public.ws_goals_rollup_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.parent_goal_id is not null then perform public.ws_goal_rollup(old.parent_goal_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and new.parent_goal_id is not null
     and (tg_op = 'INSERT' or new.parent_goal_id is distinct from old.parent_goal_id or new.current_value is distinct from old.current_value or new.status is distinct from old.status) then
    perform public.ws_goal_rollup(new.parent_goal_id);
  end if;
  return null;
end $$;
drop trigger if exists ws_goals_rollup on public.ws_goals;
create trigger ws_goals_rollup after insert or update of parent_goal_id, current_value, status or delete on public.ws_goals
  for each row execute function public.ws_goals_rollup_trg();

revoke execute on function public.ws_parent_allowed, public.ws_is_leader, public.ws_link_request, public.ws_link_decide, public.ws_link_remove,
  public.ws_parent_info, public.ws_children, public.ws_child_tasks, public.ws_goal_split, public.ws_goal_attach, public.ws_goal_rollup from public, anon;
grant execute on function public.ws_parent_allowed, public.ws_is_leader, public.ws_link_request, public.ws_link_decide, public.ws_link_remove,
  public.ws_parent_info, public.ws_children, public.ws_child_tasks, public.ws_goal_split, public.ws_goal_attach to authenticated;

notify pgrst, 'reload schema';
