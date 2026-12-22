-- =====================================================================
-- 119 · Hitung gabungan: uang pribadi di usaha vs uang usaha di pribadi (23 Des 2026)
--
--   * Pilihan per orang per buku (fin_book_members.net_view, bawaan mati): talangan/pinjaman dan uang usaha
--     yang saya pegang ditampilkan sebagai satu selisih. Hanya tampilan, tidak mengubah catatan.
--   * fin_net_settle : lunasi keduanya sebesar jumlah yang sama TANPA uang berpindah (kind 'offset' di kedua buku besar).
--   * fin_net_undo   : batalkan pelunasan itu.
-- Butuh SQL 029, 032, 071. Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang.
-- =====================================================================

alter table public.fin_book_members add column if not exists net_view boolean not null default false;

alter table public.fin_advances add column if not exists offset_id uuid;
alter table public.fin_holds add column if not exists offset_id uuid;
alter table public.fin_advances drop constraint if exists fin_advances_kind_check;
alter table public.fin_advances add constraint fin_advances_kind_check check (kind in ('lend', 'repay', 'capital', 'offset'));
alter table public.fin_holds drop constraint if exists fin_holds_kind_check;
alter table public.fin_holds add constraint fin_holds_kind_check check (kind in ('hold', 'deposit', 'draw', 'offset'));

-- Anggota tidak punya hak mengubah fin_book_members; fungsi ini hanya menyentuh pilihan miliknya sendiri.
create or replace function public.fin_net_set(p_book uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  update public.fin_book_members set net_view = coalesce(p_on, false)
    where book_id = p_book and user_id = auth.uid() and status = 'active' and role in ('owner', 'manager');
  if not found then raise exception 'Hanya pemilik/pengelola buku'; end if;
end $$;
revoke execute on function public.fin_net_set(uuid, boolean) from public, anon;
grant execute on function public.fin_net_set(uuid, boolean) to authenticated;

create or replace function public.fin_net_settle(p_book uuid, p_amount bigint) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  if coalesce(public.fin_book_role(p_book), '') not in ('owner', 'manager') then raise exception 'Hanya pemilik/pengelola buku'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Isi nominalnya dulu'; end if;
  -- Dua ketukan bersamaan tidak boleh memotong dua kali.
  perform pg_advisory_xact_lock(hashtextextended('fin_net:' || p_book::text || auth.uid()::text, 0));
  if p_amount > least(public.fin_advance_left(p_book), public.fin_hold_left(p_book)) then
    raise exception 'Jumlahnya sudah berubah. Muat ulang halaman, lalu coba lagi.';
  end if;
  insert into public.fin_advances (book_id, kind, amount, offset_id) values (p_book, 'offset', p_amount, v_id);
  insert into public.fin_holds (book_id, kind, amount, offset_id) values (p_book, 'offset', p_amount, v_id);
  return v_id;
end $$;
revoke execute on function public.fin_net_settle(uuid, bigint) from public, anon;
grant execute on function public.fin_net_settle(uuid, bigint) to authenticated;

create or replace function public.fin_net_undo(p_offset uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Silakan masuk'; end if;
  delete from public.fin_advances where offset_id = p_offset and kind = 'offset' and user_id = auth.uid();
  if not found then raise exception 'Pelunasan ini tidak ditemukan'; end if;
  delete from public.fin_holds where offset_id = p_offset and kind = 'offset' and user_id = auth.uid();
end $$;
revoke execute on function public.fin_net_undo(uuid) from public, anon;
grant execute on function public.fin_net_undo(uuid) to authenticated;

notify pgrst, 'reload schema';
