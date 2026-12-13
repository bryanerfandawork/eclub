import type { AvatarConfig, Mood } from "@/lib/avatar";

const INK = "#2B1715";
const BLUSH = "#F2878A";
const GOLD = "#D4A53A";

/** Gerak halus sesuai suasana hati (lihat globals.css: av-bob, av-hop, av-sway). */
const MOTION: Record<Mood, string> = { girang: "av-hop", senang: "av-bob", ceria: "av-bob", kangen: "av-bob", lapar: "av-bob", sedih: "av-sway", lesu: "av-sway" };

/** Terangkan (amt > 0) atau gelapkan (amt < 0) warna hex. */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt))));
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/**
 * Teman Tumbuh: avatar chibi EClub (desain orisinal, SVG ringan tanpa gambar).
 * Kesan "mainan 3D": gradasi, kilau, bayangan lembut, mata besar berkilau.
 * Bisa dipakai di server maupun klien.
 */
export function TemanTumbuh({ a, mood = "ceria", size = 160, still = false, className = "", hat = false }: { a: AvatarConfig; mood?: Mood; size?: number; still?: boolean; className?: string; hat?: boolean }) {
  const hijab = a.style === "hijab";
  const up = mood === "girang";
  const happy = mood === "girang" || mood === "senang" || mood === "ceria" || mood === "kangen";
  // Id gradasi dari warnanya: avatar dengan warna sama boleh berbagi definisi yang sama.
  const id = `tt${a.skin}${a.hair}${a.outfit}`.replace(/#/g, "");
  const skin = `url(#${id}s)`;
  const hair = `url(#${id}h)`;
  const cloth = `url(#${id}o)`;
  const skinEdge = shade(a.skin, -0.22);
  const hairEdge = shade(a.hair, -0.35);
  const clothEdge = shade(a.outfit, -0.35);
  const line = { strokeWidth: 1.2, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 140" width={size} height={(size * 140) / 120} role="img" aria-label={`${a.name}, Teman Tumbuh (${mood})`} className={`${still ? "" : MOTION[mood]} ${className}`}>
      <defs>
        <radialGradient id={`${id}s`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor={shade(a.skin, 0.18)} />
          <stop offset=".7" stopColor={a.skin} />
          <stop offset="1" stopColor={shade(a.skin, -0.12)} />
        </radialGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade(a.hair, 0.22)} />
          <stop offset=".55" stopColor={a.hair} />
          <stop offset="1" stopColor={shade(a.hair, -0.25)} />
        </linearGradient>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade(a.outfit, 0.18)} />
          <stop offset="1" stopColor={shade(a.outfit, -0.22)} />
        </linearGradient>
        <radialGradient id={`${id}e`} cx="45%" cy="40%" r="65%">
          <stop offset="0" stopColor="#7A4A2E" />
          <stop offset=".6" stopColor="#3A2016" />
          <stop offset="1" stopColor={INK} />
        </radialGradient>
      </defs>

      <ellipse cx="60" cy="135" rx="28" ry="4" fill="#000" opacity=".16" />

      {/* Rambut belakang */}
      {a.style === "panjang" && <path d="M23 58 Q21 18 60 18 Q99 18 97 58 L99 104 Q87 112 78 102 L42 102 Q33 112 21 104 Z" fill={hair} stroke={hairEdge} {...line} />}
      {a.style === "kuncir" && <path d="M86 34 Q116 38 109 76 Q105 96 96 89 Q103 66 84 49 Z" fill={hair} stroke={hairEdge} {...line} />}

      {/* Lengan */}
      {up ? (
        <>
          <ellipse cx="31" cy="99" rx="6.5" ry="13" transform="rotate(40 31 99)" fill={cloth} stroke={clothEdge} {...line} />
          <ellipse cx="89" cy="99" rx="6.5" ry="13" transform="rotate(-40 89 99)" fill={cloth} stroke={clothEdge} {...line} />
          <circle cx="23" cy="89" r="6" fill={skin} stroke={skinEdge} {...line} />
          <circle cx="97" cy="89" r="6" fill={skin} stroke={skinEdge} {...line} />
        </>
      ) : (
        <>
          <ellipse cx="36" cy="114" rx="6.5" ry="13" transform="rotate(14 36 114)" fill={cloth} stroke={clothEdge} {...line} />
          <ellipse cx="84" cy="114" rx="6.5" ry="13" transform="rotate(-14 84 114)" fill={cloth} stroke={clothEdge} {...line} />
          <circle cx="33" cy="126" r="6" fill={skin} stroke={skinEdge} {...line} />
          <circle cx="87" cy="126" r="6" fill={skin} stroke={skinEdge} {...line} />
        </>
      )}

      {/* Badan */}
      <path d="M35 134 Q33 98 60 94 Q87 98 85 134 Z" fill={cloth} stroke={clothEdge} {...line} />
      <path d="M43 104 Q46 100 52 99" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M52 97 L60 106 L68 97" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="72" cy="114" r="4.6" fill={GOLD} stroke={shade(GOLD, -0.3)} strokeWidth=".8" />
      <circle cx="70.8" cy="112.6" r="1.3" fill="#fff" opacity=".6" />
      <text x="72" y="116.4" textAnchor="middle" fontSize="6" fontWeight="800" fill="#fff" fontFamily="sans-serif">E</text>

      {/* Kepala */}
      {hijab ? (
        <>
          <path d="M19 62 Q17 16 60 16 Q103 16 101 62 L104 100 Q60 115 16 100 Z" fill={hair} stroke={hairEdge} {...line} />
          <circle cx="60" cy="60" r="27" fill={skin} stroke={skinEdge} {...line} />
          <path d="M31 56 Q33 26 60 26 Q87 26 89 56 Q79 39 60 39 Q41 39 31 56 Z" fill={hair} stroke={hairEdge} {...line} />
          <path d="M34 46 Q42 32 58 30" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="27.5" cy="62" r="5.5" fill={skin} stroke={skinEdge} {...line} />
          <circle cx="92.5" cy="62" r="5.5" fill={skin} stroke={skinEdge} {...line} />
          <circle cx="60" cy="58" r="33" fill={skin} stroke={skinEdge} {...line} />
          {a.style === "pendek" && <path d="M26 57 Q22 19 60 19 Q98 19 94 57 Q91 41 80 37 Q70 46 54 42 Q40 39 30 50 Z" fill={hair} stroke={hairEdge} {...line} />}
          {a.style === "jambul" && <path d="M26 57 Q22 22 49 18 Q55 3 75 11 Q98 20 94 57 Q89 39 76 37 Q62 43 48 39 Q35 41 26 57 Z" fill={hair} stroke={hairEdge} {...line} />}
          {(a.style === "panjang" || a.style === "kuncir") && <path d="M26 61 Q24 20 60 20 Q96 20 94 61 Q87 37 68 35 Q60 46 46 43 Q33 45 26 61 Z" fill={hair} stroke={hairEdge} {...line} />}
          <path d="M38 28 Q48 21 60 21" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
          {a.style === "kuncir" && <circle cx="88" cy="34" r="4.2" fill={GOLD} stroke={shade(GOLD, -0.3)} strokeWidth=".8" />}
        </>
      )}

      {/* Topi ulang tahun (hadiah ulang tahun, SQL 083) */}
      {hat && (
        <g>
          <path d="M50 27 L70 4 L84 24 Q67 32 50 27 Z" fill={GOLD} stroke={shade(GOLD, -0.35)} strokeWidth="1" strokeLinejoin="round" />
          <path d="M56 21 L74 11 M61 27 L78 16 M69 29 L82 21" stroke="#8B2220" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="70" cy="4" r="3.6" fill="#E5677D" stroke="#fff" strokeWidth=".8" />
        </g>
      )}

      {/* Wajah */}
      <Face mood={mood} iris={`url(#${id}e)`} />
      <ellipse cx="60" cy="69.5" rx="1.8" ry="1.2" fill={skinEdge} opacity=".6" />
      {happy && (
        <>
          <ellipse cx="41" cy="72" rx="5.5" ry="3.2" fill={BLUSH} opacity=".5" />
          <ellipse cx="79" cy="72" rx="5.5" ry="3.2" fill={BLUSH} opacity=".5" />
        </>
      )}

      {/* Tambahan suasana */}
      {mood === "girang" && (
        <g fill={GOLD}>
          <path d="M12 30 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" className="av-twinkle" />
          <path d="M106 20 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 Z" className="av-twinkle" />
        </g>
      )}
      {mood === "sedih" && <path d="M44 70 Q40.5 76.5 44 80 Q47.5 76.5 44 70 Z" fill="#8DC2EE" stroke="#5E9BCB" strokeWidth=".6" />}
      {mood === "lesu" && (
        <g fill={INK} opacity=".55" fontFamily="sans-serif" fontWeight="700">
          <text x="94" y="30" fontSize="10">z</text>
          <text x="102" y="20" fontSize="7">z</text>
        </g>
      )}
      {mood === "kangen" && <path d="M98 26 q-6 -7 -11 -2 q-5 5 11 15 q16 -10 11 -15 q-5 -5 -11 2 Z" fill="#E5677D" className="av-twinkle" />}
      {mood === "lapar" && (
        <g>
          <circle cx="99" cy="28" r="9.5" fill="#fff" stroke={INK} strokeOpacity=".15" />
          <text x="99" y="31.5" textAnchor="middle" fontSize="10">🍚</text>
        </g>
      )}
    </svg>
  );
}

