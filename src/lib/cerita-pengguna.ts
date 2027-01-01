/**
 * Isi halaman /cerita: perjalanan satu calon pengguna (tokoh FIKTIF, ilustrasi) dari masalah sampai mimpi tercapai
 * dan terus bertumbuh. Pembaca bisa mengisi nama, jenis kelamin, jenis usaha (produk/jasa), nama usaha, dan yang dijual;
 * teks memakai penanda {nama} {usaha} {barang} {peran} lalu diganti otomatis (lihat isiCerita).
 * Teks bisa satu (berlaku untuk produk & jasa) atau { p, j } bila berbeda.
 * Setiap bab menyebut fitur memakai judul yang SAMA PERSIS dengan `t` di lib/fitur-lengkap.ts. Fitur yang belum
 * disebut di bab mana pun otomatis tampil di akhir, jadi semua fitur selalu muncul.
 */
import type { Mood } from "@/lib/avatar";

export type Jenis = "p" | "j";
export type T = string | { p: string; j: string };
export type Ragu = { q: T; a: T };
export type Tes = { name: string; untuk: string; feature: string };
export type Bab = {
  id: string;
  when: string;
  title: T;
  story: T;
  /** Isi kepala tokoh saat itu. */
  thought: T;
  /** Judul fitur dari lib/fitur-lengkap.ts. */
  features: string[];
  /** Yang terjadi otomatis karena fitur saling tersambung. */
  flow?: { e: string; t: T }[];
  shots: { src: string; cap: string }[];
  ragu: Ragu[];
  stage: number;
  mood: Mood;
  win?: T;
  tests?: boolean;
  ai?: boolean;
};

export type Tokoh = { nama: string; gender: "P" | "L"; jenis: Jenis; usaha: string; barang: string };

export const TOKOH_DEFAULT: Tokoh = { nama: "Rina", gender: "P", jenis: "p", usaha: "", barang: "" };
export const BARANG_DEFAULT: Record<Jenis, string> = { p: "keripik", j: "laundry kiloan" };

/** Nama usaha bawaan bila kolomnya dikosongkan. */
export function namaUsaha(k: Tokoh): string {
  if (k.usaha.trim()) return k.usaha.trim();
  const b = (k.barang.trim() || BARANG_DEFAULT[k.jenis]).split(" ")[0];
  return `${b.charAt(0).toUpperCase()}${b.slice(1)} ${k.nama.trim() || TOKOH_DEFAULT.nama}`;
}

/** Ganti penanda dengan isian pembaca. */
export function isiCerita(t: T, k: Tokoh): string {
  const s = typeof t === "string" ? t : t[k.jenis];
  return s
    .replaceAll("{nama}", k.nama.trim() || TOKOH_DEFAULT.nama)
    .replaceAll("{usaha}", namaUsaha(k))
    .replaceAll("{barang}", k.barang.trim() || BARANG_DEFAULT[k.jenis])
    .replaceAll("{peran}", k.gender === "P" ? "ibu" : "ayah")
    .replaceAll("{pasangan}", k.gender === "P" ? "suaminya" : "istrinya");
}

/** Daftar "ini aku banget": dicentang sendiri oleh pembaca. */
export const PAIN = [
  "Kerja dari pagi sampai malam, tapi mimpi tidak maju-maju",
  "Uang usaha dan uang dapur campur, akhir bulan bingung uangnya ke mana",
  "Jadi bendahara arisan atau kas, catatannya sering selisih",
  "Pernah lupa bayar tagihan atau lupa menagih piutang",
  "Baru ingat pajak atau langganan setelah kena denda",
  "Sudah coba banyak aplikasi, ujung-ujungnya berhenti di minggu kedua",
  "Semangat naik turun, sering merasa jalan di tempat",
  "Niat sholat tepat waktu, diet, atau menabung, tapi semangatnya cuma di awal",
  "Tim atau anggota susah dipantau, laporan harus ditagih terus",
  "Uang di laci kasir sering tidak pas, dan tidak tahu salahnya di mana",
  "Ingin berkembang, tapi tidak tahu harus mulai dari mana",
];

/** Tes untuk mengenali diri (ditampilkan di bab "kenali diri"). */
export const TES: Tes[] = [
  { name: "Growth Stage", untuk: "melihat tahap Anda sekarang di peta Sustainable Entrepreneur Framework dan langkah pertama yang paling tepat", feature: "Growth Stage" },
  { name: "My Life", untuk: "menemukan definisi sukses, 5 nilai hidup, visi 10 tahun, dan 3 prioritas", feature: "My Life" },
  { name: "Talent Type", untuk: "mengenali bakat bawaan Anda, dan membandingkannya dengan yang Anda kerjakan sehari-hari", feature: "Talent Type" },
  { name: "People Style", untuk: "mengenal cara Anda menghadapi orang lain, pemicu stres, serta peran dan karier yang paling cocok", feature: "People Style" },
  { name: "Business Skills", untuk: "mengukur 8 keterampilan usaha: mana yang sudah kuat, mana yang perlu dipelajari", feature: "Business Skills" },
  { name: "Life Balance", untuk: "mengecek 8 bagian hidup, dari kesehatan sampai keluarga, supaya tidak ada yang terabaikan", feature: "Life Balance" },
  { name: "Personal SWOT & Peta Income", untuk: "memetakan kekuatan, peluang, dan ide penghasilan yang cocok dengan minat & bakat", feature: "Personal SWOT & Peta Income" },
];

