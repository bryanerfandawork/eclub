"use client";

import { useEffect, useState } from "react";

/**
 * Ornamen bahagia di panggung Teman Tumbuh (Ridha, 14 Des 2026): berbeda setiap capaian dan setiap kali muncul.
 * level = jumlah makan hari ini (1-4). burst = semburan sekali (setelah makan), selain itu hiasan tenang.
 */
const SETS: Record<number, string[][]> = {
  1: [["💛", "✨"], ["🌱", "✨"], ["💫", "💛"]],
  2: [["🌸", "✨", "💛"], ["🍀", "🌼", "✨"], ["🫧", "💖", "✨"]],
  3: [["🌼", "🎈", "✨", "💖"], ["🌷", "⭐", "🎈", "✨"], ["🦋", "🌸", "💫", "💛"]],
  4: [["🎉", "🌈", "⭐", "🎊", "💖"], ["🎊", "🌟", "🎈", "🌈", "🎉"], ["👑", "🎉", "🌈", "💐", "✨"]],
};

export function Ornaments({ level, burst = false, seed = 0, behind = false }: { level: number; burst?: boolean; seed?: number; behind?: boolean }) {
  type O = { e: string; x: number; y: number; d: number; s: number };
  const [items, setItems] = useState<O[]>([]);
  // Dibuat setelah tampil di layar (acak), supaya tidak beda dengan HTML dari server.
  useEffect(() => {
    if (level < 1) return setItems([]);
    const sets = SETS[Math.min(4, level)];
    const set = sets[Math.floor(Math.random() * sets.length)];
    const count = burst ? 6 + level * 3 : level + 1;
    setItems(Array.from({ length: count }, (_, i) => ({
      e: set[i % set.length],
      x: 8 + Math.random() * 84,
      y: burst ? 35 + Math.random() * 50 : 6 + Math.random() * 40,
      d: Math.random() * (burst ? 0.8 : 2.4),
      s: burst ? 16 + Math.random() * 14 : 12 + Math.random() * 6,
    })));
  }, [level, burst, seed]); // seed memaksa susunan baru setiap capaian.
  if (!items.length) return null;
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${behind ? "z-0" : "z-20"}`}>
      {items.map((o, i) => (
        <span key={`${seed}-${i}`} className={`absolute ${burst ? "orn-burst" : "orn-float"}`} style={{ left: `${o.x}%`, top: `${o.y}%`, fontSize: o.s, animationDelay: `${o.d}s` }}>
          {o.e}
        </span>
      ))}
    </div>
  );
}
