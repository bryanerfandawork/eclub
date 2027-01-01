/**
 * Talent Type (nama lama: Tes Jalur Rezeki): karya EClub (Ridha, 1 Jan 2027).
 * Delapan jalur = delapan pekerjaan yang menghidupkan sebuah usaha, dari ide sampai aset. Nama, soal, teks hasil,
 * dan susunannya ditulis sendiri. JANGAN menyalin nama profil, soal, istilah, atau gambar dari Wealth Dynamics
 * (karya dan merek milik pihak lain) atau tes berlisensi lain. Dasar umum yang dipakai: minat kerja (Holland),
 * kecocokan orang dan pekerjaan, serta perbandingan berpasangan (Kendall & Babington Smith, 1940).
 * Alat refleksi, belum diuji secara ilmiah: jangan menulis klaim "terbukti" atau menjanjikan penghasilan.
 * Kunci jalur tersimpan di assessment_results, jangan diubah.
 */
export const JALUR_KEY = "jalur-rezeki";
export const JALUR_NAME = "Talent Type";
export const JALUR_HREF = "/jalur-rezeki";
export const JALUR_NOTE = "Alat refleksi buatan EClub, belum diuji secara ilmiah. Hasilnya tidak menentukan rezeki dan tidak menjamin penghasilan.";

/** Urutan melingkar: jalur yang bersebelahan paling mirip pekerjaannya. */
export const PATHS = ["perintis", "pencerita", "perangkul", "penghubung", "pelapak", "penjaga", "penata", "perajin"] as const;
export type PathKey = (typeof PATHS)[number];

export type Path = {
  name: string;
  emoji: string;
  color: string;
  /** Pekerjaan yang dikuasai jalur ini di sebuah usaha. */
  job: string;
  tagline: string;
  summary: string;
  strengths: [string, string, string];
  /** Cara uang paling alami datang. */
  money: string;
  /** Yang membuat semangat padam. */
  drain: string;
  traps: [string, string, string];
  /** Contoh usaha atau peran yang dekat dengan sehari-hari. */
  examples: string[];
  /** Kunci IDEAS di lib/income.ts (active, massive, passive). */
  ideas: string[];
  partners: [PathKey, string][];
  /** Cara menangani pekerjaan ini bila bukan jalur utama. */
  handOff: string;
  /** Satu langkah kecil hari ini (masuk ke Hari ini). */
  today: string;
  weeks: [string, string, string, string];
  sef: string;
};

