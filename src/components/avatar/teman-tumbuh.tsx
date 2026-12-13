import type { AvatarConfig, Mood } from "@/lib/avatar";

const INK = "#3B2320";
const BLUSH = "#F08A8A";
const GOLD = "#D4A53A";

/** Gerak halus sesuai suasana hati (lihat globals.css: av-bob, av-hop, av-sway). */
const MOTION: Record<Mood, string> = { girang: "av-hop", senang: "av-bob", ceria: "av-bob", kangen: "av-bob", lapar: "av-bob", sedih: "av-sway", lesu: "av-sway" };

/**
 * Teman Tumbuh: avatar kartun EClub (desain orisinal, SVG ringan tanpa gambar).
 * Bisa dipakai di server maupun klien.
 */
export function TemanTumbuh({ a, mood = "ceria", size = 160, still = false, className = "" }: { a: AvatarConfig; mood?: Mood; size?: number; still?: boolean; className?: string }) {
  const hijab = a.style === "hijab";
  const up = mood === "girang";
  const happy = mood === "girang" || mood === "senang" || mood === "ceria" || mood === "kangen";
  return (
    <svg viewBox="0 0 120 140" width={size} height={(size * 140) / 120} role="img" aria-label={`${a.name}, Teman Tumbuh (${mood})`} className={`${still ? "" : MOTION[mood]} ${className}`}>
      <ellipse cx="60" cy="134" rx="30" ry="4.5" fill="#000" opacity=".12" />

      {/* Rambut belakang */}
      {a.style === "panjang" && <path d="M24 58 Q22 20 60 20 Q98 20 96 58 L98 106 Q86 112 78 102 L42 102 Q34 112 22 106 Z" fill={a.hair} />}
      {a.style === "kuncir" && <path d="M86 36 Q114 40 108 76 Q104 94 96 88 Q102 66 84 50 Z" fill={a.hair} />}

      {/* Lengan */}
      {up ? (
        <>
          <ellipse cx="30" cy="98" rx="6" ry="13" transform="rotate(40 30 98)" fill={a.outfit} />
          <ellipse cx="90" cy="98" rx="6" ry="13" transform="rotate(-40 90 98)" fill={a.outfit} />
          <circle cx="22" cy="88" r="5.5" fill={a.skin} />
          <circle cx="98" cy="88" r="5.5" fill={a.skin} />
        </>
      ) : (
        <>
          <ellipse cx="35" cy="114" rx="6" ry="13" transform="rotate(14 35 114)" fill={a.outfit} />
          <ellipse cx="85" cy="114" rx="6" ry="13" transform="rotate(-14 85 114)" fill={a.outfit} />
          <circle cx="32" cy="126" r="5.5" fill={a.skin} />
          <circle cx="88" cy="126" r="5.5" fill={a.skin} />
        </>
      )}

      {/* Badan */}
      <path d="M34 133 Q32 98 60 94 Q88 98 86 133 Z" fill={a.outfit} />
      <path d="M52 97 L60 106 L68 97" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="72" cy="114" r="4.2" fill={GOLD} />
      <text x="72" y="116.4" textAnchor="middle" fontSize="6" fontWeight="700" fill="#fff" fontFamily="sans-serif">E</text>

      {/* Kepala */}
      {hijab ? (
        <>
          <path d="M20 64 Q18 18 60 18 Q102 18 100 64 L103 100 Q60 114 17 100 Z" fill={a.hair} />
          <circle cx="60" cy="61" r="26" fill={a.skin} />
          <path d="M32 56 Q34 28 60 28 Q86 28 88 56 Q78 40 60 40 Q42 40 32 56 Z" fill={a.hair} />
          <path d="M36 50 Q44 38 60 38" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="28.5" cy="62" r="5" fill={a.skin} />
          <circle cx="91.5" cy="62" r="5" fill={a.skin} />
          <circle cx="60" cy="58" r="32" fill={a.skin} />
          {a.style === "pendek" && <path d="M27 56 Q24 22 60 22 Q96 22 93 56 Q90 42 80 38 Q70 46 54 42 Q40 40 30 50 Z" fill={a.hair} />}
          {a.style === "jambul" && <path d="M27 56 Q24 24 50 20 Q56 6 74 13 Q97 22 93 56 Q88 40 76 38 Q62 44 48 40 Q36 42 27 56 Z" fill={a.hair} />}
          {(a.style === "panjang" || a.style === "kuncir") && <path d="M27 60 Q25 22 60 22 Q95 22 93 60 Q86 38 68 36 Q60 46 46 44 Q34 46 27 60 Z" fill={a.hair} />}
          {a.style === "kuncir" && <circle cx="88" cy="36" r="4" fill={GOLD} />}
        </>
      )}

      {/* Wajah */}
      <Face mood={mood} />
      {happy && (
        <>
          <ellipse cx="42" cy="72" rx="5" ry="3" fill={BLUSH} opacity=".45" />
          <ellipse cx="78" cy="72" rx="5" ry="3" fill={BLUSH} opacity=".45" />
        </>
      )}

      {/* Tambahan suasana */}
      {mood === "girang" && (
        <g fill={GOLD}>
          <path d="M14 30 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" className="av-twinkle" />
          <path d="M104 22 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 Z" className="av-twinkle" />
        </g>
      )}
      {mood === "sedih" && <path d="M45 68 Q42 74 45 77 Q48 74 45 68 Z" fill="#7FB3E0" />}
      {mood === "lesu" && (
        <g fill={INK} opacity=".55" fontFamily="sans-serif" fontWeight="700">
          <text x="94" y="30" fontSize="10">z</text>
          <text x="102" y="20" fontSize="7">z</text>
        </g>
      )}
      {mood === "kangen" && <path d="M98 26 q-6 -7 -11 -2 q-5 5 11 15 q16 -10 11 -15 q-5 -5 -11 2 Z" fill="#E5677D" className="av-twinkle" />}
      {mood === "lapar" && (
        <g>
          <circle cx="98" cy="30" r="9" fill="#fff" stroke={INK} strokeOpacity=".15" />
          <text x="98" y="33.5" textAnchor="middle" fontSize="10">🍚</text>
        </g>
      )}
    </svg>
  );
}

