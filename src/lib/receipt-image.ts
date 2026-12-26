import { noteText, partsText, qtyLabel } from "./shop";
import { POWERED, changeOf, thanksOf, type Paper, type ReceiptData } from "./receipt";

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

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, s: number) {
  const k = Math.min(img.naturalWidth, img.naturalHeight) || 1;
  ctx.drawImage(img, (img.naturalWidth - k) / 2, (img.naturalHeight - k) / 2, k, k, x, y, s, s);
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
  const rule = (solid = false) => {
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
    const s = 132;
    g.save();
    g.beginPath();
    g.roundRect((W - s) / 2, y, s, s, 28);
    g.clip();
    cover(g, logo, (W - s) / 2, y, s);
    g.restore();
    y += s + 18;
  }
  center(r.shop, 38, 800);
  if (r.address) center(r.address, 21, 400, "#444");
  if (r.shopWa) center(`WA ${r.shopWa}`, 21, 400, "#444");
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

/** Logo hitam putih untuk printer thermal (perintah GS v 0), titiknya disebar supaya abu-abu tetap terlihat. */
export function logoRaster(img: HTMLImageElement, paper: Paper): number[] {
  const s = paper === 80 ? 200 : 144;
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, s, s);
  cover(g, img, 0, 0, s);
  const d = g.getImageData(0, 0, s, s).data;
  const v = new Float32Array(s * s);
  for (let i = 0; i < v.length; i++) v[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const w = s / 8;
  const bits = new Array<number>(w * s).fill(0);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const i = y * s + x;
      const dark = v[i] < 128;
      const e = v[i] - (dark ? 0 : 255);
      if (dark) bits[y * w + (x >> 3)] |= 0x80 >> (x & 7);
      if (x + 1 < s) v[i + 1] += (e * 7) / 16;
      if (y + 1 < s) {
        if (x > 0) v[i + s - 1] += (e * 3) / 16;
        v[i + s] += (e * 5) / 16;
        if (x + 1 < s) v[i + s + 1] += e / 16;
      }
    }
  }
  return [0x1b, 0x61, 1, 0x1d, 0x76, 0x30, 0, w & 255, w >> 8, s & 255, s >> 8, ...bits, 0x0a];
}
