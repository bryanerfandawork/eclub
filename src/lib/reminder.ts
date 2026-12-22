/**
 * Menu Pengingat (SQL 118): aturan murni, dipakai di server dan klien.
 * Pengingat = sesuatu yang harus dibayar/diurus sebelum tanggalnya. Utang & cicilan tetap di Tagihan & Piutang
 * (hanya ditampilkan di sini), janji berjam di Acara, membiasakan diri di Tantangan, kerja tim di Tugas Rutin.
 */
export type Every = "once" | "day" | "week" | "month" | "year";
export type Flow = "out" | "in" | "none";

export type Reminder = {
  id: string;
  title: string;
  emoji: string;
  category: string;
  amount: number | null;
  flow: Flow;
  every: Every;
  every_n: number;
  anchor_date: string;
  due_date: string;
  offsets: number[];
  remind_hour: number;
  snooze_until: string | null;
  status: "active" | "paused" | "done";
  pocket_id: string | null;
  fin_category: string | null;
  is_business: boolean;
  note: string | null;
  created_at: string;
};
export type ReminderLog = { id: string; reminder_id: string; due_date: string; action: "done" | "skip"; amount: number | null; recorded: boolean; proof_url: string | null; created_at: string };

export const CATEGORIES = [
  "Internet & pulsa",
  "Listrik & air",
  "Asuransi & BPJS",
  "Pajak",
  "Kendaraan",
  "Rumah & sewa",
  "Sekolah",
  "Aplikasi & langganan",
  "Dokumen",
  "Kesehatan",
  "Usaha",
  "Lainnya",
] as const;

export const EVERY_LABEL: Record<Every, string> = { once: "Sekali saja", day: "Harian", week: "Mingguan", month: "Bulanan", year: "Tahunan" };
const UNIT: Record<Every, string> = { once: "", day: "hari", week: "minggu", month: "bulan", year: "tahun" };
export const everyText = (every: Every, n: number) => (every === "once" || n <= 1 ? EVERY_LABEL[every] : `Tiap ${n} ${UNIT[every]}`);

export const OFFSETS = [30, 14, 7, 5, 3, 1, 0] as const;
export const offsetLabel = (n: number) => (n === 0 ? "Hari H" : `H-${n}`);
export const defaultOffsets = (every: Every): number[] => (every === "year" || every === "once" ? [30, 7, 3, 1, 0] : every === "month" ? [7, 5, 3, 1, 0] : every === "week" ? [1, 0] : [0]);

export type Template = { key: string; emoji: string; title: string; category: (typeof CATEGORIES)[number]; every: Every; n?: number; flow?: Flow; fin?: string; business?: boolean };
export const TEMPLATES: Template[] = [
  { key: "internet", emoji: "🌐", title: "Internet rumah", category: "Internet & pulsa", every: "month", fin: "pulsa" },
  { key: "pulsa", emoji: "📱", title: "Pulsa & kuota", category: "Internet & pulsa", every: "month", fin: "pulsa" },
  { key: "listrik", emoji: "⚡", title: "Listrik", category: "Listrik & air", every: "month", fin: "tagihan" },
  { key: "air", emoji: "🚰", title: "Air PDAM", category: "Listrik & air", every: "month", fin: "tagihan" },
  { key: "bpjs", emoji: "🏥", title: "BPJS Kesehatan", category: "Asuransi & BPJS", every: "month", fin: "asuransi" },
  { key: "asuransi", emoji: "🛡️", title: "Premi asuransi", category: "Asuransi & BPJS", every: "month", fin: "asuransi" },
  { key: "pkb", emoji: "🛵", title: "Pajak kendaraan", category: "Pajak", every: "year", fin: "kendaraan" },
  { key: "pbb", emoji: "🏠", title: "PBB rumah", category: "Pajak", every: "year", fin: "tagihan" },
  { key: "sim", emoji: "🪪", title: "Perpanjang SIM", category: "Dokumen", every: "year", n: 5, fin: "kendaraan" },
  { key: "stnk5", emoji: "🔖", title: "Ganti plat (STNK 5 tahun)", category: "Kendaraan", every: "year", n: 5, fin: "kendaraan" },
  { key: "servis", emoji: "🔧", title: "Servis kendaraan", category: "Kendaraan", every: "month", n: 3, fin: "kendaraan" },
  { key: "sewa", emoji: "🔑", title: "Sewa rumah / kos", category: "Rumah & sewa", every: "month", fin: "tagihan" },
  { key: "spp", emoji: "🎓", title: "SPP sekolah", category: "Sekolah", every: "month", fin: "pendidikan" },
  { key: "streaming", emoji: "📺", title: "Langganan aplikasi", category: "Aplikasi & langganan", every: "month", fin: "langganan" },
  { key: "domain", emoji: "🔗", title: "Perpanjang domain & hosting", category: "Usaha", every: "year", fin: "software", business: true },
  { key: "sewa_usaha", emoji: "🏪", title: "Sewa tempat usaha", category: "Usaha", every: "month", fin: "sewa", business: true },
  { key: "pajak_usaha", emoji: "🧾", title: "Pajak & izin usaha", category: "Usaha", every: "year", fin: "pajak", business: true },
  { key: "gajian", emoji: "👷", title: "Gajian karyawan", category: "Usaha", every: "month", flow: "none", business: true },
  { key: "tagih", emoji: "💰", title: "Tagih sewa / iuran masuk", category: "Lainnya", every: "month", flow: "in" },
];
export const templateOf = (key: string) => TEMPLATES.find((t) => t.key === key) ?? null;

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);
export const daysUntil = (today: string, d: string) => Math.round((ms(d) - ms(today)) / DAY);
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ms(s)) && iso(ms(s)) === s;

