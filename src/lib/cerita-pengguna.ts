/**
 * Isi halaman /cerita: perjalanan satu calon pengguna (tokoh FIKTIF, ilustrasi) dari masalah sampai mimpi tercapai.
 * Setiap bab menyebut fitur memakai judul yang SAMA PERSIS dengan `t` di lib/fitur-lengkap.ts, supaya label paket
 * ikut Admin > Paket. Fitur yang belum disebut di bab mana pun otomatis tampil di bab terakhir, jadi semua fitur muncul.
 * Saat fitur berubah: perbarui lib/fitur-lengkap.ts dulu, lalu sebutkan fitur barunya di bab yang paling cocok.
 */
import type { Mood } from "@/lib/avatar";

export type Ragu = { q: string; a: string };
export type Bab = {
  id: string;
  when: string;
  title: string;
  story: string;
  /** Isi kepala Rina saat itu. */
  thought: string;
  /** Judul fitur dari lib/fitur-lengkap.ts. */
  features: string[];
  shots: { src: string; cap: string }[];
  ragu: Ragu[];
  stage: number;
  mood: Mood;
  /** Hasil nyata di akhir bab. */
  win?: string;
  ai?: boolean;
};

export const TOKOH = {
  name: "Rina",
  age: 32,
  city: "Yogyakarta",
  role: "Ibu dua anak, jualan keripik singkong dari dapur rumah, bendahara pengajian RT",
  dream: "Umroh bersama Ibu",
  dreamCost: 60_000_000,
  dream2: "Membuka toko keripik kedua",
};

/** Daftar "ini aku banget": dicentang sendiri oleh pembaca. */
export const PAIN = [
  "Kerja dari pagi sampai malam, tapi mimpi tidak maju-maju",
  "Uang usaha dan uang dapur campur, akhir bulan bingung uangnya ke mana",
  "Pernah lupa bayar tagihan atau lupa menagih piutang",
  "Sudah coba banyak aplikasi, ujung-ujungnya berhenti di minggu kedua",
  "Semangat naik turun, sering merasa jalan di tempat",
  "Tim atau anggota susah dipantau, laporan harus ditagih terus",
  "Tidak punya catatan rapi, jadi susah mengambil keputusan",
  "Ingin berkembang, tapi tidak tahu harus mulai dari mana",
];

