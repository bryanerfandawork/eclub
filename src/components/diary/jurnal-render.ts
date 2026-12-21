"use client";

/**
 * Penggambar Halaman Kreatif (kanvas). Semua koordinat halaman 1000 x 1400; ctx sudah diskalakan pemanggil.
 * Coretan crayon & kuas digambar sekali ke kanvas kecil lalu disimpan (cache) supaya halaman tetap ringan.
 */
import { PAGE_H, PAGE_W, AI_WORD, seeded, type El, type Item, type JournalPage, type Stroke } from "@/lib/jurnal";

type Ctx = CanvasRenderingContext2D;

const HAND_FONT = { family: "cursive" };
let BODY_FONT = "system-ui, sans-serif";
/** Dipanggil useJurnalFonts(): nama huruf asli dari next/font. */
export function setFonts(hand: string, body: string) {
  HAND_FONT.family = hand;
  if (body) BODY_FONT = body;
}

// ---------- Kertas ----------
export function drawPaper(ctx: Ctx, key: string) {
  const W = PAGE_W, H = PAGE_H;
  const fill = (c: string) => ((ctx.fillStyle = c), ctx.fillRect(0, 0, W, H));
  ctx.save();
  if (key === "malam") {
    fill("#1d1416");
    ctx.fillStyle = "rgba(255,255,255,.09)";
    for (let y = 26; y < H; y += 40) for (let x = 26; x < W; x += 40) ctx.fillRect(x, y, 2.4, 2.4);
  } else if (key === "lawas") {
    fill("#f4e7cf");
    const g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, 800);
    g1.addColorStop(0, "rgba(160,110,50,.22)");
    g1.addColorStop(1, "rgba(160,110,50,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);
    const g2 = ctx.createRadialGradient(W, H, 0, W, H, 900);
    g2.addColorStop(0, "rgba(160,110,50,.24)");
    g2.addColorStop(1, "rgba(160,110,50,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  } else if (key === "kotak") {
    fill("#fbfdff");
    ctx.strokeStyle = "#dbe6f2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 34; x < W; x += 34) ctx.moveTo(x, 0), ctx.lineTo(x, H);
    for (let y = 34; y < H; y += 34) ctx.moveTo(0, y), ctx.lineTo(W, y);
    ctx.stroke();
  } else if (key === "titik") {
    fill("#fffdf8");
    ctx.fillStyle = "#d4bfae";
    for (let y = 31; y < H; y += 31) for (let x = 31; x < W; x += 31) ctx.beginPath(), ctx.arc(x, y, 2, 0, 7), ctx.fill();
  } else if (key === "polos") {
    fill("#ffffff");
  } else {
    const pastel = key === "pastel";
    fill(pastel ? "#fdf0f3" : "#fffdf8");
    ctx.strokeStyle = pastel ? "#f3cdd8" : "#e2d2c4";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let y = 110; y < H - 20; y += 46) ctx.moveTo(0, y), ctx.lineTo(W, y);
    ctx.stroke();
    ctx.strokeStyle = pastel ? "#eaa9bb" : "#e8a5a0";
    ctx.beginPath();
    ctx.moveTo(84, 0), ctx.lineTo(84, H);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Coretan ----------
function pathOf(ctx: Ctx | Path2D, p: number[], dx = 0, dy = 0) {
  const n = p.length / 3;
  if (n === 1) {
    ctx.moveTo(p[0] - dx, p[1] - dy);
    ctx.lineTo(p[0] - dx + 0.1, p[1] - dy);
    return;
  }
  ctx.moveTo(p[0] - dx, p[1] - dy);
  for (let i = 1; i < n - 1; i++) {
    const x = p[i * 3] - dx, y = p[i * 3 + 1] - dy;
    const nx = p[i * 3 + 3] - dx, ny = p[i * 3 + 4] - dy;
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  ctx.lineTo(p[(n - 1) * 3] - dx, p[(n - 1) * 3 + 1] - dy);
}

function bbox(s: Stroke) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < s.p.length; i += 3) {
    x0 = Math.min(x0, s.p[i]), y0 = Math.min(y0, s.p[i + 1]);
    x1 = Math.max(x1, s.p[i]), y1 = Math.max(y1, s.p[i + 1]);
  }
  const m = s.w + 4;
  return { x: Math.floor(x0 - m), y: Math.floor(y0 - m), w: Math.ceil(x1 - x0 + m * 2), h: Math.ceil(y1 - y0 + m * 2) };
}

let grain: HTMLCanvasElement | null = null;
function grainTile() {
  if (grain) return grain;
  grain = document.createElement("canvas");
  grain.width = grain.height = 96;
  const g = grain.getContext("2d")!;
  const rnd = seeded("crayon");
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.75})`;
    g.fillRect(rnd() * 96, rnd() * 96, 1 + rnd() * 2.2, 1 + rnd() * 1.4);
  }
  return grain;
}

const cache = new WeakMap<Stroke, { c: HTMLCanvasElement; x: number; y: number; sc: number }>();
const SC = 1.5; // resolusi cache coretan bertekstur

/** Coretan crayon/kuas digambar ke kanvas kecil sekali saja. */
function textured(s: Stroke) {
  const hit = cache.get(s);
  if (hit) return hit;
  const b = bbox(s);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(b.w * SC));
  c.height = Math.max(1, Math.ceil(b.h * SC));
  const g = c.getContext("2d")!;
  g.scale(SC, SC);
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = g.fillStyle = s.c;
  if (s.tool === "crayon") {
    g.lineWidth = s.w;
    g.beginPath();
    pathOf(g, s.p, b.x, b.y);
    g.stroke();
    // tepi kasar: coretan tipis acak di sekitar garis
    const rnd = seeded(s.id);
    g.globalAlpha = 0.5;
    for (let k = 0; k < 2; k++) {
      g.lineWidth = s.w * 0.35;
      g.beginPath();
      const o = (rnd() - 0.5) * s.w * 0.7;
      pathOf(g, s.p, b.x + o, b.y - o);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "destination-out";
    g.setTransform(1, 0, 0, 1, 0, 0);
    const pat = g.createPattern(grainTile(), "repeat");
    if (pat) {
      g.fillStyle = pat;
      g.globalAlpha = 0.55;
      g.fillRect(0, 0, c.width, c.height);
    }
  } else {
    // kuas: tebal mengikuti tekanan/kecepatan, ujung meruncing
    const p = s.p;
    const n = p.length / 3;
    // lebar tiap titik (ujung meruncing), lalu "dicap" bulatan rapat supaya mulus tanpa sambungan
    const rad = (i: number) => {
      const t = Math.min(i, n - 1 - i) / Math.max(1, Math.min(8, n / 2));
      return Math.max(0.6, (s.w / 2) * Math.min(1, 0.3 + t * 0.7) * (0.45 + (p[i * 3 + 2] / 100) * 0.75));
    };
    for (let i = 1; i < n; i++) {
      const ax = p[i * 3 - 3] - b.x, ay = p[i * 3 - 2] - b.y, bx = p[i * 3] - b.x, by = p[i * 3 + 1] - b.y;
      const r0 = rad(i - 1), r1 = rad(i);
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(0.8, Math.min(r0, r1) * 0.4)));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        g.beginPath();
        g.arc(ax + (bx - ax) * t, ay + (by - ay) * t, r0 + (r1 - r0) * t, 0, 7);
        g.fill();
      }
    }
    if (n === 1) g.beginPath(), g.arc(p[0] - b.x, p[1] - b.y, s.w / 2, 0, 7), g.fill();
  }
  const out = { c, x: b.x, y: b.y, sc: SC };
  cache.set(s, out);
  return out;
}

export function drawStroke(ctx: Ctx, s: Stroke) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = s.c;
  if (s.tool === "crayon" || s.tool === "kuas") {
    const t = textured(s);
    ctx.globalAlpha = s.tool === "kuas" ? 0.62 : 0.95;
    ctx.drawImage(t.c, t.x, t.y, t.c.width / t.sc, t.c.height / t.sc);
    if (s.tool === "kuas") {
      ctx.globalAlpha = 0.25;
      ctx.drawImage(t.c, t.x + 1.5, t.y + 1, t.c.width / t.sc, t.c.height / t.sc);
    }
  } else {
    if (s.tool === "stabilo") {
      ctx.globalAlpha = 0.4;
      ctx.globalCompositeOperation = "multiply";
      ctx.lineCap = "butt";
    } else if (s.tool === "spidol") ctx.globalAlpha = 0.94;
    ctx.lineWidth = s.w;
    ctx.beginPath();
    pathOf(ctx, s.p);
    ctx.stroke();
  }
  ctx.restore();
}

/** Jarak titik ke coretan (untuk penghapus). */
export function hitsStroke(s: Stroke, x: number, y: number, r: number) {
  const lim = (s.w / 2 + r) ** 2;
  for (let i = 0; i < s.p.length; i += 3) {
    const dx = s.p[i] - x, dy = s.p[i + 1] - y;
    if (dx * dx + dy * dy <= lim) return true;
    if (i >= 3) {
      const ax = s.p[i - 3], ay = s.p[i - 2], bx = s.p[i], by = s.p[i + 1];
      const L = (bx - ax) ** 2 + (by - ay) ** 2;
      if (L > 0) {
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L));
        if ((ax + t * (bx - ax) - x) ** 2 + (ay + t * (by - ay) - y) ** 2 <= lim) return true;
      }
    }
  }
  return false;
}

// ---------- Tempelan ----------
const imgCache = new Map<string, HTMLImageElement>();
/** Foto dimuat sekali; onload memanggil ulang penggambar. */
export function photoImg(src: string, onLoad?: () => void) {
  let im = imgCache.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    imgCache.set(src, im);
  }
  if (!im.complete && onLoad) im.addEventListener("load", onLoad, { once: true });
  return im;
}

const stickerCache = new Map<string, HTMLCanvasElement>();
/** Stiker emoji dengan tepi putih seperti stiker potong. */
function emojiSticker(emo: string) {
  const hit = stickerCache.get(emo);
  if (hit) return hit;
  const S = 220;
  const base = document.createElement("canvas");
  base.width = base.height = S;
  const b = base.getContext("2d")!;
  b.textAlign = "center";
  b.textBaseline = "middle";
  b.font = `150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  b.fillText(emo, S / 2, S / 2 + 8);
  const out = document.createElement("canvas");
  out.width = out.height = S;
  const o = out.getContext("2d")!;
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    o.drawImage(base, Math.cos(ang) * 9, Math.sin(ang) * 9);
  }
  o.globalCompositeOperation = "source-in";
  o.fillStyle = "#ffffff";
  o.fillRect(0, 0, S, S);
  o.globalCompositeOperation = "source-over";
  o.drawImage(base, 0, 0);
  stickerCache.set(emo, out);
  return out;
}

