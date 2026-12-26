import type { ChallengeCat, Faith as ChallengeFaith } from "./challenge";
import { ISLAM, ISLAM_CHAINS, ISLAM_CLOSINGS } from "./ikhtiar-islam";
import { LAIN, LAIN_CHAINS, LAIN_CLOSINGS } from "./ikhtiar-lain";
import type { PrayerKey } from "./prayer";

/**
 * Ikhtiar Langit (Ridha, 26 Des 2026): dzikir, shalawat, dan doa dengan penghitung yang bisa dijeda,
 * pengingat waktu sholat, dan bacaan setara untuk agama lain. Satu tempat dengan game Doa & Afirmasi (/amalan).
 * - Agama adalah data pribadi: tidak pernah tampil ke anggota lain atau tim. Masuk data member (Super Admin) hanya bila
 *   membernya mengizinkan, dan "belum memilih" tidak pernah dianggap Islam (Ridha, 26 Des 2026, SQL 142).
 * - Istilah agama tidak boleh tercampur: semua kata yang berbeda per agama ada di WORDS.
 * - Ibadah tidak pernah masuk Linimasa atau Papan Juara. Tidak ada kata "gagal".
 */
export type Faith = "islam" | "kristen" | "katolik" | "hindu" | "buddha" | "konghucu" | "umum";
export const FAITHS: Record<Faith, string> = { islam: "Islam", kristen: "Kristen", katolik: "Katolik", hindu: "Hindu", buddha: "Buddha", konghucu: "Khonghucu", umum: "Umum (tanpa agama)" };
export const FAITH_KEYS = Object.keys(FAITHS) as Faith[];
export const isFaith = (v: unknown): v is Faith => typeof v === "string" && v in FAITHS;
/** Tantangan menggabungkan Kristen & Katolik. "Umum" tidak punya padanan. */
export const challengeFaith = (f: Faith): ChallengeFaith | null => (f === "umum" ? null : f === "katolik" ? "kristen" : f);

/** Kata-kata yang mengikuti agama yang dipilih. beads = penghitungnya bergambar butir tasbih / japamala. */
export type Words = { beads: boolean; /** Emoji di notifikasi. */ icon: string; desc: string; remind: string; own: string; ownEx: string; search: string; teacher: string | null };
export const WORDS: Record<Faith, Words> = {
  islam: { beads: true, icon: "🤲", desc: "Dzikir, doa, dan afirmasi", remind: "Pengingat doa, dzikir, dan afirmasi", own: "Tulis doa atau wirid dari gurumu", ownEx: "Ya Fattah, Ya Razzaq", search: "nariyah, utang, tidur", teacher: "guru agamamu" },
  kristen: { beads: false, icon: "🙏", desc: "Doa, ayat Alkitab, dan afirmasi", remind: "Pengingat doa, ayat, dan afirmasi", own: "Tulis doa atau ayat pilihanmu", ownEx: "Doa untuk keluargaku", search: "bapa kami, syukur, keluarga", teacher: "pendetamu" },
  katolik: { beads: false, icon: "🙏", desc: "Doa, Rosario, dan afirmasi", remind: "Pengingat doa, Rosario, dan afirmasi", own: "Tulis doa atau novena pilihanmu", ownEx: "Novena untuk keluargaku", search: "salam maria, kerja, keluarga", teacher: "pastormu" },
  hindu: { beads: true, icon: "🙏", desc: "Doa, japa, dan afirmasi", remind: "Pengingat doa, japa, dan afirmasi", own: "Tulis doa atau mantram pilihanmu", ownEx: "Japa pagi", search: "gayatri, bekerja, makan", teacher: "pembimbing agamamu" },
  buddha: { beads: true, icon: "🙏", desc: "Paritta, doa, dan afirmasi", remind: "Pengingat paritta, doa, dan afirmasi", own: "Tulis paritta atau doa pilihanmu", ownEx: "Metta untuk keluargaku", search: "metta, tisarana, keluarga", teacher: "pembimbing Dhamma-mu" },
  konghucu: { beads: false, icon: "🙏", desc: "Doa, sembahyang, dan afirmasi", remind: "Pengingat doa, sembahyang, dan afirmasi", own: "Tulis doa atau ayat pilihanmu", ownEx: "Doa untuk leluhur dan keluarga", search: "syukur, sembahyang, mimpi", teacher: "rohaniwanmu" },
  umum: { beads: false, icon: "🌱", desc: "Kalimat baik, latihan napas, dan afirmasi", remind: "Pengingat latihan tenang dan afirmasi", own: "Tulis kalimat baik pilihanmu", ownEx: "Aku siap menjalani hari ini", search: "napas, syukur, mimpi", teacher: null },
};