export const BAB: Bab[] = [
  {
    id: "sebelum",
    when: "Sebelum EClub",
    title: "Capek, tapi tidak tahu capeknya untuk apa",
    story:
      "Setiap hari Rina bangun jam 4: menggoreng keripik, mengurus anak, membalas pesanan, lalu malamnya rapat pengajian. Catatan uang ada di buku tulis, di catatan HP, dan sebagian hanya di kepala. Umroh bersama Ibu sudah jadi angan-angan sejak 5 tahun lalu, tapi tabungannya tidak pernah jelas sudah berapa.",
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
      "Sari, teman pengajiannya, mengirim link EClub beserta kode kupon. \"Coba deh, aku pakai buat catat uang sama ngatur arisan, gampang.\" Rina membukanya di HP sambil rebahan. Satu aplikasi untuk mimpi, uang, usaha, dan kegiatan pengajian. Ada avatar lucunya pula.",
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
    title: "Daftar 1 menit, lalu tahu posisinya sendiri",
    story:
      "Rina daftar dengan email, mengisi nomor WhatsApp dan kota, lalu menjawab 10 pertanyaan Cek Posisi. Hasilnya: ia ada di tahap Spark, semangatnya perlu dinyalakan lagi. EClub langsung mengarahkannya menulis mimpi pertama: Umroh bersama Ibu, Rp60 juta, 2 tahun lagi. Seketika muncul angkanya: sisihkan Rp2,5 juta per bulan, atau sekitar Rp83 ribu per hari. Lalu avatar kecil bernama Tumbu lahir di layar.",
    thought: "Ternyata kalau dipecah per hari, kok kelihatan mungkin ya.",
    features: ["Cek Posisi", "Dream Planner", "My Life", "Perjalanan 5 Langkah SEF", "Avatar 12 tahap tumbuh"],
    shots: [
      { src: "dream", cap: "Mimpi jadi angka, tanggal & langkah" },
      { src: "journey", cap: "Perjalanan 5 Langkah" },
    ],
    ragu: [
      { q: "Data pribadi dan mimpi saya dibaca orang?", a: "Tidak. Setiap akun hanya bisa membuka datanya sendiri, koneksi memakai https, dan tim admin tidak membaca isi mimpi atau catatan pribadi Anda." },
      { q: "Saya tidak tahu mimpi saya apa.", a: "Mulai dari My Life: definisi sukses, nilai hidup, dan visi 10 tahun dengan pertanyaan yang memandu. Cek Posisi juga memberi tahu langkah pertama yang paling cocok." },
    ],
    stage: 1,
    mood: "senang",
    win: "Mimpi yang 5 tahun mengambang, sekarang punya angka dan tanggal.",
  },
  {
    id: "minggu1",
    when: "Minggu 1",
    title: "Hari ini jadi satu layar, rajin terasa seperti main",
    story:
      "Setiap pagi Rina membuka Hari ini: 3 rencana, kebiasaan \"sholat dhuha\" dan \"posting jualan\", lalu malamnya satu kalimat syukur. Setiap laporan jadi makanan untuk Tumbu. Misi kecil selesai, poin bertambah, dan Tumbu berterima kasih dengan kata-kata yang selalu berbeda. Kadang Rina cukup bercerita singkat di kolom Ada kabar apa hari ini.",
    thought: "Lucu juga. Kok aku jadi nggak tega lihat Tumbu kelaparan.",
    features: ["Rencana harian + tugas tim", "Kebiasaan baik", "Jurnal syukur", "Laporan = makanan", "Misi harian, poin, level & perisai api", "Ada kabar apa hari ini?", "Pengingat pagi & malam", "Laporan harian & Rapor Mingguan", "Aktivitas sendiri"],
    shots: [
      { src: "today", cap: "Hari ini: semua yang dikerjakan" },
      { src: "taman", cap: "Tumbu ikut senang setiap laporan" },
    ],
    ragu: [
      { q: "Saya orangnya angin-anginan. Nanti kalau tidak konsisten gimana?", a: "Justru itu gunanya Teman Tumbuh: laporan jadi makanan avatar, ada misi, poin, peti hadiah, dan level. Targetnya realistis, cukup 5 dari 7 hari dengan 2 jatah libur, dan perisai menjaga api semangat saat Anda bolong sehari." },
      { q: "Kalau saya lupa membuka aplikasinya?", a: "Pengingat ramah datang ke HP pagi dan malam. Lama tidak membuka? EClub menyambut Anda kembali dengan hangat, bukan memarahi." },
    ],
    stage: 2,
    mood: "ceria",
    win: "Untuk pertama kalinya, Rina konsisten 6 dari 7 hari.",
  },
  {
    id: "minggu2",
    when: "Minggu 2",
    title: "Uang akhirnya jelas larinya ke mana",
    story:
      "Rina mengetik seperti chat: \"singkong 80rb, minyak 45rb, plastik 20rb pakai uang pribadi buat usaha\". Langsung jadi 3 catatan, tercatat sebagai talangan yang nanti diganti dari kas usaha. Ia membuat kantong Tunai, BCA, dan GoPay, buku usaha Keripik Rina, lalu menandai sebagian tabungan untuk mimpi umroh. Cicilan motor dan piutang reseller kini diingatkan sebelum jatuh tempo.",
    thought: "Pantes aja tiap akhir bulan bingung. Ternyata uang dapur kepakai buat beli minyak.",
    features: ["Catat banyak sekaligus", "Kantong tunai, bank & e-wallet", "Buku pribadi, usaha & keluarga", "Talangan & uang usaha di rekening pribadi", "Tagihan, cicilan & piutang", "Tabungan mimpi di kantong", "Bukti & nota sekali tekan"],
    shots: [
      { src: "catat", cap: "Satu kalimat jadi banyak catatan" },
      { src: "keuangan", cap: "Semua buku & kantong" },
      { src: "tagihan", cap: "Tagihan & piutang diingatkan" },
    ],
    ragu: [
      { q: "Saya malas mencatat uang, pasti berhenti di tengah jalan.", a: "Tidak perlu isi formulir satu per satu. Ketik satu kalimat seperti chat, banyak belanjaan langsung dipecah lengkap dengan kategori dan kantongnya." },
      { q: "Uang saya disimpan di EClub?", a: "Tidak. EClub hanya mencatat. Uang Anda tetap di dompet, rekening, atau e-wallet Anda sendiri." },
    ],
    stage: 3,
    mood: "ceria",
    win: "Rina tahu persis: usahanya untung Rp2,1 juta bulan lalu, bukan rugi seperti yang ia kira.",
  },
  {
    id: "minggu3",
    when: "Minggu 3",
    title: "Bukan cuma angka. Hatinya juga dirawat",
    story:
      "Ada hari berat: pesanan dibatalkan, anak sakit. Malam itu Rina menulis di Diary yang terkunci PIN, lalu bercerita ke Tumbu. Tumbu membalas dengan empati. Esok paginya Rina melihat kilas balik syukur-syukurnya sendiri dan Rapor Mingguan yang menunjukkan ia sebenarnya sudah banyak melangkah.",
    thought: "Ternyata aku nggak sejelek yang aku pikir minggu ini.",
    features: ["Diary rahasia", "Cerita ke Tumbu", "Konsisten 5 dari 7", "Kartu Karakter", "Peta Perjalanan bergambar"],
    shots: [{ src: "diary", cap: "Diary rahasia berkunci PIN" }],
    ragu: [
      { q: "Isi diary saya bisa dibaca orang lain?", a: "Diary bisa dikunci PIN. Saat terkunci, isinya tidak dikirim ke layar sama sekali. Tidak ada orang lain, termasuk admin, yang membacanya." },
    ],
    stage: 4,
    mood: "senang",
  },
  {
    id: "trial",
    when: "Hari ke-10",
    title: "Hadiah: coba Plus gratis 7 hari",
    story:
      "Karena rajin, Rina otomatis ditawari Trial Plus. Paginya disambut Layar Mulai Hari dengan hadiah kejutan. Ia mencoba Game Doa & Afirmasi: setiap mengucap Alhamdulillah, Tumbu melompat memotong buah. Seluruh peta perjalanan terbuka, dan Tumbu memakai peci dari Toko Avatar yang ditukar dengan poin.",
    thought: "Ya ampun, dzikir pagi jadi nggak kerasa. Anakku juga ikut main.",
    features: ["Layar Mulai Hari", "Game Doa & Afirmasi", "Toko Avatar & gerakan", "Musim tiap 3 bulan"],
    shots: [
      { src: "startday", cap: "Layar Mulai Hari" },
      { src: "amalan", cap: "Game Doa & Afirmasi" },
      { src: "toko", cap: "Toko Avatar" },
    ],
    ragu: [
      { q: "Kalau setelah trial saya tidak lanjut, data saya hilang?", a: "Tidak. Akun kembali ke Gratis dan semua catatan tetap ada." },
      { q: "Saya bukan muslim. Game-nya tetap bisa dipakai?", a: "Bisa. Pilih mode Afirmasi positif, seperti \"Aku bisa\". Suara tidak direkam dan tidak dikirim ke server EClub." },
    ],
    stage: 5,
    mood: "girang",
  },
  {
    id: "bulan1",
    when: "Bulan 1",
    title: "Upgrade Plus. Usaha keripik naik kelas",
    story:
      "Rina memilih Plus tahunan memakai kupon dari Sari. Jualan kini lewat Kasir di HP: stok berkurang sendiri, pemasukan langsung masuk buku usaha. Ia mengisi resep keripik, dan HPP per bungkus terhitung otomatis. Ternyata keripik balado paling untung. Katalognya tampil di Etalase, pelanggan pesan lewat WhatsApp, dan pelanggan setia diberi diskon member. Target harian dari mimpi umroh terisi sendiri dari Kasir.",
    thought: "Selama ini aku jual rugi di varian original dan nggak sadar.",
    features: ["Kasir di HP", "Stok & modal", "Produksi & resep", "Data pelanggan & pesanan", "Etalase / toko online", "Kartu Member", "Target harian dari mimpi"],
    shots: [
      { src: "kasir", cap: "Kasir di HP" },
      { src: "stok", cap: "Stok, HPP & untung per produk" },
      { src: "etalase", cap: "Etalase toko online" },
    ],
    ragu: [
      { q: "Plus mahal, saya ibu rumah tangga.", a: "Plus tahunan kalau dibagi per hari lebih murah dari sekali bayar parkir motor, dan menggantikan aplikasi kasir, stok, keuangan, to-do, sampai pembuat CV. Ada kupon dari teman, dan diskon spesial di hari ulang tahun." },
      { q: "Saya tidak paham akuntansi atau HPP.", a: "Tidak perlu. Isi bahan dan resep seperti menulis daftar belanja. HPP, untung per produk, dan laporan laba terhitung sendiri." },
    ],
    stage: 6,
    mood: "girang",
    win: "Harga balado dinaikkan Rp2.000, untung bulanan naik 18%.",
  },
  {
    id: "bulan2",
    when: "Bulan 2",
    title: "Pesanan banyak. Saatnya ajak tim",
    story:
      "Rina mengajak 2 karyawan dan suaminya ke Aktivitas \"Produksi Keripik\". Tugas \"Buka dapur pagi\" muncul sendiri setiap hari lengkap dengan checklist: foto dapur bersih, foto timbangan. Karyawan menyalakan timer kerja, menekan Pekerjaan Selesai, dan Rina tinggal ACC dari HP. Adiknya dijadikan Pengelola. Di pengajian, Rina membuat Aktivitas kedua: catatan rapat langsung jadi tugas, acara kajian diingatkan ke HP semua anggota dan masuk Google Calendar. Laporan PDF terkirim sendiri setiap Senin.",
    thought: "Dulu aku nagih-nagih laporan di grup WA. Sekarang tinggal pencet Setujui.",
    features: ["Ajak tim", "Checklist bergrup", "Bukti wajib per poin", "Pekerjaan Selesai & ACC atasan", "Timer kerja & presensi", "Tugas rutin", "Template tugas", "Pengelola", "Uang dari tugas", "Laporan PDF & PowerPoint", "Catatan rapat", "Acara & undangan", "Sinkron Google Calendar", "Ikut acara yang mengundang Anda", "Arsip otomatis & urutan area kerja"],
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
    win: "Rina punya 2 jam lebih banyak setiap hari, tanpa kehilangan kendali.",
  },
  {
    id: "bulan3",
    when: "Bulan 3",
    title: "Gaji karyawan, pajak, dan cabang kedua mulai dirancang",
    story:
      "Akhir bulan, Rina membayar gaji dari Bisnisku: usulan gaji tinggal diubah, slip PDF langsung masuk HP karyawan, dan pengeluarannya tercatat di Keuangan. Laporan menunjukkan laba setelah perkiraan pajak, usulan zakat, dan pembagian laba sekali klik: sebagian ke tabungan umroh. Saat stok kemasan menipis, tim produksi langsung dikabari dan usulan tugas produksi muncul. Rina juga mulai mengurus PIRT dan halal lewat checklist izin, lalu merancang usaha kedua dengan karyawan sebagai operator kasir.",
    thought: "Dulu urusan izin dan pajak bikin takut. Sekarang ada daftarnya, satu-satu dicentang.",
    features: ["Penggajian + slip PDF", "Laba, pajak, zakat & bagi laba", "Stok menipis → tugas produksi", "Checklist izin usaha", "Banyak usaha + operator", "Bisnis terhubung", "Aktivitas Induk"],
    shots: [{ src: "progres", cap: "Progres tim & target" }],
    ragu: [
      { q: "Pajak dan izin usaha itu rumit.", a: "Bisnisku memberi perkiraan pajak sesuai bentuk usaha dan checklist izin per kategori (NIB, halal, PIRT, BPOM, merek). Pro AI bisa menilai kelayakan dan izin yang perlu diurus." },
      { q: "Kalau nanti punya cabang, pantaunya repot.", a: "Aktivitas Induk menampilkan semua tim dan cabang di satu layar, target dibagi dan dijumlah otomatis, dengan ringkasan tiap Senin." },
    ],
    stage: 7,
    mood: "girang",
    win: "Tabungan umroh tembus 40%, lebih cepat 4 bulan dari rencana.",
  },
  {
    id: "bulan4",
    when: "Bulan 4",
    title: "Mimpi ternyata lebih ringan kalau dipikul bersama",
    story:
      "Adik Rina ingin ikut umroh membawa Ibu. Rina membuat Mimpi Bersama: setiap orang mencatat setorannya sendiri, semua bisa melihat siapa sudah menabung berapa dan saran patungan per bulan. Kas pengajian dipindah ke Kas bersama, jadi tiap bendahara mencatat di buku yang sama. Rina juga mulai mencatat emas tabungannya di Kekayaan bersih dan mengunduh laporan keuangan PDF untuk pengajuan modal ke bank. Momen pengajian dibagikan ke Linimasa teman-teman dekatnya.",
    thought: "Patungan keluarga nggak pakai sungkan lagi, semua kelihatan jelas.",
    features: ["Mimpi Bersama", "Kas bersama", "Kekayaan bersih", "Laporan PDF & Excel", "Keuangan project", "Linimasa untuk 150 teman dekat", "5 reaksi & komentar", "Capaian otomatis", "Momen jadi catatan"],
    shots: [
      { src: "kekayaan", cap: "Kekayaan bersih" },
      { src: "linimasa", cap: "Linimasa teman dekat" },
    ],
    ragu: [
      { q: "Patungan keluarga sering bikin tidak enak hati.", a: "Di Mimpi Bersama semua transparan: siapa setor berapa, di kantong mana, dan semua dikabari setiap ada setoran." },
      { q: "Linimasa bikin uang saya kelihatan orang?", a: "Tidak. Capaian otomatis hanya yang Anda pilih, angka uang tidak pernah tampil, dan lokasi check-in disimpan kasar." },
    ],
    stage: 8,
    mood: "girang",
  },
  {
    id: "bulan5",
    when: "Bulan 5",
    title: "Makin sibuk. Cukup balas WhatsApp",
    story:
      "Pesanan lebaran membludak. Rina pindah ke Pro AI. Setiap pagi daftar kerja datang ke WhatsApp. Ia cukup membalas \"selesai 1, jual 40 bungkus 600rb\", dan semuanya tercatat. Struk belanja bahan cukup difoto, tiap barang terinci. Saat bingung, ia bertanya ke coach AI: \"Bulan ini boros di mana?\" Selesai rapat pengajian, AI menyusun action plan lengkap, Rina tinggal setuju.",
    thought: "Rasanya punya asisten pribadi, padahal cuma balas chat.",
    features: ["Foto nota", "Analisis keuangan AI", "Rapor Mingguan AI", "Simulasi mimpi AI", "Coach & analisis bisnis AI", "Action plan rapat AI", "Saran AI untuk pimpinan", "Afirmasi pribadi AI", "CV dipoles AI"],
    shots: [{ src: "asisten", cap: "Asisten Pro AI" }],
    ragu: [
      { q: "Nanti AI asal mencatat sendiri?", a: "Tidak. Setiap usulan AI baru tersimpan setelah Anda setujui." },
    ],
    stage: 9,
    mood: "girang",
    ai: true,
  },
  {
    id: "bulan6",
    when: "Bulan 6",
    title: "HP Rina jatuh ke ember. Datanya aman",
    story:
      "Suatu pagi HP Rina rusak kena air. Ia panik, lalu ingat: semua data ada di akun EClub, bukan di HP. Ia masuk dari laptop suaminya, semuanya utuh. Sejak itu Rina menyalakan backup otomatis mingguan: semua data tersalin sebagai Excel rapi ke Google Drive miliknya sendiri, lengkap dengan link bukti.",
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
    id: "bulan9",
    when: "Bulan 9",
    title: "Bukan cuma usaha. Rina sendiri ikut tumbuh",
    story:
      "Rina mengikuti Tes Gaya Diri dan 8 Wheel Entrepreneur, lalu menyadari kekuatannya: mengajak orang. Ia menyelesaikan kelas SEF berjenjang dan mendapat sertifikat. CV Saya terisi sendiri dari aktivitas, kelas, dan momen pengajiannya, lalu ia diundang mengisi sharing UMKM di kecamatan. Teman-teman yang tertarik ia ajak dengan kode kuponnya sendiri, dan bagi hasil affiliate-nya ikut menambah tabungan umroh.",
    thought: "Ternyata aku bisa jadi pembicara. Dulu mana kepikiran.",
    features: ["Tes Gaya Diri", "8 Wheel Entrepreneur", "Personal SWOT & Peta Income", "Kelas berjenjang & sertifikat", "Artikel", "CV Saya", "Komunitas, mentoring & event", "Affiliate"],
    shots: [
      { src: "gayadiri", cap: "Tes Gaya Diri" },
      { src: "cv", cap: "CV terisi dari perjalanan" },
      { src: "learn", cap: "Kelas & sertifikat" },
    ],
    ragu: [
      { q: "Saya sudah tidak muda, untuk apa belajar dan bikin CV?", a: "CV di EClub bukan hanya untuk melamar kerja: untuk kolaborasi, jadi pembicara, atau mengajukan kemitraan. Isinya tersusun sendiri dari perjalanan Anda." },
      { q: "Bisa dapat tambahan penghasilan dari EClub?", a: "Bisa. Member Plus mendapat kode kupon pribadi: teman hemat, Anda mendapat bagi hasil dari setiap langganannya." },
    ],
    stage: 10,
    mood: "girang",
  },
  {
    id: "bulan12",
    when: "Bulan 12",
    title: "Labbaik Allahumma labbaik",
    story:
      "Setahun setelah malam itu, tabungan umroh lengkap, setengahnya dari bagi laba usaha dan setengahnya dari Mimpi Bersama keluarga. Rina berangkat umroh bersama Ibu dan adiknya. Toko keripik kedua dibuka dan dijalankan karyawannya, terpantau dari HP. Di Taman Tumbuh, Tumbu sudah dewasa memakai mahkota, lencana berderet, dan Tantangan Tahunan berikutnya sudah ditulis: rumah produksi sendiri. Di hari ulang tahunnya, EClub mengirim ucapan lewat WhatsApp beserta hadiah diskon.",
    thought: "Dulu cuma angan-angan. Ternyata yang aku butuh cuma dipecah jadi langkah kecil, lalu ditemani tiap hari.",
    features: ["Tantangan Tahunan", "Lencana, Kartu Pekan Ini & Papan Juara", "Tukar Koleksi", "Hadiah ulang tahun", "Kilas balik setahun lalu"],
    shots: [{ src: "tukar", cap: "Koleksi & Tukar Koleksi" }],
    ragu: [],
    stage: 11,
    mood: "girang",
    win: "Mimpi 5 tahun tercapai dalam 12 bulan. Mimpi berikutnya sudah menunggu.",
  },
];

/** Pertanyaan yang sering muncul di kepala, di luar cerita (dijawab di akhir halaman). */
export const RAGU_UMUM: Ragu[] = [
  { q: "Saya bukan pengusaha. EClub cocok untuk saya?", a: "Cocok. Mahasiswa, karyawan, ibu rumah tangga, pengurus pengajian, freelancer, maupun pemilik usaha memakai EClub. Yang dilatih adalah pola pikir bertumbuh, kendaraannya bisa karier, usaha, atau keduanya." },
  { q: "Saya sudah pakai aplikasi lain. Harus pindah semua?", a: "Tidak harus sekaligus. Mulai dari satu hal, misalnya mimpi dan Hari ini. Karena semuanya tersambung, fitur lain akan terasa berguna dengan sendirinya." },
  { q: "Bisa dipakai di iPhone?", a: "Bisa. Android dan iPhone sama-sama bisa memasang EClub ke layar utama, dan EClub menunjukkan caranya langkah demi langkah." },
];
