-- 105: Mimpi Bersama (Ridha, 20 Des 2026).
--   Pemilik mimpi mengajak teman lewat username (bisa lebih dari satu). Teman menerima ajakan,
--   lalu masing-masing mencatat setoran tabungan sendiri (berapa, disimpan di mana, catatan),
--   ikut mencentang langkah aksi, dan melihat siapa sudah menabung berapa.
--   - dream_members: anggota mimpi (pending = belum menerima, accepted = ikut).
--   - dream_contribs: setoran tiap orang. Total mimpi (dreams.saved_amount) ikut bertambah/berkurang.
--     Bila memilih kantong sendiri, uangnya juga "ditandai" untuk mimpi ini di Keuangan (fin_dream_funds).
--   - Aturan akses tabel dreams TIDAK diubah: teman membaca & menulis hanya lewat fungsi di bawah,
--     jadi hitungan batas mimpi, Keuangan, dan halaman lain milik teman tidak terganggu.
--   - Paket: fitur dream_share. Gratis 0 = bisa diajak & ikut menabung, tidak bisa mengajak.
--     Plus 10 teman per mimpi, Pro AI tanpa batas (+ saran patungan AI).
-- Aman dijalankan ulang. Butuh SQL 023 (fin_dream_funds) dan 024 (notifications).

create table if not exists public.dream_members (
  dream_id uuid not null references public.dreams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  invited_by uuid references auth.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (dream_id, user_id)
);
create index if not exists dream_members_user_idx on public.dream_members (user_id, status);

