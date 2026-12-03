-- 046: Paket ketiga "EClub Pro AI" (semua fitur Plus + asisten AI).
-- Jalankan SETELAH PR-nya di-merge. Aman dijalankan ulang.
--
-- Cara kerjanya: member Pro AI tetap tercatat plan = 'plus' (jadi semua fitur Plus otomatis terbuka),
-- ditambah kolom pro_until = sampai kapan fitur AI aktif.

-- 1. Masa aktif Pro AI
alter table public.profiles add column if not exists pro_until timestamptz;

create or replace function public.has_pro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and pro_until > now() and plan = 'plus' and (plan_expires_at is null or plan_expires_at > now())
  );
$$;
revoke execute on function public.has_pro from public, anon;
grant execute on function public.has_pro to authenticated;

-- 2. Kolom batas Pro AI di tabel fitur (awal: sama dengan Plus)
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'plan_features' and column_name = 'pro_limit') then
    alter table public.plan_features add column pro_limit integer;
    update public.plan_features set pro_limit = plus_limit;
  end if;
end $$;

create or replace function public.admin_update_feature_pro(fkey text, new_pro integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin(true);
  update public.plan_features set pro_limit = new_pro where key = fkey;
end;
$$;
revoke execute on function public.admin_update_feature_pro from public, anon;
grant execute on function public.admin_update_feature_pro to authenticated;

-- 3. Fitur AI (batas wajar per hari, bisa diubah di Admin > Paket). Gratis & Plus = 0 (terkunci).
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('ai_messages', 'Teman Cerita AI', 'Curhat & diskusi dengan AI yang sudah kenal mimpi, kondisi, dan gaya diri Anda. Analisis keuangan & simulasi mimpi juga lewat sini.', 0, 0, 50, 'pesan/hari', true, 60),
  ('ai_journal', 'Jurnal jadi sistem & Bantu tulis', 'Tulis seperti diary, AI menyusun rencana, kebiasaan, catatan uang, dan syukur untuk Anda setujui. Termasuk bantu tulis caption & pesan.', 0, 0, 30, 'kali/hari', true, 61),
  ('ai_receipt', 'Foto nota', 'Foto nota/struk langsung jadi catatan keuangan.', 0, 0, 15, 'foto/hari', true, 62),
  ('ai_voice', 'Pesan suara', 'Cukup bicara, AI yang mencatat.', 0, 0, null, null, true, 63),
  ('ai_coach', 'Coach bisnis & analisis mendalam', 'AI versi pintar untuk SWOT, strategi naik level SEF, harga jual, rencana 90 hari, dan analisis keuangan mendalam.', 0, 0, 3, 'sesi/hari', true, 64),
  ('ai_rapor', 'Rapor Mingguan AI', 'AI membaca seminggu Anda lalu memberi 3 saran yang langsung bisa dijadikan rencana.', 0, 0, 1, 'kali/minggu', true, 65),
  ('ai_reminder', 'Pengingat cerdas', 'Sapaan pagi personal di Hari ini: kerjaan tertunda, tagihan, dan saran perbaikan.', 0, 0, null, null, true, 66)
on conflict (key) do update set label = excluded.label, description = excluded.description,
  free_limit = excluded.free_limit, plus_limit = excluded.plus_limit, pro_limit = excluded.pro_limit, unit = excluded.unit, enforced = true, sort = excluded.sort;

-- Foto nota pindah ke Pro AI.
update public.plan_features set plus_limit = 0, pro_limit = null where key = 'fin_smart';

-- 4. Harga Pro AI (harga coret; kupon 50% → Rp149rb/bln & Rp1,39jt/thn)
insert into public.app_settings (key, value) values ('pro_price_monthly', '298000'), ('pro_price_yearly', '2780000')
on conflict (key) do nothing;

-- 5. Riwayat percakapan AI (sama dengan 008, ditambah mode & usulan aksi)
create table if not exists public.ai_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);
alter table public.ai_messages add column if not exists mode text;
alter table public.ai_messages add column if not exists actions jsonb;
create index if not exists ai_messages_user_idx on public.ai_messages (user_id, created_at desc);
alter table public.ai_messages enable row level security;
drop policy if exists "pesan ai milik sendiri" on public.ai_messages;
create policy "pesan ai milik sendiri" on public.ai_messages for select using (auth.uid() = user_id);
drop policy if exists "tambah pesan ai sendiri" on public.ai_messages;
create policy "tambah pesan ai sendiri" on public.ai_messages for insert with check (auth.uid() = user_id);
-- Hapus riwayat percakapan boleh (kuota dihitung dari ai_usage, bukan dari sini).
drop policy if exists "hapus pesan ai sendiri" on public.ai_messages;
create policy "hapus pesan ai sendiri" on public.ai_messages for delete using (auth.uid() = user_id);
grant select, insert, delete on public.ai_messages to authenticated;