export type SourceKind = "quran" | "hadis" | "ulama" | "kitab" | "tradisi" | "eclub";
export const SOURCE_LABEL: Record<SourceKind, string> = { quran: "Al-Qur'an", hadis: "Hadis", ulama: "Amalan ulama", kitab: "Kitab & buku agama", tradisi: "Tradisi doa", eclub: "Susunan EClub" };

export type Cat = "doa" | "dzikir" | "shalawat" | "pagi" | "harian" | "mimpi";
const CAT_LABEL: Record<Cat, string> = { doa: "🙏 Doa utama", dzikir: "📿 Dzikir", shalawat: "🌙 Shalawat", pagi: "🌅 Pagi & petang", harian: "🏠 Doa harian", mimpi: "🎯 Untuk mimpi" };

export type Reading = {
  key: string;
  cat: Cat;
  /** Judul. Kosong = memakai bacaan latinnya. */
  name?: string;
  ar?: string;
  latin: string;
  arti?: string;
  /** Jumlah yang disarankan. */
  n: number;
  opts?: number[];
  /** true = sumbernya tidak menentukan jumlah, angka hanya saran supaya mudah dimulai. */
  bebas?: boolean;
  when: string;
  src: string;
  kind: SourceKind;
  note?: string;
  /** Penghitungnya terbuka untuk akun Gratis. */
  free?: boolean;
};
export type Chain = { key: string; title: string; sub: string; src: string; when: string; steps: [string, number][]; /** Dibaca sesudah sholat wajib, dicatat per waktu sholat. */ sholat?: boolean; free?: boolean };
export type Closing = { ar?: string; arti: string; src: string };

export const readingsOf = (f: Faith): Reading[] => (f === "islam" ? ISLAM : LAIN[f]);
export const chainsOf = (f: Faith): Chain[] => (f === "islam" ? ISLAM_CHAINS : LAIN_CHAINS[f]);
export const closingsOf = (f: Faith): Closing[] => (f === "islam" ? ISLAM_CLOSINGS : LAIN_CLOSINGS[f]);
export const catsOf = (f: Faith): { key: Cat; label: string }[] => (Object.keys(CAT_LABEL) as Cat[]).filter((c) => readingsOf(f).some((r) => r.cat === c)).map((key) => ({ key, label: f === "umum" ? { harian: "🌿 Latihan harian", mimpi: "🎯 Untuk mimpi" }[key as "harian" | "mimpi"] : f === "buddha" && key === "doa" ? "🙏 Paritta utama" : CAT_LABEL[key] }));

const ALL = new Map<string, Reading>([...ISLAM, ...Object.values(LAIN).flat()].map((r) => [r.key, r]));
const ALL_CHAINS = new Map<string, Chain>([...ISLAM_CHAINS, ...Object.values(LAIN_CHAINS).flat()].map((c) => [c.key, c]));
const ISLAM_KEYS = new Set(ISLAM.map((r) => r.key));
export const readingOf = (key: string) => ALL.get(key);
export const chainOf = (key: string) => ALL_CHAINS.get(key);
export const titleOf = (r: Reading) => r.name ?? r.latin;

/** Bacaan buatan sendiri (tabel ikhtiar_items). */
export type OwnItem = { id: string; title: string; body: string | null; target: number; /** Agama saat bacaan ini ditulis. undefined = SQL 142 belum dijalankan. */ faith?: Faith };
/** Satu langkah hitungan: k = bacaan, n = target, c = sudah dibaca. */
export type Step = { k: string; n: number; c: number };
export type Session = { id: string; set_key: string; slot: PrayerKey | ""; day: string; steps: Step[]; status: "open" | "done" | "dropped"; updated_at: string };
export type IkhtiarReminder = { id: string; set_key: string; title: string; times: string[]; enabled: boolean };

export const MAX_COUNT = 100_000;
export const sum = (s: Step[], f: "n" | "c") => s.reduce((t, x) => t + x[f], 0);
export const rib = (n: number) => n.toLocaleString("id-ID");

/** Judul satu set dari kuncinya. null = sudah tidak ada (bacaan sendiri yang dihapus). */
export function setTitle(key: string, own: OwnItem[] = []): string | null {
  if (key === "afirmasi") return "Afirmasi";
  if (key === "quran") return "Baca Al-Qur'an";
  const k = key.slice(2);
  if (key.startsWith("c:")) return chainOf(k)?.title ?? null;
  if (key.startsWith("r:")) return ALL.has(k) ? titleOf(ALL.get(k)!) : null;
  return own.find((i) => i.id === k)?.title ?? null;
}

/** Bacaan sendiri yang ditulis di agama ini. */
export const ownIn = (f: Faith | null, own: OwnItem[]) => own.filter((i) => i.faith === undefined || i.faith === (f ?? "islam"));

