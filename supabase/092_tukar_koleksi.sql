-- 092_tukar_koleksi.sql
-- Ridha 14 Des 2026: istilah jual-beli koleksi diganti supaya tidak terkesan bisa jadi uang asli.
-- "Pasar Koleksi" -> "Tukar Koleksi"; jual/beli -> tawarkan/tukar. Hanya teks pesan & notifikasi.
-- Logika, tabel, dan nama RPC tidak berubah (salinan 089 dengan teks baru). Aman dijalankan ulang.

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
  if not (c.free_buy or public.has_plus() or public.is_staff()) then raise exception 'Tukar poin di Toko Avatar khusus member Plus.'; end if;
  if c.sell_from is not null and v_today < c.sell_from then raise exception 'Barang edisi ini belum tersedia.'; end if;
  if c.sell_until is not null and v_today > c.sell_until then raise exception 'Masa tukar edisi ini sudah berakhir.'; end if;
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

create or replace function public.market_list(p_key text, p_price int) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Tukar Koleksi khusus member Plus.'; end if;
  if p_price is null or p_price < 10 or p_price > 5000 then raise exception 'Harga 10 sampai 5.000 poin.'; end if;
  if exists (select 1 from public.avatar_catalog where key = p_key and free_buy) then raise exception 'Gaya & warna tidak bisa ditawarkan.'; end if;
  if not exists (select 1 from public.avatar_items where user_id = v_uid and item_key = p_key and active) then raise exception 'Barang ini bukan milik Anda.'; end if;
  if exists (select 1 from public.avatar_gifts where from_user = v_uid and item_key = p_key and status = 'pending') then raise exception 'Barang ini sedang dihadiahkan. Batalkan dulu hadiahnya.'; end if;
  insert into public.avatar_market (seller, item_key, price) values (v_uid, p_key, p_price) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.market_list(text, int) from public, anon;
grant execute on function public.market_list(text, int) to authenticated;

create or replace function public.market_buy(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); m public.avatar_market; v_ed int; v_bal bigint; v_gain int;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  if not (public.has_plus() or public.is_staff()) then raise exception 'Tukar Koleksi khusus member Plus.'; end if;
  select * into m from public.avatar_market where id = p_id for update;
  if m.id is null or m.status <> 'open' then raise exception 'Barang ini sudah tidak ditawarkan.'; end if;
  if m.seller = v_uid then raise exception 'Ini barang Anda sendiri.'; end if;
  if exists (select 1 from public.avatar_items where user_id = v_uid and item_key = m.item_key and active) then raise exception 'Anda sudah punya barang ini.'; end if;
  perform pg_advisory_xact_lock(hashtext('avatar_buy' || v_uid::text));
  v_bal := public.point_balance();
  if v_bal < m.price then raise exception 'Poin belum cukup.'; end if;
  select edition into v_ed from public.avatar_items where user_id = m.seller and item_key = m.item_key and active;
  if not found then
    update public.avatar_market set status = 'cancelled' where id = p_id;
    raise exception 'Barang ini sudah tidak dimiliki pemiliknya.';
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
    values (m.seller, '🪙 Barang Anda sudah ditukar', 'Anda menerima ' || v_gain || ' poin (90% dari ' || m.price || ' poin). Poin hanya untuk main di EClub.', '/avatar/tukar');
  return json_build_object('ok', true, 'left', v_bal - m.price);
end $$;
revoke execute on function public.market_buy(uuid) from public, anon;
grant execute on function public.market_buy(uuid) to authenticated;

create or replace function public.gift_market_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.avatar_market where seller = new.from_user and item_key = new.item_key and status = 'open') then
    raise exception 'Barang ini sedang ditawarkan di Tukar Koleksi. Tarik dulu tawarannya.';
  end if;
  return new;
end $$;

-- Deskripsi paket (Admin > Paket) tanpa kata jual-beli.
update public.plan_features
  set description = 'Tukar poin dengan topi, kacamata, baju (jersey, batik, jas), gerakan avatar, dan barang koleksi; kirim hadiah ke teman; tawarkan dan tukar barang di Tukar Koleksi; hadiah jalur emas tiap Musim. Poin dan barang koleksi hanya untuk main di EClub, tidak bisa diuangkan. Akun Gratis bisa melihat, mencoba, memperbesar gambar, menerima hadiah, dan ikut jalur biasa Musim.'
  where key = 'avatar_shop';

notify pgrst, 'reload schema';
