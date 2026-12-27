/**
 * Satu-satunya tempat membaca keadaan langganan (dipakai Paket, Profil, Hari ini, halaman beli, dan semua pengingat).
 * Aturan masa aktif (SQL 146): perpanjang = ditambahkan di belakang; Pro AI berjalan dulu, sisa Plus sesudahnya.
 */
export type SubRow = { plan: string | null; plan_expires_at: string | null; pro_until?: string | null; trial_ends_at?: string | null };
export type SubTier = "plus" | "pro";

const DAY = 86_400_000;
export const SUB_NAME: Record<SubTier, string> = { plus: "Plus", pro: "Pro AI" };
export const SUB_HREF: Record<SubTier, string> = { plus: "/beli/plus", pro: "/beli/pro" };

const ymd = (iso: string | number) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
/** Selisih hari kalender WIB (0 = hari ini, -1 = kemarin). */
export const wibDays = (iso: string, now = Date.now()) => Math.round((Date.parse(`${ymd(iso)}T00:00:00Z`) - Date.parse(`${ymd(now)}T00:00:00Z`)) / DAY);
/** "Minggu, 3 Januari 2027" (WIB). */
export const subDate = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
/** Tahun 2099 = diberi admin tanpa batas waktu. */
const forever = (iso: string | null | undefined) => !iso || iso >= "2090";

export type EndEvent = {
  tier: SubTier;
  trial: boolean;
  at: string;
  /** Pro AI selesai tapi masih punya sisa Plus. until null = tanpa batas waktu. */
  then: { until: string | null } | null;
};

/** Titik-titik berakhirnya langganan: Pro AI lebih dulu, lalu Plus bila masih ada sisanya. */
export function endEvents(p: SubRow): EndEvent[] {
  if (p.plan !== "plus") return [];
  const plan = forever(p.plan_expires_at) ? null : p.plan_expires_at!;
  if (plan && p.trial_ends_at === p.plan_expires_at) return [{ tier: "plus", trial: true, at: plan, then: null }];
  const out: EndEvent[] = [];
  if (p.pro_until && !forever(p.pro_until)) {
    const tail = !plan || Date.parse(plan) - Date.parse(p.pro_until) >= DAY;
    const at = plan && Date.parse(plan) < Date.parse(p.pro_until) ? plan : p.pro_until;
    out.push({ tier: "pro", trial: false, at, then: tail ? { until: plan } : null });
    if (!tail) return out;
  } else if (p.pro_until) return []; // Pro AI tanpa batas waktu
  if (plan) out.push({ tier: "plus", trial: false, at: plan, then: null });
  return out;
}

export type Sub = {
  tier: "free" | SubTier;
  trial: boolean;
  /** Akhir paket yang sedang berjalan. null = tanpa batas waktu (atau Gratis). */
  endsAt: string | null;
  daysLeft: number | null;
  then: { until: string | null } | null;
  /** Diisi bila langganan (bukan trial) sudah berakhir. */
  ended: { tier: SubTier; at: string; days: number } | null;
};

export const FREE_SUB: Sub = { tier: "free", trial: false, endsAt: null, daysLeft: null, then: null, ended: null };

export function subState(p: SubRow | null | undefined, now = Date.now()): Sub {
  if (!p || p.plan !== "plus") return FREE_SUB;
  const ev = endEvents(p);
  const active = !p.plan_expires_at || Date.parse(p.plan_expires_at) > now;
  if (!active) {
    const last = ev.at(-1);
    if (!last || last.trial) return FREE_SUB;
    return { ...FREE_SUB, ended: { tier: last.tier, at: last.at, days: Math.max(0, -wibDays(last.at, now)) } };
  }
  const pro = !!p.pro_until && Date.parse(p.pro_until) > now;
  const cur = ev.find((e) => e.tier === (pro ? "pro" : "plus"));
  return {
    tier: pro ? "pro" : "plus",
    trial: !!cur?.trial,
    endsAt: cur?.at ?? null,
    daysLeft: cur ? Math.max(0, wibDays(cur.at, now)) : null,
    then: cur?.then ?? null,
    ended: null,
  };
}

/** "Pro AI aktif sampai Rabu, 3 Februari 2027, lalu lanjut Plus sampai ..." untuk keterangan sesudah bayar. */
export function subUntilText(s: Sub): string {
  if (s.tier === "free") return "";
  if (!s.endsAt) return `${SUB_NAME[s.tier]} aktif tanpa batas waktu`;
  return `${SUB_NAME[s.tier]} aktif sampai ${subDate(s.endsAt)}${s.then ? (s.then.until ? `, lalu lanjut Plus sampai ${subDate(s.then.until)}` : ", lalu lanjut Plus") : ""}`;
}

/** Isi pengingat untuk semua jalur (lonceng, HP, email, WhatsApp). days: 7, 3, 1, 0, atau -1 (berakhir kemarin). */
export function subMessage(e: EndEvent, days: number, opts: { coupon?: string; retentionMonths?: number | null } = {}) {
  const n = SUB_NAME[e.tier];
  const url = SUB_HREF[e.tier];
  const when = days <= 0 ? "hari ini" : days === 1 ? "besok" : `${days} hari lagi`;
  const old = opts.retentionMonths ? ` Tanpa langganan, catatan lebih dari ${opts.retentionMonths} bulan akan dihapus (backup manual tetap gratis).` : "";
  const coupon = opts.coupon ?? "";
  if (e.trial) {
    return days < 0
      ? { title: "Trial Plus Anda sudah selesai", body: `Data Anda tetap aman. Fitur Plus terkunci lagi, dan bisa dibuka kapan saja.${coupon}`, url, cta: "Lanjutkan Plus" }
      : { title: `Trial Plus berakhir ${when}`, body: `Berlaku sampai ${subDate(e.at)}. Lanjutkan Plus supaya semua fitur tetap terbuka. Sisa hari trial tetap dihitung.${coupon}`, url, cta: "Lanjutkan Plus" };
  }
  if (e.then) {
    const rest = e.then.until ? `sampai ${subDate(e.then.until)}` : "tanpa batas waktu";
    return days < 0
      ? { title: "Pro AI Anda sudah berakhir", body: `Anda sekarang member Plus ${rest}, jadi semua fitur Plus tetap terbuka. Mau asisten AI lagi? Aktifkan Pro AI, sisa Plus Anda tidak hangus.${coupon}`, url, cta: "Aktifkan Pro AI lagi" }
      : { title: `Pro AI Anda berakhir ${when}`, body: `Pro AI aktif sampai ${subDate(e.at)}. Setelah itu Anda otomatis lanjut Plus ${rest}. Perpanjang Pro AI supaya asisten AI tetap menemani, sisa Plus Anda tidak hangus.${coupon}`, url, cta: "Perpanjang Pro AI" };
  }
  if (days < 0) return { title: `${n} Anda sudah berakhir`, body: `Data Anda tetap aman, tapi ${e.tier === "pro" ? "asisten AI dan fitur Plus" : "fitur Plus"} sedang terkunci. Aktifkan lagi, semuanya langsung terbuka seperti semula.${old}${coupon}`, url, cta: `Aktifkan ${n} lagi` };
  return {
    title: `${n} Anda berakhir ${when}`,
    body: `${n} aktif sampai ${subDate(e.at)}. Perpanjang sekarang, sisa harinya tidak hilang: masa baru ditambahkan di belakangnya.${e.tier === "pro" ? " Mau lebih hemat? Anda juga bisa lanjut dengan Plus." : ""}${old}${coupon}`,
    url,
    cta: `Perpanjang ${n}`,
  };
}
