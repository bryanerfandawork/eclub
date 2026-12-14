-- EClub tahap 87: Teman Tumbuh bertumbuh + buka gaya pakai poin (Ridha, 13 Des 2026).
--  * Gaya rambut/hijab & warna (kulit, rambut, hijab, baju) dibuka dengan poin. Berlaku untuk SEMUA paket
--    (avatar_catalog.free_buy = true). Pilihan bawaan gratis. Aksesori Toko tetap khusus Plus.
--  * Member lama: pilihan yang sudah tersimpan tetap boleh dipakai (dicek di aplikasi).
--  * Member perempuan lama yang avatarnya belum pernah diatur tetap berhijab seperti tampilan sebelumnya.
--  * Tahap tumbuh (bayi sampai sesepuh) dihitung di aplikasi dari poin + capaian mimpi: tanpa tabel baru.
-- Butuh SQL 081, 082, 085. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.

alter table public.avatar_catalog add column if not exists free_buy boolean not null default false;

insert into public.avatar_catalog (key, price, free_buy) values
  ('style_pendek', 0, true),
  ('style_jambul', 60, true),
  ('style_panjang', 0, true),
  ('style_kuncir', 60, true),
  ('style_hijab', 20, true),
  ('skin_0', 40, true),
  ('skin_1', 0, true),
  ('skin_2', 40, true),
  ('skin_3', 40, true),
  ('skin_4', 40, true),
  ('hair_0', 0, true),
  ('hair_1', 50, true),
  ('hair_2', 50, true),
  ('hair_3', 50, true),
  ('hair_4', 50, true),
  ('hair_5', 50, true),
  ('hijab_0', 0, true),
  ('hijab_1', 50, true),
  ('hijab_2', 50, true),
  ('hijab_3', 50, true),
  ('hijab_4', 50, true),
  ('hijab_5', 50, true),
  ('hijab_6', 50, true),
  ('outfit_0', 0, true),
  ('outfit_1', 0, true),
  ('outfit_2', 50, true),
  ('outfit_3', 50, true),
  ('outfit_4', 50, true),
  ('outfit_5', 50, true),
  ('outfit_6', 50, true),
  ('outfit_7', 50, true)
on conflict (key) do update set free_buy = true;

create or replace function public.avatar_buy(p_key text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_price int;
  v_free boolean;
  v_base json;
  v_earned bigint;
  v_spent bigint;
begin
  if v_uid is null then raise exception 'Silakan masuk dulu.'; end if;
  select price, free_buy into v_price, v_free from public.avatar_catalog where key = p_key and active;
  if v_price is null then raise exception 'Barang tidak ditemukan.'; end if;
  if not (v_free or public.has_plus() or public.is_staff()) then raise exception 'Belanja di Toko Avatar khusus member Plus.'; end if;
  if exists (select 1 from public.avatar_items where user_id = v_uid and item_key = p_key) then
    return json_build_object('ok', true, 'owned', true);
  end if;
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

-- Avatar bawaan perempuan berubah jadi tanpa hijab untuk member BARU. Member lama yang belum pernah
-- mengatur avatar dikunci tetap berhijab supaya tampilannya tidak tiba-tiba berubah.
update public.profiles
  set avatar = coalesce(avatar, '{}'::jsonb) || jsonb_build_object('gender', 'P', 'style', 'hijab')
  where gender = 'P' and coalesce(avatar->>'style', '') = '';

update public.plan_features
  set description = 'Gratis: avatar Teman Tumbuh, tumbuh dari bayi sampai sesepuh, gaya & warna dibuka dengan poin, peta sampai wilayah sendiri. Plus: seluruh wilayah Peta Perjalanan terbuka.'
  where key = 'avatar_game';

notify pgrst, 'reload schema';