-- 6. Catatan pemakaian AI (dasar kuota & biaya). Tidak bisa diubah/dihapus member.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  feature text not null,
  units integer not null default 1,
  model text,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_idx on public.ai_usage (user_id, feature, created_at desc);
alter table public.ai_usage enable row level security;
drop policy if exists "pemakaian ai sendiri" on public.ai_usage;
create policy "pemakaian ai sendiri" on public.ai_usage for select using (auth.uid() = user_id);
drop policy if exists "catat pemakaian ai sendiri" on public.ai_usage;
create policy "catat pemakaian ai sendiri" on public.ai_usage for insert with check (auth.uid() = user_id);
grant select, insert on public.ai_usage to authenticated;
-- Hanya jumlah token yang boleh dilengkapi setelah jawaban selesai (kuota/units tidak bisa diubah).
drop policy if exists "lengkapi token ai sendiri" on public.ai_usage;
create policy "lengkapi token ai sendiri" on public.ai_usage for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant update (input_tokens, output_tokens) on public.ai_usage to authenticated;

-- 7. Hasil AI yang disimpan (Rapor AI mingguan, pengingat harian) supaya tidak dibuat ulang.
create table if not exists public.ai_notes (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null,
  period text not null,
  content jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, period)
);
alter table public.ai_notes enable row level security;
drop policy if exists "catatan ai sendiri" on public.ai_notes;
create policy "catatan ai sendiri" on public.ai_notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.ai_notes to authenticated;

-- 8. Pesanan: produk Pro AI (nama diawali plus_ supaya kupon 50%, komisi, dan trial ikut aturan Plus)
alter table public.orders drop constraint if exists orders_product_check;
alter table public.orders add constraint orders_product_check
  check (product in ('plus_monthly', 'plus_yearly', 'plus_pro_monthly', 'plus_pro_yearly', 'course', 'disc_report', 'mentoring', 'event'));

create or replace function public.create_order(p_product text, p_course_slug text default null)
returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_base integer;
  v_title text;
  v_course uuid;
  v_code integer;
  v_hours integer;
  v_order public.orders;
