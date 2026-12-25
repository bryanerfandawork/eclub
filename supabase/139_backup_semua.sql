-- 139: Backup & restore ikut semua fitur baru, termasuk Bisnis (khusus pemilik).
-- Aman dijalankan berulang.
--
-- 1. backup_restore_rows: pemulihan biasa. Tetap memakai kunci loker (RLS) member,
--    tidak memicu notifikasi ke orang lain, dan tidak memulihkan catatan uang lama
--    yang sudah diringkas jadi "saldo awal" (supaya saldo tidak dobel).
-- 2. backup_restore_shop: pemulihan data Bisnis (penjualan, mutasi stok, operator, tim,
--    jadwal shift, penggajian). Hanya PEMILIK bisnis yang bisa; data bisnis milik orang lain dilewati.
-- 3. Notifikasi Linimasa dan momen otomatis tidak dikirim/dibuat ulang saat pemulihan.

-- Tanggal batas pembersihan data terakhir milik member yang sedang masuk.
create or replace function public.backup_purge_cutoff() returns date
language sql stable security definer set search_path = '' as $$
  select max((l.detail ->> 'cutoff')::date) from public.retention_log l
  where l.user_id = auth.uid() and l.kind = 'data_purge' and l.detail ? 'cutoff';
$$;
revoke execute on function public.backup_purge_cutoff() from public, anon;
grant execute on function public.backup_purge_cutoff() to authenticated;

-- Kolom tabel yang memang ada di baris backup (kolom baru memakai nilai bawaannya).
create or replace function public.backup_cols(p_table text, p_rows jsonb) returns text[]
language sql stable security invoker set search_path = '' as $$
  select coalesce(array_agg(a.attname::text order by a.attnum), '{}')
  from pg_catalog.pg_attribute a
  where a.attrelid = ('public.' || quote_ident(p_table))::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
    and exists (select 1 from jsonb_array_elements(p_rows) r where r ? a.attname::text);
$$;

create or replace function public.backup_restore_rows(p_table text, p_rows jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  v_cols text[];
  v_list text;
  v_sel text;
  v_where text := 'true';
  v_cut date;
  n int;
begin
  if auth.uid() is null then raise exception 'Silakan masuk lagi.'; end if;
  if p_table !~ '^[a-z_]+$' or to_regclass('public.' || p_table) is null then raise exception 'Tabel tidak dikenal.'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Data tidak valid.'; end if;
  v_cols := public.backup_cols(p_table, p_rows);
  if cardinality(v_cols) = 0 then return 0; end if;
  select string_agg(quote_ident(c), ', '), string_agg('r.' || quote_ident(c), ', ') into v_list, v_sel from unnest(v_cols) c;
  if p_table = 'fin_transactions' then
    v_cut := public.backup_purge_cutoff();
    if v_cut is not null then
      -- Sama dengan aturan pembersihan SQL 108: catatan lama sudah masuk "saldo awal".
      v_where := format($w$not (r.tx_date < %L::date and r.link_id is null and coalesce(r.category, '') not in
        ('saldo_awal', 'talangan', 'talangan_kembali', 'titipan', 'titipan_setor', 'aset_beli', 'aset_jual', 'utang_masuk', 'utang_bayar', 'piutang_beri', 'piutang_terima'))$w$, v_cut);
    end if;
  end if;
  perform set_config('eclub.restoring', '1', true);
  perform set_config('eclub.fin_quiet', '1', true);
  execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) r where %s on conflict do nothing',
    p_table, v_list, v_sel, p_table, v_where) using p_rows;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.backup_restore_rows(text, jsonb) from public, anon;
grant execute on function public.backup_restore_rows(text, jsonb) to authenticated;

