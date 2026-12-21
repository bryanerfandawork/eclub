import type { FTier } from "@/lib/fitur-lengkap";

/** Label paket + bingkai HP berisi gambar layar asli (public/fitur/*.webp). Dipakai /fitur dan /cerita. */
export function Tag({ tier, dark = false }: { tier: FTier; dark?: boolean }) {
  const cls =
    tier === "Pro AI"
      ? "bg-gradient-to-r from-brand-deep to-brand text-gold ring-1 ring-gold/40"
      : tier === "Plus"
        ? dark
          ? "bg-gold text-brand-deep"
          : "bg-brand text-white"
        : tier === "Gratis"
          ? dark
            ? "bg-white/15 text-white"
            : "bg-success/10 text-success"
          : dark
            ? "bg-white/15 text-gold"
            : "bg-gold-soft text-brand";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${cls}`}>{tier}</span>;
}

export function Phone({ src, cap, w = "w-[210px] sm:w-[230px]", tilt = "" }: { src: string; cap?: string; w?: string; tilt?: string }) {
  return (
    <figure className={`shrink-0 snap-center ${w} ${tilt}`}>
      <div className="aspect-[9/19] overflow-hidden rounded-[2rem] border-[7px] border-heading bg-white shadow-lift">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/fitur/${src}.webp`} alt={cap ?? ""} loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
      </div>
      {cap && <figcaption className="mt-2.5 text-center text-xs leading-snug font-semibold text-muted">{cap}</figcaption>}
    </figure>
  );
}

