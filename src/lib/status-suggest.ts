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
  /\b(senang|seneng|bahagia|bersyukur|syukur|alhamdulillah|alhamdulilah|puji tuhan|lega|happy|gembira|puas|beruntung|berkah|nikmat|terharu|bangga|dapat rezeki|rezeki)\b/i;
/** Kabar baik yang lebih lemah: hanya untuk hal yang sudah terjadi, bukan harapan atau rencana. */
const GOOD =
  /\b(tenang|semangat|sehat|sembuh|lancar|berhasil|sukses|dikasih|diberi|ketemu|laris|closing|tercapai|lulus|diterima|pelanggan baru|pembeli baru|klien baru)\b/i;
const PLAN = /\b(mau|akan|nanti|besok|lusa|harus|rencana|rencananya|target|pengen|pingin|ingin|perlu|jangan lupa)\b/i;
/** Sudah terjadi, walau kalimatnya memuat "harus" atau "mau". */
const PAST = /\b(tadi|barusan|sudah|udah|udh|kemarin|akhirnya|habis|abis|tercapai)\b/i;
const HOPE = /\b(semoga|mudah-mudahan|moga|moga-moga|doakan|andai|kalau|kalo)\b/i;
/** Tidak terjadi atau tidak enak: "belum olahraga" tidak boleh dicentang, "tidak senang" bukan syukur. */
const NOT =
  /\b(belum|blm|tidak|tdk|enggak|nggak|ngga|gak|ga|gk|bukan|gagal|batal|lupa|malas|males|kesiangan|bolong|terlewat|kelewat|kurang|tanpa|jarang|sakit|sepi)\b/i;
/** Bentuk "tidak" yang artinya justru baik. */
const NOT_OK = /\b(tidak|enggak|nggak|ngga|gak|ga) (lupa|nyangka|menyangka|disangka|sia-sia|bolong|sakit|malas|males|kurang|gagal)\b|\bjangan lupa\b/gi;
const MONEY = /(\d[\d.,]*\s*(rb|ribu|k|jt|juta|rp)\b|\brp\.?\s*\d|\b\d{1,3}(\.\d{3})+\b)/i;

/** Sinonim supaya cerita sehari-hari cocok dengan nama kebiasaan. */
const SYN: [RegExp, string[]][] = [
  [/\b(sholat|salat|shalat|solat|subuh|dzuhur|zuhur|ashar|asar|maghrib|magrib|isya|berjamaah|masjid)\b/i, ["sholat", "salat", "shalat", "solat", "masjid", "jamaah", "berjamaah"]],
  [/\bminum\b(?!\s+(kopi|teh|es|jus|susu|obat|vitamin|boba|soda|jamu))|\bair putih\b/i, ["minum", "air"]],
  [/\b(olahraga|olah raga|lari|jogging|jalan kaki|gym|senam|sepeda|push ?up|renang|workout)\b/i, ["olahraga", "lari", "jalan", "gym", "senam", "sepeda", "workout"]],
  [/\b(baca|membaca)\b(?!\s+(al|qur|yasin|surat|surah))/i, ["baca", "membaca", "buku"]],
  [/\b(ngaji|mengaji|tilawah|quran|qur'an|alquran|al-quran)\b/i, ["ngaji", "mengaji", "tilawah", "quran", "qur"]],
  [/\b(sedekah|infaq|infak|zakat|berbagi)\b/i, ["sedekah", "infaq", "infak", "berbagi"]],
  [/\b(tidur|bangun pagi|bangun)\b/i, ["tidur", "bangun"]],
  [/\b(dzikir|zikir|wirid)\b/i, ["dzikir", "zikir"]],
  [/\b(belajar|kelas|kursus)\b/i, ["belajar", "kelas"]],
  [/\b(posting|konten|upload)\b/i, ["posting", "konten", "upload"]],
];

const STOP = new Set(["yang", "untuk", "dengan", "setiap", "hari", "sehari", "pagi", "malam", "sore", "siang", "saya", "aku", "sudah", "udah", "tadi", "jam", "kali", "minimal", "menit", "liter", "banget", "sama", "habis", "lagi", "juga", "baru", "rumah", "orang"]);
/** Terlalu umum untuk mencocokkan sendirian ("beli buku" bukan "Baca buku"), tetapi membantu memilih yang paling pas. */
const WEAK = new Set(["buku", "baca", "membaca", "minum", "makan", "kerja", "bangun", "jalan", "anak"]);

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP.has(w));

export function splitStory(text: string) {
  // Titik dan koma di dalam angka (1.500.000 atau 1,2 juta) bukan akhir kalimat.
  return text
    .split(/[\n!?;]+|[.,]+(?!\d)|\b(?:dan|terus|lalu|trus|habis itu|abis itu|tapi|tetapi)\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);
}

function habitFor(part: string, habits: HabitLite[]) {
  const low = part.toLowerCase();
  const own = words(part);
  const extra = SYN.filter(([re]) => re.test(low)).flatMap(([, keys]) => keys);
  let best: HabitLite | null = null;
  let top = 0;
  for (const h of habits) {
    const hw = h.name.toLowerCase().split(/[^a-z0-9']+/);
    const has = (k: string) => hw.some((w) => w.startsWith(k));
    const strong = own.filter((w) => !WEAK.has(w) && has(w)).length + (extra.some(has) ? 1 : 0);
    if (!strong) continue;
    const score = strong * 2 + own.filter((w) => WEAK.has(w) && has(w)).length;
    if (score > top) { best = h; top = score; }
  }
  return best;
}

export function suggest(text: string, habits: HabitLite[]): Suggestion[] {
  const out: Suggestion[] = [];
  const seenHabit = new Set<string>();
  const money: string[] = [];
  for (const part of splitStory(text)) {
    const later = PLAN.test(part) && !PAST.test(part);
    if (MONEY.test(part) && !later) {
      money.push(part);
      continue;
    }
    const not = NOT.test(part.replace(NOT_OK, " "));
    const h = habitFor(part, habits);
    if (h && !not && !later && !HOPE.test(part) && !seenHabit.has(h.id)) {
      seenHabit.add(h.id);
      if (!h.done) out.push({ kind: "habit", id: h.id, label: h.name, emoji: h.emoji, text: part });
      // Kebiasaan yang dijalani juga sering patut disyukuri; tetap lanjut cek perasaan di bawah.
    }
    if (!not && (FEEL.test(part) || (GOOD.test(part) && !later && !HOPE.test(part)))) out.push({ kind: "syukur", text: cap(part) });
    else if (later && !HOPE.test(part)) {
      const tomorrow = /\bbesok\b/i.test(part);
      // Kebiasaan yang mau dijalani hari ini sudah ada di daftarnya.
      if (h && !tomorrow) continue;
      const text = part.replace(/\bbesok\b\s*/i, "").replace(/^(aku|saya)?\s*(mau|akan|harus|ingin|pengen|pingin|perlu|jangan lupa)\s+/i, "").trim();
      out.push({ kind: "plan", text: cap(text || part), tomorrow });
    }
  }
  if (money.length) out.push({ kind: "uang", text: money.join(", ") });
  return out.slice(0, 8);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
