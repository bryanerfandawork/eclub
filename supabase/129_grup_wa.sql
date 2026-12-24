-- =====================================================================
-- 129 · Grup WhatsApp khusus member & affiliate (25 Des 2026, Ridha)
--
-- 1. Dua grup: 'member' (aktif Plus / Pro AI) dan 'affiliate'. Link disimpan di wa_groups, BUKAN di
--    app_settings, karena app_settings bisa dibaca siapa saja. Hanya yang berhak yang menerima linknya.
--    Link kosong = ajakan tidak muncul di mana pun.
-- 2. wa_group_members mencatat siapa yang dikirimi link, menekan Gabung, dan menekan Sudah bergabung.
-- 3. Langganan habis: dihitung sejak tanggal berakhir. Setelah masa tenggang
--    (app_settings.wa_group_grace_days, bawaan 30, 0 = biarkan selamanya) namanya masuk daftar admin.
--    Mengeluarkan dari grup tetap dilakukan manual di WhatsApp.
-- Trial Plus belum mendapat grup. Butuh SQL 041. Aman dijalankan ulang.
-- =====================================================================

create table if not exists public.wa_groups (
  kind text primary key check (kind in ('member', 'affiliate')),
  url text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.wa_groups (kind) values ('member'), ('affiliate') on conflict (kind) do nothing;

create table if not exists public.wa_group_members (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null references public.wa_groups (kind),
  wa_sent_at timestamptz,   -- link dikirim lewat WhatsApp
  clicked_at timestamptz,   -- menekan tombol Gabung di aplikasi
  joined_at timestamptz,    -- menekan "Sudah bergabung"
  snoozed_until timestamptz,
  lapsed_at timestamptz,    -- sejak kapan langganannya tidak aktif
  removed_at timestamptz,   -- admin menandai sudah dikeluarkan dari grup
  primary key (user_id, kind)
);
create index if not exists wa_group_members_lapsed_idx on public.wa_group_members (lapsed_at) where removed_at is null;

alter table public.wa_groups enable row level security;
alter table public.wa_group_members enable row level security;
-- Aplikasi hanya lewat fungsi di bawah; server memakai service_role.
revoke all on public.wa_groups, public.wa_group_members from anon, authenticated;
grant select, insert, update, delete on public.wa_groups, public.wa_group_members to service_role;

insert into public.app_settings (key, value) values ('wa_group_grace_days', '30'), ('wa_groups_on', '[]') on conflict (key) do nothing;

-- Berhak masuk grup = Plus / Pro AI aktif dan bukan Trial, atau admin.
create or replace function public._wa_group_ok(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = p_user and (
      p.role in ('admin', 'super_admin')
      or (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())
          and not (p.trial_ends_at is not null and p.trial_ends_at is not distinct from p.plan_expires_at))));
$$;

-- Grup untuk orang yang sedang login. Kosong bila tidak berhak.
create or replace function public.my_wa_groups() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'kind', g.kind,
      'url', g.url,
      'joined', m.joined_at is not null and m.removed_at is null,
      'snoozed', coalesce(m.snoozed_until > now(), false),
      -- Pop-up grup affiliate hanya untuk yang sudah mengajak orang.
      'active', g.kind = 'member' or exists (select 1 from public.referrals r where r.referrer_id = auth.uid())
    ) order by g.kind desc), '[]'::jsonb)
  from public.wa_groups g
  left join public.wa_group_members m on m.kind = g.kind and m.user_id = auth.uid()
  where g.url <> '' and auth.uid() is not null and public._wa_group_ok(auth.uid());
$$;

