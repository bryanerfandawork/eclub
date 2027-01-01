import type { FoodKey, Meals } from "./avatar";

/**
 * Makanan Tumbu baru siap setelah SEMUA yang dijadwalkan hari itu selesai (Ridha, 1 Jan 2027: "semua makanan itu harus selesai dulu
 * di masing-masing baru bisa suapi"). Satu aturan untuk 4 makanan: ada yang sudah dikerjakan, dan tidak ada jadwal hari itu yang tersisa.
 * Yang terlambat dari hari lain ditampilkan, tetapi tidak menahan makanan hari ini.
 * Poin, api, dan Misi tetap memakai "4 laporan" (getConsistency), tidak ikut aturan ini.
 */
/**
 * Cara mencentang satu baris dari Taman (Ridha, 1 Jan 2027: ketuk tulisannya = tercentang). Kosong = baris ini dibuka, tidak dicentang
 * (syukur dan uang harus ditulis, yang menunggu ACC tidak bisa dibatalkan). Yang mencatat tetap aksi fitur aslinya (actions/feed.ts).
 */
export type Tick = {
  t: "rencana" | "kebiasaan" | "tantangan" | "amalan" | "tugas" | "poin";
  /** Yang terjadi saat diketuk, bila bukan sekadar tercentang. */
  hint?: string;
  /** Ketukan membuka isian (laporan selesai atau bukti), belum langsung tercentang. */
  opens?: boolean;
  /** Dikerjakan beberapa kali sehari, misalnya sholat 5 waktu: bisa dicentang satu per satu. */
  parts?: { k: string; t: string }[];
  on?: string[];
  /** Angka yang sudah tercatat (tantangan berisi angka). */
  value?: number;
};
export type PlanItem = { id: string; title: string; done: boolean; href: string; tick?: Tick; /** Keterangan kecil, misalnya nama aktivitas atau "2/5". */ note?: string };
export type FoodPlan = {
  items: PlanItem[];
  done: number;
  total: number;
  /** Semua jadwal selesai dan ada yang dikerjakan. */
  ready: boolean;
  /** Terlambat dari hari lain: boleh dikerjakan, tidak wajib hari ini. */
  late: PlanItem[];
};
export type FeedPlan = Record<FoodKey, FoodPlan>;
export type PlannedMeals = { meals?: Meals; plan: FeedPlan | null };

/** Berlaku mulai hari ini. Makanan dari hari sebelumnya memakai aturan lama. */
export const PLAN_FROM = "2027-01-01";
/** Jurnal Syukur punya 3 isian. */
export const SYUKUR_N = 3;

export function planOf(items: PlanItem[], reported: boolean, late: PlanItem[] = []): FoodPlan {
  const done = items.filter((i) => i.done).length;
  // Yang belum selesai di atas.
  return { items: [...items.filter((i) => !i.done), ...items.filter((i) => i.done)], done, total: items.length, ready: reported && done > 0 && done === items.length, late: late.slice(0, 5) };
}
export const pctOf = (p: FoodPlan) => (p.total ? Math.round((p.done / p.total) * 100) : 0);
