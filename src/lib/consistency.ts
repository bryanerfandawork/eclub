/**
 * Hitungan konsisten yang RAMAH (bukan "hari berturut-turut" yang hangus karena bolos sehari).
 *
 * Dasar: membentuk kebiasaan rata-rata butuh 66 hari, dan bolos satu hari tidak merusaknya (studi Lally, UCL).
 * Yang merusak adalah rasa "sudah terlanjur gagal". Jadi:
 * - Target mingguan: 5 dari 7 hari terisi (Senin–Minggu, WIB).
 * - Setiap minggu ada 2 jatah libur. Hari bolos memakai jatah libur dan rangkaian TIDAK putus.
 * - Rangkaian baru putus kalau bolos lebih dari 2 hari dalam satu minggu yang sama.
 *
 * "Terisi" = ada salah satu: rencana dicentang selesai, kebiasaan dicentang, syukur ditulis,
 * transaksi dicatat, menandai "tidak ada transaksi", atau camilan Teman Tumbuh dari aktivitas lain (SQL 147).
 */

import type { Meals, SnackKey } from "./avatar";

export const WEEK_TARGET = 5;
export const WEEK_LIBUR = 2;
export const COMEBACK_DAYS = 3;
export const MAX_SHIELDS = 3;

export type Consistency = {
  /** Hari terisi dalam rangkaian ramah (hari libur tidak dihitung, tapi tidak memutus). */
  streak: number;
  /** Hari terisi minggu ini (Senin s.d. hari ini). */
  weekFilled: number;
  weekTarget: number;
  /** Sisa jatah libur minggu ini (0–2). */
  liburLeft: number;
  /** Minggu berturut-turut yang mencapai 5 dari 7 (minggu ini ikut dihitung bila sudah tercapai). */
  weeksConsistent: number;
  /** 7 titik Senin–Minggu minggu ini. */
  week: { date: string; filled: boolean; future: boolean; today: boolean }[];
  filledToday: boolean;
  /** Perisai api tersisa (0–3): +1 setiap minggu yang mencapai target, terpakai otomatis saat bolos melebihi jatah. */
  shields: number;
  /** Perisai yang terpakai minggu ini (untuk pesan "perisai menyelamatkan api Anda"). */
  shieldUsedThisWeek: number;
  /** Hari sejak terakhir mengisi (null = belum pernah mengisi). */
  daysAway: number | null;
  /** "Makanan" Teman Tumbuh hari ini: jenis laporan harian yang sudah diisi (lihat lib/avatar.ts). */
  feed?: { rencana: boolean; kebiasaan: boolean; syukur: boolean; uang: boolean };
  /** Camilan hari ini dari aktivitas lain (SQL 147). undefined = SQL belum dijalankan. */
  snacks?: SnackKey[];
  /** Makanan yang sudah disuapkan dan yang menunggu (SQL 166). undefined = SQL belum dijalankan. */
  meals?: Meals;
  /** Ringkasan 7 hari terakhir (Kartu Pekan Ini, game tahap 4). */
  week7?: Week7;
};

export type Week7 = {
  from: string;
  to: string;
  /** Rencana selesai, kebiasaan dicentang, catatan syukur (jumlah baris). */
  done: number;
  habits: number;
  syukur: number;
  /** Hari lapor uang, hari terisi, hari lengkap 4 laporan. */
  moneyDays: number;
  activeDays: number;
  fullDays: number;
  /** Poin dari laporan 7 hari (10 per jenis per hari, +20 hari lengkap). */
  points: number;
};

const DAY = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const toDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** 0 = Senin ... 6 = Minggu */
const weekdayMon = (d: string) => (new Date(toMs(d)).getUTCDay() + 6) % 7;
const mondayOf = (d: string) => toDate(toMs(d) - weekdayMon(d) * DAY);

export function computeConsistency(active: Iterable<string>, today: string): Consistency {
  const set = new Set(active);
  const filledToday = set.has(today);
  const sorted = [...set].filter((d) => d <= today).sort();
  const first = sorted[0] ?? null;
  const last = sorted[sorted.length - 1] ?? null;

  // Minggu ini.
  const mon = mondayOf(today);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = toDate(toMs(mon) + i * DAY);
    return { date, filled: set.has(date), future: date > today, today: date === today };
  });
  const weekFilled = week.filter((d) => d.filled).length;
  // Hari bolos minggu ini yang sudah lewat (hari ini belum dihitung bolos).
  const missedThisWeek = first ? week.filter((d) => d.date < today && !d.filled && d.date >= first).length : 0;
  const liburLeft = Math.max(0, WEEK_LIBUR - missedThisWeek);

  // Rangkaian ramah, dihitung maju dari hari pertama: bolos memakai jatah libur, lalu perisai, baru putus.
  // Hari ini yang belum terisi tidak dihitung bolos.
  let streak = 0;
  let shields = 0;
  let shieldUsedThisWeek = 0;
  if (first) {
    let wk = mondayOf(first);
    let misses = 0;
    let filledInWeek = 0;
    for (let ms = toMs(first); ms <= toMs(today); ms += DAY) {
      const d = toDate(ms);
      const thisWk = mondayOf(d);
      if (thisWk !== wk) {
        if (filledInWeek >= WEEK_TARGET) shields = Math.min(MAX_SHIELDS, shields + 1);
        wk = thisWk;
        misses = 0;
        filledInWeek = 0;
      }
      if (set.has(d)) {
        streak++;
        filledInWeek++;
        continue;
      }
      if (d === today) continue;
      misses++;
      if (misses <= WEEK_LIBUR) continue;
      if (shields > 0) {
        shields--;
        if (thisWk === mon) shieldUsedThisWeek++;
        continue;
      }
      streak = 0;
    }
  }

  // Minggu konsisten berturut-turut (minggu lalu ke belakang, + minggu ini bila sudah 5).
  let weeksConsistent = weekFilled >= WEEK_TARGET ? 1 : 0;
  if (first) {
    for (let wk = toMs(mon) - 7 * DAY; wk >= toMs(mondayOf(first)); wk -= 7 * DAY) {
      let n = 0;
      for (let i = 0; i < 7; i++) if (set.has(toDate(wk + i * DAY))) n++;
      if (n < WEEK_TARGET) break;
      weeksConsistent++;
    }
  }

  const daysAway = last ? Math.round((toMs(today) - toMs(last)) / DAY) : null;
  return { streak, weekFilled, weekTarget: WEEK_TARGET, liburLeft, weeksConsistent, week, filledToday, daysAway, shields, shieldUsedThisWeek };
}

/** Kalimat singkat status minggu ini, nada mengajak (bukan menyalahkan). */
export function weekLine(c: Consistency): string {
  if (c.weekFilled >= c.weekTarget) return `Target minggu ini tercapai (${c.weekFilled} dari 7 hari). Hebat!`;
  const need = c.weekTarget - c.weekFilled;
  const daysLeft = c.week.filter((d) => d.future || (d.today && !d.filled)).length;
  if (daysLeft < need) return `Minggu ini ${c.weekFilled} hari terisi. Setiap hari yang terisi tetap berarti, dan Senin nanti mulai lembar baru.`;
  return `Minggu ini ${c.weekFilled} dari ${c.weekTarget} hari. ${need} hari lagi menuju target.`;
}
