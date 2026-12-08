import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Mutasiku (mutasiku.co.id): membuat tagihan QRIS dan memberi tahu saat lunas.
 * Ibarat kasir otomatis: EClub minta "buatkan QR untuk pesanan X senilai Rp...",
 * pembeli scan, lalu Mutasiku mengetuk pintu EClub (webhook) bahwa uang sudah masuk.
 *
 * Kunci rahasia disimpan di Vercel (tidak pernah di kode):
 * - MUTASIKU_API_KEY        wajib. Dashboard Mutasiku > Integrasi > API Keys.
 * - MUTASIKU_WEBHOOK_SECRET disarankan. Dashboard Mutasiku > Integrasi > Webhooks.
 * - MUTASIKU_ACCOUNT_ID     opsional. Kosong = otomatis pakai akun merchant pertama (mis. ShopeePay Merchant).
 *                           Isi "GATEWAY" bila memakai Payment Gateway Mutasiku (harus disetujui Mutasiku dulu).
 * - MUTASIKU_TYPE           opsional. Default QRIS-DYNAMIC untuk akun sendiri; kosong untuk GATEWAY (pembeli pilih metode).
 */

const BASE = "https://mutasiku.co.id/api/v1";
/** Penyedia yang bisa membuat QRIS dinamis (dokumentasi Mutasiku > Payments). */
const QRIS_PROVIDERS = ["SHOPEE-PAY-MERCHANT", "GOPAY-MERCHANT", "GRAB-MERCHANT", "DANA-BISNIS"];

export const mutasikuKey = () => process.env.MUTASIKU_API_KEY?.trim() || "";
export const mutasikuReady = () => mutasikuKey().length > 0;

type Res<T> = { ok: true; data: T } | { ok: false; error: string };

async function call<T>(path: string, init?: RequestInit): Promise<Res<T>> {
  const key = mutasikuKey();
  if (!key) return { ok: false, error: "MUTASIKU_API_KEY belum diisi di Vercel." };
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { "x-api-key": key, "content-type": "application/json", accept: "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => null)) as { status?: string; data?: T; error?: string; message?: string } | null;
    if (!res.ok || !json || json.status === "error") {
      const msg = json?.error || json?.message || `HTTP ${res.status}`;
      return { ok: false, error: res.status === 401 ? "API key Mutasiku salah atau sudah dihapus." : msg };
    }
    return { ok: true, data: json.data as T };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menghubungi Mutasiku." };
  }
}

export type MutasikuAccount = { id: string; name?: string; phoneNumber?: string; isActive?: boolean; lastSync?: string | null; provider?: { code?: string; name?: string } };

export async function listAccounts() {
  return call<MutasikuAccount[]>("/accounts?limit=50");
}

/** Akun tujuan: dari env, atau otomatis akun merchant QRIS pertama. */
let cachedAccount: { id: string; at: number } | null = null;
export async function targetAccount(): Promise<Res<{ id: string; label: string; gateway: boolean }>> {
  const env = process.env.MUTASIKU_ACCOUNT_ID?.trim();
  if (env) return { ok: true, data: { id: env, label: env === "GATEWAY" ? "Payment Gateway Mutasiku" : env, gateway: env.toUpperCase() === "GATEWAY" } };
  if (cachedAccount && Date.now() - cachedAccount.at < 10 * 60_000) return { ok: true, data: { id: cachedAccount.id, label: cachedAccount.id, gateway: false } };
  const r = await listAccounts();
  if (!r.ok) return r;
  const list = Array.isArray(r.data) ? r.data : [];
  const pick = list.find((a) => QRIS_PROVIDERS.includes(String(a.provider?.code ?? "").toUpperCase()) && a.isActive !== false) ?? list.find((a) => QRIS_PROVIDERS.includes(String(a.provider?.code ?? "").toUpperCase()));
  if (!pick) return { ok: false, error: "Belum ada akun merchant QRIS (mis. ShopeePay Merchant) di Mutasiku." };
  cachedAccount = { id: pick.id, at: Date.now() };
  return { ok: true, data: { id: pick.id, label: `${pick.provider?.name ?? pick.provider?.code ?? "Akun"} ${pick.phoneNumber ?? pick.name ?? ""}`.trim(), gateway: false } };
}

