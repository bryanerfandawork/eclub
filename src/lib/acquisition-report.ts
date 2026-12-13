import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { heardLabel } from "./acquisition";

export type AcqRow = {
  row_type: "daftar" | "upgrade";
  signup_at: string;
  first_utm_source: string | null;
  first_utm_medium: string | null;
  first_utm_campaign: string | null;
  first_utm_content: string | null;
  last_utm_source: string | null;
  last_utm_medium?: string | null;
  last_utm_campaign?: string | null;
  last_utm_content?: string | null;
  landing_page?: string | null;
  heard_from: string | null;
  upgraded: boolean;
  paket: string | null;
  kupon: string | null;
  nominal: number | null;
  paid_at: string | null;
};

const PAKET: Record<string, string> = {
  plus_monthly: "Plus bulanan",
  plus_yearly: "Plus tahunan",
  plus_pro_monthly: "Pro AI bulanan",
  plus_pro_yearly: "Pro AI tahunan",
};
export const paketLabel = (p: string | null) => (p ? (PAKET[p] ?? p) : "");

/** Senin 00.00 WIB minggu yang berisi tanggal `ymd` (YYYY-MM-DD, WIB). Hasil: rentang [from, to) dalam ISO UTC. */
export function weekRange(ymd: string) {
  const d = new Date(ymd + "T00:00:00+07:00");
  const dow = (new Date(ymd + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = Senin
  const from = new Date(d.getTime() - dow * 86_400_000);
  const to = new Date(from.getTime() + 7 * 86_400_000);
  const day = (t: Date) => new Date(t.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
  return { from: from.toISOString(), to: to.toISOString(), start: day(from), end: day(new Date(to.getTime() - 1)) };
}

/** Minggu lalu (Senin–Minggu) dilihat dari hari ini WIB. */
export function lastWeekYmd() {
  return new Date(Date.now() + 7 * 3600e3 - 7 * 86_400_000).toISOString().slice(0, 10);
}

export async function loadAcqReport(sb: SupabaseClient, from: string, to: string) {
  // SQL 061: kolom lengkap (last_* + landing_page). Sebelum 061: fungsi lama dari SQL 060.
  let { data, error } = await sb.rpc("admin_acquisition_rows", { p_from: from, p_to: to });
  if (error) ({ data, error } = await sb.rpc("admin_acquisition_report", { p_from: from, p_to: to }));
  return { rows: (data ?? []) as AcqRow[], error: error?.message ?? null };
}

/** Waktu WIB "YYYY-MM-DD HH:MM". */
export const wib = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "");

/** Senin (WIB, YYYY-MM-DD) dari minggu tempat waktu ini jatuh. */
export function weekOf(iso: string | null) {
  return iso ? weekRange(new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10)).start : "";
}

export const CSV_HEADER = [
  "signup_at", "first_utm_source", "first_utm_medium", "first_utm_campaign", "first_utm_content",
  "last_utm_source", "last_utm_medium", "last_utm_campaign", "last_utm_content", "heard_from", "landing_page",
  "upgraded", "paket", "kupon", "nominal", "paid_at", "jenis", "minggu",
];

/**
 * CSV tanpa nama/email/HP. Waktu dalam WIB. Kolom tambahan di akhir: "jenis" (daftar / upgrade akun lama)
 * dan "minggu" (Senin minggu daftar, atau minggu bayar untuk baris upgrade).
 */
export function toCsv(rows: AcqRow[], bom = true) {
  const q = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    // Teks dari luar (mis. utm_*) yang diawali = + - @ bisa dibaca Excel/Sheets sebagai rumus: beri tanda kutip.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) =>
    [
      wib(r.signup_at), r.first_utm_source, r.first_utm_medium, r.first_utm_campaign, r.first_utm_content,
      r.last_utm_source, r.last_utm_medium, r.last_utm_campaign, r.last_utm_content, heardLabel(r.heard_from), r.landing_page,
      r.upgraded ? "ya" : "tidak", paketLabel(r.paket), r.kupon, r.nominal, wib(r.paid_at),
      r.row_type, weekOf(r.row_type === "upgrade" ? r.paid_at : r.signup_at),
    ].map(q).join(","),
  );
  return (bom ? "\uFEFF" : "") + [CSV_HEADER.join(","), ...lines].join("\n") + "\n";
}

/** Ringkasan per sumber (sumber pertama; bila kosong pakai jawaban "Tahu dari mana", lalu "langsung"). */
export function summarize(rows: AcqRow[]) {
  const m = new Map<string, { signups: number; upgrades: number; revenue: number }>();
  for (const r of rows) {
    const key = r.first_utm_source ?? (r.heard_from ? `(jawab) ${heardLabel(r.heard_from)}` : "langsung / tidak diketahui");
    const x = m.get(key) ?? { signups: 0, upgrades: 0, revenue: 0 };
    if (r.row_type === "daftar") x.signups++;
    if (r.upgraded && r.paid_at) {
      x.upgrades++;
      x.revenue += r.nominal ?? 0;
    }
    m.set(key, x);
  }
  return [...m.entries()].sort((a, b) => b[1].signups - a[1].signups || b[1].upgrades - a[1].upgrades);
}