export const JALUR: Record<PathKey, Path> = {
  perintis: {
    name: "Perintis", emoji: "💡", color: "#c2410c", job: "Melahirkan ide dan produk baru",
    tagline: "Si pembuka jalan baru",
    summary: "Anda hidup saat membuat sesuatu yang belum ada. Masalah kecil di sekitar sering langsung berubah jadi ide di kepala Anda.",
    strengths: ["Cepat melihat kebutuhan yang belum terlayani", "Berani mencoba sebelum semuanya sempurna", "Membuat usaha tidak ketinggalan zaman"],
    money: "Dari produk atau layanan baru yang Anda rancang, lalu dijual berulang kali, termasuk oleh orang lain.",
    drain: "Mengulang pekerjaan yang sama setiap hari tanpa boleh mengubah apa pun.",
    traps: ["Ide baru datang sebelum ide lama selesai", "Produk sudah jadi, tetapi lupa ditawarkan", "Uang habis untuk percobaan yang tidak dibatasi"],
    examples: ["Menu atau rasa baru untuk usaha kuliner", "Template, modul, dan produk digital", "Desain kemasan atau baju", "Tim pengembangan produk di kantor"],
    ideas: ["a-design", "a-dev", "m-digital", "m-handmade", "p-royalty"],
    partners: [["penata", "Membuat ide Anda bisa dijalankan orang lain setiap hari."], ["pelapak", "Memastikan produk baru benar-benar laku, bukan hanya bagus."]],
    handOff: "Tidak perlu memaksa diri punya ide besar. Tanya 3 pelanggan apa yang paling merepotkan mereka, lalu perbaiki satu hal.",
    today: "Tulis 3 keluhan orang di sekitar saya, lalu pilih 1 untuk dicarikan solusinya",
    weeks: ["Kumpulkan 10 keluhan nyata dari orang sekitar, pilih satu.", "Buat contoh paling sederhana, maksimal 7 hari dan dengan batas uang.", "Tawarkan ke 5 orang. Catat yang mau membayar, bukan yang hanya memuji.", "Perbaiki sekali, lalu tetapkan harga. Simpan ide lain di daftar tunggu."],
    sef: "Paling terasa di Acquisition (penawaran) dan Transformation (inovasi). Jaga Systemation supaya ide tidak berhenti di Anda.",
  },
  pencerita: {
    name: "Pencerita", emoji: "🎤", color: "#b45309", job: "Membuat orang kenal dan percaya",
    tagline: "Si pembawa kabar",
    summary: "Anda mudah membuat orang berhenti dan mendengarkan. Hal biasa jadi menarik saat Anda yang menyampaikan.",
    strengths: ["Membuat produk dikenal tanpa selalu beriklan", "Menularkan semangat lewat kata dan tampilan", "Berani muncul dan jadi wajah usaha"],
    money: "Dari perhatian dan kepercayaan: orang membeli karena kenal Anda, lalu merek Anda.",
    drain: "Bekerja lama di balik layar tanpa ada yang melihat hasilnya.",
    traps: ["Ramai dilihat, tetapi lupa mengajak membeli", "Mengukur diri dari jumlah suka", "Semua bergantung pada satu wajah"],
    examples: ["Konten jualan di TikTok atau Instagram", "MC, pembawa acara, pengajar kelas", "Merek pribadi dan affiliate", "Humas atau pemasaran di kantor"],
    ideas: ["a-writer", "a-admsos", "m-affiliate", "m-class", "p-channel"],
    partners: [["penjaga", "Menjaga agar omzet dari keramaian tidak habis begitu saja."], ["perajin", "Memberi Anda produk yang memang layak diceritakan."]],
    handOff: "Cukup satu cerita pelanggan per minggu dengan foto asli. Bila berat, minta anggota tim atau keluarga yang suka tampil.",
    today: "Ceritakan 1 pengalaman nyata tentang usaha atau keahlian saya di status WhatsApp",
    weeks: ["Pilih satu tema dan satu tempat bercerita saja.", "Terbitkan 3 cerita nyata: masalah, proses, dan hasil.", "Tutup setiap cerita dengan satu ajakan yang jelas.", "Lihat cerita mana yang menghasilkan pesan masuk, lalu ulangi polanya."],
    sef: "Paling terasa di Acquisition (menjangkau orang). Jaga Systemation supaya yang datang terlayani dengan baik.",
  },
  perangkul: {
    name: "Perangkul", emoji: "🫂", color: "#a16207", job: "Merawat orang dan menumbuhkan tim",
    tagline: "Si penumbuh orang",
    summary: "Anda peka pada perasaan orang dan senang melihat mereka maju. Orang betah karena merasa diperhatikan oleh Anda.",
    strengths: ["Pelanggan dan tim bertahan lama", "Meredakan suasana sebelum jadi masalah", "Membuat orang biasa berani berkembang"],
    money: "Dari hubungan jangka panjang: langganan, kelas, komunitas, dan tim yang setia.",
    drain: "Suasana yang dingin, penuh persaingan, dan hanya bicara angka.",
    traps: ["Sungkan menagih atau menyebut harga", "Menanggung beban semua orang", "Menunda keputusan tegas demi menjaga perasaan"],
    examples: ["Les, pelatihan, atau daycare", "Komunitas dan kelas berbayar", "Layanan pelanggan dan katering langganan", "HRD atau pemimpin tim di kantor"],
    ideas: ["a-tutor", "a-cs", "a-trainer", "m-class", "m-eo", "p-royalty"],
    partners: [["penghubung", "Berani membicarakan harga dan kerja sama yang Anda sungkani."], ["penata", "Memberi aturan yang jelas, jadi Anda tidak harus menegur terus."]],
    handOff: "Jadwalkan satu kabar singkat per minggu ke pelanggan lama. Perhatian kecil yang terjadwal tetap terasa tulus.",
    today: "Sapa 3 pelanggan atau teman lama dan tanyakan kabarnya dengan tulus",
    weeks: ["Daftar 20 orang yang pernah Anda bantu atau layani.", "Tanya satu hal yang paling ingin mereka kuasai atau selesaikan.", "Buka kelompok kecil berbayar, 5 orang saja, dengan harga yang jelas.", "Minta cerita hasilnya, lalu ajak mereka membawa satu teman."],
    sef: "Paling terasa di Systemation (tim yang solid) dan Transformation. Latih Acquisition: menyebut harga juga bentuk kepedulian.",
  },
  penghubung: {
    name: "Penghubung", emoji: "🤝", color: "#7c2d12", job: "Membuka kerja sama dan kesepakatan",
    tagline: "Si perajut kerja sama",
    summary: "Anda ingat siapa butuh apa dan siapa punya apa. Saat orang lain melihat kenalan, Anda melihat kemungkinan.",
    strengths: ["Membuka pintu lewat kenalan", "Mencari titik temu saat dua pihak berbeda", "Mendapat hasil besar tanpa harus punya semuanya"],
    money: "Dari kesepakatan: komisi, bagi hasil, kontrak, dan kemitraan.",
    drain: "Bekerja sendirian di depan layar sepanjang hari.",
    traps: ["Terlalu banyak peluang, sedikit yang dituntaskan", "Kesepakatan lisan tanpa catatan", "Janji melebihi kemampuan tim"],
    examples: ["Agen properti atau kendaraan", "Pemasok untuk kantor, hotel, atau acara", "Penyelenggara acara dan sponsor", "Pengembangan bisnis di kantor"],
    ideas: ["a-sales", "m-agency", "m-eo", "p-partner"],
    partners: [["perajin", "Menepati mutu yang sudah Anda janjikan."], ["penjaga", "Membaca isi perjanjian dan menghitung risikonya."]],
    handOff: "Mulai dari satu kenalan saja. Siapkan kalimat singkat: apa yang Anda punya, siapa yang terbantu, dan pembagiannya.",
    today: "Hubungi 1 kenalan dan tawarkan satu kerja sama kecil yang menguntungkan keduanya",
    weeks: ["Petakan 30 kenalan: punya apa dan butuh apa.", "Pertemukan 3 pasang yang saling membutuhkan.", "Ajukan satu kerja sama dengan pembagian yang tertulis.", "Tuntaskan satu kesepakatan sampai dibayar sebelum membuka yang baru."],
    sef: "Paling terasa di Acquisition dan Scale Up lewat kemitraan. Jaga Systemation supaya janji tercatat dan ditepati.",
  },
  pelapak: {
    name: "Pelapak", emoji: "🏪", color: "#8b2220", job: "Menjual dan memutar barang setiap hari",
    tagline: "Si pemutar dagangan",
    summary: "Anda peka pada harga, musim, dan apa yang sedang dicari orang. Dagangan yang bergerak membuat Anda ikut bergerak.",
    strengths: ["Cepat tahu barang yang akan laku", "Tidak malu menawarkan dan menawar", "Menjaga uang masuk setiap hari"],
    money: "Dari selisih harga dan perputaran: beli tepat, jual cepat, ulangi.",
    drain: "Menunggu lama tanpa ada transaksi.",
    traps: ["Omzet besar, tetapi untungnya tidak dihitung", "Stok menumpuk karena ikut tren", "Uang dagang terpakai untuk belanja rumah"],
    examples: ["Warung, toko kelontong, atau pasar", "Reseller dan live jualan", "Jual beli barang bekas", "Pembelian atau penjualan di kantor"],
    ideas: ["a-sales", "m-reseller", "m-frozen", "p-rental"],
    partners: [["penjaga", "Menghitung untung sebenarnya dan menahan uang agar tidak bocor."], ["pencerita", "Membawa pembeli baru saat Anda sibuk melayani."]],
    handOff: "Pakai harga tetap dan daftar produk yang jelas, supaya menjual tidak bergantung pada keberanian menawar.",
    today: "Tawarkan 1 barang atau jasa ke 5 orang hari ini dan catat hasilnya",
    weeks: ["Catat 5 barang paling cepat laku dan untung per barangnya.", "Habiskan stok lama sebelum membeli yang baru.", "Uji satu barang baru dalam jumlah kecil.", "Pisahkan uang dagang, lalu tetapkan target jualan per hari."],
    sef: "Paling terasa di Survive dan Acquisition (uang masuk harian). Naik kelas lewat Systemation: catat, baru tambah cabang.",
  },
  penjaga: {
    name: "Penjaga", emoji: "🛡️", color: "#3f6212", job: "Menjaga uang dan menumbuhkan aset",
    tagline: "Si penumbuh aset",
    summary: "Anda tenang saat uang tercatat dan ada cadangan. Anda lebih suka tumbuh pelan tetapi pasti daripada cepat lalu hilang.",
    strengths: ["Usaha bertahan saat musim sepi", "Tidak mudah tergoda untung cepat", "Mengubah sisa uang menjadi aset"],
    money: "Dari uang yang disisihkan lalu bekerja: tabungan, investasi, sewa, dan bagi hasil.",
    drain: "Keputusan uang yang terburu-buru dan tidak ada catatannya.",
    traps: ["Terlalu lama menunggu sampai kesempatan lewat", "Menyimpan saja tanpa menambah penghasilan", "Menganggap semua risiko itu buruk"],
    examples: ["Pembukuan untuk UMKM", "Kos, kontrakan, atau sewa alat", "Bendahara arisan, kas, atau masjid", "Keuangan dan audit di kantor"],
    ideas: ["a-admin", "m-bookkeep", "p-mutual", "p-sbn", "p-rent"],
    partners: [["perintis", "Mengajak Anda mencoba hal baru dengan batas uang yang jelas."], ["pelapak", "Menjaga uang masuk supaya ada yang bisa ditumbuhkan."]],
    handOff: "Catat uang masuk dan keluar setiap hari di Keuangan, lalu sisihkan di awal. Dua kebiasaan ini sudah cukup untuk mulai.",
    today: "Catat semua uang masuk dan keluar hari ini, lalu sisihkan sedikit ke tabungan mimpi",
    weeks: ["Catat semua uang selama 7 hari tanpa mengubah apa pun.", "Pisahkan kantong: harian, usaha, dan cadangan.", "Sisihkan jumlah tetap setiap kali uang masuk.", "Pelajari satu jenis aset beserta risikonya sebelum membeli."],
    sef: "Paling terasa di Sustain dan Investation. Latih Acquisition supaya ada yang bisa dijaga dan ditumbuhkan.",
  },
  penata: {
    name: "Penata", emoji: "🧩", color: "#1e5b62", job: "Merapikan cara kerja dan sistem",
    tagline: "Si pembuat sistem",
    summary: "Anda gatal melihat pekerjaan yang berantakan. Saat langkahnya jelas dan semua berjalan sendiri, Anda puas.",
    strengths: ["Usaha tetap jalan saat pemilik libur", "Kesalahan yang sama tidak terulang", "Satu usaha bisa digandakan ke tempat lain"],
    money: "Dari sistem yang dipakai berulang: cabang, waralaba, tim, atau jasa merapikan usaha orang.",
    drain: "Rencana yang berubah-ubah dan pekerjaan mendadak terus-menerus.",
    traps: ["Merapikan sebelum ada yang membeli", "Aturan lebih banyak daripada orangnya", "Terasa kaku bagi tim"],
    examples: ["Laundry atau kebersihan dengan tim", "Pengelola operasional toko", "Jasa admin dan pembuatan SOP", "Operasional atau IT di kantor"],
    ideas: ["a-admin", "a-dev", "m-service", "m-bookkeep", "p-partner", "p-rental"],
    partners: [["pencerita", "Membawa orang datang ke usaha yang sudah Anda rapikan."], ["perangkul", "Membuat tim menjalankan aturan dengan hati."]],
    handOff: "Pilih satu pekerjaan yang paling sering salah. Tulis 5 langkahnya jadi checklist di Aktivitas, lalu minta orang lain mencobanya.",
    today: "Tulis langkah-langkah 1 pekerjaan yang paling sering saya ulang",
    weeks: ["Daftar pekerjaan yang berulang setiap minggu.", "Tulis checklist untuk yang paling sering salah.", "Serahkan satu checklist ke orang lain dan lihat hasilnya.", "Perbaiki sekali, lalu jadikan tugas rutin."],
    sef: "Paling terasa di Systemation dan Transformation (menggandakan). Jaga Acquisition: sistem yang rapi tetap butuh pembeli.",
  },
  perajin: {
    name: "Perajin", emoji: "🛠️", color: "#4c1d95", job: "Mengerjakan dengan mutu tinggi",
    tagline: "Si penjaga mutu",
    summary: "Anda betah mendalami satu keahlian sampai hasilnya benar-benar bagus. Orang mencari Anda karena hasil kerjanya.",
    strengths: ["Hasil kerja berbicara sendiri", "Pelanggan kembali dan merekomendasikan", "Keahlian bertambah mahal seiring waktu"],
    money: "Dari keahlian yang sulit digantikan: jasa, pesanan khusus, dan harga yang lebih tinggi karena mutu.",
    drain: "Dikejar cepat selesai sampai harus mengorbankan mutu.",
    traps: ["Memasang harga terlalu murah", "Semua dikerjakan sendiri sampai kelelahan", "Menunggu pembeli datang tanpa menawarkan"],
    examples: ["Jahit, servis, rias, atau kayu", "Kue dan masakan pesanan", "Desain, foto, atau pemrograman", "Tenaga ahli dan kendali mutu di kantor"],
    ideas: ["a-tech", "a-cook", "a-mua", "m-handmade", "m-frozen", "p-royalty"],
    partners: [["pencerita", "Menunjukkan hasil kerja Anda ke lebih banyak orang."], ["penghubung", "Mencarikan pesanan besar dengan harga yang pantas."]],
    handOff: "Cari satu orang yang memang ahli dan sepakati contoh hasilnya sejak awal. Tugas Anda cukup memeriksa.",
    today: "Foto 1 hasil kerja terbaik saya dan kirim ke 1 orang yang mungkin membutuhkannya",
    weeks: ["Pilih satu keahlian yang paling sering dipuji orang.", "Hitung waktu dan biaya sebenarnya, lalu perbaiki harga.", "Kumpulkan 5 contoh hasil dan 3 ucapan pelanggan.", "Ajarkan satu bagian kecil ke orang lain supaya Anda tidak sendirian."],
    sef: "Paling terasa di Personal Mapping dan Survive (keahlian jadi uang). Naik kelas lewat Systemation: ajarkan, jangan kerjakan sendiri.",
  },
};