export const BAB: Bab[] = [
  {
    id: "sebelum",
    when: "Sebelum EClub",
    title: "Capek, tapi tidak tahu capeknya untuk apa",
    story: {
      p: "{nama}, 32 tahun, {peran} dua anak di Yogyakarta. Setiap hari bangun jam 4: membuat {barang} untuk {usaha}, mengurus anak, membalas pesanan, lalu malamnya rapat pengajian. {nama} juga bendahara arisan RT dan kas pengajian: setoran dicatat di buku tulis, dan tiap akhir bulan selalu ada selisih yang bikin tidak enak hati. Catatan uang usaha ada di buku, di catatan HP, sebagian hanya di kepala. Umroh bersama Ibu sudah jadi angan-angan sejak 5 tahun lalu.",
      j: "{nama}, 32 tahun, {peran} dua anak di Yogyakarta. Setiap hari bangun jam 5: membuka {usaha}, menerima order {barang}, mengurus anak, lalu malamnya rapat pengajian. {nama} juga bendahara arisan RT dan kas pengajian: setoran dicatat di buku tulis, dan tiap akhir bulan selalu ada selisih yang bikin tidak enak hati. Catatan order dan uang ada di nota kertas, di chat WA, sebagian hanya di kepala. Umroh bersama Ibu sudah jadi angan-angan sejak 5 tahun lalu.",
    },
    thought: "Aku kerja terus, kok rasanya jalan di tempat ya? Umroh sama Ibu kapan bisa kejadian…",
    features: [],
    shots: [],
    ragu: [],
    stage: 0,
    mood: "lesu",
  },
  {
    id: "kenal",
    when: "Suatu malam",
    title: "Teman pengajian membagikan sebuah link",
    story:
      "Sari, teman pengajiannya, mengirim link EClub beserta kode kupon. \"Coba deh, aku pakai buat catat uang sama ngatur arisan, gampang.\" {nama} membukanya sambil rebahan. Satu aplikasi untuk mimpi, uang, usaha, arisan, dan kegiatan pengajian. Ada avatar lucunya pula.",
    thought: "Ini aku banget. Tapi biasanya aplikasi begini ribet, bayar, dan bikin HP lemot…",
    features: ["Tampilan Sederhana", "Tur Salsa & Pusat Informasi", "HP, tablet & laptop", "Peta alur & tutorial"],
    shots: [],
    ragu: [
      { q: "Saya gaptek. Pasti ribet.", a: "Akun gratis memakai Tampilan Sederhana: menunya sedikit dan jelas. Saat pertama masuk, Salsa mengajak tur 1 menit. Semua panduan ada di Profil › Pusat Informasi, dan admin siap membantu lewat WhatsApp." },
      { q: "Pasti ujung-ujungnya bayar.", a: "Daftar gratis selamanya, tanpa kartu kredit. Fitur dasar bisa langsung dipakai. Plus baru dibutuhkan saat Anda ingin lebih, dan ada Trial Plus gratis untuk mencoba dulu." },
      { q: "Memori HP saya sudah penuh.", a: "Tidak perlu unduh dari Play Store atau App Store. EClub dipasang ke layar utama langsung dari browser, ringan, dan datanya ada di server, bukan memenuhi HP." },
    ],
    stage: 0,
    mood: "kangen",
  },
  {
    id: "daftar",
    when: "Hari 1",
    title: "Daftar 1 menit, lalu mimpinya terlihat di layar",
    story:
      "{nama} daftar dengan email, mengisi nomor WhatsApp dan kota, lalu mengetik catatan pertamanya: beli bensin 30rb. Mudah. Lalu EClub bertanya: kalau uang sudah rapi, ingin dipakai untuk apa? {nama} terdiam sebentar, lalu memilih gambar Tanah Suci: Umroh bersama Ibu, Rp60 juta, 2 tahun lagi. Gambarnya bergerak pelan, masih redup seperti fajar. Tiga langkah kecilnya sudah terisi, tinggal pakai. Seketika muncul angkanya: sisihkan Rp2,5 juta per bulan, atau sekitar Rp83 ribu per hari. Ia menjawab Growth Stage 3 menit, tahu dirinya ada di tahap Spark, lalu avatar kecil bernama Tumbu lahir di layar. EClub bertanya satu hal lagi: mau mulai dari mana? {nama} memilih membangun kebiasaan baik. Keuangan, usaha, dan tim bisa menyusul.",
    thought: "Ternyata kalau dipecah per hari, kok kelihatan mungkin ya.",
    features: ["Mulai 3 langkah + contoh mimpi", "Mau mulai dari mana?", "3 pertanyaan mencari mimpi", "Mimpi bergambar", "Dream Planner", "Mimpi setiap hari", "Tahap saya", "Perjalanan 5 Langkah SEF", "Avatar 12 tahap tumbuh"],
    shots: [
      { src: "dream", cap: "Mimpi jadi gambar, angka & langkah" },
      { src: "journey", cap: "Mulai cukup 3 langkah" },
      { src: "pilihawal", cap: "Mau mulai dari mana?" },
    ],
    ragu: [
      { q: "Data pribadi dan mimpi saya dibaca orang?", a: "Tidak. Setiap akun hanya bisa membuka datanya sendiri, koneksi memakai https, dan tim admin tidak membaca isi mimpi atau catatan pribadi Anda." },
      { q: "Saya tidak tahu mimpi saya apa.", a: "Jawab 3 pertanyaan singkat, EClub menyarankan 3 mimpi, termasuk yang kecil untuk 30 hari. Ingin lebih dalam? Ada My Life: definisi sukses, nilai hidup, dan visi 10 tahun dengan pertanyaan yang memandu. Tes-tes di langkah berikutnya juga membantu." },
    ],
    stage: 1,
    mood: "senang",
    win: "Mimpi yang 5 tahun mengambang, sekarang punya gambar, angka, dan tanggal.",
  },
  {
    id: "kenali",
    when: "Hari 2",
    title: "Kenali diri dulu, baru melangkah",
    story:
      "Sebelum sibuk mencatat, {nama} mengenali dirinya dulu. Ia sudah tahu tahapnya dari Growth Stage, lalu mengisi minat dan Personal SWOT. Hasilnya bikin ia tersenyum: ternyata ia kuat mengajak orang dan menjaga hubungan, tapi lemah di pencatatan dan sistem. Pantas {usaha} ramai pelanggan setia, tapi uangnya tidak pernah jelas. EClub Growth Compass menjelaskannya seperti sebuah perjalanan: mimpi adalah tujuannya, usahanya adalah kendaraannya, dan lima tes mengenali orang di dalamnya. Empat tes lainnya masih terkunci, tapi ia sudah bisa melihat contoh hasilnya dan jadi penasaran. Lewat My Life ia menulis apa arti sukses baginya, dan di Peta Income ia memetakan dari mana saja uangnya datang. Semua hasilnya tersimpan dan dipakai fitur lain, mulai dari langkah sampai kelas yang disarankan.",
    thought: "Pantesan. Bukan aku malas, memang bagian ini yang perlu dibantu.",
    features: ["Growth Compass", "Growth Stage", "My Life", "Personal SWOT & Peta Income"],
    shots: [],
    ragu: [
      { q: "Hasil tes cuma jadi pajangan?", a: "Tidak. Hasil tes dipakai untuk mengarahkan langkah: Growth Compass menggabungkan kelimanya dan menghubungkannya dengan mimpi, bisnis, keuangan, dan kegiatan Anda, Growth Stage menentukan langkah SEF dan kelas, People Style memberi saran peran dan karier, Peta Income memberi ide penghasilan, dan semuanya ikut tersusun di CV Saya." },
    ],
    tests: true,
    stage: 2,
    mood: "senang",
  },
  {
    id: "minggu1",
    when: "Minggu 1",
    title: "Hari ini jadi satu layar, rajin terasa seperti main",
    story:
      "Setiap pagi {nama} membuka Hari ini. Empat tombol menunggu: uang, kebiasaan, syukur, dan tugas. Satu ketukan, isinya langsung terbuka. Ia menggeser kartunya dan melihat angka pekan ini: 6 dari 7 hari terisi. Di bawahnya foto Tanah Suci, yang sedikit lebih terang tiap satu langkah kecil selesai, lalu Sekarang ngapain?, jadi ia tidak lagi bingung mulai dari mana. Saat membalas pesanan, ia menyalakan Pomodoro 25 menit dengan suara hujan. Ada 3 rencana, masing-masing dengan deadline-nya, jadi kelihatan mana yang untuk hari ini dan mana yang masih minggu depan. Lalu ada kebiasaan \"posting promo {usaha}\", lalu malamnya tiga hal yang disyukuri. Persiapan pengajian dan pekerjaan {usaha} ia kelola di Aktivitas sendiri, dan tugasnya ikut tampil di layar yang sama. Ia ketuk satu makanan Tumbu, terlihat tinggal dua tugas lagi. Setelah semuanya selesai, makanannya siap dan {nama} menyuapinya. Poin bertambah, dan Tumbu berterima kasih dengan kata-kata yang selalu berbeda. Malamnya masih ada satu tugas tersisa. {nama} menekan Istirahat, tugas itu pindah ke besok, Taman menggelap, dan Tumbu tidur lebih dulu.",
    thought: "Lucu juga. Kok aku jadi nggak tega lihat Tumbu kelaparan.",
    features: ["4 tombol harian", "Kartu geser rekap cepat", "Sekarang ngapain?", "Panduan hari", "Pomodoro dengan musik fokus", "Rencana harian + tugas tim", "Kebiasaan baik", "Jurnal syukur", "Catat tugas, langsung tersusun", "Selesai = makanan", "Semua aktivitas memberi makan avatar", "Tutup hari & istirahat malam", "Misi harian, poin, level & perisai api", "Ada kabar apa hari ini?", "Pengingat pagi & malam", "Laporan harian & Rapor Mingguan", "Aktivitas sendiri"],
    flow: [
      { e: "✅", t: "Rencana dicentang" },
      { e: "🍚", t: "Jadi makanan Tumbu" },
      { e: "⭐", t: "Poin & misi" },
      { e: "💎", t: "Langkah mimpi maju" },
      { e: "📊", t: "Masuk Rapor Mingguan" },
    ],
    shots: [
      { src: "today", cap: "4 tombol dan mimpi di Hari ini" },
      { src: "panduanhari", cap: "Panduan hari: satu hal dulu" },
      { src: "taman", cap: "Tumbu ikut senang setiap laporan" },
    ],
    ragu: [
      { q: "Saya orangnya angin-anginan. Nanti kalau tidak konsisten gimana?", a: "Justru itu gunanya Teman Tumbuh: laporan jadi makanan avatar, ada misi, poin, peti hadiah, dan level. Targetnya realistis, cukup 5 dari 7 hari dengan 2 jatah libur, dan perisai menjaga api semangat saat Anda bolong sehari." },
      { q: "Kalau saya lupa membuka aplikasinya?", a: "Pengingat ramah datang ke HP pagi dan malam. Lama tidak membuka? EClub menyambut Anda kembali dengan hangat, bukan memarahi." },
    ],
    stage: 2,
    mood: "ceria",
    win: "Untuk pertama kalinya, {nama} konsisten 6 dari 7 hari.",
  },
  {
    id: "tantangan",
    when: "Hari ke-8",
    title: "Niat lama akhirnya jalan: sholat 5 waktu tepat waktu",
    story:
      "Sudah lama {nama} ingin sholat tepat waktu, tapi selalu kalah oleh pesanan. Kali ini ia memilih Tantangan \"Sholat 5 waktu tepat waktu\" selama 7 hari dan menghubungkannya ke mimpi umroh. Jam 11.40 HP mengingatkan: sudah masuk Dzuhur di Yogyakarta. Saat EClub dibuka, yang tampil hanya satu hal: Dzuhur. Selesai sholat, satu centang. Lalu ia membuka Ikhtiar Langit dan mengetuk tasbihnya: Subhanallah, Alhamdulillah, Allahu Akbar, masing-masing 33 kali. Di sana ia juga melihat saran untuk mimpi umrohnya: doa Nabi Ibrahim sesudah sholat, sedekah kecil di pagi hari, dan sholat 5 waktu. Ia memilih ketiganya, dan centang sholatnya cukup sekali untuk Tantangan dan Amalanku. Hari Rabu Ashar terlewat. Hitungannya tidak kembali ke nol, cukup diganti satu hari di akhir.",
    thought: "Biasanya sekali bolong aku langsung menyerah. Ini malah diajak lanjut.",
    features: ["Tantangan dengan Mode Fokus", "Pengingat tantangan & waktu sholat", "Pengingat sholat, doa & dzikir", "Ikhtiar Langit", "Doa & amalan sesuai hajat", "Al-Qur'an 30 juz", "Terlewat sehari, tidak mengulang dari nol"],
    flow: [
      { e: "🔔", t: "HP mengingatkan waktu Dzuhur" },
      { e: "🕌", t: "Satu centang di Mode Fokus" },
      { e: "📿", t: "Dzikir 33x di Ikhtiar Langit" },
      { e: "🍚", t: "Tumbu ikut kenyang" },
      { e: "💎", t: "Tampil di mimpi umroh" },
      { e: "📊", t: "Masuk Rapor Mingguan" },
    ],
    shots: [
      { src: "fokus", cap: "Mode Fokus: satu hal dulu" },
      { src: "ikhtiar", cap: "Ikhtiar Langit: dzikir sesudah sholat" },
      { src: "tantangan", cap: "Tantangan & kebiasaan tetap" },
    ],
    ragu: [
      { q: "Kalau sedang buru-buru, layarnya mengganggu?", a: "Tidak. Tekan Buka pekerjaan dulu, layarnya mengecil jadi pita tipis di atas. Isi nanti saat sempat, kurang dari 1 menit." },
      { q: "Ibadah saya jadi tontonan orang?", a: "Tidak. Tantangan ibadah tetap pribadi: tidak bisa dibagikan ke Linimasa. Tantangannya juga tersedia untuk 5 keyakinan, dan banyak pilihan lain seperti diet, menabung, atau belajar." },
    ],
    stage: 3,
    mood: "senang",
  },
  {
    id: "minggu2",
    when: "Minggu 2",
    title: "Uang akhirnya jelas larinya ke mana",
    story: {
      p: "{nama} mengetik seperti chat: \"singkong 80rb, minyak 45rb, plastik 20rb pakai uang pribadi buat usaha\". Langsung jadi 3 catatan, tercatat sebagai talangan yang nanti diganti dari kas {usaha}. Ia membuat kantong Tunai dan BCA, buku usaha {usaha}, dan kategori sendiri \"Jajan anak\", lalu menandai sebagian tabungan untuk mimpi umroh. Halamannya simpel: pilih dompet, lihat saldo, tekan Catat. Cicilan motor dan piutang reseller kini diingatkan sebelum jatuh tempo. Sempat salah ketik nominal? Tinggal diubah dari riwayat kantongnya. Tahun lalu pajak motornya terlambat dan kena denda. Kali ini ia mencatatnya di Pengingat: HP berbunyi pada hari H, lalu satu ketukan Selesai mencatat uangnya sekaligus membuat jadwal tahun depan.",
      j: "{nama} mengetik seperti chat: \"deterjen 120rb, pewangi 60rb, plastik 25rb pakai uang pribadi buat usaha\". Langsung jadi 3 catatan, tercatat sebagai talangan yang nanti diganti dari kas {usaha}. Ia membuat kantong Tunai dan BCA, buku usaha {usaha}, dan kategori sendiri \"Jajan anak\", lalu menandai sebagian tabungan untuk mimpi umroh. Halamannya simpel: pilih dompet, lihat saldo, tekan Catat. Cicilan mesin dan pelanggan yang belum bayar kini diingatkan sebelum jatuh tempo. Sempat salah ketik nominal? Tinggal diubah dari riwayat kantongnya. Tahun lalu pajak motornya terlambat dan kena denda. Kali ini ia mencatatnya di Pengingat: HP berbunyi pada hari H, lalu satu ketukan Selesai mencatat uangnya sekaligus membuat jadwal tahun depan.",
    },
    thought: "Pantes aja tiap akhir bulan bingung. Ternyata uang dapur kepakai buat belanja usaha.",
    features: ["Catat banyak sekaligus", "Tampilan simpel untuk semua usia", "Kantong tunai, bank & e-wallet", "Buku pribadi, usaha & keluarga", "Talangan, pinjaman & modal usaha", "Riwayat per kantong, semua bisa diubah", "Kategori sendiri", "Tagihan, cicilan & piutang", "Tabungan mimpi di kantong", "Bukti & nota sekali tekan", "Pengingat berulang", "Selesai = tercatat di Keuangan"],
    flow: [
      { e: "⌨️", t: "Ketik satu kalimat" },
      { e: "🧾", t: "Jadi 3 catatan" },
      { e: "↩️", t: "Talangan diingatkan untuk diganti" },
      { e: "💎", t: "Tabungan mimpi naik" },
      { e: "🍚", t: "Lapor uang = makanan Tumbu" },
    ],
    shots: [
      { src: "catat", cap: "Satu kalimat jadi banyak catatan" },
      { src: "keuangan", cap: "Semua buku & kantong" },
      { src: "riwayat", cap: "Riwayat per kantong" },
      { src: "tagihan", cap: "Tagihan & piutang diingatkan" },
      { src: "pengingat", cap: "Pengingat pajak & langganan" },
    ],
    ragu: [
      { q: "Saya malas mencatat uang, pasti berhenti di tengah jalan.", a: "Tidak perlu isi formulir satu per satu. Ketik satu kalimat seperti chat, banyak belanjaan langsung dipecah lengkap dengan kategori dan kantongnya." },
      { q: "Uang saya disimpan di EClub?", a: "Tidak. EClub hanya mencatat. Uang Anda tetap di dompet, rekening, atau e-wallet Anda sendiri." },
    ],
    stage: 3,
    mood: "ceria",
    win: "{nama} tahu persis: {usaha} untung Rp2,1 juta bulan lalu, bukan rugi seperti yang ia kira.",
  },
  {
    id: "trial",
    when: "Hari ke-16",
    title: "Hadiah: coba Plus gratis 7 hari",
    story:
      "Karena rajin, {nama} otomatis ditawari Trial Plus. Sekali tekan, layar selamat muncul dan aplikasinya berganti warna jadi maroon dan emas. Paginya disambut Layar Mulai Hari dengan hadiah kejutan. Di Ikhtiar Langit kini semua bacaan bisa dihitung: shalawat 1.000x ia cicil di sela melayani pesanan, dan hitungannya tidak hilang walau HP tertutup. Amalannya tidak lagi dibatasi tiga, jadi Dhuha dan puasa Senin Kamis ikut masuk, dan Minggu malam HP mengingatkannya menyiapkan sahur. Ia juga mencoba Game Doa & Afirmasi: setiap mengucap \"Aku makin dekat dengan umroh bersama Ibu\", Tumbu ikut melompat. Talent Type, People Style, Business Skills, dan Life Balance yang dulu terkunci kini terbuka, dan karena kelima tes sudah terisi, Growth Compass memberi satu kesimpulan yang terhubung ke mimpi, usaha, dan uangnya, lengkap dengan 3 langkah. Ia baru paham kenapa selalu lemah di urusan sistem. Tantangan sholatnya juga selesai: evaluasi menunjukkan Ashar paling sering terlewat, dan satu ketukan menjadikannya kebiasaan tetap. Ia langsung menulis tantangan sendiri, \"Kurangi minuman manis 30 hari\". Tumbu pun memakai peci dari Toko Avatar yang ditukar dengan poin.",
    thought: "Ya ampun, dzikir pagi jadi nggak kerasa. Anakku juga ikut main.",
    tests: true,
    features: ["Warna khas tiap paket", "Layar Mulai Hari", "Ikhtiar Langit", "Game Doa & Afirmasi", "Talent Type", "People Style", "Business Skills", "Life Balance", "Evaluasi & laporan tantangan", "Tulis tantangan sendiri", "Toko Avatar & gerakan", "Musim tiap 3 bulan"],
    shots: [
      { src: "startday", cap: "Layar Mulai Hari" },
      { src: "tasbih", cap: "Game Doa & Afirmasi" },
      { src: "gayadiri", cap: "Hasil People Style" },
      { src: "evaluasi", cap: "Evaluasi tantangan" },
      { src: "toko", cap: "Toko Avatar" },
    ],
    ragu: [
      { q: "Kalau setelah trial saya tidak lanjut, data saya hilang?", a: "Tidak. Akun kembali ke Gratis dan semua catatan tetap ada." },
      { q: "Saya bukan muslim. Tetap bisa dipakai?", a: "Bisa. Pilih Kristen, Katolik, Hindu, Buddha, Khonghucu, atau umum. Bacaan, permainan, dan pengingatnya ikut menyesuaikan. Suara tidak direkam dan tidak dikirim ke server EClub." },
    ],
    stage: 3,
    mood: "girang",
  },
  {
    id: "arisan",
    when: "Minggu 3",
    title: "Arisan & kas pengajian tidak selisih lagi",
    story:
      "{nama} memindahkan buku arisan RT dan kas pengajian ke EClub. Bendahara lain ikut mencatat di buku yang sama, jadi setiap setoran dan pengeluaran tercatat rapi dengan bukti foto. Uang pribadinya yang sempat dipakai membeli konsumsi pengajian muncul di Rekap klaim: rinciannya dikirim ke pengurus lewat WhatsApp, lalu diganti tanpa sungkan. Saat rapat pengajian, ia membuka laporannya langsung dari HP. Tidak ada lagi \"kok kurang 50 ribu ya?\".",
    thought: "Dulu jadi bendahara itu beban. Sekarang aku malah percaya diri.",
    features: ["Kas bersama", "Rekap klaim uang pribadi", "Laporan PDF & Excel", "Ikut acara yang mengundang Anda"],
    flow: [
      { e: "👥", t: "Beberapa bendahara satu buku" },
      { e: "📸", t: "Setoran + bukti foto" },
      { e: "↩️", t: "Uang pribadi yang terpakai ikut direkap" },
      { e: "📄", t: "Laporan PDF siap dibagikan" },
    ],
    shots: [{ src: "klaim", cap: "Rekap klaim, tinggal kirim" }],
    ragu: [
      { q: "Bendahara lain harus ikut bayar?", a: "Tidak. Kas bersama dibuat oleh akun Plus, bendahara lain cukup akun gratis untuk ikut mencatat. Anggota biasa cukup menerima laporannya." },
    ],
    stage: 3,
    mood: "senang",
    win: "Laporan arisan bulan ini pas sampai rupiah terakhir.",
  },
  {
    id: "hati",
    when: "Minggu 4",
    title: "Bukan cuma angka. Hatinya juga dirawat",
    story:
      "Ada hari berat: order dibatalkan, anak sakit. Malam itu {nama} menulis di Diary yang terkunci PIN, lalu menghias satu Halaman Kreatif dengan coretan spidol warna-warni dan stiker “Tetap tumbuh”. Di bawah catatannya muncul doa Nabi Ya'qub saat mengadu kepada Allah, dan ia menyimpannya untuk dibaca sesudah sholat. Setelah itu ia bercerita ke Tumbu yang membalas dengan empati. Di Ruang diskusi member, ia membaca cerita syukur dan capaian member lain, lalu ikut menulis. Balasan semangat berdatangan. Esok paginya Rapor Mingguan menunjukkan ia sebenarnya sudah banyak melangkah.",
    thought: "Ternyata aku nggak sendirian. Banyak yang lagi berjuang juga.",
    features: ["Diary rahasia", "Doa sesuai isi hati", "Halaman Kreatif", "Cerita ke Tumbu", "Ruang diskusi member", "Konsisten 5 dari 7", "Kartu Karakter", "Peta Perjalanan bergambar"],
    shots: [{ src: "diary", cap: "Diary rahasia berkunci PIN" }, { src: "kreatif", cap: "Halaman Kreatif: gambar, stiker & potongan kertas" }],
    ragu: [
      { q: "Isi diary saya bisa dibaca orang lain?", a: "Diary bisa dikunci PIN. Saat terkunci, isinya tidak dikirim ke layar sama sekali. Tidak ada orang lain, termasuk admin, yang membacanya." },
      { q: "Komunitas online biasanya isinya pamer atau jualan.", a: "Ruang diskusi member berisi cerita syukur, capaian kecil, dan pertanyaan dari sesama member yang sedang bertumbuh. Energi positifnya saling menular." },
    ],
    stage: 4,
    mood: "senang",
  },
  {
    id: "bulan1",
    when: "Bulan 1",
    title: "Upgrade Plus. {usaha} naik kelas",
    story: {
      p: "{nama} memilih Plus tahunan memakai kupon dari Sari. Malam itu ia mengunggah semua foto {barang} sekaligus, lengkap dengan pilihan rasa dan beratnya, jadi stok tiap rasa terhitung sendiri. Penjualan kini lewat Kasir di HP, dan pembeli menerima nota berlogo {usaha} di WhatsApp. Belanja bahan yang dibayar minggu depan tinggal pilih Bayar nanti: stok bertambah, utangnya diingatkan. Ia mengisi resep {barang}: bahan, takaran, dan biayanya. HPP per bungkus terhitung sendiri, dan ketahuan varian balado paling untung sementara varian original nyaris rugi. Target jualan umroh terisi sendiri dari Kasir.",
      j: "{nama} memilih Plus tahunan memakai kupon dari Sari. Malam itu ia mengunggah semua foto hasil kerjanya sekaligus, tiap layanan punya pilihan paket dan harganya sendiri. Order kini dicatat lewat Kasir di HP, dan pelanggan menerima nota berlogo {usaha} di WhatsApp. Pelanggan yang baru DP tinggal pilih Bayar nanti / DP, sisanya diingatkan. Ia mengisi \"resep\" layanannya: bahan dan biaya per order. HPP per layanan terhitung sendiri, dan ketahuan layanan express paling untung sementara layanan termurah nyaris rugi. Target jualan umroh terisi sendiri dari Kasir.",
    },
    thought: "Selama ini aku jual rugi di salah satu produk dan nggak sadar.",
    features: ["Kasir di HP", "Nota berlogo ke WhatsApp & printer Bluetooth", "Produk dengan ukuran & varian", "Unggah banyak produk sekaligus", "Stok & modal", "Utang & piutang usaha", "Produksi & resep", "Kalkulator HPP", "Data pelanggan & pesanan", "Target dari mimpi"],
    flow: [
      { e: "🧾", t: { p: "Jual 20 bungkus di Kasir", j: "Catat order di Kasir" } },
      { e: "📦", t: { p: "Stok berkurang sendiri", j: "Stok bahan berkurang sendiri" } },
      { e: "🧮", t: "HPP & untung per transaksi" },
      { e: "📒", t: "Masuk buku usaha & laporan laba" },
      { e: "💎", t: "Target jualan umroh terisi" },
    ],
    shots: [
      { src: "kasir", cap: "Kasir di HP" },
      { src: "stok", cap: "Stok, HPP & untung per produk" },
    ],
    ragu: [
      { q: "Plus mahal untuk usaha kecil seperti saya.", a: "Plus tahunan kalau dibagi per hari lebih murah dari sekali bayar parkir motor, dan menggantikan aplikasi kasir, stok, keuangan, to-do, sampai pembuat CV. Ada kupon dari teman, dan diskon spesial di hari ulang tahun." },
      { q: "Saya tidak paham akuntansi atau HPP.", a: "Tidak perlu. Isi bahan dan resep seperti menulis daftar belanja. HPP, untung per produk, dan laporan laba terhitung sendiri." },
    ],
    stage: 6,
    mood: "girang",
    win: { p: "Harga varian original dinaikkan Rp2.000, untung bulanan naik 18%.", j: "Harga layanan termurah dinaikkan sedikit, untung bulanan naik 18%." },
  },
  {
    id: "toko",
    when: "Minggu ke-6",
    title: "{usaha} punya toko online. Pembeli baru mulai datang",
    story: {
      p: "Katalognya sudah rapi, jadi {nama} menyalakan Etalase. Ia mengisi jam buka, foto dapur, dan kabar promo. Tiga rasa terlaris ia gabungkan jadi paket hemat, dan setiap paket terjual, stok tiap rasanya berkurang sendiri. QR tokonya ditempel di kemasan. Pembeli memesan lewat WhatsApp, lalu memberi bintang 5 dengan kode pesanannya. Sesama member EClub menunjukkan Kartu Member dan mendapat harga khusus. Setiap minggu {nama} melihat berapa orang yang membuka tokonya.",
      j: "Daftar layanannya sudah rapi, jadi {nama} menyalakan Etalase. Ia mengisi jam buka, area layanan, foto hasil kerja, dan kabar promo. Dua layanan yang sering dipesan bersama ia gabungkan jadi paket hemat. QR tokonya ditempel di meja depan. Pelanggan memesan lewat WhatsApp, lalu memberi bintang 5 dengan kode pesanannya. Sesama member EClub menunjukkan Kartu Member dan mendapat harga khusus. Setiap minggu {nama} melihat berapa orang yang membuka tokonya.",
    },
    thought: "Orang yang nggak aku kenal pun sekarang bisa ketemu tokoku.",
    features: ["Etalase / toko online", "Profil toko lengkap", "Paket hemat (bundling)", "Ulasan pembeli asli", "Performa etalase & QR toko", "Kartu Member"],
    flow: [
      { e: "🛍️", t: "Pembeli membuka Etalase" },
      { e: "💬", t: "Pesan lewat WhatsApp" },
      { e: "🧾", t: "Pesanan masuk ke Bisnisku" },
      { e: "📦", t: "Selesai: stok dan laba dihitung" },
      { e: "⭐", t: "Pembeli memberi ulasan" },
    ],
    shots: [
      { src: "etalase", cap: "Etalase toko online" },
      { src: "kartu", cap: "Kartu Member ber-QR" },
    ],
    ragu: [
      { q: "Saya sudah jualan di WhatsApp. Untuk apa toko online lagi?", a: "Pesanannya tetap masuk ke WhatsApp Anda, tanpa potongan komisi. Bedanya, pembeli bisa melihat harga, stok, dan jam buka sendiri, jadi Anda tidak menjawab pertanyaan yang sama berulang kali." },
      { q: "Ulasannya bisa dipalsukan pesaing?", a: "Tidak. Ulasan hanya bisa ditulis dengan kode dari pesanan yang sudah selesai." },
    ],
    stage: 6,
    mood: "ceria",
  },
  {
    id: "bulan2",
    when: "Bulan 2",
    title: "Order makin banyak. Saatnya ajak tim",
    story: {
      p: "{nama} mengajak 2 karyawan dan {pasangan} ke Aktivitas \"Produksi {usaha}\". Tugas \"Buka dapur pagi\" muncul sendiri setiap hari dengan checklist: foto dapur bersih, foto timbangan bahan. Pesanan hampers dengan ucapan berbeda tiap kotak? Ucapannya dicatat per barang di Kasir, lalu {nama} menekan Tambahkan ke Aktivitas: tiap ucapan jadi satu poin tugas, lengkap dengan petugas dan deadline. Karyawan menyalakan timer kerja, menekan Pekerjaan Selesai, dan {nama} tinggal ACC dari HP. Suatu sore ada tugas yang belum beres. Di poin yang belum dicentang, karyawan memilih \"Dilanjutkan\" dan \"Ada kendala\" beserta alasannya. Besok paginya, poin itu sudah ada sendiri di checklist. Ia sekalian menulis tindak lanjut: \"Beli gas, untuk {pasangan}, besok\", dan poin itu muncul di HP {pasangan} sampai dicentang. Info \"Besok libur, kerja lagi Senin\" cukup ditulis di papan pengumuman, dan {nama} tahu siapa yang belum baca. Adiknya dijadikan Pengelola supaya ikut mengatur tugas. Di pengajian, catatan rapat langsung jadi tugas, acara kajian diingatkan ke HP semua anggota dan masuk Google Calendar. Event EClub yang {nama} ikuti juga sudah ada di daftar jadwal yang sama, tanpa ditulis lagi. Laporan PDF terkirim sendiri setiap Senin.",
      j: "{nama} mengajak 2 karyawan dan {pasangan} ke Aktivitas \"Operasional {usaha}\". Tugas \"Buka tempat usaha pagi\" muncul sendiri setiap hari dengan checklist: foto tempat bersih, foto alat siap pakai. Order dengan permintaan khusus? Permintaannya dicatat per layanan di Kasir, lalu {nama} menekan Tambahkan ke Aktivitas: isinya jadi poin tugas, lengkap dengan petugas dan deadline. Karyawan menyalakan timer kerja, menekan Pekerjaan Selesai, dan {nama} tinggal ACC dari HP. Suatu sore ada tugas yang belum beres. Di poin yang belum dicentang, karyawan memilih \"Dilanjutkan\" dan \"Ada kendala\" beserta alasannya. Besok paginya, poin itu sudah ada sendiri di checklist. Ia sekalian menulis tindak lanjut: \"Beli gas, untuk {pasangan}, besok\", dan poin itu muncul di HP {pasangan} sampai dicentang. Info \"Besok libur, kerja lagi Senin\" cukup ditulis di papan pengumuman, dan {nama} tahu siapa yang belum baca. Adiknya dijadikan Pengelola supaya ikut mengatur tugas. Di pengajian, catatan rapat langsung jadi tugas, acara kajian diingatkan ke HP semua anggota dan masuk Google Calendar. Event EClub yang {nama} ikuti juga sudah ada di daftar jadwal yang sama, tanpa ditulis lagi. Laporan PDF terkirim sendiri setiap Senin.",
    },
    thought: "Dulu aku nagih-nagih laporan di grup WA. Sekarang tinggal pencet Setujui.",
    features: ["Ajak tim", "Pesanan jadi tugas tim", "Checklist bergrup", "Bukti wajib per poin", "Tugas rutin", "Template tugas", "Timer kerja & presensi", "Lokasi kerja", "Pekerjaan Selesai & ACC atasan", "Status per poin & lapor belum selesai", "Tindak lanjut di laporan", "Papan pengumuman", "Pengelola", "Catatan rapat", "Acara & undangan", "Semua jadwal di satu daftar", "Sinkron Google Calendar", "Laporan PDF & PowerPoint", "Arsip otomatis & urutan area kerja"],
    flow: [
      { e: "📝", t: "Catatan rapat" },
      { e: "✅", t: "Jadi tugas + checklist & bukti" },
      { e: "☀️", t: "Muncul di Hari ini tiap anggota" },
      { e: "🟡", t: "Pekerjaan selesai, atasan ACC" },
      { e: "🕔", t: "Belum beres? Pilih kelanjutan tiap poin" },
      { e: "📌", t: "Tindak lanjut sampai beres" },
      { e: "📄", t: "Laporan PDF tiap Senin" },
    ],
    shots: [
      { src: "task", cap: "Checklist + bukti per poin" },
      { src: "acc", cap: "Tinggal ACC dari HP" },
      { src: "timer", cap: "Timer kerja & presensi" },
      { src: "acara", cap: "Acara & pengingat" },
    ],
    ragu: [
      { q: "Karyawan dan anggota pengajian harus bayar juga?", a: "Tidak. Hanya pembuat aktivitas yang perlu Plus. Anggota, asisten, dan tamu cukup akun gratis dan tetap bisa mengerjakan tugas, kirim bukti, dan ikut rapat." },
      { q: "Bagaimana kalau karyawan bilang sudah kerja padahal belum?", a: "Setiap poin bisa wajib bukti: foto, video, lokasi, atau angka. Hasil kerja juga menunggu ACC Anda sebelum dianggap selesai." },
      { q: "Mimpi dan keuangan pribadi saya kelihatan oleh tim?", a: "Tidak. Tim hanya melihat tugas di aktivitas itu. Bahkan saat uang dari tugas masuk buku, anggota tidak melihat saldonya." },
    ],
    stage: 7,
    mood: "ceria",
    win: "{nama} punya 2 jam lebih banyak setiap hari, tanpa kehilangan kendali.",
  },
  {
    id: "uangtim",
    when: "Akhir bulan 2",
    title: "Uang yang dipegang tim tidak lagi jadi tanda tanya",
    story:
      "Tim mulai memegang uang: menerima bayaran, membeli bahan, mengisi bensin. Dulu laporannya tercecer di chat. Sekarang saat tugas selesai, EClub langsung bertanya ada uang masuk atau keluar. Untuk satu hari penuh, karyawan mengisi satu laporan berisi banyak uang masuk dan keluar, lalu {nama} memeriksa per item: ACC, minta revisi, atau batalkan. QRIS {usaha} ternyata masih masuk ke rekening pribadi {nama}. Tidak masalah: tim melapor, {nama} mengecek mutasinya, lalu sekali ACC tercatat di uang pribadi dan uang usaha. Di akhir bulan, uang pribadi yang terpakai untuk belanja usaha dan uang usaha yang ada di rekening pribadi dihitung bersama. Selisihnya langsung terlihat, dan dilunasi sekali tekan.",
    thought: "Ternyata selama ini aku yang nombok, bukan sebaliknya. Sekarang jelas angkanya.",
    features: ["Uang dari tugas", "Laporan uang tim", "QRIS usaha ke rekening pribadi", "Hitung gabungan uang pribadi & usaha"],
    flow: [
      { e: "📲", t: "Pembeli bayar QRIS" },
      { e: "📝", t: "Tim melaporkan uangnya" },
      { e: "🟡", t: "{nama} cek mutasi, lalu ACC" },
      { e: "📒", t: "Tercatat di uang pribadi & usaha" },
      { e: "⚖️", t: "Selisihnya dihitung sendiri" },
    ],
    shots: [],
    ragu: [
      { q: "Kalau tim ikut mencatat uang, mereka tahu saldo saya?", a: "Tidak. Tim hanya mengisi laporan uang yang mereka pegang. Saldo dan isi buku keuangan tetap hanya terlihat oleh Anda dan orang yang Anda ajak mengelola buku." },
    ],
    stage: 7,
    mood: "senang",
  },
  {
    id: "bulan3",
    when: "Bulan 3",
    title: "Semua bagian usaha akhirnya saling terhubung",
    story: {
      p: "{nama} menghubungkan {usaha} dengan Aktivitas Produksi dan buku keuangannya. Sejak itu semuanya berjalan sendiri: saat stok kemasan menyentuh batas minimum, tim produksi dikabari lewat HP dan WhatsApp, dan usulan tugas produksi muncul di Aktivitas. Selesai produksi, karyawan mengisi jumlah jadi: stok bertambah, bahan berkurang sesuai resep, HPP diperbarui. Laporan menunjukkan laba setelah perkiraan pajak, usulan zakat, dan bagi laba sekali klik ke tabungan umroh. {nama} juga mencentang izin PIRT dan halal satu per satu.",
      j: "{nama} menghubungkan {usaha} dengan Aktivitas Operasional dan buku keuangannya. Sejak itu semuanya berjalan sendiri: saat stok bahan menyentuh batas minimum, tim dikabari lewat HP dan WhatsApp, dan usulan tugas persiapan bahan muncul di Aktivitas. Selesai, karyawan mengisi jumlahnya: stok bertambah, biaya per layanan diperbarui. Laporan menunjukkan laba setelah perkiraan pajak, usulan zakat, dan bagi laba sekali klik ke tabungan umroh. {nama} juga mencentang NIB dan izin usaha lain satu per satu.",
    },
    thought: "Dulu aku yang harus ingat semuanya. Sekarang aplikasinya yang mengingatkan aku.",
    features: ["Bisnis terhubung", "Stok menipis → tugas produksi", "Laba, pajak, zakat & bagi laba", "Checklist izin usaha"],
    flow: [
      { e: "📦", t: { p: "Stok kemasan tinggal 5", j: "Stok bahan tinggal sedikit" } },
      { e: "🔔", t: "Tim dikabari HP/WA/email" },
      { e: "🗂️", t: { p: "Usulan tugas produksi di Aktivitas", j: "Usulan tugas persiapan bahan di Aktivitas" } },
      { e: "✅", t: "Selesai: stok bertambah, HPP diperbarui" },
      { e: "📒", t: "Biaya tercatat di buku usaha" },
      { e: "📊", t: "Laba, pajak & zakat terhitung" },
      { e: "💎", t: "Bagi laba 1 klik ke tabungan umroh" },
    ],
    shots: [],
    ragu: [
      { q: "Pajak dan izin usaha itu rumit.", a: "Bisnisku memberi perkiraan pajak sesuai bentuk usaha dan checklist izin per kategori (NIB, halal, PIRT, BPOM, merek). Pro AI bisa menilai kelayakan dan izin yang perlu diurus." },
    ],
    stage: 7,
    mood: "girang",
    win: "Tabungan umroh tembus 40%, lebih cepat 4 bulan dari rencana.",
  },
  {
    id: "shift",
    when: "Akhir bulan 3",
    title: "Dua kasir, satu laci, tanpa saling curiga",
    story:
      "{usaha} kini buka pagi sampai malam. {nama} membuat shift pagi dan sore, lalu mengetuk nama karyawannya di Tim bisnis: satu jadi kasir, satu memegang stok. Mereka bekerja dari HP masing-masing. Datang, tekan Mulai shift. Pulang, hitung uang laci. Suatu malam uangnya kurang Rp20 ribu, dan saat itu juga ketahuan: ada kembalian yang salah. Kasir yang salah input tidak bisa mengubah transaksi diam-diam. Ia menulis alasannya, {nama} yang ACC. Akhir bulan, jam shift jadi usulan gaji, gaji dibayar sekali tekan, dan slip PDF langsung ke HP karyawan. Waktu cabang kedua dibuka, semuanya tetap dipantau dari satu layar.",
    thought: "Aku bisa percaya sama tim, karena semuanya jelas. Bukan karena aku harus mengawasi terus.",
    features: ["Shift tim", "Tim bisnis", "Tim mengusulkan produk", "Transaksi aman, ubah harus ACC", "Penggajian + slip PDF", "Banyak usaha + operator", "Aktivitas Induk"],
    flow: [
      { e: "🕗", t: "Karyawan tekan Mulai shift" },
      { e: "🧾", t: "Penjualan tercatat atas namanya" },
      { e: "💵", t: "Uang laci dihitung saat pulang" },
      { e: "📊", t: "Selisih langsung terlihat" },
      { e: "💸", t: "Jam shift jadi usulan gaji" },
    ],
    shots: [{ src: "progres", cap: "Progres tim & target" }],
    ragu: [
      { q: "Kalau nanti punya cabang, pantaunya repot.", a: "Aktivitas Induk menampilkan semua tim dan cabang di satu layar, target dibagi dan dijumlah otomatis, dengan ringkasan tiap Senin. Karyawan bisa jadi operator kasir atau stok di tiap usaha." },
      { q: "Tim saya bukan kasir. Shift tetap terpakai?", a: "Tetap. Shift bisa untuk stok, dapur, kurir, atau siapa saja. Kalau tim Anda tidak memakai jam kerja, pilih Tanpa jam kerja, jadi tugas cukup diselesaikan." },
      { q: "Karyawan saya pegang kasir sekaligus tugas lain. Harus menekan mulai dua kali?", a: "Tidak. Cukup Mulai shift satu kali. Kalau ia lupa, EClub bertanya saat ia membuka tugas atau selesai kerja, dan jam pulang yang benar bisa dipilih. Penjualan dan tugasnya masuk ke satu laporan shift." },
    ],
    stage: 8,
    mood: "ceria",
  },
  {
    id: "bulan4",
    when: "Bulan 4",
    title: "Mimpi dan modal lebih ringan kalau dipikul bersama",
    story:
      "Adik {nama} ingin ikut umroh membawa Ibu. {nama} membuat Mimpi Bersama: setiap orang mencatat setorannya sendiri, semua bisa melihat siapa sudah menabung berapa dan saran patungan per bulan. Adiknya juga menyetor modal Rp3 juta ke {usaha}. Di Ringkasan buku terlihat siapa menyetor modal, berapa utang dan piutangnya, dan sisa uangnya, tinggal cetak untuk pengajuan ke bank. {nama} mulai mencatat emas di Kekayaan bersih, memisahkan keuangan project pesanan besar, dan memasukkan sewa tempat, internet, sampai pajak ke Pengingat. Semuanya diingatkan sejak jauh hari dan diulang sampai ditekan Selesai.",
    thought: "Patungan keluarga nggak pakai sungkan lagi, semua kelihatan jelas.",
    features: ["Mimpi Bersama", "Ringkasan buku usaha & kas", "Kekayaan bersih", "Keuangan project", "Diingatkan sampai selesai"],
    shots: [{ src: "ringkasan", cap: "Ringkasan buku usaha" }, { src: "kekayaan", cap: "Kekayaan bersih" }],
    ragu: [{ q: "Patungan keluarga sering bikin tidak enak hati.", a: "Di Mimpi Bersama semua transparan: siapa setor berapa, di kantong mana, dan semua dikabari setiap ada setoran." }],
    stage: 8,
    mood: "girang",
  },
  {
    id: "linimasa",
    when: "Bulan 5",
    title: "Progres dibagikan seperti main Path dulu",
    story:
      "{nama} mulai memakai Linimasa: ruang kecil untuk maksimal 150 teman dekat, seperti Path zaman dulu. Ia check-in di bazar UMKM, memotret stand {usaha}, dan menandai teman yang menemaninya. Capaian seperti \"kebiasaan 30 hari lengkap\" muncul otomatis bila ia mengizinkan. Teman-teman memberi reaksi dan komentar. Setelah posting, EClub menawarkan: masukkan bazar ini ke CV, jadikan Acara, atau catat biaya standnya ke Keuangan, cukup sekali ketuk.",
    thought: "Rasanya kayak main Path lagi, tapi sekarang setiap momen ada gunanya.",
    features: ["Linimasa untuk 150 teman dekat", "5 reaksi & komentar", "Capaian otomatis", "Momen jadi catatan", "Kilas balik setahun lalu"],
    flow: [
      { e: "📍", t: "Check-in di bazar" },
      { e: "📸", t: "Bagikan ke Linimasa" },
      { e: "🎓", t: "1 ketuk masuk CV" },
      { e: "📅", t: "Atau jadi Acara" },
      { e: "💸", t: "Atau catat biaya stand" },
    ],
    shots: [{ src: "linimasa", cap: "Linimasa ala Path" }],
    ragu: [{ q: "Linimasa bikin uang atau lokasi saya kelihatan orang?", a: "Tidak. Capaian otomatis hanya yang Anda pilih, angka uang tidak pernah tampil, check-in hanya tempat asli di sekitar Anda, dan lokasinya disimpan kasar." }],
    stage: 8,
    mood: "ceria",
  },
  {
    id: "proai",
    when: "Bulan 6",
    title: "Makin sibuk. Cukup balas WhatsApp",
    story:
      "Order lebaran membludak. {nama} pindah ke Pro AI. Setiap pagi daftar kerja datang ke WhatsApp. Ia cukup membalas \"selesai 1, pemasukan 600rb\", dan semuanya tercatat. Struk belanja bahan cukup difoto, tiap barang terinci. Produk baru juga cukup difoto: nama dan deskripsinya ditulis AI, begitu juga kabar promo di tokonya. Tagihan listrik dan STNK difoto, langsung jadi pengingat. Teringat sesuatu di tengah jalan, ia menulis satu kalimat, dan tugasnya sudah ada di kartu yang benar lengkap dengan deadline. AI juga melihat barang yang sering dibeli bersama, lalu mengusulkan paket Lebaran. Ia bertanya ke asisten AI: \"Bulan ini boros di mana?\" dan \"Dengan hasil People Style-ku, sebaiknya aku pegang bagian apa?\" Tantangan puasa Senin Kamis yang selesai juga diulas AI: apa yang sudah kuat dan apa langkah berikutnya. Selesai rapat pengajian, AI menyusun action plan lengkap, {nama} tinggal setuju.",
    thought: "Rasanya punya asisten pribadi, padahal cuma balas chat.",
    features: ["Usulan hari dari AI", "Satu kalimat jadi tugas", "Foto nota", "Foto nota jadi utang", "Produk ditulis AI dari foto", "AI penulis toko", "Isi lewat kalimat atau foto", "Saran paket hemat AI", "Analisis keuangan AI", "Rapor Mingguan AI", "Ulasan tantangan AI", "Simulasi mimpi AI", "Coach & analisis bisnis AI", "Action plan rapat AI", "Saran AI untuk pimpinan", "Afirmasi pribadi AI"],
    shots: [{ src: "asisten", cap: "Asisten Pro AI" }],
    ragu: [{ q: "Nanti AI asal mencatat sendiri?", a: "Tidak. Setiap usulan AI baru tersimpan setelah Anda setujui." }],
    stage: 9,
    mood: "girang",
    ai: true,
  },
  {
    id: "aman",
    when: "Bulan 7",
    title: "HP jatuh ke ember. Datanya aman",
    story:
      "Suatu pagi HP {nama} rusak kena air. Ia panik, lalu ingat: semua data ada di akun EClub, bukan di HP. Ia masuk dari laptop {pasangan}, semuanya utuh. Sejak itu {nama} menyalakan backup otomatis mingguan: semua data tersalin sebagai Excel rapi ke Google Drive miliknya sendiri, lengkap dengan link bukti. Kalau suatu saat perlu, satu tombol Pulihkan mengembalikannya.",
    thought: "Untung nggak di buku tulis lagi. Bisa nangis aku.",
    features: ["Backup ke Google Drive Anda", "Backup otomatis", "Pulihkan sekali tekan", "Cadangan server tiap malam", "Kunci per akun", "Notifikasi HP, WA & email"],
    shots: [],
    ragu: [
      { q: "Kalau HP hilang atau rusak?", a: "Data ada di akun, bukan di HP. Masuk dari HP lain, tablet, atau laptop, semuanya sama persis." },
      { q: "Kalau aplikasinya tiba-tiba error atau datanya hilang?", a: "Server EClub dicadangkan terenkripsi setiap malam. Anda juga bisa backup semua data ke Google Drive Anda sendiri (gratis manual, otomatis untuk Plus), lalu pulihkan sekali tekan, termasuk anggota tim dan mention tugas." },
      { q: "Kalau suatu hari saya berhenti langganan?", a: "Akun tetap ada dan bisa dipakai gratis. Backup Excel di Drive Anda tetap milik Anda selamanya. Sebelum catatan lama dirapikan, Anda diingatkan beberapa kali lewat lonceng, HP, email, dan WhatsApp." },
    ],
    stage: 9,
    mood: "senang",
  },
  {
    id: "lomba",
    when: "Bulan 9",
    title: "{nama} mulai dikenal. Saatnya ikut lomba bisnis",
    story:
      "Cerita {usaha} mulai dikenal di kecamatan, dan {nama} diundang mengikuti lomba wirausaha tingkat kota yang meminta CV lengkap. Dulu ia akan bingung harus menulis apa. Sekarang CV Saya sudah terisi sendiri dari perjalanannya di EClub: peran di Aktivitas, kelas SEF dan sertifikat yang diselesaikan, bazar dari Linimasa, sampai hasil People Style. Dengan Pro AI, ringkasan profil dan narasi capaiannya dipoles AI. Ia tinggal menekan Unduh PDF, dan CV standar perusahaan siap dikirim. Teman-teman yang melihat perubahannya mulai bertanya, jadi ia membagikan kupon pribadinya: mereka lebih hemat, {nama} mendapat komisi, dan namanya mulai naik di papan peringkat affiliate.",
    thought: "Ternyata perjalananku setahun ini kalau ditulis keren juga ya.",
    features: ["CV Saya", "CV dipoles AI", "Kelas berjenjang & sertifikat", "Artikel", "Komunitas, mentoring & event", "Affiliate"],
    flow: [
      { e: "🗂️", t: "Peran di Aktivitas" },
      { e: "🎓", t: "Kelas & sertifikat" },
      { e: "📍", t: "Momen Linimasa" },
      { e: "🧭", t: "Hasil tes" },
      { e: "📄", t: "CV PDF siap unduh" },
    ],
    shots: [
      { src: "cv", cap: "CV terisi dari perjalanan" },
      { src: "learn", cap: "Kelas & sertifikat" },
    ],
    ragu: [
      { q: "Saya bukan pelamar kerja, untuk apa CV?", a: "CV dipakai untuk lomba bisnis, pengajuan kemitraan, jadi pembicara, atau proposal kerja sama. Di EClub isinya tersusun sendiri dari perjalanan Anda, tinggal unduh PDF." },
      { q: "Bisa dapat tambahan penghasilan dari EClub?", a: "Bisa. Member Plus mendapat kode kupon pribadi: teman hemat, Anda mendapat bagi hasil dari setiap langganannya. Kalau teman Anda ikut berbagi, Anda juga dapat Bonus Bertumbuh dari pembelian teman mereka, sampai 3 tingkat. Semua dari pembelian nyata, bukan dari merekrut." },
    ],
    stage: 10,
    mood: "girang",
    win: "{nama} masuk 5 besar lomba wirausaha, dan dua teman barunya ikut bergabung lewat kuponnya.",
  },
  {
    id: "bulan12",
    when: "Bulan 12",
    title: "Labbaik Allahumma labbaik",
    story:
      "Setahun setelah malam itu, tabungan umroh lengkap: setengah dari bagi laba {usaha}, setengah dari Mimpi Bersama keluarga. {nama} berangkat umroh bersama Ibu dan adiknya. {usaha} tetap berjalan selama ia pergi: tim mengerjakan tugas rutin, mengirim bukti, dan laporan masuk ke HP-nya. Di Taman Tumbuh, Tumbu sudah dewasa memakai mahkota, lencana berderet, dan di hari ulang tahunnya EClub mengirim ucapan lewat WhatsApp beserta hadiah diskon.",
    thought: "Dulu cuma angan-angan. Ternyata yang aku butuh cuma dipecah jadi langkah kecil, lalu ditemani tiap hari.",
    features: ["Lencana, Kartu Pekan Ini & Papan Juara", "Tukar Koleksi", "Hadiah ulang tahun"],
    shots: [{ src: "tukar", cap: "Koleksi & Tukar Koleksi" }],
    ragu: [],
    stage: 11,
    mood: "girang",
    win: "Mimpi 5 tahun tercapai dalam 12 bulan.",
  },
  {
    id: "selamanya",
    when: "Tahun 2 dan seterusnya",
    title: "Satu mimpi tercapai, mimpi berikutnya menyala",
    story:
      "Pulang umroh, {nama} justru makin semangat. Ia menulis mimpi-mimpi baru: rumah produksi sendiri, dana pendidikan anak, dan mengajak lebih banyak tetangganya berusaha. Tantangan jalan pagi 66 hari ditutup dengan evaluasi dan rencana berikutnya, Musim baru dimulai, dan Linimasa memperlihatkan kilas balik setahun lalu: foto pertama {usaha} yang masih sederhana. Membuka EClub kini seperti menyikat gigi: kebiasaan kecil setiap hari yang membuat hidupnya terus bertumbuh, selama apa pun perjalanannya.",
    thought: "Ini bukan aplikasi buat setahun. Ini teman tumbuh buat seterusnya.",
    features: ["Evaluasi & laporan tantangan"],
    flow: [
      { e: "💎", t: "Mimpi tercapai" },
      { e: "✨", t: "Mimpi baru ditulis" },
      { e: "🗺️", t: "Peta & tantangan baru" },
      { e: "☀️", t: "Langkah harian baru" },
      { e: "🌱", t: "Terus bertumbuh" },
    ],
    shots: [],
    ragu: [],
    stage: 11,
    mood: "girang",
  },
];

