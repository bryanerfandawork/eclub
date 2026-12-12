/** Usulan aksi dari asisten Pro AI. Tidak ada yang tersimpan sebelum pengguna menekan Simpan. */
export type AiActionType = "rencana" | "kebiasaan" | "keuangan" | "syukur" | "langkah_mimpi";
export type AiAction = {
  type: AiActionType;
  /** Judul rencana / nama kebiasaan / hal yang disyukuri / langkah mimpi. */
  judul: string;
  /** YYYY-MM-DD untuk rencana. Kosong = hari ini. */
  tanggal: string;
  dream_id: string;
  emoji: string;
  /** Kalimat transaksi untuk keuangan, misal "makan siang 30rb pakai OVO". */
  teks: string;
};
export type ChatMode = "cerita" | "jurnal" | "coach" | "tulis";

export const MODES: { key: ChatMode; label: string; emoji: string; hint: string; feature: "ai_messages" | "ai_journal" | "ai_coach" }[] = [
  { key: "cerita", label: "Ngobrol", emoji: "💬", hint: "Curhat, tanya keuangan, simulasi mimpi", feature: "ai_messages" },
  { key: "jurnal", label: "Jurnal", emoji: "📓", hint: "Tulis seperti diary, jadi rencana & catatan", feature: "ai_journal" },
  { key: "coach", label: "Coach", emoji: "🧭", hint: "Strategi usaha & analisis mendalam", feature: "ai_coach" },
  { key: "tulis", label: "Bantu tulis", emoji: "✍️", hint: "Caption, pesan tagihan, proposal", feature: "ai_journal" },
];

export const ACTION_META: Record<AiActionType, { emoji: string; label: string }> = {
  rencana: { emoji: "📌", label: "Rencana" },
  kebiasaan: { emoji: "🔁", label: "Kebiasaan" },
  keuangan: { emoji: "💸", label: "Catat uang" },
  syukur: { emoji: "🙏", label: "Syukur" },
  langkah_mimpi: { emoji: "💎", label: "Langkah mimpi" },
};

/** Pemisah antara teks jawaban dan data (usulan aksi, kuota) di aliran jawaban chat. */
export const DATA_SEP = "\u001e";

export function cleanActions(raw: unknown): AiAction[] {
  if (!Array.isArray(raw)) return [];
  const types = Object.keys(ACTION_META);
  return raw
    .map((a) => a as Partial<AiAction>)
    .filter((a) => a && types.includes(String(a.type)) && (String(a.judul ?? "").trim() || String(a.teks ?? "").trim()))
    .slice(0, 12)
    .map((a) => ({
      type: a.type as AiActionType,
      judul: String(a.judul ?? "").trim().slice(0, 160),
      tanggal: /^\d{4}-\d{2}-\d{2}$/.test(String(a.tanggal ?? "")) ? String(a.tanggal) : "",
      dream_id: String(a.dream_id ?? "").slice(0, 40),
      emoji: String(a.emoji ?? "").slice(0, 8),
      teks: String(a.teks ?? "").trim().slice(0, 300),
    }));
}

export type RaporAi = { judul: string; ringkasan: string; menang: string[]; perhatian: string[]; saran: { judul: string; alasan: string; rencana: string }[] };
export type Nudge = { sapaan: string; poin: { teks: string; rencana: string }[] };

/**
 * Kredit AI: 1 kredit = 1 pesan biasa (Teman Cerita, Jurnal, Bantu tulis, Foto nota).
 * Coach & Rapor memakai model pintar yang ±25x lebih mahal, jadi 25 kredit.
 * Pengingat pagi & suara gratis (tidak memotong kredit).
 */
export const AI_CREDIT_COST: Record<string, number> = {
  ai_messages: 1,
  ai_journal: 1,
  ai_receipt: 1,
  ai_coach: 25,
  ai_rapor: 25,
  /** Action plan dari catatan rapat (bisa diubah di Admin > Paket). */
  ai_rapat: 10,
  ai_voice: 0,
  ai_reminder: 0,
  /** Asisten WhatsApp: per pesan yang diproses (bisa diubah di Admin > Paket). */
  wa_assistant: 1,
};
/** Kredit bulanan bawaan Pro AI (bisa diubah di Admin > Paket). */
export const DEFAULT_MONTHLY_CREDITS = 750;
/** Paket Kredit AI tambahan bawaan (jumlah, harga coret, harga jual: bisa diubah di Admin > Paket). */
export const CREDIT_PACKS = [
  { product: "ai_credit_s", key: "s", name: "Kecil", qty: 200, list: 29000, price: 19000 },
  { product: "ai_credit_m", key: "m", name: "Sedang", qty: 500, list: 69000, price: 45000 },
  { product: "ai_credit_l", key: "l", name: "Besar", qty: 1000, list: 129000, price: 79000 },
] as const;

/** Paket kredit dengan angka terbaru dari pengaturan (app_settings ai_credit_<key>_qty/_list/_price). */
export function creditPacks(settings: Record<string, unknown>) {
  const num = (k: string, d: number) => {
    const v = Number(settings[k]);
    return Number.isFinite(v) && v >= 0 && settings[k] !== null && settings[k] !== "" && settings[k] !== undefined ? v : d;
  };
  return CREDIT_PACKS.map((p) => ({ ...p, qty: num(`ai_credit_${p.key}_qty`, p.qty), list: num(`ai_credit_${p.key}_list`, p.list), price: num(`ai_credit_${p.key}_price`, p.price) })).filter((p) => p.qty > 0 && p.price > 0);
}
