-- EClub tahap 58: bayar otomatis lewat Mutasiku (QRIS).
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan berulang.

-- 1. Simpan tagihan Mutasiku di setiap pesanan (QR, link bayar, batas waktu).
alter table public.orders add column if not exists pay_ref text;          -- id tagihan di Mutasiku
alter table public.orders add column if not exists pay_url text;          -- halaman bayar Mutasiku
alter table public.orders add column if not exists pay_qr text;           -- gambar QRIS
alter table public.orders add column if not exists pay_amount integer;    -- harga yang ditagihkan
alter table public.orders add column if not exists pay_total integer;     -- yang harus dibayar pembeli
alter table public.orders add column if not exists pay_expires_at timestamptz;
create index if not exists orders_pay_ref_idx on public.orders (pay_ref) where pay_ref is not null;

-- 2. Menandai lunas dari Mutasiku. Pesanan dicari dari id-nya (bukan dari nominal),
--    jadi tidak bisa tertukar. Tidak diproses dua kali (payment_events unik per tagihan).
create or replace function public.apply_gateway_payment(p_provider text, p_ref text, p_order uuid, p_amount integer, p_raw jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
begin
  if auth.role() <> 'service_role' then raise exception 'Akses ditolak'; end if;
  select * into o from public.orders where id = p_order;
  if not found then return null; end if;
  begin
    insert into public.payment_events (provider, ref, amount, order_id, raw) values (p_provider, p_ref, p_amount, o.id, p_raw);
  exception when unique_violation then
    return null; -- sudah pernah diproses
  end;
  if o.status = 'paid' then return null; end if;
  -- Nominal yang dibayar minimal harga pesanan (setelah kupon).
  if coalesce(p_amount, 0) < o.base_amount then return null; end if;
  perform public.fulfill_order(o.id, p_provider, p_ref);
  return o.id;
end;
$$;
revoke execute on function public.apply_gateway_payment from public, anon, authenticated;
grant execute on function public.apply_gateway_payment to service_role;