/** Ulangan ke-k dari tanggal pertama. Bulanan/tahunan memakai tanggal yang sama (31 Jan → 28 Feb → 31 Mar). */
function occurrence(anchor: string, every: Every, n: number, k: number): string {
  if (every === "day" || every === "week") return addDays(anchor, k * n * (every === "week" ? 7 : 1));
  const [y, m, d] = anchor.split("-").map(Number);
  const total = m - 1 + k * n * (every === "year" ? 12 : 1);
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return iso(Date.UTC(year, month, Math.min(d, last)));
}

/**
 * Jatuh tempo berikutnya setelah yang sekarang diselesaikan. null = tidak berulang.
 * Harian/mingguan yang lama terlewat langsung ke depan; bulanan/tahunan satu per satu (tiap tagihan tetap harus dibayar).
 */
export function nextAfter(r: Pick<Reminder, "anchor_date" | "due_date" | "every" | "every_n">, today: string): string | null {
  if (r.every === "once") return null;
  const short = r.every === "day" || r.every === "week";
  const after = short && addDays(today, -1) > r.due_date ? addDays(today, -1) : r.due_date;
  for (let k = 1; k < 20_000; k++) {
    const d = occurrence(r.anchor_date, r.every, Math.max(1, r.every_n), k);
    if (d > after) return d;
  }
  return null;
}

/**
 * Perlu diingatkan hari ini? `smart` = Plus/Pro AI: jadwal H-x, "ingatkan besok", dan diulang setelah lewat
 * (tiap hari selama sepekan, lalu sepekan sekali). Gratis: hanya pada hari H.
 */
export function shouldRemind(r: Pick<Reminder, "status" | "due_date" | "offsets" | "snooze_until">, today: string, smart: boolean): boolean {
  if (r.status !== "active") return false;
  const n = daysUntil(today, r.due_date);
  if (!smart) return n === 0;
  if (r.snooze_until) {
    if (today < r.snooze_until) return false;
    if (today === r.snooze_until) return true;
  }
  if (n > 0) return r.offsets.includes(n);
  return n === 0 || -n <= 7 || -n % 7 === 0;
}

export function dueText(today: string, due: string) {
  const n = daysUntil(today, due);
  if (n < 0) return { text: `Lewat ${-n} hari`, tone: "danger" as const };
  if (n === 0) return { text: "Hari ini", tone: "danger" as const };
  if (n === 1) return { text: "Besok", tone: "warn" as const };
  if (n <= 7) return { text: `${n} hari lagi`, tone: "warn" as const };
  return { text: new Date(ms(due)).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: n > 300 ? "numeric" : undefined, timeZone: "UTC" }), tone: "muted" as const };
}

