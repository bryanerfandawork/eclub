/**
 * "Cerita ke Tumbu" (Taman, Ridha 14 Des 2026): member bercerita singkat ke avatarnya, avatar membalas dengan empati.
 * Tanpa AI: perasaan ditebak dari kata kunci, balasan diambil acak dari bank kalimat (tidak monoton).
 * Pro AI memakai /api/ai/cerita untuk balasan yang lebih pribadi.
 */
import type { Mood } from "./avatar";
import { pickFresh } from "./praise";
import { splitStory } from "./status-suggest";

export type Feeling = "bangga" | "senang" | "capek_senang" | "sedih" | "lelah" | "cemas" | "marah" | "netral";

const RX: [Feeling, RegExp][] = [
  ["marah", /\b(marah|kesal|kesel|jengkel|sebel|sebal|dongkol|emosi|geram|bete)\b/i],
  ["cemas", /\b(cemas|khawatir|kuatir|takut|bingung|galau|panik|deg-?degan|ragu|overthinking|stres|stress|pusing|tertekan)\b/i],
  ["sedih", /\b(sedih|kecewa|gagal|rugi|nangis|menangis|kehilangan|patah hati|sepi|sendirian|down|hancur|ditolak|sakit|musibah|duka|meninggal|sepi pembeli|tidak laku|nggak laku|gak laku|sepi order)\b/i],
  ["lelah", /\b(capek|capai|cape|lelah|letih|ngantuk|penat|lemas|lemes|kurang tidur|begadang|kecapekan|burnout)\b/i],
  ["bangga", /\b(berhasil|sukses|closing|laku|tercapai|menang|juara|lulus|selesai|beres|kelar|tuntas|naik|omzet naik|untung|dapat order|dapat klien|dapat pelanggan|rekor)\b/i],
  ["senang", /\b(senang|seneng|bahagia|bersyukur|syukur|alhamdulillah|alhamdulilah|lega|happy|gembira|puas|beruntung|berkah|tenang|semangat|asik|asyik|seru|mantap|lancar|rezeki)\b/i],
];

/** Tebak perasaan utama cerita. Perasaan berat (marah/cemas/sedih/lelah) didahulukan supaya empati tidak salah sasaran. */
export function feelingOf(text: string): Feeling {
  const has = (f: Feeling) => RX.find(([k]) => k === f)![1].test(text);
  // "Capek tapi senang": lelah yang berbuah baik.
  if (has("lelah") && (has("senang") || has("bangga")) && !has("sedih") && !has("marah")) return "capek_senang";
  for (const [f, re] of RX) if (re.test(text)) return f;
  return "netral";
}

export const FEELING_MOOD: Record<Feeling, Mood> = { bangga: "girang", senang: "senang", capek_senang: "senang", sedih: "sedih", lelah: "lesu", cemas: "kangen", marah: "sedih", netral: "ceria" };

