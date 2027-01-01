/**
 * Bank kalimat sanjungan & empati Teman Tumbuh (Ridha, 14 Des 2026): bervariasi, tidak monoton, sulit ditebak.
 * Dipilih acak; kalimat yang baru dipakai (disimpan di localStorage) dihindari dulu.
 * {nama} = nama avatar, {kamu} = nama depan pengguna.
 */
import { isiNama } from "./greet";
import { SNACKS, type FoodKey, type SnackKey } from "./avatar";

const FOOD: Record<FoodKey, string[]> = {
  rencana: [
    "Satu tugas beres! {kamu}, langkah kecil begini yang bikin mimpi jadi nyata.",
    "Wah, ada pekerjaan yang beres! {nama} bangga sekali sama kamu.",
    "Tugas selesai = mimpi makin dekat. Keren, {kamu}!",
    "Lihat itu, satu janji ke diri sendiri sudah ditepati. Hebat!",
    "{nama} lompat kegirangan! Tugas hari ini ada yang tuntas.",
    "Kamu bukan cuma berniat, tapi juga mengerjakan. Itu langka lho, {kamu}.",
    "Centang yang memuaskan! Terima kasih sudah menyuapi {nama} dengan kerja nyata.",
    "Pelan tapi pasti. Satu tugas selesai hari ini sudah luar biasa.",
    "Orang sukses itu yang menyelesaikan, dan barusan kamu melakukannya.",
    "Nyam! Tugas selesai adalah makanan favorit {nama}.",
    "Mimpimu baru saja maju satu langkah. {nama} ikut senang!",
    "Tidak perlu sempurna, yang penting selesai. Dan kamu menyelesaikannya!",
    "Barusan kamu membuat dirimu yang besok lebih ringan. Terima kasih, {kamu}!",
    "Yang tadi masih rencana, sekarang sudah jadi kenyataan.",
    "Satu beban turun dari pundak. Rasakan leganya sebentar.",
    "{nama} menghitung: satu tugas lagi tuntas. Hebat!",
    "Hari ini kamu bergerak, bukan menunggu. Bagus sekali, {kamu}.",
    "Selesai! Yang terasa berat ternyata bisa juga kamu lewati.",
    "Kerja hari ini adalah hadiah untuk kamu minggu depan.",
    "Bukan soal cepat atau lambat. Kamu menuntaskannya, itu yang dihitung.",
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
    "Terima kasih sudah datang lagi untuk dirimu sendiri hari ini.",
    "Satu centang, satu bukti bahwa kamu bisa dipegang janjinya.",
    "Yang rutin memang jarang dipuji. Jadi {nama} mau memujimu sekarang!",
    "Kebiasaan ini makin betah tinggal bersamamu, {kamu}.",
    "Tidak perlu lama, yang penting jadi. Dan hari ini jadi!",
    "Badan dan hatimu akan berterima kasih untuk yang barusan.",
    "Selangkah lagi kebiasaan ini berjalan tanpa dipaksa.",
    "Kamu memilih yang baik walau tidak ada yang melihat. Keren, {kamu}.",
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
    "Hal baik yang ditulis jarang terlupa. Kamu baru menyimpannya.",
    "Terima kasih sudah berhenti sejenak. Hatimu butuh itu, {kamu}.",
    "{nama} ikut mensyukuri harimu. Ternyata banyak yang indah, ya.",
    "Di tengah yang belum sempurna, kamu tetap melihat yang sudah ada.",
    "Catatan kecil ini akan menguatkanmu di hari yang berat nanti.",
    "Syukur yang tulus tidak pernah terlalu kecil.",
    "Satu rasa syukur, satu alasan lagi untuk tersenyum malam ini.",
    "Hatimu sedang dirawat dengan baik, {kamu}. Teruskan pelan-pelan.",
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
    "Tercatat! Sekarang tidak perlu lagi menebak uangnya ke mana.",
    "Satu catatan lagi, satu kekhawatiran berkurang.",
    "Kamu sedang mengurus uangmu, bukan diurus oleh uang. Hebat, {kamu}!",
    "Angkanya sudah tersimpan rapi. Kepala jadi lebih ringan.",
    "Jujur pada angka itu berani. {nama} salut!",
    "Kecil atau besar, tercatat tetap lebih baik daripada terlupa.",
    "Nanti saat menghitung tabungan mimpi, catatan ini sangat membantu.",
    "Uang yang diperhatikan biasanya lebih betah. Mantap, {kamu}!",
  ],
};

