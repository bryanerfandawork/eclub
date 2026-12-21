-- =====================================================================
-- 108 · Backup & Restore ke Google Drive + aturan simpan data (21 Des 2026)
--
-- 1. backup_settings : pilihan backup, jadwal auto backup, info backup terakhir (milik member).
-- 2. backup_tokens   : izin Google offline untuk auto backup (HANYA server).
-- 3. backup_runs     : riwayat backup (manual & otomatis).
-- 4. retention_log   : catatan pengingat & penghapusan (supaya pengingat tidak dobel).
-- 5. retention_old_count / retention_purge_old : hitung & hapus data lama (> 6 bulan) akun tanpa langganan.
--    Saldo kantong tetap benar: catatan uang lama diringkas jadi "Saldo awal".
-- 6. backup_users_exist : saat restore, cek orang yang di-mention masih punya akun.
-- 7. Pengaturan Admin (penghapusan MATI sampai Admin menyalakan) + baris paket backup_auto.
-- 8. Jadwal otomatis 01.00-05.40 WIB: panggil /api/cron/backup.
--
-- Aman dijalankan ulang.
-- =====================================================================

-- 1. Pengaturan backup per member
create table if not exists public.backup_settings (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  parts text[] not null default array['mimpi','keuangan','aktivitas','harian','bisnis','diary','linimasa','bukti'],
  freq text not null default 'off' check (freq in ('off', 'daily', 'weekly', 'monthly', 'custom')),
  custom_days int not null default 3 check (custom_days between 1 and 90),
  auto_hour int not null default 2 check (auto_hour between 0 and 23),
  last_at timestamptz,
  last_mode text,
  last_folder_url text check (last_folder_url is null or last_folder_url ~ '^https://drive\.google\.com/'),
  last_rows int,
  last_files int,
  last_error text,
  next_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.backup_settings enable row level security;
drop policy if exists backup_settings_own on public.backup_settings;
create policy backup_settings_own on public.backup_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.backup_settings to authenticated;
grant all on public.backup_settings to service_role;

-- 2. Izin Google untuk auto backup (refresh token). Tidak bisa dibaca member, hanya server.
create table if not exists public.backup_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  email text,
  connected_at timestamptz not null default now()
);
alter table public.backup_tokens enable row level security;
revoke all on public.backup_tokens from anon, authenticated;
grant all on public.backup_tokens to service_role;

