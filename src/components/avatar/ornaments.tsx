"use client";

/**
 * Ornamen bahagia di panggung Teman Tumbuh (Ridha, 14 Des 2026).
 * Tidak acak lagi (Ridha: "tersebar, memaksa, tidak rapi"): susunan simetris kiri-kanan membentuk lengkung
 * di sisi avatar, ukuran sama, gerak pelan bergantian. Makin banyak makan, makin banyak pasangan hiasan.
 * level = jumlah makan hari ini (1-4). burst = semburan sekali setelah makan: memancar rapi dari avatar ke atas.
 */

/** Tema hiasan per capaian; urutan = pasangan ke-1, ke-2, dst. */
const THEME: Record<number, string[]> = {
  1: ["✨"],
  2: ["✨", "🌸"],
  3: ["✨", "🌸", "🎈"],
  4: ["✨", "🌸", "🎈", "⭐"],
};

/** Posisi sisi kiri (x%, y%); sisi kanan dicerminkan (100 - x). Lengkung dari atas ke bawah, jauh dari tubuh avatar. */
const SLOTS: [number, number][] = [
  [11, 30],
  [21, 9],
  [8, 54],
  [15, 77],
];

const BURST: Record<number, string[]> = {
  1: ["✨", "💛"],
  2: ["✨", "🌸"],
  3: ["✨", "🎈", "🌸"],
  4: ["🎉", "⭐", "🎈", "🌈"],
};

export function Ornaments({ level, burst = false, seed = 0, behind = false }: { level: number; burst?: boolean; seed?: number; behind?: boolean }) {
  if (level < 1) return null;
  const lv = Math.min(4, level);
  const wrap = `pointer-events-none absolute inset-0 overflow-hidden ${behind ? "z-0" : "z-20"}`;

  if (burst) {
    // Pancaran rapi: sudut sama rata di setengah lingkaran atas, dari titik tengah avatar.
    const n = 6 + lv * 2;
    const set = BURST[lv];
    return (
      <div aria-hidden className={wrap}>
        {Array.from({ length: n }, (_, i) => {
          const a = (Math.PI * (i + 0.5)) / n; // 0..π
          const r = 135 + (i % 2) * 20;
          return (
            <span
              key={`${seed}-${i}`}
              className="orn-burst absolute"
              style={{ left: "50%", top: "58%", fontSize: 20, animationDelay: `${(i % 3) * 0.08}s`, ["--dx" as string]: `${Math.round(-Math.cos(a) * r)}px`, ["--dy" as string]: `${Math.round(-Math.sin(a) * r * 0.85)}px` }}
            >
              {set[i % set.length]}
            </span>
          );
        })}
      </div>
    );
  }

  const theme = THEME[lv];
  return (
    <div aria-hidden className={wrap}>
      {theme.flatMap((e, i) => {
        const [x, y] = SLOTS[i];
        return [x, 100 - x].map((left, side) => (
          <span key={`${i}-${side}`} className="orn-float absolute -translate-x-1/2" style={{ left: `${left}%`, top: `${y}%`, fontSize: 20, animationDelay: `${(i * 0.6 + side * 0.3).toFixed(1)}s` }}>
            {e}
          </span>
        ));
      })}
    </div>
  );
}
