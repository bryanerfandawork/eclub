import { WAKTU_KEYS, deedOf, type Waktu } from "./deeds";
import { chainOf, readingOf, rib, type OwnItem, setTitle } from "./ikhtiar";
import type { HajatKey } from "./hajat";

/**
 * Amalanku (SQL 149): daftar harian doa dan amalan pilihan member.
 * Bedanya dengan Tantangan: Tantangan punya lama dan target, Amalanku daftar harian yang ringan.
 * Bila Tantangan atau Kebiasaan yang sama sudah berjalan, centangnya satu untuk keduanya.
 */
export type AmalanItem = { id: string; set_key: string; waktu: Waktu; target: number | null; hajat: HajatKey | null; dream_id: string | null };
/** Sumber centang selain Amalanku sendiri. */
export type Dari = { t: "tantangan"; id: string; kind: "check" | "number" | "slots"; target: number; value: number } | { t: "kebiasaan"; id: string } | { t: "quran" } | null;
export type AmalanRow = AmalanItem & { /** Bagian yang sudah dicentang hari ini. "x" = amalan satu centang. */ slots: string[]; dari: Dari; /** Hari berjadwal terdekat. null = tidak ada dalam setahun. */ next: string | null; dream: string | null };
export type AmalankuState = {
  /** false = SQL 149 belum dijalankan. */
  ready: boolean;
  day: string;
  rows: AmalanRow[];
  /** Hari yang ada amalannya, 7 atau 30 hari terakhir. */
  days: { day: string; on: boolean }[];
  /** null = tanpa batas. */
  limit: number | null;
};
export type NewAmalan = { key: string; w: Waktu; n?: number; hajat?: HajatKey; dream?: string };

export const partsOf = (key: string) => (key.startsWith("a:") ? deedOf(key)?.parts : undefined);
export const isRowDone = (r: { set_key: string; slots: string[] }) => {
  const p = partsOf(r.set_key);
  return p ? p.every((x) => r.slots.includes(x.k)) : r.slots.length > 0;
};
export const emojiOf = (key: string) => (key.startsWith("a:") ? (deedOf(key)?.emoji ?? "🌿") : key.startsWith("c:") ? "📿" : key.startsWith("i:") ? "✍️" : "🤲");
/** "100x", "2 rakaat", "4 bacaan". */
export function jumlahOf(key: string, n?: number | null, own: OwnItem[] = []): string {
  const k = key.slice(2);
  if (key.startsWith("a:")) return deedOf(key)?.short ?? "";
  if (key.startsWith("c:")) return chainOf(k)?.sub ?? "";
  if (key.startsWith("i:")) return `${rib(n ?? own.find((x) => x.id === k)?.target ?? 1)}x`;
  return `${rib(n ?? readingOf(k)?.n ?? 1)}x`;
}
/** Amalan yang dijadwalkan hari ini, urut dari waktu paling awal. */
export const rowsToday = (rows: AmalanRow[], day: string) => rows.filter((r) => r.next === day).sort((a, b) => WAKTU_KEYS.indexOf(a.waktu) - WAKTU_KEYS.indexOf(b.waktu));
/** Hanya saat perlu, jadi tidak dihitung kurang. */
export const isSantai = (key: string) => key.startsWith("a:") && !!deedOf(key)?.santai;
export const countToday = (rows: AmalanRow[], day: string) => {
  const l = rowsToday(rows, day).filter((r) => !isSantai(r.set_key) || isRowDone(r));
  return { done: l.filter(isRowDone).length, total: l.length, next: l.find((r) => !isRowDone(r)) };
};
/** Tantangan yang isinya sama dengan amalan ini. */
export const sameTpl = (tpl: string | undefined, other: string | null) => !!tpl && (tpl === other || (tpl === "sholat5" && other === "jamaah"));
export const titleFor = (key: string, own: OwnItem[] = []) => setTitle(key, own) ?? "";
