import { PAIRS, PATHS, type PathKey } from "./data";

/** wins = jumlah kali dipilih (0–7). natural & practice = skala 0–10 untuk grafik. */
export type JalurResult = {
  v: 1;
  wins: Record<PathKey, number>;
  natural: Record<PathKey, number>;
  practice: Record<PathKey, number>;
  /** Urutan jalur dari yang paling dipilih. */
  rank: PathKey[];
  /** 0–1. Koefisien konsistensi Kendall: 1 = tidak ada jawaban yang saling bertentangan. */
  consistency: number;
};
export type JalurAnswers = { picks: number[]; often: number[] };

/** picks[i] = 0 (kiri) / 1 (kanan) untuk PAIRS[i]; often[i] = 1–5 untuk PATHS[i]. */
export function validJalur(raw: unknown): JalurAnswers | null {
  const r = raw as Partial<JalurAnswers> | null;
  const ok = (xs: unknown, n: number, lo: number, hi: number) => Array.isArray(xs) && xs.length === n && xs.every((x) => Number.isInteger(x) && x >= lo && x <= hi);
  if (!r || !ok(r.picks, PAIRS.length, 0, 1) || !ok(r.often, PATHS.length, 1, 5)) return null;
  return { picks: [...r.picks!], often: [...r.often!] };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function scoreJalur({ picks, often }: JalurAnswers): JalurResult {
  const map = (f: (k: PathKey, i: number) => number) => Object.fromEntries(PATHS.map((k, i) => [k, f(k, i)])) as Record<PathKey, number>;
  const wins = map(() => 0);
  const beat = new Set<string>();
  PAIRS.forEach((p, i) => {
    const [w, l] = picks[i] === 0 ? [p.a, p.b] : [p.b, p.a];
    wins[w]++;
    beat.add(`${w}>${l}`);
  });
  const practice = map((_, i) => round1(((often[i] - 1) / 4) * 10));
  // Nilai sama: lihat siapa menang di antara yang seri, lalu yang lebih sering dikerjakan, lalu urutan tetap.
  const among = (k: PathKey) => PATHS.filter((o) => o !== k && wins[o] === wins[k] && beat.has(`${k}>${o}`)).length;
  const rank = [...PATHS].sort((a, b) => wins[b] - wins[a] || among(b) - among(a) || practice[b] - practice[a] || PATHS.indexOf(a) - PATHS.indexOf(b));
  // Jumlah "lingkaran" (A > B, B > C, C > A). Untuk 8 pilihan paling banyak 20.
  const n = PATHS.length;
  const circular = (n * (n - 1) * (2 * n - 1)) / 12 - PATHS.reduce((s, k) => s + wins[k] ** 2, 0) / 2;
  const max = (n ** 3 - 4 * n) / 24;
  return { v: 1, wins, natural: map((k) => round1((wins[k] / (n - 1)) * 10)), practice, rank, consistency: Math.round((1 - circular / max) * 100) / 100 };
}

/** Seberapa jelas hasilnya, dalam bahasa sederhana. */
export function clarity(r: JalurResult): { label: string; text: string } {
  if (r.consistency < 0.5) return { label: "Masih bercampur", text: "Beberapa jawaban Anda saling berlawanan. Bisa jadi minat Anda memang luas, atau tadi menjawab terburu-buru. Baca hasil ini sebagai petunjuk awal." };
  if (r.wins[r.rank[0]] - r.wins[r.rank[1]] >= 1 && r.consistency >= 0.75) return { label: "Jelas", text: "Jawaban Anda searah dan urutan jalurnya terlihat tegas." };
  return { label: "Cukup jelas", text: "Jawaban Anda cukup searah. Beberapa jalur nilainya berdekatan, jadi perhatikan dua atau tiga teratas, bukan hanya satu." };
}

/** Selisih antara yang disukai dan yang sehari-hari dikerjakan. */
export function gaps(r: JalurResult): { unused: PathKey[]; draining: PathKey[] } {
  return {
    unused: r.rank.slice(0, 3).filter((k) => r.practice[k] <= 2.5),
    draining: r.rank.slice(-3).filter((k) => r.practice[k] >= 7.5),
  };
}
