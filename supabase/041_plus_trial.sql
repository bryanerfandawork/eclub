-- 041 · Pembagian Gratis vs Plus yang lebih tegas + Trial Plus.
-- 1) Hitung "hari aktif" per member (berapa hari berbeda dia membuka aplikasi).
-- 2) Trial Plus: sekali per akun, hanya untuk member gratis yang sudah cukup lama & cukup aktif.
--    Lama trial & syaratnya diatur di Admin > Paket (trial_enabled, trial_days, trial_min_age, trial_min_active).
-- 3) Batas gratis baru: Aktivitas, Tes Gaya Diri, 8 Wheel, kekayaan bersih & kas bersama jadi khusus Plus;
--    kebiasaan 2, tagihan 2.
--    (Hanya mengubah angka yang masih bawaan lama; angka yang sudah diubah admin dibiarkan.)
-- Aman dijalankan ulang.

-- ========== 1) Hari aktif ==========
alter table public.profiles add column if not exists active_days int not null default 0;
alter table public.profiles add column if not exists active_day date;
alter table public.profiles add column if not exists trial_started_at timestamptz;
alter table public.profiles add column if not exists trial_ends_at timestamptz;

-- Isi awal dari jejak yang sudah ada (rencana harian, kebiasaan, syukur, transaksi keuangan, terakhir buka).
do $$
begin
  if exists (select 1 from public.profiles where active_days > 0) then return; end if;
  with d as (
    select user_id, (created_at at time zone 'Asia/Jakarta')::date as day from public.daily_actions
    union select user_id, log_date from public.habit_logs
    union select user_id, entry_date from public.gratitude_entries
    union select user_id, (created_at at time zone 'Asia/Jakarta')::date from public.fin_transactions
    union select id, (last_seen_at at time zone 'Asia/Jakarta')::date from public.profiles where last_seen_at is not null
  ), c as (select user_id, count(distinct day)::int as n, max(day) as last from d group by user_id)
  update public.profiles p set active_days = c.n, active_day = c.last from c where c.user_id = p.id;
end $$;

-- Dipanggil setiap kali member membuka aplikasi (sudah dipakai sejak SQL 018).
create or replace function public.touch_last_seen() returns void
language sql security definer set search_path = '' as $$
  update public.profiles
     set last_seen_at = now(),
         active_days = active_days + case when active_day is distinct from (now() at time zone 'Asia/Jakarta')::date then 1 else 0 end,
         active_day = (now() at time zone 'Asia/Jakarta')::date
   where id = auth.uid()
     and (last_seen_at is null or last_seen_at < now() - interval '10 minutes'
          or active_day is distinct from (now() at time zone 'Asia/Jakarta')::date);
$$;
revoke execute on function public.touch_last_seen from public, anon;
grant execute on function public.touch_last_seen to authenticated;

-- ========== 2) Trial Plus ==========
insert into public.app_settings (key, value) values
  ('trial_enabled', 'true'), ('trial_days', '7'), ('trial_min_age', '7'), ('trial_min_active', '5')
on conflict (key) do nothing;

