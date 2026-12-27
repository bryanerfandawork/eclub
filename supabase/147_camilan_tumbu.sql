-- 147: Semua aktivitas ikut memberi makan Teman Tumbuh (Ridha, 27 Des 2026).
--   * 4 makanan utama (rencana, kebiasaan, syukur, uang) tidak berubah.
--   * "Camilan" = 6 jenis aktivitas lain: ibadah (dzikir, doa, Al-Qur'an), bisnis, kerja (Aktivitas & tim),
--     belajar, mimpi, cerita (Diary, Linimasa, Komunitas).
--   * tumbu_feeds mencatat paling banyak SATU baris per jenis per hari per orang, jadi tidak pernah dihitung dua kali
--     (dzikir lalu baca Al-Qur'an di hari yang sama = satu camilan ibadah). Hanya tanggal dan jenisnya, tanpa isi.
--   * Diisi pemicu (trigger) saat aktivitasnya terjadi. Kalau pencatatan camilan gagal, aktivitas utamanya tetap tersimpan.
--   * growth_score: camilan +1 gizi per jenis, paling banyak 3 per hari (main Doa & Afirmasi yang dulu +1 sudah termasuk).
--   * season_progress: hari berisi camilan ikut jadi "Hari terisi".
--   * Fitur paket tumbu_camilan: berapa camilan per hari yang boleh diambil poinnya (Gratis 1, Plus & Pro AI semua).
-- Butuh SQL 082, 089, 101, 141. Aman dijalankan ulang.

create table if not exists public.tumbu_feeds (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('ibadah', 'bisnis', 'kerja', 'belajar', 'mimpi', 'cerita')),
  primary key (user_id, day, kind)
);
alter table public.tumbu_feeds enable row level security;
drop policy if exists tumbu_feeds_select on public.tumbu_feeds;
create policy tumbu_feeds_select on public.tumbu_feeds for select using (auth.uid() = user_id);
revoke all on public.tumbu_feeds from anon, authenticated;
grant select on public.tumbu_feeds to authenticated;
grant all on public.tumbu_feeds to service_role;

-- Argumen: jenis, kolom orangnya (dipakai bila bukan dari sesi login), kolom tanggal (kosong = hari ini).
-- Yang dicatat adalah orang yang MELAKUKAN, misalnya kasir yang melayani, bukan pemilik tokonya.
create or replace function public.tumbu_feed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_today date := (now() at time zone 'Asia/Jakarta')::date; v_day date := v_today;
begin
  begin
    if v_user is null and tg_argv[1] <> '' then
      execute format('select ($1).%I', tg_argv[1]) into v_user using new;
    end if;
    if tg_nargs > 2 and tg_argv[2] <> '' then
      execute format('select ($1).%I', tg_argv[2]) into v_day using new;
    end if;
    if v_user is not null and v_day <= v_today then
      insert into public.tumbu_feeds (user_id, day, kind) values (v_user, v_day, tg_argv[0]) on conflict do nothing;
    end if;
  exception when others then
    raise warning 'tumbu_feed %: %', tg_table_name, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.tumbu_feed() from public, anon, authenticated;

do $$
declare r record;
begin
  for r in select * from (values
    -- nama pemicu, tabel, kejadian, syarat, jenis, kolom orang, kolom tanggal
    ('ibadah_amalan',   'amalan_logs',        'insert',           null, 'ibadah', 'user_id', 'day'),
    ('ibadah_quran',    'quran_sessions',     'insert or update', 'cardinality(new.pages) > 0', 'ibadah', 'user_id', 'day'),
    ('bisnis_jual',     'shop_orders',        'insert',           'new.channel <> ''online''', 'bisnis', 'cashier_id', ''),
    ('bisnis_pesanan',  'shop_orders',        'update',           'new.status is distinct from old.status and new.status in (''process'', ''sent'', ''done'')', 'bisnis', '', ''),
    ('bisnis_produksi', 'shop_productions',   'update',           'new.status = ''done'' and old.status is distinct from new.status', 'bisnis', 'done_by', ''),
    ('bisnis_stok',     'shop_stock_moves',   'insert',           'new.kind in (''buy'', ''adjust'')', 'bisnis', 'by_user', ''),
    ('bisnis_produk',   'shop_products',      'insert',           null, 'bisnis', 'owner_id', ''),
    ('bisnis_kabar',    'shop_posts',         'insert',           null, 'bisnis', 'owner_id', ''),
    ('bisnis_gaji',     'payroll_runs',       'update',           'new.status = ''paid'' and old.status is distinct from new.status', 'bisnis', 'owner_id', ''),
    ('bisnis_shift',    'shop_shifts',        'insert',           null, 'bisnis', 'user_id', ''),
    ('kerja_tugas',     'ws_tasks',           'update',           'new.status in (''done'', ''review'') and old.status is distinct from new.status', 'kerja', 'assignee_id', ''),
    ('kerja_poin',      'ws_task_items',      'update',           'new.done and not old.done', 'kerja', 'assignee_id', ''),
    ('kerja_waktu',     'ws_time_logs',       'update',           'old.ended_at is null and new.ended_at >= new.started_at + interval ''5 minutes'' and new.end_reason in (''pause'', ''switch'', ''done'')', 'kerja', 'user_id', ''),
    ('kerja_rapat',     'ws_meetings',        'update',           'new.status = ''closed'' and old.status is distinct from new.status', 'kerja', 'closed_by', ''),
    ('kerja_acara',     'agenda',             'insert',           null, 'kerja', 'owner_id', ''),
    ('kerja_pengingat', 'reminder_logs',      'insert',           null, 'kerja', 'user_id', ''),
    ('belajar_kelas',   'lesson_progress',    'insert',           null, 'belajar', 'user_id', ''),
    ('belajar_tes',     'assessment_results', 'insert',           null, 'belajar', 'user_id', ''),
    ('belajar_roda',    'wheel_assessments',  'insert',           null, 'belajar', 'user_id', ''),
    ('belajar_cv',      'cv_entries',         'insert',           'new.source = ''manual''', 'belajar', 'user_id', ''),
    ('mimpi_langkah',   'dream_actions',      'update',           'new.done and not old.done', 'mimpi', 'user_id', ''),
    ('mimpi_dana',      'dreams',             'update',           'new.saved_amount > old.saved_amount or (new.status = ''achieved'' and old.status is distinct from new.status)', 'mimpi', 'user_id', ''),
    ('mimpi_baru',      'dreams',             'insert',           null, 'mimpi', 'user_id', ''),
    ('cerita_diary',    'diary_entries',      'insert',           null, 'cerita', 'user_id', ''),
    ('cerita_momen',    'tl_moments',         'insert',           'new.auto_kind is null', 'cerita', 'user_id', ''),
    ('cerita_balas',    'tl_comments',        'insert',           null, 'cerita', 'user_id', ''),
    ('cerita_diskusi',  'community_posts',    'insert',           null, 'cerita', 'user_id', ''),
    ('cerita_komentar', 'community_comments', 'insert',           null, 'cerita', 'user_id', '')
  ) as t(nm, tb, ev, cond, kind, usr, dy)
  loop
    if to_regclass('public.' || r.tb) is null then
      raise warning 'Tabel % belum ada, dilewati.', r.tb;
      continue;
    end if;
    execute format('drop trigger if exists %I on public.%I', 'tumbu_' || r.nm, r.tb);
    execute format('create trigger %I after %s on public.%I for each row %s execute function public.tumbu_feed(%L, %L, %L)',
      'tumbu_' || r.nm, r.ev, r.tb, case when r.cond is null then '' else 'when (' || r.cond || ')' end, r.kind, r.usr, r.dy);
  end loop;
end $$;

-- Isi 90 hari ke belakang dari catatan yang sudah ada, supaya usaha member sebelum pembaruan ini ikut dihargai.
do $$
declare r record; d0 date := (now() at time zone 'Asia/Jakarta')::date - 90;
begin
  for r in select * from (values
    ('ibadah',  'select user_id, day from public.amalan_logs'),
    ('ibadah',  'select user_id, day from public.quran_sessions where cardinality(pages) > 0'),
    ('bisnis',  'select coalesce(cashier_id, owner_id), (created_at at time zone ''Asia/Jakarta'')::date from public.shop_orders where channel <> ''online'''),
    ('bisnis',  'select owner_id, (done_at at time zone ''Asia/Jakarta'')::date from public.shop_orders where channel = ''online'' and status = ''done'''),
    ('bisnis',  'select done_by, (done_at at time zone ''Asia/Jakarta'')::date from public.shop_productions where status = ''done'''),
    ('bisnis',  'select coalesce(by_user, owner_id), (created_at at time zone ''Asia/Jakarta'')::date from public.shop_stock_moves where kind in (''buy'', ''adjust'')'),
    ('bisnis',  'select owner_id, (created_at at time zone ''Asia/Jakarta'')::date from public.shop_products'),
    ('bisnis',  'select user_id, work_date from public.shop_shifts'),
    ('kerja',   'select coalesce(submitted_by, assignee_id, created_by), (coalesce(review_at, done_at) at time zone ''Asia/Jakarta'')::date from public.ws_tasks where status in (''done'', ''review'')'),
    ('kerja',   'select user_id, (ended_at at time zone ''Asia/Jakarta'')::date from public.ws_time_logs where ended_at >= started_at + interval ''5 minutes'' and end_reason in (''pause'', ''switch'', ''done'')'),
    ('kerja',   'select closed_by, (closed_at at time zone ''Asia/Jakarta'')::date from public.ws_meetings where status = ''closed'''),
    ('belajar', 'select user_id, (completed_at at time zone ''Asia/Jakarta'')::date from public.lesson_progress'),
    ('belajar', 'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.assessment_results'),
    ('belajar', 'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.wheel_assessments'),
    ('mimpi',   'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.dream_contribs where amount > 0'),
    ('mimpi',   'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.fin_dream_funds where kind = ''save'''),
    ('mimpi',   'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.dreams'),
    ('cerita',  'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.diary_entries'),
    ('cerita',  'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.tl_moments where auto_kind is null'),
    ('cerita',  'select user_id, (created_at at time zone ''Asia/Jakarta'')::date from public.community_posts')
  ) as t(kind, q)
  loop
    begin
      execute format('insert into public.tumbu_feeds (user_id, day, kind)
        select distinct x.u, x.d, %L from (%s) as x(u, d)
        where x.u is not null and x.d between %L and (now() at time zone ''Asia/Jakarta'')::date
        on conflict do nothing', r.kind, r.q, d0);
    exception when undefined_table or undefined_column then
      raise warning 'Riwayat % dilewati: %', r.kind, sqlerrm;
    end;
  end loop;
end $$;

-- Gizi per hari: jenis laporan (0-4), +1 bila lengkap, + jenis camilan (paling banyak 3). Hanya data milik pemanggil.
create or replace function public.growth_score(p_since date)
returns int
language sql
stable
security invoker
set search_path = public
as $$
  with d as (
    select action_date as day, 'r' as t from public.daily_actions where user_id = auth.uid() and done and action_date >= p_since
    union
    select log_date, 'k' from public.habit_logs where user_id = auth.uid() and log_date >= p_since
    union
    select entry_date, 's' from public.gratitude_entries where user_id = auth.uid() and entry_date >= p_since
    union
    select tx_date, 'u' from public.fin_transactions where user_id = auth.uid() and tx_date >= p_since
    union
    select check_date, 'u' from public.fin_checks where user_id = auth.uid() and check_date >= p_since
  ), main as (
    select day, count(distinct t) as n from d
    where day <= (now() at time zone 'Asia/Jakarta')::date
    group by day
  ), snack as (
    select day, least(count(*), 3) as n from public.tumbu_feeds
    where user_id = auth.uid() and day >= p_since
    group by day
  )
  select (coalesce((select sum(n + case when n = 4 then 1 else 0 end) from main), 0)
        + coalesce((select sum(n) from snack), 0))::int;
$$;
revoke execute on function public.growth_score(date) from public, anon;
grant execute on function public.growth_score(date) to authenticated;

create or replace function public.season_progress(p_key text) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); y int; q int; d0 date; d1 date; v_act int; v_full int; v_chest int;
begin
  if p_key !~ '^\d{4}-Q[1-4]$' then raise exception 'Musim tidak valid.'; end if;
  y := left(p_key, 4)::int; q := right(p_key, 1)::int;
  d0 := make_date(y, (q - 1) * 3 + 1, 1); d1 := (d0 + interval '3 months' - interval '1 day')::date;
  with d as (
    select action_date as day, 'r' as t from public.daily_actions where user_id = v_uid and done and action_date between d0 and d1
    union select log_date, 'k' from public.habit_logs where user_id = v_uid and log_date between d0 and d1
    union select entry_date, 's' from public.gratitude_entries where user_id = v_uid and entry_date between d0 and d1
    union select tx_date, 'u' from public.fin_transactions where user_id = v_uid and tx_date between d0 and d1
    union select check_date, 'u' from public.fin_checks where user_id = v_uid and check_date between d0 and d1
    union select day, 'camilan' from public.tumbu_feeds where user_id = v_uid and day between d0 and d1
  ), per as (select day, count(distinct t) filter (where t <> 'camilan') n from d group by day)
  select count(*), count(*) filter (where n = 4) into v_act, v_full from per;
  select count(*) into v_chest from public.game_claims where user_id = v_uid and kind = 'peti' and day between d0 and d1;
  return json_build_object('active', v_act, 'full', v_full, 'chests', v_chest,
    'free', exists (select 1 from public.point_moves where user_id = v_uid and reason = 'musim_' || p_key),
    'gold', exists (select 1 from public.point_moves where user_id = v_uid and reason = 'musim_emas_' || p_key));
end $$;
revoke execute on function public.season_progress(text) from public, anon;
grant execute on function public.season_progress(text) to authenticated;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('tumbu_camilan', 'Poin camilan Teman Tumbuh', 'Dzikir, baca Al-Qur''an, bisnis, tugas Aktivitas, belajar, langkah mimpi, dan cerita ikut memberi makan Teman Tumbuh di semua paket. Yang dibatasi hanya poinnya: Gratis ambil poin 1 camilan per hari, Plus & Pro AI semua camilan.', 1, null, null, 'camilan/hari', true, 15)
  on conflict (key) do nothing;

notify pgrst, 'reload schema';

select 'SQL 147 selesai: ' || count(*) || ' camilan tercatat dari aktivitas 90 hari terakhir.' as hasil from public.tumbu_feeds;
