/**
 * Istirahat malam bersama Teman Tumbuh (Ridha, 1 Jan 2027). Menyatu dengan "Tutup hari ini" (lib/feed-plan.ts), bukan cara kedua menutup hari.
 * Hitungan murni, dipakai di server dan browser. Tidak ada yang disimpan di database: "sedang dibangunkan" hanya diingat HP ini.
 */
import { CLOSE_HOUR } from "./feed-plan";
import { hourJakarta } from "./avatar";
import { todayJakarta } from "./format";

/** Lewat tengah malam masih dianggap malam sampai jam ini (WIB). Sesudahnya banyak yang bangun untuk tahajud atau mulai bekerja. */
export const REST_UNTIL = 3;
/** Alamat yang membuka layar istirahat di Taman. */
export const REST_HREF = "/dashboard?istirahat=1";
/** Membuka layar istirahat dari komponen lain di Taman. */
export const REST_EVENT = "eclub:istirahat";

/** Malam yang sedang berjalan, ditandai tanggal harinya. null = belum waktunya istirahat. */
export function nightOf(hour: number, day: string, before: string): { night: string; late: boolean } | null {
  if (hour >= CLOSE_HOUR) return { night: day, late: false };
  if (hour < REST_UNTIL) return { night: before, late: true };
  return null;
}
export const nightNow = () => nightOf(hourJakarta(), todayJakarta(), todayJakarta(-1));

export type RestRow = { id: string; title: string; time?: string; note?: string };
export type RestInfo = {
  night: string;
  /** Sudah lewat tengah malam: harinya sudah berganti, jadi tidak ada yang ditutup atau dibuka lagi. */
  late: boolean;
  closed: boolean;
  /** Boleh ditutup sekarang. false = SQL 176 belum jalan atau sudah lewat tengah malam. */
  can: boolean;
  /** Hari yang menunggu setelah bangun. */
  day: string;
  habits: RestRow[];
  agenda: RestRow[];
  /** Hasil hari ini untuk mimpi utama. */
  closer?: string;
};

/** Ingatan HP ini: malam mana yang dibangunkan, kapan terakhir diingatkan, dan sudah berapa kali. */
export type Woke = { night: string; at: number; n: number };
const KEY = "eclub_istirahat";
export const REMIND_EVERY = 30 * 60_000;
export const REMIND_MAX = 3;

export function readWoke(night: string): Woke | null {
  try {
    const w = JSON.parse(localStorage.getItem(KEY) || "null") as Woke | null;
    return w?.night === night ? w : null;
  } catch {
    return null;
  }
}
export function writeWoke(w: Woke | null) {
  try {
    if (w) localStorage.setItem(KEY, JSON.stringify(w));
    else localStorage.removeItem(KEY);
  } catch {}
}
/** Waktunya mengingatkan lagi dengan lembut? */
export const remindDue = (w: Woke | null, now: number) => !!w && w.n < REMIND_MAX && now - w.at >= REMIND_EVERY;