const WORD_COLORS = ["#8b2220", "#e64980", "#1971c2", "#2f9e44", "#f08c00", "#7048e8"];

function roundRect(ctx: Ctx | Path2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Tepi sobek acak (selalu sama per id). */
function tornRect(ctx: Ctx, w: number, h: number, id: string, jag: number, sides = { top: true, bottom: true, left: true, right: true }) {
  const rnd = seeded(id);
  const x0 = -w / 2, y0 = -h / 2;
  const step = 14;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let x = x0; x < x0 + w; x += step) ctx.lineTo(x, y0 + (sides.top ? rnd() * jag : 0));
  for (let y = y0; y < y0 + h; y += step) ctx.lineTo(x0 + w - (sides.right ? rnd() * jag : 0), y);
  for (let x = x0 + w; x > x0; x -= step) ctx.lineTo(x, y0 + h - (sides.bottom ? rnd() * jag : 0));
  for (let y = y0 + h; y > y0; y -= step) ctx.lineTo(x0 + (sides.left ? rnd() * jag : 0), y);
  ctx.closePath();
}

function patternFill(ctx: Ctx, key: string, w: number, h: number, color: string, id: string) {
  const x0 = -w / 2, y0 = -h / 2;
  const rnd = seeded(id + key);
  ctx.save();
  ctx.clip();
  if (key === "kraft") {
    ctx.fillStyle = "#c9a47a";
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = "rgba(90,60,30,.18)";
    ctx.lineWidth = 1;
    for (let i = 0; i < (w * h) / 900; i++) {
      const x = x0 + rnd() * w, y = y0 + rnd() * h;
      ctx.beginPath(), ctx.moveTo(x, y), ctx.lineTo(x + (rnd() - 0.5) * 14, y + (rnd() - 0.5) * 6), ctx.stroke();
    }
  } else if (key === "koran") {
    ctx.fillStyle = "#efeae0";
    ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = "rgba(60,60,60,.55)";
    ctx.fillRect(x0 + 14, y0 + 14, w * 0.6, 12);
    const cols = Math.max(1, Math.floor(w / 150));
    const cw = (w - 28) / cols;
    for (let c = 0; c < cols; c++)
      for (let y = y0 + Math.min(40, h * 0.4); y < y0 + h - 6; y += 11) ctx.fillStyle = "rgba(70,70,70,.32)", ctx.fillRect(x0 + 14 + c * cw, y, cw - 12 - rnd() * 22, 4);
  } else if (key === "bergaris" || key === "catatan") {
    ctx.fillStyle = key === "catatan" ? "#fff6a8" : "#fffdf8";
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = key === "catatan" ? "rgba(200,170,60,.5)" : "#c9d9ef";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let y = y0 + 34; y < y0 + h; y += 28) ctx.moveTo(x0, y), ctx.lineTo(x0 + w, y);
    ctx.stroke();
  } else if (key === "kotak") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = color + "55";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = x0; x < x0 + w; x += 22) ctx.moveTo(x, y0), ctx.lineTo(x, y0 + h);
    for (let y = y0; y < y0 + h; y += 22) ctx.moveTo(x0, y), ctx.lineTo(x0 + w, y);
    ctx.stroke();
  } else if (key === "titik") {
    ctx.fillStyle = color;
    ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    for (let y = y0 + 10, r = 0; y < y0 + h + 20; y += 26, r++) for (let x = x0 + (r % 2 ? 23 : 10); x < x0 + w + 20; x += 26) ctx.beginPath(), ctx.arc(x, y, 5, 0, 7), ctx.fill();
  } else if (key === "lawas") {
    ctx.fillStyle = "#ead7b1";
    ctx.fillRect(x0, y0, w, h);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.7);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(140,90,40,.35)");
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(x0, y0, w, h);
  }
  ctx.restore();
}

