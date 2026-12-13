-- EClub tahap 89: Pasar antar member + Musim 3 bulanan + Tantangan Tahunan (Ridha, 13 Des 2026).
--  * point_moves: tambahan/kurangan poin BELANJA (hasil jual di pasar, hadiah Musim). Tidak mengubah level/tahap tumbuh.
--    Saldo belanja = poin terkumpul - poin terpakai + point_moves  → fungsi point_balance().
--  * Pasar: member Plus memasang barang koleksi dengan harga poin; pembeli Plus membayar; penjual menerima 90%
--    (10% hangus supaya poin tidak bisa "diternak"). Poin TIDAK bisa dibeli dengan uang & tidak bisa ditukar rupiah.
--  * Musim (Jan–Mar, Apr–Jun, Jul–Sep, Okt–Des): 3 target; hadiah poin jalur biasa (semua) + jalur emas (Plus).
--  * Tantangan Tahunan: profiles.year_challenge = { years: 1|3|5, dream_id, start }.
-- Butuh SQL 082, 085, 087, 088. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.

create table if not exists public.point_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  delta int not null check (delta between -100000 and 100000),
  reason text not null check (char_length(reason) between 2 and 60),
  created_at timestamptz not null default now()
);
create unique index if not exists point_moves_once on public.point_moves (user_id, reason);
alter table public.point_moves enable row level security;
drop policy if exists pm_read on public.point_moves;
create policy pm_read on public.point_moves for select using (auth.uid() = user_id);
grant select on public.point_moves to authenticated;
grant all on public.point_moves to service_role;

-- Saldo poin belanja milik pemanggil.
create or replace function public.point_balance() returns bigint
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); b json; v_earned bigint; v_spent bigint; v_moves bigint;
begin
  b := public.game_base_points();
  v_earned := coalesce((b->>'reports')::bigint, 0) * 10 + coalesce((b->>'full_days')::bigint, 0) * 20 + coalesce((b->>'claimed')::bigint, 0);
  select coalesce(sum(price), 0) into v_spent from public.avatar_items where user_id = v_uid;
  select coalesce(sum(delta), 0) into v_moves from public.point_moves where user_id = v_uid;
  return v_earned - v_spent + v_moves;
end $$;
revoke execute on function public.point_balance() from public, anon;
grant execute on function public.point_balance() to authenticated;

