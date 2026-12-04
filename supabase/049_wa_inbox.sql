-- 049: Isi lewat WhatsApp (pesan masuk dari Fonnte).
-- Log pesan masuk: mencegah pesan yang dikirim ulang Fonnte tercatat dua kali, dan membatasi jumlah pesan per orang per hari.
-- Hanya dibaca/ditulis server (service role). Aman dijalankan berulang.
create table if not exists public.wa_inbox (
  id bigint generated always as identity primary key,
  inbox_id text unique,
  user_id uuid references auth.users (id) on delete cascade,
  sender text not null,
  message text,
  reply text,
  created_at timestamptz not null default now()
);
create index if not exists wa_inbox_user_idx on public.wa_inbox (user_id, created_at desc);
create index if not exists wa_inbox_sender_idx on public.wa_inbox (sender, created_at desc);
alter table public.wa_inbox enable row level security;
revoke all on public.wa_inbox from anon, authenticated;
grant all on public.wa_inbox to service_role;
