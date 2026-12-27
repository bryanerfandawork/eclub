/**
 * Teman Tumbuh bertumbuh (Ridha, 13 Des 2026): 12 tahap dari baru lahir sampai sesepuh bijak.
 * Naik tahap butuh GIZI (laporan dan aktivitas nyata sejak avatar lahir) DAN capaian MIMPI, jadi perjalanannya bisa bertahun-tahun.
 * Gizi per hari (SQL 147 growth_score): jenis laporan 0-4, +1 lengkap, +1 per jenis camilan (maks 3), jadi paling banyak 8.
 * Perkiraan (20 Des 2026, Ridha: terasa tapi pelan): rata-rata 3 gizi/hari → Bayi 3 hari, Anak sekolah ±7 minggu,
 * Dewasa muda ±9 bulan, Sesepuh bijak 3 tahun lebih. Akun yang tidak aktif tidak tumbuh.
 */
export type GrowthCtx = {
  /** Gizi sejak avatar lahir (nama lama "points" dipertahankan). */
  points: number;
  /** Langkah mimpi yang sudah selesai (dream_actions). */
  steps: number;
  /** Dana mimpi terkumpul tertinggi (0–100). */
  fundPct: number;
  /** Mimpi tercapai. */
  achieved: number;
};

type Gate = { label: string; ok: (c: GrowthCtx) => boolean };

export const STAGES: { key: string; name: string; emoji: string; min: number; height: number; scale: number; gate?: Gate }[] = [
  { key: "lahir", name: "Baru lahir", emoji: "🍼", min: 0, height: 50, scale: 0.56 },
  { key: "bayi", name: "Bayi", emoji: "👶", min: 8, height: 68, scale: 0.6 },
  { key: "batita", name: "Batita", emoji: "🧸", min: 30, height: 85, scale: 0.66 },
  { key: "prasekolah", name: "Prasekolah", emoji: "🎨", min: 75, height: 105, scale: 0.72 },
  { key: "sekolah", name: "Anak sekolah", emoji: "🎒", min: 150, height: 125, scale: 0.79 },
  { key: "praremaja", name: "Praremaja", emoji: "⚽", min: 260, height: 145, scale: 0.85 },
  { key: "remaja_awal", name: "Remaja awal", emoji: "📚", min: 400, height: 155, scale: 0.9, gate: { label: "Selesaikan 1 langkah mimpi", ok: (c) => c.steps >= 1 } },
  { key: "remaja_akhir", name: "Remaja akhir", emoji: "🎓", min: 580, height: 163, scale: 0.95, gate: { label: "Selesaikan 3 langkah mimpi", ok: (c) => c.steps >= 3 } },
  { key: "dewasa_muda", name: "Dewasa muda", emoji: "💼", min: 800, height: 168, scale: 1, gate: { label: "Dana salah satu mimpi 25% atau 1 mimpi tercapai", ok: (c) => c.fundPct >= 25 || c.achieved >= 1 } },
  { key: "dewasa_awal", name: "Dewasa awal", emoji: "🏡", min: 1300, height: 168, scale: 1, gate: { label: "Dana salah satu mimpi 50% atau 1 mimpi tercapai", ok: (c) => c.fundPct >= 50 || c.achieved >= 1 } },
  { key: "dewasa_madya", name: "Dewasa madya", emoji: "🌳", min: 2000, height: 168, scale: 1, gate: { label: "Wujudkan 1 mimpi", ok: (c) => c.achieved >= 1 } },
  { key: "sesepuh", name: "Sesepuh bijak", emoji: "🌟", min: 3000, height: 168, scale: 1, gate: { label: "Wujudkan 2 mimpi", ok: (c) => c.achieved >= 2 } },
];

export type Growth = {
  stage: number;
  name: string;
  emoji: string;
  /** Tinggi badan (cm) yang naik sedikit demi sedikit setiap ada gizi baru. */
  height: number;
  /** Ukuran avatar relatif (0.56–1), ikut naik pelan di dalam satu tahap. */
  scale: number;
  /** Kemajuan gizi menuju tahap berikutnya (0–100). */
  pct: number;
  next: { name: string; emoji: string; need: number } | null;
  /** Gizi sudah cukup tapi syarat mimpi belum: tampilkan syaratnya. */
  blocked: string | null;
};

export function growthOf(c: GrowthCtx): Growth {
  let i = 0;
  let blocked: string | null = null;
  for (let k = 1; k < STAGES.length; k++) {
    const s = STAGES[k];
    if (c.points < s.min) break;
    if (s.gate && !s.gate.ok(c)) {
      blocked = s.gate.label;
      break;
    }
    i = k;
  }
  const cur = STAGES[i];
  const nxt = STAGES[i + 1];
  const span = nxt ? nxt.min - cur.min : 1;
  const pct = nxt ? Math.max(0, Math.min(100, Math.round(((c.points - cur.min) / span) * 100))) : 100;
  const f = pct / 100;
  return {
    stage: i,
    name: cur.name,
    emoji: cur.emoji,
    height: Math.round(cur.height + (nxt ? (nxt.height - cur.height) * f : 0)),
    scale: +(cur.scale + (nxt ? (nxt.scale - cur.scale) * f : 0)).toFixed(3),
    pct,
    next: nxt ? { name: nxt.name, emoji: nxt.emoji, need: Math.max(0, nxt.min - c.points) } : null,
    blocked,
  };
}