/** Set ini cocok dengan agama yang dipilih? Bacaan sendiri disaring terpisah lewat ownIn. Bacaan sendiri & afirmasi cocok untuk semua. Hitungan agama lain disimpan, tapi tidak ditampilkan dan tidak diingatkan. */
export const inFaith = (f: Faith | null, key: string) => {
  if (key === "quran") return (f ?? "islam") === "islam";
  const k = key.slice(2);
  if (key.startsWith("c:")) return chainsOf(f ?? "islam").some((c) => c.key === k);
  return !key.startsWith("r:") || readingsOf(f ?? "islam").some((r) => r.key === k);
};

/** Set ini bacaan Islam (dzikir/shalawat/doa)? Dipakai untuk mengisi Tantangan dzikir. */
export const isDzikir = (key: string) => {
  const k = key.slice(2);
  if (key.startsWith("c:")) return ISLAM_CHAINS.some((c) => c.key === k);
  const r = ALL.get(k);
  return key.startsWith("r:") && !!r && ISLAM_KEYS.has(k) && (r.cat === "dzikir" || r.cat === "shalawat");
};

/** Penghitung set ini terbuka untuk akun Gratis? Bacaan sendiri dibatasi jumlahnya, bukan di sini. */
export const isFreeSet = (key: string) => key.startsWith("i:") || !!(key.startsWith("c:") ? chainOf(key.slice(2))?.free : readingOf(key.slice(2))?.free);

/** Langkah awal satu set. count = jumlah pilihan sendiri (hanya untuk satu bacaan). */
export function stepsFor(key: string, own: OwnItem[] = [], count?: number): Step[] | null {
  const k = key.slice(2);
  const n = (d: number) => Math.max(1, Math.min(MAX_COUNT, Math.round(count || d)));
  if (key.startsWith("c:")) return chainOf(k)?.steps.map(([s, t]) => ({ k: s, n: t, c: 0 })) ?? null;
  if (key.startsWith("r:")) return ALL.has(k) ? [{ k, n: n(ALL.get(k)!.n), c: 0 }] : null;
  const i = own.find((x) => x.id === k);
  return i ? [{ k: i.id, n: n(i.target), c: 0 }] : null;
}

/**
 * Gabungkan langkah yang dikirim HP dengan bentuk resminya: urutan & bacaan dari server, hitungan dari HP.
 * null = tidak cocok dengan set mana pun.
 */
export function cleanSteps(key: string, raw: unknown, own: OwnItem[]): Step[] | null {
  const list = Array.isArray(raw) ? (raw as Partial<Step>[]) : [];
  const base = stepsFor(key, own, key.startsWith("c:") ? undefined : Number(list[0]?.n) || undefined);
  if (!base || list.length !== base.length || base.some((b, i) => b.k !== list[i]?.k)) return null;
  return base.map((b, i) => ({ ...b, c: Math.max(0, Math.min(b.n, Math.round(Number(list[i].c)) || 0)) }));
}

/** Rekomendasi "ikhtiar langit" untuk satu kategori mimpi / tantangan. */
const BY_CAT: Record<ChallengeCat, string[]> = {
  pekerjaan: ["doa_dimudahkan", "rezeki_musa", "la_sahla"],
  keuangan: ["istighfar100", "utang_halal", "ilmu_rezeki_amal"],
  keluarga: ["doa_keluarga", "doa_orang_tua", "doa_keturunan"],
  belajar: ["doa_ilmu", "doa_dimudahkan", "ilmu_rezeki_amal"],
  kesehatan: ["afini", "afwa_afiyah", "thibbil_qulub"],
  ibadah: ["doa_sholat", "doa_teguh_hati", "shalawat"],
  lainnya: ["doa_petunjuk", "doa_dunia_akhirat", "shalawat"],
};
export function recommend(f: Faith, cat: ChallengeCat): Reading[] {
  if (f === "islam") return BY_CAT[cat].map((k) => ALL.get(k)!);
  const l = LAIN[f];
  // Doa untuk mimpi lebih dulu (doa keluarga hanya untuk kategori keluarga), lalu doa utama agamanya.
  const mimpi = l.filter((r) => r.cat === "mimpi").sort((a, b) => Number(b.key.endsWith("_keluarga")) - Number(a.key.endsWith("_keluarga")));
  const own = cat === "keluarga" ? mimpi : mimpi.filter((r) => !r.key.endsWith("_keluarga"));
  return [...own, ...l.filter((r) => r.cat !== "mimpi")].slice(0, 3);
}

/** Kalimat penutup acak yang tidak sama dengan sebelumnya. */
export function pickClosing(f: Faith, last?: string | null): Closing {
  const l = closingsOf(f).filter((c) => c.arti !== last);
  return l[Math.floor(Math.random() * l.length)];
}
