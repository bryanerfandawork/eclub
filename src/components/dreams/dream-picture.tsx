import { sceneOf } from "@/lib/dream-scene";
import type { Dream } from "@/lib/types";
import { DreamScene } from "./scene";

export type Pictured = Pick<Dream, "id" | "title" | "category" | "scene">;

/**
 * Gambar satu mimpi: foto sendiri, atau animasi bawaan. Makin besar `glow`, makin jelas dan hidup.
 * Foto tidak pernah dibuat terlalu kabur, supaya orang yang dicintai di dalamnya tetap dikenali sejak hari pertama.
 */
export function DreamPicture({ d, photo, glow, still, className = "" }: { d: Pictured; /** Nomor versi foto. Kosong = animasi. */ photo?: number | null; glow: number; still?: boolean; className?: string }) {
  if (!photo) return <DreamScene scene={sceneOf(d)} glow={glow} still={still} className={className} />;
  const mist = 1 - Math.max(0, Math.min(100, glow)) / 100;
  return (
    <span className={`block overflow-hidden ${className}`}>
      <span className="relative block h-full w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/mimpi/${d.id}?v=${photo}`} alt="" loading={still ? "lazy" : "eager"} className="dream-photo h-full w-full object-cover" style={{ filter: `blur(${(mist * 2.2).toFixed(2)}px) saturate(${(1 - mist * 0.55).toFixed(2)}) brightness(${(1 - mist * 0.18).toFixed(2)})` }} />
        <span aria-hidden className="dream-mist absolute inset-0 bg-gradient-to-t from-gold-soft via-white/70 to-white/30" style={{ opacity: mist * 0.42 }} />
      </span>
    </span>
  );
}
