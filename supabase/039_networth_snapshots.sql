-- 039: Riwayat kekayaan bersih per bulan (untuk grafik tren 6 bulan di Home).
--   Satu baris per orang per bulan. Diisi otomatis saat Home dibuka (nilai bulan berjalan diperbarui).
--   Hanya pemiliknya yang bisa membaca dan menulis. Aman dijalankan ulang.

create table if not exists public.networth_snapshots (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  net bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);

alter table public.networth_snapshots enable row level security;

drop policy if exists "networth_snapshots own" on public.networth_snapshots;
create policy "networth_snapshots own" on public.networth_snapshots
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
