import type { AvatarConfig, Mood } from "@/lib/avatar";

const INK = "#2B1715";
const BLUSH = "#F2878A";
const GOLD = "#D4A53A";

/** Baju dari Toko Avatar: warna kain (+ lengan) menggantikan warna baju bawaan. Tanpa logo/merek apa pun. */
const BODY: Record<string, { cloth: string; sleeve?: string }> = {
  koko: { cloth: "#F3EFE6" },
  hoodie: { cloth: "#56677A" },
  batik: { cloth: "#7A4A26" },
  jersey_merah: { cloth: "#D2232A" },
  jersey_merahputih: { cloth: "#D2232A", sleeve: "#F7F7F5" },
  jas: { cloth: "#24324A" },
};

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
export function TemanTumbuh({ a: a0, mood = "ceria", size = 160, still = false, className = "", hat = false, stage: stageProp, sleep = false }: { /** Tidur: mata terpejam dan tersenyum tipis, apa pun suasana hatinya. */ sleep?: boolean; a: AvatarConfig; mood?: Mood; size?: number; still?: boolean; className?: string; hat?: boolean; stage?: number }) {
  const stage = stageProp ?? a0.stage;
  // Tahap tumbuh (lib/growth.ts): bayi = rambut jambul kecil + empeng; sesepuh = rambut perak.
  const baby = stage !== undefined && stage <= 1;
  const elder = stage !== undefined && stage >= 11 && a0.style !== "hijab";
  const a1: AvatarConfig = baby ? { ...a0, style: "pendek" } : elder ? { ...a0, hair: "#D9D6D0" } : a0;
  const body = a1.wear?.body ? BODY[a1.wear.body] : undefined;
  const a: AvatarConfig = body ? { ...a1, outfit: body.cloth } : a1;
  const hijab = a.style === "hijab";
  if (sleep) mood = "senang";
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
  const sleeve = body?.sleeve ?? cloth;
  const sleeveEdge = body?.sleeve ? shade(body.sleeve, -0.3) : clothEdge;
  const line = { strokeWidth: 1.2, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 140" width={size} height={(size * 140) / 120} role="img" aria-label={`${a.name}, Teman Tumbuh (${sleep ? "tidur" : mood})`} className={`${still ? "" : MOTION[mood]} ${className}`}>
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
          <ellipse cx="31" cy="99" rx="6.5" ry="13" transform="rotate(40 31 99)" fill={sleeve} stroke={sleeveEdge} {...line} />
          <ellipse cx="89" cy="99" rx="6.5" ry="13" transform="rotate(-40 89 99)" fill={sleeve} stroke={sleeveEdge} {...line} />
          <circle cx="23" cy="89" r="6" fill={skin} stroke={skinEdge} {...line} />
          <circle cx="97" cy="89" r="6" fill={skin} stroke={skinEdge} {...line} />
        </>
      ) : (
        <>
          <ellipse cx="36" cy="114" rx="6.5" ry="13" transform="rotate(14 36 114)" fill={sleeve} stroke={sleeveEdge} {...line} />
          <ellipse cx="84" cy="114" rx="6.5" ry="13" transform="rotate(-14 84 114)" fill={sleeve} stroke={sleeveEdge} {...line} />
          <circle cx="33" cy="126" r="6" fill={skin} stroke={skinEdge} {...line} />
          <circle cx="87" cy="126" r="6" fill={skin} stroke={skinEdge} {...line} />
        </>
      )}

      {/* Badan */}
      <path d="M35 134 Q33 98 60 94 Q87 98 85 134 Z" fill={cloth} stroke={clothEdge} {...line} />
      <path d="M43 104 Q46 100 52 99" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2.4" strokeLinecap="round" />
      {a.wear?.body ? (
        <BodyDetail k={a.wear.body} />
      ) : (
        <>
          <path d="M52 97 L60 106 L68 97" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="72" cy="114" r="4.6" fill={GOLD} stroke={shade(GOLD, -0.3)} strokeWidth=".8" />
          <circle cx="70.8" cy="112.6" r="1.3" fill="#fff" opacity=".6" />
          <text x="72" y="116.4" textAnchor="middle" fontSize="6" fontWeight="800" fill="#fff" fontFamily="sans-serif">E</text>
        </>
      )}

      {/* Barang bawaan (Toko Avatar) */}
      {a.wear?.item && <HeldItem k={a.wear.item} up={up} />}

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
          {a.style === "pendek" && !baby && <path d="M26 57 Q22 19 60 19 Q98 19 94 57 Q91 41 80 37 Q70 46 54 42 Q40 39 30 50 Z" fill={hair} stroke={hairEdge} {...line} />}
          {baby && <path d="M55 27 Q52 15 62 14 Q70 14 68 21 Q64 17 60 20 Q63 24 58 28 Z" fill={hair} stroke={hairEdge} {...line} />}
          {stage === 10 && !hijab && <path d="M40 30 Q50 24 62 23" fill="none" stroke="#E8E4DC" strokeWidth="2.4" strokeLinecap="round" />}
          {a.style === "jambul" && <path d="M26 57 Q22 22 49 18 Q55 3 75 11 Q98 20 94 57 Q89 39 76 37 Q62 43 48 39 Q35 41 26 57 Z" fill={hair} stroke={hairEdge} {...line} />}
          {(a.style === "panjang" || a.style === "kuncir") && <path d="M26 61 Q24 20 60 20 Q96 20 94 61 Q87 37 68 35 Q60 46 46 43 Q33 45 26 61 Z" fill={hair} stroke={hairEdge} {...line} />}
          <path d="M38 28 Q48 21 60 21" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
          {a.style === "kuncir" && <circle cx="88" cy="34" r="4.2" fill={GOLD} stroke={shade(GOLD, -0.3)} strokeWidth=".8" />}
        </>
      )}

      {/* Topi / hiasan kepala (Toko Avatar). Topi ulang tahun didahulukan. */}
      {!hat && a.wear?.head && <HeadItem k={a.wear.head} top={hijab ? 18 : 21} hijab={hijab} />}

      {/* Topi ulang tahun (hadiah ulang tahun, SQL 083) */}
      {hat && (
        <g>
          <path d="M50 27 L70 4 L84 24 Q67 32 50 27 Z" fill={GOLD} stroke={shade(GOLD, -0.35)} strokeWidth="1" strokeLinejoin="round" />
          <path d="M56 21 L74 11 M61 27 L78 16 M69 29 L82 21" stroke="#8B2220" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="70" cy="4" r="3.6" fill="#E5677D" stroke="#fff" strokeWidth=".8" />
        </g>
      )}

      {/* Wajah */}
      {sleep ? <Asleep /> : <Face mood={mood} iris={`url(#${id}e)`} />}
      {stage === 0 && mood !== "girang" && (
        <g>
          <ellipse cx="60" cy="77" rx="7" ry="4.2" fill="#8DC2EE" stroke="#5E9BCB" strokeWidth=".8" />
          <circle cx="60" cy="77" r="2.2" fill="#fff" opacity=".8" />
        </g>
      )}
      <ellipse cx="60" cy="69.5" rx="1.8" ry="1.2" fill={skinEdge} opacity=".6" />
      {happy && (
        <>
          <ellipse cx="41" cy="72" rx="5.5" ry="3.2" fill={BLUSH} opacity=".5" />
          <ellipse cx="79" cy="72" rx="5.5" ry="3.2" fill={BLUSH} opacity=".5" />
        </>
      )}

      {a.wear?.face && <FaceItem k={a.wear.face} />}

      {/* Tambahan suasana */}
      {mood === "girang" && (
        <g fill={GOLD}>
          <path d="M12 30 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" className="av-twinkle" />
          <path d="M106 20 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 Z" className="av-twinkle" />
        </g>
      )}
      {mood === "sedih" && <path d="M44 68 Q39 77 44 82 Q49 77 44 68 Z" fill="#8DC2EE" stroke="#5E9BCB" strokeWidth=".6" />}
      {mood === "lesu" && (
        <g fill={INK} opacity=".55" fontFamily="sans-serif" fontWeight="700">
          <text x="92" y="32" fontSize="15">z</text>
          <text x="104" y="18" fontSize="11">z</text>
        </g>
      )}
      {mood === "kangen" && <path d="M101 20 q-8 -9 -14.5 -2.6 q-6.5 6.5 14.5 19.5 q21 -13 14.5 -19.5 q-6.5 -6.5 -14.5 2.6 Z" fill="#E5677D" className="av-twinkle" />}
      {mood === "lapar" && (
        <g>
          <circle cx="102" cy="22" r="15" fill="#fff" stroke={INK} strokeOpacity=".15" />
          <circle cx="90" cy="37" r="3" fill="#fff" stroke={INK} strokeOpacity=".15" />
          <text x="102" y="27.5" textAnchor="middle" fontSize="16">🍚</text>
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

function Asleep() {
  const line = { stroke: INK, strokeWidth: 2.6, strokeLinecap: "round" as const, fill: "none" };
  return (
    <>
      <path d="M42 62 Q47.5 67 53 62" {...line} />
      <path d="M67 62 Q72.5 67 78 62" {...line} />
      <path d="M56 76 Q60 79 64 76" {...line} strokeWidth={2.2} />
    </>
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

/** Hiasan kepala Toko Avatar. top = garis atas kepala (hijab lebih tinggi). */
/** Detail baju (Toko Avatar, slot "body"). Digambar di atas badan, di bawah kepala. */
function BodyDetail({ k }: { k: string }) {
  const num = (n: string, x = 60) => (
    <text x={x} y="124" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff" fontFamily="sans-serif" stroke="#8E1418" strokeWidth=".6">
      {n}
    </text>
  );
  switch (k) {
    case "koko":
      return (
        <>
          <path d="M53 96 Q60 100 67 96 L67 99 Q60 103 53 99 Z" fill="#fff" stroke="#C9B98F" strokeWidth=".8" />
          <path d="M60 101 L60 133" stroke={GOLD} strokeWidth="1.6" />
          {[107, 114, 121, 128].map((y) => (
            <circle key={y} cx="60" cy={y} r="1.3" fill="#fff" stroke="#B89B55" strokeWidth=".6" />
          ))}
          <path d="M55 103 Q57 112 55 121 M65 103 Q63 112 65 121" fill="none" stroke={GOLD} strokeWidth=".9" strokeDasharray="1.5 1.5" />
        </>
      );
    case "hoodie":
      return (
        <>
          <path d="M45 99 Q60 108 75 99 Q72 94 60 94 Q48 94 45 99 Z" fill="#46566A" stroke="#33404F" strokeWidth="1" />
          <path d="M55 103 L54 114 M65 103 L66 114" stroke="#E9EEF3" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="54" cy="115" r="1.2" fill="#E9EEF3" />
          <circle cx="66" cy="115" r="1.2" fill="#E9EEF3" />
          <path d="M46 121 Q60 118 74 121 L72 131 Q60 133 48 131 Z" fill="#4E5F72" stroke="#33404F" strokeWidth=".9" />
        </>
      );
    case "batik":
      return (
        <>
          <path d="M52 96 L60 104 L68 96" fill="none" stroke="#F2D9A2" strokeWidth="1.8" strokeLinejoin="round" />
          {[
            [45, 110],
            [60, 113],
            [75, 110],
            [50, 124],
            [70, 124],
          ].map(([x, y]) => (
            <g key={`${x}${y}`} fill="none" stroke="#E7B95C" strokeWidth="1">
              <circle cx={x} cy={y} r="3.6" />
              <path d={`M${x - 2} ${y} Q${x} ${y - 2.5} ${x + 2} ${y} Q${x} ${y + 2.5} ${x - 2} ${y}`} />
            </g>
          ))}
          <path d="M38 118 L44 112 M76 112 L82 118 M55 131 L60 126 L65 131" fill="none" stroke="#C98B3B" strokeWidth="1" />
        </>
      );
    case "jersey_merah":
      return (
        <>
          <path d="M51 96 Q60 103 69 96" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M38 108 L38 133 M82 108 L82 133" stroke="#fff" strokeWidth="1.6" opacity=".9" />
          {num("7")}
        </>
      );
    case "jersey_merahputih":
      return (
        <>
          <path d="M51 96 Q60 103 69 96" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M35.5 126 Q60 122 84.5 126 L85 134 L35 134 Z" fill="#F7F7F5" />
          {num("10")}
        </>
      );
    case "jas":
      return (
        <>
          <path d="M52 96 L60 116 L68 96 Z" fill="#F7F7F5" />
          <path d="M58 101 L62 101 L61.4 104 L63 117 L60 121 L57 117 L58.6 104 Z" fill="#B8262B" />
          <path d="M51 96 L58 116 L49 108 Z M69 96 L62 116 L71 108 Z" fill="#1A2538" stroke="#101826" strokeWidth=".8" />
          {[121, 128].map((y) => (
            <circle key={y} cx="60" cy={y} r="1.3" fill={GOLD} />
          ))}
        </>
      );
    default:
      return null;
  }
}

function HeadItem({ k, top: t, hijab }: { k: string; top: number; hijab: boolean }) {
  const edge = { strokeWidth: 1, strokeLinejoin: "round" as const };
  switch (k) {
    case "peci":
      return (
        <g>
          <path d={`M41 ${t + 12} L43 ${t - 1} Q60 ${t - 5} 77 ${t - 1} L79 ${t + 12} Q60 ${t + 8} 41 ${t + 12} Z`} fill="#1F1B1A" stroke="#000" {...edge} />
          <path d={`M42 ${t + 9} Q60 ${t + 5} 78 ${t + 9}`} stroke={GOLD} strokeWidth="1.6" fill="none" />
          <path d={`M47 ${t + 1} Q56 ${t - 2} 64 ${t - 1}`} stroke="#fff" strokeOpacity=".25" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
    case "bros_bunga": {
      const x = hijab ? 82 : 84;
      const y = hijab ? 40 : 34;
      return (
        <g>
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx={x} cy={y - 4.5} rx="3.2" ry="4.6" fill="#F29BB0" stroke="#D9668A" strokeWidth=".7" transform={`rotate(${r} ${x} ${y})`} />
          ))}
          <circle cx={x} cy={y} r="2.8" fill={GOLD} stroke={shade(GOLD, -0.3)} strokeWidth=".6" />
        </g>
      );
    }
    case "topi_pet":
      return (
        <g>
          <path d={`M80 ${t + 11} Q100 ${t + 9} 105 ${t + 15} Q93 ${t + 20} 80 ${t + 16} Z`} fill={shade("#8B2220", -0.25)} stroke="#4A100F" {...edge} />
          <path d={`M33 ${t + 15} Q34 ${t - 7} 60 ${t - 8} Q86 ${t - 7} 88 ${t + 15} Q60 ${t + 9} 33 ${t + 15} Z`} fill="#8B2220" stroke="#4A100F" {...edge} />
          <circle cx="60" cy={t - 7} r="2" fill={GOLD} />
          <path d={`M41 ${t + 2} Q48 ${t - 4} 58 ${t - 5}`} stroke="#fff" strokeOpacity=".3" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <text x="61" y={t + 8} textAnchor="middle" fontSize="8" fontWeight="800" fill={GOLD} fontFamily="sans-serif">E</text>
        </g>
      );
    case "topi_koki":
      return (
        <g fill="#FFFFFF" stroke="#CFC7BC" strokeWidth="1">
          <circle cx="46" cy={t - 4} r="9" />
          <circle cx="74" cy={t - 4} r="9" />
          <circle cx="60" cy={t - 9} r="11" />
          <path d={`M42 ${t + 12} L42 ${t} L78 ${t} L78 ${t + 12} Q60 ${t + 9} 42 ${t + 12} Z`} />
        </g>
      );
    case "topi_wisuda":
      return (
        <g>
          <path d={`M42 ${t + 12} L42 ${t + 1} Q60 ${t + 5} 78 ${t + 1} L78 ${t + 12} Q60 ${t + 16} 42 ${t + 12} Z`} fill="#1F1B1A" stroke="#000" {...edge} />
          <path d={`M60 ${t - 11} L95 ${t} L60 ${t + 8} L25 ${t} Z`} fill="#2B2523" stroke="#000" {...edge} />
          <path d={`M60 ${t - 2} L90 ${t + 2} L90 ${t + 15}`} stroke={GOLD} strokeWidth="1.6" fill="none" />
          <circle cx="90" cy={t + 16} r="2.4" fill={GOLD} />
        </g>
      );
    case "mahkota":
      return (
        <g>
          <path d={`M41 ${t + 11} L38 ${t - 8} L50 ${t + 1} L60 ${t - 12} L70 ${t + 1} L82 ${t - 8} L79 ${t + 11} Q60 ${t + 7} 41 ${t + 11} Z`} fill={GOLD} stroke={shade(GOLD, -0.35)} {...edge} />
          <circle cx="60" cy={t + 4} r="2.6" fill="#E5677D" stroke="#fff" strokeWidth=".6" />
          <circle cx="48" cy={t + 6} r="1.8" fill="#5CB3E6" />
          <circle cx="72" cy={t + 6} r="1.8" fill="#5CB3E6" />
          <path d={`M44 ${t + 2} L46 ${t - 3}`} stroke="#fff" strokeOpacity=".6" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
  }
  return null;
}

/** Kacamata (Toko Avatar). */
function FaceItem({ k }: { k: string }) {
  if (k === "kacamata_hitam")
    return (
      <g>
        <rect x="37.5" y="56" width="20" height="13" rx="5" fill="#1F1B1A" stroke="#000" strokeWidth="1" />
        <rect x="62.5" y="56" width="20" height="13" rx="5" fill="#1F1B1A" stroke="#000" strokeWidth="1" />
        <path d="M57.5 61 Q60 59 62.5 61" stroke="#1F1B1A" strokeWidth="2" fill="none" />
        <path d="M41 59 L46 59 M66 59 L71 59" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    );
  if (k === "kacamata")
    return (
      <g fill="#fff" fillOpacity=".18" stroke="#5A3A26" strokeWidth="1.8">
        <circle cx="47.5" cy="62.5" r="8.5" />
        <circle cx="72.5" cy="62.5" r="8.5" />
        <path d="M56 61 Q60 58.5 64 61" fill="none" />
      </g>
    );
  return null;
}

/** Barang di tangan kanan (Toko Avatar). */
function HeldItem({ k, up }: { k: string; up: boolean }) {
  const x = up ? 100 : 90;
  const y = up ? 96 : 118;
  switch (k) {
    case "buku":
      return (
        <g transform={`rotate(-12 ${x} ${y})`}>
          <rect x={x - 7} y={y - 9} width="14" height="18" rx="1.5" fill="#4A5D8A" stroke="#2C3A5E" strokeWidth="1" />
          <rect x={x - 5} y={y - 7} width="10" height="3" rx="1" fill={GOLD} />
          <path d={`M${x + 5} ${y - 9} L${x + 5} ${y + 9}`} stroke="#fff" strokeOpacity=".5" />
        </g>
      );
    case "celengan":
      return (
        <g>
          <ellipse cx={x + 1} cy={y} rx="9" ry="7" fill="#F29BB0" stroke="#D9668A" strokeWidth="1" />
          <circle cx={x + 9} cy={y - 1} r="2.6" fill="#F7B7C6" stroke="#D9668A" strokeWidth=".8" />
          <rect x={x - 2} y={y - 7.5} width="5" height="1.6" rx=".8" fill="#8B2220" />
          <circle cx={x + 4} cy={y - 2} r=".9" fill={INK} />
          <circle cx={x - 1} cy={y - 11} r="2.6" fill={GOLD} stroke={shade(GOLD, -0.3)} strokeWidth=".6" />
        </g>
      );
    case "tas":
      return (
        <g>
          <path d={`M${x - 4} ${y - 10} Q${x + 1} ${y - 16} ${x + 6} ${y - 10}`} stroke="#5A3A26" strokeWidth="2" fill="none" />
          <rect x={x - 7} y={y - 10} width="16" height="18" rx="4" fill="#D4A53A" stroke={shade(GOLD, -0.35)} strokeWidth="1" />
          <rect x={x - 4} y={y - 1} width="10" height="6" rx="2" fill={shade(GOLD, -0.15)} />
        </g>
      );
    case "bunga_mawar":
      return (
        <g>
          <path d={`M${x} ${y + 9} L${x} ${y - 4}`} stroke="#3F8A4A" strokeWidth="1.8" />
          <path d={`M${x} ${y + 2} Q${x + 6} ${y - 1} ${x + 7} ${y + 4} Q${x + 3} ${y + 5} ${x} ${y + 2} Z`} fill="#5DAA62" />
          <circle cx={x} cy={y - 7} r="5.4" fill="#D94A5E" stroke="#A82D40" strokeWidth=".8" />
          <path d={`M${x - 2.5} ${y - 7.5} Q${x} ${y - 10} ${x + 2.5} ${y - 7.5} Q${x} ${y - 5} ${x - 2.5} ${y - 7.5}`} fill="none" stroke="#A82D40" strokeWidth=".8" />
        </g>
      );
    case "bintang_perdana":
      return (
        <g>
          <path d={`M${x} ${y + 9} L${x} ${y - 2}`} stroke={shade(GOLD, -0.3)} strokeWidth="1.8" />
          <path d={`M${x} ${y - 16} l3 6.5 l7 .8 l-5.3 4.7 l1.5 7 l-6.2 -3.6 l-6.2 3.6 l1.5 -7 l-5.3 -4.7 l7 -.8 Z`} fill={GOLD} stroke={shade(GOLD, -0.35)} strokeWidth=".9" strokeLinejoin="round" />
          <circle cx={x - 1.5} cy={y - 9} r="1.3" fill="#fff" opacity=".7" />
        </g>
      );
    case "ketupat":
      return (
        <g>
          <path d={`M${x} ${y - 12} L${x + 9} ${y - 2} L${x} ${y + 8} L${x - 9} ${y - 2} Z`} fill="#9CC46B" stroke="#5E8A34" strokeWidth="1" />
          <path d={`M${x - 4.5} ${y - 7} L${x + 4.5} ${y + 3} M${x + 4.5} ${y - 7} L${x - 4.5} ${y + 3}`} stroke="#5E8A34" strokeWidth="1" />
          <path d={`M${x} ${y + 8} Q${x + 2} ${y + 12} ${x - 1} ${y + 14}`} stroke="#5E8A34" strokeWidth="1.2" fill="none" />
        </g>
      );
    case "bendera":
      return (
        <g>
          <path d={`M${x - 2} ${y + 9} L${x - 2} ${y - 18}`} stroke="#8A8A8A" strokeWidth="1.6" strokeLinecap="round" />
          <rect x={x - 1.2} y={y - 17} width="15" height="5" fill="#D7262E" />
          <rect x={x - 1.2} y={y - 12} width="15" height="5" fill="#FFFFFF" stroke="#E2E2E2" strokeWidth=".5" />
        </g>
      );
    case "piala":
      return (
        <g>
          <path d={`M${x - 7} ${y - 12} L${x + 7} ${y - 12} Q${x + 7} ${y - 1} ${x} ${y} Q${x - 7} ${y - 1} ${x - 7} ${y - 12} Z`} fill={GOLD} stroke={shade(GOLD, -0.35)} strokeWidth="1" />
          <path d={`M${x - 7} ${y - 10} Q${x - 12} ${y - 9} ${x - 7} ${y - 4} M${x + 7} ${y - 10} Q${x + 12} ${y - 9} ${x + 7} ${y - 4}`} stroke={shade(GOLD, -0.2)} strokeWidth="1.6" fill="none" />
          <rect x={x - 1.5} y={y} width="3" height="4" fill={shade(GOLD, -0.2)} />
          <rect x={x - 5} y={y + 4} width="10" height="3.5" rx="1" fill="#8B2220" />
          <path d={`M${x - 4} ${y - 10} L${x - 3} ${y - 5}`} stroke="#fff" strokeOpacity=".6" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
  }
  return null;
}