/** Camilan dari aktivitas lain (SQL 147). */
const SNACK: Record<SnackKey, string[]> = {
  belajar: [
    "Ilmu baru hari ini! {nama} ikut tambah pintar.",
    "Belajar sedikit setiap hari itu investasi. Keren, {kamu}!",
    "{nama} suka sekali kalau kamu belajar hal baru.",
    "Kamu makin kenal diri dan makin berilmu. {nama} bangga!",
    "Satu hal baru masuk ke kepalamu hari ini. Coba dipakai sekali, ya.",
    "Waktu belajarmu tidak sia-sia, {kamu}. {nama} ikut mencatat!",
    "Penasaran itu tanda bertumbuh. Terus gali, ya!",
    "{nama} dapat camilan ilmu. Enak dan bergizi!",
  ],
  mimpi: [
    "Mimpimu maju satu langkah! {nama} sudah membayangkan sampai di sana.",
    "Mimpi yang dikerjakan pasti mendekat. Terus ya, {kamu}!",
    "{nama} melompat senang, peta mimpimu bergerak hari ini.",
    "Pelan tidak apa-apa, yang penting mimpinya dirawat. Hebat!",
    "Jarak ke mimpimu baru saja berkurang, {kamu}.",
    "Kecil hari ini, besar nanti. Mimpimu sedang dibangun.",
    "Mimpi itu senang ditemani setiap hari. Terima kasih sudah datang.",
    "Kamu tidak cuma membayangkan, kamu mendekatinya.",
    "{nama} menandai kemajuanmu. Satu titik lagi di peta mimpi!",
    "Suatu hari kamu akan ingat langkah kecil yang ini.",
    "Mimpimu masih ada, dan kamu masih berjalan ke sana. Keren!",
    "Sedikit yang rutin mengalahkan banyak yang sesekali. Lanjut, {kamu}!",
  ],
  cerita: [
    "Terima kasih sudah bercerita, {kamu}. {nama} senang kamu tidak memendamnya.",
    "Ceritamu tersimpan. Rasanya lebih ringan, kan?",
    "{nama} menemani ceritamu dengan teh hangat.",
    "Hari ini punya jejak karena kamu menuliskannya.",
    "Semua rasa boleh singgah. Kamu sudah memberinya tempat.",
    "{nama} mendengarkan sampai selesai. Cerita lagi kapan saja, ya.",
    "Menulis itu cara lembut menyayangi diri, {kamu}.",
    "Terima kasih sudah jujur dengan perasaanmu hari ini.",
  ],
};

/** Kalimat saat jumlah makan hari ini mencapai 2, 3, atau 4 (menggantikan kalimat makanan). */
const PROGRESS: Record<number, string[]> = {
  2: [
    "Sudah 2 dari 4! {nama} mulai berenergi, ayo sedikit lagi.",
    "Separuh jalan! Kamu sedang dalam ritme yang bagus, {kamu}.",
    "Dua laporan masuk. {nama} senyum lebar sekarang.",
    "Setengah hari ini sudah kamu rawat. Lanjut pelan-pelan, ya.",
    "Dua sudah, dua lagi. {nama} menunggu di meja makan!",
    "Ritmenya dapat, {kamu}. Tinggal diteruskan.",
  ],
  3: [
    "3 dari 4! Tinggal satu lagi, {nama} sudah tidak sabar.",
    "Hampir lengkap! Kamu luar biasa konsisten hari ini, {kamu}.",
    "Tiga laporan beres. Satu lagi dan {nama} akan berpesta!",
    "Satu langkah menuju hari yang penuh. Kamu pasti bisa, {kamu}!",
    "Sudah 3! {nama} menyiapkan tempat untuk yang terakhir.",
    "Sedikit sekali lagi. Hari ini hampir lengkap.",
  ],
  4: [
    "LENGKAP 4/4! {nama} kenyang dan paling bahagia hari ini. Kamu juara, {kamu}! 🎉",
    "Semua laporan selesai! Hari ini kamu benar-benar hadir untuk dirimu sendiri.",
    "Sempurna! Tugas, kebiasaan, syukur, dan uang, semuanya beres. {nama} menari kegirangan!",
    "4 dari 4! Orang yang menuntaskan hari seperti ini pasti sampai ke mimpinya.",
    "Hari yang lengkap! Terima kasih sudah merawat {nama}, dan dirimu sendiri.",
    "Empat-empatnya! Malam ini kamu boleh istirahat dengan tenang, {kamu}.",
    "Lengkap! Hari seperti ini yang pelan-pelan mengubah hidup.",
    "{nama} kenyang, harimu utuh. Sampai ketemu besok, ya!",
  ],
};

