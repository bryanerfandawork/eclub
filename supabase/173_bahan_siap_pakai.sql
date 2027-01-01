-- EClub SQL 173: Bahan siap pakai, dijual satuan dan menjadi bonus peserta Nyala Lagi (1 Jan 2027)
-- Jalankan di Supabase SQL Editor sesudah SQL 170. Aman dijalankan ulang: harga dan file yang sudah diubah admin tidak ditimpa.
-- Bahan baru dijual sesudah filenya diunggah di Admin > Mentoring & Event > Bahan siap pakai.

create table if not exists public.digital_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  price integer not null check (price between 1000 and 10000000),
  -- Nama file yang dicocokkan saat diunggah, dan letaknya di penyimpanan tertutup "bahan".
  file_name text not null,
  file_path text,
  -- Peserta acara dengan slug ini mendapat bahannya sejak hari acara.
  event_slug text,
  published boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.digital_items enable row level security;
revoke all on public.digital_items from anon, authenticated;
grant select, update on public.digital_items to authenticated;
drop policy if exists "bahan dikelola admin" on public.digital_items;
create policy "bahan dikelola admin" on public.digital_items for all to authenticated using (public.is_staff()) with check (public.is_staff());

create table if not exists public.digital_owned (
  order_id uuid primary key references public.orders (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.digital_items (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists digital_owned_user on public.digital_owned (user_id, item_id);
alter table public.digital_owned enable row level security;
-- Hanya dibaca dan diubah lewat fungsi di bawah.
revoke all on public.digital_owned from anon, authenticated;

insert into public.digital_items (slug, title, description, price, file_name, event_slug, sort) values
  ('perintah-ai', '100 Perintah AI Siap Salin', 'Untuk menata pikiran, menjual, membuat konten, dan mengurus uang. Salin ke aplikasi AI apa pun, lalu isi nama usaha Anda.', 99000, 'Bonus-100-Perintah-AI.pdf', 'nyala-lagi', 1),
  ('balasan-wa', '50 Balasan WhatsApp Siap Kirim', 'Saat ditawar, belum dibayar, dikomplain, sampai mengajak pelanggan lama kembali.', 79000, 'Bonus-50-Balasan-WhatsApp.pdf', 'nyala-lagi', 2),
  ('ide-konten', '90 Ide Konten untuk 90 Hari', 'Satu ide untuk satu hari. Tidak perlu lagi bingung mau mengunggah apa.', 79000, 'Bonus-90-Ide-Konten.pdf', 'nyala-lagi', 3),
  ('kalkulator-harga', 'Kalkulator Harga Jual dan Untung', 'File Excel. Isi modalnya, lalu terlihat untung per barang dan berapa yang harus terjual supaya tidak rugi.', 49000, 'Bonus-Kalkulator-Harga-Jual.xlsx', 'nyala-lagi', 4),
  ('corong', 'Lembar Corong Pemasaran', 'Isi lima angka, lalu terlihat bagian usaha yang paling bocor.', 49000, 'Bonus-Lembar-Corong-Pemasaran.pdf', 'nyala-lagi', 5),
  ('lembar-kerja', 'Lembar Kerja Nyala Lagi', 'Sembilan halaman untuk menata beban, memilih satu fokus, dan menyusun rencana 90 hari.', 49000, 'Lembar-Kerja-Nyala-Lagi.pdf', 'nyala-lagi', 6),
  ('kartu-saku', 'Kartu Saku 10 Ilmu', 'Inti setiap ilmu dan cara memakainya, dua ilmu di setiap halaman.', 29000, 'Bonus-Kartu-Saku-10-Ilmu.pdf', 'nyala-lagi', 7)
on conflict (slug) do nothing;

-- Penyimpanan tertutup. Member mengunduh lewat tautan sementara yang dibuat server.
insert into storage.buckets (id, name, public, file_size_limit) values ('bahan', 'bahan', false, 3145728)
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "bahan unggah admin" on storage.objects;
create policy "bahan unggah admin" on storage.objects for insert to authenticated with check (bucket_id = 'bahan' and public.is_staff());
drop policy if exists "bahan baca admin" on storage.objects;
create policy "bahan baca admin" on storage.objects for select to authenticated using (bucket_id = 'bahan' and public.is_staff());
drop policy if exists "bahan hapus admin" on storage.objects;
create policy "bahan hapus admin" on storage.objects for delete to authenticated using (bucket_id = 'bahan' and public.is_staff());

-- Cara memiliki bahan: membeli satuan (lunas), atau peserta acaranya sejak hari acara (WIB).
create or replace function public._digital_has(p_user uuid, p_item uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.digital_owned d join public.orders o on o.id = d.order_id and o.status = 'paid'
      where d.user_id = p_user and d.item_id = p_item) then 'yes'
    when exists (select 1 from public.digital_items i join public.events e on e.slug = i.event_slug
      join public.event_registrations r on r.event_id = e.id and r.user_id = p_user and r.status = 'confirmed'
      where i.id = p_item and (e.starts_at at time zone 'Asia/Jakarta')::date <= (now() at time zone 'Asia/Jakarta')::date) then 'yes'
    when exists (select 1 from public.digital_items i join public.events e on e.slug = i.event_slug
      join public.event_registrations r on r.event_id = e.id and r.user_id = p_user and r.status = 'confirmed'
      where i.id = p_item) then 'soon'
    else 'no' end;
$$;
revoke all on function public._digital_has(uuid, uuid) from public, anon, authenticated;

create or replace function public.digital_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'slug', i.slug, 'title', i.title, 'description', i.description, 'price', i.price,
      'event_slug', i.event_slug, 'has', h.v) order by i.sort, i.title)
    from public.digital_items i cross join lateral (select public._digital_has(auth.uid(), i.id) as v) h
    where i.file_path is not null and (i.published or h.v <> 'no')), '[]'::jsonb);
