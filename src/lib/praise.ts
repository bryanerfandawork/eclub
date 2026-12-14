/**
 * Bank kalimat sanjungan & empati Teman Tumbuh (Ridha, 14 Des 2026): bervariasi, tidak monoton, sulit ditebak.
 * Dipilih acak; kalimat yang baru dipakai (disimpan di localStorage) dihindari dulu.
 * {nama} = nama avatar, {kamu} = nama depan pengguna.
 */
import type { FoodKey } from "./avatar";

const FOOD: Record<FoodKey, string[]> = {
  rencana: [
    "Satu rencana beres! {kamu}, langkah kecil begini yang bikin mimpi jadi nyata.",
    "Wah, rencananya dicentang! {nama} bangga sekali sama kamu.",
    "Rencana selesai = mimpi makin dekat. Keren, {kamu}!",
    "Lihat itu, satu janji ke diri sendiri sudah ditepati. Hebat!",
    "{nama} lompat kegirangan! Rencana hari ini ada yang tuntas.",
    "Kamu bukan cuma merencanakan, tapi juga mengerjakan. Itu langka lho, {kamu}.",
    "Centang yang memuaskan! Terima kasih sudah menyuapi {nama} dengan kerja nyata.",
    "Pelan tapi pasti. Satu rencana selesai hari ini sudah luar biasa.",
    "Orang sukses itu yang menyelesaikan, dan barusan kamu melakukannya.",
    "Nyam! Rencana selesai adalah makanan favorit {nama}.",
    "Mimpimu baru saja maju satu langkah. {nama} ikut senang!",
    "Tidak perlu sempurna, yang penting selesai. Dan kamu menyelesaikannya!",
  ],
  kebiasaan: [
    "Kebiasaan baik tercentang! Konsisten itu kekuatan super, {kamu}.",
    "Sedikit demi sedikit, lama-lama jadi bukit. {nama} bangga!",
    "Kamu menepati kebiasaanmu hari ini. Itu tanda orang yang bisa dipercaya, termasuk oleh dirimu sendiri.",
    "Wah, rajin sekali! {nama} jadi segar setelah makan sayur kebiasaan ini.",
    "Kebiasaan kecil hari ini = versi dirimu yang lebih hebat nanti.",
    "Satu kebiasaan lagi terjaga. Pelan-pelan kamu sedang membangun dirimu, {kamu}.",
    "Disiplin itu bukan bakat, tapi pilihan. Dan hari ini kamu memilihnya!",
    "{nama} kagum: kamu tetap jalan walau mungkin sedang lelah.",
    "Mantap! Kebiasaan baik makin melekat setiap kali kamu mencentangnya.",
    "Hari ini kamu menang melawan rasa malas. Selamat ya, {kamu}!",
  ],
  syukur: [
    "Terima kasih sudah bersyukur, {kamu}. Hati yang bersyukur selalu punya ruang untuk bahagia.",
    "Syukurmu bikin {nama} hangat sekali. Hal kecil pun ternyata berarti, ya.",
    "Indah sekali. Bersyukur membuat yang sedikit terasa cukup.",
    "{nama} tersenyum membaca syukurmu. Semoga bertambah terus nikmatnya.",
    "Kamu baru saja melatih otot bahagia. Makin sering, makin kuat!",
    "Hari apa pun yang kamu lewati, kamu tetap menemukan hal baik. Itu hebat, {kamu}.",
    "Syukur hari ini sudah tercatat. Besok saat dibaca lagi, kamu akan tersenyum.",
    "Rasa syukur adalah bahan bakar spark-mu. Tangkimu terisi lagi!",
    "Apel syukur yang manis! {nama} kenyang dan bahagia.",
    "Orang yang pandai bersyukur jarang kehilangan semangat. Kamu salah satunya.",
  ],
  uang: [
    "Keuangan hari ini sudah dilaporkan. Uang yang tercatat lebih mudah diatur!",
    "Rapi sekali, {kamu}! Catatan uang hari ini membuatmu selangkah lebih tenang.",
    "Pengusaha hebat selalu tahu ke mana uangnya pergi. Kamu sedang melatihnya.",
    "{nama} minum susu laporan uang, glek glek! Terima kasih sudah jujur pada catatanmu.",
    "Catat hari ini, panen kejelasan nanti. Mantap!",
    "Uangmu sekarang punya jejak. Mimpi jadi lebih mudah dihitung.",
    "Tidak semua orang mau mencatat uangnya. Kamu mau, dan itu luar biasa.",
    "Laporan uang selesai. Rasanya lega, kan? {nama} juga!",
    "Sedikit repot hari ini, banyak lega di akhir bulan. Hebat, {kamu}!",
    "Keuangan yang tercatat adalah langkah pertama menuju keuangan yang sehat.",
  ],
};

/** Kalimat saat jumlah makan hari ini mencapai 2, 3, atau 4 (menggantikan kalimat makanan). */
const PROGRESS: Record<number, string[]> = {
  2: [
    "Sudah 2 dari 4! {nama} mulai berenergi, ayo sedikit lagi.",
    "Separuh jalan! Kamu sedang dalam ritme yang bagus, {kamu}.",
    "Dua laporan masuk. {nama} senyum lebar sekarang.",
  ],
  3: [
    "3 dari 4! Tinggal satu lagi, {nama} sudah tidak sabar.",
    "Hampir lengkap! Kamu luar biasa konsisten hari ini, {kamu}.",
    "Tiga laporan beres. Satu lagi dan {nama} akan berpesta!",
  ],
  4: [
    "LENGKAP 4/4! {nama} kenyang dan paling bahagia hari ini. Kamu juara, {kamu}! 🎉",
    "Semua laporan selesai! Hari ini kamu benar-benar hadir untuk dirimu sendiri.",
    "Sempurna! Rencana, kebiasaan, syukur, dan uang, semuanya beres. {nama} menari kegirangan!",
    "4 dari 4! Orang yang menuntaskan hari seperti ini pasti sampai ke mimpinya.",
    "Hari yang lengkap! Terima kasih sudah merawat {nama}, dan dirimu sendiri.",
  ],
};

const SEEN_KEY = "eclub_praise_seen";

function fill(s: string, name: string, first: string) {
  return s.replaceAll("{nama}", name).replaceAll("{kamu}", first);
}

/** Pilih acak dari daftar, hindari yang baru saja dipakai (maks. 30 terakhir). */
export function pickFresh(list: string[]): string {
  let seen: string[] = [];
  try {
    seen = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
  } catch {}
  const fresh = list.filter((s) => !seen.includes(s));
  const pool = fresh.length ? fresh : list;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([pick, ...seen.filter((s) => s !== pick)].slice(0, 30)));
  } catch {}
  return pick;
}

/** Kalimat untuk makanan baru (fed = jumlah makan setelahnya). */
export function feedPraise(food: FoodKey, fed: number, name: string, first: string): string {
  const list = fed >= 4 ? PROGRESS[4] : fed >= 2 && Math.random() < 0.5 ? PROGRESS[fed] : FOOD[food];
  return fill(pickFresh(list), name, first);
}
