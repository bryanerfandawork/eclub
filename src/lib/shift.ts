export type ShiftPlan = { id: string; name: string; start_time: string; end_time: string; days: number[]; note: string | null; people: { user_id: string; duty: string | null }[] };
export type RosterRow = { plan_id: string; day: string; user_id: string; duty: string | null; name: string };
export type PayMethod = { id: string; name: string; kind: PayKind; pocket_id: string | null; info: string | null; active: boolean; sort: number };
export type PayKind = "cash" | "qris" | "transfer" | "ewallet" | "card" | "other";
/** Desain dan tulisan nota, diatur pemilik. Kosong = bawaan. */
export type NotaStyle = {
  footer?: string;
  info?: string;
  logo?: boolean;
  logo_size?: "s" | "m" | "l";
  /** clean = latar logo dihapus saat dicetak; full = dicetak apa adanya. */
  logo_look?: "clean" | "full";
  style?: "rapi" | "tegas" | "polos";
  name_size?: "l" | "m";
  /** Nama, slogan, dan alamat khusus nota. */
  name?: string;
  tagline?: string;
  address?: string;
  show_address?: boolean;
  show_wa?: boolean;
  show_cashier?: boolean;
  show_buyer?: boolean;
};
export type PosSettings = NotaStyle & { require_shift?: boolean; /** Tenggang waktu mulai shift, menit (SQL 158). */ shift_grace?: number; paper?: 58 | 80 };
export type ShiftStats = {
  orders: number;
  sales: number;
  methods: { name: string; kind: PayKind; amount: number; n: number }[];
  unpaid: number;
  cash: number;
  cash_in: number;
  cash_out: number;
  cash_drop: number;
  expected: number | null;
  diff?: number | null;
  stock_buy: number;
  stock_fix: number;
  tasks: { id: string; ws: string; title: string; /** Menunggu ACC (SQL 154). */ wait?: boolean }[];
};
export type Shift = {
  id: string;
  shop_id: string;
  user_id: string | null;
  user_name: string;
  plan_id: string | null;
  plan_name: string;
  duty: string | null;
  work_date: string;
  plan_start: string | null;
  plan_end: string | null;
  started_at: string;
  ended_at: string | null;
  end_reason: "self" | "owner" | "auto" | null;
  /** Kapan tombol Selesai ditekan. Bisa sesudah ended_at bila jam selesainya dipilih sendiri (SQL 184). */
  closed_at?: string | null;
  late_min: number;
  opening_cash: number | null;
  expected_cash: number | null;
  counted_cash: number | null;
  settled_at: string | null;
  /** Lokasi kerja saat mulai, mis. "Toko Pusat · 20 m" (SQL 182). */
  place?: string | null;
  note: string | null;
  summary: ShiftStats | null;
};
export type ShiftCash = { id: string; kind: "in" | "out" | "drop"; amount: number; note: string; tx_id: string | null; created_at: string };
export type MyShiftDay = { plan: string; day: string; duty: string | null; starts: string; ends: string; done: boolean };
export type MyShiftShop = { id: string; name: string; mine: boolean; kasir: boolean; today: string; last_cash: number | null; plans: { id: string; name: string; start: string; end: string; note: string | null }[]; mine_days: MyShiftDay[] };
export type MyShift = { running: (Shift & { shop_name: string }) | null; shops: MyShiftShop[] };

/** Tenggang waktu bawaan (menit), sama dengan shop_shift_grace di SQL 158. */
export const GRACE_DEFAULT = 10;
export const PAY_KINDS: { key: PayKind; label: string; emoji: string }[] = [
  { key: "cash", label: "Tunai", emoji: "💵" },
  { key: "qris", label: "QRIS", emoji: "🔳" },
  { key: "transfer", label: "Transfer bank", emoji: "🏦" },
  { key: "ewallet", label: "E-wallet", emoji: "📱" },
  { key: "card", label: "Kartu debit/kredit", emoji: "💳" },
  { key: "other", label: "Lainnya", emoji: "🧾" },
];
export const payEmoji = (k?: string | null) => PAY_KINDS.find((x) => x.key === k)?.emoji ?? "🧾";
export const DAY_LABEL = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export const CASH_LABEL = { in: "Tambah uang laci", out: "Dipakai belanja", drop: "Disetor" } as const;

export const hm = (t: string) => t.slice(0, 5).replace(":", ".");
export const clockAt = (iso: string, tz = "Asia/Jakarta") => new Date(iso).toLocaleTimeString("id-ID", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).replace(":", ".");
export const durText = (from: string, to?: string | null) => {
  const m = Math.max(0, Math.round((Date.parse(to ?? new Date().toISOString()) - Date.parse(from)) / 60_000));
  return m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} menit` : ""}`;
};
/** Jam selesai dipilih sendiri: shift baru ditutup lama setelah orangnya pulang. */
export const closedLate = (s: Pick<Shift, "ended_at" | "closed_at" | "end_reason">) => !!s.ended_at && !!s.closed_at && s.end_reason !== "auto" && Date.parse(s.closed_at) - Date.parse(s.ended_at) > 5 * 60_000;
/** Jadwalnya sudah lewat minimal `min` menit, tapi shiftnya belum ditutup. */
export const overdue = (s: Pick<Shift, "ended_at" | "plan_end" | "started_at">, min = 0) => !s.ended_at && !!s.plan_end && Date.now() >= Math.max(Date.parse(s.plan_end), Date.parse(s.started_at) + 3600_000) + min * 60_000;
/** "19:05" menjadi waktu terakhir yang jamnya segitu, sebelum sekarang. */
export const lastClock = (time: string, tz = "Asia/Jakarta") => {
  const now = new Date();
  const [h, m] = now.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).split(":").map(Number);
  const [a, b] = time.split(":").map(Number);
  const back = (h * 60 + m - a * 60 - b + 1440) % 1440;
  return back ? new Date(Math.floor(now.getTime() / 60_000) * 60_000 - back * 60_000).toISOString() : now.toISOString();
};
/** Hari dalam kata: "Setiap hari", "Sen–Jum", atau daftar harinya. */
export const daysText = (d: number[]) => {
  const s = [...d].sort((a, b) => a - b);
  if (s.length === 7) return "Setiap hari";
  if (s.length > 2 && s.every((x, i) => i === 0 || x === s[i - 1] + 1)) return `${DAY_LABEL[s[0] - 1]}–${DAY_LABEL[s[s.length - 1] - 1]}`;
  return s.map((x) => DAY_LABEL[x - 1]).join(", ");
};
/** Selisih uang laci dalam kata. */
export const diffText = (d: number | null | undefined) => (d == null ? "Belum dihitung" : d === 0 ? "Pas" : `${d < 0 ? "Kurang" : "Lebih"} Rp${Math.abs(d).toLocaleString("id-ID")}`);
export const diffTone = (d: number | null | undefined) => (d == null ? "text-muted" : d === 0 ? "text-success" : d < 0 ? "text-danger" : "text-brand");
/** "terlambat 12 menit" / "terlambat 1 jam 5 menit". 0 = tepat waktu atau masih dalam tenggang (SQL 158). */
export const lateText = (min: number) => (min < 1 ? "" : `terlambat ${min < 60 ? `${min} menit` : `${Math.floor(min / 60)} jam${min % 60 ? ` ${min % 60} menit` : ""}`}`);