function Face({ mood }: { mood: Mood }) {
  const stroke = { stroke: INK, strokeWidth: 2.6, strokeLinecap: "round" as const, fill: "none" };
  const dot = (cx: number, r = 3.4) => (
    <g key={cx}>
      <circle cx={cx} cy="62" r={r} fill={INK} />
      <circle cx={cx + 1.2} cy="60.6" r={r / 3} fill="#fff" />
    </g>
  );
  switch (mood) {
    case "girang":
      return (
        <>
          <path d="M43 63 Q48 56 53 63" {...stroke} />
          <path d="M67 63 Q72 56 77 63" {...stroke} />
          <path d="M50 72 Q60 88 70 72 Z" fill={INK} />
          <path d="M55 79 Q60 84 65 79 Q60 77 55 79 Z" fill="#E5677D" />
        </>
      );
    case "senang":
      return (
        <>
          <path d="M44 63 Q48 58 52 63" {...stroke} />
          <path d="M68 63 Q72 58 76 63" {...stroke} />
          <path d="M52 73 Q60 81 68 73" {...stroke} />
        </>
      );
    case "ceria":
      return (
        <>
          {dot(48)}
          {dot(72)}
          <path d="M52 73 Q60 81 68 73" {...stroke} />
        </>
      );
    case "lapar":
      return (
        <>
          {dot(48)}
          {dot(72)}
          <path d="M54 76 Q57 74 60 76 Q63 78 66 76" {...stroke} strokeWidth={2.2} />
        </>
      );
    case "sedih":
      return (
        <>
          <path d="M42 55 L52 52.5" {...stroke} strokeWidth={2} />
          <path d="M78 55 L68 52.5" {...stroke} strokeWidth={2} />
          {dot(48, 3)}
          {dot(72, 3)}
          <path d="M53 78 Q60 72 67 78" {...stroke} />
        </>
      );
    case "lesu":
      return (
        <>
          <path d="M43 62 Q48 65 53 62" {...stroke} />
          <path d="M67 62 Q72 65 77 62" {...stroke} />
          <ellipse cx="60" cy="77" rx="3" ry="3.6" fill={INK} />
        </>
      );
    case "kangen":
      return (
        <>
          <path d="M42 53 L52 51" {...stroke} strokeWidth={2} />
          <path d="M78 53 L68 51" {...stroke} strokeWidth={2} />
          <g>
            <circle cx="48" cy="62" r="4.8" fill={INK} />
            <circle cx="49.6" cy="60.2" r="1.7" fill="#fff" />
            <circle cx="46.6" cy="63.8" r=".9" fill="#fff" />
            <circle cx="72" cy="62" r="4.8" fill={INK} />
            <circle cx="73.6" cy="60.2" r="1.7" fill="#fff" />
            <circle cx="70.6" cy="63.8" r=".9" fill="#fff" />
          </g>
          <path d="M54 75 Q60 79 66 75" {...stroke} />
        </>
      );
  }
}
