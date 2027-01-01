import meta from "./quran-meta.json";

/**
 * Al-Qur'an di EClub (Ridha, 26 Des 2026). Isi berkas ini aman untuk server dan HP.
 * Teks: public/quran/v1 (disusun dan diperiksa oleh scripts/quran/build.py). Jangan mengetik ulang ayat di kode.
 */
export const DATA_URL = "/quran/v1";
export const PAGES = 604;
export const SOURCES = [
  ["Teks Arab", "Mushaf Standar Indonesia, Lajnah Pentashihan Mushaf Al-Qur'an (LPMQ) Kementerian Agama RI, dari data quran.kemenag.go.id"],
  ["Arti dan catatan", "Al-Qur'an dan Terjemahannya, Kementerian Agama RI, edisi penyempurnaan 2019"],
  ["Tulisan Latin", "Pedoman transliterasi Kementerian Agama RI"],
  ["Huruf", "LPMQ Isep Misbah, Kementerian Agama RI"],
  ["Suara", "Rekaman qari per ayat dari Islamic Network"],
  ["Arti per kata", "Word By Word Quran oleh SadaqaWorks (lisensi MIT), dicocokkan dengan teks Kementerian Agama dan dirapikan oleh EClub"],
  ["Warna tajwid", "Quran Tajweed Annotations oleh quran.ws (lisensi CC BY 4.0), disesuaikan dengan tanda baca Kementerian Agama oleh EClub"],
] as const;

// ---------- Arti per kata dan warna tajwid (scripts/quran/kata_tajwid.py) ----------
/** kata.json: k[surat][ayat] = nomor arti di `d` untuk setiap kata. */
export type Kata = { d: string[]; k: number[][][] };
/** tajwid.json: [surat][ayat] = [awal, akhir, hukum, awal, akhir, hukum, ...], posisi huruf di teks Kemenag, hukum = urutan TAJWID. */
export type Tajwid = number[][][];
/** Urutannya dipakai di tajwid.json, jangan diubah. Warna: [kertas terang, kertas gelap]. */
export const TAJWID: { n: string; d: string; w: [string, string] }[] = [
  { n: "Ghunnah", d: "Nun atau mim bertasydid. Dengungnya ditahan sekitar 2 ketukan.", w: ["#c2560a", "#ff9d52"] },
  { n: "Qalqalah", d: "Huruf ba, jim, dal, tha, atau qaf yang mati. Bunyinya dipantulkan.", w: ["#1763c6", "#7db4ff"] },
  { n: "Ikhfa", d: "Nun mati, tanwin, atau mim mati dibaca samar sambil berdengung, sekitar 2 ketukan.", w: ["#14803c", "#6fd992"] },
  { n: "Iqlab", d: "Nun mati atau tanwin bertemu ba. Bunyinya berubah menjadi mim yang samar dan berdengung.", w: ["#0a7f86", "#5fd6dc"] },
  { n: "Idgham dengan dengung", d: "Bunyinya melebur ke huruf berikutnya sambil berdengung, sekitar 2 ketukan.", w: ["#b81f86", "#ff8fd2"] },
  { n: "Idgham tanpa dengung", d: "Nun mati atau tanwin bertemu lam atau ra. Bunyinya melebur, tidak berdengung.", w: ["#75706d", "#a9a19b"] },
  { n: "Mad jaiz", d: "Dibaca panjang 4 atau 5 ketukan. Hamzahnya ada di kata berikutnya.", w: ["#9a6b00", "#f0c24b"] },
  { n: "Mad wajib", d: "Dibaca panjang 4 atau 5 ketukan. Hamzahnya ada di kata yang sama.", w: ["#7434c0", "#c39bff"] },
  { n: "Mad lazim", d: "Dibaca panjang 6 ketukan.", w: ["#cf1f1f", "#ff7d76"] },
];
const HURUF = /[\u0621-\u063a\u0641-\u064a\u0671]/;
/**
 * Potongan kata [awal, akhir] di teks Kemenag. Tanda waqaf dan tanda rubu' ikut kata sebelumnya (di awal ayat: kata sesudahnya).
 * Harus sama dengan kata() di scripts/quran/kata_tajwid.py, karena kata.json memakai urutan ini.
 */
export function kataArab(t: string): [number, number][] {
  const out: [number, number][] = [];
  for (const m of t.matchAll(/[^ ]+/g)) {
    const o = out.at(-1);
    const [i, j] = [m.index, m.index + m[0].length];
    if (o && (!HURUF.test(m[0]) || !HURUF.test(t.slice(o[0], o[1])))) o[1] = j;
    else out.push([i, j]);
  }
  return out;
}
/** Arti per kata dan warna tajwid di paket Gratis: Al-Fatihah (halaman 1) dan juz 30 (halaman 582 sampai akhir). */
export const JUZ_30 = 582;
export const cobaVersi = (page: number) => page === 1 || page >= JUZ_30;