/** 7 situasi × 8 pernyataan. Setiap jalur bertemu setiap jalur lain tepat satu kali (28 pasang). */
export const ROUNDS: { q: string; s: Record<PathKey, string> }[] = [
  {
    q: "Ada waktu luang satu sore. Anda lebih senang…",
    s: {
      perintis: "Mencoba membuat sesuatu yang belum pernah saya buat",
      pencerita: "Membuat video atau tulisan untuk dilihat orang",
      perangkul: "Menemani teman yang sedang butuh didengar",
      penghubung: "Bertemu kenalan baru dan saling tukar kabar",
      pelapak: "Keliling pasar atau toko online melihat harga",
      penjaga: "Menghitung tabungan dan merencanakan uang",
      penata: "Merapikan rumah, file, atau jadwal",
      perajin: "Menekuni keahlian saya sampai hasilnya lebih halus",
    },
  },
  {
    q: "Teman baru membuka usaha. Anda paling ingin membantu…",
    s: {
      perintis: "Memikirkan produk yang beda dari yang lain",
      pencerita: "Mengenalkan usahanya ke banyak orang",
      perangkul: "Menyemangati dan membimbing timnya",
      penghubung: "Mencarikan mitra atau pemasok",
      pelapak: "Menjualkan barangnya",
      penjaga: "Mengatur uang dan modalnya",
      penata: "Menyusun cara kerja yang rapi",
      perajin: "Mengerjakan produknya supaya bermutu",
    },
  },
  {
    q: "Yang lebih sering membuat Anda lupa waktu…",
    s: {
      perintis: "Mengembangkan ide yang tiba-tiba muncul",
      pencerita: "Bercerita di depan orang",
      perangkul: "Mendampingi orang sampai ia bisa",
      penghubung: "Membahas rencana kerja sama",
      pelapak: "Melayani pembeli yang ramai",
      penjaga: "Mencocokkan catatan sampai angkanya pas",
      penata: "Mencari cara supaya pekerjaan lebih singkat",
      perajin: "Mengerjakan detail dengan tangan sendiri",
    },
  },
  {
    q: "Usaha sedang sepi. Dorongan pertama Anda…",
    s: {
      perintis: "Membuat penawaran baru",
      pencerita: "Lebih sering muncul dan bercerita",
      perangkul: "Menyapa pelanggan lama satu per satu",
      penghubung: "Mengajak usaha lain bekerja sama",
      pelapak: "Langsung menawarkan ke orang terdekat",
      penjaga: "Menekan pengeluaran dan menjaga cadangan",
      penata: "Memeriksa bagian mana yang tidak berjalan",
      perajin: "Memperbaiki mutu produk",
    },
  },
  {
    q: "Orang lebih sering mencari Anda untuk…",
    s: {
      perintis: "Minta ide",
      pencerita: "Jadi pembawa acara atau juru bicara",
      perangkul: "Minta nasihat dan curhat",
      penghubung: "Minta dikenalkan ke seseorang",
      pelapak: "Minta dicarikan barang dengan harga bagus",
      penjaga: "Dititipi uang atau jadi bendahara",
      penata: "Mengatur acara supaya lancar",
      perajin: "Minta dikerjakan karena hasilnya bagus",
    },
  },
  {
    q: "Ada Rp5 juta untuk usaha. Anda lebih ingin…",
    s: {
      perintis: "Membuat contoh produk baru",
      pencerita: "Membuat konten dan promosi",
      perangkul: "Melatih orang yang membantu saya",
      penghubung: "Datang ke acara dan membuka relasi",
      pelapak: "Membeli barang yang cepat laku",
      penjaga: "Menyimpan sebagian dan membeli aset",
      penata: "Membeli alat supaya kerja lebih teratur",
      perajin: "Membeli perlengkapan atau ikut kelas keahlian",
    },
  },
  {
    q: "Di akhir hari, Anda lebih puas kalau…",
    s: {
      perintis: "Ada hal baru yang tercipta",
      pencerita: "Ada orang yang tergerak oleh cerita saya",
      perangkul: "Ada orang yang merasa terbantu",
      penghubung: "Ada kesepakatan yang tercapai",
      pelapak: "Ada barang yang terjual",
      penjaga: "Ada uang yang berhasil disisihkan",
      penata: "Semua berjalan sesuai rencana",
      perajin: "Ada pekerjaan yang hasilnya membanggakan",
    },
  },
];