/** Mata besar berkilau (gaya chibi). */
function Eye({ cx, iris, r = 5.2, cy = 62 }: { cx: number; iris: string; r?: number; cy?: number }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={r} ry={r * 1.15} fill={iris} />
      <circle cx={cx + r * 0.32} cy={cy - r * 0.42} r={r * 0.4} fill="#fff" />
      <circle cx={cx - r * 0.38} cy={cy + r * 0.45} r={r * 0.17} fill="#fff" opacity=".85" />
    </g>
  );
}

function Face({ mood, iris }: { mood: Mood; iris: string }) {
  const stroke = { stroke: INK, strokeWidth: 2.6, strokeLinecap: "round" as const, fill: "none" };
  switch (mood) {
    case "girang":
      return (
        <>
          <path d="M42 63 Q47.5 55 53 63" {...stroke} strokeWidth={3} />
          <path d="M67 63 Q72.5 55 78 63" {...stroke} strokeWidth={3} />
          <path d="M50 73 Q60 89 70 73 Z" fill="#5A1E1C" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M54.5 80 Q60 85.5 65.5 80 Q60 77.5 54.5 80 Z" fill="#E5677D" />
          <path d="M52 74 L68 74" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".9" />
        </>
      );
    case "senang":
      return (
        <>
          <path d="M43 63 Q47.5 57 52 63" {...stroke} strokeWidth={2.8} />
          <path d="M68 63 Q72.5 57 77 63" {...stroke} strokeWidth={2.8} />
          <path d="M52 74 Q60 82 68 74" {...stroke} />
        </>
      );
    case "ceria":
      return (
        <>
          <Eye cx={47.5} iris={iris} />
          <Eye cx={72.5} iris={iris} />
          <path d="M53 74 Q60 80.5 67 74" {...stroke} />
        </>
      );
    case "lapar":
      return (
        <>
          <Eye cx={47.5} iris={iris} r={4.8} />
          <Eye cx={72.5} iris={iris} r={4.8} />
          <path d="M54 77 Q57 75 60 77 Q63 79 66 77" {...stroke} strokeWidth={2.2} />
        </>
      );
    case "sedih":
      return (
        <>
          <path d="M41 54 L52 51" {...stroke} strokeWidth={2} />
          <path d="M79 54 L68 51" {...stroke} strokeWidth={2} />
          <Eye cx={47.5} cy={63} iris={iris} r={4.6} />
          <Eye cx={72.5} cy={63} iris={iris} r={4.6} />
          <path d="M53 79 Q60 73 67 79" {...stroke} />
        </>
      );
    case "lesu":
      return (
        <>
          <path d="M42 62 Q47.5 66 53 62" {...stroke} />
          <path d="M67 62 Q72.5 66 78 62" {...stroke} />
          <ellipse cx="60" cy="77.5" rx="3" ry="3.6" fill="#5A1E1C" />
        </>
      );
    case "kangen":
      return (
        <>
          <path d="M41 52 L52 50" {...stroke} strokeWidth={2} />
          <path d="M79 52 L68 50" {...stroke} strokeWidth={2} />
          <Eye cx={47.5} iris={iris} r={6} />
          <Eye cx={72.5} iris={iris} r={6} />
          <path d="M54 76 Q60 80 66 76" {...stroke} />
        </>
      );
  }
}
