/**
 * Pusat Informasi EClub (Ridha, 11 Des 2026), ada di Profil.
 * Artikel pendek per fitur, dipakai oleh: halaman /pusat-informasi, pencarian, Salsa (asisten bantuan TANPA AI, kata kunci), dan tur sambutan.
 * Bisa dibaca di server maupun di browser (tanpa database), jadi pencarian Salsa gratis & instan.
 * Video per bagian: tempat sudah disiapkan (app_settings "guide_videos" { bagian: link YouTube }); kosong = tidak tampil apa-apa.
 * Ridha (11 Des): video belum pasti dibuat, jadi belum ada form Admin dan tidak ada label "segera hadir".
 * Saat fitur berubah, perbarui juga artikel di sini (dan buku panduan PDF).
 */

import { SEBUTAN_AFFILIATE, SEBUTAN_MEMBER } from "./sebutan";

export type GuidePlan = "free" | "plus" | "pro" | "mix";

export type GuideSection = { id: string; title: string; emoji: string; blurb: string };

export type GuideArticle = {
  id: string;
  section: string;
  title: string;
  plan: GuidePlan;
  summary: string;
  steps: string[];
  tip?: string;
  /** Halaman fiturnya (tombol "Buka fitur"). */
  href?: string;
  /** Kata lain yang sering dipakai orang saat mencari. */
  kw?: string;
};

export const GUIDE_SECTIONS: GuideSection[] = [
  { id: "mulai", title: "Mulai di sini", emoji: "🚀", blurb: "Daftar, notifikasi, kenali menu, dan titik awal Anda." },
  { id: "mimpi", title: "Mimpi jadi rencana", emoji: "💎", blurb: "Tulis mimpi, hitung dananya, pecah jadi langkah kecil." },
  { id: "harian", title: "Kebiasaan setiap hari", emoji: "☀️", blurb: "Hari ini, kebiasaan, syukur, dan evaluasi." },
  { id: "keuangan", title: "Keuangan", emoji: "💰", blurb: "Catat uang, kantong, tagihan, dan laporan." },
  { id: "belajar", title: "Belajar & komunitas", emoji: "🎓", blurb: "Kelas SEF, artikel, event, mentoring, komunitas." },
  { id: "aktivitas", title: "Aktivitas & tim", emoji: "👥", blurb: "Kerja bareng tim, project, komunitas, keluarga, acara." },
  { id: "bisnis", title: "Bisnisku", emoji: "🏪", blurb: "Kasir, stok, produksi & HPP, laba, pajak, izin, etalase." },
  { id: "diri", title: "Kembangkan diri", emoji: "🌱", blurb: "Arti semua tes, Talent Type, People Style, CV Saya, ajak teman." },
  { id: "pro", title: "Pro AI", emoji: "✨", blurb: "Asisten Pro AI, Asisten WhatsApp, kredit AI." },
  { id: "akun", title: "Akun & paket", emoji: "👤", blurb: "Paket, cara bayar, trial, profil, dan bantuan." },
];

export const PLAN_LABEL: Record<GuidePlan, string> = { free: "Gratis", plus: "Plus", pro: "Pro AI", mix: "Gratis + Plus" };