/** Bagian kedua: seberapa sering pekerjaan itu dilakukan sebulan terakhir (1–5). */
export const PRACTICE: Record<PathKey, string> = {
  perintis: "Membuat ide, produk, atau cara baru",
  pencerita: "Bercerita, membuat konten, atau tampil di depan orang",
  perangkul: "Membimbing, mendengarkan, atau merawat orang",
  penghubung: "Membuka kerja sama atau mempertemukan orang",
  pelapak: "Menawarkan, menjual, atau belanja dagangan",
  penjaga: "Mencatat uang, menyisihkan, atau mengurus aset",
  penata: "Merapikan cara kerja, jadwal, atau sistem",
  perajin: "Mengerjakan sesuatu dengan keahlian sendiri",
};
export const OFTEN = ["Tidak pernah", "Jarang", "Kadang", "Sering", "Hampir tiap hari"];

export type Pair = { round: number; a: PathKey; b: PathKey };
/** Jadwal setengah kompetisi (metode lingkaran). Kiri dan kanan diselang-seling supaya seimbang. */
export const PAIRS: Pair[] = (() => {
  const out: Pair[] = [];
  const n = PATHS.length;
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const x = i === 0 ? n - 1 : (r + i) % (n - 1);
      const y = i === 0 ? r : (r - i + n - 1) % (n - 1);
      const flip = i === 0 ? r % 2 === 1 : i % 2 === 1;
      const [a, b] = flip ? [y, x] : [x, y];
      out.push({ round: r, a: PATHS[a], b: PATHS[b] });
    }
  }
  return out;
})();

