import type { Dream } from "./types";

/** Animasi bawaan untuk mimpi (Ridha, 1 Jan 2027: "biar visual speak louder"). Semuanya digambar kode, jadi tidak memakai kuota atau penyimpanan. */
export const SCENES = {
  umroh: "Tanah Suci",
  rumah: "Rumah",
  usaha: "Usaha",
  liburan: "Liburan",
  wisuda: "Wisuda",
  kendaraan: "Perjalanan",
  keluarga: "Keluarga",
  sehat: "Sehat",
  tabungan: "Uang tumbuh",
  karier: "Karier",
  berbagi: "Berbagi",
  puncak: "Pencapaian",
} as const;
export type SceneKey = keyof typeof SCENES;
export const SCENE_KEYS = Object.keys(SCENES) as SceneKey[];
export const isScene = (v: unknown): v is SceneKey => typeof v === "string" && Object.hasOwn(SCENES, v);

/** Kata di judul lebih tepat daripada kategorinya. Urutannya penting: yang lebih khusus lebih dulu. */
const WORDS: [RegExp, SceneKey][] = [
  [/\b(umroh?|umrah|haji|mekk?ah|makkah|madinah|tanah suci)\b/i, "umroh"],
  [/\b(rumah|kontrakan|apartemen|renovasi|kpr)\b/i, "rumah"],
  [/\b(mobil|motor|kendaraan)\b/i, "kendaraan"],
  [/\b(kuliah|wisuda|sekolah|skripsi|sarjana|s1|s2|beasiswa|lulus|belajar|sertifikat)\b/i, "wisuda"],
  [/\b(liburan|traveling|keliling|pantai|bali|jalan-jalan|eropa|jepang|lombok)\b/i, "liburan"],
  [/\b(usaha|bisnis|toko|warung|kedai|kafe|cabang|omzet|jualan|katering|produk|brand)\b/i, "usaha"],
  [/\b(hutang|utang|tabungan|menabung|dana|darurat|investasi|penghasilan|uang|modal)\b/i, "tabungan"],
  [/\b(sehat|olahraga|lari|diet|berat badan|gym|maraton)\b/i, "sehat"],
  [/\b(kerja|karier|karir|jabatan|promosi|gaji)\b/i, "karier"],
  [/\b(sedekah|berbagi|donasi|yatim|sosial|panti|komunitas)\b/i, "berbagi"],
  [/\b(nikah|menikah|anak|istri|suami|orang tua|ibu|ayah|keluarga)\b/i, "keluarga"],
];
const BY_CAT: Record<string, SceneKey> = { Karier: "karier", Bisnis: "usaha", Keuangan: "tabungan", Keluarga: "keluarga", Pendidikan: "wisuda", Kesehatan: "sehat", Perjalanan: "liburan", Sosial: "berbagi" };

export const sceneOf = (d: Pick<Dream, "title" | "category"> & { scene?: string | null }): SceneKey =>
  isScene(d.scene) ? d.scene : (WORDS.find(([re]) => re.test(d.title))?.[1] ?? BY_CAT[d.category] ?? "puncak");

/**
 * Seberapa hidup gambarnya, 0 sampai 100. Naik dari dana, langkah, ATAU jumlah hari yang bergerak,
 * supaya mimpi besar tetap terasa maju walau baru Rp10.000. Tidak pernah turun karena hari terlewat.
 */
export function glowOf(fundPct: number | null, stepPct: number | null, days: number): number {
  return Math.max(0, Math.min(100, Math.round(Math.max(fundPct ?? 0, stepPct ?? 0, Math.min(70, days * 5)))));
}
