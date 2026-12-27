-- 148: Syarat Trial Plus diperketat (Ridha, 27 Des 2026).
--   Sebelumnya: umur akun 7 hari + membuka aplikasi di 5 hari berbeda. Membuka saja sudah dihitung, dan langkah awal tidak dicek.
--   Sekarang tiga syarat, semuanya wajib:
--     1. Setup 3 langkah awal selesai (penanda assessment_results 'setup_done').
--     2. Aktif minimal trial_min_active hari berbeda (bawaan 7). "Aktif" = membuka aplikasi DAN mengisi sesuatu
--        (rencana selesai, kebiasaan, syukur, catatan uang, atau aktivitas lain di tumbu_feeds).
--     3. Umur akun minimal trial_min_age hari (bawaan 7).
--   trial_check() = satu-satunya tempat menghitung syarat, dipakai layar dan start_plus_trial.
--   Trial yang sudah berjalan tidak diubah.
-- Butuh SQL 041, 147. Aman dijalankan ulang.

update public.app_settings set value = '7' where key = 'trial_min_active' and value #>> '{}' = '5';

create or replace function public.trial_check() returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); p record; v_age int; v_active int; v_from date; v_filled int;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  select created_at, active_days into p from public.profiles where id = v_uid;
  v_age := coalesce((select (value #>> '{}')::int from public.app_settings where key = 'trial_min_age'), 7);
  v_active := coalesce((select (value #>> '{}')::int from public.app_settings where key = 'trial_min_active'), 7);
  v_from := (p.created_at at time zone 'Asia/Jakarta')::date;
  select count(*) into v_filled from (
    select action_date as day from public.daily_actions where user_id = v_uid and done
    union select log_date from public.habit_logs where user_id = v_uid
    union select entry_date from public.gratitude_entries where user_id = v_uid
    union select tx_date from public.fin_transactions where user_id = v_uid
    union select check_date from public.fin_checks where user_id = v_uid
    union select day from public.tumbu_feeds where user_id = v_uid
  ) d where d.day between v_from and v_today;
  return json_build_object(
    'setup', exists (select 1 from public.assessment_results where user_id = v_uid and assessment_key = 'setup_done'),
    -- Paling banyak sejumlah hari membuka aplikasi, supaya catatan bertanggal mundur tidak ikut menambah.
    'active', least(v_filled, coalesce(p.active_days, 0)), 'active_need', v_active,
    'age', floor(extract(epoch from now() - p.created_at) / 86400)::int, 'age_need', v_age);
end $$;
revoke execute on function public.trial_check() from public, anon;
grant execute on function public.trial_check() to authenticated;

create or replace function public.start_plus_trial() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); p record; v_end timestamptz; v_on boolean; v_days int; c json;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  select coalesce((select value #>> '{}' from public.app_settings where key = 'trial_enabled'), 'true') = 'true',
         greatest(1, least(60, coalesce((select (value #>> '{}')::int from public.app_settings where key = 'trial_days'), 7)))
    into v_on, v_days;
  if not v_on then raise exception 'Trial Plus sedang tidak tersedia.'; end if;
  select * into p from public.profiles where id = v_uid for update;
  if p.trial_started_at is not null then raise exception 'Trial Plus hanya bisa dipakai sekali per akun.'; end if;
  if (p.plan = 'plus' and (p.plan_expires_at is null or p.plan_expires_at > now())) or p.role in ('admin', 'super_admin', 'mentor') then
    raise exception 'Akun Anda sudah memakai Plus.';
  end if;
  if p.plan = 'plus' or exists (select 1 from public.orders o where o.user_id = v_uid and o.status = 'paid' and o.product like 'plus%') then
    raise exception 'Trial khusus untuk yang belum pernah memakai Plus.';
  end if;
  c := public.trial_check();
  if not (c ->> 'setup')::boolean then
    raise exception 'Selesaikan dulu 3 langkah awal, lalu Trial Plus bisa dibuka.';
  end if;
  if (c ->> 'active')::int < (c ->> 'active_need')::int then
    raise exception 'Trial terbuka setelah Anda mengisi EClub di % hari berbeda. Saat ini % hari.', c ->> 'active_need', c ->> 'active';
  end if;
  if (c ->> 'age')::int < (c ->> 'age_need')::int then
    raise exception 'Trial terbuka setelah akun berumur % hari.', c ->> 'age_need';
  end if;
  v_end := now() + make_interval(days => v_days);
  update public.profiles
     set plan = 'plus', plan_expires_at = v_end, trial_started_at = now(), trial_ends_at = v_end, updated_at = now()
   where id = v_uid;
  return v_end;
end $$;
revoke execute on function public.start_plus_trial() from public, anon;
grant execute on function public.start_plus_trial() to authenticated;

notify pgrst, 'reload schema';

select 'SQL 148 selesai: trial butuh 3 langkah awal + aktif ' || (value #>> '{}') || ' hari.' as hasil
  from public.app_settings where key = 'trial_min_active';
