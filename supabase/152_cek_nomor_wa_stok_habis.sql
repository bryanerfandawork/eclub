-- 152: Kode WhatsApp saat nomor diisi atau diganti + barang habis di toko online (28 Des 2026, disetujui Ridha).
--   * profiles.wa_verified_at: kosong = nomor belum dicek. EClub tidak mengirim pesan WhatsApp ke nomor yang belum dicek.
--     Nomor yang SUDAH tersimpan sebelum SQL ini dianggap sudah dicek, jadi anggota lama tidak perlu apa-apa.
--   * wa_codes: kode 4 angka (hanya sidiknya yang disimpan), berlaku 10 menit, 5 kali coba. Hanya server yang bisa membaca.
--   * shops.sell_empty: penjual tetap menerima pesanan walau stoknya habis (bawaan: tidak).
-- Aman dijalankan ulang.

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'wa_verified_at') then
    alter table public.profiles add column wa_verified_at timestamptz;
    update public.profiles set wa_verified_at = now() where whatsapp is not null;
  end if;
end $$;
-- Anggota hanya boleh membaca. Yang mengisi kolom ini hanya server, setelah kodenya cocok.
grant select (wa_verified_at) on public.profiles to authenticated;

create or replace function public.wa_number_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.whatsapp is distinct from old.whatsapp then new.wa_verified_at := null; end if;
  return new;
end $$;
drop trigger if exists wa_number_changed on public.profiles;
create trigger wa_number_changed before update of whatsapp on public.profiles
  for each row execute function public.wa_number_changed();

create table if not exists public.wa_codes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  wa text not null,
  hash text not null,
  tries smallint not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
create index if not exists wa_codes_user_idx on public.wa_codes (user_id, created_at desc);
create index if not exists wa_codes_wa_idx on public.wa_codes (wa, created_at desc);
alter table public.wa_codes enable row level security;
revoke all on public.wa_codes from public, anon, authenticated;
grant all on public.wa_codes to service_role;

-- Hasil: ok | tunggu (belum 1 menit) | batas (5 kode per orang atau per nomor dalam 24 jam).
create or replace function public.wa_code_new(p_user uuid, p_wa text, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('wa_code:' || p_wa));
  perform pg_advisory_xact_lock(hashtext('wa_code:' || p_user::text));
  delete from public.wa_codes where created_at < now() - interval '2 days';
  if exists (select 1 from public.wa_codes where user_id = p_user and created_at > now() - interval '1 minute') then return 'tunggu'; end if;
  if (select count(*) from public.wa_codes where user_id = p_user and created_at > now() - interval '1 day') >= 5
    or (select count(*) from public.wa_codes where wa = p_wa and created_at > now() - interval '1 day') >= 5 then return 'batas'; end if;
  insert into public.wa_codes (user_id, wa, hash) values (p_user, p_wa, p_hash);
  return 'ok';
end $$;

-- Hasil: ok | salah | habis (5 kali salah, lewat 10 menit, atau nomornya sudah diganti).
create or replace function public.wa_code_check(p_user uuid, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.wa_codes;
begin
  select * into r from public.wa_codes where user_id = p_user order by created_at desc, id desc limit 1 for update;
  if r.id is null or r.expires_at < now() or r.tries >= 5 then return 'habis'; end if;
  if r.hash <> p_hash then
    update public.wa_codes set tries = tries + 1 where id = r.id;
    return case when r.tries + 1 >= 5 then 'habis' else 'salah' end;
  end if;
  update public.profiles set wa_verified_at = now() where id = p_user and whatsapp = r.wa;
  if not found then return 'habis'; end if;
  update public.wa_codes set expires_at = now() where id = r.id;
  return 'ok';
end $$;
revoke execute on function public.wa_number_changed() from public, anon, authenticated;
revoke execute on function public.wa_code_new(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.wa_code_check(uuid, text) from public, anon, authenticated;
grant execute on function public.wa_code_new(uuid, text, text) to service_role;
grant execute on function public.wa_code_check(uuid, text) to service_role;

-- Barang habis di toko online ------------------------------------------------
alter table public.shops add column if not exists sell_empty boolean not null default false;

create or replace function public.shop_order_stock_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if jsonb_typeof(new.items) is distinct from 'array' then return new; end if;
  if (select s.sell_empty from public.shops s where s.id = new.shop_id) then return new; end if;
  for r in
    select p.name, p.stock, x.qty from (
      select i ->> 'id' as id, sum((i ->> 'qty')::numeric) as qty from jsonb_array_elements(new.items) i where i ? 'id' group by 1
    ) x join public.shop_products p on p.id::text = x.id and p.shop_id = new.shop_id
    where p.track_stock and not p.has_variants and coalesce(p.stock, 0) < x.qty
    limit 1
  loop
    if coalesce(r.stock, 0) <= 0 then raise exception '% sedang habis', r.name; end if;
    raise exception 'Stok % tinggal %', r.name, public.biz_qty(r.stock);
  end loop;
  return new;
end $$;
revoke execute on function public.shop_order_stock_guard() from public, anon, authenticated;
drop trigger if exists shop_order_stock_guard on public.shop_orders;
create trigger shop_order_stock_guard before insert on public.shop_orders
  for each row when (new.channel = 'online') execute function public.shop_order_stock_guard();

notify pgrst, 'reload schema';