begin
  if auth.uid() is null then raise exception 'Silakan masuk terlebih dahulu'; end if;

  if p_product = 'plus_monthly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'plus_price_monthly';
    v_title := 'EClub Plus · 1 bulan';
  elsif p_product = 'plus_yearly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'plus_price_yearly';
    v_title := 'EClub Plus · 1 tahun';
  elsif p_product = 'plus_pro_monthly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'pro_price_monthly';
    v_title := 'EClub Pro AI · 1 bulan';
  elsif p_product = 'plus_pro_yearly' then
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'pro_price_yearly';
    v_title := 'EClub Pro AI · 1 tahun';
  elsif p_product = 'disc_report' then
    if exists (select 1 from public.report_unlocks where user_id = auth.uid() and report_key = 'disc') then
      raise exception 'Anda sudah memiliki laporan ini';
    end if;
    select (value #>> '{}')::integer into v_base from public.app_settings where key = 'disc_report_price';
    v_title := 'Laporan Lengkap DISC';
  elsif p_product = 'course' then
    select id, price, title into v_course, v_base, v_title from public.courses
      where slug = p_course_slug and status = 'published' and access = 'purchase';
    if v_course is null then raise exception 'Course tidak tersedia untuk dibeli'; end if;
    if exists (select 1 from public.course_entitlements where user_id = auth.uid() and course_id = v_course) then
      raise exception 'Anda sudah memiliki course ini';
    end if;
  else
    raise exception 'Produk tidak dikenal';
  end if;
  if coalesce(v_base, 0) <= 0 then raise exception 'Harga belum diatur'; end if;

  select * into v_order from public.orders
    where user_id = auth.uid() and product = p_product and coalesce(course_id::text, '') = coalesce(v_course::text, '')
      and status = 'pending' and expires_at > now()
    order by created_at desc limit 1;
  if found then return v_order; end if;

  update public.orders set status = 'expired' where status = 'pending' and expires_at <= now();

  select coalesce((value #>> '{}')::integer, 24) into v_hours from public.app_settings where key = 'order_expiry_hours';
  for i in 1..50 loop
    v_code := 1 + floor(random() * 499)::integer;
    exit when not exists (select 1 from public.orders where status = 'pending' and amount = v_base + v_code);
    v_code := null;
  end loop;
  if v_code is null then raise exception 'Sistem sedang sibuk, coba lagi sebentar'; end if;

  insert into public.orders (user_id, product, course_id, title, base_amount, unique_code, amount, expires_at)
  values (auth.uid(), p_product, v_course, v_title, v_base, v_code, v_base + v_code, now() + make_interval(hours => coalesce(v_hours, 24)))
  returning * into v_order;
  return v_order;
end;
$$;
revoke execute on function public.create_order from public, anon;
grant execute on function public.create_order to authenticated;

create or replace function public.fulfill_order(p_order uuid, p_provider text, p_ref text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  base_time timestamptz;
  v_len interval;
  v_pro timestamptz;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.status = 'paid' then return; end if;
  update public.orders set status = 'paid', paid_at = now(), provider = p_provider, provider_ref = p_ref where id = o.id;

  if o.product in ('plus_monthly', 'plus_yearly') then
    select greatest(now(), coalesce(case when plan = 'plus' then plan_expires_at end, now())) into base_time
      from public.profiles where id = o.user_id;
    update public.profiles
      set plan = 'plus',
          plan_expires_at = base_time + case when o.product = 'plus_yearly' then interval '1 year' else interval '1 month' end,
          updated_at = now()
      where id = o.user_id;
  elsif o.product in ('plus_pro_monthly', 'plus_pro_yearly') then
    -- Pro AI dihitung dari sekarang (atau sambung dari Pro yang masih aktif). Masa Plus ikut minimal sepanjang Pro.
    v_len := case when o.product = 'plus_pro_yearly' then interval '1 year' else interval '1 month' end;
    select greatest(now(), coalesce(pro_until, now())) + v_len into v_pro from public.profiles where id = o.user_id;
    update public.profiles
      set plan = 'plus',
          pro_until = v_pro,
          plan_expires_at = case when plan = 'plus' and plan_expires_at is null then null else greatest(coalesce(case when plan = 'plus' then plan_expires_at end, now()), v_pro) end,
          updated_at = now()
      where id = o.user_id;
  elsif o.product = 'course' and o.course_id is not null then
    insert into public.course_entitlements (user_id, course_id, source) values (o.user_id, o.course_id, 'order')
    on conflict do nothing;
  elsif o.product = 'disc_report' then
    insert into public.report_unlocks (user_id, report_key, source) values (o.user_id, 'disc', 'order')
    on conflict do nothing;
  end if;
end;
$$;
revoke execute on function public.fulfill_order from public, anon, authenticated;

-- 9. Admin: beri / cabut Pro AI manual (Admin > Pengguna)
create or replace function public.admin_set_pro(target uuid, until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.profiles set pro_until = until, updated_at = now() where id = target;
end;
$$;
revoke execute on function public.admin_set_pro from public, anon;
grant execute on function public.admin_set_pro to authenticated;

-- 10. Ringkasan pemakaian AI untuk admin (30 hari)
create or replace function public.admin_ai_usage() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return json_build_object(
    'pro_members', (select count(*) from public.profiles where pro_until > now()),
    'today', (select coalesce(sum(units), 0) from public.ai_usage where created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'),
    'month', (select coalesce(sum(units), 0) from public.ai_usage where created_at >= now() - interval '30 days'),
    'users', (select count(distinct user_id) from public.ai_usage where created_at >= now() - interval '30 days'),
    'by_model', (select coalesce(json_agg(r), '[]'::json) from (
        select model, sum(coalesce(input_tokens, 0)) as tokens_in, sum(coalesce(output_tokens, 0)) as tokens_out
        from public.ai_usage where created_at >= now() - interval '30 days' group by model) r)
  );
end $$;
revoke execute on function public.admin_ai_usage from public, anon;
grant execute on function public.admin_ai_usage to authenticated;
