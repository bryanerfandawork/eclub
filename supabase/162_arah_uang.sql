-- =====================================================================
-- 162 · Peta Income, Target, dan Evaluasi jadi satu alur (Ridha, 31 Des 2026)
--
--   * Target: boleh lebih dari satu (Gratis 1, Plus tanpa batas), dan ada jenis baru "uang masuk per bulan"
--     untuk yang tidak berjualan. Target jualan bisa memakai produk Bisnisku, jadi terisi dari Kasir.
--   * Peta Income: jenis tiap sumber uang (active / massive / passive) disimpan di sini, angkanya dari catatan Keuangan.
--   * Data lama tidak berubah: target jualan yang berjalan dan isian Peta Income tetap ada.
-- Butuh SQL 020, 056, 084. Aman dijalankan ulang.
-- =====================================================================

-- 1. Target: dari satu baris per member menjadi beberapa baris.
alter table public.daily_targets add column if not exists id uuid not null default gen_random_uuid();
alter table public.daily_targets add column if not exists kind text not null default 'sell';
alter table public.daily_targets add column if not exists product_id uuid references public.shop_products (id) on delete set null;
-- Target uang per bulan, dan uang mana yang dihitung: 'personal' (semua uang masuk pribadi), 'cat:<kategori>', atau 'book:<id buku>'.
alter table public.daily_targets add column if not exists amount bigint not null default 0;
alter table public.daily_targets add column if not exists source text;
alter table public.daily_targets add column if not exists created_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1 from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.conrelid = 'public.daily_targets'::regclass and c.contype = 'p' and a.attname = 'user_id'
  ) then
    alter table public.daily_targets drop constraint daily_targets_pkey;
    alter table public.daily_targets add constraint daily_targets_pkey primary key (id);
  end if;
end $$;

alter table public.daily_targets drop constraint if exists daily_targets_kind_check;
alter table public.daily_targets add constraint daily_targets_kind_check check (
  (kind = 'sell')
  or (kind = 'money' and amount between 1 and 99999999999 and source is not null and source ~ '^(personal|cat:[a-z0-9_-]{1,60}|book:[0-9a-f-]{36})$')
);
-- Nama yang sama tidak dobel (juga saat memulihkan backup lama yang belum punya id).
create unique index if not exists daily_targets_name_idx on public.daily_targets (user_id, kind, lower(product));

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
  values ('targets', 'Target jualan & target uang', 'Ubah mimpi jadi target jualan per hari atau uang masuk per bulan. Progresnya terisi sendiri dari Keuangan dan tampil di Hari ini. Plus: beberapa target sekaligus, terhitung dari Kasir, dan perbandingan dengan bulan lalu.', 1, null, null, 'target', true, 16)
  on conflict (key) do nothing;
update public.plan_features
  set description = 'Peta Income dari catatan Keuangan gratis untuk bulan ini. Plus: perkembangan 6 bulan dan ide active, massive, dan passive income yang cocok dengan Gaya Diri, minat, dan mimpi Anda.'
  where key = 'income_reco' and description like 'Ide active, massive, dan passive income yang dipersonalisasi%';

create or replace function public.daily_targets_limit_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tier text; v_lim int; v_n int; f public.plan_features;
begin
  if public.is_staff() then return new; end if;
  select * into f from public.plan_features where key = 'targets';
  if f.key is null or not f.enforced then return new; end if;
  v_tier := public.member_tier(new.user_id);
  v_lim := case v_tier when 'pro' then f.pro_limit when 'plus' then f.plus_limit else f.free_limit end;
  if v_lim is null then return new; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('daily_targets:' || new.user_id::text));
  select count(*) into v_n from public.daily_targets where user_id = new.user_id;
  if v_n >= v_lim then
    -- Memulihkan backup: yang melebihi batas dilewati, data lain tetap masuk.
    if coalesce(current_setting('eclub.restoring', true), '') = '1' then return null; end if;
    raise exception 'Paket Anda bisa memakai % target. Hentikan yang lama atau upgrade ke Plus.', v_lim;
  end if;
  return new;
end $$;
revoke execute on function public.daily_targets_limit_guard() from public, anon, authenticated;
drop trigger if exists daily_targets_limit_guard on public.daily_targets;
create trigger daily_targets_limit_guard before insert on public.daily_targets for each row execute function public.daily_targets_limit_guard();

-- 2. Peta Income dari catatan Keuangan.
--    kinds = jenis tiap sumber, mis. {"gaji":"active","sampingan":"massive"}. from_notes = pakai catatan (bukan taksiran).
alter table public.income_profiles add column if not exists kinds jsonb not null default '{}';
alter table public.income_profiles add column if not exists from_notes boolean not null default true;

notify pgrst, 'reload schema';
