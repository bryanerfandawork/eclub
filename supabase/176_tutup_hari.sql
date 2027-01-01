-- 176: tombol "Tutup hari ini" di Taman (Ridha, 1 Jan 2027). Jalankan setelah 175.
--   - day_closes : satu baris per orang per hari yang ditutup, mulai 20.00 WIB.
--       totals = jumlah selesai dan jumlah jadwal tiap makanan saat ditutup. Tugas yang dipindah ke besok tetap dihitung di sini.
--       foods  = makanan yang minimal separuhnya selesai, jadi tetap boleh disuapkan.
--       moved  = tugas yang dipindah ke besok, supaya bisa dikembalikan bila harinya dibuka lagi.
-- DATA PRIBADI, hanya pemiliknya yang bisa membaca. Hanya hari yang sedang berjalan yang bisa ditutup atau dibuka.
-- Poin, api, dan hitungan 5 dari 7 hari tidak berubah. Aman dijalankan ulang.

create table if not exists public.day_closes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Jakarta')::date,
  totals jsonb not null default '{}'::jsonb check (jsonb_typeof(totals) = 'object'),
  foods text[] not null default '{}' check (foods <@ array['rencana', 'kebiasaan', 'syukur', 'uang']),
  moved jsonb not null default '[]'::jsonb check (jsonb_typeof(moved) = 'array'),
  closed_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists day_closes_day on public.day_closes (day);

alter table public.day_closes enable row level security;
drop policy if exists day_closes_select on public.day_closes;
create policy day_closes_select on public.day_closes for select using (auth.uid() = user_id);
drop policy if exists day_closes_insert on public.day_closes;
create policy day_closes_insert on public.day_closes for insert
  with check (auth.uid() = user_id and day = (now() at time zone 'Asia/Jakarta')::date and extract(hour from now() at time zone 'Asia/Jakarta') >= 20);
drop policy if exists day_closes_update on public.day_closes;
create policy day_closes_update on public.day_closes for update
  using (auth.uid() = user_id and day = (now() at time zone 'Asia/Jakarta')::date) with check (auth.uid() = user_id and day = (now() at time zone 'Asia/Jakarta')::date);
drop policy if exists day_closes_delete on public.day_closes;
create policy day_closes_delete on public.day_closes for delete
  using (auth.uid() = user_id and day = (now() at time zone 'Asia/Jakarta')::date);

revoke all on public.day_closes from anon, authenticated;
grant select, insert, update, delete on public.day_closes to authenticated;
grant all on public.day_closes to service_role;

notify pgrst, 'reload schema';