-- avatar_buy memakai point_balance (ikut menghitung hasil jual & hadiah Musim).
create or replace function public.avatar_buy(p_key text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  c public.avatar_catalog;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_ed int;
  v_bal bigint;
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
  v_bal := public.point_balance();
  if v_bal < c.price then raise exception 'Poin belum cukup. Kumpulkan dari laporan harian dan misi.'; end if;
  insert into public.avatar_items (user_id, item_key, price, edition, active) values (v_uid, p_key, c.price, v_ed, true)
    on conflict (user_id, item_key) do update set active = true, price = public.avatar_items.price + excluded.price, edition = coalesce(excluded.edition, public.avatar_items.edition), bought_at = now();
  return json_build_object('ok', true, 'left', v_bal - c.price, 'edition', v_ed);
end $$;
revoke execute on function public.avatar_buy(text) from public, anon;
grant execute on function public.avatar_buy(text) to authenticated;

-- ===== Pasar =====
create table if not exists public.avatar_market (
  id uuid primary key default gen_random_uuid(),
  seller uuid not null references auth.users (id) on delete cascade,
  item_key text not null references public.avatar_catalog (key) on delete cascade,
  price int not null check (price between 10 and 5000),
  status text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  buyer uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  sold_at timestamptz
);
create unique index if not exists avatar_market_one_open on public.avatar_market (seller, item_key) where status = 'open';
create index if not exists avatar_market_open_idx on public.avatar_market (status, created_at desc);
alter table public.avatar_market enable row level security;
drop policy if exists am_read on public.avatar_market;
create policy am_read on public.avatar_market for select using (auth.role() = 'authenticated');
grant select on public.avatar_market to authenticated;
grant all on public.avatar_market to service_role;

create or replace function public.market_list(p_key text, p_price int) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Jual-beli di Pasar khusus member Plus.'; end if;
  if p_price is null or p_price < 10 or p_price > 5000 then raise exception 'Harga 10 sampai 5.000 poin.'; end if;
  if exists (select 1 from public.avatar_catalog where key = p_key and free_buy) then raise exception 'Gaya & warna tidak bisa dijual.'; end if;
  if not exists (select 1 from public.avatar_items where user_id = v_uid and item_key = p_key and active) then raise exception 'Barang ini bukan milik Anda.'; end if;
  if exists (select 1 from public.avatar_gifts where from_user = v_uid and item_key = p_key and status = 'pending') then raise exception 'Barang ini sedang dihadiahkan. Batalkan dulu hadiahnya.'; end if;
  insert into public.avatar_market (seller, item_key, price) values (v_uid, p_key, p_price) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.market_list(text, int) from public, anon;
grant execute on function public.market_list(text, int) to authenticated;

create or replace function public.market_cancel(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.avatar_market set status = 'cancelled' where id = p_id and seller = auth.uid() and status = 'open';
end $$;
revoke execute on function public.market_cancel(uuid) from public, anon;
grant execute on function public.market_cancel(uuid) to authenticated;

create or replace function public.market_buy(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); m public.avatar_market; v_ed int; v_bal bigint; v_gain int;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Jual-beli di Pasar khusus member Plus.'; end if;
  select * into m from public.avatar_market where id = p_id for update;
  if m.id is null or m.status <> 'open' then raise exception 'Barang ini sudah tidak dijual.'; end if;
  if m.seller = v_uid then raise exception 'Ini barang Anda sendiri.'; end if;
  if exists (select 1 from public.avatar_items where user_id = v_uid and item_key = m.item_key and active) then raise exception 'Anda sudah punya barang ini.'; end if;
  perform pg_advisory_xact_lock(hashtext('avatar_buy' || v_uid::text));
  v_bal := public.point_balance();
  if v_bal < m.price then raise exception 'Poin belum cukup.'; end if;
  select edition into v_ed from public.avatar_items where user_id = m.seller and item_key = m.item_key and active;
  if not found then
    update public.avatar_market set status = 'cancelled' where id = p_id;
    raise exception 'Barang ini sudah tidak dimiliki penjual.';
  end if;
  update public.avatar_items set active = false where user_id = m.seller and item_key = m.item_key;
  update public.profiles set avatar = jsonb_set(coalesce(avatar, '{}'::jsonb), '{wear}',
      coalesce((select jsonb_object_agg(k, v) from jsonb_each(coalesce(avatar->'wear', '{}'::jsonb)) as w(k, v) where v <> to_jsonb(m.item_key)), '{}'::jsonb))
    where id = m.seller;
  insert into public.avatar_items (user_id, item_key, price, edition, active) values (v_uid, m.item_key, m.price, v_ed, true)
    on conflict (user_id, item_key) do update set active = true, price = public.avatar_items.price + excluded.price, edition = excluded.edition;
  v_gain := floor(m.price * 0.9);
  insert into public.point_moves (user_id, delta, reason) values (m.seller, v_gain, 'pasar_' || m.id::text);
  update public.avatar_market set status = 'sold', buyer = v_uid, sold_at = now() where id = p_id;
  insert into public.notifications (user_id, title, body, url)
    values (m.seller, '🪙 Barang Anda terjual di Pasar', 'Anda menerima ' || v_gain || ' poin (90% dari ' || m.price || ').', '/avatar/pasar');
  return json_build_object('ok', true, 'left', v_bal - m.price);
end $$;
revoke execute on function public.market_buy(uuid) from public, anon;
grant execute on function public.market_buy(uuid) to authenticated;

-- Hadiah tidak boleh untuk barang yang sedang dijual.
create or replace function public.gift_market_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.avatar_market where seller = new.from_user and item_key = new.item_key and status = 'open') then
    raise exception 'Barang ini sedang dijual di Pasar. Tarik dulu dari Pasar.';
  end if;
  return new;
end $$;
drop trigger if exists gift_market_guard_trg on public.avatar_gifts;
create trigger gift_market_guard_trg before insert on public.avatar_gifts for each row execute function public.gift_market_guard();

-- ===== Musim =====
-- Kunci musim 'YYYY-Qn'. Target: 45 hari terisi, 15 hari lengkap, 20 peti misi dibuka.
create or replace function public.season_progress(p_key text) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); y int; q int; d0 date; d1 date; v_act int; v_full int; v_chest int;
begin
  if p_key !~ '^\d{4}-Q[1-4]$' then raise exception 'Musim tidak valid.'; end if;
  y := left(p_key, 4)::int; q := right(p_key, 1)::int;
  d0 := make_date(y, (q - 1) * 3 + 1, 1); d1 := (d0 + interval '3 months' - interval '1 day')::date;
  with d as (
    select action_date as day, 'r' as t from public.daily_actions where user_id = v_uid and done and action_date between d0 and d1
    union select log_date, 'k' from public.habit_logs where user_id = v_uid and log_date between d0 and d1
    union select entry_date, 's' from public.gratitude_entries where user_id = v_uid and entry_date between d0 and d1
    union select tx_date, 'u' from public.fin_transactions where user_id = v_uid and tx_date between d0 and d1
    union select check_date, 'u' from public.fin_checks where user_id = v_uid and check_date between d0 and d1
  ), per as (select day, count(distinct t) n from d group by day)
  select count(*), count(*) filter (where n = 4) into v_act, v_full from per;
  select count(*) into v_chest from public.game_claims where user_id = v_uid and kind = 'peti' and day between d0 and d1;
  return json_build_object('active', v_act, 'full', v_full, 'chests', v_chest,
    'free', exists (select 1 from public.point_moves where user_id = v_uid and reason = 'musim_' || p_key),
    'gold', exists (select 1 from public.point_moves where user_id = v_uid and reason = 'musim_emas_' || p_key));