export type Surat = { n: string; ar: string; arti: string; c: number; k: string };
export const SURAT = meta.surat as Surat[];
const START = SURAT.reduce<number[]>((o, s) => [...o, o[o.length - 1] + s.c], [0]);
export const AYAT = START[114];
/** Nomor urut ayat 1 sampai 6236. */
export const nomor = (s: number, a: number) => START[s - 1] + a;
export function ayatKe(g: number): [number, number] {
  let s = 1;
  while (s < 114 && START[s] < g) s++;
  return [s, g - START[s - 1]];
}
const PAGE = (meta.halaman as [number, number][]).map(([s, a]) => nomor(s, a));
const JUZ = (meta.juz as [number, number][]).map(([s, a]) => nomor(s, a));
const last = (list: number[], g: number) => {
  let lo = 0;
  let hi = list.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (list[m] <= g) lo = m;
    else hi = m - 1;
  }
  return lo + 1;
};
export const pageOf = (s: number, a: number) => last(PAGE, nomor(s, a));
export const juzOf = (s: number, a: number) => last(JUZ, nomor(s, a));
export const juzStart = (j: number) => ayatKe(JUZ[j - 1]);
/** Ayat pertama dan terakhir satu halaman, sebagai nomor urut. */
export const pageRange = (p: number): [number, number] => [PAGE[p - 1], p < PAGES ? PAGE[p] - 1 : AYAT];
export const pageStart = (p: number) => ayatKe(PAGE[p - 1]);
export const validAyat = (s: unknown, a: unknown) => Number.isInteger(s) && Number.isInteger(a) && Number(s) >= 1 && Number(s) <= 114 && Number(a) >= 1 && Number(a) <= SURAT[Number(s) - 1].c;
export const namaAyat = (s: number, a: number) => `${SURAT[s - 1].n} ayat ${a}`;
export const POPULER = [36, 18, 67, 56, 55, 112];

/** "yaasiin", "al baqoroh", "arrohman": ejaan apa pun tetap ketemu. */
export const polos = (t: string) =>
  t.toLowerCase().replace(/[^a-z]/g, "").replace(/^(al|an|ar|as|asy|ash|at|az|ad|adh)(?=[a-z]{3})/, "").replace(/sy|sh|ts/g, "s").replace(/dz|dh|zh|z/g, "d").replace(/kh|q/g, "k").replace(/th/g, "t").replace(/gh/g, "g").replace(/o/g, "a").replace(/e/g, "i").replace(/(.)\1+/g, "$1");
/** Nama lain yang biasa dipakai di Indonesia. */
const ALIAS: Record<number, string[]> = { 9: ["baraah"], 17: ["bani israil"], 23: ["mukminun"], 40: ["mukmin"], 76: ["dahr"], 94: ["insyirah", "alam nasyrah"], 111: ["masad"] };
export function cariSurat(q: string): number[] {
  const all = SURAT.map((_, i) => i + 1);
  const n = Number(q.trim());
  if (n) return n >= 1 && n <= 114 ? [n] : [];
  const p = polos(q);
  if (!p) return all;
  const arti = q.toLowerCase().trim();
  const cocok = (n: string) => n.includes(p) || (n.length >= 4 && p.includes(n));
  // Yang namanya paling pas tampil paling atas: "an nas" = An-Nas dulu, bukan Asy-Syarh (alam nasyrah).
  const huruf = q.toLowerCase().replace(/[^a-z]/g, "");
  const nilai = (i: number) => {
    const n = SURAT[i - 1].n;
    const m = polos(n);
    return n.toLowerCase().replace(/[^a-z]/g, "") === huruf ? 0 : m === p || ALIAS[i]?.some((x) => polos(x) === p) ? 1 : m.startsWith(p) ? 2 : m.includes(p) ? 3 : 4;
  };
  return all.filter((i) => cocok(polos(SURAT[i - 1].n)) || ALIAS[i]?.some((x) => cocok(polos(x))) || SURAT[i - 1].arti.toLowerCase().includes(arti)).sort((x, y) => nilai(x) - nilai(y) || x - y);
}

// ---------- Catatan membaca ----------
export type Pos = { s: number; a: number; at: string };
/** Surat yang dibaca di luar bacaan rutin. k = surat yang dipilih, s dan a = sampai mana. */
export type Lain = Pos & { k: number };
export const LAIN_MAKS = 12;
export type Log = { id: string; day: string; start: string; end: string; f: [number, number]; t: [number, number]; p: number[]; m: boolean; /** Belum sampai ke akun. */ n?: boolean };
export type Mark = { s: number; a: number; note: string | null; at: string };
export type QData = {
  /** Pemilik catatan di HP ini. Kosong = belum pernah tersambung. */
  uid: string;
  /** Tempat bacaan rutin: ikut maju selama membaca rutin, atau dipasang sendiri. Surat lain tidak pernah mengubahnya. */
  stop: Pos | null;
  /** Tempat terakhir dibuka, rutin maupun bukan. */
  last: Pos | null;
  lain: Lain[];
  goal: number;
  finish: string | null;
  paused: string | null;
  prefsAt: string;
  round: number;
  read: number[];
  khatam: number;
  marks: Mark[];
  /** Ayat tersimpan yang dihapus tetapi belum sampai ke akun. */
  gone: { k: string; at: string }[];
  logs: Log[];
};
export const EMPTY: QData = { uid: "", stop: null, last: null, lain: [], goal: 1, finish: null, paused: null, prefsAt: "", round: 1, read: [], khatam: 0, marks: [], gone: [], logs: [] };
/** Jatah paket. marks null = tanpa batas. */
export type QLimits = { full: boolean; marks: number | null };

