-- 035: Buku "Kas bersama / titipan" (kind = 'fund').
--   Untuk uang yang kita kelola tapi BUKAN milik kita: kas kantor, kas RT/komunitas, arisan,
--   iuran kumpulan, infaq/sedekah jamaah, dan sejenisnya.
--   - Tidak dihitung ke kekayaan bersih maupun keuangan pribadi.
--   - Tidak bisa dipakai untuk tabungan mimpi.
--   - Gratis: 1 buku titipan (terpisah dari jatah 1 usaha). Plus: tanpa batas + ajak pengurus lain.
--   Butuh SQL 029 & 023. Aman dijalankan ulang.

alter table public.fin_books drop constraint if exists fin_books_kind_check;
alter table public.fin_books add constraint fin_books_kind_check check (kind in ('business', 'family', 'fund'));

create or replace function public.fin_book_create(p_kind text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid; v_plus boolean := public.has_plus() or public.is_staff(); v_cnt int; v_all int;
begin
  if v_uid is null then raise exception 'Silakan masuk'; end if;
  if p_kind not in ('business', 'family', 'fund') then raise exception 'Jenis buku tidak valid'; end if;
  if p_kind = 'family' and not v_plus then raise exception 'Keuangan keluarga khusus member Plus'; end if;
  select count(*) filter (where kind = p_kind), count(*) into v_cnt, v_all from public.fin_books where owner_id = v_uid and not archived;
  if not v_plus and v_cnt >= 1 then
    raise exception '%', case when p_kind = 'fund'
      then 'Paket gratis punya 1 buku kas bersama. Upgrade ke Plus untuk menambah lagi.'
      else 'Paket gratis punya 1 usaha. Upgrade ke Plus untuk menambah usaha lain.' end;
  end if;
  if v_all >= 30 then raise exception 'Maksimal 30 buku keuangan'; end if;
  insert into public.fin_books (owner_id, kind, name) values (v_uid, p_kind, left(trim(p_name), 40)) returning id into v_id;
  insert into public.fin_book_members (book_id, user_id, role, status, joined_at) values (v_id, v_uid, 'owner', 'active', now());
  insert into public.fin_pockets (book_id, wallet, name, type) values (v_id, case when p_kind = 'business' then 'business' else 'personal' end,
    case p_kind when 'business' then 'Kas usaha' when 'family' then 'Kas keluarga' else 'Uang kas' end, 'cash');
  return v_id;
end $$;

-- Undangan: teks notifikasi sesuai jenis buku (isi lain sama dengan SQL 029).
create or replace function public.fin_book_invite(p_book uuid, p_username text, p_role text, p_pockets uuid[] default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_target uuid; v_row record; v_book record;
begin
  select * into v_book from public.fin_books where id = p_book;
  if not found or v_book.owner_id <> auth.uid() then raise exception 'Hanya pemilik buku yang bisa mengundang'; end if;
  if not public.fin_owner_plus(p_book) then raise exception 'Mengajak orang lain mengelola keuangan khusus member Plus'; end if;
  if p_role not in ('manager', 'recorder') then raise exception 'Peran tidak valid'; end if;
  select id into v_target from public.profiles where lower(username) = lower(trim(both '@ ' from coalesce(p_username, '')));
  if v_target is null then raise exception 'Username tidak ditemukan. Minta dia daftar EClub dulu, lalu kirim username-nya ke Anda.'; end if;
  if v_target = auth.uid() then raise exception 'Itu username Anda sendiri'; end if;
  select * into v_row from public.fin_book_members where book_id = p_book and user_id = v_target;
  if found then raise exception '%', case when v_row.status = 'active' then 'Orang ini sudah menjadi anggota' else 'Orang ini sudah diundang, tinggal menunggu diterima' end; end if;
  if (select count(*) from public.fin_book_members where book_id = p_book and role <> 'owner') >= 10 then raise exception 'Maksimal 10 anggota per buku'; end if;
  insert into public.fin_book_members (book_id, user_id, role, pocket_ids, status, invited_by)
    values (p_book, v_target, p_role,
      case when p_role = 'recorder' and p_pockets is not null and cardinality(p_pockets) > 0
        then (select array_agg(id) from public.fin_pockets where book_id = p_book and id = any (p_pockets)) else null end,
      'invited', auth.uid());
  insert into public.notifications (user_id, title, body, url)
    select v_target, left(coalesce(p.full_name, 'Seseorang') || ' mengajak Anda mengelola "' || v_book.name || '"', 120),
           case v_book.kind when 'family' then 'Keuangan keluarga bersama. Buka untuk menerima.'
                            when 'fund' then 'Kas bersama (uang titipan). Buka untuk menerima.'
                            else 'Keuangan usaha bersama. Buka untuk menerima.' end, '/keuangan/buku'
    from public.profiles p where p.id = auth.uid();
  return v_target;
end $$;

-- Uang titipan tidak boleh ditandai sebagai tabungan mimpi.
create or replace function public.fin_dream_funds_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'save' and exists (
    select 1 from public.fin_pockets p join public.fin_books b on b.id = p.book_id
    where p.id = new.pocket_id and b.kind = 'fund'
  ) then
    raise exception 'Uang kas bersama / titipan bukan milik pribadi, jadi tidak bisa untuk tabungan mimpi.';
  end if;
  return new;
end $$;
drop trigger if exists fin_dream_funds_guard on public.fin_dream_funds;
create trigger fin_dream_funds_guard before insert on public.fin_dream_funds for each row execute function public.fin_dream_funds_guard();
