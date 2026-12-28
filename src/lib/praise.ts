/**
 * Bank kalimat sanjungan & empati Teman Tumbuh (Ridha, 14 Des 2026): bervariasi, tidak monoton, sulit ditebak.
 * Dipilih acak; kalimat yang baru dipakai (disimpan di localStorage) dihindari dulu.
 * {nama} = nama avatar, {kamu} = nama depan pengguna.
 */
import { isiNama } from "./greet";
import { SNACKS, type FoodKey, type SnackKey } from "./avatar";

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

/** Camilan dari aktivitas lain (SQL 147). Kalimat ibadah netral untuk semua agama. */
const SNACK: Record<SnackKey, string[]> = {
  ibadah: [
    "{nama} ikut tenang. Terima kasih sudah meluangkan waktu untuk hatimu, {kamu}.",
    "Hatimu diisi, {nama} ikut hangat. Semoga urusanmu dimudahkan hari ini.",
    "Sebentar menenangkan hati, lega seharian. {nama} senang menemanimu.",
    "Manis sekali, seperti madu. Ikhtiar langitmu hari ini tercatat.",
  ],
  bisnis: [
    "Usahamu bergerak hari ini! {nama} bangga punya teman pengusaha sepertimu.",
    "Satu langkah untuk bisnismu, satu suapan untuk {nama}. Semangat, {kamu}!",
    "Kerja nyata untuk usaha itu selalu berharga, ramai atau sepi. Hebat!",
    "{nama} ikut mendoakan usahamu makin lancar.",
  ],
  kerja: [
    "Pekerjaanmu maju hari ini. {nama} ikut lega!",
    "Ada yang beres di Aktivitas! Kamu memang bisa diandalkan, {kamu}.",
    "Kerja kerasmu terasa sampai ke Taman. {nama} jadi bertenaga.",
    "Satu urusan selesai, satu senyum untuk {nama}.",
  ],
  belajar: [
    "Ilmu baru hari ini! {nama} ikut tambah pintar.",
    "Belajar sedikit setiap hari itu investasi. Keren, {kamu}!",
    "{nama} suka sekali kalau kamu belajar hal baru.",
    "Kamu makin kenal diri dan makin berilmu. {nama} bangga!",
  ],
  mimpi: [
    "Mimpimu maju satu langkah! {nama} sudah membayangkan sampai di sana.",
    "Mimpi yang dikerjakan pasti mendekat. Terus ya, {kamu}!",
    "{nama} melompat senang, peta mimpimu bergerak hari ini.",
    "Pelan tidak apa-apa, yang penting mimpinya dirawat. Hebat!",
  ],
  cerita: [
    "Terima kasih sudah bercerita, {kamu}. {nama} senang kamu tidak memendamnya.",
    "Ceritamu tersimpan. Rasanya lebih ringan, kan?",
    "{nama} menemani ceritamu dengan teh hangat.",
    "Hari ini punya jejak karena kamu menuliskannya.",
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
const WEEK = 7 * 86_400_000;

function fill(s: string, name: string, first: string) {
  return isiNama(s.replaceAll("{nama}", name).replaceAll("{kamu}", "{name}"), first);
}

/**
 * Pilih acak dari daftar. Kalimat yang sudah muncul dalam 7 hari terakhir (disimpan di localStorage HP ini) dihindari dulu;
 * baru dipakai ulang kalau semua kalimat di daftar itu sudah muncul. Di server: acak biasa.
 */
export function pickFresh(list: string[]): string {
  let seen: { s: string; t: number }[] = [];
  const now = Date.now();
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]") as unknown[];
    // Format lama: daftar teks saja.
    seen = raw.map((x) => (typeof x === "string" ? { s: x, t: now } : (x as { s: string; t: number }))).filter((x) => x && now - x.t < WEEK);
  } catch {}
  const fresh = list.filter((s) => !seen.some((x) => x.s === s));
  const pool = fresh.length ? fresh : list;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([{ s: pick, t: now }, ...seen.filter((x) => x.s !== pick)].slice(0, 400)));
  } catch {}
  return pick;
}

