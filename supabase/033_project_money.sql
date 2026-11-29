-- 033: Keuangan project (Ruang Kerja jenis Project). HANYA pemilik ruang kerja yang bisa melihat & mengubah.
--      Data klien (instansi/klien/kolaborator, PIC, WA), nilai project, rincian biaya, laba bersih,
--      pembagian laba ke mimpi, pembayaran masuk ke kantong, pengingat pembayaran via WA.
--      Butuh SQL 022-024, 029. Aman dijalankan ulang.

create table if not exists public.ws_deals (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  client_type text not null default 'client' check (client_type in ('instansi', 'client', 'kolaborator')),
  client_name text check (client_name is null or char_length(client_name) <= 120),
  pic_name text check (pic_name is null or char_length(pic_name) <= 80),
  pic_wa text check (pic_wa is null or pic_wa ~ '^62[0-9]{8,13}$'),
  value numeric(16, 0) not null default 0 check (value >= 0),
  pay_due date,
  reminder_template text check (reminder_template is null or char_length(reminder_template) <= 1500),
  reminded_at timestamptz,
  work_done_at timestamptz,
  dreams_saved_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ws_deal_costs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  amount numeric(16, 0) not null check (amount > 0),
  category text,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ws_deal_costs_ws_idx on public.ws_deal_costs (workspace_id, created_at);

create table if not exists public.ws_deal_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  amount numeric(16, 0) not null check (amount > 0),
  paid_on date not null default ((now() at time zone 'Asia/Jakarta')::date),
  pocket_id uuid references public.fin_pockets (id) on delete set null,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists ws_deal_payments_ws_idx on public.ws_deal_payments (workspace_id, paid_on);

create table if not exists public.ws_deal_dreams (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  dream_id uuid not null references public.dreams (id) on delete cascade,
  amount numeric(16, 0) not null check (amount > 0),
  primary key (workspace_id, dream_id)
);

-- Hanya pemilik ruang kerja.
create or replace function public.ws_is_owner(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspaces w where w.id = p_ws and w.owner_id = auth.uid());
$$;
revoke execute on function public.ws_is_owner from public, anon;
grant execute on function public.ws_is_owner to authenticated;

do $$
declare t text;
begin
  foreach t in array array['ws_deals', 'ws_deal_costs', 'ws_deal_payments', 'ws_deal_dreams'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_owner', t);
    execute format('create policy %I on public.%I for all using (public.ws_is_owner(workspace_id)) with check (public.ws_is_owner(workspace_id))', t || '_owner', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Mimpi yang dipilih harus milik pemilik sendiri.
create or replace function public.ws_deal_dreams_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.dreams d join public.workspaces w on w.owner_id = d.user_id where d.id = new.dream_id and w.id = new.workspace_id) then
    raise exception 'Mimpi tidak ditemukan';
  end if;
  return new;
end $$;
drop trigger if exists ws_deal_dreams_guard on public.ws_deal_dreams;
create trigger ws_deal_dreams_guard before insert or update on public.ws_deal_dreams for each row execute function public.ws_deal_dreams_guard();

create or replace function public.ws_deals_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists ws_deals_touch on public.ws_deals;
create trigger ws_deals_touch before update on public.ws_deals for each row execute function public.ws_deals_touch();
