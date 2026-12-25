"use client";

import { useEffect, useRef, useState } from "react";
import { Pointer } from "lucide-react";

const N = 33;
const R = 74;

/**
 * Tasbih digital (Ridha, 21 Des 2026): lingkaran 33 bulatan yang berputar satu butir setiap diketuk.
 * Setiap 11 butir ada butir emas (pembatas) seperti tasbih sungguhan. Penunjuk di atas tetap di tempat.
 * Tengahnya khusus untuk mengetuk: gambar tangan bergerak sebagai contoh dan diam selama anggota mengetuk (Ridha, 26 Des 2026).
 * Angka hitungan ada di atas tasbih, bukan di tengah.
 * Ketukan memakai pointerdown (langsung, tanpa menunggu jari diangkat); keyboard: Spasi/Enter.
 */
export function Tasbih({ count, target, onTap, disabled, label, showCount = true, plain = false }: { /** Lingkaran biasa tanpa butir, untuk yang doanya tidak memakai tasbih. */ plain?: boolean; count: number; target: number; onTap: () => void; disabled?: boolean; label: string; /** false = angkanya sudah tampil di tempat lain. */ showCount?: boolean }) {
  const last = useRef(0);
  const [tapping, setTapping] = useState(0);
  useEffect(() => {
    if (!tapping) return;
    const t = setTimeout(() => setTapping(0), 3000);
    return () => clearTimeout(t);
  }, [tapping]);
  const tap = () => {
    const now = Date.now();
    // Cegah satu ketukan terbaca dua kali (layar sentuh kadang mengirim dua sinyal).
    if (disabled || now - last.current < 90) return;
    last.current = now;
    setTapping(now);
    onTap();
  };
  const beads = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2;
    return { x: 100 + R * Math.cos(a), y: 100 + R * Math.sin(a), sep: i % 11 === 0 };
  });
  return (
    <>
      {showCount && (
        <p className="mb-2 text-center" aria-hidden>
          <span className="text-5xl leading-none font-extrabold tabular-nums">{count}</span>
          <span className="ml-2 text-base text-white/75">dari {target}</span>
        </p>
      )}
    <button
      type="button"
      data-no-busy
      disabled={disabled}
      aria-label={`${label}. Sudah ${count} dari ${target}. Ketuk untuk menambah satu.`}
      onPointerDown={(e) => {
        e.preventDefault();
        tap();
      }}
      onClick={(e) => {
        // Klik dari keyboard (detail 0). Klik dari jari sudah dihitung di pointerdown.
        if (e.detail === 0) tap();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className="relative mx-auto block aspect-square w-full max-w-[min(260px,34vh)] touch-manipulation rounded-full select-none active:scale-[0.97] transition-transform disabled:opacity-60"
    >
      <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="tb-wood" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#E9B98A" />
            <stop offset="55%" stopColor="#A8693B" />
            <stop offset="100%" stopColor="#6B3B1C" />
          </radialGradient>
          <radialGradient id="tb-gold" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFF1B8" />
            <stop offset="55%" stopColor="#E3B341" />
            <stop offset="100%" stopColor="#9A6B10" />
          </radialGradient>
        </defs>
        {plain && (
          <>
            <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="9" />
            <circle cx="100" cy="100" r={R} fill="none" stroke="#E3B341" strokeWidth="9" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.min(100, (count / Math.max(1, target)) * 100)} 200`} transform="rotate(-90 100 100)" opacity={count ? 1 : 0} style={{ transition: "stroke-dasharray 220ms ease-out" }} />
          </>
        )}
        {!plain && (
          <>
        <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
        <g style={{ transform: `rotate(${-count * (360 / N)}deg)`, transformOrigin: "100px 100px", transition: "transform 220ms cubic-bezier(.2,.9,.3,1.3)" }}>
          {beads.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.sep ? 8.2 : 6.6} fill={b.sep ? "url(#tb-gold)" : "url(#tb-wood)"} stroke="rgba(0,0,0,0.25)" strokeWidth="0.6" />
          ))}
        </g>
        {/* Penunjuk tetap di atas: butir yang baru saja lewat. */}
        <path d="M100 13 l-6 -9 h12 z" fill="#FFD45C" />
        {/* Rumbai di bawah. */}
        <g opacity="0.9">
          <circle cx="100" cy="187" r="4.5" fill="url(#tb-gold)" />
          <path d="M97 190 q3 8 0 9 M100 191 v8 M103 190 q-3 8 0 9" stroke="#E3B341" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
          </>
        )}
      </svg>
      <span className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
        <span className="relative grid h-24 w-24 place-items-center rounded-full bg-white/10">
          <span key={tapping} className={`absolute inset-0 rounded-full ring-2 ring-gold ${tapping ? "tb-pop" : "tb-ripple"}`} />
          <span className={`flex flex-col items-center gap-1 ${tapping ? "" : "tb-hand"}`}>
            <Pointer className="h-9 w-9" strokeWidth={1.8} />
            <span className="text-xs font-semibold">Ketuk</span>
          </span>
        </span>
      </span>
    </button>
    </>
  );
}
