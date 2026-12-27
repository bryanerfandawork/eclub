import type { Faith, SourceKind } from "./ikhtiar";

/**
 * Amalan perbuatan (bukan bacaan) untuk Amalanku di Ikhtiar Langit (Ridha, 27 Des 2026).
 * Aturan isi:
 *  - Setiap amalan punya sumber. Islam hanya dari Al-Qur'an dan hadis sahih atau hasan. Yang diperselisihkan ulama diberi catatan.
 *  - Tidak ada janji "pasti terkabul". Amalan menemani usaha, bukan menggantikannya.
 *  - Yang juga ada di Tantangan diberi `tpl`: bila Tantangannya sedang berjalan, centangnya satu untuk keduanya.
 */
export type Waktu = "sepertiga" | "pagi" | "sholat" | "siang" | "petang" | "malam" | "tidur" | "bebas";
export const WAKTU_KEYS: Waktu[] = ["sepertiga", "pagi", "sholat", "siang", "petang", "malam", "tidur", "bebas"];
export const isWaktu = (v: unknown): v is Waktu => WAKTU_KEYS.includes(v as Waktu);
export const waktuOf = (f: Faith, w: Waktu) => (w === "sepertiga" ? (f === "islam" ? "Sepertiga malam" : "Sebelum fajar") : w === "sholat" ? (f === "islam" ? "Sesudah sholat" : "Saat berdoa") : { pagi: "Pagi", siang: "Siang", petang: "Petang", malam: "Malam", tidur: "Sebelum tidur", bebas: "Kapan saja" }[w]);
export const WAKTU_EMOJI: Record<Waktu, string> = { sepertiga: "🌌", pagi: "🌅", sholat: "🤲", siang: "☀️", petang: "🌇", malam: "🌙", tidur: "🛏️", bebas: "🍃" };
/** "Sesudah sholat" hanya ada di Islam. */
export const waktuKeys = (f: Faith) => WAKTU_KEYS.filter((w) => f === "islam" || w !== "sholat");

/** Jadwal kalender Hijriah. */
export type Hijri = "putih" | "syawal" | "arafah" | "asyura";
export type Deed = {
  key: string;
  faith: Faith[];
  emoji: string;
  name: string;
  waktu: Waktu;
  /** Bagian dalam sehari, misalnya lima waktu. Kosong = satu centang. */
  parts?: { k: string; t: string }[];
  /** 0 = Senin ... 6 = Minggu. Kosong = setiap hari. */
  weekdays?: number[];
  hijri?: Hijri;
  /** Hanya saat perlu: tidak dihitung kurang bila hari ini tidak dilakukan. */
  santai?: boolean;
  puasa?: boolean;
  /** "2 rakaat", "Rp2.000 pun boleh". */
  short: string;
  when: string;
  how: string[];
  /** Bacaan yang menemani (kunci bacaan di Ikhtiar Langit). */
  doa?: string;
  src: string;
  kind: SourceKind;
  note?: string;
  /** Kunci template Tantangan yang sama. */
  tpl?: string;
  link?: { t: string; href: string };
  /** Saran jam pengingat. */
  jam?: string;
  /** Tampil di daftar amalan rutin. */
  rutin?: boolean;
};

const LIMA = [
  { k: "subuh", t: "Subuh" },
  { k: "dzuhur", t: "Dzuhur" },
  { k: "ashar", t: "Ashar" },
  { k: "maghrib", t: "Maghrib" },
  { k: "isya", t: "Isya" },
];
const PM = [
  { k: "pagi", t: "Pagi" },
  { k: "malam", t: "Malam" },
];
const CATAT = { t: "Catat di Keuangan", href: "/keuangan" };
const PUASA_NOTE = "Sedang hamil, menyusui, sakit, haid, atau minum obat rutin? Jangan dipaksakan. Tanya dokter dulu, dan pilih amalan lain.";
const HIJRI_NOTE = "Tanggal Hijriah dihitung otomatis dan bisa berbeda satu hari dari penetapan resmi.";

const I: Faith[] = ["islam"];
const NAS: Faith[] = ["kristen", "katolik"];

