-- 064: Tambah anggota lewat username = langsung menjadi anggota aktif (tanpa menunggu diterima).
-- Permintaan Ridha (11 Des 2026): orang yang ditambahkan harus langsung muncul di daftar Anggota
-- dan bisa diberi tugas. Yang tidak mau ikut bisa menekan "Keluar dari aktivitas ini".
-- Aman dijalankan berulang.

create or replace function public.ws_invite(p_ws uuid, p_username text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_target uuid; v_row record; v_cnt int;
begin
  if not public.ws_is_manager(p_ws) then raise exception 'Hanya pemilik atau Pengelola yang bisa menambah anggota'; end if;
  if not public.ws_owner_active(p_ws) then raise exception 'Paket Plus pemilik aktivitas sudah berakhir'; end if;
  select id into v_target from public.profiles where lower(username) = lower(trim(both '@ ' from coalesce(p_username, '')));
  if v_target is null then raise exception 'Username tidak ditemukan. Kalau belum punya akun EClub, kirim link undangan saja.'; end if;
  select * into v_row from public.workspace_members where workspace_id = p_ws and user_id = v_target;
  if found then
    if v_row.status = 'invited' then
      update public.workspace_members set status = 'active', joined_at = now() where workspace_id = p_ws and user_id = v_target;
      return v_target;
    end if;
    raise exception 'Orang ini sudah menjadi anggota';
  end if;
  select count(*) into v_cnt from public.workspace_members where workspace_id = p_ws and role <> 'owner';
  if v_cnt >= public.ws_member_cap(p_ws) then raise exception 'Batas anggota sudah penuh (% orang)', public.ws_member_cap(p_ws); end if;
  insert into public.workspace_members (workspace_id, user_id, role, status, invited_by, joined_at)
    values (p_ws, v_target, 'member', 'active', auth.uid(), now());
  return v_target;
end $$;

revoke execute on function public.ws_invite(uuid, text) from public, anon;
grant execute on function public.ws_invite(uuid, text) to authenticated;

-- Undangan lama yang masih "menunggu diterima" langsung dijadikan anggota.
update public.workspace_members set status = 'active', joined_at = coalesce(joined_at, now())
  where status = 'invited';
