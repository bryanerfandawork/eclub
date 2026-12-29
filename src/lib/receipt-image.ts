import { noteText, partsText, qtyLabel } from "./shop";
import { POWERED, changeOf, colsOf, phoneText, thanksOf, type Paper, type PrintLine, type ReceiptData } from "./receipt";

/** Nota sebagai gambar (berlogo): dipakai untuk pratinjau, dibagikan, dan cetak lewat peramban. Hanya di peramban. */
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Logo toko. null = belum ada atau gagal dimuat, nota tetap jadi tanpa logo. */
export function loadLogo(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url || typeof window === "undefined") return Promise.resolve(null);
  return new Promise((done) => {
    const img = new Image();
    const stop = setTimeout(() => done(null), 5000);
    img.crossOrigin = "anonymous";
    img.onload = () => { clearTimeout(stop); done(img); };
    img.onerror = () => { clearTimeout(stop); done(null); };
    // Penanda di belakang alamat: hindari salinan lama di peramban yang tersimpan tanpa izin lintas situs.
    img.src = /^https?:/.test(url) ? `${url}${url.includes("?") ? "&" : "?"}nota=1` : url;
  });
}

export function drawReceipt(r: ReceiptData, logo: HTMLImageElement | null): HTMLCanvasElement {
  const W = 640;
  const P = 36;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = 1500 + r.items.length * 130;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, c.height);
  g.textBaseline = "top";
  let y = 36;
  const font = (size: number, weight = 400) => { g.font = `${weight} ${size}px ${FONT}`; };
  const lines = (t: string, max: number) => {
    const out: string[] = [];
    for (const part of t.split("\n")) {
      let cur = "";
      for (const w of part.split(" ")) {
        const next = cur ? `${cur} ${w}` : w;
        if (cur && g.measureText(next).width > max) { out.push(cur); cur = w; } else cur = next;
      }
      out.push(cur);
    }
    return out;
  };
  const center = (t: string, size: number, weight = 400, color = "#111") => {
    font(size, weight);
    g.fillStyle = color;
    g.textAlign = "center";
    for (const l of lines(t, W - P * 2)) { g.fillText(l, W / 2, y); y += Math.round(size * 1.35); }
  };
  const pair = (a: string, b: string, size = 24, weight = 400, color = "#111") => {
    font(size, weight);
    g.fillStyle = color;
    g.textAlign = "right";
    g.fillText(b, W - P, y);
    const room = W - P * 2 - g.measureText(b).width - 16;
    g.textAlign = "left";
    for (const l of lines(a, room)) { g.fillText(l, P, y); y += Math.round(size * 1.4); }
  };
  const look = r.look?.style ?? "rapi";
  const rule = (solid = false) => {
    if (look === "polos") { y += 22; return; }
    if (look === "tegas") solid = true;
    y += 10;
    g.strokeStyle = solid ? "#111" : "#999";
    g.lineWidth = 2;
    g.setLineDash(solid ? [] : [8, 7]);
    g.beginPath();
    g.moveTo(P, y);
    g.lineTo(W - P, y);
    g.stroke();
    g.setLineDash([]);
    y += 18;
  };

  if (logo) {
    const s = { s: 100, m: 140, l: 200 }[r.look?.logo_size ?? "m"];
    // Logo tidak dipotong: yang melebar tetap utuh.
    const k = Math.min((s * 1.8) / (logo.naturalWidth || 1), s / (logo.naturalHeight || 1));
    const lw = logo.naturalWidth * k;
    const lh = logo.naturalHeight * k;
    g.save();
    g.beginPath();
    g.roundRect((W - lw) / 2, y, lw, lh, 18);
    g.clip();
    g.drawImage(logo, (W - lw) / 2, y, lw, lh);
    g.restore();
    y += lh + 18;
  }
  center(r.shop, r.look?.name_size === "m" ? 30 : 38, 800);
  if (r.tagline) center(r.tagline, 22, 600, "#444");
  if (r.address) center(r.address, 21, 400, "#444");
  if (r.shopWa) center(`WA ${phoneText(r.shopWa)}`, 21, 400, "#444");
  rule(true);
  pair(`${r.bill ? "Tagihan" : "Nota"} #${r.code}`, r.at, 22, 600);
  if (r.cashier) pair("Kasir", `${r.cashier}${r.shift ? ` (${r.shift})` : ""}`, 22, 400, "#444");
  if (r.buyer) pair("Pelanggan", r.buyer, 22, 400, "#444");
  if (r.memberNo) pair("Member", r.memberNo, 22, 400, "#444");
  rule();
  for (const i of r.items) {
    pair(i.name, rp(i.price * i.qty), 25, 600);
    pair(`${qtyLabel(i.qty)} x ${rp(i.price)}`, "", 21, 400, "#555");
    if (i.parts?.length) pair(`Isi: ${partsText(i.parts)}`, "", 20, 400, "#555");
    if (i.note) pair(`Catatan: ${noteText(i.note)}`, "", 20, 400, "#555");
    y += 6;
  }
  rule();
  if (r.subtotal !== r.total) pair("Subtotal", rp(r.subtotal));
  if (r.memberDisc > 0) pair(`Diskon member${r.discountPct ? ` ${r.discountPct}%` : ""}`, `-${rp(r.memberDisc)}`);
  if (r.extra > 0) pair("Potongan", `-${rp(r.extra)}`);
  pair("TOTAL", rp(r.total), 36, 800);
  y += 4;
  if (r.bill) {
    if (r.bill.length) { pair("Bisa dibayar lewat:", "", 22, 600); for (const b of r.bill) pair(`• ${b.name}${b.info ? `: ${b.info}` : ""}`, "", 22); }
  } else {
    for (const p of r.pays) pair(p.stage === "down" ? `Uang muka ${p.name}` : p.stage === "settle" ? `Pelunasan ${p.name}` : p.name, rp(p.amount), 24);
    const change = changeOf(r);
    if (change > 0) { pair("Tunai diterima", rp(r.given ?? 0)); pair("Kembali", rp(change), 26, 700); }
    if (r.left) pair("Belum dibayar", rp(r.left), 26, 700);
  }
  rule();
  center(thanksOf(r), 25, 700);
  if (r.info) { y += 4; center(r.info, 21, 400, "#444"); }
  y += 16;
  center(POWERED, 19, 600, "#8b2220");
  y += 24;
  const out = document.createElement("canvas");
  out.width = W;
  out.height = Math.min(c.height, Math.ceil(y));
  out.getContext("2d")!.drawImage(c, 0, 0);
  return out;
}