export const DEEDS: Deed[] = [
  // ---- Islam: sholat
  { key: "sholat5", faith: I, emoji: "🕌", name: "Sholat 5 waktu tepat waktu", waktu: "sholat", parts: LIMA, short: "5 waktu", when: "Begitu masuk waktunya.", how: ["Berhenti sebentar saat adzan.", "Ambil wudhu, lalu sholat di awal waktu.", "Laki-laki lebih utama berjamaah di masjid."], doa: "doa_bantu_ibadah", src: "HR. Bukhari 527. Amal yang paling dicintai Allah adalah sholat pada waktunya", kind: "hadis", note: "Sedang haid atau nifas? Lewati saja. Hari itu tidak dihitung kurang.", tpl: "sholat5", rutin: true },
  { key: "rawatib", faith: I, emoji: "🧎", name: "Sholat rawatib", waktu: "sholat", short: "12 rakaat sehari", when: "Mengiringi sholat wajib.", how: ["2 rakaat sebelum Subuh.", "4 rakaat sebelum Dzuhur dan 2 rakaat sesudahnya.", "2 rakaat sesudah Maghrib.", "2 rakaat sesudah Isya."], src: "HR. Muslim 728, Tirmidzi 415", kind: "hadis", rutin: true },
  { key: "dhuha", faith: I, emoji: "🌤️", name: "Sholat Dhuha", waktu: "pagi", short: "2 rakaat", when: "Sekitar 15 menit setelah matahari terbit sampai menjelang Dzuhur.", how: ["Niat sholat Dhuha 2 rakaat. Boleh 4 atau lebih.", "Sholat seperti biasa, salam setiap 2 rakaat.", "Tutup dengan doa untuk hajatmu."], doa: "ilmu_rezeki_amal", src: "HR. Muslim 720, Tirmidzi 475", kind: "hadis", tpl: "dhuha", jam: "07:30", rutin: true },
  { key: "tahajud", faith: I, emoji: "🌌", name: "Sholat Tahajud", waktu: "sepertiga", short: "2 rakaat", when: "Setelah tidur, paling utama di sepertiga malam terakhir (sekitar pukul 02.30 sampai sebelum Subuh).", how: ["Niat sholat Tahajud 2 rakaat. Boleh ditambah.", "Perlama sujud, dan sampaikan hajatmu di sana.", "Tutup dengan istighfar, lalu witir bila belum."], doa: "doa_terbangun", src: "QS Al-Isra: 79; HR. Bukhari 1145, Muslim 1163", kind: "hadis", tpl: "tahajud", jam: "03:00", rutin: true },
  { key: "witir", faith: I, emoji: "🌙", name: "Sholat Witir", waktu: "malam", short: "1 atau 3 rakaat", when: "Setelah Isya sampai sebelum Subuh, sebagai penutup sholat malam.", how: ["Niat sholat Witir, jumlahnya ganjil.", "Selesai salam, baca Subhaanal malikil qudduus 3x."], doa: "tasbih_witir", src: "HR. Bukhari 998, Abu Dawud 1416", kind: "hadis", jam: "20:30", rutin: true },
  { key: "sholat_hajat", faith: I, emoji: "🤲", name: "Sholat 2 rakaat saat ada hajat", waktu: "malam", santai: true, short: "2 rakaat", when: "Saat ada urusan yang berat atau keinginan yang penting.", how: ["Wudhu dengan baik, lalu sholat sunnah 2 rakaat.", "Puji Allah dan baca shalawat.", "Sampaikan hajatmu dengan kata-katamu sendiri."], doa: "doa_kesulitan", src: "QS Al-Baqarah: 45; HR. Abu Dawud 1319", kind: "hadis", note: "Nabi ﷺ sholat saat ada urusan yang berat. Doa khusus “sholat hajat” yang populer (Tirmidzi 479) sanadnya lemah, jadi di sini cukup berdoa dengan kata-katamu sendiri." },
  { key: "istikharah", faith: I, emoji: "🧭", name: "Sholat Istikharah", waktu: "malam", santai: true, short: "2 rakaat, lalu doanya", when: "Saat memilih di antara dua hal atau lebih.", how: ["Sholat sunnah 2 rakaat.", "Baca doa istikharah dan sebutkan urusanmu.", "Lanjutkan usaha dan musyawarah. Jawabannya tidak harus lewat mimpi."], doa: "doa_istikharah", src: "HR. Bukhari 1166", kind: "hadis" },
  { key: "sholat_taubat", faith: I, emoji: "💧", name: "Sholat Taubat", waktu: "malam", santai: true, short: "2 rakaat", when: "Setelah menyadari kesalahan.", how: ["Wudhu, lalu sholat 2 rakaat.", "Mohon ampun kepada Allah.", "Berhenti dari kesalahannya. Bila menyangkut orang lain, minta maaf dan kembalikan haknya."], doa: "doa_taubat_adam", src: "HR. Tirmidzi 406, Abu Dawud 1521", kind: "hadis" },
  // ---- Islam: puasa
  { key: "puasa_senin_kamis", faith: I, emoji: "🥣", name: "Puasa Senin dan Kamis", waktu: "petang", weekdays: [0, 3], puasa: true, short: "2 hari sepekan", when: "Hari Senin dan Kamis. Sahur sebelum Subuh, berbuka saat Maghrib.", how: ["Niat sejak malam.", "Sahur walau sedikit.", "Perbanyak doa sebelum berbuka."], doa: "doa_buka", src: "HR. Tirmidzi 745 dan 747, Muslim 1162", kind: "hadis", note: PUASA_NOTE, tpl: "puasa_sunnah", jam: "03:30", rutin: true },
  { key: "ayyamul_bidh", faith: I, emoji: "🌕", name: "Puasa tengah bulan (Ayyamul Bidh)", waktu: "petang", hijri: "putih", puasa: true, short: "3 hari sebulan", when: "Tanggal 13, 14, 15 bulan Hijriah.", how: ["Niat sejak malam.", "Puasa tiga hari, boleh sebagian dulu."], doa: "doa_buka", src: "HR. Tirmidzi 761, Bukhari 1981", kind: "hadis", note: `${HIJRI_NOTE} ${PUASA_NOTE}`, jam: "03:30", rutin: true },
  { key: "puasa_syawal", faith: I, emoji: "🌙", name: "Puasa 6 hari Syawal", waktu: "petang", hijri: "syawal", puasa: true, short: "6 hari, setahun sekali", when: "Bulan Syawal, mulai tanggal 2. Tidak harus berurutan.", how: ["Selesaikan dulu puasa Ramadhan.", "Puasa 6 hari di bulan Syawal."], doa: "doa_buka", src: "HR. Muslim 1164", kind: "hadis", note: `${HIJRI_NOTE} ${PUASA_NOTE}`, jam: "03:30", rutin: true },
  { key: "puasa_arafah", faith: I, emoji: "🕋", name: "Puasa Arafah", waktu: "petang", hijri: "arafah", puasa: true, short: "1 hari, setahun sekali", when: "9 Zulhijah, untuk yang tidak sedang berhaji.", how: ["Niat sejak malam.", "Perbanyak doa di hari itu."], doa: "doa_buka", src: "HR. Muslim 1162", kind: "hadis", note: `${HIJRI_NOTE} ${PUASA_NOTE}`, jam: "03:30", rutin: true },
  { key: "puasa_asyura", faith: I, emoji: "🌘", name: "Puasa Tasu'a dan Asyura", waktu: "petang", hijri: "asyura", puasa: true, short: "2 hari, setahun sekali", when: "9 dan 10 Muharram.", how: ["Niat sejak malam.", "Puasa tanggal 9 dan 10 Muharram."], doa: "doa_buka", src: "HR. Muslim 1162 dan 1134", kind: "hadis", note: `${HIJRI_NOTE} ${PUASA_NOTE}`, jam: "03:30", rutin: true },
  // ---- Islam: sedekah, Al-Qur'an, sesama
  { key: "sedekah_subuh", faith: I, emoji: "🌅", name: "Sedekah di pagi hari", waktu: "pagi", short: "Rp2.000 pun boleh", when: "Setelah Subuh, setiap hari.", how: ["Tentukan nominal kecil yang sanggup rutin.", "Kirim atau simpan di kotak sedekah.", "Beri dengan diam-diam bila bisa."], src: "HR. Bukhari 1442. Setiap pagi dua malaikat mendoakan orang yang bersedekah", kind: "hadis", tpl: "sedekah_subuh", link: CATAT, jam: "05:00", rutin: true },
  { key: "tilawah", faith: I, emoji: "📖", name: "Baca Al-Qur'an", waktu: "bebas", short: "1 halaman", when: "Kapan saja, misalnya sesudah Maghrib.", how: ["Buka Al-Qur'an di EClub, lanjut dari tanda berhentimu.", "Satu halaman sudah cukup untuk hari ini."], src: "HR. Muslim 804", kind: "hadis", tpl: "tilawah", link: { t: "Buka Al-Qur'an", href: "/quran" }, jam: "18:30", rutin: true },
  { key: "al_mulk", faith: I, emoji: "📗", name: "Baca Surat Al-Mulk", waktu: "tidur", short: "30 ayat", when: "Malam hari, sebelum tidur.", how: ["Buka surat ke-67.", "Sekitar 7 menit."], src: "HR. Tirmidzi 2891, Abu Dawud 1400", kind: "hadis", link: { t: "Buka Al-Mulk", href: "/quran?s=67&a=1" }, jam: "21:00", rutin: true },
  { key: "al_kahfi", faith: I, emoji: "📘", name: "Al-Kahfi dan shalawat hari Jumat", waktu: "siang", weekdays: [4], short: "Sepekan sekali", when: "Hari Jumat.", how: ["Baca Surat Al-Kahfi, boleh dicicil.", "Perbanyak shalawat.", "Perbanyak doa di sore hari, ada waktu yang dikabulkan."], doa: "ibrahimiyah", src: "Shalawat Jumat: HR. Abu Dawud 1047. Waktu dikabulkan: HR. Bukhari 935", kind: "hadis", note: "Riwayat Al-Kahfi di hari Jumat diperselisihkan kekuatannya. Banyak ulama tetap menganjurkannya.", link: { t: "Buka Al-Kahfi", href: "/quran?s=18&a=1" }, jam: "09:00", rutin: true },
  { key: "doa_adzan_iqamah", faith: I, emoji: "🕰️", name: "Berdoa di antara adzan dan iqamah", waktu: "sholat", short: "1 menit", when: "Setelah adzan, sebelum sholat dimulai.", how: ["Jawab adzannya.", "Sebutkan hajatmu, satu saja, dengan jelas."], src: "HR. Abu Dawud 521, Tirmidzi 212. Doa di waktu ini tidak ditolak", kind: "hadis", rutin: true },
  { key: "doa_sujud", faith: I, emoji: "🙇", name: "Perbanyak doa saat sujud", waktu: "sholat", short: "Di sujud terakhir", when: "Saat sholat, terutama sholat sunnah.", how: ["Baca tasbih sujud dulu.", "Lanjutkan dengan doa untuk hajatmu."], src: "HR. Muslim 482. Saat terdekat hamba dengan Tuhannya adalah ketika sujud", kind: "hadis" },
  { key: "berbakti", faith: I, emoji: "💛", name: "Kabari dan doakan orang tua", waktu: "bebas", short: "1 kali sehari", when: "Setiap hari. Bila sudah wafat, doakan dan lanjutkan kebaikannya.", how: ["Telepon atau kirim kabar.", "Minta doa dan restunya untuk hajatmu."], doa: "doa_orang_tua", src: "HR. Bukhari 527, Tirmidzi 1899", kind: "hadis", tpl: "orang_tua" },
  { key: "silaturahim", faith: I, emoji: "🤝", name: "Sambung silaturahim", waktu: "bebas", weekdays: [6], short: "1 orang sepekan", when: "Sepekan sekali, misalnya hari Minggu.", how: ["Pilih satu keluarga yang lama tidak disapa.", "Telepon atau kunjungi."], src: "HR. Bukhari 2067. Melapangkan rezeki dan memanjangkan umur", kind: "hadis" },
  { key: "bantu_orang", faith: I, emoji: "🫱", name: "Mudahkan urusan satu orang", waktu: "bebas", short: "1 orang sehari", when: "Setiap ada kesempatan.", how: ["Cari satu orang yang bisa kamu bantu hari ini.", "Bantuan kecil juga dihitung."], src: "HR. Muslim 2699. Allah menolong hamba selama ia menolong saudaranya", kind: "hadis" },
  { key: "doakan_orang", faith: I, emoji: "🕊️", name: "Doakan orang lain diam-diam", waktu: "bebas", short: "1 orang sehari", when: "Setelah sholat.", how: ["Sebut namanya dalam doamu.", "Minta untuknya hal yang juga kamu inginkan."], src: "HR. Muslim 2732. Malaikat mendoakan hal yang sama untukmu", kind: "hadis" },
  // ---- Islam: sikap saat berusaha
  { key: "jujur_dagang", faith: I, emoji: "⚖️", name: "Jujur dalam jual beli", waktu: "siang", short: "Setiap transaksi", when: "Saat melayani pembeli.", how: ["Sebutkan kekurangan barang apa adanya.", "Tepati janji kirim dan harga."], src: "HR. Bukhari 2079. Jual beli yang jujur diberkahi", kind: "hadis" },
  { key: "berangkat_pagi", faith: I, emoji: "⏰", name: "Mulai bekerja di pagi hari", waktu: "pagi", short: "Sebelum jam 8", when: "Setelah Subuh.", how: ["Jangan tidur lagi setelah Subuh.", "Kerjakan yang paling penting lebih dulu."], src: "HR. Abu Dawud 2606. Umat ini didoakan berkah di waktu paginya", kind: "hadis", tpl: "bangun_pagi" },
  { key: "niat_lunas", faith: I, emoji: "🧾", name: "Niat melunasi, lalu cicil", waktu: "bebas", weekdays: [4], short: "Cek sepekan sekali", when: "Sepekan sekali, misalnya hari Jumat.", how: ["Perbarui niat untuk melunasi.", "Catat sisa utang, dan bayar walau sedikit.", "Kabari yang meminjamkan bila perlu waktu."], src: "HR. Bukhari 2387. Siapa berniat melunasi, Allah membantunya", kind: "hadis", link: { t: "Buka Utang & Piutang", href: "/keuangan/tagihan" } },
  { key: "berobat", faith: I, emoji: "🩺", name: "Berobat dan jaga badan", waktu: "bebas", santai: true, short: "Sesuai anjuran dokter", when: "Saat sakit, dan sebelum sakit.", how: ["Periksa ke dokter dan minum obat sesuai anjuran.", "Doa menemani pengobatan, bukan menggantikannya."], src: "HR. Abu Dawud 3855", kind: "hadis" },
  { key: "sujud_syukur", faith: I, emoji: "✨", name: "Sujud syukur", waktu: "bebas", santai: true, short: "1 kali sujud", when: "Saat mendapat kabar baik.", how: ["Sujud sekali begitu kabar baik datang.", "Ucapkan syukur dengan kata-katamu sendiri."], doa: "doa_syukur", src: "HR. Abu Dawud 2774", kind: "hadis" },
  { key: "tenang_marah", faith: I, emoji: "🌬️", name: "Duduk dan diam saat marah", waktu: "bebas", santai: true, short: "Sampai reda", when: "Begitu marah terasa.", how: ["Bila berdiri, duduklah. Bila belum reda, berbaringlah.", "Tunda membalas pesan atau mengambil keputusan."], doa: "doa_marah", src: "HR. Abu Dawud 4782", kind: "hadis" },
  // ---- Kristen & Katolik
  { key: "saat_teduh", faith: NAS, emoji: "🕊️", name: "Saat teduh", waktu: "pagi", short: "10 menit", when: "Pagi, sebelum membuka HP.", how: ["Cari tempat yang tenang.", "Baca satu bagian Alkitab.", "Berdoa dan serahkan rencana hari ini."], src: "Teladan Yesus berdoa pagi-pagi benar, Markus 1:35", kind: "kitab", tpl: "saat_teduh", jam: "05:30", rutin: true },
  { key: "alkitab", faith: NAS, emoji: "✝️", name: "Baca Alkitab", waktu: "malam", short: "1 pasal", when: "Setiap hari.", how: ["Mulai dari Mazmur atau Injil Matius.", "Tulis satu kalimat yang mengena."], src: "Mazmur 119:105", kind: "kitab", tpl: "alkitab", jam: "20:00", rutin: true },
  { key: "doa_pm", faith: NAS, emoji: "🙏", name: "Doa pagi dan malam", waktu: "bebas", parts: PM, short: "2 kali sehari", when: "Saat bangun dan sebelum tidur.", how: ["Mulai dengan syukur.", "Sebutkan hajatmu, lalu serahkan kepada Tuhan."], src: "Filipi 4:6", kind: "kitab", tpl: "doa_pm", rutin: true },
  { key: "rosario", faith: ["katolik"], emoji: "🌹", name: "Doa Rosario", waktu: "malam", short: "5 peristiwa", when: "Malam hari, bersama keluarga bila bisa.", how: ["Tentukan ujud doamu.", "Doakan perlahan, satu peristiwa dulu bila belum terbiasa."], src: "Tradisi Gereja Katolik", kind: "tradisi", tpl: "rosario", jam: "19:30", rutin: true },
  { key: "misa", faith: ["katolik"], emoji: "⛪", name: "Ikut Misa", waktu: "pagi", weekdays: [6], short: "Setiap Minggu", when: "Hari Minggu, dan harian bila bisa.", how: ["Bawa hajatmu sebagai ujud doa.", "Datang lebih awal untuk menenangkan hati."], src: "Lima perintah Gereja", kind: "tradisi", jam: "07:00", rutin: true },
  { key: "ibadah_minggu", faith: ["kristen"], emoji: "⛪", name: "Ibadah hari Minggu", waktu: "pagi", weekdays: [6], short: "Setiap Minggu", when: "Hari Minggu bersama jemaat.", how: ["Ajak satu anggota keluarga.", "Minta jemaat ikut mendoakan hajatmu."], src: "Ibrani 10:25", kind: "kitab", jam: "07:00", rutin: true },
  { key: "persembahan", faith: NAS, emoji: "🎁", name: "Memberi dengan sukacita", waktu: "bebas", weekdays: [6], short: "Sepekan sekali", when: "Sepekan sekali.", how: ["Sisihkan lebih dulu, bukan dari sisa.", "Beri untuk gereja atau orang yang membutuhkan."], src: "2 Korintus 9:7", kind: "kitab", link: CATAT, rutin: true },
  { key: "puasa_doa", faith: NAS, emoji: "🥣", name: "Puasa dan doa", waktu: "petang", santai: true, puasa: true, short: "1 hari", when: "Saat ada pergumulan yang berat, dan pada masa Prapaskah.", how: ["Pilih harinya dan tujuannya.", "Pakai waktu makan untuk berdoa."], src: "Matius 6:16-18", kind: "kitab", note: PUASA_NOTE },
  { key: "hormati_ortu", faith: NAS, emoji: "💛", name: "Kabari dan doakan orang tua", waktu: "bebas", short: "1 kali sehari", when: "Setiap hari.", how: ["Telepon atau kirim kabar.", "Minta restu dan doanya."], src: "Efesus 6:2", kind: "kitab", tpl: "orang_tua" },
  { key: "ampuni", faith: NAS, emoji: "🌿", name: "Mengampuni satu orang", waktu: "tidur", santai: true, short: "Sebelum tidur", when: "Saat masih ada yang mengganjal.", how: ["Sebut namanya dalam doa.", "Lepaskan, dan minta hati yang damai."], src: "Efesus 4:26", kind: "kitab" },
  // ---- Hindu
  { key: "tri_sandhya", faith: ["hindu"], emoji: "🪷", name: "Tri Sandhya", waktu: "bebas", parts: [{ k: "pagi", t: "Pagi" }, { k: "siang", t: "Siang" }, { k: "sore", t: "Sore" }], short: "3 kali sehari", when: "Pagi, siang, dan sore.", how: ["Bersihkan diri dan duduk dengan tenang.", "Ucapkan Puja Tri Sandhya."], doa: "hd_trisandhya", src: "Puja Tri Sandhya, Parisada Hindu Dharma Indonesia", kind: "kitab", tpl: "tri_sandhya", rutin: true },
  { key: "yadnya_sesa", faith: ["hindu"], emoji: "🍚", name: "Yadnya sesa", waktu: "pagi", short: "Setelah memasak", when: "Setiap selesai memasak, sebelum makan.", how: ["Sisihkan sedikit nasi dan lauk.", "Haturkan dengan rasa syukur."], src: "Bhagavad Gita III.13", kind: "kitab", rutin: true },
  { key: "dana_punia", faith: ["hindu"], emoji: "🌾", name: "Dana punia", waktu: "bebas", short: "Rp2.000 pun boleh", when: "Setiap hari atau saat rahinan.", how: ["Beri kepada yang tepat, di waktu yang tepat.", "Beri tanpa mengharap balasan."], src: "Bhagavad Gita XVII.20", kind: "kitab", tpl: "dana_punia", link: CATAT, rutin: true },
  { key: "upawasa", faith: ["hindu"], emoji: "🌕", name: "Upawasa Purnama dan Tilem", waktu: "petang", santai: true, puasa: true, short: "2 kali sebulan", when: "Saat Purnama dan Tilem, sesuai kalender Bali.", how: ["Tentukan kemampuanmu, boleh hanya mengurangi makan.", "Isi hari itu dengan japa dan persembahyangan."], src: "Tradisi Hindu Nusantara", kind: "tradisi", note: PUASA_NOTE, rutin: true },
  { key: "bakti_ortu_hd", faith: ["hindu"], emoji: "💛", name: "Berbakti kepada orang tua", waktu: "bebas", short: "1 kali sehari", when: "Setiap hari.", how: ["Kabari dan bantu orang tua.", "Mohon restunya."], src: "Taittiriya Upanisad I.11: hormati ibu dan ayahmu", kind: "kitab", tpl: "orang_tua" },
  // ---- Buddha
  { key: "meditasi", faith: ["buddha"], emoji: "🧘", name: "Meditasi", waktu: "pagi", short: "10 menit", when: "Pagi atau malam.", how: ["Duduk tegak dan santai.", "Perhatikan napas masuk dan keluar.", "Saat pikiran pergi, kembali ke napas."], src: "Anapanasati Sutta, Majjhima Nikaya 118", kind: "kitab", tpl: "meditasi", jam: "05:30", rutin: true },
  { key: "paritta", faith: ["buddha"], emoji: "🪔", name: "Baca paritta", waktu: "bebas", parts: PM, short: "Pagi dan malam", when: "Pagi dan malam.", how: ["Namo Tassa 3x, lalu Tisarana.", "Tutup dengan memancarkan cinta kasih."], doa: "bd_metta", src: "Tuntunan Paritta Suci", kind: "kitab", tpl: "paritta", rutin: true },
  { key: "berdana", faith: ["buddha"], emoji: "🤲", name: "Berdana", waktu: "bebas", short: "Rp2.000 pun boleh", when: "Setiap hari, atau saat ke wihara.", how: ["Beri dengan hati senang, sebelum, saat, dan sesudahnya.", "Limpahkan jasanya untuk keluarga."], src: "Dhammapada 224", kind: "kitab", tpl: "berdana", link: CATAT, rutin: true },
  { key: "pancasila_bd", faith: ["buddha"], emoji: "🌿", name: "Jaga Pancasila Buddhis", waktu: "tidur", short: "5 latihan", when: "Sepanjang hari, diperiksa sebelum tidur.", how: ["Tidak membunuh, mencuri, berbuat asusila, berbohong, dan bermabuk-mabukan.", "Periksa diri dengan lembut, lalu perbarui tekad."], src: "Dhammapada 246-247", kind: "kitab", rutin: true },
  { key: "uposatha", faith: ["buddha"], emoji: "🌕", name: "Latihan hari Uposatha", waktu: "bebas", santai: true, short: "Saat bulan purnama dan gelap", when: "Hari Uposatha menurut kalender Buddhis.", how: ["Jalankan delapan latihan semampumu.", "Isi hari dengan meditasi dan Dhamma."], src: "Anguttara Nikaya 8.41", kind: "kitab", rutin: true },
  { key: "bakti_ortu_bd", faith: ["buddha"], emoji: "💛", name: "Berbakti kepada orang tua", waktu: "bebas", short: "1 kali sehari", when: "Setiap hari.", how: ["Kabari dan bantu orang tua.", "Pancarkan cinta kasih untuk mereka."], src: "Mangala Sutta, Sutta Nipata 2.4", kind: "kitab", tpl: "orang_tua" },
  // ---- Khonghucu
  { key: "sembahyang", faith: ["konghucu"], emoji: "🏮", name: "Sembahyang pagi dan malam", waktu: "bebas", parts: PM, short: "2 kali sehari", when: "Pagi dan malam.", how: ["Rapikan diri dan tenangkan hati.", "Ucapkan syukur dan niat baik kepada Tian."], doa: "kh_syukur", src: "Tata ibadah Khonghucu", kind: "tradisi", tpl: "sembahyang", rutin: true },
  { key: "kebajikan", faith: ["konghucu"], emoji: "💛", name: "Satu kebajikan sehari", waktu: "bebas", short: "1 kebaikan", when: "Kapan saja.", how: ["Bantu satu orang tanpa diminta.", "Mulai dari orang terdekat."], src: "Lunyu VII.30", kind: "kitab", tpl: "kebajikan", rutin: true },
  { key: "jing_zuo", faith: ["konghucu"], emoji: "🧘", name: "Jing zuo (duduk diam)", waktu: "malam", short: "10 menit", when: "Sebelum tidur atau pagi hari.", how: ["Duduk tegak dan tenang.", "Periksa apakah hari ini setia, tulus, dan mau belajar."], doa: "kh_periksa", src: "Daxue, Bab Utama; Lunyu I.4", kind: "kitab", jam: "20:30", rutin: true },
  { key: "xiao", faith: ["konghucu"], emoji: "🏡", name: "Berbakti kepada orang tua (Xiao)", waktu: "bebas", short: "1 kali sehari", when: "Setiap hari.", how: ["Kabari, bantu, dan hormati orang tua.", "Kenang leluhur dengan kebaikan."], src: "Xiao Jing (Kitab Bakti)", kind: "kitab", tpl: "orang_tua", rutin: true },
  // ---- Umum
  { key: "um_tenang", faith: ["umum"], emoji: "🌬️", name: "Napas tenang", waktu: "pagi", short: "3 menit", when: "Pagi, atau saat tegang.", how: ["Tarik napas pelan 4 hitungan.", "Hembuskan 6 hitungan. Ulangi 3 menit."], doa: "um_napas", src: "Susunan EClub", kind: "eclub", jam: "06:00", rutin: true },
  { key: "um_tulis_syukur", faith: ["umum"], emoji: "📝", name: "Tulis 3 hal baik", waktu: "malam", short: "3 kalimat", when: "Sebelum tidur.", how: ["Buka Jurnal Syukur.", "Tulis tiga hal baik hari ini."], src: "Susunan EClub", kind: "eclub", link: { t: "Buka Jurnal Syukur", href: "/kebiasaan" }, jam: "20:30", rutin: true },
  { key: "um_kebaikan", faith: ["umum"], emoji: "💛", name: "Satu kebaikan untuk orang lain", waktu: "bebas", short: "1 orang sehari", when: "Kapan saja.", how: ["Pilih satu orang.", "Bantu hal kecil yang ia butuhkan hari ini."], src: "Susunan EClub", kind: "eclub", rutin: true },
  { key: "um_berbagi", faith: ["umum"], emoji: "🎁", name: "Sisihkan untuk berbagi", waktu: "bebas", weekdays: [4], short: "Sepekan sekali", when: "Sepekan sekali.", how: ["Tentukan nominal kecil.", "Berikan ke yang kamu percaya."], src: "Susunan EClub", kind: "eclub", link: CATAT, rutin: true },
  { key: "um_kabari_ortu", faith: ["umum"], emoji: "📞", name: "Kabari orang tua", waktu: "bebas", short: "1 kali sehari", when: "Setiap hari.", how: ["Telepon atau kirim pesan.", "Ceritakan hajatmu dan minta restunya."], src: "Susunan EClub", kind: "eclub", tpl: "orang_tua" },
  { key: "um_hening", faith: ["umum"], emoji: "🧘", name: "Hening 10 menit", waktu: "malam", short: "10 menit", when: "Malam, tanpa HP.", how: ["Duduk nyaman dan pejamkan mata.", "Biarkan pikiran lewat tanpa dikejar."], src: "Susunan EClub", kind: "eclub", jam: "20:30" },
];