export const GUIDE: GuideArticle[] = [
  // ---------- Mulai di sini ----------
  {
    id: "daftar-akun", section: "mulai", title: "Daftar & lengkapi akun", plan: "free", href: "/profile",
    summary: "Daftar gratis pakai email atau akun Google, lalu lengkapi data diri sekali saja.",
    steps: ["Buka eclub.co.id/daftar, isi nama, email, kata sandi. Atau tekan tombol Google.", "Buka email dari EClub, tekan tautan konfirmasi.", "Pilih username (sudah terisi otomatis, boleh diganti). Dipakai teman untuk mengajak Anda ke Aktivitas, Linimasa, dan Mimpi Bersama.", "Isi nomor WhatsApp, tanggal lahir, provinsi & kota.", "Buka WhatsApp, lalu tulis 4 angka yang kami kirim. Belum masuk? Tekan Kirim ulang kode, atau Nanti saja.", "Ubah data kapan saja di Profil."],
    tip: "Di halaman Daftar, Masuk, Lupa kata sandi, formulir kolaborasi, dan pesanan toko ada pengecekan anti robot otomatis. Biasanya tidak perlu diklik. Kalau muncul kotak centang, centang saja lalu lanjutkan.",
    kw: "register daftar akun baru username nama pengguna email konfirmasi verifikasi google login masuk robot captcha centang keamanan",
  },
  {
    id: "pembaruan", section: "mulai", title: "Apa yang baru di EClub", plan: "free", href: "/pembaruan",
    summary: "Lihat daftar fitur baru dan perbaikan per versi. Data Anda juga dicadangkan otomatis setiap malam.",
    steps: ["Buka Profil › Apa yang baru (atau tautan di bawah Pusat Informasi).", "Versi paling atas adalah yang terbaru.", "Fitur baru biasanya muncul otomatis. Kalau belum, tutup lalu buka lagi EClub."],
    kw: "versi update pembaruan fitur baru changelog terbaru rilis cadangan backup data aman hilang",
  },
  {
    id: "pasang-di-hp", section: "mulai", title: "Pasang EClub di layar HP", plan: "free",
    summary: "EClub bisa dipasang seperti aplikasi, tanpa Play Store atau App Store.",
    steps: ["Android (Chrome): menu titik tiga › Tambahkan ke layar utama.", "iPhone: tombol Bagikan › Tambah ke Layar Utama.", "Buka EClub dari ikon itu agar notifikasi bisa jalan (wajib di iPhone)."],
    tip: "Pasang dari alamat www.eclub.co.id supaya login dan notifikasi tersimpan.",
    kw: "install aplikasi apk playstore appstore ikon layar utama homescreen pwa",
  },
  {
    id: "notifikasi", section: "mulai", title: "Nyalakan notifikasi HP", plan: "free", href: "/profile#notifikasi",
    summary: "Notifikasi = teman pengingat: semangat pagi, pengingat rencana jam 19.00, tugas tim, acara, mentoring, tagihan.",
    steps: ["Saat diminta, tekan Izinkan.", "Android terlanjur diblokir: ikon di kiri alamat situs › Notifikasi › Izinkan, lalu tekan Sudah saya izinkan.", "iPhone: pasang dulu ke layar utama, buka dari ikonnya, lalu izinkan.", "Mau menyalakan nanti? Profil › Notifikasi HP.", "Ada yang mengganggu? Profil › Pilih notifikasi, lalu matikan jenisnya: semangat pagi, pengingat malam, tantangan, Aktivitas & tim, acara, tagihan, Bisnisku, promo, atau Ikhtiar Langit. Berlaku di semua HP Anda dan gratis."],
    tip: "Yang dimatikan hanya notifikasi HP dan pop-up. Kabar tugas tetap ada di lonceng. Pembayaran, langganan, dan data yang akan dihapus selalu dikabari. Mentoring yang sudah dibayar juga selalu diingatkan. Lama tidak membuka EClub? Semangat pagi cukup datang seminggu sekali.",
    kw: "matikan nonaktifkan mengganggu berisik pilih atur jenis notif pemberitahuan pengingat reminder blokir izin push tidak muncul bunyi",
  },
  {
    id: "kenali-menu", section: "mulai", title: "Kenali Taman Tumbuh, Hari ini & lonceng", plan: "free", href: "/today",
    summary: "Setiap tombol bawah punya isinya sendiri, jadi tidak ada yang dobel.",
    steps: ["Menu bawah sama untuk semua akun: Taman, Aktivitas, Hari ini, Belajar, Profil.", "Hari ini (tombol bulat emas di tengah) untuk hal serius dan cepat: uang, kebiasaan, syukur, tugas, ibadah, dan langkah mimpi.", "Taman untuk yang seru: Teman Tumbuh (avatar), mimpi bergambar, Tahap saya, misi dan poin, lencana, musim, dan rekap singkat obrolan member.", "Aktivitas untuk teman, acara, tugas tim, dan ruang diskusi yang lengkap. Belajar untuk kelas dan event. Profil untuk pengaturan, paket, dan ajak teman.", "Angka-angka ada di Keuangan (kekayaan bersih), Evaluasi (rapor terakhir), dan Profil (perbarui perjalanan).", "Lonceng di kanan atas: pemberitahuan tugas, undangan, pesanan.", "Hari ini punya 7 tombol fitur yang bisa diganti (tekan Ganti) + tombol Menu. Di Taman Tumbuh, bar menu mini di bagian bawah berisi 4 menu yang paling sering Anda buka.", "Tantangan & Kebiasaan, Aktivitas, Acara, dan Ikhtiar Langit ada di Menu bagian Action Plan, bersama Target.", "Tombol Menu di Hari ini, Menu di kanan atas, atau Semua di Taman membuka daftar semua fitur dari bawah layar, lengkap dengan kolom cari.", "Supaya layar tidak penuh, info tambahan dilipat: di Hari ini ada N hal butuh perhatianmu di bawah Sekarang ngapain?, di Profil ada Data diri, WhatsApp & Drive, di Aktivitas ada Buat aktivitas baru. Tekan judulnya untuk membuka."],
    tip: "Selama setup belum selesai, EClub membuka Taman Tumbuh dengan kartu 3 langkah awal. Setelah selesai, aplikasi langsung membuka Hari ini.",
    kw: "menu navigasi beranda dashboard lonceng bel tampilan bingung mulai dari mana semua menu cari menu bar mini sering dipakai",
  },
  {
    id: "lonceng", section: "mulai", title: "Lonceng pemberitahuan", plan: "free",
    summary: "Semua kabar penting dari tim, undangan, @sebutan, dan pesanan berkumpul di lonceng.",
    steps: ["Tekan ikon lonceng di kanan atas (HP) atau di samping logo (laptop).", "Angka emas = belum dibaca. Tekan Belum dibaca di atas daftar untuk melihat yang belum dibaca saja.", "Kabar yang sama untuk hal yang sama digabung jadi satu baris (ada tanda 2×, 3×), jadi tidak dobel.", "Tekan satu pemberitahuan untuk langsung membuka halamannya.", "Kabar yang meminta tindakan hilang sendiri begitu dibereskan, juga oleh orang lain. Contoh: tugas yang sudah di-ACC atasan lain, poin yang sudah dicentang, tagihan yang sudah dicatat dibayar.", "Kabar biasa, misalnya Tugas selesai, berhenti menyala setelah 1 hari atau saat halamannya dibuka. Kabarnya tetap ada di daftar.", "Pengingat untuk satu tagihan (3 hari lagi, besok, hari ini, lewat) hanya menyala satu, yang terbaru.", "Sudah dibuka tapi pekerjaannya belum selesai? Kabarnya menyala lagi besoknya. Kalau tidak perlu diingatkan lagi, geser kabarnya.", "Sudah tidak perlu? Geser ke kiri atau kanan untuk menghapusnya. Di laptop, arahkan mouse lalu tekan ikon tempat sampah.", "Tidak sengaja terhapus? Tekan Urungkan yang muncul 5 detik di bawah layar. Yang dihapus hanya kabarnya, tugas dan catatan uangnya tetap ada."],
    kw: "hapus geser swipe bersihkan urungkan lonceng bel pemberitahuan notifikasi inbox kabar sebutan mention",
  },
  {
    id: "laptop", section: "mulai", title: "Pakai di HP, tablet & laptop", plan: "free",
    summary: "Satu akun bisa dibuka di semua perangkat, datanya selalu sama.",
    steps: ["Di laptop, buka www.eclub.co.id lalu Masuk dengan akun yang sama.", "Menu ada di samping kiri layar.", "Di HP, menu utama ada di bawah; menu lain lewat tombol Fitur di Hari ini atau tombol Menu di kanan atas."],
    kw: "laptop komputer pc tablet perangkat lain sinkron",
  },
  {
    id: "tampilan-sederhana", section: "mulai", title: "Tampilan Sederhana & fitur Plus", plan: "free", href: "/fitur-plus",
    summary: "Akun Gratis sengaja dibuat simpel: hanya menu yang dipakai sehari-hari.",
    steps: ["Tombol bawahnya sama dengan akun lain: Taman, Aktivitas, Hari ini, Belajar, Profil. Mimpi, Keuangan, dan Growth Stage ada di 7 tombol fitur Hari ini dan di Menu.", "Di Aktivitas, Anda bisa melihat momen teman, acara, dan ruang diskusi. Membuat aktivitas tim terbuka di Plus.", "Ingin tahu fitur lain? Menu › Lihat fitur Plus.", "Setelah Plus, Pro AI, atau Trial Plus, menu lengkap langsung muncul. Data tetap aman.", "Warna aplikasi ikut paket: Gratis merah cerah, Plus dan Trial Plus maroon dan emas, Pro AI merah anggur dan emas terang."],
    kw: "warna berubah tema tanda plus menu sedikit fitur hilang kurang gratis free lengkap",
  },
  {
    id: "cek-posisi", section: "mulai", title: "Growth Stage: lihat tahap perjalanan Anda", plan: "free", href: "/posisi",
    summary: "10 pertanyaan, sekitar 3 menit. EClub menempatkan Anda di peta SEF: Spark, Survive, Sustain, Scale Up, atau Spread Up.",
    steps: ["Buka Menu › Growth Stage, tekan Mulai.", "Jawab jujur sesuai kondisi sekarang.", "Lihat posisi Anda dan alasannya.", "Selama setup awal belum selesai, tekan Lanjutkan setup untuk meneruskan."],
    kw: "tes posisi sef spark survive sustain scale spread level tahap",
  },
  {
    id: "tahap-sef", section: "mulai", title: "Tahap saya: memahami SEF dan urutannya", plan: "free", href: "/dashboard#tahap",
    summary: "SEF adalah Sustainable Entrepreneur Framework, peta bertumbuh buatan EClub. EClub mengenalkannya satu tahap demi satu tahap, sesuai posisi Anda.",
    steps: ["Urutannya: Spark (menemukan lagi semangat), Survive (bertahan), Sustain (merapikan), Scale Up (membesar), lalu Spread Up (berbagi manfaat).", "Di dalamnya ada 5 langkah. Survive: Personal Mapping untuk mengenali bekal diri, lalu Acquisition untuk membuat uang masuk teratur. Sustain: Systemation untuk merapikan uang dan kebiasaan. Scale Up: Transformation untuk memperbesar yang sudah berjalan. Spread Up: Investation, saat uang bekerja dan manfaatnya sampai ke orang lain.", "Buka Taman Tumbuh, lihat kartu Tahap saya di bawah mimpi. Di sana ada tahap Anda sekarang, artinya, dan 3 hal yang perlu dipenuhi. Tekan Lihat semua tahap untuk melihat urutannya dan persen kelasnya.", "Yang sudah Anda lakukan tercentang sendiri dari catatan. Tekan Buka untuk mengerjakan yang belum.", "Ketiganya sudah lengkap? Tekan Naik. Tahap berikutnya terbuka.", "Ringkasnya juga ada di Hari ini, kartu Arah saya."],
    tip: "Belum tahu posisinya? Isi Growth Stage dulu. Tidak ada batas waktu untuk naik. Semua syaratnya bisa dipenuhi di paket Gratis.",
    kw: "sef sustainable entrepreneur framework tahap urutan spark survive sustain scale up spread up personal mapping acquisition systemation transformation investation naik tahap posisi arti level",
  },
  {
    id: "lima-langkah", section: "mulai", title: "Langkah Awal (3 langkah) & Lengkapi kapan saja", plan: "free", href: "/journey",
    summary: "Setup cukup 3 langkah ringan, sekitar 7 menit: satu catatan uang, satu benih mimpi, lalu kenali posisi. Setelah Teman Tumbuh lahir, Anda memilih mau mulai dari mana. Isian lain boleh dilengkapi pelan-pelan.",
    steps: ["Langkah 1 · Satu Catatan Uang: ketik seperti mengirim pesan, misalnya beli bensin 30rb. Kurang dari satu menit.", "Langkah 2 · Benih Mimpi: kalau uang sudah rapi, ingin dipakai untuk apa? Pilih satu gambar atau tulis sendiri. 3 langkah kecilnya sudah disiapkan. Dana dan tanggal boleh nanti.", "Langkah 3 · Kenali Posisi: 10 pertanyaan pilihan, sekitar 3 menit, lalu lihat cara semua bagian EClub saling terhubung dan tekan Saya paham.", "Teman Tumbuh lahir di Taman Tumbuh. Setelah itu EClub bertanya sekali: mau mulai dari mana? Pilih Atur keuangan, Kerja bareng tim, Kelola usaha, Wujudkan mimpi, atau Bangun kebiasaan baik, dan EClub langsung membuka bagian itu. Bisa dilewati, dan bisa diganti lewat menu Langkah Awal.", "Yang daftar dari undangan tim langsung masuk ke timnya. Mulai besok, aplikasi langsung membuka Hari ini.", "Menu Langkah Awal › Lengkapi kapan saja: kondisi keuangan, potensi diri, target, kebiasaan. Taman Tumbuh menyarankan satu per satu."],
    tip: "Selama setup, bar Langkah X dari 3 ada di atas halaman dan tombol Lanjut di bawahnya. Setelah selesai keduanya hilang. Member lama yang sudah selesai tidak perlu mengulang.",
    kw: "journey setup langkah perjalanan tahap urutan lanjut hilang sudah beres 5 langkah tiga langkah lengkapi nanti kenalan mulai dari mana pilihan awal ganti pilihan catat uang pertama benih",
  },
  {
    id: "teman-tumbuh", section: "mulai", title: "Teman Tumbuh & Peta Perjalanan", plan: "mix", href: "/dashboard",
    summary: "Avatar Anda di Taman Tumbuh. Selesaikan jadwal hari ini, makanannya siap, Anda yang menyuapinya, dan ia tumbuh pelan-pelan.",
    steps: ["Selesaikan 3 langkah setup: Teman Tumbuh lahir dan menyapa Anda, lalu tekan Mulai Perjalanan.", "Ada 4 makanan harian: Tugas 🍚, Kebiasaan 🥗, Syukur 🍎, dan Uang 🥛. Satu makanan baru siap setelah semua yang dijadwalkan hari itu selesai.", "Ketuk satu makanan: daftarnya terbuka dengan batang kemajuan, yang lain menutup. Sudah dilakukan? Ketuk tulisannya, langsung tercentang. Salah ketuk? Ketuk sekali lagi. Mau melihat rinciannya? Tekan Lihat di kanan.", "Yang sudah Anda centang di Hari ini, Tantangan, Amalanku, atau Aktivitas otomatis tercentang juga di sini, dan sebaliknya. Tugas tim yang butuh laporan, bukti, uang, atau ACC membuka isiannya dulu.", "Mau menambah? Tulis langsung di Tambah tugas atau Tambah kebiasaan. Kebiasaan = hal kecil setiap hari tanpa batas waktu. Tantangan = ada target dan lamanya. Ikhtiar Langit = doa dan amalan sesuai agama yang Anda pilih.", "Tugas: rencana pribadi, tugas aktivitas, dan poin checklist untuk hari ini. Tugas yang menunggu ACC sudah dihitung selesai. Tidak ada jadwal hari ini? Jualan di kasir, stok, produksi, atau ACC tim tetap dihitung.", "Kebiasaan: kebiasaan tetap, tantangan yang dijadwalkan hari ini, dan Amalanku. Syukur: 3 hal yang Anda syukuri. Uang: catat uang sendiri dan bayar tagihan yang jatuh tempo hari ini.", "Yang terlambat dari hari lain terlihat di daftar, tetapi tidak menahan makanan hari ini.", "Ada yang tidak sempat? Mulai jam 20.00 WIB tekan Tutup hari ini di Taman. Makanan yang separuh daftarnya sudah selesai tetap bisa disuapkan. Tugas yang belum selesai bisa dipindah ke besok, Anda yang memilih. Kebiasaan yang lewat cukup dicatat lewat, besok mulai lagi. Tugas rutin tetap mengikuti jadwalnya sendiri.", "Setelah ditutup, Taman menggelap dan Teman Tumbuh tidur. Di layar itu ada kebiasaan pagi dan agenda besok. Semua sudah beres? Langsung masuk ke layar istirahat tanpa ditanya.", "Masih perlu membuka EClub? Tekan Bangunkan, lalu Buka EClub sebentar. Harinya tetap tertutup, dan EClub mengingatkan istirahat setiap 30 menit, paling banyak 3 kali semalam.", "Masih mau melanjutkan tugas? Tekan Bangunkan, lalu Buka lagi hari ini sebelum jam 24.00 WIB, tugas yang tadi dipindah kembali ke hari ini. Setelah ditutup, ajakan mengisi tantangan berhenti sampai besok. Waktu sholat dan jam pengingat pilihan Anda tetap jalan.", "Menyuapi: makanan bertanda Siap bisa dibuka lalu disuapkan, atau tekan Suapi semua. Sudah selesai tetapi belum sempat menyuapi? Makanan menunggu sampai 2 hari sesudahnya.", "Hari tanpa uang masuk atau keluar: ketuk Uang, buka barisnya, lalu pilih \"Tidak ada uang masuk atau keluar hari ini\". Tetap dihitung sudah lapor uang.", "Camilan tambahan: Belajar 🍇 (pelajaran selesai, tes), Langkah mimpi 🍰 (langkah selesai, tabungan bertambah), Diary & cerita 🍵 (Diary, Linimasa, Komunitas). Satu jenis dihitung sekali sehari.", "Camilan bertanda +2 memberi poin saat disuapkan. Gratis: poin dari 1 camilan per hari. Plus dan Pro AI: poin dari semua camilan. Poin Diary sudah masuk sendiri saat Anda menulis.", "Setiap satu daftar selesai, avatar muncul menawarkan makanannya. Tekan Suapi untuk langsung menyuapi, atau Nanti saja di Taman. Setelah disuapi, avatar berterima kasih dengan kata-kata yang berganti-ganti. Ekspresinya makin ceria setiap suapan, paling bahagia saat 4 suapan.", "Pagi avatar ceria. Kalau seharian belum disuapi, malamnya lesu. Besok pagi segar lagi.", "Cerita ke Tumbu: tekan tombol kecil 💬 di bawah avatar, ceritakan harimu, lalu Kirim. Avatar membalas dengan bubble chat dan ekspresinya ikut ceritamu (ikut senang, ikut sedih, atau menyemangati). Gratis: cerita baik disimpan jadi syukur. Plus: ceritamu langsung jadi isian laporan (kebiasaan dicentang, rencana yang sudah dikerjakan ditandai selesai, rencana baru, catatan uang), dicek dulu sebelum disimpan. Pro AI: centang Balas pakai AI untuk balasan yang lebih pribadi (1 kredit).", "Mimpi saya: gambar besar setiap mimpi. Setiap langkah = satu titik kecil di bawah gambarnya, dan avatar berdiri di langkah yang sedang dikerjakan. Geser ke samping untuk mimpi lain.", "Tahap saya: posisi Anda dari Spark sampai Spread Up, mengikuti Growth Stage.", "Ubah nama, jenis (laki-laki/perempuan) & gaya (termasuk hijab) lewat ikon palet di kartu avatar atau Profil › Ubah avatar.", "Gerakan: avatar bergerak sendiri kira-kira 10 detik sekali sesuai suasana hatinya. Tekan tombol di bawahnya untuk menggerakkan: Lompat, Putar, Goyang (semua akun); Salto, Joget, Terbang (Plus).", "Di bawahnya ada misi dan poin, lalu tab Lencana (dengan Kartu Pekan Ini) dan Musim. Tekan tanda tanya (?) untuk penjelasannya. Tantangan ada di Hari ini, di dalam tombol Kebiasaan. Ruang diskusi ada di Aktivitas."],
    tip: "Avatar tumbuh 12 tahap: Baru lahir, Bayi, Batita, Prasekolah, Anak sekolah, Praremaja, Remaja awal, Remaja akhir, Dewasa muda, Dewasa awal, Dewasa madya, Sesepuh bijak. Avatar hanya tumbuh kalau disuapi: 1 suapan = 1 gizi, paling banyak 4 sehari. Jadi tumbuhnya pelan, dan setiap hari terasa. Mulai Remaja juga butuh kemajuan mimpi. Gaya rambut, hijab, warna kulit & baju dibuka dengan poin di Ubah tampilan (semua paket). Plus: seluruh wilayah peta terbuka.",
    kw: "istirahat tidur gelap bangunkan agenda besok kebiasaan pagi tutup hari ini malam tidak selesai tidak sempat lewat pindah ke besok buka lagi centang checklist ketuk tulisan batal centang lihat selengkapnya tambah kebiasaan beda tantangan suapi menyuapi kasih makan tumbuh pelan membesar sendiri mengecil acc tidak ada uang camilan dzikir quran bisnis kasir tugas belajar suapan gizi cerita curhat ngobrol chat bubble empati pujian semangat kata-kata isi otomatis gerak gerakan lompat salto joget terbang putar goyang balik kartu avatar game karakter teman tumbuh peta perjalanan makan lapar sedih lesu kenyang hijab warna baju gamification lahir bayi tumbuh dewasa sesepuh tahap tinggi buka poin",
  },
  {
    id: "amalanku", section: "mulai", title: "Amalanku: doa & amalan sesuai hajat", plan: "mix", href: "/amalan?tab=amalanku",
    summary: "Punya hajat atau hati sedang berat? EClub menyarankan doa dan amalannya: apa, kapan, dan berapa kali. Anda yang memilih, lalu tinggal dicentang setiap hari.",
    steps: ["Buka Ikhtiar Langit, lalu bagian Amalanku.", "Pilih hajatnya, misalnya Kendaraan, Rumah, Utang lunas, atau Menguatkan hati. Bisa juga ditulis sendiri. Hajat dari mimpi Anda sudah muncul paling atas.", "Centang yang ingin dijalankan, lalu tekan Lakukan yang dipilih. Tekan namanya untuk melihat bacaan, cara, sumber, dan memilih waktu: sesudah sholat, pagi, petang, sepertiga malam, dan lainnya.", "Saran yang sama muncul sesudah menulis mimpi, membuat tantangan, mengisi Jurnal Syukur, menulis Diary, dan di halaman Tagihan. Tekan Tidak dulu bila belum mau.", "Setiap hari: buka Amalanku dari Hari ini, lalu ketuk lingkarannya. Bacaan yang selesai dihitung tercentang sendiri. Bila Tantangan atau Kebiasaan yang sama sedang berjalan, cukup centang sekali, keduanya terisi.", "Amalan sunnah: Dhuha, Tahajud, rawatib, puasa Senin Kamis, puasa tengah bulan, dan lainnya, dengan jadwal terdekatnya. Agama lain punya daftar amalannya sendiri.", "Tekan Ingatkan untuk memasang pengingat. Puasa hanya diingatkan di harinya. Bila jamnya malam, yang diingatkan puasa besok.", "Pro AI: tulis cerita di Ceritakan hajatmu. AI memilih dari daftar yang sudah bersumber, tidak menulis doa sendiri."],
    tip: "Catatan Diary tidak dikirim untuk saran ini. Sarannya dihitung di HP, dan yang tersimpan hanya amalan yang Anda pilih. Amalanku tidak terlihat anggota lain atau tim. Hari yang terlewat tidak mengulang dari nol. Bedanya dengan Tantangan: Tantangan punya lama dan target, Amalanku daftar harian yang ringan. Gratis: semua saran dan 3 amalan dipantau. Plus: tanpa batas dan riwayat 30 hari. Tanggal puasa Hijriah bisa berbeda satu hari dari penetapan resmi.",
    kw: "amalanku amalan sunnah hajat doa mobil motor kendaraan rumah rezeki utang jodoh keturunan sakit sedih cemas marah lelah puasa senin kamis ayyamul bidh dhuha duha tahajud witir rawatib istikharah sepertiga malam saran",
  },
  {
    id: "ikhtiar-langit", section: "mulai", title: "Ikhtiar Langit: dzikir, shalawat & doa", plan: "mix", href: "/amalan",
    summary: "Usaha jalan, doa juga jalan. Hitung dzikir, shalawat, dan doa, dengan pengingat waktu sholat dan bacaan untuk berbagai agama.",
    steps: ["Buka Ikhtiar Langit dari kartu emas di Hari ini atau dari Menu.", "Pertama kali dibuka, pilih agama dulu, lalu jawab mau diingatkan atau tidak. Jawabannya bisa diubah kapan saja di Profil › Pilih notifikasi. Sebelum agama dipilih, tidak ada bacaan yang tampil. Sesudahnya, di bagian atas ada Bacaan untuk: Islam, Kristen, Katolik, Hindu, Buddha, Khonghucu, atau Umum. Ganti kapan saja, bacaannya langsung menyesuaikan. Semua kata, bacaan, dan pengingat ikut agama yang dipilih. Pilihan ini tidak terlihat anggota lain. EClub akan bertanya apakah boleh mencatatnya di data member untuk mengirim ucapan dan info yang cocok; jawab Boleh atau Tidak, dan bisa diubah kapan saja.", "Sesudah sholat: kartu waktu sholat yang sedang berjalan terpilih sendiri. Tekan Mulai, lalu ketuk bagian tengah tasbih. HP bergetar setiap ketukan. Mau tanpa mengetuk? Tekan Pakai suara lalu ucapkan bacaannya. Bunyi ketukan bisa dinyalakan atau dimatikan. Selesai Subhanallah 33x, layar lanjut sendiri ke Alhamdulillah, lalu Allahu Akbar, dan ditutup tahlil. Ketuk kartu mana pun untuk membukanya. Kartu yang sudah selesai bisa dibaca lagi tanpa menghapus tanda selesainya. Kartu berubah emas saat baru sebagian, hijau saat selesai.", "Pilih susunan: Singkat (33x, 33x, 33x, lalu tahlil) atau Lengkap (istighfar sampai Ayat Kursi). Singkat gratis, Lengkap untuk Plus.", "Semua bacaan: cari atau pilih kelompok (Dzikir, Shalawat, Pagi & petang, Doa harian, Untuk mimpi). Tekan bacaannya untuk melihat arti, kapan dibaca, sumber, dan memilih jumlah, misalnya shalawat 1.000x.", "Perlu berhenti? Tekan Jeda di bawah tasbih atau tutup saja halamannya. Tombol kembali di HP akan bertanya dulu, lalu membawamu ke daftar bacaan. Hitungan tetap tersimpan, muncul di kartu Lanjutkan, dan HP mengingatkan sekali sehari sampai 3 hari.", "Bacaanku sendiri: tulis doa atau bacaan pilihan Anda dan tentukan jumlahnya. Bacaan sendiri hanya tampil di agama tempat Anda menulisnya.", "Pengingat: nyalakan Ingatkan setiap waktu sholat dan pilih kota. Notifikasinya masuk ke HP walau EClub ditutup. Tekan Coba kirim notifikasi untuk memastikan HP Anda siap. Untuk doa, dzikir, atau afirmasi lain, tekan Tambah pengingat dan pilih jamnya.", "Ajakan pagi dan sore hanya muncul bila Anda memakai Ikhtiar Langit dalam 14 hari terakhir. Yang belum pernah mencoba hanya mendapat perkenalan singkat, dua kali seminggu. Tidak mau? Tekan Jangan ingatkan ini lagi di pop-up, atau matikan di Profil › Pilih notifikasi.", "Doa dan amalan sesuai hajat ada di bagian Amalanku. Lihat panduan Amalanku."],
    tip: "Setiap bacaan diberi tanda Al-Qur'an, Hadis, atau Amalan ulama beserta sumbernya. Kalau guru Anda mengajarkan yang berbeda, ikuti guru Anda. Ibadah tidak pernah tampil di Linimasa atau Papan Juara. Gratis: semua teks, dzikir sesudah sholat 33x, beberapa bacaan dasar, pengingat sholat, 1 bacaan sendiri, 1 pengingat bacaan. Plus: penghitung semua bacaan, bacaan sendiri dan pengingat tanpa batas. Dzikir yang selesai ikut mengisi Tantangan dzikir. +2 poin untuk 3 kali pertama tiap hari, bila dibaca 30 kali atau lebih.",
    kw: "ikhtiar langit dzikir zikir wirid shalawat sholawat salawat nariyah munjiyat 1000 doa harian pagi petang adzan waktu sholat pengingat jeda lanjut hitungan tasbih agama kristen katolik hindu buddha konghucu rosario japa paritta singkat lengkap abuya maliki",
  },
  {
    id: "quran", section: "mulai", title: "Membaca Al-Qur'an", plan: "mix", href: "/amalan?tab=quran",
    summary: "Al-Qur'an 30 juz di dalam Ikhtiar Langit: empat tampilan sampai arti per kata dan tajwid berwarna, suara, bacaan rutin yang tidak tertimpa surat lain, dan riwayat baca yang ikut ke semua HP Anda.",
    steps: ["Buka Ikhtiar Langit, lalu pilih bagian Al-Qur'an. Bagian ini tampil bila Bacaan untuk: Islam.", "Tekan Mulai baca atau Lanjut bacaan rutin. Mau langsung ke tempat tertentu? Tekan Pilih surat, Pilih juz, atau Pilih halaman. Setelah memilih surat, tinggal tekan nomor ayatnya. Di halaman baca, tekan nama surat di atas untuk pindah.", "Membaca surat lain tanpa mengganggu bacaan rutin: buka suratnya lewat Pilih surat. Pita emas di atas bertuliskan Bacaan lain, dan tempat rutin Anda tidak bergeser. Tekan Ke rutin untuk kembali, atau Jadikan rutin bila ingin pindah ke surat itu. Ayat terakhirnya tersimpan di Bacaan lain pada halaman depan Al-Qur'an, untuk 12 surat terakhir.", "Tempat bacaan rutin keliru? Di halaman depan Al-Qur'an, tekan Ubah ayatnya, lalu pilih surat dan ayat yang benar.", "Berhenti membaca: tekan Berhenti di bawah, lalu ketuk ayat terakhir yang Anda baca. Tanda terpasang di ayat itu. Saat membaca rutin, Lanjut bacaan rutin kembali ke sana. Tempat rutin juga ikut maju sendiri saat Anda membalik halaman. Mengetuk ayat lalu memilih Berhenti di ayat ini juga bisa.", "Satu layar berisi satu halaman mushaf. Di bawah ada nomornya, misalnya 44 / 604, dengan tombol Berikutnya di kiri dan Sebelumnya di kanan, karena Al-Qur'an dibaca dari kanan ke kiri. Bisa juga geser jari ke kanan untuk halaman berikutnya. Ketuk nomornya untuk lompat ke halaman lain.", "Pilih tampilan: tekan Tampilan di bawah. Ada empat: 1. Arab saja, seperti mushaf cetak. 2. Arab dan arti, artinya di bawah setiap ayat. 3. Arti per kata, artinya di bawah setiap kata. 4. Per kata + tajwid, huruf yang punya hukum bacaan diberi warna. Ketuk satu ayat untuk melihat hukum bacaan di dalamnya.", "Belajar cara membaca tajwid: tekan Belajar cara membaca tajwid di halaman depan Al-Qur'an, atau ketuk salah satu warna di bawah halaman tajwid. Setiap hukum berisi kapan dibaca begitu, langkah membacanya, dan contoh ayat. Tekan Dengarkan ayatnya, lalu tirukan.", "Selesai satu halaman, tekan Selesai di bawah. Halaman itu masuk ke target harian dan Tantangan Tilawah bila sedang berjalan. Hitungan khatam hanya memakai halaman bacaan rutin.", "Suara penuntun: tekan Dengarkan. Ayat yang dibacakan menyala dan layar mengikuti. Ketuk nama ayat di bawah untuk memilih qari, kecepatan, mengulang tiap ayat, atau Beri waktu menirukan. Tekan Berhenti saat mendengarkan, tandanya terpasang di ayat yang sedang dibacakan.", "Huruf dan tampilan: renggangkan dua jari di layar untuk memperbesar tulisan, rapatkan untuk mengecilkan. Bisa juga tekan Tampilan di bawah atau tombol T di kanan atas untuk memperbesar huruf dan mengganti warna layar. Di tampilan Arab saja, nyalakan Satu halaman pas satu layar untuk kembali ke ukuran awal. Tulisan Latin bisa dinyalakan di tampilan Arab dan arti.", "Tanpa internet: setelah sekali dibuka saat ada internet, teksnya tersimpan di HP. Catatan membaca dikirim ke akun saat internet kembali. Suara tetap butuh internet.", "Tombol kembali selalu membawa Anda ke halaman depan Al-Qur'an. Bila Anda memilih Islam, ikon Al-Qur'an juga ada di Hari ini.", "Riwayat baca mencatat hari, jam berhenti, dan ayat terakhir. Sedang berhalangan? Tekan Jeda dulu, pengingatnya diam sampai hari yang Anda pilih."],
    tip: "Teks Arab memakai Mushaf Standar Indonesia dari Lajnah Pentashihan Mushaf Al-Qur'an, Kementerian Agama RI. Arti dan catatannya dari Terjemahan Kementerian Agama RI edisi 2019. Arti per kata dari Word By Word Quran dan warna tajwid dari quran.ws, keduanya dirapikan EClub dan belum diperiksa ustadz, jadi tetap belajar bersama guru mengaji. EClub tidak menafsirkan ayat. Isi setiap halaman sama dengan mushaf cetak 604 halaman, panjang barisnya menyesuaikan lebar layar. Gratis: membaca, arti, suara, bacaan rutin dan bacaan lain yang tercatat terpisah, tanda berhenti, target harian, 5 ayat tersimpan, riwayat 7 hari, panduan cara membaca tajwid, serta arti per kata dan tajwid berwarna di Al-Fatihah dan juz 30. Plus: arti per kata dan tajwid berwarna untuk 30 juz, rencana khatam dengan tanggal selesai, catatan di ayat, simpan ayat dan riwayat tanpa batas. Halaman pertama tiap hari memberi 2 poin. Catatan membaca Anda tidak terlihat orang lain.",
    kw: "alquran al quran qur'an quran koran mushaf ngaji mengaji tilawah tadarus khatam juz surat surah ayat halaman yasin baca lanjut tanda berhenti penanda bookmark bacaan rutin hilang tertimpa berubah surat lain kahfi mulk riwayat murottal murattal qari suara audio dengar arti terjemahan latin per kata perkata tajwid warna perbesar kecilkan zoom cubit hukum bacaan cara membaca belajar ghunnah ikhfa qalqalah mad idgham iqlab tampilan kemenag offline tanpa internet haid berhalangan jeda",
  },
  {
    id: "doa-afirmasi", section: "mulai", title: "Game Doa & Afirmasi", plan: "plus", href: "/amalan?tab=main",
    summary: "Ucapkan dzikir, doa, atau afirmasi. Setiap ucapan, Teman Tumbuh ikut bermain. Selesai = Amalan Baik tercatat, hari terisi, dan poin.",
    steps: ["Buka Ikhtiar Langit dari kartu emas di Hari ini atau dari Menu, lalu pilih bagian Main.", "Isi permainan mengikuti agama yang dipilih di atas: Islam berisi dzikir, doa & afirmasi. Pilihan lain berisi afirmasi positif.", "Pilih bacaan: ketuk kategorinya untuk membuka daftar, lalu ketuk kalimatnya. Ada Dzikir (Subhanallah, Alhamdulillah, Allahu Akbar 33x, dan lainnya), Doa harian (untuk orang tua, keluarga, dimudahkan urusan, ilmu, dan lainnya), atau Afirmasi (puluhan kalimat positif, dengan kelompok khusus untuk laki-laki atau perempuan). Mimpi dan rencana yang Anda tulis juga menjadi afirmasi, dan hanya tampil di akun Anda.", "Tentukan Berapa kali: ikuti angka yang bertanda saran, pilih angka lain, atau tulis sendiri sampai 100x. Saran afirmasi: 10x saat bangun pagi dan 10x sebelum tidur.", "Pilih permainan: Lompat, Potong buah, Panah balon, Tangkap bintang, atau Balon terbang. Contohnya langsung bergerak di atas pilihan. Pilih level Santai, Cepat, atau Kilat, lalu tekan Mulai main.", "Pilih cara main: Suara atau Ketuk tasbih (mode afirmasi saja: Ketuk bulatan). Cara main diingat di HP ini dan bisa diganti saat bermain.", "Mode Suara: izinkan mikrofon, lalu ucapkan kalimatnya. Boleh terus tanpa jeda. Saat HP mendengar suaramu, muncul gelombang suara di dekat avatar; begitu katanya dikenali (mis. setiap kata Subhanallah), avatar langsung bergerak. Setiap ucapan, avatar melompat, buah terbelah, bintang mengenai sasaran, bintang jatuh ke keranjang, atau balon bertambah dan avatar terbang lebih tinggi. Angka dan garis kemajuan di atas ikut bertambah.", "Mode Ketuk tasbih: ucapkan pelan atau dalam hati, lalu ketuk lingkaran tasbih setiap selesai satu kali. Bulatannya berputar satu butir, HP bergetar, dan avatar ikut bermain. Cocok di tempat ramai, saat mikrofon tidak bisa dipakai (mis. iPhone), atau saat ingin pelan.", "Diam sebentar tidak apa-apa: permainan menunggu dan avatar menyemangati. Tidak ada kalah.", "Tiap pagi dan sore, saat membuka aplikasi, muncul pengingat kecil Ikhtiar Langit. Kalau sudah berdzikir, berdoa, atau main di pagi atau sore itu, pengingat tidak muncul lagi.", "Selesai: dzikir ditutup senja yang tenang, doa mendapat piala, afirmasi dirayakan dengan bintang. Amalan Baik tercatat, +2 poin (3 kali pertama tiap hari), dan +1 gizi untuk Teman Tumbuh."],
    tip: "Suara tidak direkam dan tidak dikirim ke server EClub; pengenalan suara memakai fitur bawaan HP/browser. Untuk dzikir, kata kuncinya dikenali (Subhanallah, Alhamdulillah, Akbar, Astaghfirullah, Laa ilaaha illallah, Shalawat); kalau ejaannya tidak dikenali tetap dihitung, karena bacaan Arab tidak dinilai. Cara main Suara dan Ketuk tasbih ada di semua paket yang bisa bermain. Akun Gratis bisa melihat semua pilihan; bermain khusus Plus ke atas. Plus: semua dzikir, doa, afirmasi, permainan, level, dan Laporan Amalan 7 hari. Pro AI: afirmasi pribadi dari mimpi & tugas (1 kredit).",
    kw: "doa dzikir zikir afirmasi non muslim umum keyakinan piala balon orang tua amalan baik subhanallah alhamdulillah allahu akbar istighfar shalawat tasbih digital ketuk tap hitung counter 33 suara mikrofon ucap tidak responsif lambat jeda lompat potong buah panah bintang game main level ayat tenang",
  },
  {
    id: "diary", section: "mulai", title: "Diary (buku harian rahasia)", plan: "mix", href: "/diary",
    summary: "Tempat bebas bercerita dan melepas isi hati. Hanya Anda yang bisa membaca, dan bisa dikunci PIN.",
    steps: ["Buka Menu › Diary (di bagian 5 · Evaluasi, dekat Jurnal Syukur), baris Diary di dalam tombol Syukur di Hari ini, atau tombol bulat emas di atas tombol + di Linimasa.", "Tekan Tulis catatan. Isi judul (boleh kosong), pilih suasana hati, lalu tulis sebebasnya. Hari, tanggal, dan jam terisi otomatis dan bisa diubah.", "Pilih desain kertas di bawah tulisan: Bergaris & Polos (semua akun), Titik-titik, Kotak-kotak, Kertas lawas, Pastel, dan Malam (Plus).", "Tekan Simpan catatan. Catatan pertama setiap hari memberi +2 poin Teman Tumbuh dan ikut menghitung hari terisi.", "Ketuk catatan untuk membaca, Ubah, atau Hapus (ada konfirmasi).", "Kunci: tekan ikon ⚙️ › buat PIN 4-8 angka. Diary terbuka 15 menit setelah PIN dimasukkan, lalu terkunci lagi. Tekan Kunci untuk mengunci saat itu juga.", "Lanjutkan dari catatan: Jadikan rencana besok (semua akun), Simpan ke Jurnal Syukur & Bagikan ke Linimasa (Plus), Ceritakan ke AI atau AI susun jadi rencana (Pro AI)."],
    tip: "Diary tidak pernah tampil di Linimasa atau ke orang lain, kecuali Anda sendiri menekan Bagikan. Saat terkunci, isi catatan tidak dikirim dari server sama sekali. 5x salah PIN = tunggu 5 menit. Lupa PIN: keluar lalu masuk lagi ke akun, lalu dalam 10 menit buat PIN baru di Pengaturan Diary tanpa PIN lama. Gratis: 20 catatan per bulan. Plus: tanpa batas, semua kertas, cari, sematkan, dan Kilas Balik (catatan seminggu, sebulan, setahun lalu; Hari ini ikut mengingatkan tanpa menampilkan isinya). Cerita ke Tumbu yang panjang bisa dilanjutkan di Diary.",
    kw: "diary buku harian catatan notes curhat keluh kesah perasaan rahasia kunci pin sandi password kertas bergaris polos titik kotak lawas pastel malam tanggal jam edit hapus suasana hati mood kilas balik sematkan lupa pin",
  },
  {
    id: "halaman-kreatif", section: "mulai", title: "Halaman Kreatif (jurnal gambar di Diary)", plan: "mix", href: "/diary",
    summary: "Jurnal bebas seperti di buku: tulis, gambar, tempel stiker, selotip hias, potongan kertas, dan foto. Tersimpan rahasia di Diary.",
    steps: ["Buka Diary, tekan Halaman kreatif.", "Awalnya kertas hanya bisa digeser (halaman tetap bisa digulir). Pilih alat di bawah halaman: Pulpen, Spidol, Stabilo, Crayon, Kuas, atau Hapus (menghapus satu coretan yang disentuh). Kertas langsung terbuka layar penuh.", "Di layar penuh: cubit dengan 2 jari untuk memperbesar & menggeser kertas (atau tombol - / + di atas). Tombol pena bulat di kanan bawah = ganti alat, warna, ketebalan & tempelan. Tombol centang di sebelahnya = selesai menggambar.", "Tekan Tempel & tulis untuk menambah Stiker, Tulisan (tulisan tangan atau huruf biasa), Selotip hias, Potongan kertas, atau Foto.", "Untuk memindah tempelan: pilih alat Pindah (ikon panah 4 arah), sentuh tempelannya lalu geser. Tombol bulat di pojok = putar & perbesar. Ada juga Hapus, Gandakan, Paling depan/belakang, dan Pakai warna ini.", "Ganti kertas lewat tombol Kertas. Salah coret? Tekan tombol panah urungkan.", "Tekan Simpan. Halaman masuk daftar Diary dengan gambar kecilnya, dan memberi +2 poin Teman Tumbuh (sekali sehari bersama catatan Diary).", "Buka halamannya untuk Ubah, Unduh gambar, Bagikan ke Linimasa (teman dekat) atau Komunitas (semua member), dan Jadikan rencana."],
    tip: "Gratis: 3 halaman/bulan, kertas Bergaris & Polos, Pulpen, Spidol, Penghapus, 12 warna, 3 ketebalan, stiker Dasar, tulisan; unduhan memakai tanda kecil EClub. Plus: tanpa batas, Stabilo, Crayon, Kuas, 36 warna + warna bebas, tebal bebas, semua stiker, selotip hias, potongan kertas, foto (maks 4 per halaman), bagikan, unduh tanpa tanda. Pro AI: AI baca tulisan tangan jadi teks dan kata penyemangat untuk stiker (1 kredit). Halaman tetap rahasia; yang dibagikan hanya salinan gambar saat Anda menekan Bagikan. Backup Excel menyimpan tulisannya saja, simpan gambarnya lewat Unduh gambar.",
    kw: "jurnal kreatif journaling bullet journal gambar menggambar coret kanvas spidol stabilo crayon krayon kuas cat air warna tebal stiker sticker selotip washi tape potongan kertas scrapbook kolase foto tempel tulisan tangan unduh bagikan linimasa komunitas",
  },
  {
    id: "toko-avatar", section: "mulai", title: "Toko Avatar & kartu emas Jumat", plan: "mix", href: "/avatar/toko",
    summary: "Tukar poin dengan topi, baju, gerakan, dan barang lucu Teman Tumbuh. Poin dan barang koleksi hanya untuk main di EClub, tidak bisa diuangkan. Setiap Jumat ada kartu emas ajak teman.",
    steps: ["Buka Taman Tumbuh, tekan ikon tas belanja (atau tekan angka poin di kartu Misi).", "Tekan barang untuk mencoba di avatar. Semua akun bisa mencoba.", "Plus: tekan Tukar. Poin berkurang, barang langsung dipakai dan jadi milik Anda selamanya.", "Ketuk gambar barang untuk memperbesar dan melihat detailnya. Tekan Pakai / Lepas untuk mengganti gaya. Bisa dipakai sekaligus tanpa tumpang tindih: 1 kepala, 1 wajah, 1 baju, 1 barang bawaan.", "Baju: koko, hoodie, batik, jersey merah, jersey Merah Putih, jas pengusaha. Gerakan: Pantul-pantul, Jalan mundur, Putar gasing, Pose juara. Gerakan cukup ditukar sekali, tombolnya muncul di Taman Tumbuh.", "Koleksi: setiap barang punya kelangkaan (Biasa, Langka, Epik, Legenda). Edisi terbatas bernomor dan hanya tersedia pada tanggal tertentu. Lengkapi satu set di Album koleksi untuk bonus poin.", "Hadiahkan (Plus): tekan Hadiahkan ke teman, ketik username teman. Barang pindah setelah teman menekan Terima. Menerima hadiah boleh semua akun.", "Tukar Koleksi (Plus): dari Toko tekan Tukar Koleksi. Pilih barangmu, tulis 10–5.000 poin, tekan Tawarkan. Saat ditukar member lain, Anda menerima 90% poinnya. Tukar dengan barang member lain lewat tombol Tukar. Semua akun bisa melihat. Semuanya memakai poin, tanpa rupiah.", "Jumat: kartu emas muncul di Hari ini. Bagikan link ke WhatsApp. Member Plus mendapat komisi dari teman yang upgrade."],
    tip: "Menukar poin tidak menurunkan level, karena level dihitung dari semua poin yang pernah terkumpul. Poin tidak bisa dibeli dengan uang dan tidak bisa diuangkan.",
    kw: "baju jersey batik koko hoodie jas gerakan perbesar zoom tukar koleksi tawarkan pasar jual beli dagang member koleksi album set edisi terbatas langka epik legenda hadiah kirim username terima toko avatar belanja poin topi peci mahkota kacamata piala celengan aksesori jumat kartu emas ajak teman komisi",
  },
  {
    id: "lencana-juara", section: "mulai", title: "Lencana, Kartu Pekan Ini & Papan Juara", plan: "free", href: "/dashboard#lencana",
    summary: "16 lencana prestasi, ringkasan 7 hari yang bisa dibagikan, dan papan juara mingguan bagi yang mau ikut.",
    steps: ["Buka Taman Tumbuh, gulir ke Lencana. Lencana berikutnya dan caranya tertulis di bawahnya.", "Kartu Pekan Ini: ringkasan 7 hari terakhir (rencana, kebiasaan, syukur, lapor uang, poin). Tekan Bagikan untuk mengirim gambarnya ke WhatsApp atau status.", "Setiap Minggu, Hari ini mengingatkan Kartu Pekan Ini sudah jadi.", "Papan Juara: buka dari Lencana › Papan Juara pekan ini. Nyalakan Ikut Papan Juara bila mau tampil. Yang tampil hanya nama depan + inisial dan avatar."],
    tip: "Papan Juara tidak wajib. Bawaannya tidak ikut, dan bisa keluar kapan saja.",
    kw: "lencana badge prestasi kartu pekan ini wrapped ringkasan mingguan bagikan papan juara peringkat leaderboard",
  },
  {
    id: "musim-tahunan", section: "mulai", title: "Musim", plan: "mix", href: "/dashboard#musim",
    summary: "Setiap 3 bulan ada Musim baru dengan hadiah poin.",
    steps: ["Buka Taman Tumbuh, gulir ke kartu Musim (Musim Tanam Jan–Mar, Tumbuh Apr–Jun, Berbunga Jul–Sep, Panen Okt–Des).", "Capai 3 target musim: 45 hari terisi, 15 hari lengkap (4 laporan), dan 20 peti misi dibuka.", "Tekan Ambil di jalur biasa (+100 poin, semua akun). Member Plus juga mengambil jalur emas (+150 poin)."],
    tip: "Hadiah Musim menambah poin belanja, bukan level. Musim berganti otomatis tiap 3 bulan.",
    kw: "musim tanam tumbuh berbunga panen hadiah poin jalur emas season",
  },
  {
    id: "kartu-karakter", section: "mulai", title: "Kartu Karakter", plan: "mix", href: "/dashboard#karakter",
    summary: "Semua hasil tes Anda dalam satu kartu di Taman Tumbuh: jenis karakter, bakat bawaan, kekuatan usaha, keseimbangan hidup, dan wilayah.",
    steps: ["Buka Taman Tumbuh, geser kartu avatar ke kiri/kanan (atau ketuk avatar / tulisan Karaktermu). Kartu membalik dan menampilkan Kartu Karakter. Geser lagi atau tekan Balik untuk kembali.", "Jenis karakter dari People Style (Plus).", "Bakat bawaan dari Talent Type (Plus).", "Kekuatan usaha dari Business Skills (Plus).", "Keseimbangan hidup dari Life Balance (Plus).", "Wilayah dari Growth Stage (Gratis).", "Slot kosong? Tekan untuk mengisi tesnya. Setelah 3 bulan muncul tanda Waktunya tes ulang."],
    tip: "Statistik 30 hari (rencana selesai, hari konsisten) sekarang ada di Evaluasi › Progres 30 hari.",
    kw: "kartu karakter tes talent type people style gaya diri 8 wheel wheel of life cek posisi statistik my progress tes ulang",
  },
  {
    id: "misi-poin", section: "mulai", title: "Misi harian, poin, level & perisai", plan: "mix", href: "/dashboard#misi",
    summary: "Setiap hari ada 3 misi kecil di Taman. Ambil poinnya, buka peti, naik level.",
    steps: ["Buka Taman, gulir ke kartu Misi hari ini di bawah Tahap saya (muncul setelah setup awal selesai). Sedang menjalani tantangan? Misi diam dulu supaya fokus, dan hadiahnya muncul sebagai satu tombol Ambil.", "Misi beres? Tekan Ambil +5. Ketiganya beres: tekan Buka peti +10.", "Poin juga datang sendiri dari laporan harian: 4 poin per jenis laporan (tugas, kebiasaan, syukur, uang) dan +8 kalau keempatnya lengkap. Tugas ikut terisi dari ACC, jualan, dan produksi. Kebiasaan ikut terisi dari tantangan dan ibadah di Ikhtiar Langit. Belajar dan langkah mimpi memberi camilan yang poinnya diambil saat menyuapi di Taman Tumbuh. Poin sengaja tidak mudah didapat, supaya barang di Toko terasa berharga.", "Level naik dari Tunas, Bibit Tangguh, Pohon Muda, Pohon Rindang, sampai Pohon Berbuah. Lihat di kartu avatar di Taman Tumbuh.", "Perisai api: setiap minggu mencapai 5 dari 7 hari, dapat 1 perisai (maks 3). Kalau bolos melebihi 2 hari libur seminggu, perisai terpakai otomatis dan api tidak padam.", "Plus: Layar Mulai Hari menyapa setiap pagi dengan tema hari itu dan hadiah kejutan 2 sampai 10 poin. Bisa dimatikan di Profil."],
    tip: "Misi berganti setiap hari dengan pola tetap. Sabtu dan Minggu ada misi Isi 4 laporan lengkap. Poin bisa dibelanjakan di Toko Avatar.",
    kw: "misi poin level perisai api semangat peti hadiah game layar mulai hari pagi kejutan streak",
  },
  {
    id: "ulang-tahun", section: "mulai", title: "Hadiah ulang tahun", plan: "free", href: "/today",
    summary: "Di hari ulang tahun, EClub mengirim ucapan dan kode diskon pribadi untuk paket tahunan.",
    steps: ["Pastikan tanggal lahir dan nomor WhatsApp terisi di Profil › Data diri.", "Pagi hari ulang tahun (07.00 WIB), ucapan dan kode ULTAH-xxxxxx dikirim lewat WhatsApp.", "Di Hari ini muncul kartu ulang tahun: harga coret Plus dan Pro AI tahunan, kode yang bisa disalin, dan hitung mundur masa berlaku.", "Teman Tumbuh memakai topi pesta selama masa hadiah.", "Cara pakai: pilih Plus atau Pro AI tahunan, lalu tempel kode di kolom kupon sebelum membayar."],
    tip: "Kode ulang tahun memberi diskon tambahan di atas diskon kupon, hanya untuk pemiliknya, dan berlaku beberapa hari sejak hari ulang tahun (diatur admin).",
    kw: "ulang tahun ultah birthday hadiah kode diskon kupon tahunan topi",
  },
  // ---------- Mimpi ----------
  {
    id: "tulis-mimpi", section: "mimpi", title: "Tulis mimpi Anda", plan: "mix", href: "/goals",
    summary: "Mimpi jadi angka, tanggal, dan langkah jelas. EClub menghitung tabungan per bulan dan per hari.",
    steps: ["Buka Mimpi, tekan + Mimpi baru.", "Pilih satu gambar yang paling dekat dengan keinginan Anda (umroh, usaha, rumah, pendidikan anak, bebas utang, dan lainnya) atau Tulis mimpi sendiri.", "Ubah judul & alasan bila perlu. 3 langkah kecil (rencana aksi) sudah terisi; ganti, hapus, atau ketuk Ide langkah.", "Dana & tanggal boleh dilewati, isi nanti. Simpan.", "Di halaman mimpi, tekan Kerjakan hari ini pada langkah supaya masuk Hari ini."],
    tip: "Gratis: 1 mimpi + contoh mimpi & ide langkah. Plus: mimpi tanpa batas. Pro AI: tombol Susun langkah dengan AI di halaman mimpi.",
    kw: "dream goal cita cita impian target tujuan tabungan contoh template bingung action plan rencana aksi langkah",
  },
  {
    id: "gambar-mimpi", section: "mimpi", title: "Gambar mimpi: gambar bergerak atau foto sendiri", plan: "mix", href: "/dashboard#mimpi",
    summary: "Mimpi Anda tampil sebagai gambar besar di Taman dan foto kecil di Hari ini. Setiap langkah kecil membuat gambarnya makin terang.",
    steps: ["Gambarnya terpilih sendiri sesuai mimpi Anda. Ada 12 gambar bergerak, misalnya Tanah Suci, rumah, usaha, liburan, dan wisuda.", "Mau ganti? Buka Taman, tekan ikon kamera di gambar mimpi, lalu pilih gambar lain.", "Mau memakai foto sendiri, misalnya foto orang tua atau rumah impian? Tekan Pakai foto sendiri, atur posisinya, lalu simpan.", "Awalnya gambar masih redup seperti fajar. Saat langkah selesai, uang disisihkan, atau Anda bergerak di hari baru, matahari naik dan warnanya makin cerah.", "Terlewat beberapa hari? Gambarnya tidak menjadi gelap lagi. Lanjutkan kapan saja."],
    tip: "Foto dikecilkan di HP sebelum dikirim, jadi ringan dan hemat kuota. Hanya Anda yang bisa melihatnya, juga di Mimpi Bersama. Foto dan pilihan gambar ikut Backup & Restore. Gratis: 1 mimpi dengan semua gambar dan foto sendiri. Plus: setiap mimpi punya gambarnya sendiri.",
    kw: "foto upload unggah gambar visual vision board animasi bergerak ganti latar mimpi kamera redup terang cerah",
  },
  {
    id: "mimpi-bersama", section: "mimpi", title: "Mimpi Bersama (bareng teman)", plan: "mix", href: "/goals",
    summary: "Wujudkan mimpi bareng teman atau keluarga: liburan, umrah, kado patungan. Tiap orang catat setorannya sendiri.",
    steps: ["Buka mimpi Anda, lihat kartu Mimpi bersama.", "Tulis @username teman, tekan Ajak. Bisa lebih dari satu orang.", "Teman membuka lonceng atau menu Mimpi, lalu tekan Terima.", "Masing-masing tekan Catat setoran: isi nominal, pilih kantong sendiri atau tulis di mana uangnya (mis. BCA, celengan).", "Lihat siapa sudah menabung berapa, saran patungan per orang per bulan, dan centang langkah bersama."],
    tip: "Gratis: bisa diajak & ikut menabung. Plus: mengajak sampai 10 teman per mimpi. Pro AI: tanpa batas + Saran patungan AI. Setoran yang memakai kantong sendiri ikut ditandai 🐷 di Keuangan. Salah catat? Pilih Ambil kembali. Pemilik bisa mengeluarkan anggota; anggota bisa keluar sendiri (setorannya tetap tercatat).",
    kw: "mimpi bersama patungan teman keluarga liburan umrah kolaborasi ajak nabung bareng",
  },
  {
    id: "my-life", section: "mimpi", title: "My Life: dokumen hidup", plan: "free", href: "/my-life",
    summary: "Satu halaman berisi definisi sukses, nilai, visi 10 tahun, dan prioritas.",
    steps: ["Buka Menu › My Life, tekan Ubah.", "Tulis definisi sukses versi Anda.", "Pilih 5 nilai hidup, tulis visi dan 3 prioritas.", "Tekan Cetak / PDF bila ingin ditempel."],
    kw: "visi misi nilai hidup definisi sukses prioritas",
  },
  {
    id: "peta-income", section: "keuangan", title: "Peta Income", plan: "mix", href: "/income",
    summary: "Uang Anda datang dari mana, berapa sisanya, dan kurang berapa untuk mimpi. Terisi sendiri dari catatan Keuangan.",
    steps: ["Buka Keuangan › Peta Income.", "Angkanya sudah terisi dari uang masuk dan keluar Pribadi yang Anda catat. Uang usaha baru dihitung saat diambil sebagai gaji diri.", "Pilih jenis tiap sumber uang sekali saja: Active (dari tenaga sendiri), Massive (usaha atau sampingan), Passive (uang yang bekerja).", "Kurang untuk mimpi? Tekan Buat target, angkanya langsung terisi di Target.", "Belanja, Ditabung, dan Sisa menunjukkan uangnya dipakai untuk apa. Sisa = uang masuk dikurangi belanja dan tabungan.", "Belum rajin mencatat? Buka Taksiran dan isi perkiraannya."],
    tip: "Gratis: peta bulan ini. Plus: perkembangan 6 bulan dan 9 ide penghasilan yang cocok. Pro AI: tekan Jelaskan peta saya.",
    kw: "penghasilan pendapatan gaji income pengeluaran passive active massive sumber uang",
  },
  {
    id: "potensi-diri", section: "mimpi", title: "Potensi Diri", plan: "mix", href: "/potensi",
    summary: "Kenali bekal Anda: minat, bakat, kekuatan, kelemahan, dan aset.",
    steps: ["Buka Menu › Potensi Diri.", "Pilih minat, hobi, bakat & passion.", "Isi Personal SWOT, EClub menyusun strateginya.", "Isi Peta Aset: uang, relasi, keahlian, barang."],
    kw: "swot bakat minat hobi passion aset kekuatan",
  },
  {
    id: "target-harian", section: "mimpi", title: "Target: jualan & uang masuk", plan: "mix", href: "/target",
    summary: "Mimpi besar dipecah jadi angka kecil: jual berapa per hari, atau uang masuk berapa per bulan.",
    steps: ["Buka Menu › Target, lalu tekan Buat target.", "Berjualan? Pilih Jualan, pilih mimpi dan produknya. EClub menghitung berapa yang perlu dijual per hari.", "Tidak berjualan? Pilih Uang masuk, tulis angkanya per bulan, lalu pilih uang mana yang dihitung.", "Tekan Simpan target. Progresnya tampil di Hari ini, di Bisnisku, dan di halaman mimpinya, terisi sendiri dari Kasir dan catatan Keuangan.", "Target jualan mulai lagi setiap hari. Target uang dihitung dari tanggal 1 sampai akhir bulan.", "Mengelola usaha orang lain? Produknya tidak disarankan, karena hasilnya bukan uang Anda. Pilih Uang masuk, lalu hitung gaji atau bagian yang Anda terima. Tandai usahanya di Bisnisku › Bisnis terhubung › Saya hanya mengelola.", "Mau mengganti atau berhenti? Tekan Ubah atau Hentikan di halaman Target.", "Sudah punya target? Lihat Cara menjalaninya di bawahnya. Tantangan, Aktivitas, atau Acara yang dimulai dari sana langsung tersambung ke mimpi targetnya.", "Butuh ide? Buka Ide penghasilan di halaman yang sama. Isian Rencana Income yang lama ada di sini.", "Plus: centang Buat tugas otomatis setiap hari, lalu pilih Aktivitas usaha."],
    tip: "Gratis: 1 target. Plus: beberapa target, dan perbandingan dengan bulan lalu.",
    kw: "target jualan penjualan per hari omzet tugas otomatis kasir rencana income sampingan uang masuk bulanan ide penghasilan usaha orang lain hanya mengelola pengelola bukan pemilik",
  },
  {
    id: "mimpi-setiap-hari", section: "mimpi", title: "Mimpi setiap hari: satu langkah kecil", plan: "mix", href: "/today#mimpi",
    summary: "Di tengah kesibukan, mimpi tetap maju lewat satu langkah kecil sehari dan uang yang disisihkan sedikit-sedikit.",
    steps: ["Buka Hari ini. Di bawah 8 tombol fitur ada foto kecil mimpi utama dengan satu langkahnya. Punya beberapa mimpi? Tekan Semua mimpi, semuanya terbuka ke bawah lengkap dengan tombol cepatnya. Mimpi utama dipilih di halaman mimpi itu.", "Tekan Kerjakan, langkahnya masuk ke daftar hari ini. Terasa berat atau ingin yang lain? Tekan Ubah, lalu pilih sebagian kecilnya saja.", "Setelah dikerjakan, centang. Langkah di halaman Mimpi ikut tercentang, tidak perlu dua kali.", "Tekan Sisihkan, lalu pilih jumlahnya. Uangnya tetap di kantong yang sama, hanya ditandai untuk mimpi.", "Setelah mencatat uang masuk pribadi, EClub menawarkan menyisihkan sebagian. Boleh dilewati.", "Plus: nyalakan pengingat di halaman mimpi dan pilih waktunya: pagi, siang, sore, atau malam."],
    tip: "Belum tahu mimpinya? Buka Mimpi, lalu jawab 3 pertanyaan. Terlewat sehari tidak menghapus apa pun. Gratis: langkah harian, sisihkan uang, dan jejak 7 hari. Plus: pengingat di HP dan jejak 30 hari. Pro AI: langkahnya bisa disusun AI.",
    kw: "mimpi utama langkah kecil harian sibuk bingung belum tahu mimpi menabung sedikit sisihkan uang pengingat waktu luang jejak rutin",
  },
  {
    id: "mimpi-ke-hari-ini", section: "mimpi", title: "Dari mimpi sampai Hari ini: semuanya tersambung", plan: "mix", href: "/kenalan",
    summary: "Mimpi, Peta Income, Target, Rapor Mingguan, dan Hari ini adalah satu alur. Isi di satu tempat, yang lain ikut terisi.",
    steps: ["Mimpi: tulis apa yang diinginkan, dananya, dan tanggalnya.", "Keuangan: catat uang masuk dan keluar seperti biasa. Ini satu-satunya yang perlu rutin diisi.", "Peta Income: membaca catatan itu, lalu menunjukkan sisa uang dan kurang berapa untuk mimpi.", "Target: ubah kekurangannya jadi angka kecil. Progresnya naik sendiri dari Keuangan dan Kasir.", "Cara menjalaninya: di bawah target ada Tantangan & Kebiasaan (setiap hari), Aktivitas (pekerjaan dan tugasnya), Acara (yang ada tanggalnya), dan Ikhtiar Langit (doanya, sesuai keyakinan Anda). Pilih yang cocok saja.", "Rapor Mingguan: setiap Minggu lihat hasilnya, lalu pilih satu fokus.", "Hari ini: fokus dan target tampil di kartu Arah saya. Tekan Jadikan rencana hari ini untuk mulai."],
    tip: "Belum sempat menulis mimpi? Tidak apa-apa. Mulai dari mencatat uang atau tugas dulu, bagian lain bisa menyusul. Bingung dengan satu bagian? Ketuk tanda tanya di samping judulnya.",
    kw: "action plan rencana aksi cara mencapai tantangan aktivitas acara ikhtiar alur hubungan tersambung terhubung benang merah bedanya peta income target rapor evaluasi arah minggu ini mulai dari mana",
  },
  {
    id: "rutinitas", section: "mimpi", title: "Aktivitas & kebiasaan tetap", plan: "mix", href: "/tantangan",
    summary: "Tulis aktivitas yang Anda jalani (usaha, kerja, kuliah) dan kebiasaan tetap, hubungkan ke mimpi, lalu centang di Hari ini.",
    steps: ["Kebiasaan tetap ada di menu Tantangan & Kebiasaan. Bedanya: tantangan ada batas harinya, kebiasaan tetap tidak ada batasnya.", "Tekan Tambah kebiasaan tetap, misal Olahraga 15 menit, dan pilih mimpi yang didukung. Atau selesaikan satu tantangan, lalu tekan Jadikan kebiasaan tetap.", "Centang di Hari ini (tombol Kebiasaan) atau langsung di menu Tantangan & Kebiasaan.", "Ingin lebih serius? Tekan Jadikan tantangan pada kebiasaannya. Riwayat centangnya diteruskan.", "Ketuk ikon pensil untuk mengganti nama, ikon, atau mimpinya. Ikon arsip = berhenti memantau (riwayat centang tetap tersimpan).", "Aktivitas sendiri (misal Usaha katering): buka menu Aktivitas, lalu tab Kelola. Rencana baru di Hari ini bisa dipilih \"Bagian dari\" aktivitas tersebut."],
    tip: "Aktivitas sendiri gratis dan juga muncul di menu Aktivitas. Gratis: 2 kebiasaan tetap, tantangan yang berjalan tidak dihitung (mau ganti? arsipkan satu dulu). Plus: tanpa batas.",
    kw: "habit kebiasaan rutin pekerjaan harian aktivitas sendiri bagian dari ubah edit ganti hapus arsip tambah",
  },
  // ---------- Harian ----------
  {
    id: "hari-ini", section: "harian", title: "Hari ini: rencana & Laporan Harian", plan: "mix", href: "/today",
    summary: "Halaman yang paling sering dibuka: rencana, tugas tim, kebiasaan, acara, dan pengingat keuangan di satu tempat.",
    steps: ["Tekan tombol bulat emas Hari ini.", "Tulis kabar Anda, misalnya \"Syukur jualan laris, sudah olahraga pagi, bensin 30rb, besok mau ke supplier\". EClub menyarankan isian syukur, kebiasaan, rencana, dan catatan uang. Pilih yang benar, lalu Simpan.", "4 tombol harian: Uang, Kebiasaan, Syukur, dan Tugas. Ketuk satu, isinya langsung muncul di bawahnya. Angkanya sama dengan makanan Teman Tumbuh di Taman, dan yang selesai bertanda Beres. Tidak ada uang masuk atau keluar? Ketuk Uang, lalu Tidak ada uang hari ini.", "Geser kartunya ke samping untuk rekap cepat: Pekan ini (angka 7 hari terakhir), Keuangan, Aktivitas, Ikhtiar, Bisnis, dan Hasil tes. Bisa juga dengan mengetuk nama kartunya.", "Mau mengganti isinya (Plus dan Pro AI)? Tekan tombol pengatur di ujung kanan nama kartu. Pakai panah untuk mengurutkan, tanda silang untuk melepas, dan pilih kartu lain di bawahnya, paling banyak 10.", "\"N hal butuh perhatianmu\": ACC, tugas tim, tagihan, pesanan, dan pengumuman dikumpulkan jadi satu, di bagian bawah kartu Sekarang ngapain?. Tekan untuk membuka. Tiap hal diberi label kuning 👉 yang menyebut keputusan yang perlu diambil (mis. Setujui atau Kembalikan). Satu hal hanya muncul sekali, dan hilang setelah diputuskan.", "Di dalam tombol Tugas: daftarnya urut Terlewat, Hari ini, lalu Akan datang, dan setiap tugas menampilkan deadline-nya. Centang yang selesai. Mau mengubah deadline, memindahkan, atau tidak jadi? Tekan titik tiga (⋯) di sampingnya.", "Di dalam tombol Kebiasaan: kebiasaan tetap dan Tantangan. Di dalam tombol Syukur: 3 hal yang disyukuri dan Diary.", "Fitur: 7 tombol pilihan Anda dan tombol Menu untuk semua fitur. Mau menukar tombolnya? Tekan Ganti, lepas satu yang bercentang, pilih penggantinya, lalu Simpan.", "Di bawahnya: foto kecil mimpi dengan tombol Kerjakan dan Sisihkan, lalu Sekarang ngapain? yang menunjukkan satu hal terpenting saat ini.", "Daftar kebiasaan, tugas, dan syukur hari ini langsung terlihat di bawahnya. Ketuk untuk mencentang. Tekan Lihat semua untuk daftar lengkap dengan pilihan lanjut besok dan lainnya.", "Pro AI: Pengingat cerdas tampil di bagian atas.", "Kartu emas Ikhtiar Langit memuat Amalanku dan bacaan Al-Qur'an Anda.", "Bingung dengan satu bagian? Ketuk tanda tanya di samping judulnya. Ini berlaku di semua halaman."],
    tip: "Gratis: 3 rencana baru per hari (kebiasaan dan tugas tim tidak dihitung), dan kartu geser dengan susunan tetap. Jam 19.00 EClub mengingatkan yang belum selesai.",
    kw: "kartu geser atur kartu rekap pekan ini statistik hasil tes ganti tombol fitur ubah ikon menu atur tombol tambah rencana buat rencana todo to do list tugas harian centang checklist plan terlewat akan datang deadline",
  },
  {
    id: "panduan-hari", section: "harian", title: "Panduan hari: sekarang ngapain?", plan: "mix", href: "/panduan-hari",
    summary: "Bingung harus mulai dari mana? EClub menunjukkan satu hal saja. Hari dibagi 4 bagian, tanpa jadwal jam per jam.",
    steps: ["Buka Hari ini, lihat kartu Sekarang ngapain?. Di sana ada satu hal dan alasannya.", "Tekan Mulai fokus untuk mengerjakannya dengan pomodoro, Selesai bila sudah beres, atau Yang lain dulu untuk melihat pilihan berikutnya.", "Tekan Panduan hari untuk melihat satu hari penuh: Pagi, Kerja fokus, Urusan tim, dan Malam. Belum punya tim? Bagian ketiga bernama Siang dan sore.", "Pilih 1 sampai 3 hal penting hari ini dengan menekan bintangnya. Usahakan satu di antaranya untuk mimpi. Yang dipilih didahulukan.", "Isinya diambil dari rencana, tugas, acara, event, mentoring, shift, tagihan, pengingat, dan kebiasaan yang sudah ada. Centang di satu tempat, yang lain ikut tercentang.", "Malam hari EClub tidak mendorong pekerjaan lagi. Yang disarankan: catat uang, bersyukur, lalu istirahat.", "Tekan Istirahat: sisa tugas bisa dipindah ke besok, lalu Teman Tumbuh tidur dan agenda besok tampil. Lewat tengah malam, istirahat disarankan paling dulu."],
    tip: "Gratis: Sekarang ngapain?, 4 bagian hari, dan memilih hal penting. Plus: atur sendiri jam mulai tiap bagian. Pro AI: AI mengusulkan yang terpenting hari ini dan membaca kapan Anda paling fokus.",
    kw: "bingung harus ngapain mulai dari mana jadwal harian timeline prioritas penting urutan kerja pagi siang malam atur jam rencana hari fokus",
  },
  {
    id: "pomodoro", section: "harian", title: "Pomodoro dengan musik fokus", plan: "mix", href: "/fokus",
    summary: "Kerja fokus sebentar, lalu istirahat sebentar. Pilih 25 menit dengan istirahat 5, atau 50 menit dengan istirahat 10. Bisa dijalankan sendiri, tanpa memilih pekerjaan dulu.",
    steps: ["Tekan Mulai fokus di kartu Sekarang ngapain?, di halaman tugas, di Shift saya, atau buka Menu › Pomodoro.", "Pilih lamanya dan musiknya: hujan, lofi, gamelan, popdut, up-beat, ombak, hutan, link YouTube, atau tanpa musik.", "Pilih Fokus penuh (hanya timer besar) atau Semi fokus (Hari ini, Aktivitas, Keuangan, Kasir, dan Shift tetap bisa dibuka).", "Tekan Mulai pomodoro. Layar berubah jadi timer besar. Tombol Selesai bertanya dulu sebelum mengakhiri.", "Bunyi mulai dan bunyi istirahat berbeda, jadi tidak perlu melihat layar.", "Dari tugas Aktivitas, timer kerja ikut menyala. Setiap siklus tercatat: siklus ke berapa, mengerjakan apa, dan jam berapa.", "Pemimpin tim melihatnya di rincian shift dan laporan Aktivitas.", "Mau dihubungkan? Di Menu › Pomodoro pilih dari daftar hari ini, atau tekan Mulai fokus di langkah mimpi dan titik tiga (⋯) di rencana. Total waktu fokus muncul di Rapor Mingguan."],
    tip: "Musiknya dibuat oleh aplikasi sendiri, jadi bebas hak cipta dan tidak memakai kuota. Biarkan EClub terbuka, karena beberapa HP menghentikan suara saat layar terkunci. HP tidak benar-benar terkunci. Spotify atau aplikasi musik lain: putar di sana, lalu pilih Tanpa musik. Gratis: 25/5, fokus penuh, suara hujan, serta satu lagu lofi, gamelan, dan popdut. Plus: 50/10, semi fokus, semua playlist, dan link YouTube. Anggota tim akun Gratis juga mendapatkannya saat shift atau mengerjakan tugas milik akun Plus.",
    kw: "pomodoro fokus timer 25 5 50 10 istirahat musik lofi gamelan popdut dangdut youtube spotify layar penuh semi fokus kunci hp hujan ombak hutan upbeat suara alam siklus konsentrasi belajar laporan shift",
  },
  {
    id: "pengingat", section: "harian", title: "Pengingat: langganan, pajak & dokumen", plan: "mix", href: "/pengingat",
    summary: "Catat sekali hal yang punya jatuh tempo, lalu EClub yang mengingat.",
    steps: ["Buka menu Pengingat, tekan Tambah pengingat.", "Pilih contoh (internet, listrik, BPJS, pajak kendaraan, SIM, sewa, domain, dan lainnya) atau tulis sendiri.", "Isi tanggal jatuh tempo dan pilih ulangannya. Nominal boleh kosong.", "Plus: pilih diingatkan sejak kapan (H-30 sampai hari H), jamnya, ulangan custom, dan kategori sendiri.", "Sudah beres? Buka pengingatnya, pilih dibayar dari rekening atau kantong mana, lalu tekan Selesai. Uangnya tercatat di Keuangan dan jadwal berikutnya dibuat.", "Tidak mau dicatat? Matikan Catat di Keuangan. Ada juga Ingatkan besok (Plus) dan Lewati kali ini.", "Cicilan dan piutang dari Tagihan & Piutang otomatis terlihat di halaman ini, tanpa diisi ulang.", "Pro AI: tulis satu kalimat atau foto tagihan/STNK, formulirnya terisi sendiri. Lewat WhatsApp: balas ingatkan internet tiap tanggal 5 350rb."],
    tip: "Gratis: 1 pengingat, diingatkan pada hari H pukul 07.00. Plus: tanpa batas, sejak H-30, dan terus diingatkan sampai Selesai. Pro AI: isi otomatis dan ikut ringkasan pagi WhatsApp. Nyalakan notifikasi HP di Profil supaya pengingatnya sampai.",
    kw: "pengingat ingatkan jatuh tempo langganan internet listrik air bpjs asuransi pajak kendaraan stnk sim pbb sewa kos domain spp servis berulang bulanan tahunan",
  },
  {
    id: "tantangan", section: "harian", title: "Tantangan dengan Mode Fokus", plan: "mix", href: "/tantangan",
    summary: "Pilih satu hal yang ingin dibiasakan, tentukan lamanya, lalu isi setiap hari kurang dari 1 menit.",
    steps: ["Buka menu Tantangan & Kebiasaan, atau tombol Kebiasaan di Hari ini.", "Pilih dari daftar (ibadah per keyakinan, kesehatan, keuangan, belajar, keluarga, pekerjaan, lainnya). Plus: tekan Tulis tantangan sendiri.", "Tentukan lamanya. Ada saran di setiap tantangan. Plus: tekan Atur sendiri untuk mengisi berapa hari, bulan, atau tahun.", "Pilih untuk apa (mimpi tertentu, atau ingin jadi lebih baik), tulis janji singkat, lalu tekan Mulai hari ini.", "Setiap membuka EClub, Mode Fokus tampil lebih dulu dan hanya berisi yang perlu dilakukan saat itu. Centang atau isi angkanya, pilih perasaan, tulis catatan bila mau.", "Ada kerjaan mendesak? Tekan Buka pekerjaan dulu. Mode Fokus menjadi pita tipis di atas dan bisa dibuka lagi kapan saja.", "Terlewat sehari? Hitungan tidak kembali ke nol, gantinya satu hari di akhir. Lupa mengisi kemarin? Tekan Kemarin sudah dilakukan tapi lupa mengisi.", "Kalau terasa berat: buka tantangannya, lalu pilih Buat lebih ringan, Jeda dulu, atau Mulai lagi. Riwayat tetap tersimpan.", "Selesai? Rayakan, lalu pilih jadikan kebiasaan tetap, lanjut lebih lama, atau cukup. Setelah itu evaluasinya terbuka. Tantangan lain tetap berjalan.", "Ingin diingatkan? Nyalakan Ingatkan aku saat memulai, atau buka tantangannya kapan saja. Untuk sholat 5 waktu, jamnya mengikuti waktu sholat di kotamu. Untuk yang lain, pilih jamnya sendiri.", "Pindah kota atau sedang bepergian? Di bagian pengingat tekan Ganti, lalu Pakai lokasi HP atau pilih kota."],
    tip: "Gratis: 1 tantangan, sampai 7 hari, dari daftar. Plus: 3 sekaligus, lama bebas, tulis sendiri. Pro AI: 5 sekaligus. Pengingat: Gratis 1 jam per tantangan dan tepat saat masuk waktu sholat, Plus sampai 3 jam atau 5 sampai 15 menit sebelum waktu sholat, Pro AI juga lewat ringkasan pagi WhatsApp. Pengingat datang paling lambat sekitar 5 menit dari jamnya, dan diam sendiri kalau sudah diisi. Isian tantangan ikut dihitung sebagai laporan Kebiasaan. Terisi sendiri dari fitur lain: dzikir di Game Doa & Afirmasi (Dzikir harian), menabung untuk mimpi di Keuangan (Nabung setiap hari), laporan uang mulai pukul 17.00 WIB atau Tidak ada transaksi (Catat semua pengeluaran), dan pelajaran yang selesai (Belajar 15 menit). Selama ada tantangan, kartu Misi harian diam dulu. Hadiahnya tetap bisa diambil lewat satu tombol di Hari ini. Laporanmu tidak dibagikan ke siapa pun.",
    kw: "tantangan mode fokus challenge 40 hari 7 hari 21 hari 66 hari sholat jamaah subuh dzikir sedekah tilawah diet ocd puasa lari nabung jurnal habit kebiasaan bolong terlewat jeda layar fokus pita pengingat notifikasi alarm jam jadwal sholat waktu sholat adzan lokasi kota ingatkan",
  },
  {
    id: "evaluasi-tantangan", section: "harian", title: "Evaluasi & laporan tantangan", plan: "mix", href: "/tantangan",
    summary: "Lihat seberapa teratur Anda, apa yang sering terlewat, dan langkah berikutnya.",
    steps: ["Buka menu Tantangan & Kebiasaan, lalu ketuk satu tantangan. Evaluasi muncul setelah 7 hari terisi, atau saat tantangan sudah ditutup.", "Baca angka keteraturan, hari terisi, dan hari terlewat. Masa jeda tidak dihitung terlewat.", "Lihat temuan: hari paling teratur, hari atau waktu yang sering terlewat, dan perubahan perasaan. Temuan hanya muncul bila datanya cukup.", "Sudah ditutup? Isi perasaan, apa yang berubah, dan rencana selanjutnya, lalu tekan Simpan evaluasi.", "Simpan ceritanya: tekan Simpan ke Diary. Plus: tekan Bagikan untuk teman dekat di Linimasa (tidak tersedia untuk ibadah).", "Tantangan yang berjalan juga tampil di menu Evaluasi.", "Ingin mengulang? Di bagian Jalani lagi, pilih lamanya, lalu tekan Mulai lagi. Riwayat lama tetap ada.", "Plus: tekan Unduh laporan PDF.", "Pro AI: tekan Buat ulasan AI. AI membaca laporan dan catatan tantangan itu saja saat tombol ditekan (memakai kuota Coach). Hasilnya ikut di PDF."],
    tip: "Gratis: evaluasi dan saran langkah. Plus: laporan PDF. Pro AI: ulasan AI. Tantangan lama ada di bagian Riwayat & evaluasi.",
    kw: "evaluasi tantangan laporan pdf unduh ulasan ai hasil riwayat rencana selanjutnya mulai lagi tantangan tahunan wujudkan mimpi 1 3 5 tahun",
  },
  {
    id: "konsisten", section: "harian", title: "Konsisten 5 dari 7 hari", plan: "free", href: "/today",
    summary: "Tidak perlu sempurna. Cukup isi 5 dari 7 hari dalam seminggu, ada 2 jatah libur.",
    steps: ["Titik minggu ini ada di Hari ini.", "Hari terisi = ada rencana selesai, kebiasaan, syukur, atau catatan keuangan.", "Lama tidak membuka? Ada sambutan kembali, tugas lama dirapikan, tidak ada tanda merah yang menumpuk."],
    kw: "streak konsisten rajin lupa malas libur",
  },
  {
    id: "syukur-evaluasi", section: "harian", title: "Rapor Mingguan, fokus & jurnal syukur", plan: "mix", href: "/evaluasi",
    summary: "Seminggu sekali, 1 menit: lihat hasil minggu ini lalu pilih satu fokus.",
    steps: ["Hari Minggu, Rapor Mingguan muncul sendiri di Hari ini. Uang, jualan, tugas, kebiasaan, waktu fokus, pelajaran, dan tabungan mimpi sudah terisi.", "Pilih satu fokus dari saran, atau tulis sendiri, lalu tekan Simpan fokus.", "Fokus itu tampil di Hari ini setiap hari. Tekan Jadikan rencana hari ini bila mau dikerjakan.", "Minggu berikutnya EClub bertanya: fokus kemarin berhasil?", "Terlewat hari Minggu? Tombolnya masih ada sampai Selasa, dan bisa diisi kapan saja di menu Evaluasi. Evaluasi dan Rapor Mingguan adalah hal yang sama.", "Malam hari: Menu › Jurnal Syukur, tulis 3 hal baik.", "Ingin bercerita lebih panjang? Tulis di Diary (rahasia, bisa dikunci PIN)."],
    tip: "Semua paket bisa mengisi. Pro AI: AI membaca seminggu Anda, dan sarannya bisa langsung dijadikan fokus.",
    kw: "syukur gratitude evaluasi refleksi rapor mingguan jurnal diary fokus minggu",
  },
  {
    id: "home", section: "harian", title: "Taman Tumbuh: lihat kemajuan", plan: "mix", href: "/dashboard",
    summary: "Lihat dari atas: apakah saya bergerak ke arah yang benar? Taman Tumbuh sengaja tanpa deretan angka.",
    steps: ["Tekan Taman Tumbuh: Teman Tumbuh menunjukkan laporan hari ini, Mimpi saya menunjukkan langkah mimpi berikutnya, Tahap saya menunjukkan posisi Anda dan kemajuan kelas.", "Statistik 30 hari (rencana selesai, hari konsisten): Evaluasi › Progres 30 hari. Kartu Karakter (hasil tes): Taman Tumbuh.", "Kekayaan bersih 6 bulan: Keuangan › Kekayaan bersih. Rapor terakhir: Evaluasi. Perbarui 5 langkah: Profil."],
    kw: "statistik progres kemajuan grafik dashboard angka hilang pindah",
  },
  // ---------- Keuangan ----------
  {
    id: "catat-keuangan", section: "keuangan", title: "Catat pemasukan & pengeluaran", plan: "free", href: "/keuangan",
    summary: "Pribadi dan usaha punya buku sendiri, jadi uang tidak tercampur. Di dalam buku ada kantong: uang tunai, bank, e-wallet.",
    steps: ["Buka Keuangan. Di paling atas, pilih buku (Pribadi, usaha, atau keluarga) dan bulannya. Di bawahnya: kantong, uang di tangan Anda, dan perjalanan uang bulan itu. Yang jarang dipakai ada di Menu lainnya.", "Tekan + Catat.", "Pilih Pengeluaran, Pemasukan, atau Pindah dana.", "Pilih buku (Pribadi / usaha), kantong, lalu isi nominal.", "Isi kolom Uangnya untuk apa? (pemasukan: Uang dari mana / untuk apa?) dengan singkat, misal beli tepung 5 kg. Lalu pilih kategori dan Simpan.", "Perlu penjelasan panjang? Tekan + Tambah catatan (deskripsi).", "Ambil uang usaha? Pakai Pindah dana › Gaji diri sendiri."],
    tip: "Salah catat? Di Riwayat, ketuk catatannya lalu pilih Ubah, Bukti, atau Hapus. Semua jenis catatan bisa diubah, termasuk pindah dana, modal, pinjaman, dan talangan. Isian Catat yang belum disimpan tidak hilang walau lembarnya tertutup; isian baru dihapus saat menekan tanda silang (X).",
    kw: "uang duit transaksi catat belanja pemasukan pengeluaran hapus ubah edit salah keterangan untuk apa uangnya untuk apa dari mana deskripsi catatan riwayat hilang isian tertutup",
  },
  {
    id: "riwayat-kantong", section: "keuangan", title: "Riwayat per kantong & mengubah catatan", plan: "free", href: "/keuangan#riwayat",
    summary: "Lihat transaksi satu kantong saja, lalu perbaiki catatan yang salah tanpa menghapusnya.",
    steps: ["Buka Keuangan, pilih bukunya, lalu ketuk kantongnya. Perjalanan uang dan catatannya langsung mengikuti kantong itu.", "Turun ke Catatan terakhir, lalu tekan Lihat semua untuk melihat semuanya.", "Mengubah: ketuk catatannya, tekan Ubah catatan, perbaiki, lalu Simpan perubahan.", "Uang pribadi yang masuk ke kas usaha bisa diganti antara Modal dan Pinjaman. Biaya usaha bisa diganti \"Dibayar pakai\" kantong pribadi, jadi tercatat sebagai talangan."],
    tip: "Gratis untuk semua. Catatan yang memakai kantong pribadi anggota lain hanya bisa diubah oleh yang mencatat. Nominal investasi dan tagihan diatur di halamannya sendiri.",
    kw: "riwayat saring filter sort urut dompet kantong mutasi ubah edit perbaiki salah nominal pindah dana modal pinjaman talangan",
  },
  {
    id: "kategori-sendiri", section: "keuangan", title: "Kategori keuangan sendiri", plan: "mix", href: "/keuangan/kategori",
    summary: "Buat kategori sesuai hidup Anda (misal Jajan anak, Jualan online) lengkap dengan ikon, ganti nama, atau sembunyikan yang tidak dipakai.",
    steps: ["Saat Catat, di daftar kategori tekan + Kategori baru, isi nama, pilih ikon, Simpan. Kategorinya langsung terpilih.", "Atur semuanya di Keuangan › Menu lainnya › 🏷️ Kategori: ganti nama & ikon, sembunyikan, atau tampilkan lagi.", "Buku usaha/keluarga punya kategori sendiri yang dipakai semua anggota (diatur pemilik/pengelola).", "Ketik di Asisten Catat, misal jajan anak 20rb: kalau namanya cocok, kategori Anda langsung dipakai."],
    tip: "Gratis: beberapa kategori sendiri. Plus: tanpa batas. Ganti nama & sembunyikan kategori bawaan gratis untuk semua.",
    kw: "kategori sendiri custom tambah kategori buat kategori ikon emoji ganti nama sembunyikan",
  },
  {
    id: "catat-banyak", section: "keuangan", title: "Catat banyak sekaligus & Foto nota", plan: "mix", href: "/keuangan",
    summary: "Ketik seperti chat, satu kalimat jadi beberapa catatan. Pro AI bisa foto struk.",
    steps: ["Tekan + Catat, di kotak Asisten Catat ketik: bensin 30rb pakai OVO, kopi 15rb.", "Cek hasilnya, ubah bila perlu.", "Tekan Simpan semua.", "Pro AI: tekan ikon kamera untuk Foto nota, tiap baris struk jadi catatan."],
    kw: "struk nota foto scan kalimat cepat sekaligus banyak",
  },
  {
    id: "kantong", section: "keuangan", title: "Kantong & tabungan mimpi", plan: "mix", href: "/keuangan/kantong",
    summary: "Daftarkan uang tunai, rekening, dan e-wallet sebagai kantong agar saldo cocok dengan kenyataan.",
    steps: ["Keuangan › Atur kantong › + Tambah kantong.", "Isi saldonya lewat Cocokkan saldo.", "Menabung: Catat › Pindah dana › Tabung untuk mimpi.", "Uangnya tetap di kantong yang sama, tapi ditandai untuk mimpi."],
    tip: "Gratis: 2 kantong. Plus: tanpa batas.",
    kw: "dompet rekening bank ewallet ovo gopay dana saldo nabung tabungan",
  },
  {
    id: "cocokkan-saldo", section: "keuangan", title: "Cocokkan saldo dengan bank", plan: "free", href: "/keuangan/cocokkan",
    summary: "Saldo di EClub berbeda atau minus? Isi saldo yang terlihat di aplikasi bank, selisihnya dibereskan.",
    steps: ["Buka Keuangan, tekan Cocokkan dengan saldo asli.", "Pilih kantongnya, lalu isi saldo yang terlihat di aplikasi bank sekarang.", "Pilih asal selisihnya: uang yang sudah ada sebelum mencatat, ada yang lupa dicatat, atau samakan saja.", "Selisihnya jadi satu catatan khusus, bukan penghasilan dan bukan belanja. Salah pilih? Hapus catatannya."],
    tip: "Cukup sekali di awal, lalu ulangi sebulan sekali. Tanggal terakhir dicocokkan ikut tampil di laporan.",
    kw: "saldo minus beda tidak sama salah saldo awal cocok bank rekonsiliasi penyesuaian selisih",
  },
  {
    id: "uang-lewat", section: "keuangan", title: "Uang lewat: uang orang lain di rekening Anda", plan: "free", href: "/keuangan",
    summary: "Uang dari bos, teman, atau panitia yang hanya singgah. Saldo tetap cocok, tetapi bukan penghasilan dan bukan belanja Anda.",
    steps: ["Uang datang: Catat › Pemasukan, pilih Uang lewat.", "Diteruskan ke orang lain: Catat › Pengeluaran, pilih Uang lewat.", "Diteruskan ke kas usaha: di kartu Uang lewat yang masih di Anda, tekan Teruskan ke kas usaha.", "Ada bagian Anda, misalnya gaji? Tekan Ini bagian saya, isi jumlahnya. Bagian itu jadi pemasukan Anda.", "Catatan lama bisa diganti: ketuk catatannya, tekan Ubah, lalu pilih Uang lewat."],
    tip: "Bisa diketik: \"uang lewat dari bos 5jt masuk Mandiri\".",
    kw: "uang lewat numpang singgah titip titipan bos teman panitia gaji tim bukan penghasilan bukan pinjaman",
  },
  {
    id: "laporan-keuangan", section: "keuangan", title: "Laporan keuangan: 1 halaman & lengkap", plan: "mix", href: "/keuangan/laporan",
    summary: "Halaman pertama untuk siapa saja. Halaman berikutnya untuk bank, partner, atau akuntan.",
    steps: ["Buka Keuangan › Laporan, pilih buku dan bulannya.", "Bagian atas: satu kalimat, perjalanan uang, dan yang perlu diperhatikan. Tekan Unduh 1 halaman.", "Plus: tekan Unduh lengkap untuk laba rugi, arus kas, neraca, umur piutang, dan perbandingan.", "Plus: Atur isi dan tanggal PDF untuk rentang bebas atau satu kantong. Excel juga ada.", "Pro AI: tekan Jelaskan laporan ini (1 kredit)."],
    tip: "Gratis: laporan 1 halaman dan rekening koran Pribadi bulan ini. Laporan disusun dari catatan Anda dan belum diaudit.",
    kw: "laporan pdf excel rekening koran mutasi laba rugi neraca arus kas piutang bank pinjaman akuntan unduh cetak",
  },
  {
    id: "tagihan", section: "keuangan", title: "Tagihan & piutang", plan: "mix", href: "/keuangan/tagihan",
    summary: "Cicilan, pinjaman, kartu kredit, paylater, dan uang yang Anda pinjamkan, dengan pengingat jatuh tempo.",
    steps: ["Buka Tagihan & Piutang, pilih Pribadi, tekan + Catat.", "Isi nama, jumlah, cicilan, tanggal jatuh tempo.", "Saat membayar, tekan Bayar.", "Piutang: tekan Ingatkan via WA.", "Talangan dan pinjaman Anda ke usaha muncul otomatis di sini."],
    tip: "Gratis: 2 catatan. Plus: tanpa batas.",
    kw: "utang hutang cicilan kredit paylater pinjaman piutang jatuh tempo",
  },
  {
    id: "utang-usaha", section: "keuangan", title: "Utang & piutang usaha, kas, atau arisan", plan: "mix", href: "/keuangan/tagihan",
    summary: "Siapa yang harus dibayar usaha Anda dan siapa yang belum membayar, terpisah dari uang pribadi.",
    steps: ["Buka Keuangan › Tagihan & Piutang, lalu pilih buku usahanya. Dari Bisnisku, tekan tab Tagihan & Piutang.", "Isi manual: + Harus dibayar (supplier, sewa, cicilan) atau + Harus diterima (pelanggan, kasbon, arisan).", "Terisi sendiri: Belanja stok atau bahan dengan Bayar nanti, Kasir dan Pesanan dengan Bayar nanti / DP, dan gaji yang belum dibayar.", "Saat uangnya berpindah, tekan Bayar atau Terima. Boleh dicicil. Uangnya baru tercatat di Keuangan saat itu, jadi tidak dihitung dua kali.", "Dibayar pakai uang pribadi? Pilih kantong pribadi, otomatis jadi talangan."],
    tip: "Gratis: 2 catatan aktif. Plus: tanpa batas, pengingat H-3, H-1, hari H, dan lewat tempo, serta tagih lewat WhatsApp. Pro AI: foto nota supplier mengisi formulirnya.",
    kw: "utang hutang piutang usaha bisnis supplier pemasok bayar nanti tempo dp uang muka kasbon karyawan sewa cicilan modal arisan iuran pelanggan belum bayar tagih gaji",
  },
  {
    id: "buku-bersama", section: "keuangan", title: "Buku usaha, keluarga & kas bersama", plan: "plus", href: "/keuangan/buku",
    summary: "Kelola beberapa usaha, keuangan keluarga bersama pasangan, dan kas RT, arisan, iuran, infaq.",
    steps: ["Keuangan, ketuk nama buku di paling atas › + Tambah buku.", "Pilih Usaha, Keluarga, atau Kas bersama.", "Ajak partner lewat username: Pengelola atau Pencatat."],
    tip: "Keuangan Pribadi selalu rahasia.",
    kw: "kas arisan rt iuran infaq bendahara pasangan keluarga partner",
  },
  {
    id: "ringkasan-buku", section: "keuangan", title: "Ringkasan buku usaha, keluarga & kas", plan: "mix", href: "/keuangan/ringkasan",
    summary: "Satu halaman: uang masuk, uang keluar, saldo, modal, utang, dan piutang per orang.",
    steps: ["Buka Keuangan, pilih buku usaha, keluarga, atau kas bersama, lalu tekan Ringkasan.", "Pilih waktunya: bulan ini, bulan lalu, 3 bulan, tahun ini, semua, atau tanggal sendiri.", "Ketuk angkanya untuk melihat catatannya."],
    tip: "Gratis: ringkasan bulan ini. Plus: semua periode, rincian per orang, dan cetak PDF.",
    kw: "ringkasan rekap total uang masuk keluar saldo modal hutang utang piutang siapa per orang periode tanggal buku usaha kas keluarga",
  },
  {
    id: "klaim", section: "keuangan", title: "Uang pribadi di usaha: talangan, pinjaman, modal", plan: "mix", href: "/keuangan/klaim",
    summary: "Talangan = belanja usaha yang Anda bayar. Pinjaman = uang Anda di kas usaha yang harus dikembalikan. Modal = uang yang tidak ditagih.",
    steps: ["Talangan (misal bayar listrik): Catat › Pengeluaran di buku usaha, \"Dibayar pakai\" pilih kantong pribadi.", "Pinjaman atau modal: Catat › Pindah dana › Tambah modal / pinjaman usaha, lalu pilih. Pindah antar kantong hanya memindahkan uang.", "Belanja dari kas itu: catat pengeluaran pakai kantong usaha. Jangan ditagih lagi, karena sudah dihitung di pinjaman.", "Salah jenis? Keuangan › buku usaha › Uang saya, tekan Ubah jenis catatan, centang beberapa sekaligus, lalu pilih Pindah dana saja, Pinjaman, atau Modal. Akibatnya terlihat sebelum disimpan, dan saldo kantong tidak berubah.", "Usaha sudah membayar Anda? Di kartu \"Uang Anda dan usaha\", ketuk Uang Anda, lalu tekan Kembalikan uang saya. Catatan yang paling lama lunas lebih dulu.", "Modal: lihat Catatan modal di halaman yang sama. Tekan Kembalikan modal, boleh sebagian.", "Memegang uang usaha juga? Keduanya tampil berdampingan di kartu yang sama. Tekan Hitung gabungan untuk melihat kurang atau sisanya. Tekan Pisahkan lagi untuk kembali seperti semula.", "Plus: tekan Lunasi dari keduanya supaya utang dan uang yang dipegang saling memotong. Tidak ada uang yang berpindah, dan bisa dibatalkan."],
    tip: "Gratis: catat dan lihat totalnya. Plus: rekap per periode, PDF, dan kirim lewat WhatsApp.",
    kw: "talangan kembalikan modal catatan modal topup hitung gabungan selisih kurang sisa uang bisnis di pribadi lunasi klaim reimburse reimbursement ganti uang nombok nomboki top up kas pinjaman modal hutang utang usaha ke saya bos pemilik listrik",
  },
  {
    id: "kantong-catatan", section: "keuangan", title: "Kantong yang hanya dicatat", plan: "free", href: "/keuangan/kantong",
    summary: "Uang usaha masuk ke rekening yang tidak Anda pegang (misal rekening pemilik)? Tetap catat transaksinya tanpa menambah total uang.",
    steps: ["Keuangan › buku usaha › Atur kantong.", "Tekan Ubah di kantong itu (atau Tambah kantong).", "\"Uangnya Anda pegang?\" pilih Tidak, hanya dicatat, lalu Simpan.", "Pemilik mengirim uang ke kas usaha? Catat Pindah antar kantong, bukan pemasukan baru.", "Pemilik mengganti uang Anda? Tekan Kembalikan uang saya, lalu pilih kantong pemilik."],
    tip: "Omzet dan laba rugi tetap menghitung transaksinya. Angka kantong ini dari catatan, bukan saldo bank asli.",
    kw: "kantong rekening pemilik bos orang lain tidak dipegang hanya dicatat total saldo salah pisah",
  },
  {
    id: "talangan", section: "keuangan", title: "Talangan & keuangan project", plan: "plus", href: "/keuangan/project",
    summary: "Belanja usaha pakai uang pribadi tercatat sebagai talangan. Uang jualan yang masuk ke rekening pribadi tetap masuk laporan usaha. Project klien dibayar bertahap tetap rapi.",
    steps: ["Belanja usaha pakai uang pribadi: catat pengeluaran di buku usaha, di Dibayar pakai pilih kantong pribadi. Nanti pilih Kembalikan uang saya atau Jadikan modal.", "Uang usaha masuk ke rekening pribadi: catat pemasukan di buku usaha, di Diterima di pilih kantong pribadi. Nanti buka buku usahanya, ketuk \"Uang usaha di kantong Anda\", lalu Setor ke usaha (atau Anggap sudah saya ambil, khusus pemilik buku).", "Project: tab Keuangan di aktivitas Project (hanya pemilik)."],
    tip: "Bisa juga diketik: \"omzet toko 500rb masuk rekening pribadi\".",
    kw: "talangan modal pinjam uang pribadi klien termin rekening pribadi masuk pribadi diterima setor titip uang usaha omzet transfer ke rekening saya",
  },
  {
    id: "kekayaan", section: "keuangan", title: "Kekayaan bersih & laporan", plan: "plus", href: "/keuangan/kekayaan",
    summary: "Semua yang dimiliki dikurangi utang, plus laporan arus kas, laba rugi, dan neraca.",
    steps: ["Buka Kekayaan Bersih.", "+ Catat aset: emas, deposito, saham, kendaraan.", "Laporannya ada di Keuangan › Laporan."],
    kw: "aset kekayaan net worth laporan laba rugi neraca excel emas saham rekening koran mutasi pdf unduh",
  },
  {
    id: "hpp", section: "keuangan", title: "Kalkulator HPP (harga pokok)", plan: "mix", href: "/keuangan/hpp",
    summary: "Hitung modal per produk dan harga jual yang sehat sebelum berjualan.",
    steps: ["Buka Menu › Kalkulator HPP.", "Isi bahan, kemasan, dan biaya lain per produk.", "Lihat modal per item dan saran harga jual.", "Pakai angka modalnya di Target. Punya Bisnisku? Resep di Bisnisku › Produksi menghitung HPP otomatis dari harga bahan."],
    kw: "hpp modal harga pokok harga jual margin untung laba resep",
  },
  // ---------- Belajar ----------
  {
    id: "belajar", section: "belajar", title: "Kelas, artikel & sertifikat", plan: "mix", href: "/learn",
    summary: "Kelas mengikuti tahapan SEF, jadi Anda belajar hal yang tepat di waktu yang tepat.",
    steps: ["Tekan Belajar / Learn.", "Ikuti kelas berurutan, tahap berikutnya terbuka setelah selesai.", "Tekan Praktikkan besok agar masuk ke Hari ini.", "Selesai satu tahap? Ambil sertifikat.", "Artikel bisa dibaca siapa saja di eclub.co.id/artikel. Tekan Bagikan untuk kirim ke teman lewat WhatsApp."],
    kw: "kelas kursus course video materi sertifikat artikel belajar bagikan share kolaborasi",
  },
  {
    id: "event-mentoring", section: "belajar", title: "Event, mentoring & komunitas", plan: "mix", href: "/komunitas",
    summary: "Ikut event, mentoring 1-on-1, dan ngobrol di komunitas sesuai fase Anda.",
    steps: ["Event: pilih acara lalu daftar.", "Mentoring: jadwal terbuka setiap hari, siang dan malam, untuk 14 hari ke depan. Pilih hari dan jam, tulis yang ingin dibahas, lalu bayar. Anda diingatkan pagi harinya, lalu sekitar 1 jam sebelum mulai.", "Pelatihan Nyala Lagi diadakan rutin. Jadwal terdekat tampil di bagian atas Belajar. Buka isinya, pilih tanggal dan paket, lalu bayar. Link Zoom, tujuh bahan bonus, rekaman, dan e-sertifikat ada di halaman Event.", "Bonus paket ada di bagian atas halaman Event. Paket Mandiri: EClub Plus 1 bulan, terbuka sesudah Anda mengisi EClub di 7 hari berbeda mulai hari pelatihan. Paket Didampingi: bonus yang sama, ditambah 1 sesi mentoring 1-on-1 yang jadwalnya Anda pilih sendiri di menu Mentoring, mulai hari pelatihan sampai 30 hari sesudahnya. Sesi yang belum dipakai tampil di Hari ini, dan Anda diingatkan sebelum waktunya habis.", "Bahan siap pakai (menu Belajar): beli perintah AI, balasan WhatsApp, ide konten, dan lainnya satuan, lalu unduh kapan saja. Peserta Nyala Lagi mendapat semuanya sebagai bonus mulai hari pelatihan.", "Komunitas: buka Taman Tumbuh › Ruang diskusi member (di atas ajakan komisi) untuk melihat obrolan terbaru, lalu tekan Tulis cerita untuk berbagi cerita atau pertanyaan.", "Gabung grup WhatsApp komunitas dari halaman Komunitas."],
    tip: "Plus & Pro AI mendapat harga khusus mentoring dan event.",
    kw: "bahan siap pakai unduh perintah ai prompt template balasan whatsapp ide konten event webinar workshop pelatihan pengembangan diri nyala lagi stuck pusing semangat life plan rekaman sertifikat zoom mentoring coaching komunitas grup gathering",
  },
  {
    id: "grup-wa", section: "belajar", title: `Grup WhatsApp ${SEBUTAN_MEMBER} & ${SEBUTAN_AFFILIATE}`, plan: "plus", href: "/komunitas",
    summary: `Grup khusus: ${SEBUTAN_MEMBER} untuk member Plus dan Pro AI, ${SEBUTAN_AFFILIATE} untuk yang ikut program affiliate.`,
    steps: ["Link grup member dikirim lewat WhatsApp setelah pembayaran, dan muncul sebagai ajakan di aplikasi.", "Tekan Gabung grup, lalu kembali ke EClub dan tekan Sudah bergabung supaya ajakannya tidak muncul lagi.", "Link grup affiliate ada di menu Ajak Teman · Komisi.", "Terlewat? Buka Profil atau Komunitas, linknya selalu ada di sana."],
    tip: "Langganan berhenti? Anda masih bisa di grup selama masa tenggang, dan bisa bergabung lagi begitu aktif. Komunitas WhatsApp umum terbuka untuk semua.",
    kw: "grup whatsapp wa group gabung link teman sobat tumbuh affiliate member khusus keluar dikeluarkan masa tenggang",
  },
  // ---------- Aktivitas ----------
  {
    id: "buat-aktivitas", section: "aktivitas", title: "Aktivitas: sendiri atau bersama tim", plan: "mix", href: "/tim",
    summary: "Satu tempat untuk semua yang Anda jalani: usaha, kerja, project, kuliah, komunitas, pengajian, keluarga. Mulai sendiri, ajak tim saat perlu.",
    steps: ["Aktivitas sendiri (gratis): tekan Aktivitas › Tambah aktivitas sendiri, isi nama dan mimpi. Dipakai untuk rencana harian Anda.", "Butuh bantuan orang lain? Buka aktivitasnya, tekan Ajak tim (Plus). Rencana lama tetap tersimpan.", "Atau langsung buat Aktivitas bersama tim, pilih jenisnya, lalu undang lewat username atau link WhatsApp.", "Jadikan orang kepercayaan Pengelola."],
    tip: "Aktivitas sendiri gratis. Aktivitas bersama tim khusus Plus, tapi yang diundang boleh akun Gratis. Pemilik tidak bisa melihat data pribadi anggota.",
    kw: "tim team project organisasi undang anggota member karyawan kelompok sendiri pribadi pekerjaan ajak tim",
  },
  {
    id: "linimasa", section: "aktivitas", title: "Linimasa ala Path", plan: "mix", href: "/tim/linimasa",
    summary: "Ruang kecil untuk teman dekat (maks 150): bagikan momen, check-in lokasi asli, dan capaian. Ada di Aktivitas › tab Linimasa.",
    steps: ["Tekan menu Aktivitas: Linimasa langsung terbuka (tugas, tim, dan acara ada di tab Kelola, ruang diskusi member di tab Diskusi).", "Tab Teman: ketik username teman lalu Ajak (Plus). Ajakan dari teman masuk lonceng, notifikasi HP, dan kartu di Linimasa: tekan Terima atau Tolak (semua paket).", "Tekan tombol + merah di kanan bawah. Pilih: Foto, Sama siapa, Check-in, Dengar/baca/nonton, Pikiran, atau Tidur/bangun.", "Check-in: izinkan lokasi. Muncul daftar tempat asli dalam radius sekitar 1 km, urut dari yang terdekat. Bisa juga ketik nama tempat untuk mencari, tetap hanya yang dekat.", "Tambahkan perasaan, tandai teman, atau centang Hanya untuk saya bila ingin jadi kenangan pribadi.", "Teman memberi reaksi (5 wajah) dan komentar. Momen Anda menampilkan jumlah teman yang sudah melihat.", "Tab Momen saya › Momen otomatis: pilih capaian yang boleh muncul sendiri (syukur harian, kebiasaan lengkap, mimpi tercapai, lulus langkah, mimpi baru, aktivitas baru).", "Setelah posting, jika tulisan Anda menyangkut kegiatan (mis. jadi pembicara, pelatihan, rapat, honor), muncul tawaran Catat juga: masukkan ke CV Saya, jadikan Acara, catat uang, atau buat Aktivitas. Tekan yang Anda mau; tidak ada yang tersimpan otomatis.", "Ganti sampul dan foto profil: ketuk tombol Sampul atau ikon kamera di foto Anda, geser/perbesar untuk mengatur potongan, lalu OK. Momen dengan perasaan bersyukur ikut masuk Jurnal Syukur."],
    tip: "Lokasi disimpan kasar (sekitar 1 km), angka uang tidak pernah tampil. Kilas balik momen setahun lalu muncul di Hari ini. Gratis: melihat, memberi reaksi, menerima ajakan. Plus: membagikan momen, komentar, mengajak teman. Pro AI: rangkuman bulanan AI. Saran Catat juga (CV, Acara, Keuangan, Aktivitas) muncul setelah Plus memposting.",
    kw: "linimasa catat juga cv acara keuangan saran path timeline momen status check in lokasi gps tempat teman berteman ajak reaksi komentar foto musik lagu buku film tidur bangun kilas balik setahun lalu sampul",
  },
  {
    id: "catat-tugas", section: "harian", title: "Catat tugas, langsung tersusun", plan: "mix", href: "/today?isi=rencana",
    summary: "Tulis tugas di Hari ini, pilih deadline dan tempatnya. Tugasnya langsung ada di Aktivitas, tidak perlu ditulis dua kali.",
    steps: ["Buka Hari ini, ketuk tombol Tugas, lalu tekan Catat tugas.", "Tulis tugasnya, lalu pilih deadline: Hari ini, Besok, 1 minggu, atau tanggal lain.", "Masuk ke: pilih Rencana pribadi, Aktivitas sendiri, atau aktivitas tim (Plus).", "Memilih aktivitas tim? Pilih kartunya dan siapa yang mengerjakan, lalu tulis poin checklist, satu baris satu poin.", "Hanya ingin menambah satu poin? Pilih Poin di tugas yang ada, lalu pilih tugasnya.", "Tekan Simpan tugas. Pilihan terakhir diingat, jadi catatan berikutnya tinggal ditulis.", "Catatan lama yang hanya berlabel aktivitas tim: tekan Masukkan ke Aktivitas, centang yang mau dipindah, pilih kartunya.", "Pro AI: tulis satu kalimat di kotak emas, misalnya Jumat depan kirim kontrak pelatih, masuk Legal. Kolomnya terisi sendiri, periksa dulu, lalu Simpan."],
    tip: "Gratis: 3 rencana baru per hari, lengkap dengan deadline. Plus: tanpa batas dan langsung ke aktivitas tim. Yang membuat tugas baru di tim adalah pemilik dan Pengelola. Anggota bisa menambah poin di tugasnya sendiri. Tugas yang akan datang tidak dihitung di angka hari ini dan tidak menahan makanan Teman Tumbuh.",
    kw: "catat tugas catatan todo tambah rencana deadline tenggat besok minggu depan terlewat akan datang sinkron aktivitas kartu poin checklist pindah masukkan satu kalimat ai",
  },
  {
    id: "tugas", section: "aktivitas", title: "Tugas, checklist & template", plan: "plus", href: "/tim",
    summary: "Susunan rapi: Aktivitas › Tahapan atau Area kerja › Tugas › Checklist.",
    steps: ["Buat Tahapan atau Area kerja.", "Tambah tugas: judul, penanggung jawab, tanggal mulai dikerjakan, dan deadline (deadline sama dengan atau sesudah tanggal mulai).", "Pecah jadi checklist, bisa per grup dan bukti per poin.", "Yang mengerjakan tekan tombol hijau Mulai kerjakan: timer berjalan, dan semua anggota melihat Sedang dikerjakan, siapa yang memulai, dan jamnya.", "Semua poin beres? Tekan Pekerjaan Selesai (Plus: ada poin yang belum selesai pun bisa, pilih kelanjutannya), tulis catatan pengerjaan, tambah bukti, jawab ada uang masuk/keluar, dan tulis tindak lanjut bila ada. Baru tugasnya selesai (atau dikirim ke atasan untuk ACC).", "Tugas yang sudah selesai pindah sendiri ke tab Arsip besoknya. Perlu dibuka lagi? Tekan Ke aktif.", "Urutkan area kerja / tahapan dengan tombol ▲▼, atau Ubah › Jadikan paling atas.", "Simpan susunan sebagai template untuk dipakai lagi."],
    tip: "Ketik @nama di komentar agar orangnya diberi tahu. Arsip otomatis bisa diatur langsung / besoknya / manual di Pengaturan aktivitas.",
    kw: "tugas task checklist template deadline bukti foto upload drive mulai kerjakan sedang dikerjakan status berjalan pekerjaan selesai tandai selesai catatan pengerjaan arsip arsipkan kembalikan urutan urutkan prioritas area kerja tahapan",
  },
  {
    id: "timer-kerja", section: "aktivitas", title: "Timer kerja, jam kerja & presensi", plan: "plus", href: "/tim",
    summary: "Tahu berapa lama setiap tugas dikerjakan dan berapa jam tiap orang bekerja, tanpa absen manual.",
    steps: ["Pemilik memilih cara jam kerja di Aktivitas › Pengaturan › Timer & jam kerja: Per tugas (bawaan, pakai Mulai kerjakan), Pakai shift (cukup Mulai shift, tugas tinggal diselesaikan), atau Matikan timer (tugas langsung bisa diselesaikan). Langkah di bawah untuk mode Per tugas.", "Buka tugas Anda, tekan tombol hijau Mulai kerjakan. Timer berjalan (juga terlihat di Hari ini).", "Saat timer berjalan hanya ada 2 tombol: Jeda (istirahat sebentar) dan Stop kerja (selesai kerja untuk sekarang). Setelah Jeda atau Stop, muncul Lanjut kerjakan. Belum beres saat Stop? Isiannya terbuka sendiri: pilih kelanjutan tiap poin yang belum dicentang.", "Tugas yang jadwalnya besok tapi ingin dikerjakan hari ini? Tekan Mulai kerjakan, EClub bertanya dulu \"Ini pekerjaan untuk besok. Kerjakan hari ini?\". Pilih Ya, jadwalnya pindah ke hari ini.", "Mulai tugas lain = timer tugas sebelumnya otomatis dijeda.", "Dikerjakan beberapa orang? Timer tiap orang dihitung sendiri.", "Tekan Pekerjaan Selesai: timer berhenti dan muncul rangkuman \"Anda mengerjakan … selama …\".", "Pemilik & Pengelola: tab Progres › Jam kerja & presensi (jam mulai, jam selesai, total per hari). Ikut juga di laporan PDF/PowerPoint."],
    tip: "Lupa menekan Mulai? Mencentang poin checklist pertama juga menyalakan timer. Lupa mematikan? Kalau timer berjalan terus 4 jam, EClub mengirim notifikasi HP \"Timer masih berjalan\" (pemilik bisa ubah jamnya di Pengaturan aktivitas). Timer berhenti sendiri di 12 jam dan ditandai ⚠.",
    kw: "timer waktu jam kerja presensi absen absensi durasi lama mengerjakan jeda stop berhenti lanjut besok stopwatch lembur lupa matikan pengingat notifikasi",
  },
  {
    id: "lokasi-kerja", section: "aktivitas", title: "Lokasi kerja: mulai hanya di tempatnya", plan: "plus", href: "/tim",
    summary: "Opsional. Pemilik menentukan titik dan jaraknya, lalu tim hanya bisa mulai kerja di sekitar situ. Untuk tugas Aktivitas dan shift bisnis. Pemilik perlu Plus, anggota tim boleh akun gratis.",
    steps: ["Untuk tugas: buka Aktivitas › Pengaturan › Lokasi kerja. Untuk shift: buka Bisnisku › Shift › Lokasi kerja.", "Beri nama tempatnya. Sedang di sana? Tekan Saya sedang di sana, pakai posisi ini. Kalau tidak, buka tempatnya di Google Maps, tekan Bagikan, salin link-nya, lalu tempel di sini. Nama tempat boleh dikosongkan, nanti terisi sendiri.", "Pilih jarak paling jauh. 100 m cocok untuk kebanyakan toko dan kantor.", "Ada kurir, sales, atau yang bekerja dari rumah? Centang namanya di Boleh mulai dari mana saja.", "Tekan Simpan dan aktifkan. Tombol Wajib di lokasi menjadi hijau. Mau berhenti memakai? Geser tombol itu, lokasinya tetap tersimpan.", "Anggota tim: tekan mulai seperti biasa, lalu izinkan lokasi saat HP bertanya. Sudah dekat? Langsung mulai. Belum? EClub memberi tahu jaraknya.", "Pemilik melihat tempat dan jaraknya di rincian shift dan di Riwayat sesi pada halaman tugas."],
    tip: "Lokasi hanya dibaca saat menekan mulai, tidak diikuti sepanjang hari. Di dalam gedung lokasi HP bisa meleset puluhan meter, dan orang yang berniat curang bisa memalsukannya. Jadi ini pengingat yang kuat, bukan bukti mutlak. Pemilik sendiri tidak pernah dicek.",
    kw: "lokasi kerja geotag geotagging gps absen absensi presensi titik radius jarak kantor toko mulai kerja shift izin lokasi ditolak tidak bisa mulai jauh kurir wfh rumah palsu",
  },
  {
    id: "acc-laporan", section: "aktivitas", title: "ACC atasan & laporan PDF", plan: "plus", href: "/tim",
    summary: "Tugas selesai dicek atasan dulu, lengkap dengan bukti, catatan & uang. Laporan kegiatan jadi sekali klik.",
    steps: ["Pilih per tugas: centang Perlu ACC atasan saat membuat/mengubah tugas. Atau Pengaturan › ACC atasan untuk semua tugas.", "Anggota tekan Pekerjaan Selesai: checklist, bukti, catatan pengerjaan & uang masuk/keluar terkirim jadi satu paket.", "Atasan melihat kartu Perlu ACC di Hari ini: Setujui, Kembalikan, atau ubah catatan dulu. Banyak tugas? Centang lalu ACC sekaligus.", "Tab Progres › Unduh laporan: PDF atau PowerPoint. Khusus akun Plus (akun Gratis untuk mengerjakan tugas, tetap bisa melihat ringkasannya).", "Bisa dikirim otomatis tiap minggu atau bulan ke pemilik & Pengelola yang akunnya Plus."],
    kw: "acc approve setuju atasan laporan pdf powerpoint ppt pekerjaan selesai acc sekaligus per tugas",
  },
  {
    id: "papan-pengumuman", section: "aktivitas", title: "Papan pengumuman", plan: "mix", href: "/tim",
    summary: "Info penting untuk tim, paling atas di halaman aktivitas dan di Hari ini tiap anggota.",
    steps: ["Buka aktivitasnya. Di 📣 Papan pengumuman, tekan Tulis (pemilik dan Pengelola).", "Isi judul dan isi singkat. Foto dan link boleh ditambah.", "Pilih untuk siapa: Semua anggota, Pilih orang, atau Semua + tim di bawah (bila ada tim di bawah aktivitas ini).", "Pilih tampil sampai kapan. Setelah lewat, pengumumannya pindah sendiri ke Pengumuman lama.", "Centang Penting supaya tampil paling atas dan notifikasinya masuk ke HP. Lalu tekan Umumkan.", "Anggota membaca lalu menekan Sudah baca. Kartunya hilang dari Hari ini mereka.", "Tekan \"3 dari 6 sudah baca\" untuk melihat siapa yang belum, lalu Ingatkan yang belum baca."],
    tip: "Pengumuman hanya untuk info. Yang perlu dikerjakan dijadikan Tugas, yang ada jam kumpulnya dijadikan Acara. Pengumuman Penting diingatkan otomatis pada hari ke-1 dan ke-3. Yang membuat aktivitas perlu Plus; anggota cukup akun gratis. Di Pro AI, tulisan bisa dirapikan AI.",
    kw: "pengumuman papan pengumuman info informasi umumkan siaran broadcast kabar tim sudah baca belum baca penting mading",
  },
  {
    id: "lapor-belum-selesai", section: "aktivitas", title: "Status per poin & lapor belum selesai", plan: "plus", href: "/today",
    summary: "Ada poin checklist yang belum selesai? Pilih kelanjutan tiap poin. Yang dilanjutkan otomatis masuk ke pekerjaan berikutnya.",
    steps: ["Tekan Pekerjaan Selesai. Poin yang belum dicentang muncul satu per satu. Pilih: Belum selesai dan dilanjutkan, Tidak dikerjakan, Ada kendala, Titip ke anggota lain, atau Sudah dikerjakan (lupa centang).", "Sama semua? Tekan tombol Semua sekaligus. Alasan yang sama cukup ditulis sekali.", "Tugas biasa: poin yang dilanjutkan jadi kartu Lanjutan untuk orang yang sama, di tanggal yang dipilih. Kartu lama bisa ditutup.", "Tugas rutin: poinnya masuk ke checklist jadwal berikutnya dengan tanda sisa dari tanggal berapa. Kalau poin itu memang sudah ada di sana, tidak dobel.", "Pekerjaan belum mau ditutup? Tekan Stop kerja, atau buka Hari ini setelah jam 16.00. Isiannya sama, tapi kartunya tetap satu dan hanya pindah tanggal.", "Tidak dikerjakan atau ada kendala: atasan melihat alasan tiap poin, lalu memilih Oke diterima atau Kerjakan lagi. Anda dikabari hasilnya."],
    tip: "Poin wajib bukti tetap harus diisi buktinya dulu untuk dianggap sudah dikerjakan. Poin yang sudah 3x ditunda ditandai merah dan atasan dikabari. Tugas tanpa checklist cukup satu keterangan untuk seluruh tugasnya. Di Aktivitas sendiri, alasan boleh kosong. Alasan hanya terlihat oleh Anda, pemilik, Pengelola, dan atasan. Semua laporan ikut di PDF & PowerPoint. Yang membuat aktivitas perlu Plus; anggota cukup akun gratis.",
    kw: "belum selesai belum dikerjakan tidak dikerjakan tidak selesai lapor laporkan alasan kendala bantuan lanjut besok tunda jam kerja habis pulang stop kerja checklist kosong status per poin sisa pekerjaan lanjutan titip shift kartu baru jadwal berikutnya",
  },
  {
    id: "tindak-lanjut", section: "aktivitas", title: "Tindak lanjut di laporan tugas", plan: "plus", href: "/tim",
    summary: "Setelah tugas selesai, tulis langkah berikutnya untuk anggota lain atau diri sendiri. Muncul terus sampai beres.",
    steps: ["Buka tugas, tekan Pekerjaan Selesai. Di bagian Tindak lanjut berikutnya, tekan Tambah tindak lanjut.", "Tulis langkahnya, pilih untuk siapa (anggota lain atau Saya sendiri), dan isi deadline bila ada. Bisa banyak poin.", "Kirim laporannya. Orang yang dituju langsung dapat pemberitahuan di lonceng dan HP.", "Poinnya muncul di Hari ini orang itu sampai dicentang. Tanpa deadline = muncul terus.", "Sudah dicentang? Yang menulis dikabari otomatis.", "Lupa menulis? Buka lagi tugasnya, lalu tekan Tambah tindak lanjut di kartu 📌."],
    tip: "Pengingat datang sehari sebelum dan pada hari deadline, lalu diulang kalau terlambat. Semua yang belum beres terlihat di tab Tugas aktivitas, dan ikut di laporan PDF & PowerPoint. Yang membuat aktivitas perlu Plus; anggota cukup akun gratis.",
    kw: "tindak lanjut follow up followup action berikutnya langkah berikutnya deadline mention sebut laporan tugas belum beres pengingat",
  },
  {
    id: "catatan-rapat", section: "aktivitas", title: "Catatan rapat & action plan", plan: "mix", href: "/tim",
    summary: "Catat siapa hadir, berapa lama, apa yang diputuskan. Tindak lanjutnya langsung jadi tugas, tahapan, atau acara.",
    steps: [
      "Aktivitas › tab Rapat › + Mulai rapat (atau dari Acara › Catat rapat ini). Pilih template bila perlu.",
      "Centang peserta Hadir / Izin / Tidak hadir. Timer menghitung durasi sendiri.",
      "Isi Dibahas, Diputuskan (satu baris satu keputusan), dan Tindak lanjut. Tersimpan otomatis.",
      "Tekan Selesai & tutup rapat: ringkasan terkirim ke HP peserta.",
      "Susun action plan: Buat dari Tindak lanjut (mis. \"@andi kirim proposal Jumat\"), atau Buatkan dengan AI di Pro AI. Periksa, ubah, lalu Jadikan.",
    ],
    tip: "Rapat berikutnya: tekan Buat rapat lanjutan. Tindak lanjut rapat lalu yang belum selesai langsung terlihat, dan rangkaiannya tampil di Riwayat rapat. Yang bisa menulis: pemilik, Pengelola, dan anggota Plus yang diberi izin di tab Anggota. Anggota lain bisa membaca & berdiskusi.",
    kw: "rapat meeting notulen notulis catatan rapat minutes action plan tindak lanjut keputusan hadir izin absen durasi timer notulensi",
  },
  {
    id: "uang-tugas", section: "aktivitas", title: "Uang dari tugas ke buku keuangan", plan: "plus", href: "/tim",
    summary: "Satu buku keuangan bisa dipakai beberapa aktivitas. Saat tugas selesai, tim mengisi uang masuk/keluar tanpa melihat saldo.",
    steps: ["Aktivitas › Pengaturan › Uang dari tugas: pilih buku keuangan usaha atau kas bersama.", "Pilih Wajib dijawab, Ditanya saja, atau Mati. Boleh batasi kantong yang bisa dipilih.", "Saat tugas selesai, yang ditugaskan pilih Tidak ada, atau tekan Ada dan isi. Boleh banyak item sekaligus: masuk dan keluar, masing-masing dengan kantongnya.", "Pemilik atau pengelola buku mengecek dan meng-ACC di Keuangan. Setelah itu baru tercatat.", "Mau uang tugas langsung tercatat tanpa ACC? Matikan \"Uang dari tugas perlu di-ACC dulu\" di pengaturan yang sama."],
    tip: "Punya kantor pusat dan toko? Hubungkan keduanya ke buku yang sama, dari Keuangan › Buku › Aktivitas yang memakai buku ini.",
    kw: "uang tugas pemasukan pengeluaran buku keuangan dompet kantong saldo toko cabang kas",
  },
  {
    id: "laporan-uang", section: "aktivitas", title: "Laporan uang tim: banyak item, ACC, revisi, batalkan", plan: "plus", href: "/tim",
    summary: "Tim melaporkan semua uang masuk dan keluar hari itu dalam satu laporan. Anda cek per item di Keuangan: ACC, minta revisi, atau batalkan.",
    steps: [
      "Tim: buka Aktivitas › kartu Laporan uang. Tulis tiap uang masuk atau keluar sebagai satu item, misal QRIS Toko 50rb dan beli sabun 50rb, lalu Kirim laporan. Tidak perlu ada tugas.",
      "Yang berhak ACC dapat notifikasi. Uang ke QRIS rekening pribadi dicek pemegang rekeningnya, uang di kantong usaha dicek pemilik atau pengelola buku.",
      "Buka Keuangan: tekan ACC bila benar, atau Minta revisi dan tulis apa yang salah. Pelapor memperbaiki item itu lalu mengajukannya lagi.",
      "Batalkan wajib memakai alasan yang jelas. Anda bisa meminta persetujuan pembuat laporan dulu: ia menekan Setuju atau Tidak setuju di Aktivitas.",
      "Sudah telanjur di-ACC? Buka \"Laporan uang yang sudah di-ACC\" di Keuangan, lalu Batalkan. Catatannya di keuangan ikut dihapus.",
    ],
    tip: "Uangnya sudah disetor ke usaha? Hapus dulu catatan setorannya, baru laporan bisa dibatalkan. Item yang dibatalkan tetap terlihat di riwayat beserta alasannya.",
    kw: "laporan uang harian banyak item pemasukan pengeluaran kasir toko acc revisi batal batalkan tolak alasan setuju persetujuan",
  },
  {
    id: "qris-pribadi", section: "aktivitas", title: "QRIS usaha masuk ke rekening pribadi", plan: "plus", href: "/keuangan/kantong",
    summary: "QRIS toko tertaut ke rekening pribadi? Tim melaporkan uang masuk, Anda tinggal ACC atau minta revisi. Tercatat di keuangan pribadi dan usaha sekaligus.",
    steps: [
      "Keuangan › buku usaha › Atur (di kartu Kantong) › Hubungkan QRIS ke kantong pribadi saya. Isi namanya (misal QRIS Toko), lalu pilih kantong pribadi Anda.",
      "Di Aktivitas › Pengaturan › Uang dari tugas, pastikan bukunya terhubung. Boleh pilih QRIS mana saja untuk tim itu.",
      "Saat menyelesaikan tugas atau mengirim Laporan uang, tim memilih uang masuk lalu nama QRIS-nya. Mereka tidak melihat rekening atau saldo Anda.",
      "Laporannya muncul di Keuangan dan Hari ini. Cek mutasi rekening, lalu tekan ACC, Minta revisi, atau Batalkan (tulis alasannya).",
      "Setelah di-ACC: saldo kantong pribadi naik, omzet usaha naik, dan tercatat sebagai uang usaha di kantong pribadi sampai Anda menekan Setor ke usaha.",
    ],
    tip: "Belum di-ACC berarti belum dihitung di mana pun. QRIS masuk ke rekening orang lain? Kalau dia pengelola buku, minta dia menghubungkan dari akunnya sendiri. Kalau tidak, pakai kantong \"hanya dicatat\".",
    kw: "qris qr rekening pribadi mandiri bca transfer pembeli acc tolak setujui laporan uang masuk tim toko kasir setor",
  },
  {
    id: "tugas-rutin", section: "aktivitas", title: "Tugas rutin, diskusi & induk", plan: "plus", href: "/tim",
    summary: "Pekerjaan berulang dibuat otomatis, obrolan tim tidak tercecer, banyak cabang bisa dipantau.",
    steps: ["Tab Tugas › Tugas rutin: pilih jadwal harian, mingguan, bulanan.", "Tugas rutin tidak bisa dilanjut besok: besok sudah ada jadwal baru.", "Belum beres di harinya? Tugasnya muncul merah di Hari ini (mis. \"Kemarin kurang 1 poin\") dan masih bisa diselesaikan sampai tenggat, tercatat Selesai terlambat. Lewat tenggat tercatat Terlewat lalu masuk Arsip.", "Tenggat diatur pemilik atau Pengelola di kartu Tugas rutin (bawaan 1 hari), bisa beda per tugas rutin.", "Atasan dapat pemberitahuan poin yang kurang, lalu pilih Terima saja atau Minta lengkapi. Setelah diputuskan (atau dikembalikan saat ACC), tugas itu hilang dari daftar \"butuh perhatianmu\" dan baru muncul lagi kalau diajukan ulang atau lewat batas waktu. Laporan menghitung tepat waktu, terlambat, terlewat per orang.", "Tab Diskusi untuk obrolan tim.", "Punya cabang? Pengaturan › Aktivitas induk, kirim permintaan ke induk."],
    kw: "rutin berulang otomatis diskusi chat cabang divisi induk terlewat terlambat kurang poin tenggat lengkapi terima",
  },
  {
    id: "bukti-drive", section: "aktivitas", title: "Bukti tugas & backup ke Drive", plan: "mix", href: "/tim",
    summary: "Tugas atau poin checklist bisa wajib bukti: foto, video, dokumen, link, catatan, angka, atau lokasi.",
    steps: ["Saat mencentang poin berbukti, isi buktinya dulu.", "Untuk foto/video ada dua tombol: Kamera (foto langsung) atau Galeri / file (pilih foto, video, atau dokumen yang sudah ada di HP). File tersimpan di Drive EClub dan langsung bisa dibuka atasan tanpa minta akses.", "Menempel link Google Drive sendiri? Pastikan Bagikan › \"Siapa saja yang memiliki link\". Link yang masih terkunci ditolak dan diberi tanda 🔒. Lebih mudah: tekan Upload bukti (anggota akun gratis juga bisa untuk bukti tugas).", "File tersusun rapi: Bukti Tugas › nama aktivitas › nama tugas, dan Bukti Keuangan › nama › bulan. Nama file: tanggal jam - tugas/poin - nama pengupload - nama asli. Backup ke Drive Anda memakai susunan yang sama di folder EClub Backup.", "Bukti tugas dihapus 30 hari setelah tugasnya diarsip, foto nota keuangan 6 bulan setelah dicatat. Ada pengingat sebelumnya.", "Mau disimpan selamanya? Buka Profil › Bukti & backup (atau tab Arsip di aktivitas), tekan Backup ke Drive saya. Tunggu sampai selesai, lalu buka link foldernya."],
    kw: "bukti upload foto video dokumen drive google lampiran lokasi gps backup arsip hapus galeri kamera file",
  },
  {
    id: "acara", section: "aktivitas", title: "Acara & Google Calendar", plan: "plus", href: "/tim/acara",
    summary: "Rapat, kajian, janji temu dengan undangan, jawaban hadir, dan pengingat otomatis.",
    steps: ["Aktivitas › Acara › + Tambah.", "Isi judul, tanggal, jam, tempat atau link.", "Pilih pengingat: 10 menit sampai 1 minggu sebelum.", "Undang orang: Hadir, Mungkin, Tidak bisa.", "Event EClub yang Anda ikuti, jadwal mentoring, dan shift toko tampil sendiri di daftar yang sama. Tidak perlu ditulis lagi.", "Sambungkan Google Calendar agar tampil di kalender HP. Event dan mentoring ikut terkirim."],
    tip: "Melihat jadwal dan ikut undangan: semua paket. Membuat acara dan menyambungkan kalender: Plus. Acara 3 hari ke depan selalu tampil di Hari ini. Event resmi EClub diingatkan H-3, H-1, dan hari H lewat notifikasi HP & WhatsApp, lalu sekali lagi sekitar 1 jam sebelum mulai di HP dan lonceng.",
    kw: "acara jadwal event mentoring shift kalender google calendar undangan janji temu",
  },
  {
    id: "diundang", section: "aktivitas", title: "Diundang ke Aktivitas orang lain", plan: "free", href: "/tim",
    summary: "Akun Gratis tetap bisa ikut penuh di Aktivitas yang mengundang Anda.",
    steps: ["Buka lonceng atau Aktivitas, terima undangan.", "Tugas Anda muncul di Hari ini dengan nama aktivitasnya.", "Centang, isi bukti, dan komentar seperti biasa."],
    kw: "undangan diundang gabung join link terima",
  },
  // ---------- Bisnisku ----------
  {
    id: "toko", section: "bisnis", title: "Siapkan toko & produk", plan: "plus", href: "/bisnis",
    summary: "Isi identitas toko dan daftar produk, dipakai di Kasir dan Etalase sekaligus.",
    steps: ["Menu › Bisnisku, ikuti kartu Bisnisku siap jualan.", "Pengaturan toko: nama, logo, jam buka, WhatsApp. Tiap gambar bisa diatur zoom dan posisinya.", "Produk › Tambah produk: nama, harga, modal, foto."],
    kw: "toko usaha bisnis produk jualan umkm",
  },
  {
    id: "ajuan-produk", section: "bisnis", title: "Tim mengusulkan produk, Anda yang ACC", plan: "plus", href: "/bisnis/produk",
    summary: "Anggota tim bisa mengajukan produk baru atau meminta produk dihapus. Daftar produk baru berubah setelah pemilik setuju.",
    steps: ["Pemilik: buka Bisnisku › Tim, ketuk orangnya, lalu beri peran Produk.", "Anggota: buka Bisnisku › Produk, lalu ajukan produk baru atau minta hapus.", "Pemilik dikabari lewat lonceng. Di Bisnisku › Produk ada kartu Perlu ACC Anda.", "Tekan Setujui atau Tolak. Pengaju langsung dikabari hasilnya.", "Anggota bisa membatalkan ajuan yang masih menunggu."],
    tip: "Mengubah harga atau isi produk tetap hanya pemilik. Pemilik perlu Plus atau Pro AI, anggota boleh akun Gratis sesuai kuota tim.",
    kw: "karyawan tambah produk hapus produk usul ajukan persetujuan acc peran tim bisnis",
  },
  {
    id: "produk-varian", section: "bisnis", title: "Ukuran, varian & unggah banyak produk", plan: "mix", href: "/bisnis/produk",
    summary: "Satu produk bisa punya banyak ukuran, warna, atau rasa. Banyak produk bisa diunggah sekaligus. Perlu Plus, tulisan otomatis dari foto perlu Pro AI.",
    steps: ["Bisnisku › Produk › Tambah produk. Pilih jenis produknya, mis. Pakaian, lalu ketuk ukuran yang dijual. Boleh menambah pilihan buatan sendiri.", "Harga dan stok bisa diisi sama untuk semua varian, atau berbeda tiap varian.", "Ada diskon? Isi Harga awal, lalu pilih isi harga setelah diskon atau persennya. Yang satu lagi dihitung sendiri.", "Kategori: ketuk kolomnya untuk melihat kategori yang sudah ada. Produk yang belum punya kategori bisa dirapikan sekaligus di halaman Produk.", "Banyak produk: Produk › Unggah banyak. Pilih fotonya atau tempel daftar dari Excel, isi harga dan kategori, lalu simpan semua. Drafnya tersimpan di HP Anda.", "Pro AI: tekan Tulis nama & deskripsi dari foto, lalu periksa hasilnya. 1 foto = 1 kredit.", "Di Kasir dan Etalase, ketuk produknya lalu pilih ukurannya."],
    kw: "ukuran varian warna rasa size baju kaos jersey sepatu xxl anak kategori kelompok bulk massal upload unggah banyak excel diskon harga awal harga coret persen foto deskripsi ai",
  },
  {
    id: "paket-produk", section: "bisnis", title: "Paket hemat (bundling)", plan: "mix", href: "/bisnis/produk",
    summary: "Gabungkan beberapa produk jadi satu paket. Stoknya mengikuti isinya, jadi tidak perlu diisi. Perlu Plus, saran paket perlu Pro AI.",
    steps: ["Bisnisku › Produk › Buat paket. Pilih produk isinya dan jumlahnya.", "Produk punya ukuran atau warna? Cukup pilih produknya. Ukurannya dipilih pembeli di etalase, atau kasir saat menjual. Stok ukuran itu yang berkurang.", "Mau ukurannya selalu sama? Di isi paket, ganti Pembeli memilih menjadi ukuran yang Anda mau.", "Isi nama dan harga paket, atau ketuk Hemat 10%. Untung per paket langsung terlihat.", "Contoh stok: produk A ada 10, B ada 4. Paket A + B bisa dijual 4. Terjual 1 paket, A jadi 9 dan B jadi 3.", "Jual paketnya di Kasir atau etalase seperti produk biasa. Kalau dibatalkan, stok isinya kembali.", "Satu isi habis: paket tertulis Habis, tapi produk lainnya tetap bisa dijual satuan.", "Mau menambah stok paket? Belanja stok isinya di menu Stok.", "Isi paket diubah? Pesanan yang sudah masuk tetap memakai isi yang lama.", "Pro AI: tekan Sarankan paket. AI melihat barang yang sering dibeli bersama, 1 kali = 1 kredit."],
    kw: "paket bundling bundle gabungan hemat promo hampers stok paket isi paket beli 2 gratis 1 parsel combo saran ai pilih ukuran size varian warna",
  },
  {
    id: "profil-toko", section: "bisnis", title: "Profil toko: jam buka, galeri, kabar & ulasan", plan: "mix", href: "/bisnis/toko",
    summary: "Buat etalase Anda selengkap profil toko di peta online. Pembeli langsung tahu toko buka atau tutup, melihat foto, promo, dan ulasan.",
    steps: ["Bisnisku › Pengaturan toko › Utama › Jam buka: nyalakan hari yang buka, pilih jamnya. Bisa ada istirahat, 24 jam, atau tanggal khusus seperti Lebaran.", "Mau mengatur gambar? Tekan Atur zoom, geser fotonya, lalu Pakai foto ini.", "Info lengkap: centang fasilitas dan cara bayar, isi area layanan dan tanya jawab.", "Galeri dan Kabar & promo: tambah foto toko, tulis promo dengan tanggal berakhirnya.", "Pesanan selesai › Minta ulasan. Pembeli menulis ulasan memakai kode pesanannya, Anda bisa membalas.", "Punya ulasan di Google? Tab Ulasan › Ulasan di Google: tempel link Google Maps toko Anda. Tombolnya muncul di halaman toko.", "Performa & QR: lihat berapa orang yang melihat, lalu cetak QR toko.", "Mengisi profil = Plus. Melihat toko dan menulis ulasan = gratis. Pro AI: cerita, kabar, dan balasan ulasan dibantu AI."],
    kw: "jam buka tutup libur lebaran galeri foto zoom crop potong logo sampul cover ulasan bintang rating review promo kabar fasilitas kategori jersey google bisnis google maps qr toko performa kunjungan",
  },
  {
    id: "kasir-stok", section: "bisnis", title: "Kasir & stok", plan: "plus", href: "/bisnis/kasir",
    summary: "Kasir di HP, stok berkurang otomatis, penjualan langsung tercatat di Keuangan.",
    steps: ["Sekali saja: Kasir › Cara bayar & nota. Tambah cara bayar apa pun dan pilih kantong tempat uangnya masuk.", "Bisnisku › Kasir: pilih barang, isi nama dan nomor HP pelanggan, lalu bayar. Pelanggan lama cukup diketik awalan namanya. Tombol kembali hanya mundur satu langkah dan isian Anda tetap ada.", "Pembeli minta link toko? Tekan Salin link toko di atas halaman Kasir.", "Pembeli online? Pilih Online via WA: tagihan dan cara bayarnya terkirim ke WhatsApp, pesanan masuk ke menu Pesanan. Tandai selesai setelah dibayar.", "Mau nota sesuai selera? Kasir › Cara bayar & nota › Desain nota. Atur gaya, ukuran logo, nama, slogan, alamat pendek, ucapan, dan apa saja yang ditampilkan. Contohnya langsung terlihat.", "Nota memuat logo, nama usaha, dan ucapan terima kasih. Tekan Kirim gambar nota, Nota ke WA, atau Cetak nota. Pertama kali: sambungkan printernya di Bluetooth HP atau tablet, tekan Cetak nota, lalu pilih Printer yang sudah tersambung. Berikutnya cukup satu ketukan. Pakai Chrome versi terbaru di Android atau laptop. Kalau tetap gagal di Android, pilih Lewat aplikasi RawBT. Di iPhone, kirim lewat WhatsApp.", "Pelanggan belum bayar atau baru DP? Pilih Bayar nanti / DP, sisanya masuk Tagihan & Piutang usaha.", "Semua penjualan selalu terekam. Salah input? Buka Pesanan, pilih transaksinya, lalu Minta ubah atau Minta batal. Stok dan uang baru berubah setelah pemilik atau Atasan menekan ACC.", "Bisnisku › Stok › Belanja stok saat membeli barang atau bahan. Belum dibayar? Pilih Bayar nanti."],
    kw: "kasir pos struk nota printer bluetooth thermal cetak qris tunai cara bayar pembayaran stok barang gudang hpp ubah batal salah input transaksi acc atasan logo nota desain nota atur tulisan struk curang jujur",
  },
  {
    id: "stok", section: "bisnis", title: "Stok, belanja stok & hitung ulang", plan: "plus", href: "/bisnis/stok",
    summary: "Sisa barang dan nilai modalnya selalu terlihat. Berkurang sendiri saat terjual.",
    steps: ["Buka Bisnisku › Stok. Barang tampil bergambar, dan yang ada habisnya dipisah di atas. Ketuk Habis atau Masih ada untuk menyaring.", "Beli barang atau bahan: tekan Belanja stok. Stok bertambah, modal rata-rata diperbarui, dan pengeluarannya tercatat di Keuangan. Belum dibayar? Pilih Bayar nanti.", "Isi Ingatkan bila sisa di produknya supaya ditandai Menipis.", "Hasil hitung di rak berbeda? Ketuk barangnya, atur dengan tombol − dan + atau ketik angkanya, lalu Simpan. Semua ukuran sekaligus.", "Buka Riwayat stok untuk tahu kapan barang dibeli, terjual, atau disesuaikan."],
    tip: "Produk yang punya ukuran dihitung per ukuran. Paket hemat tidak punya stok sendiri, jumlahnya mengikuti isinya.",
    kw: "stok barang gudang opname hitung ulang sesuaikan menipis habis belanja kulakan modal rata-rata riwayat inventori",
  },
  {
    id: "pesanan-tugas", section: "bisnis", title: "Pesanan jadi tugas tim", plan: "mix", href: "/bisnis/kasir",
    summary: "Catat permintaan per barang, lalu kirim pesanannya ke Aktivitas sebagai tugas. Pemilik bisnis perlu Plus, kasir dan tim boleh akun gratis.",
    steps: ["Kasir › langkah Pelanggan: tekan + Catatan di bawah barangnya, mis. Nomor 10, Budi. Beli 3? Tulis 3 baris, satu baris satu barang. Pembeli di toko online juga bisa mengisinya sendiri.", "Setelah dibayar, tekan Selesai kalau tidak perlu dikerjakan tim. Perlu dikerjakan? Tekan Tambahkan ke Aktivitas.", "Pilih Aktivitas dan kartunya, petugas, lalu deadline. Judul dan poinnya sudah terisi dari pesanan. Poin tambahan bisa diambil dari template.", "Mau digabung dengan tugas yang sudah berjalan? Pilih Masuk ke tugas yang ada.", "Tekan Simpan, Anda kembali ke Kasir. Pilihan Aktivitas, kartu, dan petugas diingat untuk pesanan berikutnya.", "Lupa menambahkannya? Buka Bisnisku › Pesanan, lalu tekan Tambahkan ke Aktivitas di bawah pesanannya. Status tugasnya juga terlihat di sana.", "Mau ganti judul atau menambah poin dari template? Buka pesanannya, lalu tekan gambar pensil di samping tugasnya.", "Pekerjaan selesai: yang membuat tugas dikabari. Pesanan dibatalkan: petugasnya dikabari.", "Pilihannya hanya Aktivitas yang dihubungkan pemilik di Bisnisku › Terhubung. Kasir hanya melihat yang ia ikuti sebagai anggota.", "Pro AI: tekan Susun langkah kerja, 1 kali = 1 kredit."],
    kw: "pesanan order tugas aktivitas catatan jersey nama nomor punggung sablon custom produksi kasir petugas deadline poin template langkah kerja ai",
  },
  {
    id: "shift", section: "bisnis", title: "Shift tim & uang laci", plan: "mix", href: "/shift",
    summary: "Jadwal kerja untuk semua peran, bukan hanya kasir. Jam kerja, tugas, stok, penjualan, dan uang laci tercatat per orang. Pemilik perlu Plus, anggota tim boleh akun gratis.",
    steps: ["Pemilik: Bisnisku › Shift › Tambah shift. Isi nama, jam, hari, lalu centang orangnya dan tulis tugasnya (Kasir, Dapur, Kurir, bebas).", "Ada yang libur atau bertukar? Ketuk kotak tanggalnya, lalu pilih orangnya. Mereka langsung dikabari.", "Tim juga mengerjakan tugas di Aktivitas? Di Bisnisku › Shift tekan Nyalakan pada kartu Cukup sekali tekan mulai. Setelah itu tim cukup Mulai shift, tanpa Mulai kerjakan di tiap tugas. Lama tiap tugas tidak dihitung lagi, jam kerjanya dari shift. Aktivitasnya harus sudah terhubung di Bisnis terhubung.", "Anggota tim: buka Hari ini › kartu Shift › Mulai shift. Kasir mengisi uang di laci lebih dulu. Tidak pegang uang laci? Isi 0.", "Tidak perlu takut lupa. Mulai kerjakan tugas saat jadwal shift, EClub bertanya \"Mulai shift juga?\". Mulai shift padahal ada tugas, tugasnya ditawarkan. Saat Stop kerja, saat tugas Anda sendiri sudah beres, atau saat menyelesaikan tugas menjelang jam pulang, EClub bertanya apakah shift juga selesai. Shift tidak pernah berhenti sendiri hanya karena tugas selesai.", "Pengingat di HP datang 30 menit dan sekitar 5 menit sebelum shift, lalu sekali lagi setelah jam mulai. Petugas perlu menyalakan notifikasi di Profil › Notifikasi HP. Saat aplikasi dibuka, muncul \"Waktunya mulai shift\".", "Pemilik: atur Tenggang waktu di Bisnisku › Shift (bawaan 10 menit). Mulai di dalam tenggang tetap dihitung tepat waktu. Di halaman yang sama ada Lokasi kerja, supaya shift hanya bisa dimulai di tempatnya.", "Selama shift, penjualan, belanja stok, dan tugas yang selesai masuk ke shift itu sendiri. Uang laci dipakai belanja atau disetor? Tekan Uang laci.", "Pulang: tekan Selesai shift. Kasir menghitung uang laci, lalu selisihnya muncul. Timer tugas ikut berhenti, dan tugas yang belum selesai bisa langsung dilaporkan. Ringkasannya dikirim ke pemilik.", "Lupa menutup shift? HP petugas diingatkan saat jam selesai dan 30 menit sesudahnya. Setelah 1 jam, pemilik ikut dikabari. Saat menutup, pilih jam pulang yang sebenarnya: Sekarang, Sesuai jadwal, atau Jam lain. Jamnya tidak bisa sebelum transaksi terakhir. Kalau tetap tidak ditutup, EClub menutupnya sendiri 4 jam sesudah jadwal dan memakai jam jadwal.", "Pemilik juga bisa menutupnya: Bisnisku › Shift › ketuk orangnya › Tutup shift ini, lalu pilih jamnya. Petugasnya dikabari.", "Pemilik: ketuk satu shift untuk melihat rinciannya: penjualan, uang laci, stok, tugas (yang belum disetujui diberi tanda menunggu ACC), dan siklus pomodoro beserta pekerjaannya. Jam shift juga jadi saran di Gaji."],
    kw: "lupa menutup shift masih jalan timer shift tidak berhenti jam selesai jam pulang lembur tutup shift tenggang waktu toleransi telat pengingat notifikasi shift sekali mulai dua kali klik mulai kerjakan aktivitas jadwal kerja pagi siang malam kasir dua orang uang laci selisih terlambat absen presensi libur tukar",
  },
  {
    id: "pesanan", section: "bisnis", title: "Pesanan, pelanggan & laporan usaha", plan: "plus", href: "/bisnis/pesanan",
    summary: "Pesanan online, data pelanggan, dan omzet tersusun otomatis.",
    steps: ["Pesanan dari toko online masuk ke Bisnisku › Pesanan dan WhatsApp Anda, dan HP Anda mendapat notifikasi. Buka satu pesanan untuk melihat isi, catatan per barang, dan alamatnya.", "Ubah status: Baru, Diproses, Dikirim, Selesai. Saat selesai, pilih kantong uang masuk.", "Nama atau nomor pelanggan salah? Buka pesanannya, tekan Betulkan nama / nomor. Bisa juga dari Pelanggan › Ubah. Pesanan, nota, dan piutangnya ikut berubah, juga yang sudah selesai. Uang dan stok tidak berubah.", "Pelanggan tercatat sendiri dari Kasir dan pesanan. Urutkan dari belanja terbanyak atau paling sering, lalu sapa lewat WhatsApp.", "Bisnisku › Laporan: omzet, laba, produk terlaris, dan perbandingan dengan periode sebelumnya."],
    kw: "salah nomor hp wa ganti nomor nama pelanggan gabung nota tidak terkirim pesanan order pelanggan customer omzet laporan usaha status dikirim diproses alamat produk terlaris",
  },
  {
    id: "multi-bisnis", section: "bisnis", title: "Banyak usaha, tim & operator karyawan", plan: "plus", href: "/bisnis/tim",
    summary: "Kelola beberapa usaha dari satu tempat. Semua anggota Aktivitas yang terhubung tampil di Tim bisnis: ketuk orangnya untuk memberi tugas atau peran kasir/stok dari HP mereka sendiri.",
    steps: ["Bisnisku › Tambah bisnis (Plus sampai 3, Pro AI tanpa batas). Di awal pilih: usaha sendiri atau \"saya hanya mengelola\".", "Ketuk nama bisnis di atas menu untuk pindah.", "Bisnisku › Tim: semua anggota Aktivitas yang terhubung muncul. Ketuk orangnya › Beri tugas (masuk ke Hari ini mereka) atau pilih peran Kasir, Stok, Laporan, Gaji, Produk (mengusulkan produk), atau Atasan (boleh ACC perubahan transaksi).", "Akun gratis boleh ikut bekerja: Plus 2 akun gratis per bisnis, Pro AI 5. Anggota Plus tidak dihitung. Lepas dari tim bisnis untuk mengosongkan kuota.", "Pengaturan toko: pilih kantong buku usaha supaya uang dari kasir operator tercatat."],
    kw: "cabang outlet usaha banyak karyawan operator kasir pegawai staf tim anggota tugas bagi tugas",
  },
  {
    id: "gaji", section: "bisnis", title: "Gaji karyawan & slip gaji", plan: "mix", href: "/bisnis/gaji",
    summary: "Hitung, bayar, dan kirim slip gaji karyawan. Karyawan (akun Gratis juga) melihat slipnya di Profil.",
    steps: ["Bisnisku › Gaji › Tambah karyawan: ketuk nama dari tim bisnis (nama & akun terisi sendiri), atau ketik nama karyawan tanpa akun. Isi gaji pokok & tunjangan.", "Pilih bulan › Buka gaji. Ubah tiap slip: lembur, bonus, kasbon, PPh 21, BPJS. Saran dari jam kerja & tugas tidak mengikat.", "Isi tanggal gajian supaya diingatkan. Karyawan punya kasbon? Tekan + Potong kasbon di slipnya.", "Simpan slip › Bayar & kirim slip: uang keluar tercatat di Keuangan, karyawan diberi tahu.", "Karyawan: Profil › Slip gaji saya › unduh PDF."],
    kw: "gaji karyawan slip payroll upah lembur bonus kasbon pph21 bpjs pegawai",
  },
  {
    id: "bisnis-terhubung", section: "bisnis", title: "Bisnis terhubung penuh", plan: "plus", href: "/bisnis/terhubung",
    summary: "Satu tempat untuk menyambungkan bisnis: kantong uang, mimpi, banyak Aktivitas (satu Aktivitas boleh beberapa peran), dan banyak buku keuangan. Bisnis milik orang lain bisa ditandai \"saya hanya mengelola\" supaya tidak masuk kekayaan Anda.",
    steps: ["Bisnisku › Terhubung: pilih kantong tempat uang pesanan & kasir masuk, dan mimpi yang didukung.", "Centang Aktivitasnya, lalu pilih perannya. Satu Aktivitas boleh beberapa peran sekaligus (mis. Marketing + Gudang), dan boleh ketik peran sendiri (Operasional, Konten).", "Centang buku keuangan bisnis supaya biayanya ikut di laporan laba.", "Hanya manajer? Pilih \"Saya hanya mengelola\" (bisa sejak membuat bisnis). Yang masuk kekayaan Anda hanya gaji/bagi hasil.", "Pilih pemberitahuan lewat HP, WhatsApp, atau email.", "Lihat Bisnisku › Peta alur untuk gambaran lengkapnya."],
    kw: "terhubung hubungkan aktivitas buku keuangan manajer kelola milik orang lain kekayaan mind map alur tutorial",
  },
  {
    id: "produksi", section: "bisnis", title: "Produksi, resep & HPP otomatis", plan: "plus", href: "/bisnis/produksi",
    summary: "Tiga tab: Produksi, Bahan baku, Produk. Ketuk produk untuk mulai membuat. Tim produksi punya Ruang produksi di Aktivitasnya. Selesai → isi jumlah jadi, stok bertambah sendiri.",
    steps: ["Bisnisku › Produksi › tab Bahan baku: tekan Bahan baru, isi nama, satuan, harga, dan pantau stoknya.", "Tab Produk: ketuk produk › isi resep (bahan + jumlah, jadi berapa pcs). HPP dan untung per pcs muncul.", "Tab Produksi: ketuk produk, atur jumlah. Mau beberapa barang? Tekan Tambah barang lain. Lalu Lanjut, beri judul bila perlu, tekan Mulai produksi. Jadinya satu kartu.", "Tim produksi: beri Aktivitasnya peran Produksi di Bisnisku › Terhubung. Anggotanya membuka Aktivitas › Mulai produksi · Bahan · Produk. Mereka tidak melihat harga bahan atau HPP di ruang itu.", "Selesai: di kartunya isi jumlah yang jadi per barang, tekan Selesai. Stok bertambah, bahan berkurang, tugas selesai."],
    kw: "produksi resep bahan baku hpp harga pokok stok menipis pabrik dapur batch untung margin",
  },
  {
    id: "laba-pajak", section: "bisnis", title: "Laba, pajak, zakat & bagi laba", plan: "plus", href: "/bisnis/laporan#bagi-laba",
    summary: "Laporan omzet, HPP, laba, perkiraan pajak, dan usulan pembagian laba yang sekali klik masuk Keuangan & tabungan mimpi. Usulan, bukan konsultan resmi.",
    steps: ["Bisnisku › Legal & Pajak: pilih bentuk usaha (perorangan, PT Perorangan, CV, PT, koperasi).", "Laporan: lihat laba setelah perkiraan pajak.", "Usulan pembagian: zakat & berbagi, dana darurat, kebutuhan harian, mimpi, modal. Ubah persen bila perlu.", "Pilih kantong tujuan tiap pos › Buat catatan di Keuangan."],
    kw: "pajak pph final umkm 0,5 pph badan zakat sedekah berbagi dana darurat bagi laba prive gaji pemilik mimpi",
  },
  {
    id: "izin", section: "bisnis", title: "Checklist izin usaha", plan: "mix", href: "/bisnis/legal",
    summary: "Daftar izin sesuai kategori usaha: NIB, NPWP, halal, PIRT, BPOM, merek, hak cipta, dll. Pro AI menilai kelayakan & izin yang perlu diurus.",
    steps: ["Bisnisku › Legal & Pajak › Checklist perizinan.", "Centang yang sudah punya, ketuk Urus untuk ke situs resminya.", "Pro AI: Analisa usaha saya untuk skor kesiapan dan langkah berikutnya."],
    kw: "izin perizinan legal nib oss halal pirt bpom merek haki hak cipta sni npwp badan usaha pt cv",
  },
  {
    id: "etalase-kartu", section: "bisnis", title: "Etalase & Kartu Member", plan: "mix", href: "/kartu",
    summary: "Jualan ke sesama member EClub, dan belanja dengan harga member.",
    steps: ["Penjual (Plus): Pengaturan toko › Tayangkan etalase. Bagikan link toko dari Bisnisku › Ringkasan. Tandai produk Unggulan supaya tampil menonjol.", "Memesan: buka toko, pilih ukuran bila ada, tekan Pesan. Permintaan khusus ditulis di catatan per barang.", "Barang yang stoknya 0 tampil Habis dan tidak bisa dipesan. Barang Anda dibuat sesuai pesanan? Pengaturan toko › centang Tetap terima pesanan saat stok habis.", "Pembeli: Profil › Kartu Member, tunjukkan QR ke kasir.", "Belanja online: ketik nomor member di kolom kode diskon.", "Etalase EClub › Buka sekarang untuk melihat usaha yang sedang buka."],
    kw: "etalase marketplace kartu member diskon qr stok habis kosong preorder po",
  },
  // ---------- Diri ----------
  {
    id: "siapa-saya", section: "diri", title: "EClub Growth Compass: arti dan kesimpulan 5 tes", plan: "mix", href: "/siapa-saya",
    summary: "Bayangkan sebuah perjalanan. Mimpi adalah tujuannya, SEF arah dan tahapnya, bisnis atau pekerjaan kendaraannya. Kelima tes mengenali orang di dalamnya: Growth Stage (sudah sejauh mana), Talent Type (bakat bawaan), People Style (cara menghadapi orang), Business Skills (kesiapan menjalankan kendaraan), dan Life Balance (sehat dan bahagia selama perjalanan).",
    steps: ["Buka Menu › Growth Compass.", "Ketuk satu tes untuk membaca gunanya, kapan dipakai, cara mengisi, dan contoh hasilnya.", "Kerjakan berurutan: Growth Stage, Talent Type, People Style, Business Skills, lalu Life Balance. Satu tes sehari sudah cukup.", "Baca Hasil saya. Setelah kelima tes terisi, bagian ini menjadi Kesimpulan saya. Gratis bisa mengisi Growth Stage dan mendapat satu langkah. Empat tes lain terbuka di Plus, contoh hasilnya bisa dilihat semua orang. Plus mendapat kesimpulan lengkap yang dihubungkan dengan mimpi, bisnis, keuangan, dan kegiatan, ditambah tiga langkah.", "Pro AI: tekan Buat arahan saya (25 kredit AI). AI menyusun langkah 4 minggu dari semua catatan Anda. Hasilnya tersimpan, dan setiap langkah bisa dimasukkan ke rencana Anda.", "Lihat Contoh nyata: Bu Sari si penjual kue dan Dina si karyawan.", "Buka Rekap isian dan saran untuk Anda di halaman yang sama: mimpi, keuangan, potensi, dan rencana dalam satu tempat, lalu kelas dan bacaan yang cocok. Ide income yang dicocokkan terbuka di Plus."],
    tip: "Yang paling sering tertukar: Talent Type itu bawaan Anda, People Style cara bergaul dengan orang, Business Skills yang bisa dipelajari. Contoh Sari: jago menciptakan kue baru, ramah tapi sulit menolak, dan belum bisa menghitung harga jual, jadi ia belajar.",
    kw: "rekap rekomendasi saran kelas ide income growth compass growth stage talent type people style business skills life balance arahan pro ai siapa saya semua tes perbedaan beda fungsi manfaat hubungan korelasi gabungan kesimpulan kenali diri potensi bingung tes mana",
  },
  {
    id: "jalur-rezeki", section: "diri", title: "Talent Type: kenali bakat bawaan Anda", plan: "plus", href: "/jalur-rezeki",
    summary: "Temukan pekerjaan yang paling menghidupkan Anda dari delapan tipe: Perintis, Pencerita, Perangkul, Penghubung, Pelapak, Penjaga, Penata, Perajin.",
    steps: ["Buka Menu › Talent Type, lalu pilih satu dari dua pilihan. Ada 28 nomor, sekitar 5 menit.", "Di akhir, isi seberapa sering Anda melakukan delapan pekerjaan itu sebulan terakhir.", "Baca grafiknya: garis penuh yang Anda sukai, garis putus-putus yang sehari-hari dikerjakan.", "Tekan Masukkan ke Hari ini untuk mulai dari satu langkah kecil.", "Baca analisa lengkapnya: jebakan uang, ide penghasilan, rekan pelengkap, rencana 4 minggu, dan simpan PDF. Pro AI: dibahas dengan Coach AI."],
    tip: "Pernah mengisi saat masih gratis? Hasilnya tetap bisa dibuka. Dipakai saat memilih usaha, pekerjaan, atau peran. Hasilnya petunjuk, bukan kepastian, dan tidak menentukan rezeki.",
    kw: "talent type jalur rezeki kekayaan kaya bakat tes profil jaring laba-laba radar perintis pencerita perangkul penghubung pelapak penjaga penata perajin",
  },
  {
    id: "gaya-diri", section: "diri", title: "People Style: cara Anda menghadapi orang lain", plan: "plus", href: "/gaya-diri",
    summary: "Kenali gaya alami Anda: Daya Dorong, Daya Pikat, Daya Tahan, Daya Cermat.",
    steps: ["Buka People Style, jawab 24 pilihan.", "Lihat hasil dan nama gaya Anda.", "Tekan Pakai hasil ini untuk ide income yang cocok."],
    kw: "people style tes kepribadian karakter gaya diri psikologi",
  },
  {
    id: "wheel", section: "diri", title: "Business Skills & Life Balance", plan: "plus", href: "/wheel-of-life",
    summary: "Business Skills mengukur keterampilan usaha yang bisa dipelajari. Life Balance mengecek bagian hidup yang terabaikan.",
    steps: ["Life Balance (Plus): nilai tiap bidang hidup, misalnya kesehatan, keluarga, dan keuangan.", "Business Skills (Plus): buka dari Menu, lalu jawab pertanyaannya. Hasilnya menunjukkan kekuatan usaha Anda.", "Kedua hasilnya tampil di Kartu Karakter di Taman Tumbuh.", "Ulangi setiap 3 bulan untuk melihat perubahannya."],
    tip: "Pilih satu bidang yang paling rendah, lalu jadikan tantangan atau langkah mimpi.",
    kw: "business skills life balance wheel of life roda hidup roda kehidupan keseimbangan hidup 8 wheel entrepreneur kekuatan usaha tes ulang asesmen assessment",
  },
  {
    id: "cv", section: "diri", title: "CV Saya", plan: "plus", href: "/profile/cv",
    summary: "CV yang tersusun dari perjalanan Anda di EClub, siap dicetak PDF.",
    steps: ["Profil › CV Saya.", "Pilih pengalaman yang disarankan dari Aktivitas & sertifikat.", "Lengkapi data, tekan Lihat & cetak CV."],
    kw: "cv resume lamaran kerja",
  },
  {
    id: "affiliate", section: "diri", title: "Ajak teman, dapat komisi", plan: "mix", href: "/affiliate",
    summary: "Teman yang membeli lewat link atau kode Anda memberi komisi untuk Anda, plus Bonus Bertumbuh saat teman Anda ikut berbagi.",
    steps: ["Menu › Ajak Teman · Komisi.", "Salin link atau kode kupon pribadi.", "Bagikan ke WhatsApp.", "Mau menawarkan pelatihan Nyala Lagi? Linknya sudah siap di halaman Affiliate, lengkap dengan besar komisinya.", "Masa kunci 60 hari: teman yang daftar lewat link Anda terkunci ke Anda. Kapan pun ia beli dalam masa itu, komisi milik Anda walau memakai kode umum seperti NEWECLUB. Hanya kupon pribadi member lain yang bisa mengalihkan.", "Komisi selamanya: sekali teman membayar lewat Anda, setiap transaksinya berikutnya jadi komisi Anda, selama Anda aktif Plus atau Pro AI. Saat Anda Gratis, komisi masa itu hangus.", "Teman lupa memakai link Anda saat daftar? Hubungi admin, pengajak bisa dipasang dari Admin.", "Lewat 60 hari tanpa membeli, kunci lepas: kupon atau link yang dipakai saat bayar yang menang.", "Lihat \"teman masih terkunci\" dan sisa harinya di halaman Affiliate, lalu sapa mereka sebelum waktunya habis.", "Bonus Bertumbuh: teman Anda ikut membagikan link? Anda dapat 5% dari pembelian teman mereka, dan 2% satu tingkat lagi (berhenti di tingkat 3). Lihat daftar teman yang ikut bertumbuh dan hitung potensinya di halaman Affiliate.", "Papan peringkat di halaman Affiliate: dihitung dari teman yang Anda ajak langsung dan sudah membeli, bulan ini dan sepanjang waktu. Nama Anda disamarkan sampai Anda menyalakan Tampilkan nama saya. Akun Gratis bisa melihat papannya.", "Penjelasan lengkap untuk calon affiliate ada di eclub.co.id/ajak-tumbuh.", "Cairkan komisi setelah masa tunggu."],
    kw: "affiliate komisi referral kupon ajak teman cuan kunci masa kunci adil rebut link 60 hari bonus bertumbuh tingkat pohon papan peringkat leaderboard juara sobat tumbuh",
  },
  // ---------- Pro AI ----------
  {
    id: "asisten-pro", section: "pro", title: "Asisten Pro AI", plan: "pro", href: "/asisten",
    summary: "Asisten pribadi yang mengenal mimpi, rencana, dan keuangan Anda: ngobrol, jurnal, coach bisnis, bantu tulis.",
    steps: ["Tekan tombol emas ✦ atau Menu › Asisten Pro AI.", "Pilih mode, lalu ketik atau bicara.", "Usulan asisten (rencana, catatan keuangan) tinggal ditekan untuk disimpan."],
    tip: "Beda dengan Salsa: Salsa menunjukkan cara memakai EClub (gratis, semua akun). Asisten Pro AI membantu hidup & usaha Anda secara pribadi.",
    kw: "ai chat asisten coach curhat konsultasi bisnis tulis caption",
  },
  {
    id: "asisten-wa", section: "pro", title: "Asisten WhatsApp", plan: "pro", href: "/panduan-wa",
    summary: "Catat dan cek rencana lewat chat WhatsApp, plus ringkasan pagi.",
    steps: ["Pastikan nomor WA tersimpan di Profil.", "Simpan nomor EClub di kontak.", "Uang cukup ditulis apa adanya: jualan 350rb, bensin 20rb.", "Yang lain diawali kata: rencana, selesai, centang, syukur, ingatkan, nihil, atau menu.", "Contoh: Selesai 1 3. Ingatkan internet tiap tanggal 5 350rb.", "Tidak ada transaksi hari ini? Kirim nihil.", "Ringkasan pagi berisi acara, rencana, tugas, tantangan, dan pengingat. Tidak mau menerimanya? Balas stop pagi. Mau lagi? Balas mulai pagi."],
    kw: "whatsapp wa chat bot catat lewat wa ringkasan pagi stop pagi mulai pagi nihil ingatkan",
  },
  {
    id: "bantuan-ai", section: "pro", title: "Bantuan Pro AI di setiap fitur", plan: "pro", href: "/asisten",
    summary: "Selain asisten untuk mengobrol, Pro AI menambah tombol bantuan di banyak halaman.",
    steps: ["Mimpi: susun langkah, saran patungan Mimpi Bersama.", "Panduan hari: usulan 1 sampai 3 hal terpenting, dan kapan Anda paling fokus.", "Harian: balasan Cerita ke Tumbu, ulasan tantangan, isi pengingat dari kalimat atau foto, tulisan tangan di Diary jadi teks.", "Keuangan: foto nota per barang dan foto nota supplier.", "Aktivitas: action plan dari rapat dan rapikan pengumuman.", "Bisnisku: nama dan deskripsi produk dari foto, saran paket hemat, langkah kerja pesanan, analisis usaha, izin, dan biaya gaji.", "Tekan tombolnya, periksa hasilnya, ubah bila perlu, lalu simpan."],
    tip: "AI hanya bekerja saat tombolnya ditekan. Kebanyakan bantuan kecil memakai 1 kredit. AI bisa keliru, jadi periksa lagi angka uang, pajak, dan izin.",
    kw: "ai otomatis bantuan pintar kredit tombol foto saran susun langkah rapikan analisis",
  },
  {
    id: "kredit-ai", section: "pro", title: "Kredit AI", plan: "pro", href: "/beli/kredit",
    summary: "Pro AI mendapat kredit bulanan. Habis sebelum bulan berganti? Tambah kredit.",
    steps: ["1 pesan chat atau 1 foto nota = 1 kredit. Coach dan Rapor AI lebih banyak.", "Sisa kredit terlihat di halaman asisten.", "Tambah lewat tombol Tambah Kredit AI."],
    kw: "kredit token kuota habis ai",
  },
  // ---------- Akun & paket ----------
  {
    id: "paket", section: "akun", title: "Pilih paket & cara bayar", plan: "mix", href: "/paket",
    summary: "Gratis untuk memulai, Plus membuka semua fitur, Pro AI berisi semua Plus ditambah asisten AI.",
    steps: ["Buka Paket, pilih Plus atau Pro AI, bulanan atau tahunan.", "Punya kupon? Masukkan di halaman pesanan.", "Scan QRIS dengan aplikasi bank atau e-wallet. Terkonfirmasi otomatis.", "Begitu aktif, muncul layar selamat dan warna aplikasi berganti.", "Ada kendala bayar? Tekan Hubungi admin."],
    kw: "harga bayar pembayaran upgrade langganan qris transfer kupon diskon plus pro premium",
  },
  {
    id: "perpanjang", section: "akun", title: "Perpanjang & pindah paket", plan: "mix", href: "/paket",
    summary: "Perpanjang kapan saja. Sisa hari tidak hilang, masa baru ditambahkan di belakangnya.",
    steps: ["Buka Profil atau Menu › Langganan saya. Di sana terlihat paket Anda dan aktif sampai kapan.", "Tekan Perpanjang, pilih 1 bulan atau 1 tahun. Tanggal aktif yang baru terlihat sebelum Anda bayar.", "Pro AI mau pindah ke Plus: tekan Lanjut dengan Plus. Pro AI tetap jalan sampai habis, lalu Plus dimulai.", "Plus mau naik ke Pro AI: Pro AI langsung aktif. Sisa Plus disimpan dan dilanjutkan setelah Pro AI selesai.", "Pengingat datang 7, 3, dan 1 hari sebelum berakhir. Tidak ada tagihan otomatis."],
    kw: "perpanjang perpanjangan langganan habis berakhir sisa masa aktif pindah paket turun naik downgrade upgrade plus pro ai tanggal",
  },
  {
    id: "trial", section: "akun", title: "Coba Plus gratis", plan: "free", href: "/paket",
    summary: "Akun Gratis yang sudah menyelesaikan langkah awal dan aktif mengisi mendapat tawaran Trial Plus, sekali per akun.",
    steps: ["Selesaikan 3 langkah awal.", "Isi EClub di beberapa hari berbeda, misalnya rencana, kebiasaan, syukur, atau catatan uang. Membuka saja belum dihitung.", "Lihat sudah berapa hari di menu Paket.", "Kalau syaratnya lengkap, kartu Coba Plus gratis muncul di Hari ini.", "Tekan Mulai Trial Plus. Layar selamat muncul dan warna aplikasi jadi maroon dan emas. Setelah habis kembali ke Gratis, data aman."],
    kw: "trial coba gratis plus percobaan",
  },
  {
    id: "profil-sandi", section: "akun", title: "Ubah profil, nomor WhatsApp & kata sandi", plan: "free", href: "/profile",
    summary: "Data diri, nomor WhatsApp, notifikasi, dan kata sandi diatur di Profil.",
    steps: ["Tekan Profil.", "Ubah nama, WhatsApp, kota, lalu Simpan.", "Nomor WhatsApp baru? Tulis 4 angka yang dikirim ke nomor itu. Sebelum dicek, EClub belum mengirim pesan ke sana.", "Lupa kata sandi? Buka eclub.co.id/lupa-sandi, isi email, lalu buka tautan di email."],
    kw: "kode otp 4 angka verifikasi nomor password sandi lupa ganti ubah email nama nomor whatsapp hp profil akun keluar logout",
  },
  {
    id: "backup", section: "akun", title: "Backup & Restore ke Google Drive", plan: "mix", href: "/backup",
    summary: "Semua data (Aktivitas, Keuangan, Mimpi, Bisnis, Diary, bukti) tersimpan sebagai Excel rapi di Google Drive Anda dan bisa dipulihkan. Backup manual gratis; backup otomatis untuk Plus & Pro AI.",
    steps: [
      "Buka Profil › Backup & Restore.",
      "Centang yang mau disimpan, lalu tekan Backup ke Google Drive dan izinkan Google (sekali).",
      "Tunggu sampai selesai. Hasilnya di folder EClub Backup › tanggal jam, satu Excel per bagian. Link bukti di Excel membuka salinan bukti di Drive Anda.",
      "Lihat kapan terakhir backup dan tekan Lihat folder backup untuk membukanya.",
      "Plus & Pro AI: tekan Hubungkan Google Drive, lalu pilih Setiap hari, minggu, bulan, atau Pilih sendiri. Backup berjalan dini hari.",
      "Memulihkan: tekan Cari backup saya, pilih backup, centang bagiannya, lalu Pulihkan. Anggota tim dan mention tugas ikut kembali selama orangnya masih punya akun. Data yang masih ada tidak ditimpa.",
      "Bisnisku (produk, stok, penjualan, pelanggan, tim, shift, gaji) hanya bisa di-backup dan dipulihkan oleh pemilik bisnis. Pemulihan tidak membuat transaksi, stok, atau uang tercatat dobel.",
      "Aturan simpan: selama berlangganan semua catatan aman. Akun Gratis atau langganan yang berhenti: catatan lebih dari 6 bulan dihapus setiap tanggal 1 setelah pengingat 30, 7, dan 1 hari sebelumnya. Akun tidak dibuka 12 bulan dihapus (email dulu).",
    ],
    kw: "backup cadangan simpan excel drive google restore pulihkan kembalikan data hapus dihapus aman ekspor unduh export",
  },
  {
    id: "simpan-data", section: "akun", title: "Berapa lama data saya disimpan?", plan: "mix", href: "/backup",
    summary: "Selama Plus atau Pro AI aktif, semua catatan aman. Untuk akun Gratis, catatan lama dihapus setelah diingatkan.",
    steps: ["Plus & Pro AI aktif: catatan tidak dihapus karena umur.", "Akun Gratis atau langganan yang berhenti: catatan lebih dari 6 bulan dihapus setiap tanggal 1. Diingatkan 30, 7, dan 1 hari sebelumnya.", "Akun yang tidak dibuka 12 bulan dihapus. Anda dikirimi email lebih dulu.", "Bukti tugas dihapus 30 hari setelah tugasnya diarsip. Foto nota dihapus 6 bulan setelah dicatat.", "Ingin semuanya tetap ada? Lakukan Backup ke Google Drive sebulan sekali (gratis), atau nyalakan backup otomatis (Plus)."],
    tip: "Mimpi, keuangan, Diary, dan ibadah Anda tidak bisa dilihat anggota lain, termasuk pemilik Aktivitas yang Anda ikuti.",
    kw: "simpan data hapus hilang lama 6 bulan 12 bulan retensi privasi rahasia akun dihapus aman",
  },
  {
    id: "bantuan", section: "akun", title: "Masih bingung? Minta bantuan", plan: "free", href: "/pusat-informasi",
    summary: "Cari di Pusat Informasi, tanya Salsa, atau chat admin lewat WhatsApp.",
    steps: ["Buka Profil › Pusat Informasi (atau tanda ? di atas).", "Tanya Salsa: ketik yang Anda cari, Salsa menunjukkan artikelnya.", "Belum terjawab? Tekan Chat admin di WhatsApp.", "Mau lihat tur sambutan lagi? Tekan Putar ulang tur."],
    kw: "bantuan help cs admin kontak tanya bingung tidak bisa error masalah tur",
  },
];

