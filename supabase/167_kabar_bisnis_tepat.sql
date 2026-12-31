-- 167: Pemberitahuan stok, produksi, dan ulasan membuka bisnis yang benar (Ridha, 31 Des 2026).
--   Dulu alamatnya hanya "/bisnis/stok", jadi member dengan lebih dari satu bisnis bisa sampai ke stok bisnis lain.
--   Sekarang ditambah "#bisnis-<id>". Aplikasi membacanya dan pindah ke bisnis itu dulu (components/shop/biz-tabs.tsx).
--   Memakai "#" supaya aturan "hilang sendiri" (SQL 153, split_part(url, '#', 1)) tetap cocok tanpa diubah.
-- Butuh SQL 107. Aman dijalankan ulang. Pemberitahuan lama tidak berubah.

create or replace function public.biz_alert(p_shop uuid, p_user uuid, p_title text, p_body text, p_url text) returns void
language plpgsql security definer set search_path = '' as $$
declare ch text[];
  v_url text := case when p_url like '/bisnis/%' and strpos(p_url, '#') = 0 then p_url || '#bisnis-' || p_shop else p_url end;
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, title, body, url) values (p_user, left(p_title, 120), left(p_body, 300), v_url);
  select alert_channels into ch from public.shops where id = p_shop;
  ch := coalesce(ch, '{push}');
  if cardinality(ch) > 0 then
    insert into public.biz_outbox (shop_id, user_id, title, body, url, channels) values (p_shop, p_user, left(p_title, 120), left(p_body, 300), v_url, ch);
  end if;
end $$;
revoke execute on function public.biz_alert(uuid, uuid, text, text, text) from public, anon, authenticated;

select 'SQL 167 selesai: pemberitahuan stok, produksi, dan ulasan membuka bisnis yang benar.' as hasil;