const MAP = new Map(DEEDS.map((d) => [d.key, d]));
export const deedOf = (key: string) => MAP.get(key.startsWith("a:") ? key.slice(2) : key);
export const deedsOf = (f: Faith) => DEEDS.filter((d) => d.faith.includes(f));

const wd = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
let fmt: Intl.DateTimeFormat | null = null;
/** Tanggal Hijriah (Umm al-Qura). Bisa berbeda satu hari dari penetapan pemerintah. */
export function hijriOf(day: string): { d: number; m: number; y: number } {
  fmt ??= new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
  const p = Object.fromEntries(fmt.formatToParts(new Date(`${day}T12:00:00Z`)).map((x) => [x.type, parseInt(x.value, 10)]));
  return { d: p.day, m: p.month, y: p.year };
}
/** Hari yang tidak boleh dipakai berpuasa: dua hari raya dan hari tasyrik. Ramadhan juga bukan waktu puasa sunnah. */
const noFast = (h: { d: number; m: number }) => h.m === 9 || (h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13);

/** Amalan ini ada jadwalnya di hari itu? */
export function onDay(d: Deed, day: string): boolean {
  const muslim = d.faith.includes("islam");
  if (d.weekdays && !d.weekdays.includes(wd(day))) return false;
  if (!d.hijri && !(muslim && d.puasa)) return true;
  const h = hijriOf(day);
  if (d.puasa && muslim && noFast(h)) return false;
  if (d.hijri === "putih") return h.d >= 13 && h.d <= 15;
  if (d.hijri === "syawal") return h.m === 10 && h.d >= 2;
  if (d.hijri === "arafah") return h.m === 12 && h.d === 9;
  if (d.hijri === "asyura") return h.m === 1 && (h.d === 9 || h.d === 10);
  return true;
}

const plus = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Hari berjadwal terdekat, termasuk hari ini. null bila tidak ada dalam `max` hari. */
export function nextDay(d: Deed, from: string, max = 370): string | null {
  for (let i = 0; i < max; i++) if (onDay(d, plus(from, i))) return plus(from, i);
  return null;
}
const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
/** "Setiap hari", "Senin dan Kamis", "Saat perlu". */
export const jadwalOf = (d: Deed) => (d.hijri || d.santai ? d.when : d.weekdays ? d.weekdays.map((w) => HARI[w]).join(" dan ") : d.parts ? d.short : "Setiap hari");
export const hariOf = (day: string, today: string) => (day === today ? "Hari ini" : day === plus(today, 1) ? "Besok" : new Date(`${day}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }));