/* ------------------------------------------------------------------ */
/* Pencarian sederhana (tanpa AI): dipakai kolom cari & Salsa.         */
/* ------------------------------------------------------------------ */

const STOP = new Set(
  "cara bagaimana gimana gmn gmana bagaimanakah apa apakah saya aku gue gw kita kami anda kamu di ke dari yang untuk utk buat bikin mau ingin pengen pingin dong ya yah kok sih nih tuh deh kah lah pun dan atau dengan ini itu ada bisa bisakah boleh tolong mohon min kak halo hai hi tidak nggak gak ga enggak belum sudah udah jadi kalau kalo kalau gmna mana kenapa mengapa kapan berapa sama juga lagi aja saja nya eclub pakai pake caranya dimana gimanakah".split(" "),
);

/** Kata sinonim → kata yang dipakai di panduan. */
const SYN: Record<string, string> = {
  duit: "uang", hutang: "utang", notif: "notifikasi", reminder: "pengingat", password: "sandi", pw: "sandi", login: "masuk", signup: "daftar",
  harga: "paket", upgrade: "paket", premium: "paket", langganan: "perpanjang",  tf: "transfer", team: "tim", grup: "tim",
  todo: "rencana", plan: "rencana", habit: "kebiasaan", goal: "mimpi", dream: "mimpi", impian: "mimpi", cita: "mimpi", jualan: "kasir",
  hp: "layar", android: "layar", iphone: "layar", apk: "aplikasi", dompet: "kantong", rekening: "kantong", wa: "whatsapp", chatbot: "asisten",
  kursus: "kelas", course: "kelas", video: "kelas", meeting: "acara", rapat: "acara", jadwal: "acara",
};