create table if not exists public.dream_contribs (
  id uuid primary key default gen_random_uuid(),
  dream_id uuid not null references public.dreams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  amount bigint not null check (amount <> 0 and abs(amount) < 100000000000),
  place text check (place is null or char_length(place) <= 60),
  note text check (note is null or char_length(note) <= 140),
  pocket_id uuid references public.fin_pockets (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists dream_contribs_dream_idx on public.dream_contribs (dream_id, created_at desc);

-- Siapa yang mencentang langkah aksi (diisi otomatis).
alter table public.dream_actions add column if not exists done_by uuid references auth.users (id) on delete set null;
create or replace function public.dream_actions_done_by() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.done and not coalesce(old.done, false) then new.done_by := auth.uid();
  elsif not new.done then new.done_by := null;
  end if;
  return new;
end $$;
drop trigger if exists dream_actions_done_by_trg on public.dream_actions;
create trigger dream_actions_done_by_trg before update on public.dream_actions for each row execute function public.dream_actions_done_by();

alter table public.dream_members enable row level security;
alter table public.dream_contribs enable row level security;
-- Baca saja: pemilik mimpi melihat anggotanya, anggota melihat barisnya sendiri. Menulis hanya lewat fungsi.
drop policy if exists dm_read on public.dream_members;
create policy dm_read on public.dream_members for select using (
  user_id = auth.uid() or exists (select 1 from public.dreams d where d.id = dream_id and d.user_id = auth.uid()));
drop policy if exists dc_read on public.dream_contribs;
create policy dc_read on public.dream_contribs for select using (
  user_id = auth.uid() or exists (select 1 from public.dreams d where d.id = dream_id and d.user_id = auth.uid()));
grant select on public.dream_members, public.dream_contribs to authenticated;
grant all on public.dream_members, public.dream_contribs to service_role;

-- Peran saya di satu mimpi: owner / member / pending / null.
create or replace function public.dream_role(p_dream uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.dreams where id = p_dream and user_id = auth.uid()) then 'owner'
    else (select case status when 'accepted' then 'member' else 'pending' end
          from public.dream_members where dream_id = p_dream and user_id = auth.uid())
  end;
$$;

-- Kirim lonceng ke semua orang di mimpi (pemilik + anggota yang sudah ikut), kecuali saya.
create or replace function public.dream_notify_all(p_dream uuid, p_title text, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, url)
  select u, left(p_title, 120), left(p_body, 200), '/goals/' || p_dream
  from (
    select user_id u from public.dreams where id = p_dream
    union select user_id from public.dream_members where dream_id = p_dream and status = 'accepted'
  ) x
  where u <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);
$$;
revoke execute on function public.dream_notify_all from public, anon, authenticated;

-- Ajak teman (khusus pemilik, Plus ke atas).
create or replace function public.dream_share_invite(p_dream uuid, p_username text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; t text; me text; lim int; n int;
begin
  if public.dream_role(p_dream) is distinct from 'owner' then raise exception 'Hanya pemilik mimpi yang bisa mengajak teman.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Mengajak teman ke mimpi bersama khusus member Plus.'; end if;
  select case when public.has_pro() then pro_limit else plus_limit end into lim from public.plan_features where key = 'dream_share';
  if public.is_staff() then lim := null; end if;
  select count(*) into n from public.dream_members where dream_id = p_dream;
  if lim is not null and n >= lim then raise exception 'Paket Anda bisa mengajak % teman per mimpi.', lim; end if;
  select id into v from public.profiles where lower(username) = lower(trim(both '@ ' from coalesce(p_username, '')));
  if v is null then raise exception 'Username tidak ditemukan. Cek lagi ejaannya.'; end if;
  if v = auth.uid() then raise exception 'Itu username Anda sendiri.'; end if;
  select title into t from public.dreams where id = p_dream;
  select coalesce(nullif(full_name, ''), 'Teman') into me from public.profiles where id = auth.uid();
  insert into public.dream_members (dream_id, user_id, invited_by) values (p_dream, v, auth.uid()) on conflict do nothing;
  if found then
    insert into public.notifications (user_id, title, body, url)
      values (v, '🌟 Ajakan mimpi bersama', left(me || ' mengajak Anda mewujudkan: ' || t, 200), '/goals/' || p_dream);
  end if;
  return v;
end $$;

-- Terima / tolak ajakan.
create or replace function public.dream_share_respond(p_dream uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me text; t text;
begin
  if public.dream_role(p_dream) is distinct from 'pending' then raise exception 'Ajakan tidak ditemukan.'; end if;
  if p_accept then
    update public.dream_members set status = 'accepted' where dream_id = p_dream and user_id = auth.uid();
    select coalesce(nullif(full_name, ''), 'Teman') into me from public.profiles where id = auth.uid();
    select title into t from public.dreams where id = p_dream;
    perform public.dream_notify_all(p_dream, '🤝 ' || me || ' ikut mimpi bersama', t);
  else
    delete from public.dream_members where dream_id = p_dream and user_id = auth.uid();
  end if;
end $$;

-- Keluar (diri sendiri) atau keluarkan anggota (pemilik). Setoran yang sudah tercatat tetap ada.
create or replace function public.dream_share_remove(p_dream uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user <> auth.uid() and public.dream_role(p_dream) is distinct from 'owner' then raise exception 'Hanya pemilik mimpi yang bisa mengeluarkan anggota.'; end if;
  delete from public.dream_members where dream_id = p_dream and user_id = p_user;
end $$;

-- Catat setoran (positif = menabung, negatif = mengambil kembali).
create or replace function public.dream_share_contrib(p_dream uuid, p_amount bigint, p_place text, p_pocket uuid, p_note text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r text; cid uuid; pname text; me text; t text; mine bigint;
begin
  r := public.dream_role(p_dream);
  if r not in ('owner', 'member') then raise exception 'Anda belum ikut mimpi ini.'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) >= 100000000000 then raise exception 'Masukkan nominal.'; end if;
  if p_amount < 0 then
    select coalesce(sum(amount), 0) into mine from public.dream_contribs where dream_id = p_dream and user_id = auth.uid();
    if mine + p_amount < 0 then raise exception 'Tidak bisa mengambil lebih dari setoran Anda sendiri.'; end if;
  end if;
  if p_pocket is not null then
    select name into pname from public.fin_pockets where id = p_pocket and user_id = auth.uid();
    if pname is null then raise exception 'Kantong tidak ditemukan.'; end if;
  end if;
  insert into public.dream_contribs (dream_id, user_id, amount, place, note, pocket_id)
    values (p_dream, auth.uid(), p_amount, left(coalesce(nullif(trim(p_place), ''), pname), 60), left(nullif(trim(p_note), ''), 140), p_pocket)
    returning id into cid;
  update public.dreams set saved_amount = greatest(0, saved_amount + p_amount) where id = p_dream;
  if p_pocket is not null then
    insert into public.fin_dream_funds (user_id, dream_id, pocket_id, amount, kind)
      values (auth.uid(), p_dream, p_pocket, p_amount, case when p_amount > 0 then 'save' else 'release' end);
  end if;
  select coalesce(nullif(full_name, ''), 'Teman') into me from public.profiles where id = auth.uid();
  select title into t from public.dreams where id = p_dream;
  perform public.dream_notify_all(p_dream,
    case when p_amount > 0 then '💰 ' || me || ' menabung untuk mimpi bersama' else '↩️ ' || me || ' mengambil sebagian tabungan' end,
    t || ': Rp' || replace(to_char(abs(p_amount), 'FM999,999,999,999'), ',', '.'));
  return cid;
end $$;

-- Langkah aksi bersama: tambah & centang (anggota yang sudah ikut + pemilik).
create or replace function public.dream_share_action_add(p_dream uuid, p_title text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if public.dream_role(p_dream) not in ('owner', 'member') then raise exception 'Anda belum ikut mimpi ini.'; end if;
  if char_length(trim(coalesce(p_title, ''))) = 0 then raise exception 'Tuliskan langkahnya.'; end if;
  insert into public.dream_actions (dream_id, title) values (p_dream, left(trim(p_title), 160)) returning id into v;
  return v;
end $$;

create or replace function public.dream_share_action_toggle(p_action uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d uuid;
begin
  select dream_id into d from public.dream_actions where id = p_action;
  if d is null or public.dream_role(d) not in ('owner', 'member') then raise exception 'Anda belum ikut mimpi ini.'; end if;
  update public.dream_actions set done = not done where id = p_action;
end $$;

-- Isi lengkap satu mimpi bersama (untuk pemilik, anggota, dan yang diajak).
create or replace function public.dream_shared_view(p_dream uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r text; out jsonb;
begin
  r := public.dream_role(p_dream);
  if r is null then return null; end if;
  select jsonb_build_object(
    'role', r,
    'dream', (select to_jsonb(d) - 'user_id' || jsonb_build_object('owner_id', d.user_id) from public.dreams d where d.id = p_dream),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', x.u, 'name', coalesce(nullif(p.full_name, ''), p.username, 'Teman'), 'username', p.username,
        'status', x.st, 'total', coalesce((select sum(c.amount) from public.dream_contribs c where c.dream_id = p_dream and c.user_id = x.u), 0))
        order by x.ord, p.full_name)
      from (
        select user_id u, 'owner' st, 0 ord from public.dreams where id = p_dream
        union all select user_id, status, 1 from public.dream_members where dream_id = p_dream
      ) x join public.profiles p on p.id = x.u), '[]'::jsonb),
    'contribs', case when r = 'pending' then '[]'::jsonb else coalesce((
      select jsonb_agg(c2 order by c2->>'created_at' desc) from (
        select jsonb_build_object('id', c.id, 'user_id', c.user_id, 'name', coalesce(nullif(p.full_name, ''), p.username, 'Teman'),
          'amount', c.amount, 'place', c.place, 'note', c.note, 'created_at', c.created_at) c2
        from public.dream_contribs c join public.profiles p on p.id = c.user_id
        where c.dream_id = p_dream order by c.created_at desc limit 50) s), '[]'::jsonb) end,
    'actions', case when r = 'pending' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'done', a.done,
        'done_by', (select coalesce(nullif(p.full_name, ''), p.username) from public.profiles p where p.id = a.done_by)) order by a.created_at)
      from public.dream_actions a where a.dream_id = p_dream), '[]'::jsonb) end
  ) into out;
  return out;