create or replace function public.backup_restore_shop(p_table text, p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_cols text[];
  v_list text;
  v_sel text;
  v_where text;
  n int;
begin
  if v_uid is null then raise exception 'Silakan masuk lagi.'; end if;
  if p_table not in ('shops', 'shop_operators', 'shop_crew', 'shop_products', 'shop_posts', 'shop_customers', 'shop_orders', 'shop_stock_moves',
      'shop_shift_plans', 'shop_shift_people', 'shop_shift_days', 'shop_links', 'shop_materials', 'shop_productions',
      'payroll_staff', 'payroll_runs', 'payroll_slips') then
    raise exception 'Tabel tidak dikenal.';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Data tidak valid.'; end if;
  v_cols := public.backup_cols(p_table, p_rows);
  if cardinality(v_cols) = 0 then return 0; end if;
  select string_agg(quote_ident(c), ', '), string_agg('r.' || quote_ident(c), ', ') into v_list, v_sel from unnest(v_cols) c;
  -- Hanya pemilik bisnis: baris bisnis orang lain (mis. tempat dia jadi operator) dilewati.
  if p_table = 'shops' then
    v_where := 'r.owner_id = $2';
  elsif 'shop_id' = any (v_cols) then
    v_where := 'exists (select 1 from public.shops s where s.id = r.shop_id and s.owner_id = $2)';
  elsif 'plan_id' = any (v_cols) then
    v_where := 'exists (select 1 from public.shop_shift_plans p join public.shops s on s.id = p.shop_id where p.id = r.plan_id and s.owner_id = $2)';
  else
    return 0;
  end if;
  if 'owner_id' = any (v_cols) then v_where := v_where || ' and r.owner_id = $2'; end if;
  perform set_config('eclub.restoring', '1', true);
  perform set_config('eclub.fin_quiet', '1', true);
  -- Stok produk dipulihkan apa adanya; mutasi stok & penjualan lama hanya riwayat (tidak mengubah stok lagi).
  execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) r where %s on conflict do nothing',
    p_table, v_list, v_sel, p_table, v_where) using p_rows, v_uid;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.backup_restore_shop(text, jsonb) from public, anon;
grant execute on function public.backup_restore_shop(text, jsonb) to authenticated;

-- Momen otomatis Linimasa tidak dibuat ulang saat pemulihan (momen aslinya ikut dipulihkan).
create or replace function public.tl_auto(p_user uuid, p_kind text, p_body text, p_source uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('eclub.restoring', true), '') = '1' then return; end if;
  if not exists (select 1 from public.tl_settings where user_id = p_user and p_kind = any (auto_kinds)) then return; end if;
  if not public.ws_user_plus(p_user) then return; end if;
  insert into public.tl_moments (user_id, kind, body, auto_kind, source_id)
    values (p_user, 'auto', left(p_body, 500), p_kind, p_source)
    on conflict do nothing;
exception when others then null; -- jangan pernah menggagalkan fitur utama
end $$;

create or replace function public.tl_moments_tagged() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('eclub.restoring', true), '') = '1' then return null; end if;
  if cardinality(new.with_ids) > 0 and new.visibility = 'friends' then
    insert into public.notifications (user_id, title, body, url)
      select w, 'Anda ditandai di Linimasa', coalesce((select full_name from public.profiles where id = new.user_id), 'Teman') || ' sedang bersama Anda.', '/tim/linimasa#m-' || new.id
        from unnest(new.with_ids) w;
  end if;
  return null;
end $$;

create or replace function public.tl_notify_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; who text;
begin
  if coalesce(current_setting('eclub.restoring', true), '') = '1' then return null; end if;
  select user_id into owner from public.tl_moments where id = new.moment_id;
  if owner is null or owner = new.user_id then return null; end if;
  who := coalesce((select full_name from public.profiles where id = new.user_id), 'Teman');
  if tg_table_name = 'tl_comments' then
    insert into public.notifications (user_id, title, body, url)
      values (owner, who || ' berkomentar', left(new.body, 120), '/tim/linimasa#m-' || new.moment_id);
  elsif not exists (select 1 from public.notifications n where n.user_id = owner and n.read_at is null and n.url = '/tim/linimasa#m-' || new.moment_id and n.title = 'Reaksi baru di momen Anda') then
    insert into public.notifications (user_id, title, body, url)
      values (owner, 'Reaksi baru di momen Anda', who || ' memberi reaksi.', '/tim/linimasa#m-' || new.moment_id);
  end if;
  return null;
end $$;

notify pgrst, 'reload schema';
