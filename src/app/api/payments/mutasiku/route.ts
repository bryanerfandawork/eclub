import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { orderFromRef, paymentStatus, verifyWebhook } from "@/lib/payments/mutasiku";
import { applyMutasikuPaid } from "@/lib/payments/mutasiku-order";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ok: true, provider: "mutasiku" });
}

type Hook = { type?: string; event?: string; data?: { paymentRequestId?: string; id?: string; orderId?: string; amount?: number | string; status?: string; metadata?: Record<string, unknown> } };

/**
 * Webhook Mutasiku. Hanya event "payment.completed" yang menandai lunas.
 * Aman berlapis: tanda tangan dicek, dan status tagihan dicek ulang langsung ke Mutasiku.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  let body: Hook;
  try {
    body = JSON.parse(raw) as Hook;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }
  const signed = verifyWebhook(raw, request.headers);
  const type = String(body.type ?? body.event ?? "");
  const d = body.data ?? {};
  const ref = String(d.paymentRequestId ?? d.id ?? "");

  // Catat waktu webhook terakhir (untuk kartu status di Admin > Paket). Tanpa data pembeli.
  const admin = createAdminClient();
  if (admin) await admin.from("app_settings").upsert({ key: "mutasiku_last_webhook", value: { at: new Date().toISOString(), type, signed } });

  if (type !== "payment.completed" || !ref) return NextResponse.json({ received: true, skipped: type || "unknown" });

  // Cek ulang ke Mutasiku: sumber kebenaran, jadi webhook palsu tidak bisa menandai lunas.
  const st = await paymentStatus(ref);
  let amount = Number(String(d.amount ?? "").replace(/[^\d.]/g, "")) || 0;
  let orderRef: unknown = d.metadata?.eclub_order ?? d.orderId;
  if (st.ok) {
    if (String(st.data.status).toUpperCase() !== "COMPLETED") return NextResponse.json({ received: true, skipped: "not completed" });
    amount = Number(st.data.amount) || amount;
    // Pakai nomor pesanan dari Mutasiku sendiri (terverifikasi), bukan dari isi webhook.
    orderRef = st.data.orderId ?? orderRef;
  } else if (!signed) {
    return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 401 });
  }

  let orderId = orderFromRef(String(orderRef ?? ""));
  if (!orderId && admin) {
    const { data } = await admin.from("orders").select("id").eq("pay_ref", ref).maybeSingle();
    orderId = (data?.id as string | undefined) ?? null;
  }
  if (!orderId) return NextResponse.json({ received: true, skipped: "order not found" });

  const r = await applyMutasikuPaid(orderId, ref, amount, body);
  return NextResponse.json({ received: true, ...r });
}
