-- EClub tahap 84: Target Harian tersambung (Mimpi -> target jualan harian -> tugas otomatis di Aktivitas usaha).
--  * daily_targets: satu target harian aktif per member (produk, jumlah per hari, harga, mimpi tujuan).
--    Gratis: simpan target + bar progres di Hari ini (dihitung dari uang masuk usaha hari ini: Kasir & Catat).
--    Plus: target juga jadi Tugas Rutin harian di Aktivitas usaha (memakai ws_repeats, SQL 054).
--  * Fitur paket 'target_auto': Gratis 0 (tugas otomatis khusus Plus).
-- Butuh SQL 012, 054, 074. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.

create table if not exists public.daily_targets (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  dream_id uuid references public.dreams (id) on delete set null,
  dream_title text check (dream_title is null or char_length(dream_title) <= 160),
  product text not null check (char_length(product) between 1 and 80),
  units int not null check (units between 1 and 100000),
  price bigint not null default 0 check (price >= 0 and price < 100000000000),
  per_day bigint not null default 0 check (per_day >= 0 and per_day < 100000000000),
  workspace_id uuid references public.workspaces (id) on delete set null,
  repeat_id uuid references public.ws_repeats (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.daily_targets enable row level security;
drop policy if exists dt_own on public.daily_targets;
create policy dt_own on public.daily_targets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.daily_targets to authenticated;
grant all on public.daily_targets to service_role;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('target_auto', 'Target Harian otomatis', 'Target jualan harian dari mimpi otomatis jadi tugas rutin setiap hari di Aktivitas usaha Anda. Progresnya terisi sendiri dari Kasir & catatan uang masuk.', 0, null, null, null, true, 17)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
