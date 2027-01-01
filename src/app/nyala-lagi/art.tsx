/** Gambar halaman Nyala Lagi. Digambar sendiri dengan SVG supaya ringan dan tidak memakai foto orang lain. */

/** Malam hari: seseorang duduk sendirian, hanya diterangi layar HP. */
export function NightRoom({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 560" className={className} role="img" aria-label="Seseorang duduk sendirian di kamar gelap, menatap layar HP">
      <defs>
        <radialGradient id="nl-hp" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#f6dca6" stopOpacity=".6" /><stop offset="1" stopColor="#f6dca6" stopOpacity="0" /></radialGradient>
        <linearGradient id="nl-langit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2142" /><stop offset="1" stopColor="#5b3550" /></linearGradient>
      </defs>
      <rect x="352" y="40" width="224" height="250" rx="10" fill="#3a2426" />
      <rect x="364" y="52" width="200" height="226" rx="4" fill="url(#nl-langit)" />
      <circle cx="508" cy="106" r="25" fill="#f4ecdc" /><circle cx="497" cy="99" r="22" fill="#33264a" />
      {[[392, 84], [430, 124], [404, 164], [540, 170], [458, 78], [476, 176]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="2" fill="#f4ecdc" opacity=".8" />)}
      <path d="M364 278v-46h30v-20h34v34h26v-50h38v40h28v-24h44v66z" fill="#241722" />
      {[[404, 224], [414, 238], [464, 208], [476, 224], [532, 224], [548, 240]].map(([x, y]) => <rect key={`${x}`} x={x} y={y} width="5" height="7" fill="#e5b566" opacity=".75" />)}
      <path d="M464 52v226M364 165h200" stroke="#3a2426" strokeWidth="8" />
      <circle cx="262" cy="330" r="190" fill="url(#nl-hp)" />
      {/* kursi dan orang */}
      <path d="M92 300q0-26 24-26t26 26l12 128H92z" fill="#4a2a2b" /><path d="M100 428v92M196 440v80" stroke="#4a2a2b" strokeWidth="12" strokeLinecap="round" />
      <path d="M124 432c-8-84 0-146 50-166 40-14 66 14 70 60l8 106z" fill="#8b2220" />
      <path d="M130 426h132c22 0 34 12 34 32v62h-34v-50H146c-16 0-24-20-16-44z" fill="#33252a" />
      <path d="M260 514h42q18 0 20 14h-62z" fill="#171012" />
      <path d="M184 236l34 6-4 38q-18 10-34-4z" fill="#b97a59" />
      <path d="M180 196c2-30 24-46 48-42 24 4 36 24 32 50-4 28-22 46-44 44-24-2-38-22-36-52z" fill="#d0926c" />
      <path d="M172 224c-14-46 8-84 48-82 26 0 44 14 46 34-20-8-40-6-54 4-4 18-12 18-18 14-6 10-4 24-8 34z" fill="#1d1315" />
      <path d="M244 204q6 3 12 1M246 228q5-3 9 0" stroke="#1d1315" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M176 306c-4 44 20 74 58 72l48-20" stroke="#6b1817" strokeWidth="30" fill="none" strokeLinecap="round" />
      <circle cx="288" cy="354" r="14" fill="#d0926c" />
      <rect x="288" y="306" width="17" height="56" rx="5" fill="#0f0a0b" transform="rotate(18 296 334)" /><rect x="286" y="311" width="5" height="46" rx="2" fill="#fbe7bd" transform="rotate(18 296 334)" />
      {/* meja */}
      <rect x="330" y="400" width="270" height="14" rx="5" fill="#5d3836" /><path d="M352 414v106M580 414v106" stroke="#4a2a2b" strokeWidth="12" strokeLinecap="round" />
      <path d="M420 384h112v16H420zM430 368h96v16h-96z" fill="#7a4a3c" /><path d="M438 354h84v14h-84z" fill="#c6a15b" opacity=".75" />
      <path d="M356 366h34v34h-34zM390 374q14 0 14 10t-14 10" fill="#b9a79a" stroke="#b9a79a" strokeWidth="3" />
      <path d="M40 521h560" stroke="#4a2f30" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Pagi hari: jalan menuju matahari terbit, dengan seseorang yang mulai melangkah. */
export function Dawn({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="nl-surya" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffe3a3" stopOpacity=".95" /><stop offset=".35" stopColor="#e9b45e" stopOpacity=".5" /><stop offset="1" stopColor="#c6a15b" stopOpacity="0" /></radialGradient>
        <linearGradient id="nl-jalan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe3a3" /><stop offset="1" stopColor="#c6a15b" /></linearGradient>
      </defs>
      <circle cx="720" cy="235" r="430" fill="url(#nl-surya)" /><circle cx="720" cy="235" r="74" fill="#fff0c9" />
      <path d="M0 290q180-110 380-40t340 10q190-70 360-20t360-30v310H0z" fill="#a5382c" />
      <path d="M0 360q240-100 480-40t500-14q230-60 460 20v194H0z" fill="#7a1d1b" />
      <path d="M0 440q300-90 660-50 420 40 780-30v160H0z" fill="#4f1211" />
      <path d="M716 292c44 26-70 44-40 78 34 36 100 54-30 150h196c40-98-64-118-92-154-22-30 34-54-28-74z" fill="url(#nl-jalan)" />
      <g transform="translate(700 356)"><circle cx="22" cy="8" r="11" fill="#241313" /><path d="M10 24q12-9 24 0l3 34H8z" fill="#241313" /><path d="M14 54l-9 40M30 54l11 38M11 28L-3 50M34 28l14 18" stroke="#241313" strokeWidth="8" strokeLinecap="round" /></g>
    </svg>
  );
}

const ANAK = [[30, 470], [136, 396], [242, 322], [348, 248], [454, 174]];

/** Pembuka: lima anak tangga SEF di malam hari. Lentera pertama sudah menyala, sisanya menunggu dinyalakan. */
export function Lanterns({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 600" className={className} role="img" aria-label="Seseorang membawa lentera menyala dan mulai menaiki lima anak tangga menuju nyala api besar">
      <defs>
        <radialGradient id="nl-api" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffdf9a" stopOpacity=".95" /><stop offset=".4" stopColor="#e9a84e" stopOpacity=".45" /><stop offset="1" stopColor="#e9a84e" stopOpacity="0" /></radialGradient>
        <linearGradient id="nl-tangga" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#5f1615" /><stop offset="1" stopColor="#c04a34" /></linearGradient>
        <linearGradient id="nl-lidah" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0a441" /><stop offset="1" stopColor="#ffd880" /></linearGradient>
      </defs>
      <circle cx="506" cy="104" r="215" fill="url(#nl-api)" />
      {[[60, 90], [140, 170], [206, 62], [290, 130], [96, 250], [330, 46], [228, 206], [40, 350]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 ? 2 : 3.2} fill="#f4ecdc" opacity={i % 2 ? 0.45 : 0.8} />)}
      {/* api besar di puncak */}
      <path d="M506 30c8 34 44 48 44 92 0 30-20 50-44 50s-44-20-44-48c0-22 12-34 20-48 4 12 10 18 16 20-4-26-4-46 8-66z" fill="url(#nl-lidah)" />
      <path d="M508 98c4 18 20 26 20 46 0 16-9 27-21 27s-22-10-22-25c0-14 9-20 13-30 3 5 5 7 8 8-1-10-1-18 2-26z" fill="#fff3cf" />
      {ANAK.map(([x, y], i) => (
        <g key={x}>
          <rect x={x} y={y} width={i === 4 ? 146 : 106} height={620 - y} fill="url(#nl-tangga)" opacity={0.62 + i * 0.09} />
          <rect x={x} y={y} width={i === 4 ? 146 : 106} height="9" fill="#e3b56a" opacity={0.45 + i * 0.13} />
        </g>
      ))}
      {/* lentera yang belum menyala */}
      {ANAK.slice(1, 4).map(([x, y]) => (
        <g key={x} transform={`translate(${x + 72} ${y - 42})`} fill="none" stroke="#e3b56a" strokeWidth="3" opacity=".7"><path d="M5 9q9-15 18 0M2 11h24M2 38h24M5 11v27M23 11v27" strokeLinecap="round" /></g>
      ))}
      {/* orang dengan lentera */}
      <circle cx="136" cy="398" r="112" fill="url(#nl-api)" />
      <path d="M72 468l10-58M104 410l20 30-4 28" stroke="#1d1013" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M66 468h18M114 468h18" stroke="#1d1013" strokeWidth="10" strokeLinecap="round" />
      <path d="M70 352c2-20 14-28 28-26 16 2 22 14 20 32l-6 60H74z" fill="#f4ecdc" />
      <path d="M74 346c-10 20-12 40-6 60" stroke="#d9c9ae" strokeWidth="12" strokeLinecap="round" fill="none" />
      <path d="M106 346l24 24 14-10" stroke="#d9c9ae" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="100" cy="300" r="21" fill="#d0926c" /><path d="M78 304c-6-30 14-38 28-34 12 2 17 10 16 16-14-2-22 2-26 8-2 10-8 14-18 10z" fill="#1d1013" />
      <path d="M135 372q9-15 18 0M131 374h26M131 406h26" stroke="#f0c272" strokeWidth="4" strokeLinecap="round" fill="none" /><rect x="134" y="375" width="20" height="30" fill="#ffe7ae" /><path d="M144 380c2 7 6 9 6 15a6 6 0 0 1-12 0c0-6 5-8 6-15z" fill="#e8913a" />
    </svg>
  );
}
