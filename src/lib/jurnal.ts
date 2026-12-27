/**
 * Halaman Kreatif Diary (SQL 113): model data + aturan paket. Dipakai server & klien (tanpa DOM).
 * Halaman = ukuran tetap 1000 x 1400 (perbandingan A5). Semua koordinat dalam ukuran ini.
 */

export const PAGE_W = 1000;
export const PAGE_H = 1400;

export type ToolKey = "pena" | "spidol" | "stabilo" | "crayon" | "kuas" | "hapus";
export type Stroke = { t: "s"; id: string; tool: Exclude<ToolKey, "hapus">; c: string; w: number; /** x,y,tekanan(0-100) berulang */ p: number[] };
export type ItemKind = "sticker" | "text" | "tape" | "paper" | "photo";
export type Item = {
  t: "i";
  id: string;
  k: ItemKind;
  x: number; // titik tengah
  y: number;
  w: number;
  h: number;
  r: number; // putaran (radian)
  /** sticker: kunci stiker · text: isi tulisan · tape/paper: kunci pola · photo: data URL */
  s: string;
  c?: string;
  f?: "tangan" | "biasa";
};
export type El = Stroke | Item;
export type JournalPage = { v: 1; els: El[] };

export const TOOLS: { key: ToolKey; label: string; free: boolean; widths: [number, number, number] }[] = [
  { key: "pena", label: "Pulpen", free: true, widths: [3, 6, 10] },
  { key: "spidol", label: "Spidol", free: true, widths: [10, 18, 30] },
  { key: "stabilo", label: "Stabilo", free: false, widths: [22, 34, 50] },
  { key: "crayon", label: "Crayon", free: false, widths: [12, 22, 36] },
  { key: "kuas", label: "Kuas", free: false, widths: [10, 24, 44] },
  { key: "hapus", label: "Penghapus", free: true, widths: [16, 32, 60] },
];

/** 12 warna Gratis. */
export const FREE_COLORS = ["#1f1a17", "#8b2220", "#e03131", "#f08c00", "#fcc419", "#2f9e44", "#0ca678", "#1971c2", "#7048e8", "#e64980", "#8d5a3b", "#ffffff"];
/** Warna tambahan Plus (pastel, neon, alam). Plus juga bisa memilih warna apa saja. */
export const PLUS_COLORS = [
  "#495057", "#adb5bd", "#c2255c", "#ff8787", "#ffa8a8", "#ffc9c9", "#ffd8a8", "#ffe066", "#fff3bf", "#d8f5a2", "#8ce99a", "#69db7c",
  "#96f2d7", "#66d9e8", "#a5d8ff", "#74c0fc", "#4dabf7", "#d0bfff", "#b197fc", "#eebefa", "#f783ac", "#c9a227", "#e9c46a", "#264653",
];

export type StickerPack = { key: string; label: string; free: boolean; items: string[]; words?: boolean };
export const STICKER_PACKS: StickerPack[] = [
  { key: "dasar", label: "Dasar", free: true, items: ["❤️", "⭐", "🌸", "☕", "😊", "✨", "🌙", "☀️", "🍀", "🎉", "👍", "💡"] },
  { key: "semangat", label: "Kata semangat", free: false, words: true, items: ["Kamu bisa!", "Bismillah", "Alhamdulillah", "Tetap tumbuh", "Hari baik", "Satu langkah lagi", "Terima kasih, diriku", "Pelan tapi pasti", "Jangan menyerah", "Bangga!", "Hari ini cukup", "Mimpi jalan terus"] },
  { key: "alam", label: "Alam", free: false, items: ["🌷", "🌻", "🌿", "🍂", "🌈", "☁️", "🌊", "🦋", "🐝", "🌼", "🌵", "🍁"] },
  { key: "hewan", label: "Hewan lucu", free: false, items: ["🐱", "🐶", "🐰", "🐻", "🐼", "🦊", "🐥", "🐢", "🐳", "🦄", "🐨", "🐹"] },
  { key: "makanan", label: "Makanan", free: false, items: ["🍓", "🍰", "🍩", "🧋", "🍜", "🍉", "🍪", "🍫", "🥐", "🍦", "🍕", "🍔"] },
  { key: "usaha", label: "Usaha & kerja", free: false, items: ["💼", "📈", "💰", "🎯", "📝", "📚", "🏆", "🚀", "🛍️", "📦", "🤝", "⏰"] },
  { key: "hati", label: "Hati & ibadah", free: false, items: ["🕌", "🤲", "📿", "💖", "🕊️", "💌", "🫶", "🌟", "💝", "🙏", "📖", "🌙"] },
];

/** Stiker yang khas satu agama hanya ditawarkan kepada yang memilihnya. Yang sudah ditempel tetap tampil. */
const ISLAMI = new Set(["Bismillah", "Alhamdulillah", "🕌"]);
export const stickerPacks = (islam: boolean): StickerPack[] => (islam ? STICKER_PACKS : STICKER_PACKS.map((p) => ({ ...p, items: p.items.filter((x) => !ISLAMI.has(x)) })));

