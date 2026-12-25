-- 142: Agama masuk data member (dengan izin) + bacaan sendiri terpisah per agama (Ridha, 26 Des 2026). Jalankan setelah 141.
--   - ikhtiar_prefs.faith_share : null = member belum ditanya, true = mengizinkan, false = tidak.
--     Hanya yang true yang masuk unduhan data member dan filter Blasting (Super Admin, lewat server).
--     Pilihan yang dibuat sebelum ada pemberitahuan ini tetap null sampai membernya menjawab.
--   - ikhtiar_items.faith       : bacaan sendiri hanya tampil di agama tempat ia ditulis.
-- Aman dijalankan ulang.

alter table public.ikhtiar_prefs add column if not exists faith_share boolean;
alter table public.ikhtiar_prefs add column if not exists faith_share_at timestamptz;
create index if not exists ikhtiar_prefs_share_idx on public.ikhtiar_prefs (faith) where faith_share;
comment on column public.ikhtiar_prefs.faith_share is 'Izin member supaya agamanya masuk data member EClub. null = belum ditanya.';

alter table public.ikhtiar_items add column if not exists faith text;
update public.ikhtiar_items i
  set faith = coalesce((select p.faith from public.ikhtiar_prefs p where p.user_id = i.user_id), 'islam')
  where i.faith is null;
alter table public.ikhtiar_items alter column faith set default 'islam';
alter table public.ikhtiar_items alter column faith set not null;
do $$ begin
  alter table public.ikhtiar_items add constraint ikhtiar_items_faith_chk
    check (faith in ('islam', 'kristen', 'katolik', 'hindu', 'buddha', 'konghucu', 'umum'));
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