export type MutasikuPayment = {
  id: string;
  amount: number;
  uniqueCode?: number | null;
  totalAmount?: number | null;
  expiresAt?: string | null;
  paymentUrl?: string | null;
  qrisImage?: string | null;
  type?: string | null;
};

export async function createPayment(input: { amount: number; orderId: string; description: string; redirectUrl: string; metadata: Record<string, string> }): Promise<Res<MutasikuPayment>> {
  const acc = await targetAccount();
  if (!acc.ok) return acc;
  const envType = process.env.MUTASIKU_TYPE?.trim();
  const type = envType ? envType : acc.data.gateway ? undefined : "QRIS-DYNAMIC";
  return call<MutasikuPayment>("/payments", {
    method: "POST",
    body: JSON.stringify({ amount: input.amount, walletAccountId: acc.data.id, orderId: input.orderId, description: input.description, redirectUrl: input.redirectUrl, metadata: input.metadata, ...(type ? { type } : {}) }),
  });
}

export type MutasikuStatus = { id: string; amount: number; totalAmount?: number; status: "PENDING" | "COMPLETED" | "EXPIRED" | "FAILED" | string; orderId?: string; paidAt?: string | null; expiresAt?: string | null };

export async function paymentStatus(id: string) {
  return call<MutasikuStatus>(`/payments/status/${encodeURIComponent(id)}`);
}

/**
 * Cek tanda tangan webhook: HMAC-SHA256 (hex) dari isi "data" dengan secret webhook,
 * di header X-Webhook-Signature. Dicoba juga terhadap body utuh untuk berjaga-jaga.
 */
export function verifyWebhook(raw: string, headers: Headers): boolean {
  const secret = process.env.MUTASIKU_WEBHOOK_SECRET?.trim();
  const sig = (headers.get("x-webhook-signature") ?? "").trim().toLowerCase();
  if (!secret || !sig) return false;
  const candidates: string[] = [raw];
  try {
    const parsed = JSON.parse(raw) as { data?: unknown };
    if (parsed && typeof parsed === "object" && "data" in parsed) candidates.unshift(JSON.stringify(parsed.data));
  } catch {
    /* body bukan JSON */
  }
  const b = Buffer.from(sig);
  return candidates.some((msg) => {
    const a = Buffer.from(createHmac("sha256", secret).update(msg).digest("hex"));
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

/** orderId yang dikirim ke Mutasiku: "<uuid pesanan>-<urutan>" supaya QR baru tidak bentrok. */
export const eclubOrderId = (orderId: string) => `${orderId}-${Date.now().toString(36)}`;
export const orderFromRef = (ref: string | null | undefined) => {
  const m = String(ref ?? "").match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return m ? m[0].toLowerCase() : null;
};

/** Apakah halaman pesanan memakai QRIS otomatis Mutasiku (mode dipilih di Admin > Paket + kunci terisi)? */
export const payAuto = (settings: Record<string, unknown>) => String(settings.payment_mode ?? "manual") === "mutasiku" && mutasikuReady();
/** Kalimat cara bayar yang dipakai di landing, FAQ, dan halaman beli supaya selalu sama. */
export const payCopy = (settings: Record<string, unknown>) =>
  payAuto(settings)
    ? "Bayar dengan scan QRIS dari aplikasi bank atau e-wallet apa pun (GoPay, OVO, DANA, ShopeePay, m-banking). Paket aktif otomatis dalam hitungan detik, tanpa kirim bukti transfer."
    : "Lewat QRIS atau transfer bank. Setelah pembayaran dikonfirmasi admin, paket langsung aktif di akun Anda.";

/** Versi untuk server tanpa sesi (WA, email, cron): baca mode bayar langsung dari app_settings. */
export async function payAutoFor(admin: { from: (t: string) => any }): Promise<boolean> { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!mutasikuReady()) return false;
  const { data } = await admin.from("app_settings").select("value").eq("key", "payment_mode").maybeSingle();
  return String(data?.value ?? "") === "mutasiku";
}
