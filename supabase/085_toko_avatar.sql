-- EClub tahap 85: Toko Avatar (game tahap 3).
--  * avatar_catalog: daftar barang + harga poin (bisa diubah admin lewat SQL / nanti Admin > Paket).
--  * avatar_items: barang yang sudah dibeli member (sekali beli, milik selamanya).
--  * avatar_buy(key): beli dengan poin. Saldo = poin terkumpul (game_base_points) - poin terpakai.
--    Beli khusus Plus / Pro AI / Trial / admin. Gratis boleh melihat dan mencoba di toko.
--    Barang yang sudah dibeli tetap bisa dipakai walau paket Plus berakhir.
--  * Level tetap dari poin TERKUMPUL, jadi belanja tidak menurunkan level.
-- Butuh SQL 081, 082. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.

create table if not exists public.avatar_catalog (
  key text primary key check (key ~ '^[a-z0-9_]{2,30}$'),
  price int not null check (price between 0 and 100000),
  active boolean not null default true
);
alter table public.avatar_catalog enable row level security;
drop policy if exists avc_read on public.avatar_catalog;
create policy avc_read on public.avatar_catalog for select using (true);
grant select on public.avatar_catalog to authenticated, anon;
grant all on public.avatar_catalog to service_role;

insert into public.avatar_catalog (key, price) values
  ('peci', 60), ('bros_bunga', 60), ('topi_pet', 90), ('topi_koki', 120), ('topi_wisuda', 250), ('mahkota', 500),
  ('kacamata', 80), ('kacamata_hitam', 150),
  ('buku', 60), ('celengan', 100), ('tas', 120), ('piala', 350)
on conflict (key) do nothing;

create table if not exists public.avatar_items (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  item_key text not null references public.avatar_catalog (key) on delete cascade,
  price int not null check (price >= 0),
  bought_at timestamptz not null default now(),
  primary key (user_id, item_key)
);
alter table public.avatar_items enable row level security;
drop policy if exists avi_read on public.avatar_items;
create policy avi_read on public.avatar_items for select using (auth.uid() = user_id);
-- Tidak ada insert langsung: hanya lewat avatar_buy.
grant select on public.avatar_items to authenticated;
grant all on public.avatar_items to service_role;

create or replace function public.avatar_buy(p_key text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_price int;
  v_base json;
  v_earned bigint;
  v_spent bigint;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Belanja di Toko Avatar khusus member Plus.'; end if;
  select price into v_price from public.avatar_catalog where key = p_key and active;
  if v_price is null then raise exception 'Barang tidak ditemukan.'; end if;
  if exists (select 1 from public.avatar_items where user_id = v_uid and item_key = p_key) then
    return json_build_object('ok', true, 'owned', true);
  end if;
  -- Kunci per member supaya dua klik bersamaan tidak membuat saldo minus.
  perform pg_advisory_xact_lock(hashtext('avatar_buy' || v_uid::text));
  v_base := public.game_base_points();
  v_earned := coalesce((v_base->>'reports')::bigint, 0) * 10 + coalesce((v_base->>'full_days')::bigint, 0) * 20 + coalesce((v_base->>'claimed')::bigint, 0);
  select coalesce(sum(price), 0) into v_spent from public.avatar_items where user_id = v_uid;
  if v_earned - v_spent < v_price then raise exception 'Poin belum cukup. Kumpulkan dari laporan harian dan misi.'; end if;
  insert into public.avatar_items (user_id, item_key, price) values (v_uid, p_key, v_price);
  return json_build_object('ok', true, 'left', v_earned - v_spent - v_price);
end $$;
revoke execute on function public.avatar_buy(text) from public, anon;
grant execute on function public.avatar_buy(text) to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('avatar_shop', 'Toko Avatar', 'Tukar poin dari laporan harian & misi dengan topi, kacamata, dan barang lucu untuk Teman Tumbuh. Akun Gratis bisa melihat dan mencoba.', 0, null, null, null, true, 18)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
