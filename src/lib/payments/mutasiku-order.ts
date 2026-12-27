import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailOrder } from "@/lib/email";
import { notifyCommission, notifyItemPaid, notifyOrderPaid } from "@/lib/whatsapp";
import { notifyPaidBell } from "@/lib/sub-server";
import { createPayment, eclubOrderId, paymentStatus } from "./mutasiku";

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

export type PayOrder = {
  id: string;
  title: string;
  base_amount: number;
  status: string;
  pay_ref?: string | null;
  pay_url?: string | null;
  pay_qr?: string | null;
  pay_amount?: number | null;
  pay_total?: number | null;
  pay_expires_at?: string | null;
};

/** Satu-satunya jalan kabar lunas (WA, email, lonceng, HP, komisi): QRIS otomatis, mutasi bank, dan tandai lunas oleh admin. */
export async function afterPaid(orderId: string) {
  const db = createAdminClient();
  await Promise.all([notifyOrderPaid(orderId), notifyCommission(orderId), notifyItemPaid(orderId), emailOrder(orderId, "paid"), db && notifyPaidBell(db, orderId)]);
}

/** Tandai lunas lewat fungsi SQL 058. Mengembalikan true bila baru saja lunas. */
export async function applyMutasikuPaid(orderId: string, ref: string, amount: number, raw: unknown) {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY belum diisi." };
  const { data, error } = await admin.rpc("apply_gateway_payment", { p_provider: "mutasiku", p_ref: ref, p_order: orderId, p_amount: Math.round(amount), p_raw: raw ?? {} });
  if (error) return { ok: false, error: error.message };
  if (data) await afterPaid(String(data));
  return { ok: true, paid: !!data };
}

/** QR masih bisa dipakai bila nominalnya sama dan belum lewat batas waktu. */
export const qrValid = (o: PayOrder) => !!o.pay_ref && o.pay_amount === o.base_amount && (!o.pay_expires_at || new Date(o.pay_expires_at).getTime() > Date.now() + 15_000);

/** Buat tagihan QRIS baru di Mutasiku untuk pesanan ini dan simpan di tabel orders. */
export async function createMutasikuQr(o: PayOrder): Promise<{ ok: true; order: PayOrder } | { ok: false; error: string }> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY belum diisi." };
  const r = await createPayment({
    amount: o.base_amount,
    orderId: eclubOrderId(o.id),
    description: `EClub · ${o.title}`.slice(0, 120),
    redirectUrl: `${SITE()}/pesanan/${o.id}`,
    metadata: { eclub_order: o.id },
  });
  if (!r.ok) return r;
  const p = r.data;
  const patch = {
    pay_ref: p.id,
    pay_url: p.paymentUrl ?? null,
    pay_qr: p.qrisImage ?? null,
    pay_amount: o.base_amount,
    pay_total: Number(p.totalAmount) || Number(p.amount) || o.base_amount,
    pay_expires_at: p.expiresAt ?? null,
  };
  const { error } = await admin.from("orders").update(patch).eq("id", o.id).eq("status", "pending");
  if (error) return { ok: false, error: /pay_ref|column/i.test(error.message) ? "Jalankan SQL 058 dulu." : error.message };
  return { ok: true, order: { ...o, ...patch } };
}

/** Tanya Mutasiku langsung: sudah dibayar belum? (cadangan bila webhook terlambat). */
export async function syncMutasikuOrder(o: PayOrder) {
  if (!o.pay_ref || o.status === "paid") return false;
  const s = await paymentStatus(o.pay_ref);
  if (!s.ok || String(s.data.status).toUpperCase() !== "COMPLETED") return false;
  const r = await applyMutasikuPaid(o.id, o.pay_ref, Number(s.data.amount) || o.pay_amount || 0, { source: "status-check", ...s.data });
  return !!(r.ok && r.paid);
}