/** Kalimat untuk makanan atau camilan baru (fed = jumlah LAPORAN terisi setelahnya; kalimat PROGRESS bicara soal laporan). */
export function feedPraise(food: FoodKey | SnackKey, fed: number, name: string, first: string): string {
  const s = SNACKS.find((x) => x.key === food);
  if (s) return fill(pickFresh(SNACK[s.key]), name, first);
  const list = fed >= 4 ? PROGRESS[4] : fed >= 2 && Math.random() < 0.5 ? PROGRESS[fed] : FOOD[food as FoodKey];
  return fill(pickFresh(list), name, first);
}

/**
 * Bank kata-kata semangat untuk seluruh aplikasi (Ridha, 14 Des 2026): "di semua fitur dan laporan berikan empati, simpati dan sanjungan,
 * kata-katanya bervariasi, tidak monoton dan tidak bisa ditebak". Dipakai lewat cheer(kind):
 *  - form dengan data-cheer="kind" (Toaster menampilkan pujian setelah dikirim),
 *  - redirect server dengan ?pujian=kind,
 *  - langsung di kode (pesan sukses, notifikasi).
 */
export type CheerKind = "rencana" | "kebiasaan" | "syukur" | "uang" | "tugas" | "tugas_acc" | "acc" | "acc_ok" | "acc_balik" | "kelas" | "laporan" | "umum";

