-- EClub tahap 88: Barang koleksi + kirim hadiah ke teman (Ridha, 13 Des 2026).
--  * avatar_catalog: kelangkaan, edisi terbatas (jumlah maksimal + tanggal jual), nomor edisi saat dibeli.
--  * avatar_items.active: barang yang sudah dihadiahkan tetap tercatat (poin yang dipakai tidak kembali),
--    tapi bukan milik pengirim lagi.
--  * avatar_gifts: kirim barang ke username. Penerima menekan Terima (ACC) → barang pindah.
--    Mengirim khusus Plus/Pro/Trial; menerima boleh semua akun. Gaya/warna (kunci gaya) tidak bisa dikirim.
-- Butuh SQL 024, 085, 087. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.

alter table public.avatar_catalog add column if not exists rarity text not null default 'biasa';
alter table public.avatar_catalog add column if not exists max_supply int;
alter table public.avatar_catalog add column if not exists sell_from date;
alter table public.avatar_catalog add column if not exists sell_until date;
alter table public.avatar_items add column if not exists edition int;
alter table public.avatar_items add column if not exists active boolean not null default true;

update public.avatar_catalog set rarity = 'langka' where key in ('topi_koki', 'tas', 'kacamata_hitam');
update public.avatar_catalog set rarity = 'epik' where key in ('topi_wisuda', 'piala');
update public.avatar_catalog set rarity = 'legenda' where key = 'mahkota';
insert into public.avatar_catalog (key, price, rarity, max_supply, sell_from, sell_until) values
  ('bunga_mawar', 150, 'langka', null, null, null),
  ('bintang_perdana', 300, 'legenda', 1000, null, '2027-01-31'),
  ('ketupat', 200, 'epik', 500, '2027-03-01', '2027-04-15'),
  ('bendera', 200, 'epik', 500, '2027-08-01', '2027-08-31')
on conflict (key) do nothing;

