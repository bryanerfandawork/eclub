-- 177: Mimpi utama dan langkah kecil setiap hari (Ridha, 1 Jan 2027). Jalankan setelah 176.
--   - dream_focus : satu baris per orang. Mimpi utama, waktu luang yang dipilih, uang kecil per hari, dan pengingatnya.
--   - daily_actions.dream_action_id : rencana hari ini berasal dari langkah mimpi yang mana. Mencentang salah satunya ikut mencentang yang lain.
--   - daily_actions.dream_part : hanya sebagian kecil dari langkah itu, jadi langkah besarnya belum selesai.
--   - Fitur paket dream_daily : pengingat langkah mimpi dan jejak 30 hari (Gratis tertutup, Plus dan Pro AI terbuka).
-- DATA PRIBADI, hanya pemiliknya yang bisa membaca. Aman dijalankan ulang.

create table if not exists public.dream_focus (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dream_id uuid not null references public.dreams (id) on delete cascade,
  moment text check (moment in ('pagi', 'siang', 'sore', 'malam')),
  amount bigint check (amount is null or (amount >= 0 and amount < 100000000000)),
  remind boolean not null default false,
  reminded_on date not null default date '2000-01-01', -- tidak pernah kosong, supaya pengingat cukup satu syarat
  updated_at timestamptz not null default now()
);
create index if not exists dream_focus_dream_idx on public.dream_focus (dream_id);
create index if not exists dream_focus_remind_idx on public.dream_focus (moment) where remind;

alter table public.dream_focus enable row level security;
drop policy if exists dream_focus_own on public.dream_focus;
create policy dream_focus_own on public.dream_focus for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.dreams d where d.id = dream_id and d.user_id = auth.uid()));
revoke all on public.dream_focus from anon, authenticated;
grant select, insert, update, delete on public.dream_focus to authenticated;
grant all on public.dream_focus to service_role;

alter table public.daily_actions add column if not exists dream_action_id uuid references public.dream_actions (id) on delete set null;
alter table public.daily_actions add column if not exists dream_part boolean not null default false;
create index if not exists daily_actions_dream_action_idx on public.daily_actions (dream_action_id) where dream_action_id is not null;

-- Centang di Hari ini, Taman, atau WhatsApp = langkah di halaman Mimpi ikut tercentang. Hanya langkah milik orang yang sama.
create or replace function public.daily_to_dream_step() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.dream_actions set done = new.done
   where id = new.dream_action_id and user_id = new.user_id and done is distinct from new.done;
  return null;
end $$;
revoke execute on function public.daily_to_dream_step() from public, anon, authenticated;
drop trigger if exists daily_to_dream_step on public.daily_actions;
create trigger daily_to_dream_step after update of done on public.daily_actions for each row
  when (new.dream_action_id is not null and not new.dream_part and old.done is distinct from new.done)
  execute function public.daily_to_dream_step();

-- Sebaliknya: centang di halaman Mimpi = rencana hari ini yang sama ikut tercentang.
create or replace function public.dream_step_to_daily() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.daily_actions set done = new.done, status = case when new.done then 'done' else 'open' end, closed_at = null
   where dream_action_id = new.id and user_id = new.user_id and not dream_part and status <> 'closed' and done is distinct from new.done
     and action_date = (now() at time zone 'Asia/Jakarta')::date;
  return null;
end $$;
revoke execute on function public.dream_step_to_daily() from public, anon, authenticated;
drop trigger if exists dream_step_to_daily on public.dream_actions;
create trigger dream_step_to_daily after update of done on public.dream_actions for each row
  when (old.done is distinct from new.done) execute function public.dream_step_to_daily();

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('dream_daily', 'Mimpi setiap hari: pengingat & jejak 30 hari', 'Mimpi utama, satu langkah kecil setiap hari, dan tombol sisihkan uang terbuka untuk semua paket. Plus & Pro AI: diingatkan di HP pada waktu luang pilihan sendiri, dan melihat jejak 30 hari. Gratis: jejak 7 hari.', 0, null, null, null, true, 12)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';
