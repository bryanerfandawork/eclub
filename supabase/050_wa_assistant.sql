-- 050: Asisten WhatsApp (catat lewat WA + ringkasan pagi).
-- Siapa yang mendapat fitur ini diatur di Admin > Paket (kolom Gratis / Plus / Pro AI: 0 = tidak dapat, kosong = dapat).
-- Bawaan: khusus EClub Pro AI. Aman dijalankan berulang (tidak menimpa pengaturan yang sudah diubah).
insert into public.plan_features (key, label, description, free_limit, plus_limit, pro_limit, unit, enforced, sort)
values ('wa_assistant', 'Asisten WhatsApp', 'Catat keuangan, rencana, kebiasaan & syukur cukup dengan membalas WA. Setiap pagi dapat daftar kerja hari ini + yang terlewat.', 0, 0, null, null, true, 66)
on conflict (key) do nothing;

-- Kredit AI untuk pesan WhatsApp: webhook memakai service role (tanpa sesi login),
-- jadi perlu versi ai_credit_spend yang menerima id pengguna. Hanya bisa dipanggil server.
create or replace function public.ai_credit_spend_for(uid uuid, n integer, what text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_bal integer;
begin
  if uid is null or n is null or n <= 0 or n > 1000 then return false; end if;
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || uid::text));
  select case when exists (select 1 from public.profiles where id = uid and pro_until > now())
    then coalesce((select sum(delta) from public.ai_credits where user_id = uid), 0)::integer else 0 end into v_bal;
  if v_bal < n then return false; end if;
  insert into public.ai_credits (user_id, delta, reason) values (uid, -n, coalesce('Pakai: ' || what, 'Pakai'));
  return true;
end;
$$;
revoke execute on function public.ai_credit_spend_for from public, anon, authenticated;
grant execute on function public.ai_credit_spend_for to service_role;
