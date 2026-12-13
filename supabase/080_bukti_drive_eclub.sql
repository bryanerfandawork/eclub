-- 080: Bukti disimpan di Google Drive milik EClub (bukan server EClub, bukan Drive anggota).
-- Ridha, 13 Des 2026:
--  * Semua upload bukti masuk ke Drive EClub, langsung "siapa saja yang memiliki link bisa melihat".
--  * Saat review / arsip ada tombol "Backup bukti ke Drive saya".
--  * Bukti tugas dihapus 7 hari setelah tugas diarsip (ada pengingat).
--  * Bukti keuangan dihapus 6 bulan setelah dicatat (ada pengingat + opsi backup).
-- Aman dijalankan ulang.

-- 1. Akun Drive EClub (satu baris). Hanya server (service role) yang boleh membaca token.
create table if not exists public.drive_eclub (
  id int primary key default 1 check (id = 1),
  email text,
  refresh_token text,
  connected_at timestamptz,
  connected_by uuid references auth.users (id) on delete set null
);
alter table public.drive_eclub enable row level security;
revoke all on public.drive_eclub from anon, authenticated;
grant all on public.drive_eclub to service_role;

-- Folder di Drive EClub (dicatat supaya tidak dibuat dobel).
create table if not exists public.drive_eclub_folders (
  path text primary key,
  folder_id text not null,
  created_at timestamptz not null default now()
);
alter table public.drive_eclub_folders enable row level security;
revoke all on public.drive_eclub_folders from anon, authenticated;
grant all on public.drive_eclub_folders to service_role;

-- 2. Catatan setiap file bukti di Drive EClub.
create table if not exists public.proof_files (
  id uuid primary key default gen_random_uuid(),
  drive_id text not null unique,
  url text not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text,
  mime text,
  size bigint,
  kind text not null default 'lain' check (kind in ('tugas', 'keuangan', 'lain')),
  workspace_id uuid references public.workspaces (id) on delete set null,
  task_id uuid references public.ws_tasks (id) on delete set null,
  tx_id uuid references public.fin_transactions (id) on delete set null,
  linked_at timestamptz,
  delete_after timestamptz,
  reminded_at timestamptz,
  reminded2_at timestamptz,
  backed_up_at timestamptz,
  backed_up_by uuid references auth.users (id) on delete set null,
  backup_url text,
  backup_folder_url text,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists proof_files_url_idx on public.proof_files (url);
create index if not exists proof_files_due_idx on public.proof_files (delete_after) where deleted_at is null;
create index if not exists proof_files_ws_idx on public.proof_files (workspace_id) where deleted_at is null;
create index if not exists proof_files_owner_idx on public.proof_files (owner_id) where deleted_at is null;
alter table public.proof_files enable row level security;
drop policy if exists "proof_files milik sendiri" on public.proof_files;
create policy "proof_files milik sendiri" on public.proof_files for select to authenticated
  using (owner_id = auth.uid() or public.is_staff());
revoke all on public.proof_files from anon;
grant select on public.proof_files to authenticated;
grant all on public.proof_files to service_role;

-- 3. Hubungkan file ke tugas / transaksi (lewat link yang tersimpan), lalu atur jadwal hapus.
create or replace function public.proof_files_refresh() returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Bukti di poin checklist
  update public.proof_files p
     set task_id = t.id, workspace_id = t.workspace_id, kind = 'tugas', linked_at = now()
    from public.ws_task_items i join public.ws_tasks t on t.id = i.task_id
   where i.proof_value = p.url and p.deleted_at is null and p.task_id is null;
  -- Bukti tugas (Pekerjaan Selesai)
  update public.proof_files p
     set task_id = t.id, workspace_id = t.workspace_id, kind = 'tugas', linked_at = now()
    from public.ws_tasks t
   where t.proof_link = p.url and p.deleted_at is null and p.task_id is null;
  -- Bukti / nota keuangan
  update public.proof_files p
     set tx_id = x.id, kind = 'keuangan', linked_at = now()
    from public.fin_transactions x
   where x.proof_url = p.url and p.deleted_at is null and p.tx_id is null and p.task_id is null;

  -- Tugas diarsip (atau aktivitasnya diarsip): hapus 7 hari kemudian.
  update public.proof_files p
     set delete_after = coalesce(t.archived_at, now()) + interval '7 days', reminded_at = null, reminded2_at = null
    from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
   where p.task_id = t.id and p.deleted_at is null and p.delete_after is null
     and (t.archived_at is not null or w.archived);
  -- Tugas dikembalikan ke aktif: batal dihapus.
  update public.proof_files p
     set delete_after = null, reminded_at = null, reminded2_at = null
    from public.ws_tasks t join public.workspaces w on w.id = t.workspace_id
   where p.task_id = t.id and p.deleted_at is null and p.delete_after is not null
     and t.archived_at is null and not w.archived;
  -- Keuangan: 6 bulan setelah dicatat.
  update public.proof_files p
     set delete_after = greatest(x.created_at, p.created_at) + interval '6 months'
    from public.fin_transactions x
   where p.tx_id = x.id and p.deleted_at is null and p.delete_after is null;
  -- File yang tidak pernah dipakai (upload batal): 30 hari.
  update public.proof_files p
     set delete_after = p.created_at + interval '30 days'
   where p.deleted_at is null and p.delete_after is null and p.task_id is null and p.tx_id is null
     and p.created_at < now() - interval '3 days';
end $$;
revoke all on function public.proof_files_refresh() from public, anon, authenticated;
grant execute on function public.proof_files_refresh() to service_role;

-- 4. Setelah file dihapus dari Drive EClub: link lama diganti link backup (bila ada).
create or replace function public.proof_files_swap(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.proof_files;
begin
  select * into r from public.proof_files where id = p_id;
  if r.id is null or r.backup_url is null then return; end if;
  update public.ws_tasks set proof_link = r.backup_url where proof_link = r.url;
  update public.ws_task_items set proof_value = r.backup_url where proof_value = r.url;
  update public.fin_transactions set proof_url = r.backup_url where proof_url = r.url;
end $$;
revoke all on function public.proof_files_swap(uuid) from public, anon, authenticated;
grant execute on function public.proof_files_swap(uuid) to service_role;

-- 5. Nama fitur di Admin > Paket & halaman Paket.
update public.plan_features
   set label = 'Upload bukti (foto, video, dokumen)',
       description = 'Foto nota & bukti pekerjaan tersimpan di Google Drive EClub, linknya otomatis tercatat di Keuangan dan Aktivitas dan bisa dibuka atasan tanpa minta akses. Bisa di-backup ke Drive Anda. Tempel link manual selalu gratis.'
 where key = 'drive_upload';
