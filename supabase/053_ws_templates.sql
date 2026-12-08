-- 053: Template Aktivitas & Checklist.
--   - Checklist sebuah tugas bisa disimpan jadi template, lalu dipakai lagi di tugas lain.
--   - Seluruh isi aktivitas (tahapan/bagian, tugas, checklist) bisa disimpan jadi template,
--     lalu ditambahkan lagi ke aktivitas yang sama atau aktivitas lain milik Anda.
-- Yang melihat template: pembuatnya (di semua aktivitasnya) + anggota aktivitas asal template.
-- Yang mengubah/menghapus: pembuatnya, atau pemilik aktivitas asal.
-- Butuh SQL 024-028 + 052. Aman dijalankan ulang.

create table if not exists public.ws_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workspace_id uuid references public.workspaces (id) on delete set null,
  kind text not null check (kind in ('checklist', 'activity')),
  name text not null check (char_length(name) between 1 and 80),
  data jsonb not null default '{}'::jsonb,
  uses int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ws_templates_owner_idx on public.ws_templates (owner_id, kind);
create index if not exists ws_templates_ws_idx on public.ws_templates (workspace_id, kind);
alter table public.ws_templates enable row level security;

drop policy if exists wstpl_select on public.ws_templates;
create policy wstpl_select on public.ws_templates for select
  using (owner_id = auth.uid() or (workspace_id is not null and public.ws_is_member(workspace_id)));

drop policy if exists wstpl_insert on public.ws_templates;
create policy wstpl_insert on public.ws_templates for insert
  with check (owner_id = auth.uid() and (workspace_id is null or public.ws_is_member(workspace_id)));

drop policy if exists wstpl_update on public.ws_templates;
create policy wstpl_update on public.ws_templates for update
  using (owner_id = auth.uid() or (workspace_id is not null and public.ws_task_owner_only(workspace_id)))
  with check (owner_id = auth.uid() or (workspace_id is not null and public.ws_task_owner_only(workspace_id)));

drop policy if exists wstpl_delete on public.ws_templates;
create policy wstpl_delete on public.ws_templates for delete
  using (owner_id = auth.uid() or (workspace_id is not null and public.ws_task_owner_only(workspace_id)));

-- Tabel baru perlu izin eksplisit (opsi "Grant API access" Supabase mati).
grant select, insert, update, delete on public.ws_templates to authenticated;
grant all on public.ws_templates to service_role;

notify pgrst, 'reload schema';