create or replace function public.start_plus_trial() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); p record; v_end timestamptz;
  v_on boolean; v_days int; v_age int; v_active int;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  select coalesce((select value #>> '{}' from public.app_settings where key = 'trial_enabled'), 'true') = 'true',
         greatest(1, least(60, coalesce((select (value #>> '{}')::int from public.app_settings where key = 'trial_days'), 7))),
         coalesce((select (value #>> '{}')::int from public.app_settings where key = 'trial_min_age'), 7),
         coalesce((select (value #>> '{}')::int from public.app_settings where key = 'trial_min_active'), 5)
    into v_on, v_days, v_age, v_active;
  if not v_on then raise exception 'Trial Plus sedang tidak tersedia.'; end if;
  select * into p from public.profiles where id = v_uid for update;
  if p.trial_started_at is not null then raise exception 'Trial Plus hanya bisa dipakai sekali per akun.'; end if;
  if (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())) or p.role in ('admin', 'super_admin', 'mentor') then
    raise exception 'Akun Anda sudah memakai Plus.';
  end if;
  if p.plan = 'plus' or exists (select 1 from public.orders o where o.user_id = v_uid and o.status = 'paid' and o.product like 'plus%') then
    raise exception 'Trial khusus untuk yang belum pernah memakai Plus.';
  end if;
  if p.created_at > now() - make_interval(days => v_age) then
    raise exception 'Trial terbuka setelah akun berumur % hari.', v_age;
  end if;
  if p.active_days < v_active then
    raise exception 'Trial terbuka setelah Anda aktif % hari. Saat ini % hari.', v_active, p.active_days;
  end if;
  v_end := now() + make_interval(days => v_days);
  update public.profiles
     set plan = 'plus', plan_expires_at = v_end, trial_started_at = now(), trial_ends_at = v_end, updated_at = now()
   where id = v_uid;
  return v_end;
end $$;
revoke execute on function public.start_plus_trial from public, anon;
grant execute on function public.start_plus_trial to authenticated;

-- ========== 3) Batas gratis baru ==========
-- Batas gratis sebuah fitur dari Admin > Paket. null = tanpa batas (atau fitur tidak dibatasi).
create or replace function public.feature_free_limit(p_key text, p_default int) returns int
language sql stable security definer set search_path = '' as $$
  select case when f.key is null then p_default when not f.enforced then null else f.free_limit end
  from (select 1) x left join public.plan_features f on f.key = p_key;
$$;

insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
values ('fin_fund', 'Kas bersama / titipan', 'Buku kas kantor, RT, arisan, iuran, atau infaq jamaah yang bisa dikelola bersama pengurus lain.', 0, null, 'buku', true, 33)
on conflict (key) do nothing;

insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
values ('disc_test', 'Tes Gaya Diri', 'Tes gaya perilaku: grafik diri alami & di lingkungan, kekuatan, dan cara berkomunikasi', 0, null, null, true, 44)
on conflict (key) do nothing;

-- Tes gratis hanya Cek Posisi SEF. Tes Gaya Diri & 8 Wheel khusus Plus.
update public.plan_features set free_limit = 0 where key = 'assessment_attempts' and free_limit = 1;
-- Semua Aktivitas (termasuk Project) khusus Plus. Anggota yang diundang tetap boleh akun gratis.
-- Project gratis yang sudah terlanjur dibuat tetap berjalan.
update public.plan_features
   set free_limit = 0,
       description = 'Buat aktivitas (perusahaan, project, kuliah, komunitas, pengajian, dll.), undang orang, bagi tugas & diskusi. Anggota yang diundang boleh akun gratis.'
 where key = 'team_workspace' and free_limit = 1;
update public.plan_features set free_limit = 0 where key = 'fin_assets' and free_limit = 3;
update public.plan_features set free_limit = 2 where key = 'fin_debts' and free_limit = 3;
update public.plan_features set free_limit = 2 where key = 'habits' and free_limit = 3;
update public.plan_features
   set description = 'Catat emas, deposito, saham, reksa dana, kendaraan, dan aset lain, lengkap dengan harga emas, saham & kripto terkini otomatis.'
 where key = 'fin_assets' and description like 'Catat emas, deposito, saham, reksa dana, kendaraan, dan aset lain. Plus:%';
update public.plan_features
   set description = 'Catat cicilan, pinjaman, kartu kredit/paylater, dan uang yang Anda pinjamkan, lengkap dengan pengingat jatuh tempo.'
 where key = 'fin_debts' and description like '%Plus: tanpa batas.';

-- Buat buku: batas usaha (fitur "fin_books") & kas bersama (fitur "fin_fund") dibaca dari Admin > Paket.
create or replace function public.fin_book_create(p_kind text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid; v_plus boolean := public.has_plus() or public.is_staff(); v_cnt int; v_all int; v_lim int;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  if p_kind not in ('business', 'family', 'fund') then raise exception 'Jenis buku tidak valid'; end if;
  if p_kind = 'family' and not v_plus then raise exception 'Keuangan keluarga khusus member Plus'; end if;
  select count(*) filter (where kind = p_kind), count(*) into v_cnt, v_all from public.fin_books where owner_id = v_uid and not archived;
  if not v_plus then
    v_lim := public.feature_free_limit(case when p_kind = 'fund' then 'fin_fund' else 'fin_books' end, case when p_kind = 'fund' then 0 else 1 end);
    if v_lim is not null and v_cnt >= v_lim then
      raise exception '%', case
        when p_kind = 'fund' and v_lim = 0 then 'Kas bersama / titipan khusus member Plus. Coba gratis lewat Trial Plus atau upgrade.'
        when p_kind = 'fund' then format('Paket gratis punya %s buku kas bersama. Upgrade ke Plus untuk menambah lagi.', v_lim)
        else format('Paket gratis punya %s usaha. Upgrade ke Plus untuk menambah usaha lain.', v_lim) end;
    end if;
  end if;
  if v_all >= 30 then raise exception 'Maksimal 30 buku keuangan'; end if;
  insert into public.fin_books (owner_id, kind, name) values (v_uid, p_kind, left(trim(p_name), 40)) returning id into v_id;
  insert into public.fin_book_members (book_id, user_id, role, status, joined_at) values (v_id, v_uid, 'owner', 'active', now());
  insert into public.fin_pockets (book_id, wallet, name, type) values (v_id, case when p_kind = 'business' then 'business' else 'personal' end,
    case p_kind when 'business' then 'Kas usaha' when 'family' then 'Kas keluarga' else 'Uang kas' end, 'cash');
  return v_id;
end $$;