export function normalize(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

export function tokens(q: string) {
  return normalize(q)
    .split(" ")
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => SYN[w] ?? w);
}

const HAY = GUIDE.map((a) => ({
  a,
  title: normalize(a.title),
  kw: normalize(`${a.kw ?? ""} ${GUIDE_SECTIONS.find((s) => s.id === a.section)?.title ?? ""}`),
  body: normalize(`${a.summary} ${a.steps.join(" ")} ${a.tip ?? ""}`),
}));

const has = (hay: string, w: string) => (w.length >= 4 ? hay.includes(w) : ` ${hay} `.includes(` ${w} `));

export type GuideHit = { article: GuideArticle; score: number; covered: number };

/** Urutkan artikel menurut kecocokan. covered = berapa kata pertanyaan yang ditemukan. */
export function searchGuide(q: string, limit = 6, skip: string[] = []): { hits: GuideHit[]; words: number } {
  const ws = [...new Set(tokens(q))];
  if (!ws.length) return { hits: [], words: 0 };
  const hits = HAY.filter(({ a }) => !skip.includes(a.id)).map(({ a, title, kw, body }) => {
    let score = 0;
    let covered = 0;
    for (const w of ws) {
      const s = (has(title, w) ? 4 : 0) + (has(kw, w) ? 3 : 0) + (has(body, w) ? 1 : 0);
      if (s) covered++;
      score += s;
    }
    return { article: a, score, covered };
  })
    .filter((h) => h.score > 0)
    .sort((x, y) => y.score - x.score || y.covered - x.covered)
    .slice(0, limit);
  return { hits, words: ws.length };
}