/** Stiker kata dari AI (Pro AI) disimpan dengan awalan ini. */
export const AI_WORD = "kata:";

export const TAPES: { key: string; label: string }[] = [
  { key: "polos", label: "Polos" },
  { key: "garis", label: "Garis miring" },
  { key: "titik", label: "Polkadot" },
  { key: "kotak", label: "Kotak-kotak" },
  { key: "zigzag", label: "Zigzag" },
  { key: "hati", label: "Hati kecil" },
];

export const CUTS: { key: string; label: string }[] = [
  { key: "kraft", label: "Kertas cokelat" },
  { key: "koran", label: "Koran" },
  { key: "bergaris", label: "Bergaris" },
  { key: "kotak", label: "Kotak-kotak" },
  { key: "titik", label: "Polkadot" },
  { key: "lawas", label: "Kertas lawas" },
  { key: "pastel", label: "Warna polos" },
  { key: "catatan", label: "Kertas catatan" },
];

export const MAX_PHOTOS = 4;

export const emptyPage = (): JournalPage => ({ v: 1, els: [] });

export const uid = () => Math.random().toString(36).slice(2, 10);

const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown, lo: number, hi: number, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Bersihkan & batasi isi halaman dari klien. null = tidak valid. */
export function sanitizePage(raw: unknown): JournalPage | null {
  if (!raw || typeof raw !== "object") return null;
  const els = (raw as { els?: unknown }).els;
  if (!Array.isArray(els) || els.length > 3000) return null;
  const out: El[] = [];
  let photos = 0;
  for (const e of els) {
    if (!e || typeof e !== "object") continue;
    const o = e as Record<string, unknown>;
    const id = typeof o.id === "string" && /^[a-z0-9]{1,16}$/.test(o.id) ? o.id : uid();
    if (o.t === "s") {
      const tool = TOOLS.find((t) => t.key === o.tool && t.key !== "hapus")?.key as Stroke["tool"] | undefined;
      if (!tool || !Array.isArray(o.p) || typeof o.c !== "string" || !HEX.test(o.c)) continue;
      const p = (o.p as unknown[]).slice(0, 12000).map((v) => Math.round(num(v, -200, 1600)));
      if (p.length < 3) continue;
      out.push({ t: "s", id, tool, c: o.c.toLowerCase(), w: round1(num(o.w, 1, 120, 6)), p: p.slice(0, p.length - (p.length % 3)) });
    } else if (o.t === "i") {
      const k = (["sticker", "text", "tape", "paper", "photo"] as const).find((x) => x === o.k);
      if (!k || typeof o.s !== "string") continue;
      let s = o.s;
      if (k === "photo") {
        if (++photos > MAX_PHOTOS || !/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) || s.length > 420_000) continue;
      } else s = s.slice(0, k === "text" ? 600 : 60);
      if (!s.trim()) continue;
      const it: Item = { t: "i", id, k, x: round1(num(o.x, -500, 1500)), y: round1(num(o.y, -500, 1900)), w: round1(num(o.w, 8, 2000, 100)), h: round1(num(o.h, 8, 2000, 100)), r: Math.round(num(o.r, -7, 7) * 1000) / 1000, s };
      if (typeof o.c === "string" && HEX.test(o.c)) it.c = o.c.toLowerCase();
      if (k === "text") it.f = o.f === "biasa" ? "biasa" : "tangan";
      out.push(it);
    }
  }
  return { v: 1, els: out };
}

/** Isi halaman yang hanya boleh untuk Plus. null = semua aman untuk Gratis. */
export function plusOnlyIn(page: JournalPage): string | null {
  const free = new Set(STICKER_PACKS.filter((p) => p.free).flatMap((p) => p.items));
  for (const e of page.els) {
    if (e.t === "s") {
      const t = TOOLS.find((x) => x.key === e.tool);
      if (!t?.free) return `Alat ${t?.label ?? e.tool}`;
      if (!FREE_COLORS.includes(e.c)) return "Warna tambahan";
      if (!t.widths.includes(e.w)) return "Ketebalan bebas";
    } else {
      if (e.k === "tape") return "Selotip hias";
      if (e.k === "paper") return "Potongan kertas";
      if (e.k === "photo") return "Foto";
      if (e.k === "sticker" && !free.has(e.s)) return "Stiker Plus";
      if (e.k === "text" && e.c && !FREE_COLORS.includes(e.c)) return "Warna tambahan";
    }
  }
  return null;
}

/** Semua tulisan ketik di halaman (untuk pencarian & isi catatan). */
export const pageText = (page: JournalPage) =>
  page.els
    .filter((e): e is Item => e.t === "i" && e.k === "text")
    .map((e) => e.s.trim())
    .filter(Boolean)
    .join("\n");

/** Angka acak yang selalu sama untuk id yang sama (tepi sobekan, butiran crayon). */
export function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