/** Perkiraan biaya rutin per bulan (hanya uang keluar yang berulang dan nominalnya diisi). */
export function monthlyCost(list: Pick<Reminder, "status" | "flow" | "amount" | "every" | "every_n">[]) {
  const perMonth: Record<Every, number> = { once: 0, day: 30, week: 52 / 12, month: 1, year: 1 / 12 };
  return Math.round(list.reduce((s, r) => (r.status === "active" && r.flow === "out" && r.amount ? s + (r.amount * perMonth[r.every]) / Math.max(1, r.every_n) : s), 0));
}

/** Gratis: hanya pengingat paling lama dibuat (sejumlah `max`) yang aktif; sisanya dijeda, tidak dihapus. */
export function lockedIds(list: Pick<Reminder, "id" | "status" | "created_at">[], max: number | null): Set<string> {
  if (max === null) return new Set();
  const active = list.filter((r) => r.status === "active").sort((a, b) => a.created_at.localeCompare(b.created_at));
  return new Set(active.slice(max).map((r) => r.id));
}

export type Parsed = Partial<Pick<Reminder, "title" | "amount" | "every" | "every_n" | "category">> & { due?: string };

const MONTHS = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];

/** "ingatkan internet tiap tanggal 5 350rb" / "pajak motor 12 maret tiap tahun 250.000" (dipakai WhatsApp, tanpa AI). */
export function parseSentence(text: string, today: string): Parsed | null {
  let s = ` ${text.toLowerCase().replace(/^\s*ingat(kan)?\s*(saya|aku)?\s*[:\-]?/, "")} `;
  let amount: number | null = null;
  s = s.replace(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|jt|juta)\b|rp\.?\s*(\d+(?:\.\d{3})*)|\b(\d{1,3}(?:\.\d{3})+)\b/, (_m, a, u, rp, dot) => {
    amount = u ? Math.round(Number(String(a).replace(",", ".")) * (u.startsWith("j") ? 1_000_000 : 1_000)) : Number(String(rp ?? dot).replace(/\./g, ""));
    return " ";
  });
  let every: Every = "once";
  let every_n = 1;
  s = s.replace(/\b(?:tiap|setiap)\s+(\d+)\s+(hari|minggu|bulan|tahun)\b/, (_m, n, u) => {
    every = u === "hari" ? "day" : u === "minggu" ? "week" : u === "bulan" ? "month" : "year";
    every_n = Math.min(120, Number(n) || 1);
    return " ";
  });
  s = s.replace(/\b(?:(?:tiap|setiap)\s+(hari|minggu|bulan|tahun)|(harian|mingguan|bulanan|tahunan))\b/, (_m, a, b) => {
    const u = String(a ?? b);
    every = u.startsWith("hari") ? "day" : u.startsWith("minggu") ? "week" : u.startsWith("bulan") ? "month" : "year";
    return " ";
  });
  const [ty, tm, td] = today.split("-").map(Number);
  let due: string | undefined;
  s = s.replace(new RegExp(`\\b(?:(?:tiap|setiap)\\s+)?(?:tanggal|tgl)?\\s*(\\d{1,2})\\s+(${MONTHS.join("|")})(?:\\s+(\\d{4}))?\\b`), (_m, d, mon, y) => {
    const m = MONTHS.indexOf(mon) + 1;
    let year = y ? Number(y) : ty;
    if (!y && (m < tm || (m === tm && Number(d) < td))) year++;
    const v = `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (isDate(v)) due = v;
    return " ";
  });
  if (!due)
    s = s.replace(/\b(?:(?:tiap|setiap)\s+)?(?:tanggal|tgl)\s*(\d{1,2})\b/, (m0, d) => {
      const day = Number(d);
      if (day < 1 || day > 31) return m0;
      if (every === "once" && /tiap|setiap/.test(m0)) every = "month";
      // Bulan terdekat yang punya tanggal itu.
      for (let i = 0; i < 4; i++) {
        const t = new Date(Date.UTC(ty, tm - 1 + i, day));
        const v = t.toISOString().slice(0, 10);
        if (t.getUTCDate() === day && v >= today) {
          due = v;
          break;
        }
      }
      return " ";
    });
  s = s.replace(/\b(besok)\b/, () => ((due ??= addDays(today, 1)), " ")).replace(/\b(hari ini)\b/, () => ((due ??= today), " "));
  const title = s.replace(/\b(bayar|setiap|tiap|pada|untuk)\b/g, " ").replace(/[,.]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!title) return null;
  return { title: title[0].toUpperCase() + title.slice(1), amount, every, every_n, due };
}