-- Beli: cek tanggal jual & stok edisi, beri nomor edisi. Barang yang pernah dihadiahkan bisa dibeli lagi.
create or replace function public.avatar_buy(p_key text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  c public.avatar_catalog;
  v_base json;
  v_earned bigint;
  v_spent bigint;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_ed int;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  select * into c from public.avatar_catalog where key = p_key and active;
  if c.key is null then raise exception 'Barang tidak ditemukan.'; end if;
  if not (c.free_buy or public.has_plus() or public.is_staff()) then raise exception 'Belanja di Toko Avatar khusus member Plus.'; end if;
  if c.sell_from is not null and v_today < c.sell_from then raise exception 'Barang edisi ini belum dijual.'; end if;
  if c.sell_until is not null and v_today > c.sell_until then raise exception 'Masa jual edisi ini sudah berakhir.'; end if;
  if exists (select 1 from public.avatar_items where user_id = v_uid and item_key = p_key and active) then
    return json_build_object('ok', true, 'owned', true);
  end if;
  perform pg_advisory_xact_lock(hashtext('avatar_buy' || v_uid::text));
  perform pg_advisory_xact_lock(hashtext('avatar_ed' || p_key));
  if c.max_supply is not null then
    select coalesce(max(edition), 0) + 1 into v_ed from public.avatar_items where item_key = p_key;
    if v_ed > c.max_supply then raise exception 'Edisi terbatas ini sudah habis.'; end if;
  end if;
  v_base := public.game_base_points();
  v_earned := coalesce((v_base->>'reports')::bigint, 0) * 10 + coalesce((v_base->>'full_days')::bigint, 0) * 20 + coalesce((v_base->>'claimed')::bigint, 0);
  select coalesce(sum(price), 0) into v_spent from public.avatar_items where user_id = v_uid;
  if v_earned - v_spent < c.price then raise exception 'Poin belum cukup. Kumpulkan dari laporan harian dan misi.'; end if;
  insert into public.avatar_items (user_id, item_key, price, edition, active) values (v_uid, p_key, c.price, v_ed, true)
    on conflict (user_id, item_key) do update set active = true, price = public.avatar_items.price + excluded.price, edition = coalesce(excluded.edition, public.avatar_items.edition), bought_at = now();
  return json_build_object('ok', true, 'left', v_earned - v_spent - c.price, 'edition', v_ed);
end $$;
revoke execute on function public.avatar_buy(text) from public, anon;
grant execute on function public.avatar_buy(text) to authenticated;

create table if not exists public.avatar_gifts (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  item_key text not null references public.avatar_catalog (key) on delete cascade,
  note text check (note is null or char_length(note) <= 120),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create unique index if not exists avatar_gifts_one_pending on public.avatar_gifts (from_user, item_key) where status = 'pending';
create index if not exists avatar_gifts_to_idx on public.avatar_gifts (to_user, status);
alter table public.avatar_gifts enable row level security;
drop policy if exists avg_read on public.avatar_gifts;
create policy avg_read on public.avatar_gifts for select using (auth.uid() in (from_user, to_user));
grant select on public.avatar_gifts to authenticated;
grant all on public.avatar_gifts to service_role;

-- Kirim hadiah: barang milik sendiri (bukan kunci gaya), ke username lain, maks 10 kiriman per hari.
create or replace function public.gift_send(p_key text, p_username text, p_note text default null) returns json
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_to uuid; v_name text; v_id uuid;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Mengirim hadiah khusus member Plus. Menerima hadiah boleh semua akun.'; end if;
  if exists (select 1 from public.avatar_catalog where key = p_key and free_buy) then raise exception 'Gaya & warna tidak bisa dihadiahkan.'; end if;
  if not exists (select 1 from public.avatar_items where user_id = v_uid and item_key = p_key and active) then raise exception 'Barang ini bukan milik Anda.'; end if;
  select id, coalesce(nullif(split_part(trim(full_name), ' ', 1), ''), username) into v_to, v_name from public.profiles where lower(username) = lower(trim(both '@' from trim(p_username)));
  if v_to is null then raise exception 'Username tidak ditemukan.'; end if;
  if v_to = v_uid then raise exception 'Tidak bisa mengirim ke diri sendiri.'; end if;
  if exists (select 1 from public.avatar_items where user_id = v_to and item_key = p_key and active) then raise exception 'Teman Anda sudah punya barang ini.'; end if;
  if (select count(*) from public.avatar_gifts where from_user = v_uid and created_at > now() - interval '1 day') >= 10 then raise exception 'Maksimal 10 hadiah per hari.'; end if;
  insert into public.avatar_gifts (from_user, to_user, item_key, note) values (v_uid, v_to, p_key, nullif(left(trim(coalesce(p_note, '')), 120), ''))
    returning id into v_id;
  insert into public.notifications (user_id, title, body, url)
    values (v_to, '🎁 Ada hadiah untuk Teman Tumbuh Anda',
            coalesce((select split_part(trim(full_name), ' ', 1) from public.profiles where id = v_uid), 'Teman') || ' mengirim barang koleksi. Buka untuk menerima.',
            '/avatar/toko#hadiah');
  return json_build_object('ok', true, 'id', v_id, 'to', v_name);
end $$;
revoke execute on function public.gift_send(text, text, text) from public, anon;
grant execute on function public.gift_send(text, text, text) to authenticated;

-- Jawab hadiah (penerima) atau batalkan (pengirim).
create or replace function public.gift_answer(p_id uuid, p_accept boolean) returns json
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); g public.avatar_gifts; v_ed int;
begin
  select * into g from public.avatar_gifts where id = p_id for update;
  if g.id is null or g.status <> 'pending' then raise exception 'Hadiah ini sudah tidak menunggu.'; end if;
  if v_uid = g.from_user and not p_accept then
    update public.avatar_gifts set status = 'cancelled', answered_at = now() where id = p_id;
    return json_build_object('ok', true, 'status', 'cancelled');
  end if;
  if v_uid <> g.to_user then raise exception 'Hadiah ini bukan untuk Anda.'; end if;
  if not p_accept then
    update public.avatar_gifts set status = 'rejected', answered_at = now() where id = p_id;
    return json_build_object('ok', true, 'status', 'rejected');
  end if;
  select edition into v_ed from public.avatar_items where user_id = g.from_user and item_key = g.item_key and active;
  if not found then
    update public.avatar_gifts set status = 'cancelled', answered_at = now() where id = p_id;
    raise exception 'Barang ini sudah tidak dimiliki pengirim.';
  end if;
  -- Pindah milik. Poin pengirim tidak kembali (baris lama tetap tercatat, hanya tidak aktif).
  update public.avatar_items set active = false where user_id = g.from_user and item_key = g.item_key;
  update public.profiles set avatar = jsonb_set(coalesce(avatar, '{}'::jsonb), '{wear}',
      coalesce((select jsonb_object_agg(k, v) from jsonb_each(coalesce(avatar->'wear', '{}'::jsonb)) as w(k, v) where v <> to_jsonb(g.item_key)), '{}'::jsonb))
    where id = g.from_user;
  insert into public.avatar_items (user_id, item_key, price, edition, active) values (g.to_user, g.item_key, 0, v_ed, true)
    on conflict (user_id, item_key) do update set active = true, edition = excluded.edition;
  update public.avatar_gifts set status = 'accepted', answered_at = now() where id = p_id;
  insert into public.notifications (user_id, title, body, url)
    values (g.from_user, '🎁 Hadiah Anda diterima', 'Teman Anda menerima barang koleksi yang Anda kirim. Terima kasih sudah berbagi!', '/avatar/toko');
  return json_build_object('ok', true, 'status', 'accepted');
end $$;
revoke execute on function public.gift_answer(uuid, boolean) from public, anon;
grant execute on function public.gift_answer(uuid, boolean) to authenticated;

-- Sisa edisi terbatas (angka saja, tanpa data pemilik).
create or replace function public.avatar_supply() returns table (key text, sold int, max_supply int)
language sql stable security definer set search_path = public as $$
  select c.key, coalesce((select max(i.edition) from public.avatar_items i where i.item_key = c.key), 0)::int, c.max_supply
  from public.avatar_catalog c where c.max_supply is not null;
$$;
grant execute on function public.avatar_supply() to authenticated;

notify pgrst, 'reload schema';
