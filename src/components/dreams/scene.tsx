import { useId, type ReactNode } from "react";
import type { SceneKey } from "@/lib/dream-scene";

/**
 * Animasi mimpi. Satu gambar SVG kecil per jenis mimpi, digerakkan CSS (globals.css, kelas sc-*), diam bila HP meminta gerakan dikurangi.
 * v 0..100: fajar gelap menjadi pagi cerah, matahari naik, lampu dan orang-orangnya muncul satu per satu.
 */
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((n, i) => Math.round(n + (y[i] - n) * t)).join(" ")})`;
};
/** Muncul halus mulai nilai `from`. */
const on = (v: number, from: number) => Math.max(0, Math.min(1, (v - from) / 12));

type P = { v: number; t: number };

const Person = ({ x, y, h = 30, c, skin = "#e0a77c", hijab, o = 1 }: { x: number; y: number; h?: number; c: string; skin?: string; hijab?: string; o?: number }) => {
  const r = h * 0.17;
  const w = h * 0.24;
  return (
    <g transform={`translate(${x} ${y})`} opacity={o}>
      <path d={`M${-w} 0 C${-w} ${-h * 0.5} ${-w * 0.8} ${-h * 0.66} 0 ${-h * 0.66} C${w * 0.8} ${-h * 0.66} ${w} ${-h * 0.5} ${w} 0 Z`} fill={c} />
      {hijab && <path d={`M${-r * 1.35} ${-h * 0.5} C${-r * 1.7} ${-h * 1.05} ${r * 1.7} ${-h * 1.05} ${r * 1.35} ${-h * 0.5} Z`} fill={hijab} />}
      <circle cx="0" cy={-h * 0.78} r={r} fill={hijab ? hijab : skin} />
      {!hijab && <path d={`M${-r} ${-h * 0.8} A${r} ${r} 0 0 1 ${r} ${-h * 0.8} Z`} fill="#33201d" />}
    </g>
  );
};

const Hills = ({ t, a = 168, b = 184 }: { t: number; a?: number; b?: number }) => (
  <>
    <path d={`M0 ${a} C70 ${a - 26} 130 ${a - 20} 200 ${a - 4} S330 ${a - 30} 400 ${a - 10} V230 H0 Z`} fill={mix("#47202c", "#a9b877", t)} />
    <path d={`M0 ${b} C90 ${b - 18} 170 ${b - 6} 240 ${b - 10} S350 ${b - 18} 400 ${b - 4} V230 H0 Z`} fill={mix("#331621", "#7f9a58", t)} />
  </>
);

const Tree = ({ x, y, s = 1, t }: { x: number; y: number; s?: number; t: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2" y="-16" width="4" height="16" fill="#5b3526" />
    <g className="sc-sway">
      <circle cx="0" cy="-26" r="13" fill={mix("#3a2a2c", "#5f8f4e", t)} />
      <circle cx="-8" cy="-18" r="9" fill={mix("#33242a", "#558346", t)} />
      <circle cx="8" cy="-19" r="9" fill={mix("#402f2f", "#6c9c58", t)} />
    </g>
  </g>
);

const WARM = "#ffdc8a";

const DRAW: Record<SceneKey, (p: P) => ReactNode> = {
  umroh: ({ v, t }) => (
    <>
      <path d="M0 150 H400 V230 H0 Z" fill={mix("#5b3a3b", "#f0e2c8", t)} />
      {[30, 360].map((x) => (
        <g key={x} fill={mix("#4b2630", "#e7d2ab", t)}>
          <rect x={x - 6} y="52" width="12" height="100" />
          <rect x={x - 9} y="76" width="18" height="5" />
          <rect x={x - 9} y="108" width="18" height="5" />
          <path d={`M${x - 7} 52 Q${x} 26 ${x + 7} 52 Z`} />
          <circle cx={x} cy="30" r="2.4" fill="#e6b85c" />
        </g>
      ))}
      <g fill={mix("#5a3038", "#ecd9b4", t)}>
        <rect x="40" y="112" width="310" height="42" />
        {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${48 + i * 20} 154 V132 Q${55 + i * 20} 118 ${62 + i * 20} 132 V154 Z`} fill={mix("#ffcf73", "#b98f5d", t)} opacity={0.35 + 0.5 * on(v, i * 4)} />)}
      </g>
      <g>
        <path d="M206 84 L258 92 V166 L206 174 Z" fill="#1d1715" />
        <path d="M206 84 L160 92 V166 L206 174 Z" fill="#2b2320" />
        <path d="M206 101 L258 108 V117 L206 111 Z M206 101 L160 108 V117 L206 111 Z" fill="#dcae54" />
        <path d="M222 131 L238 133 V169 L222 171.5 Z" fill="#dcae54" />
        <path d="M206 84 L258 92 L206 99 L160 92 Z" fill="#3a302b" />
      </g>
      <ellipse cx="208" cy="188" rx="150" ry="20" fill={mix("#7a5350", "#fbf3e2", t)} />
      <g className="sc-walk">
        {[[110, 184], [300, 186], [146, 194], [268, 196], [330, 180], [86, 178]].map(([x, y], i) => <Person key={i} x={x} y={y} h={19} c={i % 2 ? "#f7f0e4" : "#e9dfd0"} hijab={i % 2 ? "#efe6d8" : undefined} o={on(v, 8 + i * 9)} />)}
      </g>
      <Person x={196} y={208} h={34} c="#fffaf0" />
      <Person x={215} y={209} h={31} c="#f4ead8" hijab="#fffaf0" />
      <Person x={232} y={209} h={33} c="#efe2cb" />
    </>
  ),
  rumah: ({ v, t }) => (
    <>
      <Hills t={t} />
      <Tree x={86} y={178} s={1.45} t={t} />
      <Tree x={326} y={176} s={1.15} t={t} />
      <g className="sc-smoke" fill="#fff" opacity={0.5 * on(v, 25)}><circle cx="247" cy="70" r="5" /><circle cx="252" cy="58" r="7" /><circle cx="260" cy="45" r="9" /></g>
      <rect x="240" y="78" width="13" height="28" fill="#7d3a30" />
      <path d="M128 120 L204 70 L280 120 Z" fill={mix("#571d1f", "#b5483b", t)} />
      <rect x="142" y="118" width="124" height="66" fill={mix("#8a6660", "#fff3de", t)} />
      <rect x="192" y="142" width="25" height="42" rx="2" fill="#7a4a2e" /><circle cx="212" cy="164" r="1.8" fill="#e6b85c" />
      {[[155, 134], [229, 134]].map(([x, y], i) => (
        <g key={x}>
          <rect x={x} y={y} width="26" height="22" rx="2" fill="#4a3440" />
          <rect x={x} y={y} width="26" height="22" rx="2" fill={WARM} opacity={on(v, 6 + i * 14)} className="sc-glow" />
          <path d={`M${x + 13} ${y} v22 M${x} ${y + 11} h26`} stroke={mix("#6a4a48", "#ffffff", t)} strokeWidth="2" />
        </g>
      ))}
      <circle cx="204" cy="101" r="8" fill="#4a3440" /><circle cx="204" cy="101" r="8" fill={WARM} opacity={on(v, 34)} />
      <path d="M192 184 L180 215 H232 L217 184 Z" fill={mix("#6b4b48", "#ecd7b2", t)} />
      {Array.from({ length: 9 }, (_, i) => <g key={i} opacity={on(v, 20 + i * 5)}><path d={`M${140 + (i < 4 ? i * 11 : i * 11 + 32)} 190 v-7`} stroke="#55803f" strokeWidth="2" /><circle cx={140 + (i < 4 ? i * 11 : i * 11 + 32)} cy="181" r="3.4" fill={["#f3a6a0", "#ffd479", "#fff"][i % 3]} /></g>)}
      <Person x={240} y={206} h={34} c="#8b2220" o={on(v, 15)} />
      <Person x={259} y={207} h={31} c="#c6a15b" hijab="#f4ecdc" o={on(v, 30)} />
      <g className="sc-hop"><Person x={276} y={207} h={21} c="#4f7f8f" o={on(v, 48)} /></g>
    </>
  ),
  usaha: ({ v, t }) => (
    <>
      <path d="M0 176 H400 V230 H0 Z" fill={mix("#4d343a", "#e9d8bd", t)} />
      <g fill={mix("#43212d", "#e3b48a", t)}><rect x="18" y="98" width="62" height="80" /><rect x="318" y="86" width="70" height="92" /></g>
      <rect x="98" y="62" width="206" height="118" fill={mix("#6f4643", "#fff1da", t)} />
      <rect x="124" y="70" width="154" height="23" rx="5" fill="#8b2220" /><path d="M150 81.5 H252" stroke="#e6b85c" strokeWidth="5" strokeLinecap="round" strokeDasharray="26 7" />
      <rect x="112" y="122" width="92" height="46" rx="3" fill="#4a3038" /><rect x="112" y="122" width="92" height="46" rx="3" fill={WARM} opacity={0.15 + 0.8 * on(v, 5)} className="sc-glow" />
      {[0, 1, 2, 3].map((i) => <g key={i} opacity={on(v, 12 + i * 11)}><rect x={118 + i * 21} y="150" width="16" height="15" rx="2" fill={["#b5483b", "#6c9c58", "#c6a15b", "#4f7f8f"][i]} /><circle cx={126 + i * 21} cy="146" r="4" fill="#fff6e4" /></g>)}
      <rect x="226" y="120" width="44" height="60" rx="2" fill="#5b3526" /><rect x="231" y="125" width="34" height="36" fill={WARM} opacity={0.25 + 0.6 * on(v, 15)} />
      <g className="sc-sway-s">{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${92 + i * 20} 98 h20 v12 a10 8 0 0 1 -20 0 Z`} fill={i % 2 ? "#fff6e4" : "#a82f2a"} />)}</g>
      <path d="M80 48 Q200 84 322 46" fill="none" stroke="#5b3526" strokeWidth="1.2" />
      {[[104, 54], [138, 61], [172, 65], [206, 66], [240, 63], [274, 58], [304, 51]].map(([x, y], i) => <circle key={i} cx={x} cy={y + 3} r="4" fill="#ffd98a" opacity={0.25 + 0.75 * on(v, i * 7)} className="sc-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />)}
      <Person x={247} y={186} h={36} c="#8b2220" />
      <g className="sc-walk"><Person x={164} y={207} h={34} c="#4f7f8f" o={on(v, 22)} /><Person x={184} y={208} h={31} c="#c6a15b" hijab="#f4ecdc" o={on(v, 36)} /><Person x={310} y={207} h={33} c="#6c9c58" o={on(v, 50)} /><Person x={328} y={208} h={22} c="#b5483b" o={on(v, 62)} /></g>
    </>
  ),
  liburan: ({ v, t }) => (
    <>
      <path d="M0 138 H400 V230 H0 Z" fill={mix("#3c2b4b", "#4fa3b5", t)} />
      <path d="M232 138 Q290 88 346 138 Z" fill={mix("#3d2136", "#7fae84", t)} /><path d="M300 138 Q350 104 400 138 Z" fill={mix("#4a2940", "#94bd8e", t)} />
      <g stroke="#fff" strokeOpacity={0.25 + 0.3 * t} strokeWidth="2" strokeLinecap="round" className="sc-wave"><path d="M30 152 h34 M110 160 h26 M190 150 h40 M262 164 h30 M330 154 h36 M70 172 h30 M220 174 h34" /></g>
      <g className="sc-boat"><path d="M262 152 h44 l-8 12 h-28 Z" fill="#8b2220" /><path d="M283 150 V110 L306 148 Z" fill="#fff6e4" /><path d="M280 150 V118 L264 148 Z" fill="#f0d7a6" /></g>
      <path d="M0 184 C80 164 190 172 250 196 S350 212 400 206 V230 H0 Z" fill={mix("#7c5650", "#f6dfae", t)} />
      <g transform="translate(78 186)">
        <path d="M0 0 C-4 -34 4 -66 20 -94" fill="none" stroke="#7a4a2e" strokeWidth="7" strokeLinecap="round" />
        <g className="sc-sway" fill={mix("#33352f", "#4f8b4f", t)}>{[-165, -125, -75, -30, 15, 52].map((a) => <path key={a} d="M20 -94 q24 -16 50 6 q-26 -6 -50 -6" transform={`rotate(${a} 20 -94)`} />)}</g>
        <circle cx="17" cy="-88" r="4" fill="#5b3526" /><circle cx="25" cy="-88" r="4" fill="#5b3526" />
      </g>
      <g className="sc-plane" opacity={0.35 + 0.65 * on(v, 5)}><path d="M0 40 l30 -4 q8 -1 10 3 q-1 4 -9 5 l-28 2 l-9 -9 l5 -1 Z" fill="#fff" /><path d="M14 40 l10 14 h6 l-5 -15 Z" fill="#dfe6e8" /><path d="M-40 43 h34" stroke="#fff" strokeOpacity=".5" strokeWidth="2" strokeDasharray="10 5" /></g>
      <g opacity={on(v, 20)}><path d="M150 196 V158" stroke="#7a4a2e" strokeWidth="2.5" /><path d="M118 166 Q150 132 182 166 Z" fill="#a82f2a" /><path d="M139 166 Q150 134 161 166 Z" fill="#fff6e4" /></g>
      <Person x={196} y={204} h={32} c="#c6a15b" o={on(v, 30)} /><Person x={214} y={205} h={29} c="#8b2220" hijab="#f4ecdc" o={on(v, 42)} /><g className="sc-hop"><Person x={234} y={208} h={20} c="#fff6e4" o={on(v, 55)} /></g>
    </>
  ),
  wisuda: ({ v, t }) => (
    <>
      <Hills t={t} a={172} b={190} />
      <path d="M96 104 L200 58 L304 104 Z" fill={mix("#5d3038", "#f3dfbb", t)} /><circle cx="200" cy="86" r="9" fill="#e6b85c" />
      <rect x="104" y="104" width="192" height="10" fill={mix("#6d3f43", "#fff1d6", t)} />
      <rect x="112" y="114" width="176" height="66" fill={mix("#3e1f2b", "#d8b98c", t)} />
      {Array.from({ length: 6 }, (_, i) => <rect key={i} x={116 + i * 31.2} y="114" width="12" height="66" fill={mix("#7a4c4c", "#fff8e9", t)} />)}
      {Array.from({ length: 5 }, (_, i) => <rect key={i} x={131 + i * 31.2} y="132" width="13" height="48" rx="6" fill={WARM} opacity={on(v, 4 + i * 8)} className="sc-glow" />)}
      <path d="M96 180 H304 L316 192 H84 Z" fill={mix("#6d3f43", "#fbead0", t)} />
      {[[124, 0], [162, 1], [202, 2], [240, 3], [278, 4]].map(([x, i]) => (
        <g key={i} opacity={i === 2 ? 1 : on(v, 10 + i * 11)}>
          <Person x={x} y={212} h={36} c={i === 2 ? "#8b2220" : "#3a2a3a"} hijab={i % 2 ? "#f4ecdc" : undefined} />
          <path d={`M${x - 4} 190 L${x} 204 L${x + 4} 190`} fill="none" stroke="#e6b85c" strokeWidth="2.5" />
          <g className="sc-toss" style={{ animationDelay: `${i * 0.35}s` }}><path d={`M${x - 12} 174 L${x} 169 L${x + 12} 174 L${x} 179 Z`} fill="#261a22" /><path d={`M${x + 9} 175 v9`} stroke="#e6b85c" strokeWidth="1.8" /></g>
        </g>
      ))}
    </>
  ),
  kendaraan: ({ v, t }) => (
    <>
      <path d="M0 160 L60 96 L112 150 L176 80 L250 156 L312 100 L400 164 V230 H0 Z" fill={mix("#45212f", "#c9a98a", t)} />
      <Hills t={t} a={166} b={182} />
      <g className="sc-pass"><Tree x={60} y={182} s={1} t={t} /><Tree x={220} y={180} s={1.2} t={t} /><Tree x={390} y={182} s={1} t={t} /><Tree x={460} y={182} s={1} t={t} /></g>
      <path d="M0 184 H400 V230 H0 Z" fill={mix("#2f2027", "#6f6664", t)} /><path className="sc-road" d="M-40 204 H440" stroke="#ffe9b8" strokeWidth="3.5" strokeDasharray="24 16" />
      <g className="sc-bump">
        <path d="M128 176 q2 -16 22 -18 l18 -22 q4 -5 12 -5 h52 q8 0 13 6 l17 21 q22 2 25 14 v12 q0 5 -5 5 H132 q-5 0 -5 -5 Z" fill="#a82f2a" />
        <path d="M176 158 l14 -18 h20 v18 Z M216 140 h15 q5 0 8 4 l11 14 h-34 Z" fill={mix("#6e5a6a", "#d9eef2", t)} />
        <Person x={199} y={160} h={20} c="#f4ecdc" /><Person x={229} y={160} h={20} c="#c6a15b" hijab="#f4ecdc" o={on(v, 20)} />
        <g opacity={on(v, 40)}><rect x="186" y="120" width="44" height="10" rx="3" fill="#7a4a2e" /><rect x="192" y="111" width="20" height="10" rx="2" fill="#4f7f8f" /></g>
        <path d="M286 172 l56 -10 v30 Z" fill={WARM} opacity={0.35 * (1 - t) + 0.08} /><circle cx="283" cy="172" r="4" fill="#fff3c9" />
        {[162, 252].map((x) => <g key={x}><circle cx={x} cy="190" r="14" fill="#211819" /><g className="sc-spin"><circle cx={x} cy="190" r="7.5" fill="#d9cfc4" /><path d={`M${x - 7} 190 h14 M${x} 183 v14`} stroke="#8a7f78" strokeWidth="2" /></g></g>)}
      </g>
    </>
  ),
  keluarga: ({ v, t }) => (
    <>
      <Hills t={t} a={160} b={176} />
      <Tree x={66} y={176} s={1.9} t={t} />
      <g className="sc-float"><path d="M306 44 l18 20 l-18 26 l-18 -26 Z" fill="#a82f2a" opacity={0.3 + 0.7 * on(v, 8)} /><path d="M306 44 V90 M288 64 h36" stroke="#ffe3a6" strokeWidth="1.5" /><path d="M306 90 q-8 12 2 20 q8 10 -4 18" fill="none" stroke="#e6b85c" strokeWidth="2" /></g>
      <path d="M262 168 Q300 140 306 92" fill="none" stroke="#fff" strokeOpacity=".6" />
      <Person x={166} y={204} h={54} c="#8b2220" /><Person x={202} y={204} h={49} c="#c6a15b" hijab="#f7ecd8" />
      <path d="M177 180 L190 182 M212 184 L226 188" stroke="#e0a77c" strokeWidth="3" strokeLinecap="round" />
      <g className="sc-hop"><Person x={232} y={205} h={32} c="#4f7f8f" /></g>
      <Person x={256} y={205} h={39} c="#6c9c58" o={on(v, 25)} />
      {[[150, 130], [186, 118], [222, 126], [246, 112]].map(([x, y], i) => <path key={i} className="sc-rise" style={{ animationDelay: `${i * 0.9}s` }} opacity={on(v, 20 + i * 15)} d={`M${x} ${y} c-6 -8 -14 1 0 10 c14 -9 6 -18 0 -10 Z`} fill="#f08a80" />)}
    </>
  ),
  sehat: ({ v, t }) => (
    <>
      <path d="M0 164 Q100 84 200 150 T400 120 V230 H0 Z" fill={mix("#45212f", "#a9c39a", t)} />
      <Hills t={t} a={176} b={190} />
      <g className="sc-pass"><Tree x={70} y={188} s={1.2} t={t} /><Tree x={250} y={186} s={1} t={t} /><Tree x={400} y={188} s={1.2} t={t} /><Tree x={470} y={188} s={1.2} t={t} /></g>
      <path d="M0 192 H400 V230 H0 Z" fill={mix("#503840", "#e2c79a", t)} /><path className="sc-road" d="M-40 212 H440" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeDasharray="18 22" />
      <g className="sc-bump" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {[166, 240].map((x) => <g key={x}><circle cx={x} cy="184" r="21" stroke="#2b1d1d" strokeWidth="4" /><g className="sc-spin" stroke="#c9bdb0" strokeWidth="1.5"><circle cx={x} cy="184" r="17" stroke="none" fill="#fff" fillOpacity=".06" /><path d={`M${x - 17} 184 h34 M${x} 167 v34 M${x - 12} 172 l24 24 M${x + 12} 172 l-24 24`} /></g></g>)}
        <path d="M166 184 L186 150 H226 L240 184 M186 150 L202 184 L226 150 M166 184 H202 M222 140 L228 152 M222 140 h10" stroke="#a82f2a" strokeWidth="4.5" /><path d="M178 146 h16" stroke="#2b1d1d" strokeWidth="5" />
        <path d="M187 142 L212 160 L203 184" stroke="#33415c" strokeWidth="8" /><path d="M187 142 Q192 116 208 110" stroke="#c6a15b" strokeWidth="14" /><path d="M207 116 L228 138" stroke="#e0a77c" strokeWidth="5.5" />
        <circle cx="215" cy="96" r="9.5" fill="#e0a77c" /><path d="M204 95 a11 11 0 0 1 22 -2 Z" fill="#8b2220" />
      </g>
      {[[286, 92], [318, 70], [346, 96]].map(([x, y], i) => <path key={i} className="sc-rise" style={{ animationDelay: `${i}s` }} opacity={on(v, 15 + i * 20)} d={`M${x} ${y} c-7 -9 -16 1 0 12 c16 -11 7 -21 0 -12 Z`} fill="#f08a80" />)}
    </>
  ),
  tabungan: ({ v, t }) => (
    <>
      <Hills t={t} a={170} b={186} />
      <path d="M192 196 C196 160 188 140 196 104 L206 104 C212 140 206 160 216 196 Z" fill="#6b4029" /><path d="M200 138 Q170 124 158 104 M204 130 Q236 120 250 98" stroke="#6b4029" strokeWidth="7" fill="none" strokeLinecap="round" />
      <g className="sc-sway">
        {[[200, 76, 38], [158, 92, 28], [246, 90, 29], [176, 62, 26], [228, 60, 27], [202, 50, 24]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={mix(i % 2 ? "#3c2c2f" : "#332429", i % 2 ? "#69995a" : "#578a49", t)} />)}
        {[[168, 84], [200, 92], [236, 84], [186, 60], [220, 56], [150, 100], [256, 100], [204, 38], [174, 110], [232, 110]].map(([x, y], i) => <g key={i} opacity={on(v, i * 7)} className="sc-twinkle" style={{ animationDelay: `${i * 0.4}s` }}><circle cx={x} cy={y} r="8" fill="#e9b949" stroke="#b98427" strokeWidth="1.5" /><path d={`M${x - 2.5} ${y + 3} v-6 h3 a2 2 0 0 1 0 4 h-3`} stroke="#8a5d12" strokeWidth="1.4" fill="none" /></g>)}
      </g>
      <g className="sc-drop" opacity={on(v, 3)}><circle cx="262" cy="130" r="6.5" fill="#e9b949" stroke="#b98427" strokeWidth="1.5" /></g>
      <path d="M244 172 h38 v6 q6 4 6 12 v14 q0 6 -6 6 h-38 q-6 0 -6 -6 v-14 q0 -8 6 -12 Z" fill="#fff" fillOpacity=".35" stroke="#fff" strokeOpacity=".8" strokeWidth="2" />
      <path d={`M240 ${208 - v * 0.2} h46 V206 q0 3 -5 3 h-36 q-5 0 -5 -3 Z`} fill="#e9b949" />
      <Person x={132} y={208} h={42} c="#8b2220" /><path d="M140 184 L158 186" stroke="#e0a77c" strokeWidth="4" strokeLinecap="round" /><path d="M158 178 h14 v13 h-14 Z M172 182 l11 -6" fill="#4f7f8f" stroke="#4f7f8f" strokeWidth="2.5" /><g className="sc-drop" fill="#a8dbe6"><circle cx="186" cy="186" r="1.8" /><circle cx="190" cy="192" r="1.8" /></g>
    </>
  ),
  karier: ({ v, t }) => (
    <>
      <g fill={mix("#3c1c2b", "#d9b79a", t)}><rect x="0" y="104" width="52" height="90" /><rect x="58" y="76" width="40" height="118" /><rect x="312" y="88" width="44" height="106" /><rect x="360" y="112" width="40" height="82" /></g>
      {[[92, 58, 52, 136], [150, 30, 66, 164], [224, 52, 52, 142], [272, 92, 46, 102]].map(([x, y, w, h], b) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={h} fill={mix(["#562632", "#6b1817", "#4b2230", "#5d2a35"][b], ["#f0d9b6", "#b5483b", "#e7c48f", "#f6e6c8"][b], t)} />
          {Array.from({ length: Math.floor((h - 14) / 17) * Math.floor((w - 8) / 14) }, (_, i) => {
            const c = Math.floor((w - 8) / 14);
            return <rect key={i} x={x + 7 + (i % c) * 14} y={y + 10 + Math.floor(i / c) * 17} width="8" height="10" rx="1" fill={(i * 7 + b * 5) % 20 < 2 + v / 5.5 ? WARM : mix("#2a1420", "#8d6f63", t)} />;
          })}
        </g>
      ))}
      <path d="M183 30 V12" stroke="#5b3526" strokeWidth="2" /><g className="sc-flag"><path d="M183 12 h20 v11 h-20 Z" fill="#e6b85c" /></g>
      <path d="M0 192 H400 V230 H0 Z" fill={mix("#35232b", "#dcc7ab", t)} />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={196 + i * 24} y={202 - i * 9} width="26" height={12 + i * 9} fill={mix("#7a3330", "#e6b85c", t)} opacity={0.3 + 0.7 * on(v, i * 16)} />)}
      <g transform={`translate(${(Math.min(4, Math.floor(v / 20))) * 24} ${-(Math.min(4, Math.floor(v / 20))) * 9})`}><Person x={208} y={202} h={38} c="#33415c" /><rect x="217" y="184" width="13" height="10" rx="2" fill="#7a4a2e" /></g>
    </>
  ),
  berbagi: ({ v, t }) => (
    <>
      <Hills t={t} a={166} b={182} />
      {[[70, 60, 1], [116, 34, 0.8], [160, 74, 1.1], [214, 40, 1], [262, 72, 0.9], [306, 38, 1.1], [346, 78, 0.9]].map(([x, y, s], i) => (
        <g key={i} className="sc-float" style={{ animationDelay: `${i * 0.6}s` }} opacity={0.2 + 0.8 * on(v, i * 10)}>
          <g transform={`translate(${x} ${y}) scale(${s})`}><circle r="22" fill={WARM} opacity=".22" /><path d="M-9 -12 h18 q5 12 0 24 h-18 q-5 -12 0 -24 Z" fill="#f0a04b" /><path d="M-5 -12 q-4 12 0 24 M5 -12 q4 12 0 24" stroke="#c9692e" fill="none" /><rect x="-5" y="12" width="10" height="3" fill="#8b2220" /></g>
        </g>
      ))}
      {[["#8b2220", ""], ["#c6a15b", "#f4ecdc"], ["#4f7f8f", ""], ["#6c9c58", "#fff6e4"], ["#a0577a", ""], ["#33415c", "#e9dfd0"]].map(([c, j], i) => <Person key={i} x={112 + i * 35} y={209} h={i % 3 === 2 ? 30 : 41} c={c} hijab={j || undefined} o={i === 2 || i === 3 ? 1 : on(v, 8 + i * 10)} />)}
      <path d="M182 190 h36 v16 h-36 Z" fill="#b98350" /><path d="M200 190 v16 M182 196 h36" stroke="#8b2220" strokeWidth="3" />
      <path className="sc-rise" d="M200 172 c-8 -10 -18 1 0 13 c18 -12 8 -23 0 -13 Z" fill="#f08a80" />
    </>
  ),
  puncak: ({ v, t }) => (
    <>
      <path d="M0 176 L70 104 L128 160 L172 122 L230 176 Z M240 176 L322 96 L400 170 V190 H240 Z" fill={mix("#45212f", "#cfae8f", t)} />
      <path d="M70 200 L214 44 L360 200 Z" fill={mix("#5b2b38", "#a9794f", t)} /><path d="M214 44 L360 200 H240 Z" fill={mix("#47202d", "#8a6142", t)} />
      <path d="M214 44 L186 74 L200 70 L211 80 L223 70 L240 78 Z" fill="#fff8ec" />
      <path d="M108 200 Q170 184 214 176 T262 150 T196 128 T222 100 T208 74 T214 48" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="3" strokeDasharray="1 8" strokeLinecap="round" />
      <path d="M108 200 Q170 184 214 176 T262 150 T196 128 T222 100 T208 74 T214 48" pathLength="100" fill="none" stroke="#ffd479" strokeWidth="4" strokeDasharray={`${Math.max(v, 3)} 200`} strokeLinecap="round" />
      <path d="M214 46 V16" stroke="#3a2a22" strokeWidth="2.5" /><g className="sc-flag"><path d="M215 16 h27 l-6 8 l6 8 h-27 Z" fill="#a82f2a" /></g>
      <Hills t={t} a={196} b={206} />
      <Person x={v >= 95 ? 206 : 112} y={v >= 95 ? 50 : 206} h={v >= 95 ? 20 : 40} c="#c6a15b" />
      <Tree x={44} y={206} s={1.2} t={t} /><Tree x={356} y={204} s={1.3} t={t} />
    </>
  ),
};

const Cloud = ({ x, y, s, o }: { x: number; y: number; s: number; o: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity={o}><ellipse cx="0" cy="0" rx="26" ry="8" /><circle cx="-8" cy="-5" r="9" /><circle cx="6" cy="-8" r="11" /></g>
);

export function DreamScene({ scene, glow, still = false, className = "" }: { scene: SceneKey; glow: number; still?: boolean; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const v = Math.max(0, Math.min(100, glow));
  // Yang paling gelap pun sudah berwarna fajar, supaya mimpi baru tidak terlihat suram.
  const t = 0.16 + (v / 100) * 0.84;
  const sunY = 146 - t * 92;
  return (
    <svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice" aria-hidden className={`${still ? "sc-still" : ""} ${className}`}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mix("#2a1236", "#8cc4dc", t)} /><stop offset=".55" stopColor={mix("#8a3340", "#fbd9a0", t)} /><stop offset="1" stopColor={mix("#e58a52", "#fff0cf", t)} /></linearGradient>
        <radialGradient id={`${id}g`}><stop offset="0" stopColor="#fff3c4" stopOpacity=".95" /><stop offset=".3" stopColor="#ffdf8e" stopOpacity=".5" /><stop offset="1" stopColor="#ffd479" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="400" height="230" fill={`url(#${id}s)`} />
      <g fill="#fff" opacity={1 - t}>{[[28, 22], [74, 46], [122, 18], [176, 34], [236, 14], [282, 44], [352, 20], [384, 58], [56, 78], [330, 74]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.2 : 1.9} className="sc-twinkle" style={{ animationDelay: `${i * 0.37}s` }} />)}</g>
      <g className="sc-sun" style={{ transform: `translateY(${sunY}px)` }}><circle cx="306" cy="0" r="86" fill={`url(#${id}g)`} className="sc-glow" /><circle cx="306" cy="0" r="21" fill={mix("#ffb45e", "#fff0b0", t)} /></g>
      <g className="sc-drift"><Cloud x={80} y={44} s={1} o={0.25 + t * 0.5} /><Cloud x={240} y={28} s={0.7} o={0.2 + t * 0.45} /><Cloud x={480} y={44} s={1} o={0.25 + t * 0.5} /><Cloud x={640} y={28} s={0.7} o={0.2 + t * 0.45} /></g>
      <g className="sc-birds" fill="none" stroke={mix("#2a1236", "#5b3b3a", t)} strokeWidth="1.8" strokeLinecap="round" opacity={on(v, 10)}><path d="M0 66 q5 -6 10 0 q5 -6 10 0 M26 56 q4 -5 8 0 q4 -5 8 0 M20 76 q3.5 -4 7 0 q3.5 -4 7 0" /></g>
      {DRAW[scene]({ v, t })}
    </svg>
  );
}
