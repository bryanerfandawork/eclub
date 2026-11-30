-- 036: Usaha yang "hanya saya kelola" (bukan milik saya).
--   Contoh: Anda mengurus keuangan toko milik orang lain / keluarga besar, tapi tidak punya hak atas pendapatannya.
--   Buku usaha tetap punya kategori usaha, laba rugi, dan bisa dihubungkan ke Ruang Kerja,
--   tapi seperti buku kas bersama: tidak dihitung ke kekayaan bersih / keuangan pribadi,
--   dan tidak bisa untuk tabungan mimpi.
--   Butuh SQL 035. Aman dijalankan ulang.

alter table public.fin_books add column if not exists managed_only boolean not null default false;

-- Uang titipan (kas bersama & usaha yang hanya dikelola) tidak boleh ditandai sebagai tabungan mimpi.
create or replace function public.fin_dream_funds_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'save' and exists (
    select 1 from public.fin_pockets p join public.fin_books b on b.id = p.book_id
    where p.id = new.pocket_id and (b.kind = 'fund' or b.managed_only)
  ) then
    raise exception 'Uang ini bukan milik pribadi (kas bersama / usaha yang hanya dikelola), jadi tidak bisa untuk tabungan mimpi.';
  end if;
  return new;
end $$;
drop trigger if exists fin_dream_funds_guard on public.fin_dream_funds;
create trigger fin_dream_funds_guard before insert on public.fin_dream_funds for each row execute function public.fin_dream_funds_guard();