/** Pertanyaan yang sering muncul di kepala, di luar cerita (dijawab di akhir halaman). */
export const RAGU_UMUM: Ragu[] = [
  { q: "Saya bukan pengusaha. EClub cocok untuk saya?", a: "Cocok. Mahasiswa, karyawan, ibu rumah tangga, pengurus pengajian, freelancer, maupun pemilik usaha memakai EClub. Yang dilatih adalah pola pikir bertumbuh, kendaraannya bisa karier, usaha, atau keduanya." },
  { q: "Usaha saya jasa, bukan jualan barang. Tetap cocok?", a: "Cocok. Pilih \"Jasa\" di bagian atas halaman ini dan baca ulang ceritanya: kasir untuk order, stok bahan, HPP per layanan, tim, gaji, dan laporan semuanya tetap terpakai." },
  { q: "Saya sudah pakai aplikasi lain. Harus pindah semua?", a: "Tidak harus sekaligus. Mulai dari satu hal, misalnya mimpi dan Hari ini. Karena semuanya tersambung, fitur lain akan terasa berguna dengan sendirinya." },
  { q: "Bisa dipakai di iPhone?", a: "Bisa. Android dan iPhone sama-sama bisa memasang EClub ke layar utama, dan EClub menunjukkan caranya langkah demi langkah." },
];
