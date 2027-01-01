/**
 * EClub Growth Compass: nama kelima tes (disetujui Ridha, 1 Jan 2027, pukul 21.05 WIB).
 * Nama Inggris selalu ditemani satu kalimat Indonesia (`tag`). Alamat halaman, kunci tes, dan tabel tetap memakai nama lama
 * supaya hasil yang sudah tersimpan tidak hilang. `old` = nama lama, dipakai agar pencarian menu tetap menemukannya.
 */
export const COMPASS = "EClub Growth Compass";
export const SIAPA_HREF = "/siapa-saya";
export const TEST_KEYS = ["posisi", "jalur", "gaya", "usaha", "hidup"] as const;
export type TestKey = (typeof TEST_KEYS)[number];

export const TEST_NAME: Record<TestKey, { name: string; tag: string; old: string }> = {
  posisi: { name: "Growth Stage", tag: "lihat tahap perjalanan Anda", old: "cek posisi sef" },
  jalur: { name: "Talent Type", tag: "kenali bakat bawaan Anda", old: "tes jalur rezeki bakat potensi" },
  gaya: { name: "People Style", tag: "kenali cara Anda menghadapi orang lain", old: "tes gaya diri karakter kepribadian" },
  usaha: { name: "Business Skills", tag: "ukur keterampilan usaha Anda", old: "8 wheel entrepreneur kemampuan usaha" },
  hidup: { name: "Life Balance", tag: "cek keseimbangan hidup Anda", old: "roda hidup wheel of life" },
};

/** Batas paket tiap tes di Admin > Paket. Gratis hanya Growth Stage (Ridha, 1 Jan 2027). */
export const TEST_LIMIT: Record<Exclude<TestKey, "posisi">, string> = { jalur: "jalur_test", gaya: "disc_test", usaha: "assessment_attempts", hidup: "wheel_test" };

const OLD: [RegExp, string][] = [
  [/Siapa Saya/g, "Growth Compass"],
  [/Cek Posisi/g, "Growth Stage"],
  [/(?:Tes |tes )?8 Wheel(?: Entrepreneur)?/g, "Business Skills"],
  [/(?:Tes |tes )?[Gg]aya [Dd]iri/g, "People Style"],
  [/(?:Tes |tes )?Jalur Rezeki/g, "Talent Type"],
  [/Roda Hidup|Wheel of Life/g, "Life Balance"],
];
/** Teks yang sudah tersimpan di database (nama fitur paket, artikel) ditampilkan dengan nama baru. */
export const newTestNames = (s: string) => OLD.reduce((t, [a, b]) => t.replace(a, b), s);