const REPLY: Record<Feeling, string[]> = {
  bangga: [
    "MasyaAllah, {kamu}! Aku ikut bangga sekali. Kerja kerasmu kelihatan hasilnya.",
    "Wah, keren banget! Simpan rasa ini baik-baik ya, ini bukti kamu mampu.",
    "Aku lompat-lompat dengarnya! Kamu layak dapat tepuk tangan hari ini, {kamu}.",
    "Ini dia! Hasil dari langkah-langkah kecilmu kemarin. Bangga aku sama kamu.",
    "Hebat! Jangan lupa beri hadiah kecil untuk dirimu sendiri hari ini.",
    "Kamu tahu nggak? Banyak orang berhenti sebelum sampai titik ini. Kamu tidak.",
    "Selamat ya, {kamu}! Momen seperti ini yang bikin perjalanan terasa berarti.",
    "Luar biasa! Catat baik-baik caramu hari ini, supaya bisa diulang lagi.",
    "Aku senyum terus dari tadi. Terima kasih sudah cerita kabar baik ini!",
    "Keren! Ini bukan kebetulan, ini buah dari konsistensimu.",
  ],
  senang: [
    "Ikut senang dengarnya, {kamu}! Hari yang baik layak disyukuri.",
    "Alhamdulillah. Semoga senangnya menular ke orang-orang di sekitarmu.",
    "Wah, hatiku hangat dengar ceritamu. Terima kasih sudah berbagi!",
    "Indah sekali. Hal baik kecil seperti ini yang bikin hari terasa penuh.",
    "Senang lihat kamu senang. Semoga besok ada lagi cerita seperti ini.",
    "Aku catat ya, biar nanti kamu bisa baca lagi saat butuh semangat.",
    "Nikmat yang disyukuri itu bertambah lho. Semoga makin banyak, {kamu}.",
    "Ceritamu bikin aku pengin menari! Terima kasih, {kamu}.",
    "Hari ini kamu menemukan bahagia. Itu keterampilan yang berharga.",
    "Semoga rasa lega dan senang ini menemanimu sampai malam.",
  ],
  capek_senang: [
    "Capek tapi senang itu tanda hari yang bermakna, {kamu}. Sekarang waktunya istirahat.",
    "Lelahmu terbayar ya! Bangga sama kamu. Jangan lupa rebahan sebentar.",
    "Kerja keras yang membuahkan senyum. Itu kombinasi terbaik! Istirahat yang cukup ya.",
    "Hari yang penuh dan berhasil. Kamu layak dapat tidur nyenyak malam ini.",
    "Capeknya hilang separuh kalau hasilnya bikin senang, kan? Hebat, {kamu}!",
    "Aku ikut senang sekaligus pengin memijat pundakmu. Terima kasih sudah berjuang hari ini.",
  ],
  sedih: [
    "Aku dengar kamu, {kamu}. Pelan-pelan saja ya, kamu tidak sendirian.",
    "Peluk dari jauh. Hari yang berat bukan berarti hidupmu berat selamanya.",
    "Tidak apa-apa merasa sedih. Kamu sudah berusaha, dan itu tetap berharga.",
    "Terima kasih sudah mau cerita. Kadang beban terasa lebih ringan setelah diceritakan.",
    "Aku di sini. Ambil napas dulu, besok kita coba lagi bersama.",
    "Kecewa itu tanda kamu peduli. Jangan terlalu keras pada dirimu, ya.",
    "Hari ini mungkin bukan harimu. Tapi kamu masih di sini, dan itu kuat sekali.",
    "Boleh istirahat sebentar. Mimpimu tidak ke mana-mana, menunggumu kembali.",
    "Semoga Allah ganti dengan yang lebih baik. Aku temani pelan-pelan.",
    "Kamu sudah melewati hari-hari sulit sebelumnya. Yang ini pun akan lewat.",
  ],
  lelah: [
    "Kamu pasti capek sekali, {kamu}. Istirahat juga bagian dari bertumbuh.",
    "Terima kasih sudah bekerja keras hari ini. Sekarang giliran tubuhmu dimanja.",
    "Minum air, tarik napas, rebahan sebentar. Kamu layak dapat jeda.",
    "Lelahmu hari ini adalah bukti kamu berjuang. Bangga aku.",
    "Pelan-pelan saja. Yang penting tidak berhenti, bukan harus cepat.",
    "Hari ini cukup. Besok kita lanjut lagi dengan tenaga baru.",
    "Aku juga ikut menguap nih. Ayo tidur lebih awal malam ini, ya.",
    "Kerja keras itu baik, tapi kamu lebih penting dari pekerjaanmu.",
  ],
  cemas: [
    "Wajar kok merasa cemas, {kamu}. Coba kita pecah jadi satu langkah kecil dulu.",
    "Tarik napas panjang. Fokus ke yang bisa kamu kendalikan hari ini saja.",
    "Kamu tidak harus tahu semua jawabannya sekarang. Satu langkah dulu cukup.",
    "Aku di sini menemanimu. Tulis satu hal kecil yang bisa dikerjakan besok, yuk.",
    "Kekhawatiran itu tanda kamu serius dengan mimpimu. Tapi jangan dipikul sendirian.",
    "Banyak hal yang kita takutkan ternyata tidak terjadi. Semoga ini juga begitu.",
    "Pelan-pelan. Bingung itu bagian dari belajar, bukan tanda kamu gagal.",
    "Berdoa, lalu kerjakan yang bisa dikerjakan. Sisanya biar Allah yang atur.",
  ],
  marah: [
    "Kedengarannya menjengkelkan sekali, {kamu}. Wajar kalau kamu kesal.",
    "Aku paham kenapa kamu marah. Ambil jeda dulu sebelum memutuskan apa-apa, ya.",
    "Terima kasih sudah cerita, daripada dipendam sendiri. Sekarang lebih lega?",
    "Kesalmu valid. Coba tarik napas, minum air, lalu lihat lagi pelan-pelan.",
    "Hari yang menyebalkan. Tapi kamu tetap memilih untuk bercerita dengan tenang. Hebat.",
    "Boleh kesal, asal tidak membuat kita menyakiti diri sendiri atau orang lain. Kamu bisa.",
  ],
  netral: [
    "Terima kasih sudah cerita, {kamu}. Aku senang tahu kabarmu hari ini.",
    "Dicatat! Setiap cerita kecilmu bikin aku makin kenal kamu.",
    "Hari biasa juga berharga. Konsisten di hari biasa itu yang membuat luar biasa.",
    "Makasih sudah mampir ke taman. Aku selalu senang ditemani kamu.",
    "Cerita yang bagus. Semoga sisa harimu lancar ya!",
    "Aku simpan ceritamu baik-baik. Besok cerita lagi, ya?",
    "Terima kasih sudah meluangkan waktu untukku. Kamu perhatian sekali.",
    "Hari ini sudah kamu jalani dengan baik. Pelan-pelan, kita tumbuh bersama.",
  ],
};

