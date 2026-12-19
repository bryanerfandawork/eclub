import "server-only";
import { headers } from "next/headers";

/**
 * Batas permintaan per IP untuk form publik (audit keamanan 13 Des, item rendah).
 * Disimpan di memori server: murah dan tanpa database, tapi per instance (bukan global).
 * Lapis utama tetap Turnstile + batas di database (submit_inquiry 30/jam, kode member 3/hari).
 */
const hits = new Map<string, number[]>();

export const RATE_MSG = "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";

/** true = boleh lanjut. key = nama form, max = jumlah per jendela waktu (ms). */
export async function allowRequest(key: string, max: number, windowMs: number): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "?";
  const id = `${key}:${ip}`;
  const now = Date.now();
  const list = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(id, list);
    return false;
  }
  list.push(now);
  hits.set(id, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}
