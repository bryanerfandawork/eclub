-- 044: Masuk/daftar dengan Google.
-- Pendaftaran lewat Google tidak membawa kode affiliate (?ref) saat akun dibuat,
-- jadi setelah kembali dari Google aplikasi memanggil fungsi ini untuk mencatat siapa yang mengajak.
-- Aman dijalankan ulang.

create or replace function public.claim_referral(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_ref uuid;
begin
  if v_uid is null or coalesce(p_code, '') = '' then return; end if;
  -- hanya untuk akun yang baru dibuat (bukan akun lama yang kebetulan membuka link affiliate)
  if not exists (select 1 from auth.users where id = v_uid and created_at > now() - interval '1 hour') then return; end if;
  select id into v_ref from public.profiles where ref_code = upper(p_code);
  if v_ref is null or v_ref = v_uid then return; end if;
  insert into public.referrals (user_id, referrer_id) values (v_uid, v_ref) on conflict do nothing;
end $$;

revoke all on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;
