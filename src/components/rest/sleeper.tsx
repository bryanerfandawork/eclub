import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import type { AvatarConfig } from "@/lib/avatar";

/** Teman Tumbuh tidur di kasurnya: kepala di bantal, selimut sampai dagu, napasnya pelan. */
export function Sleeper({ a, size = 170 }: { a: AvatarConfig; size?: number }) {
  const w = size * 1.5;
  return (
    <div className="relative mx-auto" style={{ width: w, height: size * 1.14 }} aria-hidden>
      <svg viewBox="0 0 180 137" className="absolute inset-0 h-full w-full">
        <rect x="14" y="6" width="152" height="128" rx="26" fill="#6B2A28" />
        <rect x="22" y="14" width="136" height="116" rx="20" fill="#F3E6D3" />
        <rect x="42" y="20" width="96" height="56" rx="24" fill="#fff" />
        <path d="M52 66 Q90 76 128 66" fill="none" stroke="#E5D5C0" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {/* Barang bawaan dan hiasan kepala dilepas dulu supaya tidurnya nyaman. */}
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: size * 0.06 }}>
        <TemanTumbuh a={{ ...a, wear: { body: a.wear?.body } }} size={size * 0.86} sleep still />
      </div>
      <svg viewBox="0 0 180 137" className="rest-breathe absolute inset-0 h-full w-full">
        <path d="M14 88 Q52 74 90 82 Q128 74 166 88 V108 Q166 134 140 134 H40 Q14 134 14 108 Z" fill="#8B2220" />
        <path d="M14 88 Q52 74 90 82 Q128 74 166 88 V97 Q128 84 90 92 Q52 84 14 97 Z" fill="#D4A53A" />
        <g fill="#D4A53A" opacity=".55">
          <circle cx="48" cy="112" r="3" />
          <circle cx="76" cy="121" r="3" />
          <circle cx="104" cy="110" r="3" />
          <circle cx="134" cy="119" r="3" />
        </g>
      </svg>
      <span className="absolute top-0 right-[12%] font-extrabold text-gold">
        <i className="rest-z absolute text-base not-italic">z</i>
        <i className="rest-z absolute -top-3 left-3 text-xl not-italic" style={{ animationDelay: ".9s" }}>z</i>
        <i className="rest-z absolute -top-7 left-7 text-2xl not-italic" style={{ animationDelay: "1.8s" }}>z</i>
      </span>
    </div>
  );
}