end;
$$;
revoke all on function public.digital_overview() from public, anon;
grant execute on function public.digital_overview() to authenticated;

-- Letak file, hanya untuk pemiliknya dan admin.
create or replace function public.digital_file(p_item uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.digital_items;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  select * into i from public.digital_items where id = p_item and file_path is not null;
  if not found or not (public.is_staff() or public._digital_has(auth.uid(), p_item) = 'yes') then raise exception 'Bahan ini belum Anda miliki'; end if;
  return jsonb_build_object('path', i.file_path, 'name', i.file_name);
end;
$$;
revoke all on function public.digital_file(uuid) from public, anon;
grant execute on function public.digital_file(uuid) to authenticated;

alter table public.orders drop constraint if exists orders_product_check;
alter table public.orders add constraint orders_product_check
  check (product in ('plus_monthly', 'plus_yearly', 'plus_pro_monthly', 'plus_pro_yearly', 'ai_credit_s', 'ai_credit_m', 'ai_credit_l', 'course', 'disc_report', 'mentoring', 'event', 'bahan'));

create or replace function public.buy_digital(p_item uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.digital_items; v_has text; v_order public.orders;
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  select * into i from public.digital_items where id = p_item and published and file_path is not null;
  if not found then raise exception 'Bahan ini belum dijual'; end if;
  v_has := public._digital_has(auth.uid(), p_item);
  if v_has = 'yes' then raise exception 'Bahan ini sudah Anda miliki'; end if;
  if v_has = 'soon' then raise exception 'Bahan ini sudah termasuk pelatihan Anda dan terbuka pada hari acara'; end if;
  v_order := public._make_order('bahan', p_item, i.title, i.price);
  return v_order.id;
end;
$$;
revoke all on function public.buy_digital(uuid) from public, anon;
grant execute on function public.buy_digital(uuid) to authenticated;

-- Pesanan lunas: pemicu tersendiri, supaya pemicu mentoring dan event tidak perlu ditulis ulang.
create or replace function public.orders_fulfill_digital() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.product = 'bahan' and new.status = 'paid' and old.status is distinct from 'paid'
    and exists (select 1 from public.digital_items where id = new.ref_id) then
    insert into public.digital_owned (order_id, user_id, item_id) values (new.id, new.user_id, new.ref_id) on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.orders_fulfill_digital() from public, anon, authenticated;
drop trigger if exists orders_fulfill_digital on public.orders;
create trigger orders_fulfill_digital after update of status on public.orders for each row execute function public.orders_fulfill_digital();

notify pgrst, 'reload schema';

select 'SQL 173 selesai. Bahan: ' || count(*) || ', total harga Rp' || sum(price) || '. Langkah berikutnya: unggah filenya di Admin > Mentoring & Event.' as hasil from public.digital_items;
