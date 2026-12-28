import { parseMany } from "./fin-parse";
import type { Book } from "./finance";
import type { Pocket } from "./pockets";

/** Uang yang ditulis jelas: 20rb, 20 ribu, 25k, 1,5jt, Rp20.000, 150.000. Angka polos ("2 porsi", "jam 9") tidak dihitung. */
const MONEY = /(?:\brp\.?\s*\d|\b\d+(?:[.,]\d+)?\s*(?:rb|ribu|k|jt|juta)\b|\b\d{1,3}(?:\.\d{3})+\b)/i;
/** Kata yang menandakan orang sedang bicara dengan tim EClub atau bertanya, bukan mencatat. */
const TO_HUMAN = /\b(bukti|konfirmasi|sudah (?:di)?(?:bayar|transfer|tf|kirim)|(?:udah|udh|sdh|dah) (?:di)?(?:bayar|transfer|tf|kirim)|eclub|paket (?:plus|pro)|plus|pro ai|langganan|perpanjang\w*|upgrade|kupon|kode|promo|diskon|voucher|refund|pengembalian|komisi|kredit ai|qris|pesanan|order|invoice|harga(?:nya)?|berapa|brp|kenapa|mengapa|kok|gimana|bagaimana|apakah|apa|bisa|boleh|tolong|mohon|minta|bantu|min|admin|kak|kakak|mas|mbak|mba|halo|hai|hi|permisi|assalamu\w*|maaf|terima kasih|makasih|error|gagal|belum masuk|salah)\b/i;
/** Rencana atau pengandaian: uangnya belum benar-benar keluar atau masuk. */
const NOT_YET = /\b(besok|lusa|nanti|mau|pengen|ingin|rencana(?:nya)?|akan|kalau|kalo|jika|target|harus|perlu|butuh|jangan|belum|tidak jadi|ga jadi|gak jadi|nggak jadi|batal|minggu depan|bulan depan|ingat\w*)\b/i;

/**
 * Pesan WhatsApp tanpa kata perintah yang jelas berisi catatan uang ("bensin 20rb, makan siang 25rb").
 * Sengaja ketat: kalau ragu, pesannya dibiarkan untuk dibalas tim EClub.
 */
export function isMoneyNote(raw: string, pockets: Pocket[] = [], books: Book[] = []): boolean {
  const text = raw.trim();
  if (!text || text.length > 200 || /[?]|https?:|\n\s*\n/i.test(text)) return false;
  if (!MONEY.test(text) || TO_HUMAN.test(text) || NOT_YET.test(text)) return false;
  // Harus ada keterangan, bukan nominal saja.
  if (!/[a-z]{3,}/i.test(text.replace(new RegExp(MONEY.source, "gi"), "").replace(/\b(rp|bayar|dibayar|pembayaran|beli|dapat|keluar|masuk|kirim|dan|ke|dari|sebesar|ya)\b/gi, ""))) return false;
  const drafts = parseMany(text, pockets, books);
  return drafts.length > 0 && drafts.every((d) => d.kind_sure !== false && !d.go && d.kind !== "transfer");
}