/** Yakin = skor cukup dan sebagian besar kata pertanyaan ditemukan di artikel teratas. */
export function confidentHit(q: string, skip: string[] = []) {
  const { hits, words } = searchGuide(q, 3, skip);
  const top = hits[0];
  if (!top) return { top: null, hits, sure: false };
  const sure = top.score >= 4 && top.covered >= Math.max(1, Math.ceil(words * 0.6));
  return { top: top.article, hits, sure };
}

/** Ambil ID video YouTube dari berbagai bentuk link. */
export function youtubeId(url: unknown): string | null {
  const s = String(url ?? "").trim();
  if (!s) return null;
  const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null;
}

/** Video per bagian dari app_settings.guide_videos ({ bagian: link }). */
export function guideVideos(settings: Record<string, unknown>): Record<string, string> {
  const raw = settings.guide_videos;
  const obj = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : raw;
  const out: Record<string, string> = {};
  if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj as Record<string, unknown>)) { const id = youtubeId(v); if (id) out[k] = id; }
  return out;
}

/** Nomor WhatsApp admin untuk tombol "Chat admin" (format 62…). */
export function adminWa(settings: Record<string, unknown>) {
  const n = String(settings.admin_whatsapp ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
  return /^62\d{8,13}$/.test(n) ? n : "6289623552030";
}