export const keyOf = (x: { s: number; a: number }) => `${x.s}:${x.a}`;
const newest = <T extends { at: string }>(a: T | null, b: T | null) => (!a ? b : !b ? a : b.at > a.at ? b : a);
/** Satu catatan per surat, yang terbaru di atas. */
export function gabungLain(a: Lain[], b: Lain[]): Lain[] {
  const m = new Map(a.map((x) => [x.k, x]));
  for (const x of b) if ((m.get(x.k)?.at ?? "") <= x.at) m.set(x.k, x);
  return [...m.values()].sort((x, y) => y.at.localeCompare(x.at)).slice(0, LAIN_MAKS);
}
const uniq = (a: number[]) => [...new Set(a)].sort((x, y) => x - y);

/** Gabungkan catatan akun dan catatan HP. Yang lebih baru dipakai, halaman yang sudah dibaca tidak pernah hilang. */
export function gabung(acc: QData, hp: QData): QData {
  const prefs = hp.prefsAt > acc.prefsAt ? hp : acc;
  const marks = new Map(acc.marks.map((m) => [keyOf(m), m]));
  for (const m of hp.marks) marks.set(keyOf(m), newest(marks.get(keyOf(m)) ?? null, m)!);
  for (const g of hp.gone) if ((marks.get(g.k)?.at ?? "") <= g.at) marks.delete(g.k);
  const logs = new Map(acc.logs.map((l) => [l.id, l]));
  for (const l of hp.logs) {
    const x = logs.get(l.id);
    logs.set(l.id, !x || l.end > x.end ? { ...l, p: uniq([...(x?.p ?? []), ...l.p]) } : x);
  }
  return {
    uid: acc.uid || hp.uid,
    stop: newest(acc.stop, hp.stop),
    last: newest(acc.last, hp.last),
    lain: gabungLain(acc.lain, hp.lain),
    goal: prefs.goal,
    finish: prefs.finish,
    paused: prefs.paused,
    prefsAt: prefs.prefsAt,
    round: Math.max(acc.round, hp.round),
    read: hp.round > acc.round ? hp.read : hp.round < acc.round ? acc.read : uniq([...acc.read, ...hp.read]),
    khatam: Math.max(acc.khatam, hp.khatam),
    marks: [...marks.values()].sort((a, b) => nomor(a.s, a.a) - nomor(b.s, b.a)),
    gone: hp.gone,
    logs: [...logs.values()].sort((a, b) => b.end.localeCompare(a.end)),
  };
}

export const pagesOn = (logs: Log[], day: string) => new Set(logs.filter((l) => l.day === day).flatMap((l) => l.p)).size;
/** Tempat bacaan rutin. Catatan lama yang belum punya tanda memakai tempat terakhir dibuka. */
export const resumeAt = (d: Pick<QData, "stop" | "last">): Pos => d.stop ?? d.last ?? { s: 1, a: 1, at: "" };
export const started = (d: Pick<QData, "stop" | "last" | "read">) => !!(d.stop || d.last || d.read.length);
/** Target hari ini. Dengan rencana khatam: sisa halaman dibagi sisa hari, jadi menyesuaikan sendiri tanpa menumpuk utang. */
export function targetOf(d: Pick<QData, "goal" | "finish" | "read" | "logs">, day: string): number {
  if (!d.finish || d.finish < day) return d.goal;
  // Hanya halaman bacaan rutin yang mengurangi sisa khatam, jadi surat lain hari ini tidak ikut dihitung.
  const read = new Set(d.read);
  const readToday = new Set(d.logs.filter((l) => l.day === day).flatMap((l) => l.p.filter((p) => read.has(p)))).size;
  const days = Math.round((Date.parse(d.finish) - Date.parse(day)) / 86_400_000) + 1;
  return Math.max(1, Math.ceil((PAGES - d.read.length + readToday) / days));
}
/** Membuka tempat tertentu tanpa mengubah bacaan rutin. Bacaan rutin dibuka lewat /quran saja. */
export const url = (p: { s: number; a: number; k?: number }) => `/quran?s=${p.s}&a=${p.a}${p.k ? `&k=${p.k}` : ""}`;
