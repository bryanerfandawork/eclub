/**
 * Saran dari "Ada kabar apa hari ini?" (Hari ini, 13 Des 2026, Ridha). Tanpa AI: aturan kata kunci sederhana.
 *  - Perasaan baik ("senang", "alhamdulillah", "lega", ...)  → simpan sebagai syukur.
 *  - Cocok dengan nama kebiasaan member ("minum air 5 liter" → kebiasaan "Minum air 2 liter")  → centang kebiasaan.
 *  - Ada angka uang ("bensin 30rb")  → buka lembar Catat (lib/fin-parse) untuk dicek lalu disimpan.
 *  - Niat ("mau", "akan", "nanti", "besok", "harus")  → tambah rencana hari ini.
 * Kalimat dipecah per koma / titik / "dan" / "terus", jadi satu cerita bisa menghasilkan beberapa saran.
 */

export type HabitLite = { id: string; name: string; emoji: string; done: boolean };
export type Suggestion =
  | { kind: "syukur"; text: string }
  | { kind: "habit"; id: string; label: string; emoji: string; text: string }
  | { kind: "plan"; text: string; tomorrow: boolean }
  | { kind: "uang"; text: string };

const FEEL =
  /\b(senang|seneng|bahagia|bersyukur|syukur|alhamdulillah|alhamdulilah|lega|happy|gembira|puas|beruntung|berkah|nikmat|terharu|bangga|tenang|semangat|sehat|lancar|berhasil|sukses|dapat rezeki|rezeki|dikasih|diberi|ketemu)\b/i;
const PLAN = /\b(mau|akan|nanti|besok|harus|rencana|target|pengen|ingin|perlu|jangan lupa)\b/i;
const MONEY = /(\d[\d.,]*\s*(rb|ribu|k|jt|juta|rp)\b|\brp\.?\s*\d)/i;

/** Sinonim supaya cerita sehari-hari cocok dengan nama kebiasaan. */
const SYN: [RegExp, string[]][] = [
  [/\b(sholat|salat|shalat|solat|subuh|dzuhur|zuhur|ashar|asar|maghrib|magrib|isya|berjamaah|masjid)\b/i, ["sholat", "salat", "shalat", "solat", "masjid", "jamaah", "berjamaah"]],
  [/\b(minum|air putih|liter)\b/i, ["minum", "air"]],
  [/\b(olahraga|olah raga|lari|jogging|jalan kaki|gym|senam|sepeda|push ?up|renang|workout)\b/i, ["olahraga", "lari", "jalan", "gym", "senam", "sepeda", "workout"]],
  [/\b(baca|membaca|buku)\b/i, ["baca", "membaca", "buku"]],
  [/\b(ngaji|mengaji|tilawah|quran|qur'an|alquran|al-quran)\b/i, ["ngaji", "mengaji", "tilawah", "quran", "qur"]],
  [/\b(sedekah|infaq|infak|zakat|berbagi)\b/i, ["sedekah", "infaq", "infak", "berbagi"]],
  [/\b(tidur|bangun pagi|bangun)\b/i, ["tidur", "bangun"]],
  [/\b(dzikir|zikir|wirid)\b/i, ["dzikir", "zikir"]],
  [/\b(belajar|kelas|kursus)\b/i, ["belajar", "kelas"]],
  [/\b(posting|konten|upload)\b/i, ["posting", "konten", "upload"]],
];

const STOP = new Set(["yang", "untuk", "dengan", "setiap", "hari", "sehari", "pagi", "malam", "sore", "siang", "saya", "aku", "sudah", "udah", "tadi", "jam", "kali", "minimal"]);

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP.has(w));

export function splitStory(text: string) {
  return text
    .split(/[\n.!?;,]+|\b(?:dan|terus|lalu|trus|habis itu|abis itu)\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);
}

function habitFor(part: string, habits: HabitLite[]) {
  const low = part.toLowerCase();
  const own = words(part);
  const extra = SYN.filter(([re]) => re.test(low)).flatMap(([, keys]) => keys);
  for (const h of habits) {
    const hw = h.name.toLowerCase();
    if (own.some((w) => hw.includes(w)) || extra.some((k) => hw.includes(k))) return h;
  }
  return null;
}

export function suggest(text: string, habits: HabitLite[]): Suggestion[] {
  const out: Suggestion[] = [];
  const seenHabit = new Set<string>();
  const money: string[] = [];
  for (const part of splitStory(text)) {
    if (MONEY.test(part)) {
      money.push(part);
      continue;
    }
    const h = habitFor(part, habits);
    if (h && !seenHabit.has(h.id)) {
      seenHabit.add(h.id);
      if (!h.done) out.push({ kind: "habit", id: h.id, label: h.name, emoji: h.emoji, text: part });
      // Kebiasaan yang dijalani juga sering patut disyukuri; tetap lanjut cek perasaan di bawah.
    }
    if (FEEL.test(part)) out.push({ kind: "syukur", text: cap(part) });
    else if (PLAN.test(part) && !h) {
      const tomorrow = /\bbesok\b/i.test(part);
      const text = part.replace(/\bbesok\b\s*/i, "").replace(/^(aku|saya)?\s*(mau|akan|harus|ingin|pengen|perlu)\s+/i, "").trim();
      out.push({ kind: "plan", text: cap(text || part), tomorrow });
    }
  }
  if (money.length) out.push({ kind: "uang", text: money.join(", ") });
  return out.slice(0, 8);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
