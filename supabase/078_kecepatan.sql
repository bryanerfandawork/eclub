-- 078: Kecepatan buka aplikasi (13 Des 2026).
-- Sebelumnya, setiap kali halaman Hari ini / Aktivitas dibuka, database menjalankan dua pekerjaan berat
-- (buat tugas rutin + rapikan arsip) untuk semua aktivitas yang diikuti. Padahal jadwal otomatis 00.01 WIB
-- sudah mengerjakannya. Sekarang cukup satu panggilan ringan: pekerjaan berat hanya jalan bila
-- orang ini belum menjalankannya hari ini (WIB) atau terakhir lebih dari 3 jam lalu.
-- Aman dijalankan ulang.

-- 1. Catatan kapan terakhir dirapikan, per orang. Hanya dibaca/ditulis oleh fungsi di bawah (tanpa akses langsung).
create table if not exists public.ws_ticks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.ws_ticks enable row level security;
revoke all on public.ws_ticks from anon, authenticated;

-- 2. Satu panggilan dari aplikasi. Mengembalikan true bila pekerjaan berat dijalankan.
create or replace function public.ws_auto_tick() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_at timestamptz;
begin
  if v_uid is null then return false; end if;
  select t.at into v_at from public.ws_ticks t where t.user_id = v_uid;
  if v_at is not null
     and (v_at at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date
     and v_at > now() - interval '3 hours' then
    return false;
  end if;
  insert into public.ws_ticks (user_id, at) values (v_uid, now())
    on conflict (user_id) do update set at = excluded.at;
  perform public.ws_repeat_run(null);
  perform public.ws_tidy(null);
  return true;
end $$;
revoke execute on function public.ws_auto_tick() from public, anon;
grant execute on function public.ws_auto_tick() to authenticated;

-- 3. Index tambahan supaya pencarian cepat.
-- Timer yang masih berjalan (dipakai saat merapikan timer yang lupa dimatikan).
create index if not exists ws_time_running_idx on public.ws_time_logs (started_at) where ended_at is null;
-- Halaman aktivitas memuat semua poin checklist & komentar per aktivitas.
create index if not exists ws_task_items_ws_idx on public.ws_task_items (workspace_id);
create index if not exists ws_comments_ws_idx on public.ws_comments (workspace_id);
-- Aturan tugas rutin yang aktif.
create index if not exists ws_repeats_active_idx on public.ws_repeats (last_date) where active;

notify pgrst, 'reload schema';
