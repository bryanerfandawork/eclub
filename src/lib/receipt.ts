import type { NotaStyle } from "./shift";
import { noteText, partsText, qtyLabel, type OrderItem } from "./shop";

/** Isi nota: dipakai untuk WhatsApp, printer thermal, cetak biasa, dan pratinjau di layar. */
export type ReceiptPay = { name: string; kind?: string; amount: number; stage?: string };
export type ReceiptData = {
  shop: string;
  shopWa?: string | null;
  address?: string | null;
  code: string;
  /** Waktu yang sudah diformat, lengkap dengan zona. */
  at: string;
  cashier?: string | null;
  shift?: string | null;
  buyer?: string | null;
  memberNo?: string | null;
  buyerAddress?: string | null;
  items: Pick<OrderItem, "name" | "price" | "qty" | "parts" | "note">[];
  subtotal: number;
  discountPct?: number;
  /** Diskon member (di luar potongan lain). */
  memberDisc: number;
  extra: number;
  total: number;
  pays: ReceiptPay[];
  /** Uang tunai yang diserahkan, untuk menghitung kembalian. */
  given?: number | null;
  left?: number;
  /** Tagihan pesanan online yang belum dibayar: daftar cara bayar. */
  bill?: { name: string; info: string | null }[] | null;
  review?: string | null;
  footer?: string | null;
  /** Baris tambahan, mis. Instagram atau aturan tukar barang. */
  info?: string | null;
  logo?: string | null;
  tagline?: string | null;
  look?: Pick<NotaStyle, "logo_size" | "logo_look" | "style" | "name_size">;
};

export const POWERED = "powered by eclub.co.id";
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const num = (n: number) => Math.round(n).toLocaleString("id-ID");

export const receiptTime = (iso: string, tz = "Asia/Jakarta", label = "WIB") => `${new Date(iso).toLocaleString("id-ID", { timeZone: tz, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(", ", " ")} ${label}`;

/** 6281122227117 menjadi 0811-2222-7117, supaya mudah dibaca. */
export function phoneText(s: string): string {
  const d = s.replace(/\D/g, "").replace(/^62/, "0");
  return /^0\d{8,12}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}` : s;
}

/** Ucapan penutup nota: kalimat pilihan pemilik, atau ucapan bawaan. */
export const thanksOf = (r: Pick<ReceiptData, "footer" | "bill">) => r.footer?.trim() || (r.bill ? "Terima kasih sudah memesan!" : "Terima kasih sudah berbelanja!\nSampai jumpa lagi");

/** Kembalian hanya dari uang tunai: yang diserahkan dikurangi bagian yang dibayar tunai. */
export function changeOf(r: Pick<ReceiptData, "given" | "pays" | "total">): number {
  if (!r.given) return 0;
  const cash = r.pays.filter((p) => p.kind === "cash").reduce((n, p) => n + p.amount, 0) || (r.pays.length ? 0 : r.total);
  return cash ? Math.max(0, r.given - cash) : 0;
}

/** Teks nota untuk WhatsApp. */
export function receiptWa(r: ReceiptData): string {
  const change = changeOf(r);
  const line = "━━━━━━━━━━━━━━";
  const l = [`*${r.shop.toUpperCase()}*`];
  if (r.tagline) l.push(`_${r.tagline}_`);
  if (r.address) l.push(r.address);
  if (r.shopWa) l.push(`WA ${phoneText(r.shopWa)}`);
  l.push(line, `🧾 *${r.bill ? "Tagihan" : "Nota"} #${r.code}*`, r.at);
  if (r.cashier) l.push(`Kasir: ${r.cashier}`);
  if (r.buyer) l.push(`Pelanggan: ${r.buyer}`);
  l.push(line, ...r.items.flatMap((i) => [`*${i.name}*`, `${qtyLabel(i.qty)} x ${rp(i.price)} = ${rp(i.price * i.qty)}`, ...(i.parts?.length ? [`Isi: ${partsText(i.parts)}`] : []), ...(i.note ? [`Catatan: ${noteText(i.note)}`] : [])]), line);
  if (r.subtotal !== r.total) l.push(`Subtotal: ${rp(r.subtotal)}`);
  if (r.memberDisc > 0) l.push(`Diskon member${r.memberNo ? ` (${r.memberNo})` : ""}${r.discountPct ? ` ${r.discountPct}%` : ""}: -${rp(r.memberDisc)}`);
  if (r.extra > 0) l.push(`Potongan: -${rp(r.extra)}`);
  l.push(`*TOTAL: ${rp(r.total)}*`);
  if (r.bill) {
    if (r.buyerAddress) l.push("", `📍 Dikirim ke: ${r.buyerAddress}`);
    if (r.bill.length) l.push("", "Bisa dibayar lewat:", ...r.bill.map((b) => `• ${b.name}${b.info ? `: ${b.info}` : ""}`), "", "Setelah bayar, kirim buktinya di sini ya.");
  } else {
    for (const p of r.pays) l.push(`${p.stage === "down" ? "Uang muka" : p.stage === "settle" ? "Pelunasan" : "Dibayar"} ${p.name}: ${rp(p.amount)}`);
    if (change > 0) l.push(`Tunai diterima ${rp(r.given ?? 0)} · Kembali ${rp(change)}`);
    if (r.left) l.push(`*Belum dibayar: ${rp(r.left)}*`);
  }
  if (r.review) l.push("", `⭐ Puas belanjanya? Beri bintang di sini: ${r.review}`);
  l.push("", `${thanksOf(r)} 🙏`);
  if (r.info) l.push(r.info);
  l.push("", `_${POWERED}_`);
  return l.join("\n");
}

