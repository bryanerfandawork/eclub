-- 067: Laporan Aktivitas siap unduh (PDF & PowerPoint).
--   - Fitur "ws_report" di Admin > Paket. Gratis 0 = khusus Plus (anggota gratis tetap bisa unduh
--     bila pemilik aktivitasnya Plus).
--   - Jadwal laporan otomatis per aktivitas: off / weekly (tiap Senin, minggu lalu) / monthly (tiap tanggal 1, bulan lalu).
--     Dikirim ke pemilik & Pengelola lewat lonceng + notifikasi HP, berisi link unduh.
-- Butuh SQL 024. Aman dijalankan ulang.

alter table public.workspaces add column if not exists report_every text not null default 'off';
do $$ begin
  alter table public.workspaces add constraint workspaces_report_every_chk check (report_every in ('off', 'weekly', 'monthly'));
exception when duplicate_object then null; end $$;

insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('ws_report', 'Laporan Aktivitas (PDF & PowerPoint)', 'Sekali klik jadi laporan rapi untuk atasan: tugas selesai/terlambat per orang, checklist, tugas rutin, target, bukti, acara, keuangan yang terhubung, dan tim di bawah. Bisa dikirim otomatis tiap minggu atau tiap bulan.', 0, null, null, null, true, 40)
on conflict (key) do nothing;