const SEEN_KEY = "eclub_praise_seen";
const WEEK = 7 * 86_400_000;

function fill(s: string, name: string, first: string) {
  return isiNama(s.replaceAll("{nama}", name).replaceAll("{kamu}", "{name}"), first);
}

/**
 * Pilih acak dari daftar. Kalimat yang sudah muncul dalam 7 hari terakhir (disimpan di localStorage HP ini) dihindari dulu.
 * Kalau semuanya sudah muncul, dipilih dari sepertiga yang paling lama tidak muncul, jadi tidak pernah dua kali berturut-turut.
 * Di server: acak biasa.
 */
export function pickFresh(list: string[]): string {
  let seen: { s: string; t: number }[] = [];
  const now = Date.now();
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]") as unknown[];
    // Format lama: daftar teks saja.
    seen = raw.map((x) => (typeof x === "string" ? { s: x, t: now } : (x as { s: string; t: number }))).filter((x) => x && now - x.t < WEEK);
  } catch {}
  // seen berurut dari yang paling baru.
  const ago = (s: string) => seen.findIndex((x) => x.s === s);
  const fresh = list.filter((s) => ago(s) < 0);
  const pool = fresh.length ? fresh : [...list].sort((a, b) => ago(b) - ago(a)).slice(0, Math.max(1, Math.ceil(list.length / 3)));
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
export type CheerKind = "rencana" | "kebiasaan" | "syukur" | "uang" | "tugas" | "tugas_acc" | "acc" | "acc_ok" | "acc_balik" | "kelas" | "laporan" | "mimpi" | "poin" | "umum";