export type Paper = 58 | 80;
/** Jumlah huruf per baris: 58 mm = 32, 80 mm = 48 (huruf standar printer thermal). */
export const colsOf = (p: Paper) => (p === 80 ? 48 : 32);

/** Printer thermal hanya mengenal huruf dasar: buang emoji & aksen. */
export const ascii = (s: string) => s.normalize("NFKD").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[•·]/g, "-").replace(/[^\x20-\x7e\n]/g, "").replace(/ {2,}/g, " ").trim();

function wrap(s: string, w: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (let word of s.split(" ")) {
    while (word.length > w) {
      if (cur) out.push(cur);
      cur = "";
      out.push(word.slice(0, w));
      word = word.slice(w);
    }
    if (!cur) cur = word;
    else if (cur.length + 1 + word.length <= w) cur += " " + word;
    else {
      out.push(cur);
      cur = word;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Baris tengah dibagi rata, supaya tidak ada satu kata tertinggal sendirian di baris terakhir. */
function balance(s: string, w: number): string[] {
  const n = wrap(s, w).length;
  let best = w;
  if (n > 1) for (let k = w - 1; k > w / 3 && wrap(s, k).length === n; k--) best = k;
  return wrap(s, best);
}

/** big = lebar dan tinggi dua kali; tall = tinggi dua kali saja; gap = jarak kosong sebelum baris (titik). */
export type PrintLine = { t: string; align?: "center"; bold?: boolean; big?: boolean; tall?: boolean; gap?: number };

/** Baris nota untuk kertas thermal. */
export function receiptLines(r: ReceiptData, paper: Paper = 58): PrintLine[] {
  const w = colsOf(paper);
  const out: PrintLine[] = [];
  let gap = 0;
  const push = (l: PrintLine) => {
    out.push(gap ? { ...l, gap } : l);
    gap = 0;
  };
  const text = (s: string, o: Omit<PrintLine, "t"> = {}) => (o.align ? balance : wrap)(ascii(s), o.big ? Math.floor(w / 2) : w).forEach((t) => push({ t, ...o }));
  const pair = (a: string, b: string, o: Omit<PrintLine, "t"> = {}) => {
    const left = ascii(a);
    const room = w - b.length - 1;
    if (left.length <= room) push({ t: left + " ".repeat(w - left.length - b.length) + b, ...o });
    else {
      wrap(left, w).forEach((t) => push({ t, ...o }));
      push({ t: b.padStart(w), ...o });
    }
  };
  const look = r.look?.style ?? "rapi";
  const rule = (strong = false) => {
    if (look === "polos") gap = 18;
    else {
      gap = 6;
      push({ t: (look === "tegas" && strong ? "=" : "-").repeat(w) });
      gap = 6;
    }
  };
  const info = (a: string, b: string) => wrap(ascii(b), w - 11).forEach((t, k) => push({ t: `${k ? " ".repeat(11) : `${a.padEnd(9)}: `}${t}` }));
  const change = changeOf(r);
  const name = ascii(r.shop);
  // Nama besar hanya bila muat satu baris; kalau panjang, hurufnya ditinggikan saja supaya tidak terpotong.
  const big = r.look?.name_size !== "m" && name.length <= w / 2;
  if (r.logo) gap = 10;
  text(name, { align: "center", bold: true, big, tall: !big && r.look?.name_size !== "m" });
  gap = 8;
  if (r.tagline) text(r.tagline, { align: "center" });
  if (r.address) for (const a of r.address.split("\n")) text(a, { align: "center" });
  if (r.shopWa) text(`WA ${phoneText(r.shopWa)}`, { align: "center" });
  rule(true);
  info(r.bill ? "Tagihan" : "Nota", `#${r.code}`);
  info("Tanggal", r.at);
  if (r.cashier) info("Kasir", `${r.cashier}${r.shift ? ` (${r.shift})` : ""}`);
  if (r.buyer) info("Pelanggan", r.buyer);
  if (r.memberNo) info("Member", r.memberNo);
  rule();
  for (const [k, i] of r.items.entries()) {
    if (k) gap = 8;
    text(i.name, { bold: true });
    if (i.parts?.length) text(`Isi: ${partsText(i.parts)}`);
    if (i.note) text(`Catatan: ${noteText(i.note)}`);
    pair(`  ${qtyLabel(i.qty)} x ${num(i.price)}`, num(i.price * i.qty));
  }
  rule(true);
  if (r.subtotal !== r.total) pair("Subtotal", num(r.subtotal));
  if (r.memberDisc > 0) pair(`Diskon member${r.discountPct ? ` ${r.discountPct}%` : ""}`, `-${num(r.memberDisc)}`);
  if (r.extra > 0) pair("Potongan", `-${num(r.extra)}`);
  pair("TOTAL", rp(r.total), { bold: true, tall: true });
  gap = 8;
  if (r.bill) for (const b of r.bill) text(`${b.name}${b.info ? `: ${b.info}` : ""}`);
  else {
    for (const p of r.pays) pair(p.stage === "down" ? `DP ${p.name}` : p.name, num(p.amount));
    if (change > 0) {
      pair("Tunai diterima", num(r.given ?? 0));
      pair("Kembali", num(change), { bold: true });
    }
    if (r.left) pair("BELUM DIBAYAR", rp(r.left), { bold: true });
  }
  rule();
  for (const t of thanksOf(r).split("\n")) text(t, { align: "center", bold: true });
  if (r.info) {
    gap = 8;
    for (const t of r.info.split("\n")) text(t, { align: "center" });
  }
  gap = 20;
  text(POWERED, { align: "center" });
  return out;
}

/** Perintah ESC/POS, bahasa yang dipakai hampir semua printer thermal. */
export function escpos(lines: PrintLine[], logo: number[] = []): Uint8Array {
  const b: number[] = [0x1b, 0x40, ...logo];
  for (const l of lines) {
    if (l.gap) b.push(0x1b, 0x4a, l.gap);
    b.push(0x1b, 0x61, l.align === "center" ? 1 : 0, 0x1b, 0x45, l.bold ? 1 : 0, 0x1d, 0x21, l.big ? 0x11 : l.tall ? 0x01 : 0);
    for (const c of l.t) b.push(c.charCodeAt(0) & 0x7f);
    b.push(0x0a);
  }
  // Kembalikan ke huruf biasa, dorong kertas, lalu potong (printer tanpa pemotong mengabaikannya).
  b.push(0x1d, 0x21, 0, 0x1b, 0x45, 0, 0x1b, 0x61, 0, 0x1b, 0x64, 4, 0x1d, 0x56, 1);
  return new Uint8Array(b);
}

/** Teks polos untuk cetak lewat peramban (AirPrint / printer biasa). */
export const receiptPlain = (r: ReceiptData, paper: Paper = 58) =>
  receiptLines(r, paper).map((l) => (l.align === "center" ? " ".repeat(Math.max(0, Math.floor((colsOf(paper) - l.t.length) / 2))) + l.t : l.t)).join("\n");

/** Data toko yang dibutuhkan nota. */
export type ReceiptShop = { name: string; whatsapp?: string | null; address?: string | null; tz: string; zone: string; footer?: string | null; info?: string | null; logo?: string | null; reviewUrl?: string | null; tagline?: string | null; look?: ReceiptData["look"]; showCashier?: boolean; showBuyer?: boolean };
type SaleLike = { code: string; at: string; status: string; cashier: string | null; shift: string | null; name: string; member_no: string | null; items: Pick<OrderItem, "name" | "price" | "qty" | "parts" | "note">[]; subtotal: number; discount_pct: number; discount: number; extra: number; total: number; pays: ReceiptPay[]; paid: number | null; left: number; address?: string | null };

/** Susun nota dari penjualan yang tersimpan. `bill` = cara bayar untuk tagihan pesanan yang belum selesai. */
export function receiptOf(s: SaleLike, shop: ReceiptShop, bill?: { name: string; info: string | null }[] | null): ReceiptData {
  return {
    shop: shop.name,
    shopWa: shop.whatsapp,
    address: shop.address,
    code: s.code,
    at: receiptTime(s.at, shop.tz, shop.zone),
    cashier: shop.showCashier === false ? null : s.cashier,
    shift: s.shift === "Tanpa jadwal" ? null : s.shift,
    buyer: shop.showBuyer !== false && s.name && s.name !== "Pelanggan umum" ? s.name : null,
    memberNo: s.member_no,
    buyerAddress: s.address,
    items: s.items,
    subtotal: s.subtotal,
    discountPct: s.discount_pct,
    memberDisc: Math.max(0, s.discount - s.extra),
    extra: s.extra,
    total: s.total,
    pays: s.pays,
    given: s.paid,
    left: s.left,
    bill: s.status === "done" ? null : (bill ?? []),
    review: s.status === "done" && shop.reviewUrl ? `${shop.reviewUrl}?ulasan=${s.code}#ulasan` : null,
    footer: shop.footer,
    info: shop.info,
    logo: shop.logo,
    tagline: shop.tagline,
    look: shop.look,
  };
}

/** Data toko untuk nota, dari baris shops. */
export const receiptShop = (s: { name: string; whatsapp?: string | null; address?: string | null; logo_url?: string | null; pos?: NotaStyle }, zone: { tz: string; label: string }, reviewUrl: string | null): ReceiptShop => ({
  name: s.pos?.name || s.name,
  tagline: s.pos?.tagline,
  whatsapp: s.pos?.show_wa === false ? null : s.whatsapp,
  address: s.pos?.show_address === false ? null : s.pos?.address || s.address,
  tz: zone.tz,
  zone: zone.label,
  footer: s.pos?.footer,
  info: s.pos?.info,
  logo: s.pos?.logo === false ? null : s.logo_url,
  look: { logo_size: s.pos?.logo_size, logo_look: s.pos?.logo_look, style: s.pos?.style, name_size: s.pos?.name_size },
  showCashier: s.pos?.show_cashier,
  showBuyer: s.pos?.show_buyer,
  reviewUrl,
});