export function storyReply(feel: Feeling, first: string) {
  const s = pickFresh(REPLY[feel]);
  // Panggil nama depan yang didaftarkan; tanpa nama, sapaannya dibuang (bukan "Sahabat").
  if (first) return s.replaceAll("{kamu}", first);
  return s.replace(/,\s*\{kamu\}/g, "").replace(/\{kamu\},\s*(\S)/g, (_, c: string) => c.toUpperCase()).replaceAll("{kamu}", "kamu");
}

/** Cerita sedih/marah/cemas tidak dijadikan syukur otomatis. */
export const HEAVY: Feeling[] = ["sedih", "marah", "cemas"];

const DONE = /\b(sudah|udah|dah|selesai|beres|kelar|tuntas|berhasil|jadi|kirim|terkirim|dikirim|dikerjakan|bikin|buat|tadi)\b/i;
const NOT = /\b(belum|blm|gak|nggak|ngga|tidak|batal|lupa)\b/i;
const STOP = new Set(["yang", "untuk", "dengan", "setiap", "hari", "sudah", "udah", "tadi", "saya", "aku", "selesai", "beres", "kelar", "jadi", "bikin", "buat", "kirim", "nanti", "besok", "pagi", "siang", "sore", "malam"]);
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP.has(w));

/** Plus: rencana hari ini yang belum selesai dan tampak sudah dikerjakan menurut cerita ("sudah kirim proposal" ↔ "Kirim proposal ke Pak Budi"). */
export function matchPlans(text: string, plans: { id: string; title: string }[]) {
  const out: { id: string; title: string }[] = [];
  for (const part of splitStory(text)) {
    if (!DONE.test(part) || NOT.test(part)) continue;
    const w = words(part);
    if (!w.length) continue;
    for (const p of plans) {
      if (out.some((x) => x.id === p.id)) continue;
      const pw = words(p.title);
      const hit = pw.filter((x) => w.some((y) => y === x || (y.length >= 5 && x.startsWith(y.slice(0, 5))))).length;
      if (hit >= Math.min(2, pw.length)) out.push(p);
    }
  }
  return out.slice(0, 5);
}
