-- 118: Menu Pengingat (pengingat berulang: langganan, pajak, dokumen, sewa, dll). Ridha, 22 Des 2026.
--   - reminders      : satu baris per pengingat.
--   - reminder_logs  : riwayat "Selesai" / "Lewati" (satu per jatuh tempo, supaya uangnya tidak tercatat dua kali).
--   - reminder_sent  : catatan notifikasi terkirim, paling banyak satu per pengingat per hari (hanya server).
--   - Pengiriman memakai jadwal 5 menit yang sudah ada (SQL 042), jadi tidak ada jadwal baru.
-- Aman dijalankan ulang.

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 80),
  emoji text not null default '🔔' check (char_length(emoji) between 1 and 16),
  category text not null default 'Lainnya' check (char_length(category) between 1 and 40),
  amount bigint check (amount is null or amount between 0 and 1000000000000),
  flow text not null default 'out' check (flow in ('out', 'in', 'none')),
  every text not null default 'month' check (every in ('once', 'day', 'week', 'month', 'year')),
  every_n int not null default 1 check (every_n between 1 and 120),
  anchor_date date not null,
  due_date date not null,
  offsets smallint[] not null default '{0}' check (cardinality(offsets) between 1 and 8 and 0 <= all (offsets) and 90 >= all (offsets)),
  remind_hour smallint not null default 7 check (remind_hour between 5 and 21),
  snooze_until date,
  status text not null default 'active' check (status in ('active', 'paused', 'done')),
  pocket_id uuid references public.fin_pockets (id) on delete set null,
  fin_category text check (fin_category is null or char_length(fin_category) <= 40),
  is_business boolean not null default false,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists reminders_user_idx on public.reminders (user_id, status, due_date);
create index if not exists reminders_due_idx on public.reminders (due_date) where status = 'active';
alter table public.reminders enable row level security;
drop policy if exists reminders_own on public.reminders;
create policy reminders_own on public.reminders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.reminders from anon;
grant select, insert, update, delete on public.reminders to authenticated;
grant all on public.reminders to service_role;

create table if not exists public.reminder_logs (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  due_date date not null,
  action text not null check (action in ('done', 'skip')),
  amount bigint check (amount is null or amount between 0 and 1000000000000),
  recorded boolean not null default false,
  proof_url text check (proof_url is null or (proof_url ~ '^https://' and char_length(proof_url) <= 500)),
  created_at timestamptz not null default now(),
  unique (reminder_id, due_date)
);
create index if not exists reminder_logs_user_idx on public.reminder_logs (user_id, created_at desc);
alter table public.reminder_logs enable row level security;
drop policy if exists reminder_logs_own on public.reminder_logs;
create policy reminder_logs_own on public.reminder_logs for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.reminders r where r.id = reminder_id and r.user_id = auth.uid()));
revoke all on public.reminder_logs from anon;
grant select, insert, update, delete on public.reminder_logs to authenticated;
grant all on public.reminder_logs to service_role;

create table if not exists public.reminder_sent (
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  sent_on date not null,
  primary key (reminder_id, sent_on)
);
alter table public.reminder_sent enable row level security;
revoke all on public.reminder_sent from anon, authenticated;
grant all on public.reminder_sent to service_role;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort) values
  ('reminder', 'Pengingat berulang', 'Langganan, listrik, BPJS, pajak kendaraan, SIM, sewa, domain, dan lainnya. Gratis: 1 pengingat, diingatkan pada hari H. Plus & Pro AI: tanpa batas.', 1, null, null, 'pengingat', true, 19),
  ('reminder_smart', 'Pengingat lengkap', 'Diingatkan sejak jauh hari (sampai 30 hari), diulang sampai ditekan Selesai, Ingatkan besok, ulangan custom (misalnya tiap 3 bulan atau 5 tahun), jam pengingat pilihan, kategori sendiri, pengingat usaha, dan tampil di Google Calendar.', 0, null, null, null, true, 19)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