const comboKey = (a: PathKey, b: PathKey) => (PATHS.indexOf(a) < PATHS.indexOf(b) ? `${a}+${b}` : `${b}+${a}`);
/** Arti dua jalur teratas bila digabung. */
const COMBOS: Record<string, string> = {
  "perintis+pencerita": "Anda membuat hal baru lalu pandai memperkenalkannya. Jaga supaya tidak berhenti di peluncuran: layani dulu pembeli pertama.",
  "perintis+perangkul": "Ide Anda lahir dari kepedulian pada orang. Kelas, layanan, atau produk yang menyelesaikan masalah nyata cocok dengan Anda.",
  "perintis+penghubung": "Anda melihat peluang dan tahu siapa yang bisa diajak. Ide boleh dari Anda, modal dan tenaga bisa dari mitra.",
  "perintis+pelapak": "Anda cepat mencoba dan cepat tahu laku atau tidak. Uji kecil-kecil, lalu perbanyak yang terbukti dibeli.",
  "perintis+penjaga": "Anda berani mencoba dengan batas yang jelas. Tetapkan uang percobaan per bulan, sisanya tetap aman.",
  "perintis+penata": "Anda menciptakan lalu merapikannya sampai bisa diulang. Produk digital dan usaha yang bisa digandakan dekat dengan Anda.",
  "perintis+perajin": "Anda punya ide dan mampu mengerjakannya sendiri. Produk khas buatan Anda bisa dihargai tinggi, asal berani ditawarkan.",
  "pencerita+perangkul": "Orang datang karena cerita Anda dan bertahan karena perhatian Anda. Komunitas dan kelas adalah tempat yang subur.",
  "pencerita+penghubung": "Anda mudah dikenal dan mudah membuka pintu. Jadilah wajah kerja sama, lalu catat setiap kesepakatan.",
  "pencerita+pelapak": "Anda menarik perhatian dan langsung mengubahnya jadi penjualan. Live jualan dan affiliate cocok dicoba lebih dulu.",
  "pencerita+penjaga": "Anda pandai tampil dan tetap tenang soal uang. Sisihkan hasil setiap kali konten atau acara Anda menghasilkan.",
  "pencerita+penata": "Anda bisa membuat cerita yang terjadwal dan rutin. Mengelola konten untuk beberapa usaha sekaligus bisa jadi jalan.",
  "pencerita+perajin": "Hasil kerja Anda bagus dan Anda bisa menceritakannya. Tunjukkan prosesnya, karena proses membuat orang rela membayar lebih.",
  "perangkul+penghubung": "Anda dipercaya dan punya banyak kenalan. Pertemukan orang yang saling membutuhkan, dan jangan sungkan menyebut bagian Anda.",
  "perangkul+pelapak": "Pembeli merasa seperti teman. Simpan catatan kesukaan pelanggan, lalu tawarkan yang memang mereka butuhkan.",
  "perangkul+penjaga": "Orang percaya menitipkan hal penting kepada Anda. Kas, koperasi, dan layanan langganan cocok dengan sifat amanah ini.",
  "perangkul+penata": "Anda membangun tim yang rapi sekaligus hangat. Usaha jasa dengan banyak orang bisa tumbuh di tangan Anda.",
  "perangkul+perajin": "Anda ahli dan sabar mengajarkan. Mulai dari jasa, lalu ubah keahlian itu menjadi kelas.",
  "penghubung+pelapak": "Anda pandai menawar dan menjual. Cari pesanan besar dari kantor, sekolah, atau acara, bukan hanya eceran.",
  "penghubung+penjaga": "Anda membuka peluang dan menghitung risikonya. Bagi hasil dan kemitraan aset cocok, asal semuanya tertulis.",
  "penghubung+penata": "Anda membuat kesepakatan dan memastikan dikerjakan. Mengelola proyek dengan beberapa mitra dekat dengan Anda.",
  "penghubung+perajin": "Anda punya keahlian dan berani membawanya ke pelanggan besar. Siapkan contoh hasil sebelum bertemu orang.",
  "pelapak+penjaga": "Anda memutar dagangan dan tahu untung sebenarnya. Kombinasi yang kuat untuk usaha harian yang tumbuh pelan dan pasti.",
  "pelapak+penata": "Anda menjual dengan teratur. Rapikan stok dan kasir, lalu toko kedua menjadi mungkin.",
  "pelapak+perajin": "Anda membuat dan menjual sendiri. Hitung upah Anda di dalam harga, supaya ramai pembeli juga berarti untung.",
  "penjaga+penata": "Anda rapi dalam uang dan pekerjaan. Jasa pembukuan, pengelolaan aset, dan usaha bersistem cocok dengan Anda.",
  "penjaga+perajin": "Anda teliti dalam karya dan uang. Naikkan harga pelan-pelan seiring mutu, lalu simpan selisihnya sebagai aset.",
  "penata+perajin": "Anda menjaga mutu lewat cara kerja yang jelas. Tulis standar Anda, lalu latih orang supaya hasilnya tetap sama.",
};
export const comboText = (a: PathKey, b: PathKey) => COMBOS[comboKey(a, b)];