-- 3. Riwayat backup
create table if not exists public.backup_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  mode text not null default 'manual' check (mode in ('manual', 'auto')),
  parts text[] not null default '{}',
  folder_url text check (folder_url is null or folder_url ~ '^https://drive\.google\.com/'),
  rows_count int not null default 0,
  files_count int not null default 0,
  proofs_count int not null default 0,
  status text not null default 'ok' check (status in ('ok', 'partial', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create index if not exists backup_runs_user_idx on public.backup_runs (user_id, created_at desc);
alter table public.backup_runs enable row level security;
drop policy if exists backup_runs_select on public.backup_runs;
create policy backup_runs_select on public.backup_runs for select using (auth.uid() = user_id);
drop policy if exists backup_runs_insert on public.backup_runs;
create policy backup_runs_insert on public.backup_runs for insert with check (auth.uid() = user_id);
grant select, insert on public.backup_runs to authenticated;
grant all on public.backup_runs to service_role;

-- 4. Catatan pengingat & penghapusan (satu baris per jenis + tanggal acuan, jadi tidak dobel)
create table if not exists public.retention_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  ref text not null,
  detail jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index if not exists retention_log_kind_idx on public.retention_log (kind, created_at desc);
alter table public.retention_log enable row level security;
drop policy if exists retention_log_select on public.retention_log;
create policy retention_log_select on public.retention_log for select using (auth.uid() = user_id);
grant select on public.retention_log to authenticated;
grant all on public.retention_log to service_role;

-- 5a. Aktivitas "sendiri" milik member (tidak ada anggota lain): hanya ini yang ikut dibersihkan.
create or replace function public.retention_solo_ws(p_user uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select w.id from public.workspaces w
  where w.owner_id = p_user
    and not exists (select 1 from public.workspace_members m where m.workspace_id = w.id and m.user_id <> p_user);
$$;
revoke execute on function public.retention_solo_ws(uuid) from public, anon, authenticated;
grant execute on function public.retention_solo_ws(uuid) to service_role;

-- 5b. Catatan uang yang boleh diringkas: milik pribadi member, atau buku miliknya tanpa anggota lain.
--     Tidak menyentuh catatan yang masih terhubung ke talangan, titipan, aset, tabungan mimpi, kasir, gaji.
create or replace function public.retention_old_tx(p_user uuid, p_cutoff date) returns setof public.fin_transactions
language sql stable security definer set search_path = public as $$
  select t.* from public.fin_transactions t
  where t.tx_date < p_cutoff
    and t.category <> 'saldo_awal'
    and t.link_id is null
    and t.category not in ('talangan', 'talangan_kembali', 'titipan', 'titipan_setor', 'aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima')
    and (
      (t.book_id is null and t.user_id = p_user)
      or t.book_id in (
        select b.id from public.fin_books b
        where b.owner_id = p_user and not exists (select 1 from public.fin_book_members bm where bm.book_id = b.id and bm.user_id <> p_user)
      )
    )
    and not exists (select 1 from public.fin_advances x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_holds x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_asset_events x where x.tx_id = t.id)
    and not exists (select 1 from public.fin_dream_funds x where x.tx_id = t.id)
    and not exists (select 1 from public.shop_orders x where x.tx_id = t.id)
    and not exists (select 1 from public.payroll_runs x where x.tx_id = t.id)
    and not exists (select 1 from public.ws_task_fin x where x.tx_id = t.id);
$$;
revoke execute on function public.retention_old_tx(uuid, date) from public, anon, authenticated;
grant execute on function public.retention_old_tx(uuid, date) to service_role;

-- 5c. Berapa catatan lama yang akan dibersihkan (untuk pengingat).
create or replace function public.retention_old_count(p_user uuid, p_cutoff date) returns int
language sql stable security definer set search_path = public as $$
  select (
    (select count(*) from public.retention_old_tx(p_user, p_cutoff))
    + (select count(*) from public.daily_actions where user_id = p_user and action_date < p_cutoff)
    + (select count(*) from public.habit_logs where user_id = p_user and log_date < p_cutoff)
    + (select count(*) from public.gratitude_entries where user_id = p_user and entry_date < p_cutoff)
    + (select count(*) from public.amalan_logs where user_id = p_user and day < p_cutoff)
    + (select count(*) from public.diary_entries where user_id = p_user and entry_at < p_cutoff)
    + (select count(*) from public.tl_moments where user_id = p_user and created_at < p_cutoff)
    + (select count(*) from public.ws_tasks t where t.workspace_id in (select public.retention_solo_ws(p_user))
         and (t.status = 'done' or t.archived) and coalesce(t.done_at, t.updated_at, t.created_at) < p_cutoff)
  )::int;
$$;
revoke execute on function public.retention_old_count(uuid, date) from public, anon, authenticated;
grant execute on function public.retention_old_count(uuid, date) to service_role;

-- 5d. Hapus data lama. Catatan uang lama diringkas per kantong jadi "Saldo awal" (saldo tetap sama).
create or replace function public.retention_purge_old(p_user uuid, p_cutoff date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tx int := 0;
  v_sum int := 0;
  v_other int := 0;
  n int;
  g record;
  v_day date := p_cutoff - 1;
begin
  if p_user is null or p_cutoff is null or p_cutoff > current_date - 150 then
    raise exception 'Batas tanggal tidak aman.';
  end if;
  -- Akun yang sedang berlangganan atau admin tidak pernah dibersihkan.
  if exists (select 1 from public.profiles p where p.id = p_user and (p.role in ('admin', 'super_admin', 'mentor') or (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())))) then
    return jsonb_build_object('skipped', 'aktif');
  end if;

  -- Ringkas catatan uang lama.
  create temp table if not exists _old_tx on commit drop as select * from public.fin_transactions where false;
  truncate _old_tx;
  insert into _old_tx select * from public.retention_old_tx(p_user, p_cutoff);
  for g in
    with eff as (
      select book_id, wallet, pocket_id, case when kind = 'in' then amount else -amount end as v from _old_tx where kind in ('in', 'out')
      union all
      select book_id, wallet, pocket_id, -amount from _old_tx where kind = 'transfer'
      union all
      select book_id, coalesce(to_wallet, wallet), to_pocket_id, amount from _old_tx where kind = 'transfer'
    )
    select book_id, wallet, pocket_id, sum(v)::bigint as net from eff group by book_id, wallet, pocket_id having sum(v) <> 0
  loop
    insert into public.fin_transactions (user_id, wallet, kind, amount, category, note, tx_date, pocket_id, book_id, source)
    values (
      coalesce((select b.owner_id from public.fin_books b where b.id = g.book_id), p_user),
      g.wallet, case when g.net > 0 then 'in' else 'out' end, abs(g.net), 'saldo_awal',
      'Ringkasan catatan sebelum ' || to_char(p_cutoff, 'DD-MM-YYYY') || ' (rincian ada di backup Google Drive Anda)',
      v_day, g.pocket_id, g.book_id, 'retensi'
    );
    v_sum := v_sum + 1;
  end loop;
  delete from public.fin_transactions t using _old_tx o where t.id = o.id;
  get diagnostics v_tx = row_count;

  delete from public.daily_actions where user_id = p_user and action_date < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.habit_logs where user_id = p_user and log_date < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.gratitude_entries where user_id = p_user and entry_date < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.amalan_logs where user_id = p_user and day < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.diary_entries where user_id = p_user and entry_at < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.tl_moments where user_id = p_user and created_at < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.ws_tasks t where t.workspace_id in (select public.retention_solo_ws(p_user))
    and (t.status = 'done' or t.archived) and coalesce(t.done_at, t.updated_at, t.created_at) < p_cutoff;
  get diagnostics n = row_count; v_other := v_other + n;
  delete from public.ws_messages where workspace_id in (select public.retention_solo_ws(p_user)) and created_at < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.notifications where user_id = p_user and created_at < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.ai_messages where user_id = p_user and created_at < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  delete from public.wa_inbox where user_id = p_user and created_at < p_cutoff; get diagnostics n = row_count; v_other := v_other + n;
  -- File bukti lama di Drive EClub ikut dihapus oleh pembersihan bukti harian.
  update public.proof_files set delete_after = now() where owner_id = p_user and deleted_at is null and created_at < p_cutoff and (delete_after is null or delete_after > now());

  return jsonb_build_object('tx', v_tx, 'saldo_awal', v_sum, 'lain', v_other);
end $$;
revoke execute on function public.retention_purge_old(uuid, date) from public, anon, authenticated;
grant execute on function public.retention_purge_old(uuid, date) to service_role;

-- 6. Restore: id orang mana yang masih punya akun (mention tugas tetap tersambung).
create or replace function public.backup_users_exist(p_ids uuid[]) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(u.id), '{}') from auth.users u where u.id = any (p_ids[1:5000]);
$$;
revoke execute on function public.backup_users_exist(uuid[]) from public, anon;
grant execute on function public.backup_users_exist(uuid[]) to authenticated, service_role;

-- 7. Pengaturan (Admin > Paket > Backup & Simpan Data). Penghapusan MATI sampai Admin menyalakan.
insert into public.app_settings (key, value) values
  ('retention_enabled', 'false'),
  ('retention_months', '6'),
  ('retention_grace_days', '30'),
  ('account_inactive_months', '12'),
  ('account_delete_enabled', 'false'),
  ('notify_days', '"30,7,1"'),
  ('notify_email', 'true'),
  ('notify_wa', 'true'),
  ('notify_push', 'true')
  on conflict (key) do nothing;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('backup_auto', 'Backup otomatis ke Google Drive',
    'Semua data (Aktivitas, Keuangan, Mimpi, Diary, bukti, dll.) tersimpan rapi sebagai Excel di Google Drive Anda, lengkap dengan link bukti, dan bisa dipulihkan kapan saja. Gratis: backup manual kapan saja. Plus & Pro AI: backup otomatis harian, mingguan, bulanan, atau sesuai pilihan.',
    0, null, null, null, true, 46)
  on conflict (key) do nothing;

-- 8. Jadwal: setiap 20 menit pukul 01.00-05.40 WIB (18-22 UTC), saat aplikasi sepi.
do $$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.unschedule(jobid) from cron.job where jobname = 'eclub-backup';
  perform cron.schedule('eclub-backup', '*/20 18-22 * * *', $job$
    select net.http_get(
      url := 'https://www.eclub.co.id/api/cron/backup',
      headers := jsonb_build_object('x-cron-token', (select value from public.push_secrets where key = 'cron_token')),
      timeout_milliseconds := 58000
    );
  $job$);
exception when others then
  raise notice 'Jadwal otomatis belum aktif: %. Aktifkan pg_cron & pg_net di Database > Extensions, lalu jalankan ulang file ini.', sqlerrm;
end $$;