end $$;
revoke execute on function public.season_progress(text) from public, anon;
grant execute on function public.season_progress(text) to authenticated;

create or replace function public.season_claim(p_key text, p_gold boolean) returns int
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); p json; v_pts int;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  p := public.season_progress(p_key);
  if (p->>'active')::int < 45 or (p->>'full')::int < 15 or (p->>'chests')::int < 20 then raise exception 'Target musim belum tercapai.'; end if;
  if p_gold and not (public.has_plus() or public.is_staff()) then raise exception 'Hadiah jalur emas khusus member Plus.'; end if;
  v_pts := case when p_gold then 150 else 100 end;
  insert into public.point_moves (user_id, delta, reason) values (v_uid, v_pts, case when p_gold then 'musim_emas_' else 'musim_' end || p_key)
    on conflict (user_id, reason) do nothing;
  if not found then raise exception 'Hadiah musim ini sudah diambil.'; end if;
  return v_pts;
end $$;
revoke execute on function public.season_claim(text, boolean) from public, anon;
grant execute on function public.season_claim(text, boolean) to authenticated;

-- ===== Tantangan Tahunan =====
alter table public.profiles add column if not exists year_challenge jsonb;
grant update (year_challenge) on public.profiles to authenticated;

-- Deskripsi paket diperbarui (Toko + Pasar + jalur emas Musim = Plus).
update public.plan_features
  set description = 'Tukar poin dengan barang koleksi, kirim hadiah ke teman, jual-beli di Pasar Koleksi, dan hadiah jalur emas tiap Musim. Akun Gratis bisa melihat, mencoba, menerima hadiah, dan ikut jalur biasa Musim.'
  where key = 'avatar_shop';

notify pgrst, 'reload schema';
