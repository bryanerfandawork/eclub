-- 151: Rapikan izin database hasil pemeriksaan sebelum rilis (27 Des 2026).
--   * ws_acc_remind: hanya untuk jadwal otomatis. Sebelumnya setiap akun yang masuk bisa memanggilnya, melihat judul
--     tugas aktivitas orang lain yang menunggu ACC, dan membuat pengingat hari itu tidak terkirim ke atasannya.
--   * networth_snapshots: izin baca/tulis untuk pemiliknya ditulis jelas, supaya grafik kekayaan bersih terisi.
--   * event_registrations: member boleh membaca pendaftaran event miliknya sendiri, supaya event yang diikuti muncul di
--     CV Saya. Mendaftar dan membatalkan tetap lewat fungsi yang ada.
--   * Pesanan baru dari etalase online: pemilik toko dan kasirnya mendapat lonceng + notifikasi HP. Sebelumnya hanya
--     tercatat diam-diam; bila pembeli tidak jadi menekan kirim di WhatsApp, penjual tidak tahu ada pesanan.
-- Aman dijalankan ulang.

revoke execute on function public.ws_acc_remind() from public, anon, authenticated;
grant execute on function public.ws_acc_remind() to service_role;

revoke all on public.networth_snapshots from anon;
grant select, insert, update on public.networth_snapshots to authenticated;
grant all on public.networth_snapshots to service_role;

drop policy if exists "event_registrations baca sendiri" on public.event_registrations;
create policy "event_registrations baca sendiri" on public.event_registrations
  for select to authenticated using (user_id = auth.uid());
revoke all on public.event_registrations from anon;
grant select on public.event_registrations to authenticated;

-- Pembeli sudah diarahkan ke WhatsApp penjual, jadi pemberitahuan ini tidak ikut dikirim lewat WA (supaya tidak dobel).
create or replace function public.shop_order_online_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid; ch text[]; v_name text; v_title text; v_body text;
begin
  select name, array_remove(coalesce(alert_channels, '{push}'), 'wa') into v_name, ch from public.shops where id = new.shop_id;
  v_title := left('🛍️ Pesanan baru #' || new.code, 120);
  v_body := left(coalesce(new.buyer_name, 'Pembeli') || ', ' || public.biz_rp(new.total) || ' di ' || v_name || '. Buka untuk memprosesnya.', 300);
  for u in
    select new.owner_id
    union
    select o.user_id from public.shop_operators o where o.shop_id = new.shop_id and 'kasir' = any (o.roles)
  loop
    insert into public.notifications (user_id, title, body, url) values (u, v_title, v_body, '/bisnis/pesanan/' || new.id);
    if cardinality(ch) > 0 then
      insert into public.biz_outbox (shop_id, user_id, title, body, url, channels) values (new.shop_id, u, v_title, v_body, '/bisnis/pesanan/' || new.id, ch);
    end if;
  end loop;
  return new;
exception when others then
  -- Pemberitahuan yang gagal tidak boleh membatalkan pesanannya.
  return new;
end $$;
revoke execute on function public.shop_order_online_notify() from public, anon, authenticated;
drop trigger if exists shop_order_online_notify on public.shop_orders;
create trigger shop_order_online_notify after insert on public.shop_orders
  for each row when (new.channel = 'online') execute function public.shop_order_online_notify();

notify pgrst, 'reload schema';
