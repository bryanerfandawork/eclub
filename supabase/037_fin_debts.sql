-- 037: Tagihan & Piutang (utang dan meminjamkan uang).
--   Memakai tabel fin_assets yang sudah ada (side 'debt' = utang/tagihan, kind 'receivable' = piutang ke orang lain),
--   ditambah: sumber, pokok awal, cicilan per bulan, tenor, tanggal jatuh tempo tiap bulan, nomor WA (piutang).
--   - Pengingat jatuh tempo lewat notifikasi HP (pagi hari H, malam H-1 dan H-3).
--   - Gratis 3 catatan tagihan/piutang aktif, Plus tanpa batas (terpisah dari jatah aset & investasi).
--   Butuh SQL 032. Aman dijalankan ulang.

alter table public.fin_assets add column if not exists party_type text;      -- bank, leasing, pinjol, paylater, kartu_kredit, koperasi, kantor, keluarga, teman, lainnya
alter table public.fin_assets add column if not exists party_name text;      -- nama orang / lembaga
alter table public.fin_assets add column if not exists party_wa text;        -- nomor WA (untuk mengingatkan piutang)
alter table public.fin_assets add column if not exists principal bigint;     -- pokok awal
alter table public.fin_assets add column if not exists installment bigint;   -- cicilan / tagihan per bulan
alter table public.fin_assets add column if not exists tenor int;            -- lama cicilan (bulan)
alter table public.fin_assets add column if not exists paid_count int not null default 0; -- cicilan yang sudah dibayar
alter table public.fin_assets add column if not exists due_day int check (due_day between 1 and 31); -- tanggal jatuh tempo tiap bulan
alter table public.fin_assets add column if not exists start_date date;

alter table public.fin_asset_events drop constraint if exists fin_asset_events_kind_check;
alter table public.fin_asset_events add constraint fin_asset_events_kind_check
  check (kind in ('open', 'buy', 'sell', 'value', 'income', 'pay', 'borrow', 'lend', 'collect'));

create index if not exists fin_assets_due_idx on public.fin_assets (due_day) where status = 'active' and due_day is not null;

insert into public.plan_features (key, label, description, free_limit, plus_limit, unit, enforced, sort)
values ('fin_debts', 'Tagihan & piutang', 'Catat cicilan, pinjaman, kartu kredit/paylater, dan uang yang Anda pinjamkan, lengkap dengan pengingat jatuh tempo. Plus: tanpa batas.', 3, null, 'catatan', true, 35)
on conflict (key) do nothing;
