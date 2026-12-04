-- 051: Kredit AI untuk Asisten WhatsApp.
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