function tapeFill(ctx: Ctx, key: string, w: number, h: number, color: string) {
  const x0 = -w / 2, y0 = -h / 2;
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.strokeStyle = "rgba(255,255,255,.6)";
  if (key === "garis") {
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let x = x0 - h; x < x0 + w + h; x += 22) ctx.moveTo(x, y0 + h), ctx.lineTo(x + h, y0);
    ctx.stroke();
  } else if (key === "titik") {
    for (let y = y0 + 9; y < y0 + h; y += 18) for (let x = x0 + 9; x < x0 + w; x += 18) ctx.beginPath(), ctx.arc(x, y, 3.5, 0, 7), ctx.fill();
  } else if (key === "kotak") {
    for (let y = y0, r = 0; y < y0 + h; y += 12, r++) for (let x = x0 + (r % 2) * 12; x < x0 + w; x += 24) ctx.fillRect(x, y, 12, 12);
  } else if (key === "zigzag") {
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = x0, i = 0; x < x0 + w + 12; x += 12, i++) ctx.lineTo(x, i % 2 ? y0 + h * 0.35 : y0 + h * 0.65);
    ctx.stroke();
  } else if (key === "hati") {
    ctx.font = `${Math.round(h * 0.42)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let x = x0 + 14; x < x0 + w; x += h * 0.7) ctx.fillText("♥", x, 0);
  }
  ctx.restore();
}

export function textLines(it: Item) {
  return it.s.split("\n").slice(0, 20);
}
export function textFont(it: Item, size: number) {
  return it.f === "biasa" ? `600 ${size}px ${BODY_FONT}` : `700 ${size}px ${HAND_FONT.family}`;
}

/** Ukuran kotak tulisan untuk ukuran huruf tertentu. */
export function measureText(ctx: Ctx, it: Pick<Item, "s" | "f">, size: number) {
  const lines = it.s.split("\n").slice(0, 20);
  ctx.save();
  ctx.font = textFont(it as Item, size);
  const w = Math.max(40, ...lines.map((l) => ctx.measureText(l || " ").width));
  ctx.restore();
  return { w: w + size * 0.4, h: lines.length * size * 1.18 + size * 0.25 };
}

export function drawItem(ctx: Ctx, it: Item, onLoad?: () => void) {
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.rotate(it.r);
  const w = it.w, h = it.h;
  if (it.k === "sticker") {
    ctx.shadowColor = "rgba(0,0,0,.18)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    const word = it.s.startsWith(AI_WORD) ? it.s.slice(AI_WORD.length) : /\p{L}{2}/u.test(it.s) ? it.s : null;
    if (word) {
      const col = it.c ?? WORD_COLORS[Math.floor(seeded(it.id)() * WORD_COLORS.length)];
      ctx.beginPath();
      roundRect(ctx, -w / 2, -h / 2, w, h, h / 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.beginPath();
      roundRect(ctx, -w / 2 + h * 0.08, -h / 2 + h * 0.08, w - h * 0.16, h * 0.84, h * 0.42);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const fs = h * 0.5;
      ctx.font = `700 ${fs}px ${HAND_FONT.family}`;
      ctx.fillText(word, 0, fs * 0.06, w - h * 0.3);
    } else {
      ctx.drawImage(emojiSticker(it.s), -w / 2, -h / 2, w, h);
    }
  } else if (it.k === "text") {
    const lines = textLines(it);
    const size = h / (lines.length * 1.18 + 0.25);
    ctx.font = textFont(it, size);
    ctx.fillStyle = it.c ?? "#1f1a17";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    lines.forEach((l, i) => ctx.fillText(l, -w / 2 + size * 0.2, -h / 2 + size * 0.15 + i * size * 1.18));
  } else if (it.k === "tape") {
    // ujung selotip bergerigi kiri-kanan
    const rnd = seeded(it.id);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.lineTo(w / 2, -h / 2);
    for (let y = -h / 2; y < h / 2; y += 6) ctx.lineTo(w / 2 - rnd() * 7, y);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(-w / 2, h / 2);
    for (let y = h / 2; y > -h / 2; y -= 6) ctx.lineTo(-w / 2 + rnd() * 7, y);
    ctx.closePath();
    tapeFill(ctx, it.s, w, h, it.c ?? "#f3cdd8");
  } else if (it.k === "paper") {
    ctx.shadowColor = "rgba(0,0,0,.2)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    tornRect(ctx, w, h, it.id, Math.min(16, Math.min(w, h) * 0.08));
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.shadowColor = "transparent";
    patternFill(ctx, it.s, w, h, it.c ?? "#f3cdd8", it.id);
  } else if (it.k === "photo") {
    const pad = Math.min(w, h) * 0.05;
    ctx.shadowColor = "rgba(0,0,0,.22)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.shadowColor = "transparent";
    const im = photoImg(it.s, onLoad);
    const iw = w - pad * 2, ih = h - pad * 2;
    if (im.complete && im.naturalWidth) {
      const sc = Math.max(iw / im.naturalWidth, ih / im.naturalHeight);
      const sw = iw / sc, sh = ih / sc;
      ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, -w / 2 + pad, -h / 2 + pad, iw, ih);
    } else {
      ctx.fillStyle = "#eee";
      ctx.fillRect(-w / 2 + pad, -h / 2 + pad, iw, ih);
    }
  }
  ctx.restore();
}

export function drawEl(ctx: Ctx, e: El, onLoad?: () => void) {
  if (e.t === "s") drawStroke(ctx, e);
  else drawItem(ctx, e, onLoad);
}

/** Gambar seluruh halaman. scale = piksel per satuan halaman. */
export function renderPage(canvas: HTMLCanvasElement, page: JournalPage, paper: string, scale: number, onLoad?: () => void, opts?: { watermark?: boolean }) {
  const W = Math.round(PAGE_W * scale), H = Math.round(PAGE_H * scale);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, PAGE_W, PAGE_H);
  drawPaper(ctx, paper);
  for (const e of page.els) drawEl(ctx, e, onLoad);
  if (opts?.watermark) {
    ctx.save();
    ctx.font = `700 22px ${BODY_FONT}`;
    const t = "dibuat di EClub · eclub.co.id";
    const tw = ctx.measureText(t).width;
    ctx.fillStyle = "rgba(139,34,32,.88)";
    ctx.beginPath();
    roundRect(ctx, PAGE_W - tw - 54, PAGE_H - 62, tw + 34, 40, 20);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    ctx.fillText(t, PAGE_W - tw - 37, PAGE_H - 41);
    ctx.restore();
  }
}

/** Halaman → file gambar (untuk dibagikan / diunduh / dibaca AI). */
export async function pageBlob(page: JournalPage, paper: string, opts: { scale?: number; watermark?: boolean; type?: string; quality?: number } = {}): Promise<Blob> {
  await waitPhotos(page);
  const c = document.createElement("canvas");
  renderPage(c, page, paper, opts.scale ?? 1.08, undefined, { watermark: opts.watermark });
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("gagal"))), opts.type ?? "image/jpeg", opts.quality ?? 0.88));
}

export async function pageThumb(page: JournalPage, paper: string) {
  await waitPhotos(page);
  const c = document.createElement("canvas");
  renderPage(c, page, paper, 0.26);
  const webp = c.toDataURL("image/webp", 0.72);
  return webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/jpeg", 0.72);
}

async function waitPhotos(page: JournalPage) {
  const ims = page.els.filter((e): e is Item => e.t === "i" && e.k === "photo").map((e) => photoImg(e.s));
  await Promise.all(ims.map((im) => (im.complete ? null : new Promise((r) => ((im.onload = r), (im.onerror = r))))));
  if (document.fonts?.ready) await document.fonts.ready;
}

/** Foto dari HP diperkecil jadi data URL ringan (maks 900 px). */
export async function photoToData(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const sc = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * sc);
    c.height = Math.round(im.naturalHeight * sc);
    c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
    let q = 0.82;
    let d = c.toDataURL("image/jpeg", q);
    while (d.length > 400_000 && q > 0.4) d = c.toDataURL("image/jpeg", (q -= 0.12));
    return d;
  } finally {
    URL.revokeObjectURL(url);
  }
}