end $$;

-- Mimpi orang lain yang saya ikuti / diajak.
create or replace function public.dreams_shared_with_me() returns table (
  id uuid, title text, category text, target_amount numeric, saved_amount numeric, target_date date, status text, owner_name text, my_status text)
language sql stable security definer set search_path = '' as $$
  select d.id, d.title, d.category, d.target_amount, d.saved_amount, d.target_date, d.status,
    coalesce(nullif(p.full_name, ''), p.username, 'Teman'), m.status
  from public.dream_members m join public.dreams d on d.id = m.dream_id left join public.profiles p on p.id = d.user_id
  where m.user_id = auth.uid() order by m.status desc, d.created_at desc;
$$;

do $$
declare f text;
begin
  foreach f in array array['dream_role(uuid)', 'dream_share_invite(uuid,text)', 'dream_share_respond(uuid,boolean)', 'dream_share_remove(uuid,uuid)',
    'dream_share_contrib(uuid,bigint,text,uuid,text)', 'dream_share_action_add(uuid,text)', 'dream_share_action_toggle(uuid)',
    'dream_shared_view(uuid)', 'dreams_shared_with_me()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('dream_share', 'Mimpi Bersama',
    'Wujudkan mimpi bareng teman/keluarga (misal liburan bersama): ajak lewat username, tiap orang catat setoran, lokasi uang, dan centang langkah. Gratis: bisa diajak & ikut menabung. Plus: mengajak sampai 10 teman per mimpi. Pro AI: tanpa batas + saran patungan AI.',
    0, 10, null, 'teman', true, 11)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
