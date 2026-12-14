/** Tagihan & Piutang (SQL 037). Dipakai di server dan klien. Data disimpan di fin_assets. */
import type { Asset } from "./networth";

export const PARTIES = [
  { key: "bank", label: "Bank", emoji: "🏦" },
  { key: "leasing", label: "Leasing / KPR", emoji: "🏛️" },
  { key: "pinjol", label: "Aplikasi pinjaman", emoji: "📱" },
  { key: "paylater", label: "Paylater", emoji: "🛍️" },
  { key: "kartu_kredit", label: "Kartu kredit", emoji: "💳" },
  { key: "koperasi", label: "Koperasi", emoji: "🤝" },
  { key: "kantor", label: "Kantor", emoji: "🏢" },
  { key: "keluarga", label: "Keluarga", emoji: "👨‍👩‍👧" },
  { key: "teman", label: "Teman", emoji: "🧑‍🤝‍🧑" },
  { key: "lainnya", label: "Lainnya", emoji: "📝" },
] as const;
export type PartyKey = (typeof PARTIES)[number]["key"];
export const partyOf = (k?: string | null) => PARTIES.find((p) => p.key === k) ?? PARTIES[PARTIES.length - 1];
/** Sumber yang biasanya ada di "Saya meminjamkan". */
export const LEND_PARTIES: PartyKey[] = ["keluarga", "teman", "kantor", "koperasi", "lainnya"];
/** Jenis catatan utang (fin_assets.kind) menurut sumbernya. */
export const debtKindOf = (p: string) => (p === "kartu_kredit" || p === "paylater" ? "credit" : p === "bank" || p === "leasing" || p === "pinjol" || p === "koperasi" ? "loan" : "debt_other");
/** Bunga tinggi: sebaiknya dilunasi lebih dulu. */
export const HIGH_COST = new Set(["pinjol", "paylater", "kartu_kredit"]);

export type Debt = Asset & {
  party_type?: string | null;
  party_name?: string | null;
  party_wa?: string | null;
  principal?: number | null;
  installment?: number | null;
  tenor?: number | null;
  paid_count?: number;
  due_day?: number | null;
  start_date?: string | null;
};

export const isDebt = (a: Pick<Asset, "side">) => a.side === "debt";
export const isLent = (a: Pick<Asset, "kind">) => a.kind === "receivable";

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Jatuh tempo berikutnya (YYYY-MM-DD) mulai dari `today`, atau null. */
export function nextDue(d: Debt, today: string): string | null {
  if (d.status !== "active") return null;
  if (d.due_day) {
    if (d.tenor && (d.paid_count ?? 0) >= d.tenor) return null;
    const [y, m, day] = today.split("-").map(Number);
    const thisMonth = Math.min(d.due_day, lastDay(y, m));
    if (day <= thisMonth) return `${y}-${pad(m)}-${pad(thisMonth)}`;
    const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
    return `${ny}-${pad(nm)}-${pad(Math.min(d.due_day, lastDay(ny, nm)))}`;
  }
  return d.maturity_date ?? null;
}

/** Nominal yang ditagih pada jatuh tempo berikutnya. */
export const dueAmount = (d: Debt) => Math.min(d.value, d.installment || d.value);

/** Selisih hari antara dua tanggal YYYY-MM-DD. */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);

export function dueLabel(due: string | null, today: string) {
  if (!due) return null;
  const n = daysBetween(today, due);
  if (n < 0) return { text: `Lewat ${-n} hari`, tone: "danger" as const };
  if (n === 0) return { text: "Jatuh tempo hari ini", tone: "danger" as const };
  if (n === 1) return { text: "Jatuh tempo besok", tone: "warn" as const };
  if (n <= 7) return { text: `${n} hari lagi`, tone: "warn" as const };
  return { text: new Date(due + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" }), tone: "muted" as const };
}

/** Cicilan per bulan semua tagihan aktif (yang punya jadwal bulanan). */
export const monthlyInstallments = (list: Debt[]) => list.filter((d) => isDebt(d) && d.status === "active" && d.due_day).reduce((n, d) => n + dueAmount(d), 0);

/** Rasio cicilan terhadap penghasilan: aman ≤30%, waspada ≤40%, berat >40%. */
export function debtHealth(monthly: number, income: number) {
  if (!monthly) return null;
  if (!income) return { pct: null, tone: "muted" as const, text: "Isi penghasilan di Peta Income supaya EClub bisa menghitung apakah cicilan Anda masih aman." };
  const pct = Math.round((monthly / income) * 100);
  if (pct <= 30) return { pct, tone: "success" as const, text: "Masih aman. Batas sehat cicilan maksimal 30% dari penghasilan." };
  if (pct <= 40) return { pct, tone: "warn" as const, text: "Mulai berat. Hindari utang baru dan lunasi yang bunganya paling tinggi dulu." };
  return { pct, tone: "danger" as const, text: "Terlalu berat. Utamakan melunasi tagihan berbunga tinggi (pinjol, paylater, kartu kredit) sebelum menabung mimpi besar." };
}

/** Pesan WA sopan untuk mengingatkan piutang. */
export function remindText(d: Debt, myName: string) {
  const amt = `Rp${dueAmount(d).toLocaleString("id-ID")}`;
  return `Halo ${d.party_name || ""}, semoga sehat selalu 🙏 Saya ${myName}, mau mengingatkan pelan-pelan soal ${d.name} sebesar ${amt}. Kalau sudah ada rezekinya boleh dikabari ya. Terima kasih banyak.`;
}
