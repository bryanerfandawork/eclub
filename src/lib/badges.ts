/**
 * Lencana prestasi (game tahap 4). Dihitung dari data yang sudah ada, tanpa tabel baru.
 * Semua akun bisa mendapatkannya (Gratis + Plus).
 */
export type BadgeCtx = {
  reports: number;
  fullDays: number;
  streak: number;
  shields: number;
  weeksConsistent: number;
  level: number;
  dreamsAchieved: number;
  /** Statistik Kartu Karakter terisi (0–4). */
  traits: number;
  items: number;
  referrals: number;
  /** Hari terisi terbanyak dalam satu Tantangan (SQL 116). */
  challengeDays?: number;
};

export type Badge = { key: string; emoji: string; title: string; hint: string; got: boolean };

const LIST: { key: string; emoji: string; title: string; hint: string; ok: (c: BadgeCtx) => boolean }[] = [
  { key: "pertama", emoji: "🌱", title: "Langkah pertama", hint: "Isi laporan harian pertama.", ok: (c) => c.reports >= 1 },
  { key: "lengkap", emoji: "🍱", title: "Makan lengkap", hint: "Isi 4 laporan dalam sehari.", ok: (c) => c.fullDays >= 1 },
  { key: "api7", emoji: "🔥", title: "Api 7 hari", hint: "Api semangat menyala 7 hari.", ok: (c) => c.streak >= 7 },
  { key: "perisai", emoji: "🛡️", title: "Penjaga api", hint: "Capai 5 dari 7 hari dalam seminggu.", ok: (c) => c.shields >= 1 || c.weeksConsistent >= 1 },
  { key: "lengkap10", emoji: "🥇", title: "10 hari lengkap", hint: "Kumpulkan 10 hari dengan 4 laporan.", ok: (c) => c.fullDays >= 10 },
  { key: "api30", emoji: "☄️", title: "Api 30 hari", hint: "Api semangat menyala 30 hari.", ok: (c) => c.streak >= 30 },
  { key: "minggu4", emoji: "📅", title: "Sebulan konsisten", hint: "4 minggu berturut-turut 5 dari 7 hari.", ok: (c) => c.weeksConsistent >= 4 },
  { key: "level3", emoji: "🌿", title: "Pohon Muda", hint: "Capai level 3.", ok: (c) => c.level >= 3 },
  { key: "level5", emoji: "🌳", title: "Pohon Berbuah", hint: "Capai level 5.", ok: (c) => c.level >= 5 },
  { key: "kenal", emoji: "🃏", title: "Kenal diri", hint: "Isi Growth Stage, Life Balance, People Style, dan Business Skills.", ok: (c) => c.traits >= 4 },
  { key: "mimpi", emoji: "🏆", title: "Mimpi tercapai", hint: "Tandai satu mimpi tercapai.", ok: (c) => c.dreamsAchieved >= 1 },
  { key: "gaya", emoji: "🛍️", title: "Tampil beda", hint: "Beli barang pertama di Toko Avatar.", ok: (c) => c.items >= 1 },
  { key: "tantangan7", emoji: "🎯", title: "7 hari menantang diri", hint: "Isi 7 hari dalam satu Tantangan.", ok: (c) => (c.challengeDays ?? 0) >= 7 },
  { key: "tantangan21", emoji: "💎", title: "21 hari bertahan", hint: "Isi 21 hari dalam satu Tantangan.", ok: (c) => (c.challengeDays ?? 0) >= 21 },
  { key: "tantangan40", emoji: "👑", title: "40 hari penuh makna", hint: "Isi 40 hari dalam satu Tantangan.", ok: (c) => (c.challengeDays ?? 0) >= 40 },
  { key: "ajak", emoji: "🤝", title: "Tumbuh bersama", hint: "Ajak satu teman bergabung lewat link Anda.", ok: (c) => c.referrals >= 1 },
];

export function badgesOf(c: BadgeCtx): Badge[] {
  return LIST.map(({ ok, ...b }) => ({ ...b, got: ok(c) }));
}