create or replace function public.wa_group_mark(p_kind text, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public._wa_group_ok(auth.uid()) then raise exception 'Grup ini untuk member yang sedang aktif'; end if;
  if p_action not in ('clicked', 'joined', 'later') then raise exception 'Pilihan tidak dikenal'; end if;
  insert into public.wa_group_members (user_id, kind) values (auth.uid(), p_kind) on conflict do nothing;
  update public.wa_group_members set
    clicked_at = case when p_action = 'clicked' then now() else clicked_at end,
    joined_at = case when p_action = 'joined' then now() when removed_at is not null then null else joined_at end,
    snoozed_until = case when p_action = 'later' then now() + interval '3 days' else snoozed_until end,
    removed_at = case when p_action = 'later' then removed_at else null end,
    lapsed_at = null
  where user_id = auth.uid() and kind = p_kind;
end;
$$;

-- Tandai siapa yang langganannya sudah tidak aktif / sudah aktif lagi.
create or replace function public.wa_group_sweep() returns void
language sql security definer set search_path = '' as $$
  update public.wa_group_members m
     set lapsed_at = case when public._wa_group_ok(m.user_id) then null
                          else coalesce((select case when p.plan_expires_at < now() then p.plan_expires_at end from public.profiles p where p.id = m.user_id), now()) end
   where m.removed_at is null and (m.lapsed_at is null) = (not public._wa_group_ok(m.user_id));
$$;

-- Admin: link, masa tenggang, jumlah, dan daftar yang langganannya habis.
create or replace function public.admin_wa_groups() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  perform public.wa_group_sweep();
  return jsonb_build_object(
    'groups', (select jsonb_object_agg(g.kind, jsonb_build_object(
        'url', g.url,
        'joined', (select count(*) from public.wa_group_members m where m.kind = g.kind and m.joined_at is not null and m.removed_at is null))) from public.wa_groups g),
    'lapsed', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'kind', m.kind, 'name', p.full_name, 'whatsapp', p.whatsapp, 'lapsed_at', m.lapsed_at,
        'sure', m.joined_at is not null) order by m.lapsed_at)
      from public.wa_group_members m join public.profiles p on p.id = m.user_id
      where m.removed_at is null and m.lapsed_at is not null
        and (m.joined_at is not null or m.clicked_at is not null or m.wa_sent_at is not null)), '[]'::jsonb));
end;
$$;

create or replace function public.admin_wa_group_save(p_member text, p_affiliate text, p_grace int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_m text := trim(coalesce(p_member, '')); v_a text := trim(coalesce(p_affiliate, ''));
begin
  perform public.require_admin(true);
  if (v_m <> '' and v_m !~ '^https://chat\.whatsapp\.com/[A-Za-z0-9_-]{10,}') or (v_a <> '' and v_a !~ '^https://chat\.whatsapp\.com/[A-Za-z0-9_-]{10,}') then
    raise exception 'Link harus diawali https://chat.whatsapp.com/';
  end if;
  if v_m <> '' and v_m = v_a then raise exception 'Link kedua grup tidak boleh sama'; end if;
  update public.wa_groups set url = case kind when 'member' then v_m else v_a end, updated_at = now() where kind in ('member', 'affiliate');
  insert into public.app_settings (key, value) values
    ('wa_group_grace_days', to_jsonb(least(365, greatest(0, coalesce(p_grace, 30))))),
    -- Penanda untuk halaman umum: grup mana yang sudah siap (tanpa membocorkan link).
    ('wa_groups_on', (select coalesce(jsonb_agg(kind), '[]'::jsonb) from public.wa_groups where url <> ''))
  on conflict (key) do update set value = excluded.value;
end;
$$;

create or replace function public.admin_wa_group_removed(p_user uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Tidak diizinkan'; end if;
  update public.wa_group_members set removed_at = now(), joined_at = null where user_id = p_user and kind = p_kind;
end;
$$;

revoke execute on function public._wa_group_ok(uuid), public.wa_group_sweep(), public.my_wa_groups(), public.wa_group_mark(text, text),
  public.admin_wa_groups(), public.admin_wa_group_save(text, text, int), public.admin_wa_group_removed(uuid, text) from public, anon, authenticated;
grant execute on function public.my_wa_groups(), public.wa_group_mark(text, text),
  public.admin_wa_groups(), public.admin_wa_group_save(text, text, int), public.admin_wa_group_removed(uuid, text) to authenticated;
grant execute on function public._wa_group_ok(uuid), public.wa_group_sweep() to service_role;

notify pgrst, 'reload schema';