export type Bits = { w: number; h: number; on: Uint8Array };

/**
 * Logo hitam putih untuk printer thermal.
 * clean: warna latar yang rata (mis. hitam atau merah) dibuang, jadi hanya gambarnya yang tercetak. Bidang hitam besar
 * di kertas thermal mudah bergaris dan boros panas.
 */
export function logoBits(img: HTMLImageElement, paper: Paper, look: ReceiptData["look"] = {}): Bits {
  const M = 256;
  const k = Math.min(M / (img.naturalWidth || 1), M / (img.naturalHeight || 1));
  const sw = Math.max(1, Math.round(img.naturalWidth * k));
  const sh = Math.max(1, Math.round(img.naturalHeight * k));
  const paint = (w: number, h: number, x = 0, y = 0, cw = sw, ch = sh) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = "high";
    const fx = img.naturalWidth / sw;
    const fy = img.naturalHeight / sh;
    g.drawImage(img, x * fx, y * fy, cw * fx, ch * fy, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  // Warna latar = warna yang sama di hampir seluruh tepi logo.
  const d = paint(sw, sh);
  const at = (i: number) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
  const edge: number[][] = [];
  for (let x = 0; x < sw; x++) edge.push(at(x), at((sh - 1) * sw + x));
  for (let y = 0; y < sh; y++) edge.push(at(y * sw), at(y * sw + sw - 1));
  const mid = [0, 1, 2].map((n) => edge.map((e) => e[n]).sort((a, b) => a - b)[edge.length >> 1]);
  const far = (r: number, g: number, b: number) => Math.hypot(r - mid[0], g - mid[1], b - mid[2]);
  const flat = look?.logo_look !== "full" && edge.filter((e) => far(e[0], e[1], e[2]) < 40).length > edge.length * 0.85;
  const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
  let max = 1;
  let [x0, y0, x1, y1] = [sw, sh, -1, -1];
  if (flat) {
    for (let i = 0; i < sw * sh; i++) max = Math.max(max, far(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
    for (let i = 0; i < sw * sh; i++) {
      if (far(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) < max * 0.25) continue;
      x0 = Math.min(x0, i % sw);
      x1 = Math.max(x1, i % sw);
      y0 = Math.min(y0, Math.floor(i / sw));
      y1 = Math.max(y1, Math.floor(i / sw));
    }
  }
  if (x1 < x0 || max < 30) [x0, y0, x1, y1] = [0, 0, sw - 1, sh - 1];
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  // Ukuran cetak (8 titik = 1 mm).
  const tall = { s: 96, m: 136, l: 192 }[look?.logo_size ?? "m"] * (paper === 80 ? 1.3 : 1);
  const z = Math.min(tall / ch, (paper === 80 ? 480 : 320) / cw);
  const w = Math.max(8, Math.round((cw * z) / 8) * 8);
  const h = Math.max(8, Math.round(ch * z));
  const q = paint(w, h, x0, y0, cw, ch);
  const v = new Float32Array(w * h);
  for (let i = 0; i < v.length; i++) {
    const [r, g, b] = [q[i * 4], q[i * 4 + 1], q[i * 4 + 2]];
    // Kontras dinaikkan supaya garis tegas, bukan bintik-bintik.
    const ink = flat && max >= 30 ? Math.min(1, Math.max(0, (far(r, g, b) / max - 0.2) / 0.4)) : 1 - lum(r, g, b) / 255;
    v[i] = 255 * (1 - ink);
  }
  const on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dark = v[i] < 128;
      const e = v[i] - (dark ? 0 : 255);
      if (dark) on[i] = 1;
      if (x + 1 < w) v[i + 1] += (e * 7) / 16;
      if (y + 1 < h) {
        if (x > 0) v[i + w - 1] += (e * 3) / 16;
        v[i + w] += (e * 5) / 16;
        if (x + 1 < w) v[i + w + 1] += e / 16;
      }
    }
  }
  return { w, h, on };
}

/** Perintah cetak gambar (GS v 0). */
export function logoRaster({ w, h, on }: Bits): number[] {
  const row = w / 8;
  const bytes = new Array<number>(row * h).fill(0);
  for (let i = 0; i < on.length; i++) if (on[i]) bytes[Math.floor(i / w) * row + ((i % w) >> 3)] |= 0x80 >> (i % w & 7);
  return [0x1b, 0x61, 1, 0x1d, 0x76, 0x30, 0, row & 255, row >> 8, h & 255, h >> 8, ...bytes];
}

/** Tiruan hasil cetak di kertas thermal: 1 titik printer = 1 piksel, huruf 12 x 24 titik. */
export function drawThermal(lines: PrintLine[], logo: Bits | null, paper: Paper): HTMLCanvasElement {
  const W = colsOf(paper) * 12;
  const pad = 24;
  const c = document.createElement("canvas");
  c.width = W + pad * 2;
  c.height = pad * 2 + (logo?.h ?? 0) + lines.reduce((n, l) => n + (l.gap ?? 0) + (l.big || l.tall ? 54 : 30), 0);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1a1a1a";
  let y = pad;
  if (logo) {
    const x0 = Math.floor((c.width - logo.w) / 2);
    for (let i = 0; i < logo.on.length; i++) if (logo.on[i]) g.fillRect(x0 + (i % logo.w), y + Math.floor(i / logo.w), 1, 1);
    y += logo.h;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const l of lines) {
    y += l.gap ?? 0;
    const sx = l.big ? 2 : 1;
    const sy = l.big || l.tall ? 2 : 1;
    const x = pad + (l.align === "center" ? (W - l.t.length * 12 * sx) / 2 : 0);
    g.font = `${l.bold ? 700 : 400} 20px ui-monospace, "Roboto Mono", Menlo, Consolas, monospace`;
    for (let k = 0; k < l.t.length; k++) {
      g.save();
      g.translate(x + (k + 0.5) * 12 * sx, y + 12 * sy);
      g.scale(sx, sy);
      g.fillText(l.t[k], 0, 1);
      g.restore();
    }
    y += 24 * sy + 6;
  }
  return c;
}
