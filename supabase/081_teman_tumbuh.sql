-- 081: Teman Tumbuh (Avatar) + Peta Perjalanan di Home. Ridha, 13 Des 2026.
--  * profiles.gender: 'L' (laki-laki) / 'P' (perempuan). Ditanya di Lengkapi Profil; member lama ditanya sekali di Home.
--  * profiles.avatar: pengaturan avatar (jenis, gaya rambut/hijab, warna, nama, waktu "lahir").
--  * Fitur paket 'avatar_game': Gratis = avatar dasar + peta sampai wilayah sendiri; Plus = warna avatar + peta penuh.
-- Aman dijalankan ulang.

alter table public.profiles add column if not exists gender text;
do $$ begin
  alter table public.profiles add constraint profiles_gender_chk check (gender is null or gender in ('L', 'P'));
exception when duplicate_object then null; end $$;

alter table public.profiles add column if not exists avatar jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.profiles add constraint profiles_avatar_chk check (jsonb_typeof(avatar) = 'object' and pg_column_size(avatar) < 2000);
exception when duplicate_object then null; end $$;

-- Member boleh mengubah kolom ini untuk dirinya sendiri (kebijakan RLS profil yang sudah ada tetap berlaku).
grant update (gender, avatar) on public.profiles to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('avatar_game', 'Teman Tumbuh & Peta Perjalanan lengkap', 'Avatar yang ikut senang setiap Anda mengisi laporan harian. Plus: ganti warna kulit, rambut/hijab & baju, dan seluruh wilayah peta perjalanan terbuka.', 0, null, null, null, true, 15)
  on conflict (key) do nothing;
