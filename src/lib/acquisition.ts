/** Sumber pendaftar (UTM). Dipakai di browser (komponen UtmCapture) dan server. Tanpa data pribadi. */

export const UTM_FIRST = "eclub_utm_first";
export const UTM_LAST = "eclub_utm_last";
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;

export type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>> & { landing_page?: string; ts?: string };

/** Jawaban "Tahu EClub dari mana?" (kunci disimpan, label ditampilkan). */
export const HEARD_FROM: [string, string][] = [
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["threads", "Threads"],
  ["facebook", "Facebook"],
  ["youtube", "YouTube"],
  ["teman", "Teman atau keluarga"],
  ["komunitas_wa", "Komunitas WhatsApp"],
  ["google", "Google"],
  ["lainnya", "Lainnya"],
];
export const heardLabel = (k: string | null | undefined) => HEARD_FROM.find(([v]) => v === k)?.[1] ?? k ?? "";

/** Kupon per platform (SQL 060). Sumber UTM → kode kupon yang disarankan saat membayar. */
export const PLATFORM_COUPON: Record<string, string> = {
  instagram: "NEWECLUB-IG",
  tiktok: "NEWECLUB-TT",
  threads: "NEWECLUB-TH",
  facebook: "NEWECLUB-FB",
  youtube: "NEWECLUB-YT",
  whatsapp: "NEWECLUB-WA",
};

/** Sumber dari halaman asal (bila link dibuka tanpa UTM). */
export function sourceFromReferrer(ref: string): string | null {
  let host = "";
  try {
    host = new URL(ref).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (/(^|\.)instagram\.com$/.test(host)) return "instagram";
  if (/(^|\.)tiktok\.com$/.test(host)) return "tiktok";
  if (/(^|\.)threads\.(net|com)$/.test(host)) return "threads";
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return "facebook";
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return "youtube";
  if (/(^|\.)(wa\.me|whatsapp\.com)$/.test(host)) return "whatsapp";
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return "google";
  return null;
}

export function parseUtmCookie(v: string | undefined | null): Utm | null {
  if (!v) return null;
  try {
    const o = JSON.parse(decodeURIComponent(v));
    return o && typeof o === "object" && typeof o.utm_source === "string" ? (o as Utm) : null;
  } catch {
    return null;
  }
}

/** Isi untuk fungsi SQL acq_record dari dua cookie (+ jawaban opsional). */
export function acqPayload(first: Utm | null, last: Utm | null, heardFrom?: string | null) {
  const f = first ?? last;
  const p: Record<string, string> = {};
  if (f) {
    for (const k of UTM_KEYS) if (f[k]) p[`first_${k}`] = String(f[k]);
    if (f.landing_page) p.landing_page = f.landing_page;
    if (f.ts) p.first_seen_at = f.ts;
  }
  if (last) for (const k of UTM_KEYS) if (last[k]) p[`last_${k}`] = String(last[k]);
  if (heardFrom && HEARD_FROM.some(([v]) => v === heardFrom)) p.heard_from = heardFrom;
  return p;
}