const CHEER: Record<Exclude<CheerKind, FoodKey>, string[]> = {
  tugas: [
    "Pekerjaan tuntas! Tim beruntung punya kamu.",
    "Satu tugas selesai. Rasanya lega, kan? Kamu pantas bangga.",
    "Kerja bagus! Yang menyelesaikan selalu lebih langka daripada yang memulai.",
    "Beres! Terima kasih sudah bisa diandalkan.",
    "Mantap, satu beban berkurang. Ambil napas, lalu lanjut dengan senyum.",
    "Tugas selesai dengan baik. Ini yang membuat tim melangkah maju.",
    "Hebat! Kerja kerasmu hari ini tercatat dan berarti.",
    "Selesai juga! Kamu membuktikan komitmenmu lagi hari ini.",
    "Satu centang lagi untuk orang yang konsisten. Itu kamu!",
    "Rapi dan tuntas. Atasan dan tim pasti senang melihatnya.",
    "Kamu baru saja menepati janji ke tim. Itu nilai yang mahal.",
    "Kerja tuntas, hati tenang. Terima kasih sudah berjuang!",
  ],
  tugas_acc: [
    "Terkirim! Semoga cepat di-ACC. Kamu sudah memberi yang terbaik.",
    "Hasil kerjamu sudah di tangan atasan. Bangga sama usahamu!",
    "Sudah dikirim. Apa pun hasilnya, kerja kerasmu tetap berharga.",
    "Satu langkah lagi menuju selesai. Kamu hebat sudah sampai sini.",
    "Kiriman rapi! Tinggal tunggu ACC sambil tarik napas lega.",
    "Laporan kerja terkirim. Terima kasih sudah bertanggung jawab.",
  ],
  acc: [
    "Terima kasih sudah memberi kepastian ke tim. Pemimpin yang responsif itu langka.",
    "ACC cepat bikin tim makin semangat. Kamu pemimpin yang baik.",
    "Tim merasa dihargai saat hasilnya dilihat. Terima kasih sudah memeriksa.",
    "Keputusan sudah diberikan. Tim bisa melangkah lagi berkat kamu.",
    "Atasan yang memberi kabar cepat adalah hadiah buat tim. Itu kamu!",
    "Terima kasih sudah meluangkan waktu memeriksa hasil kerja tim.",
  ],
  acc_ok: [
    "Kerja kerasmu diakui. Selamat, kamu luar biasa!",
    "Hasilmu disetujui. Tepuk tangan untukmu!",
    "Di-ACC! Bangga sekali, kerjamu dipercaya.",
    "Tuntas resmi. Terima kasih sudah memberi yang terbaik.",
    "Disetujui! Ini buah ketelitianmu. Mantap!",
    "Kerja bagus diakui. Semoga jadi penyemangat untuk tugas berikutnya.",
  ],
  acc_balik: [
    "Tidak apa-apa, perbaikan itu bagian dari bertumbuh. Kamu pasti bisa.",
    "Sedikit lagi! Masukan ini justru membuat hasilmu makin bagus.",
    "Semangat, ya. Yang dikembalikan bukan kamu, cuma bagian kecil pekerjaanmu.",
    "Pelan-pelan diperbaiki. Atasanmu percaya kamu bisa lebih baik lagi.",
    "Catatan perbaikan = kesempatan bersinar. Ayo, sedikit lagi!",
  ],
  kelas: [
    "Satu pelajaran selesai! Ilmu yang dipraktikkan akan mengubah hidupmu.",
    "Hebat, kamu terus belajar! Orang yang mau belajar tidak akan tertinggal.",
    "Pelajaran tuntas. Otakmu baru saja naik level!",
    "Mantap! Investasi terbaik adalah investasi ke diri sendiri, dan kamu melakukannya.",
    "Selesai satu materi. Coba praktikkan satu hal kecil hari ini, ya.",
    "Belajar di tengah kesibukan itu tidak mudah. Kamu tetap melakukannya. Keren!",
    "Satu langkah lebih pintar dari kemarin. Bangga sama kamu!",
    "Ilmu baru tersimpan. Semoga jadi jalan menuju mimpimu.",
  ],
  laporan: [
    "Laporan hari ini masuk. Terima kasih sudah jujur pada dirimu sendiri.",
    "Tercatat! Hari yang dilaporkan adalah hari yang dihargai.",
    "Mantap, laporanmu rapi. Besok kamu akan berterima kasih pada dirimu hari ini.",
    "Sudah dicatat semua. Kamu sedang membangun kebiasaan orang sukses.",
    "Laporan beres! Pelan-pelan, data kecil ini akan bercerita besar.",
    "Terima kasih sudah mengisi. Konsisten seperti ini yang membawa ke mimpi.",
    "Isian tersimpan. Kamu peduli pada perjalananmu, dan itu indah.",
    "Catatan hari ini lengkap bertambah. Bangga sama ketekunanmu!",
  ],
  umum: [
    "Tersimpan! Kamu selangkah lebih rapi hari ini.",
    "Beres! Terima kasih sudah menjaga semuanya tetap teratur.",
    "Mantap, satu hal lagi selesai. Kamu hebat!",
    "Sip! Hal kecil yang dikerjakan konsisten jadi hasil besar.",
    "Sudah tercatat. Terima kasih sudah teliti.",
    "Keren! Kamu benar-benar serius dengan perjalananmu.",
  ],
};

/** Satu kalimat semangat acak untuk jenis kegiatan ini. first = nama depan pengguna (opsional). */
export function cheer(kind: CheerKind, first = "", name = "Teman Tumbuh"): string {
  const list = kind in FOOD ? FOOD[kind as FoodKey] : CHEER[kind as Exclude<CheerKind, FoodKey>];
  let s = pickFresh(list ?? CHEER.umum);
  // Tanpa nama: buang sapaan "{kamu}" supaya kalimat tetap enak dibaca.
  if (!first) s = s.replace(/,\s*\{kamu\}/g, "").replace(/\{kamu\},\s*(\S)/g, (_, c: string) => c.toUpperCase()).replaceAll("{kamu}", "kamu");
  return fill(s, name, first);
}

export const CHEER_KINDS = new Set<string>(["rencana", "kebiasaan", "syukur", "uang", ...Object.keys(CHEER)]);