const CHEER: Record<Exclude<CheerKind, FoodKey>, string[]> = {
  /** Langkah atau tabungan mimpi: kalimatnya sama dengan camilan mimpi. */
  mimpi: SNACK.mimpi,
  /** Satu poin checklist tim: singkat, karena bisa beberapa kali berturut-turut. */
  poin: [
    "Satu poin beres!",
    "Tercentang. Lanjut ke berikutnya, ya.",
    "Mantap, daftarnya makin pendek.",
    "Satu lagi selesai. Terus, kamu sudah di ritmenya.",
    "Sip! Sedikit lagi tuntas.",
    "Rapi. Satu per satu beres juga.",
    "Bagus! Tim bisa melihat kemajuanmu.",
    "Poin ini aman. Ambil napas, lalu lanjut.",
    "Berkurang satu. Terasa lebih ringan, kan?",
    "Oke, yang ini sudah. Kamu teliti sekali.",
    "Satu centang, satu langkah maju.",
    "Beres! Tinggal yang lain menyusul.",
  ],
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
    "Satu nama dicoret dari daftar. Nikmati dulu rasanya.",
    "Orang lain bisa melanjutkan karena bagianmu sudah beres.",
    "Hasilnya ada, usahanya terlihat. Keren!",
    "Tim bisa bernapas lega berkat kamu.",
    "Tadi ditunggu, sekarang sudah jadi. Mantap!",
    "Kamu menutup pekerjaan ini dengan baik. Istirahat sebentar, ya.",
  ],
  tugas_acc: [
    "Terkirim! Semoga cepat di-ACC. Kamu sudah memberi yang terbaik.",
    "Hasil kerjamu sudah di tangan atasan. Bangga sama usahamu!",
    "Sudah dikirim. Apa pun hasilnya, kerja kerasmu tetap berharga.",
    "Satu langkah lagi menuju selesai. Kamu hebat sudah sampai sini.",
    "Kiriman rapi! Tinggal tunggu ACC sambil tarik napas lega.",
    "Laporan kerja terkirim. Terima kasih sudah bertanggung jawab.",
    "Bagianmu sudah selesai. Sekarang giliran atasan memeriksa.",
    "Kamu sudah mengantarkannya dengan baik. Tinggal menunggu kabar.",
    "Terkirim rapi. Sambil menunggu, minum dulu, ya.",
    "Usahamu sudah sampai. Semoga kabar baik segera datang.",
  ],
  acc: [
    "Terima kasih sudah memberi kepastian ke tim. Pemimpin yang responsif itu langka.",
    "ACC cepat bikin tim makin semangat. Kamu pemimpin yang baik.",
    "Tim merasa dihargai saat hasilnya dilihat. Terima kasih sudah memeriksa.",
    "Keputusan sudah diberikan. Tim bisa melangkah lagi berkat kamu.",
    "Atasan yang memberi kabar cepat adalah hadiah buat tim. Itu kamu!",
    "Terima kasih sudah meluangkan waktu memeriksa hasil kerja tim.",
    "Satu keputusanmu membuka jalan untuk pekerjaan berikutnya.",
    "Tim tidak perlu menunggu lama lagi. Terima kasih!",
    "Diperiksa dengan teliti, diputuskan dengan jelas. Mantap.",
    "Perhatian kecil darimu besar artinya untuk tim.",
    "Pekerjaan tim kembali lancar. Kerja bagus!",
    "Satu antrean berkurang. Terima kasih sudah sigap.",
  ],
  acc_ok: [
    "Kerja kerasmu diakui. Selamat, kamu luar biasa!",
    "Hasilmu disetujui. Tepuk tangan untukmu!",
    "Di-ACC! Bangga sekali, kerjamu dipercaya.",
    "Tuntas resmi. Terima kasih sudah memberi yang terbaik.",
    "Disetujui! Ini buah ketelitianmu. Mantap!",
    "Kerja bagus diakui. Semoga jadi penyemangat untuk tugas berikutnya.",
    "Lolos pemeriksaan! Usahamu terbayar.",
    "Sudah sah selesai. Kamu boleh tersenyum lebar.",
    "Atasanmu puas dengan hasilnya. Pertahankan, ya!",
    "Kabar baik untuk kerja baik. Selamat!",
    "Disetujui tanpa ragu. Hebat!",
    "Satu lagi hasil yang bisa kamu banggakan.",
  ],
  acc_balik: [
    "Tidak apa-apa, perbaikan itu bagian dari bertumbuh. Kamu pasti bisa.",
    "Sedikit lagi! Masukan ini justru membuat hasilmu makin bagus.",
    "Semangat, ya. Yang dikembalikan bukan kamu, cuma bagian kecil pekerjaanmu.",
    "Pelan-pelan diperbaiki. Atasanmu percaya kamu bisa lebih baik lagi.",
    "Catatan perbaikan = kesempatan bersinar. Ayo, sedikit lagi!",
    "Tinggal dirapikan sedikit. Kamu sudah mengerjakan bagian terberatnya.",
    "Tenang, ini biasa. Perbaiki satu per satu, ya.",
    "Sebentar lagi beres. Terima kasih sudah sabar.",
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
    "Satu pelajaran lagi jadi milikmu. Tidak ada yang bisa mengambilnya.",
    "Kamu meluangkan waktu untuk tumbuh. Itu keputusan yang bagus.",
    "Selesai! Ceritakan satu hal yang kamu pelajari ke orang terdekat.",
    "Bekalmu bertambah. Jalan ke depan jadi lebih terang.",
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
    "Harimu sudah punya cerita. Terima kasih sudah menuliskannya.",
    "Sebentar saja, tapi sangat berarti untuk ke depan.",
    "Sudah masuk semua. Kamu boleh tenang sekarang.",
    "Yang tercatat bisa diperbaiki, yang diingat-ingat sering hilang. Bagus!",
    "Kamu baru saja merapikan satu hari. Hebat!",
    "Rapi! Dari sini langkah berikutnya lebih mudah dipilih.",
  ],
  umum: [
    "Tersimpan! Kamu selangkah lebih rapi hari ini.",
    "Beres! Terima kasih sudah menjaga semuanya tetap teratur.",
    "Mantap, satu hal lagi selesai. Kamu hebat!",
    "Sip! Hal kecil yang dikerjakan konsisten jadi hasil besar.",
    "Sudah tercatat. Terima kasih sudah teliti.",
    "Keren! Kamu benar-benar serius dengan perjalananmu.",
    "Selesai. Satu urusan tidak perlu dipikirkan lagi.",
    "Lega, ya? Yang ini sudah aman.",
    "Kamu ingat dan kamu kerjakan. Mantap!",
    "Urusan kecil yang cepat dibereskan tidak sempat jadi besar.",
    "Satu lagi beres. Terima kasih sudah telaten.",
    "Rapi! Tinggal lanjut ke hal yang kamu suka.",
    "Sudah ditangani. Kepala jadi lebih lapang.",
    "Bagus! Kamu tidak menundanya.",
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
