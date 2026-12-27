/**
 * Versi aplikasi + catatan pembaruan (tampil di /pembaruan).
 * Aturan (lihat docs/HANDOFF.md > "Versi & cadangan"): setiap PR yang mengubah fitur menaikkan versi
 * di SINI, di CHANGELOG.md, dan di package.json (3 tempat, angka sama). Semver:
 * PATCH = perbaikan kecil, MINOR = fitur baru, MAJOR = perubahan besar / peluncuran resmi.
 * Poin ditulis dengan bahasa sederhana untuk anggota (bukan istilah teknis).
 */
import { SEBUTAN_AFFILIATE, SEBUTAN_MEMBER } from "./sebutan";

export const APP_VERSION = "0.66.0";

/**
 * Catatan versi hanya untuk admin, kecuali dinyalakan di Admin > Paket (Ridha, 21 Des 2026).
 * Setting app_settings.release_notes_public (default mati = member tidak melihat versi/catatan pembaruan).
 */
export function releaseNotesVisible(settings: Record<string, unknown>, admin: boolean) {
  return admin || settings.release_notes_public === true || settings.release_notes_public === "true";
}

export type Release = { version: string; date: string; title: string; points: string[] };

export const RELEASES: Release[] = [
  {
    version: "0.66.0",
    date: "2026-12-27",
    title: "Doa dan amalan untuk setiap hajat",
    points: [
      "Tulis mimpi, curhat di Diary, isi syukur, atau buat tantangan: EClub menyarankan doa dan amalan yang cocok. Kamu pilih mau dilakukan atau tidak.",
      "Setiap amalan jelas: apa, kapan, berapa kali, caranya, dan sumbernya. Ada 20 hajat, dari kendaraan sampai penguat hati.",
      "Bagian baru Amalanku: satu daftar harian. Tantangan atau Kebiasaan yang sama cukup dicentang sekali.",
      "Amalan sunnah: Dhuha, Tahajud, rawatib, puasa Senin Kamis, puasa tengah bulan, dan lainnya, bisa diingatkan. Agama lain punya daftarnya sendiri.",
      "Gratis: semua saran, 3 amalan dipantau. Plus: tanpa batas. Pro AI: ceritakan hajatmu, AI memilihkan dari daftar yang bersumber.",
    ],
  },
  {
    version: "0.65.1",
    date: "2026-12-27",
    title: "Cubit layar untuk memperbesar huruf Al-Qur'an",
    points: [
      "Di halaman baca Al-Qur'an, renggangkan dua jari untuk memperbesar tulisan, rapatkan untuk mengecilkan.",
      "Berlaku di keempat tampilan, termasuk artinya. Ukurannya diingat untuk bacaan berikutnya.",
    ],
  },
  {
    version: "0.65.0",
    date: "2026-12-27",
    title: "Naik paket sekarang benar-benar terasa",
    points: [
      "Layar selamat muncul saat mulai Trial Plus, jadi Plus, atau naik ke Pro AI, lengkap dengan yang baru terbuka.",
      "Warna aplikasi ikut paket: Gratis merah cerah, Plus maroon dan emas, Pro AI merah anggur dan emas terang.",
      "Tanda Plus atau Pro AI selalu terlihat di bawah logo.",
    ],
  },
  {
    version: "0.64.0",
    date: "2026-12-27",
    title: "Syarat Trial Plus lebih jelas",
    points: [
      "Trial Plus terbuka setelah 3 langkah awal selesai dan Anda mengisi EClub di 7 hari berbeda. Membuka aplikasi saja belum dihitung.",
      "Kemajuan syaratnya terlihat di halaman Paket dan Lihat fitur Plus.",
      "Trial yang sudah berjalan tidak berubah.",
    ],
  },
  {
    version: "0.63.0",
    date: "2026-12-27",
    title: "Semua aktivitas memberi makan Teman Tumbuh",
    points: [
      "Dzikir, doa, baca Al-Qur'an, bisnis, tugas Aktivitas, belajar, langkah mimpi, dan Diary sekarang jadi camilan Teman Tumbuh. Terisi sendiri.",
      "Avatar jadi lebih senang, tumbuh lebih cepat, dan hari itu dihitung hari terisi.",
      "Ketuk camilan bertanda +2 di Taman Tumbuh untuk mengambil poinnya. Gratis 1 camilan per hari, Plus dan Pro AI semuanya.",
      "Satu jenis camilan dihitung sekali sehari, jadi poin tidak dobel.",
    ],
  },
  {
    version: "0.62.0",
    date: "2026-12-27",
    title: "Belajar cara membaca tajwid",
    points: [
      "Panduan 9 hukum bacaan: kapan dibaca begitu, langkah membacanya, dan yang perlu diingat.",
      "Setiap hukum punya 2 contoh dari Al-Qur'an dengan tulisan cara bacanya dan suara Mahmoud Al-Husary.",
      "Buka dari halaman depan Al-Qur'an, tombol Tampilan, atau ketuk warna dan hukum bacaan di halaman tajwid.",
      "Gratis untuk semua anggota.",
    ],
  },
  {
    version: "0.61.0",
    date: "2026-12-27",
    title: "Perpanjang langganan jadi mudah",
    points: [
      "Langganan saya: kartu di Paket dan Profil yang menunjukkan paket Anda, aktif sampai kapan, dan tombol Perpanjang yang selalu ada.",
      "Beli lagi saat paket masih berjalan? Masa aktif bertambah. Tanggal barunya terlihat sebelum Anda bayar.",
      "Naik ke Pro AI: sisa Plus disimpan dan dilanjutkan setelah Pro AI selesai. Pindah ke Plus: dimulai setelah Pro AI selesai.",
      "Pengingat menyebut paket yang benar (Plus atau Pro AI), punya tombol, dan datang pagi hari.",
      "Angka di lonceng sekarang sama dengan jumlah yang belum dibaca di dalamnya.",
    ],
  },
  {
    version: "0.60.0",
    date: "2026-12-26",
    title: "Al-Qur'an dengan 4 tampilan",
    points: [
      "Tekan Tampilan di bawah halaman baca, lalu pilih: Arab saja, Arab dan arti, Arti per kata, atau Per kata + tajwid.",
      "Arti per kata: setiap kata Arab punya arti Indonesia tepat di bawahnya.",
      "Tajwid berwarna: 9 hukum bacaan diberi warna. Ketuk ayat untuk melihat hukum apa saja di dalamnya dan cara membacanya.",
      "Gratis: Arab saja serta Arab dan arti untuk 30 juz. Arti per kata dan tajwid terbuka di Al-Fatihah dan juz 30.",
      "Plus: arti per kata dan tajwid berwarna untuk 30 juz.",
    ],
  },
  {
    version: "0.59.2",
    date: "2026-12-26",
    title: "Al-Qur'an secantik mushaf cetak",
    points: [
      "Halaman berbingkai hias, tepi barisnya rata, dan nomor ayat di dalam bunga emas.",
      "Kepala surat baru: nama surat, jumlah ayat, dan tempat turunnya.",
      "Halaman dibuka dari kanan ke kiri: Berikutnya di kiri, Sebelumnya di kanan.",
    ],
  },
  {
    version: "0.59.1",
    date: "2026-12-26",
    title: "Al-Qur'an seperti mushaf",
    points: [
      "Halaman tampil utuh seperti mushaf cetak 604 halaman, pas satu layar. Nomor halaman dan tombol pindah ada di bawah.",
      "Tombol Lihat arti mengganti tampilan ke per ayat dengan Latin dan arti.",
      "Surat, ayat, juz, atau halaman yang dipilih selalu tampil paling atas.",
      "Tombol kembali lebih cepat dan selalu ke halaman depan Al-Qur'an. Akhir juz 30 punya tombol Tutup.",
      "Ikon Al-Qur'an muncul di Hari ini untuk yang memilih Islam.",
    ],
  },
  {
    version: "0.59.0",
    date: "2026-12-26",
    title: "Al-Qur'an di Ikhtiar Langit",
    points: [
      "Baca Al-Qur'an 30 juz dengan teks dan arti dari Kementerian Agama RI. Sumbernya tertulis di halaman baca.",
      "Pilih surat, ayat, juz, atau halaman dengan sekali tekan.",
      "Pasang tanda berhenti di ayat mana pun. Lanjut baca langsung kembali ke sana, juga dari HP lain.",
      "Suara qari menuntun ayat demi ayat, bisa diulang dan memberi waktu menirukan.",
      "Ada target harian, riwayat baca, dan hitungan khatam. Halamannya ikut mengisi Tantangan Tilawah.",
      "Setelah sekali dibuka, teksnya bisa dibaca tanpa internet.",
      "Plus: rencana khatam dengan tanggal selesai, catatan di ayat, dan simpan ayat tanpa batas.",
    ],
  },
  {
    version: "0.58.2",
    date: "2026-12-26",
    title: "Pusat Informasi lebih lengkap",
    points: [
      "Artikel baru: stok & hitung ulang, 8 Wheel & Wheel of Life, bantuan Pro AI di setiap fitur, dan berapa lama data disimpan.",
      "Panduan daftar akun, Asisten WhatsApp, pesanan, dan etalase dilengkapi langkahnya.",
    ],
  },
  {
    version: "0.58.1",
    date: "2026-12-26",
    title: "Dzikir sesudah sholat lebih lancar",
    points: ["Setelah satu bacaan selesai, layar lanjut sendiri ke bacaan berikutnya.", "Ketukan yang kebablasan tidak lagi menutup layar hitungan.", "Kartu yang diketuk selalu membuka bacaan itu. Yang sudah selesai bisa dibaca lagi tanpa menghapus tandanya."],
  },
  {
    version: "0.58.0",
    date: "2026-12-26",
    title: "Pesanan langsung jadi tugas tim",
    points: [
      "Catatan bisa ditulis per barang, misalnya nama dan nomor jersey. Di Kasir maupun toko online.",
      "Setelah dibayar, pilih Selesai atau Tambahkan ke Aktivitas. Isi pesanan langsung jadi poin tugas.",
      "Pilih kartu, petugas, dan deadline. Poin bisa diambil dari template. Setelah disimpan, Anda kembali ke Kasir.",
      "Status tugas terlihat di halaman Pesanan. Pekerjaan selesai, kasir dikabari.",
      "Pro AI: langkah kerja disusun dari isi pesanan.",
    ],
  },
  {
    version: "0.57.4",
    date: "2026-12-26",
    title: "Katalog toko lebih rapi",
    points: [
      "Kartu produk di toko dan Etalase sekarang sejajar seperti di marketplace, sepanjang apa pun nama produknya.",
      "Foto produk selalu kotak, walau ukuran foto aslinya berbeda.",
      "Harga coret tampil bersama persen potongannya.",
    ],
  },
  {
    version: "0.57.3",
    date: "2026-12-26",
    title: "Halaman depan, Fitur, dan Cerita dilengkapi",
    points: [
      "Halaman Cerita punya 3 bab baru: toko online, uang yang dipegang tim, dan shift kasir.",
      "Setiap fitur diceritakan di waktu yang tepat, sesuai paket yang sedang dipakai tokohnya.",
      "Halaman Fitur menambah Tim bisnis, Kalkulator HPP, dan gambar baru Ikhtiar Langit serta Ringkasan buku.",
      "Label Gratis dan Plus di halaman depan diperbaiki, termasuk Shift tim dan Backup otomatis.",
    ],
  },
  {
    version: "0.57.2",
    date: "2026-12-26",
    title: "Halaman Stok lebih rapi",
    points: [
      "Daftar belanja stok diringkas per produk, yang habis paling atas. Ketuk produknya untuk melihat ukuran.",
      "Daftar stok dikelompokkan per produk.",
      "Angka nilai stok tidak terpotong lagi di HP.",
    ],
  },
  {
    version: "0.57.1",
    date: "2026-12-26",
    title: "Pengingat sholat lebih pasti",
    points: ["Pengingat sholat tidak lagi mati sendiri setelah agama diganti lalu kembali ke Islam.", "Setiap pengingat sholat muncul dan berbunyi, walau notifikasi sebelumnya belum dibuka.", "Di bagian Pengingat ada waktu sholat berikutnya dan tombol untuk mencoba notifikasi di HP ini."],
  },
  {
    version: "0.57.0",
    date: "2026-12-26",
    title: "Paket hemat dari beberapa produk",
    points: [
      "Gabungkan beberapa produk jadi satu paket lewat Bisnisku > Produk > Buat paket.",
      "Paket tidak punya stok sendiri. Setiap paket terjual, stok tiap isinya berkurang, dan kembali bila dibatalkan.",
      "Isi paket dan tulisan Hemat tampil di Kasir, etalase, nota, dan pesan WhatsApp.",
      "Modal dan untung paket dihitung dari isinya.",
      "Pro AI: saran paket dari barang yang sering dibeli bersama.",
    ],
  },
  {
    version: "0.56.1",
    date: "2026-12-26",
    title: "Daftar bacaan di Main lebih ringkas",
    points: ["Bacaan dilipat per kategori. Ketuk kategorinya untuk membuka, lalu pilih kalimatnya.", "Setelah memilih, daftarnya terlipat lagi dan jumlah ucapan langsung terlihat."],
  },
  {
    version: "0.56.0",
    date: "2026-12-26",
    title: "Afirmasi lebih banyak, dan sesuai agamamu",
    points: ["Puluhan kalimat afirmasi baru, dengan kelompok khusus untuk laki-laki dan perempuan.", "Mimpi yang kamu tulis menjadi afirmasimu sendiri. Hanya tampil di akunmu.", "Jumlah ucapan di permainan bisa diatur, lengkap dengan sarannya.", "Pengingat, bacaan sendiri, dan semua kata di Ikhtiar Langit mengikuti agama yang dipilih.", "EClub meminta izin sebelum mencatat pilihan agama di data member. Bisa diubah kapan saja.", "Admin: unduh data member lebih lengkap, dan Blasting bisa disaring menurut jenis kelamin dan agama."],
  },
  {
    version: "0.55.1",
    date: "2026-12-26",
    title: "Tasbih lebih nyaman dipakai",
    points: ["Pilihan susunan dzikir sesudah sholat sekarang hanya dua: Singkat dan Lengkap.", "Angka hitungan pindah ke atas tasbih, dan tengahnya khusus untuk mengetuk.", "Getaran setiap ketukan lebih terasa. Bunyi ketukan bisa dinyalakan.", "Dzikir bisa dihitung dengan suara, sama seperti di permainan.", "Tombol kembali bertanya dulu, lalu balik ke daftar bacaan. Tombol Jeda pindah ke bawah tasbih."],
  },
  {
    version: "0.55.0",
    date: "2026-12-26",
    title: "Ikhtiar Langit: dzikir, shalawat, dan doa",
    points: [
      "Ikhtiar Langit: hitung Subhanallah, Alhamdulillah, dan Allahu Akbar 33x sesudah sholat, lalu ditutup tahlil. Kartunya berubah warna setiap selesai.",
      "Lebih dari 60 dzikir, shalawat, dan doa lengkap dengan arti, waktu membaca, jumlah, dan sumbernya, termasuk shalawat 1.000x, Nariyah, dan Munjiyat.",
      "Hitungan bisa dijeda. Halaman ditutup pun hitungannya tetap ada, dan HP mengingatkan untuk menyelesaikannya.",
      "Pengingat setiap waktu sholat sesuai kotamu, dan pengingat doa, dzikir, atau afirmasi di jam pilihanmu.",
      "Bacaan untuk Kristen, Katolik, Hindu, Buddha, Khonghucu, dan umum. Pilihan agama hanya terlihat olehmu.",
      "Halaman mimpi dan tantangan memberi saran bacaan yang cocok.",
      "Poin dari Doa & Afirmasi sekarang benar-benar masuk.",
    ],
  },
  {
    version: "0.54.1",
    date: "2026-12-25",
    title: "Modal produk lebih aman",
    points: ["Modal (HPP) dan resep produk hanya bisa dibaca pemilik dan tim bisnisnya. Pembeli hanya melihat harga jual."],
  },
  {
    version: "0.54.0",
    date: "2026-12-25",
    title: "Varian produk, unggah banyak produk, dan diskon yang jelas",
    points: [
      "Produk bisa punya ukuran, warna, rasa, dan pilihan lain sesuai jenisnya. Stok dan harga dihitung per varian, di Kasir maupun Etalase.",
      "Unggah banyak produk sekaligus: pilih fotonya, isi harga dan kategori, lalu simpan semua.",
      "Kategori produk gampang dipilih dan diberi saran, jadi tidak ada yang dobel atau tertinggal.",
      "Harga coret diganti Harga awal dan diskon. Isi harga setelah diskon atau persennya, sisanya dihitung sendiri.",
      "Pro AI: nama dan deskripsi produk bisa ditulis dari fotonya.",
    ],
  },
  {
    version: "0.53.0",
    date: "2026-12-25",
    title: "Backup & restore ikut semua fitur, termasuk Bisnis",
    points: [
      "Data Bisnis lengkap ikut backup dan bisa dipulihkan: penjualan, mutasi stok, pelanggan, operator & tim bisnis, jadwal shift, penggajian & slip.",
      "Data Bisnis hanya bisa di-backup dan dipulihkan oleh pemilik bisnisnya, karena berisi data pelanggan dan karyawan.",
      "Pemulihan tidak membuat transaksi, stok, atau uang tercatat dobel, dan tidak mengirim notifikasi ulang ke teman atau tim.",
      "Ikut juga: lokasi waktu sholat dan poin Tugas Rutin yang dibawa ke hari berikutnya.",
    ],
  },
  {
    version: "0.52.1",
    date: "2026-12-25",
    title: "Kategori toko lebih lengkap & ulasan Google",
    points: [
      "Kategori toko jauh lebih lengkap: jersey, hijab, sepatu, kafe, kue, elektronik, percetakan, salon, dan banyak lagi, masing-masing dengan gambar yang cocok.",
      "Halaman toko bisa menampilkan tombol ke ulasan Google. Cukup tempel link Google Maps di Pengaturan toko › Ulasan.",
    ],
  },
  {
    version: "0.52.0",
    date: "2026-12-25",
    title: "Koneksi bisnis satu tempat & jam kerja tim",
    points: [
      "Kantong uang, mimpi, Aktivitas, dan buku keuangan bisnis sekarang diatur di satu tempat: Bisnisku › Terhubung.",
      "Satu Aktivitas boleh punya beberapa peran sekaligus, mis. Marketing + Gudang + peran yang diketik sendiri.",
      "Gaji: tambah karyawan cukup ketuk nama dari tim bisnis. Yang belum punya akun tetap bisa diketik.",
      "Pemilik Aktivitas memilih jam kerja tim: per tugas (Mulai kerjakan), pakai shift, atau tanpa jam kerja. Tidak perlu dua tombol lagi.",
    ],
  },
  {
    version: "0.51.0",
    date: "2026-12-25",
    title: "Kasir lebih cepat, transaksi lebih aman",
    points: [
      "Kasir mengalir tiga langkah: Barang, Pelanggan, Bayar. Tombol kembali hanya mundur satu langkah, dan isian terakhir tetap ada walau aplikasi tertutup.",
      "Nama dan nomor HP pelanggan wajib diisi. Pelanggan lama muncul sendiri saat namanya diketik.",
      "Semua penjualan selalu terekam. Mengubah atau membatalkan transaksi harus menulis alasan dan di-ACC atasan dulu.",
      "Peran baru di Tim bisnis: Atasan, boleh menyetujui perubahan transaksi kasir.",
      "Nota lebih menarik: ada logo, nama usaha, dan ucapan terima kasih. Bisa dikirim sebagai gambar.",
      "Pilihan kantong hanya tampil kalau cara bayarnya sudah dihubungkan.",
    ],
  },
  {
    version: "0.50.0",
    date: "2026-12-25",
    title: "Shift tim dan Kasir lengkap",
    points: [
      "Shift untuk semua anggota tim bisnis: kasir, stok, dapur, siapa saja. Ada jadwal, libur, tukar orang, dan pengingat.",
      "Mulai dan Selesai shift dari HP masing-masing. Jam kerja, tugas, stok, dan penjualan tercatat per shift. Kasir menghitung uang laci saat pulang.",
      "Kasir punya cara bayar sendiri: tunai, QRIS, transfer, atau apa pun. Tiap cara menuju kantong Keuangan pilihan Anda, dan bisa dibagi dua.",
      "Pembeli online: tagihan dikirim ke WhatsApp, pesanannya masuk ke menu Pesanan.",
      "Nota memuat nama kasir dan jam. Kirim ke WhatsApp atau cetak ke printer Bluetooth (Android dan laptop).",
      "Laporan menampilkan penjualan per kasir, per shift, dan per cara bayar. Jam shift jadi saran di Gaji.",
    ],
  },
  {
    version: "0.49.0",
    date: "2026-12-25",
    title: "Tim bisnis dari Aktivitas",
    points: [
      "Saat membuat bisnis, langsung pilih: usaha sendiri atau \"saya hanya mengelola\". Bisa diubah kapan saja.",
      "Bisnisku › Tim menampilkan semua anggota Aktivitas yang terhubung. Ketuk orangnya untuk memberi tugas atau peran kasir, stok, laporan, gaji.",
      "Tugas dari bisnis masuk ke Hari ini orangnya, bisa dilaporkan dan di-ACC seperti tugas Aktivitas biasa.",
      "Akun gratis boleh ikut bekerja: 2 akun per bisnis untuk pemilik Plus, 5 untuk Pro AI. Anggota Plus tidak dihitung.",
    ],
  },
  {
    version: "0.48.0",
    date: "2026-12-25",
    title: "Profil toko lengkap",
    points: [
      "Logo, sampul, foto produk, galeri, dan foto profil sekarang bisa digeser, di-zoom, dan diputar sebelum disimpan. Foto lama juga bisa diatur ulang.",
      "Jam buka dipilih per hari: bisa ada istirahat, 24 jam, tanggal khusus, atau tutup sementara. Pembeli melihat Buka atau Tutup secara otomatis.",
      "Profil toko lebih lengkap: fasilitas, cara bayar, area layanan, tanya jawab, galeri, serta kabar & promo.",
      "Pembeli bisa memberi bintang dan ulasan memakai kode pesanan yang sudah selesai. Anda bisa membalasnya.",
      "Performa & QR: lihat berapa orang yang membuka toko dan menekan WhatsApp, lalu cetak QR toko.",
      "Pro AI: cerita usaha, kabar, dan balasan ulasan bisa ditulis AI.",
    ],
  },
  {
    version: "0.47.0",
    date: "2026-12-25",
    title: "Utang & piutang usaha",
    points: [
      "Tagihan & Piutang sekarang ada untuk setiap buku usaha, keluarga, kas, dan arisan, terpisah dari uang pribadi.",
      "Belanja stok dan bahan bisa Bayar nanti. Stok langsung bertambah, utangnya tercatat dan diingatkan.",
      "Pelanggan baru DP atau belum bayar? Pilih Bayar nanti / DP di Kasir atau Pesanan.",
      "Gaji yang belum dibayar ikut terhitung, ada tanggal gajian, dan kasbon karyawan bisa dipotong dari slip.",
      "Pro AI: foto nota supplier mengisi catatan utangnya.",
    ],
  },
  {
    version: "0.46.1",
    date: "2026-12-25",
    title: "Halaman program affiliate lebih hangat",
    points: [
      "Halaman eclub.co.id/ajak-tumbuh kini penuh karakter dan gambar aplikasi, dengan penjelasan program affiliate yang lebih ringkas.",
      "Bonus saat teman Anda ikut berbagi sekarang bernama Bonus Bertumbuh. Persen dan aturannya tetap sama.",
    ],
  },
  {
    version: "0.46.0",
    date: "2026-12-25",
    title: "Admin atur pohon affiliate dari daftar member",
    points: ["Admin bisa melihat semua member, Gratis maupun berbayar, beserta pengajaknya, lalu menggantinya langsung dari daftar. Member tanpa pengajak otomatis berada di bawah Admin EClub."],
  },
  {
    version: "0.45.0",
    date: "2026-12-25",
    title: "Papan peringkat affiliate dan halaman ajakannya",
    points: [
      "Di halaman Affiliate ada papan peringkat: siapa yang paling banyak mengajak teman bertumbuh, bulan ini dan sepanjang waktu.",
      "Yang dihitung hanya teman yang diajak langsung dan sudah membeli. Nama Anda disamarkan sampai Anda mengizinkannya.",
      "Halaman baru eclub.co.id/ajak-tumbuh menjelaskan program affiliate dengan bahasa sederhana.",
    ],
  },
  {
    version: "0.44.0",
    date: "2026-12-25",
    title: "Grup WhatsApp khusus",
    points: [
      `Member Plus dan Pro AI kini disebut ${SEBUTAN_MEMBER}, dan yang ikut affiliate disebut ${SEBUTAN_AFFILIATE}.`,
      "Ada grup WhatsApp khusus untuk masing-masing. Linknya dikirim setelah pembayaran dan muncul sebagai ajakan di aplikasi.",
      "Sudah masuk grup? Tekan Sudah bergabung, ajakannya tidak muncul lagi.",
    ],
  },
  {
    version: "0.43.0",
    date: "2026-12-25",
    title: "Affiliate: komisi selamanya",
    points: [
      "Sekali teman membayar lewat Anda, setiap transaksinya berikutnya jadi komisi Anda selamanya, selama Anda aktif Plus atau Pro AI.",
      "Teman yang datang lewat link Anda tetap tercatat milik Anda walau membayar dengan kode umum seperti NEWECLUB.",
      "Teman lupa memakai link Anda saat daftar? Admin kini bisa memasang pengajaknya.",
    ],
  },
  {
    version: "0.42.0",
    date: "2026-12-25",
    title: "Halaman Keuangan lebih simpel",
    points: [
      "Dompet ada di paling atas dan semuanya terlihat tanpa digeser. Kantongnya tepat di bawahnya.",
      "Uang Anda di usaha dan uang usaha di kantong Anda sekarang satu kartu, berdampingan dengan hitungan selisihnya. Ketuk angkanya untuk mengembalikan atau menyetor.",
      "Semua menu ada di satu tempat. Yang jarang dipakai ada di Menu lainnya. Tidak ada fitur yang dihapus.",
      "Grafik, rincian bulan, dan saringan riwayat dilipat. Ketuk untuk membukanya.",
    ],
  },
  {
    version: "0.41.0",
    date: "2026-12-25",
    title: "Ganti jenis catatan dari rekap klaim",
    points: [
      "Di Uang pribadi saya, tekan Ubah jenis catatan, centang beberapa sekaligus, lalu pilih Pindah dana saja, Pinjaman, atau Modal.",
      "Talangan juga bisa dijadikan pindah dana saja, jadi tidak ikut ditagih. Pengeluarannya tetap tercatat di usaha.",
      "Akibatnya ke utang usaha dan modal terlihat sebelum disimpan. Saldo kantong tidak berubah.",
    ],
  },
  {
    version: "0.40.0",
    date: "2026-12-24",
    title: "Talangan, pinjaman, dan modal jadi jelas",
    points: [
      "Talangan = belanja usaha yang dibayar pakai uang pribadi. Pinjaman = uang pribadi yang masuk ke kas usaha dan harus dikembalikan. Modal = uang yang tidak ditagih.",
      "Catatan modal bisa dilihat per orang, dan modal bisa dikembalikan sebagian atau semua.",
      "Talangan, pinjaman, dan modal otomatis masuk ke Tagihan & Piutang, Kekayaan bersih, dan Laporan.",
      "Halaman baru Ringkasan buku: uang masuk, keluar, saldo, modal, utang, dan piutang per orang, bisa dipilih waktunya.",
      "Pindah antar kantong tidak lagi bertanya modal atau pinjaman.",
      "Asisten Catat mengenali pindah dana, modal, pinjaman, dan utang-piutang, jadi tidak lagi tercatat sebagai pengeluaran.",
      "Ganti talangan di slip gaji sekarang mengurangi utang usaha ke karyawan dan tidak dihitung biaya dua kali.",
    ],
  },
  {
    version: "0.39.0",
    date: "2026-12-23",
    title: "Status per poin checklist",
    points: [
      "Pekerjaan bisa ditutup walau ada poin checklist yang belum selesai. Pilih kelanjutan tiap poin: dilanjutkan, dititipkan, tidak dikerjakan, ada kendala, atau ternyata sudah dikerjakan.",
      "Poin yang dilanjutkan otomatis masuk ke kartu lanjutan. Untuk tugas rutin, masuk ke checklist jadwal berikutnya tanpa dobel.",
      "Atasan melihat hasil dan alasan tiap poin. Poin yang sudah 3x ditunda ditandai merah.",
    ],
  },
  {
    version: "0.38.0",
    date: "2026-12-23",
    title: "Lapor pekerjaan belum selesai",
    points: [
      "Waktu kerja habis tapi tugas belum beres? Pilih lanjut besok, tanggal lain, tidak dikerjakan, ada kendala, atau lainnya, lalu tulis alasannya.",
      "Isiannya terbuka sendiri setelah Stop kerja, dan muncul di Hari ini mulai jam 16.00.",
      "Atasan langsung dikabari dan memilih: sudah dibaca, kerjakan besok, atau batalkan. Alasannya ikut di laporan PDF & PowerPoint.",
    ],
  },
  {
    version: "0.37.0",
    date: "2026-12-23",
    title: "Papan pengumuman di Aktivitas",
    points: [
      "Info penting untuk tim tampil paling atas di halaman aktivitas, dan di Hari ini sampai Anda menekan Sudah baca.",
      "Pemilik dan Pengelola melihat siapa yang belum baca, lalu mengingatkan sekali tekan.",
      "Bisa untuk semua anggota, orang tertentu, atau semua tim di bawah. Pengumuman lama hilang sendiri sesuai tanggalnya.",
    ],
  },
  {
    version: "0.36.0",
    date: "2026-12-23",
    title: "Laporan uang tim banyak item",
    points: [
      "Tim bisa melaporkan banyak uang masuk dan keluar dalam satu laporan, dari tugas atau lewat kartu Laporan uang di Aktivitas.",
      "Di Keuangan, cek per item: ACC bila benar, minta revisi bila tidak sesuai. Pelapor memperbaiki lalu mengajukan lagi.",
      "Membatalkan wajib memakai alasan, dan bisa meminta persetujuan pembuat laporan dulu.",
      "Uang tunai dan kantong usaha sekarang juga menunggu ACC. Untuk uang dari tugas, bisa dimatikan di pengaturan Aktivitas.",
    ],
  },
  {
    version: "0.35.0",
    date: "2026-12-23",
    title: "QRIS usaha masuk rekening pribadi",
    points: [
      "Hubungkan QRIS toko ke kantong pribadi Anda. Tim tinggal memilih nama QRIS saat melaporkan uang masuk.",
      "Laporannya muncul di Keuangan dan Hari ini. Cek rekening, lalu ACC atau tolak dengan alasan.",
      "Setelah di-ACC, tercatat di keuangan pribadi dan usaha sekaligus. Tim tidak melihat rekening atau saldo Anda.",
    ],
  },
  {
    version: "0.34.0",
    date: "2026-12-23",
    title: "Tindak lanjut di laporan tugas",
    points: [
      "Saat menekan Pekerjaan Selesai, tulis langkah berikutnya untuk anggota lain atau diri sendiri. Bisa banyak poin.",
      "Bisa diberi deadline. Tanpa deadline, poinnya muncul terus di Hari ini sampai dicentang.",
      "Orang yang dituju dikabari dan diingatkan, dan penulisnya tahu saat poinnya beres.",
    ],
  },
  {
    version: "0.33.0",
    date: "2026-12-23",
    title: "Hitung gabungan uang pribadi & uang usaha",
    points: [
      "Uang pribadi di usaha dan uang usaha di kantong pribadi bisa dihitung bersama, jadi terlihat masih kurang atau sisa berapa.",
      "Ini pilihan per usaha. Bawaannya tetap terpisah, dan bisa dipisahkan lagi kapan saja.",
      "Plus: lunasi keduanya sekali tekan tanpa uang berpindah, bisa dibatalkan. Selisihnya ikut di rekap klaim.",
    ],
  },
  {
    version: "0.32.1",
    date: "2026-12-23",
    title: "Ucapan semangat tidak dobel lagi",
    points: ["Setelah mencatat uang, ucapan semangat hanya muncul satu kali."],
  },
  {
    version: "0.32.0",
    date: "2026-12-22",
    title: "Menu baru: Pengingat",
    points: [
      "Catat langganan, pajak, SIM, sewa, dan lainnya sekali saja. EClub yang mengingatkan.",
      "Tekan Selesai, uangnya tercatat di Keuangan dan jadwal berikutnya dibuat sendiri.",
      "Gratis 1 pengingat pada hari H. Plus tanpa batas, sejak H-30, sampai selesai.",
    ],
  },
  {
    version: "0.31.1",
    date: "2026-12-22",
    title: "Halaman Semua Fitur dan Cerita diperbarui",
    points: [
      "Halaman Semua Fitur punya bagian Tantangan sendiri, daftar Yang baru, dan gambar layar terbaru.",
      "Cerita Rina kini memuat tantangan sholat tepat waktu, tasbih digital, rekap klaim, dan pilihan mulai dari mana.",
    ],
  },
  {
    version: "0.31.0",
    date: "2026-12-22",
    title: "Setup dulu, baru pilih mulai dari mana",
    points: [
      "Urutan baru: tulis 1 mimpi, Cek Posisi, Kenali EClub. Setelah Teman Tumbuh lahir, baru pilih mau mulai dari mana.",
      "Member yang sudah memilih atau sudah setengah jalan tidak kehilangan kemajuan.",
    ],
  },
  {
    version: "0.30.0",
    date: "2026-12-22",
    title: "Tantangan dan kebiasaan jadi satu tempat",
    points: [
      "Tantangan dan kebiasaan sekarang satu menu. Tantangan ada batas harinya, kebiasaan tetap tidak ada batasnya. Semua kebiasaan dan riwayat lama tetap ada.",
      "Tantangan selesai? Cukup satu ketukan untuk menjadikannya kebiasaan tetap. Kebiasaan lama juga bisa dijadikan tantangan.",
      "Selama ada tantangan, Misi harian diam dulu supaya lebih fokus. Poin dan peti tetap bisa diambil lewat satu tombol.",
      "Tantangan terisi sendiri dari fitur lain: menabung untuk mimpi, laporan uang, dan pelajaran yang selesai.",
      "Tantangan tampil di halaman Mimpi dan di Evaluasi minggu ini. Ceritanya bisa disimpan ke Diary, dan Plus bisa membagikannya ke Linimasa (ibadah tetap pribadi).",
      "Target Harian berganti nama menjadi Target Jualan.",
    ],
  },
  {
    version: "0.29.0",
    date: "2026-12-22",
    title: "Mau mulai dari mana?",
    points: [
      "Setelah daftar, cukup pilih mau mulai dari mana: atur keuangan, kerja bareng tim, kelola usaha, wujudkan mimpi, atau bangun kebiasaan baik. EClub langsung membuka bagian itu.",
      "Langkah pertama setup menyesuaikan pilihan Anda, jadi yang datang untuk keuangan atau tim tidak harus menulis mimpi dulu.",
      "Bisa dilewati, dan bisa diganti kapan saja lewat menu Langkah Awal. Yang daftar dari undangan tim langsung masuk ke timnya.",
    ],
  },
  {
    version: "0.27.0",
    date: "2026-12-22",
    title: "Evaluasi tantangan, laporan PDF, dan satu Tantangan saja",
    points: [
      "Evaluasi tantangan: seberapa teratur, hari dan waktu yang sering terlewat, perubahan perasaan, dan saran langkah berikutnya.",
      "Tulis rencana selanjutnya, lalu jalani lagi tantangan yang sama dengan lama baru dalam satu ketukan.",
      "Plus: unduh laporan tantangan jadi PDF. Pro AI: ulasan pribadi dari laporan dan catatanmu.",
      "Tantangan Tahunan dihilangkan karena hampir sama dengan Tantangan. Peringatan tabungan tertinggal dan saran AI pindah ke halaman Mimpi.",
      "Halaman Mimpi menampilkan tantangan yang tersambung, dan bisa memulai yang baru dari sana.",
      "EClub memperbarui diri saat dibuka kembali setelah ada versi baru, jadi tidak lagi menampilkan layar lama.",
    ],
  },
  {
    version: "0.26.0",
    date: "2026-12-22",
    title: "Pengingat tantangan & waktu sholat sesuai kota",
    points: [
      "HP mengingatkan tepat saat masuk waktu sholat di kotamu. Lokasi bisa dari HP atau pilih kota sendiri.",
      "Tantangan lain diingatkan di jam pilihanmu. Kalau sudah diisi, pengingatnya diam sendiri.",
      "Jam sholat tampil di tantangan dan Mode Fokus, jadi terlihat mana yang berikutnya.",
      "Plus: sampai 3 jam pengingat per tantangan, atau diingatkan 5 sampai 15 menit sebelum waktu sholat.",
      "Pro AI: tantangan hari ini ikut di ringkasan pagi WhatsApp, cukup satu pesan sehari.",
      "Tantangan kini satu tempat: Tantangan Tahunan berganti nama menjadi Wujudkan mimpi dan masuk ke daftar yang sama. Yang sudah berjalan tetap lanjut.",
    ],
  },
  {
    version: "0.25.0",
    date: "2026-12-22",
    title: "Tantangan dengan Mode Fokus",
    points: [
      "Menu baru Tantangan: pilih dari daftar (ibadah, kesehatan, keuangan, belajar, keluarga, pekerjaan) atau tulis sendiri di Plus.",
      "Beberapa tantangan bisa berjalan bersama dengan lama masing-masing: hari, bulan, atau tahun. Selalu ada saran lamanya.",
      "Mode Fokus: saat EClub dibuka, yang tampil lebih dulu hanya yang perlu dilakukan saat itu. Tombol \"Buka pekerjaan dulu\" selalu ada.",
      "Laporan harian kurang dari 1 menit: centang atau isi angka, perasaan, dan catatan bila mau.",
      "Hari yang terlewat tidak mengulang dari nol, cukup diganti satu hari di akhir. Bisa dibuat lebih ringan, dijeda, atau mulai lagi.",
      "3 lencana baru untuk 7, 21, dan 40 hari.",
    ],
  },
  {
    version: "0.24.0",
    date: "2026-12-22",
    title: "Riwayat per kantong & semua catatan bisa diubah",
    points: [
      "Riwayat keuangan bisa disaring per dompet dan per kantong, lengkap dengan uang masuk, keluar, dan saldo kantong itu.",
      "Semua jenis catatan kini bisa diubah, termasuk pindah dana, tambah modal, pinjaman, dan talangan. Tidak perlu hapus lalu catat ulang.",
      "Biaya usaha yang terlanjur dicatat dari kantong usaha bisa diganti menjadi dibayar pakai uang pribadi, dan sebaliknya. Hutang usaha ke Anda ikut menyesuaikan.",
    ],
  },
  {
    version: "0.23.0",
    date: "2026-12-22",
    title: "Klaim uang pribadi & kantong yang hanya dicatat",
    points: [
      "Top up kas usaha dari uang pribadi kini bisa dipilih: modal, atau pinjaman yang nanti diganti ke Anda.",
      "Top up lama yang terlanjur tercatat modal bisa dijadikan pinjaman, cukup dicentang.",
      "Halaman baru \"Uang pribadi saya\" di tiap buku usaha: total yang belum diganti. Plus: rekap per bulan, PDF, dan kirim lewat WhatsApp.",
      "Kantong usaha bisa ditandai \"hanya dicatat\", misalnya rekening pemilik yang tidak Anda pegang. Omzet tetap terhitung, total uang hanya yang benar-benar dipegang.",
      "Perbaikan: pilihan \"Dibayar pakai\" kantong pribadi tidak hilang lagi saat isian Catat dilanjutkan.",
    ],
  },
  {
    version: "0.22.3",
    date: "2026-12-22",
    title: "Menggambar lebih nyaman di Halaman Kreatif",
    points: [
      "Kertas tidak lagi tercoret saat menggulir. Halaman baru bisa ditulisi setelah Anda memilih pulpen atau alat lain.",
      "Menggambar di layar penuh. Tombol pena bulat di kanan bawah membuka pilihan alat, warna & tempelan. Tombol centang di sebelahnya = selesai menggambar.",
      "Perbesar kertas untuk detail: cubit dengan 2 jari, atau tombol - dan + di atas.",
    ],
  },
  {
    version: "0.22.2",
    date: "2026-12-22",
    title: "Tombol Diary pindah ke dekat tombol +",
    points: ["Di Linimasa, tombol Diary kini bulat berwarna emas di atas tombol +, mudah dijangkau jempol. Tombolnya hilang sementara saat pilihan + dibuka."],
  },
  {
    version: "0.22.1",
    date: "2026-12-22",
    title: "Diary lebih mudah ditemukan",
    points: ["Tombol kecil Diary di kanan atas Linimasa: sekali ketuk langsung ke buku harian Anda. Isinya tetap rahasia."],
  },
  {
    version: "0.22.0",
    date: "2026-12-21",
    title: "Halaman Kreatif di Diary",
    points: [
      "Jurnal gambar seperti di buku: pilih kertas, lalu tulis dan gambar dengan pulpen, spidol, stabilo, crayon, atau kuas, dengan banyak warna dan ketebalan.",
      "Tempel stiker (termasuk kata semangat), selotip hias, potongan kertas, tulisan tangan, dan foto. Semua bisa digeser, diputar, dan diperbesar.",
      "Tetap rahasia di Diary berkunci PIN. Mau pamer? Bagikan salinan gambarnya ke Linimasa teman dekat atau Komunitas, atau unduh untuk Instagram/WA.",
      "Gratis 3 halaman per bulan. Plus tanpa batas dengan semua alat, warna, dan stiker. Pro AI: AI membaca tulisan tangan dan membuat kata penyemangat.",
    ],
  },
  {
    version: "0.21.0",
    date: "2026-12-21",
    title: "Mulai cukup 3 langkah",
    points: [
      "Setup awal kini cukup 3 langkah ringan (±7 menit): Cek Posisi, tulis 1 mimpi, lalu kenali cara EClub bekerja.",
      "Menulis mimpi lebih mudah: pilih contoh (umroh, usaha, rumah, pendidikan anak, bebas utang, dan lainnya). Langkah kecilnya sudah disiapkan, dana & tanggal boleh diisi nanti.",
      "Halaman baru Kenali EClub: satu putaran harian Mimpi → Hari ini → Keuangan → Teman Tumbuh → Rapor Mingguan, plus fitur lain yang tersambung.",
      "Isian lain (keuangan, potensi diri, rencana income, kebiasaan) pindah ke Lengkapi kapan saja. Taman Tumbuh menyarankan satu per satu.",
    ],
  },
  {
    version: "0.20.0",
    date: "2026-12-21",
    title: "Doa & Afirmasi: lebih responsif + tasbih digital",
    points: [
      "Mode suara lebih cepat: avatar bergerak begitu katamu terdengar, boleh mengucapkan terus tanpa jeda. Ada gelombang suara di dekat avatar saat HP mendengarmu.",
      "Dzikir dihitung dari kata kuncinya, misalnya setiap kata Subhanallah = satu.",
      "Cara main baru: Ketuk tasbih. Bulatan tasbih berputar satu butir setiap diketuk, cocok di tempat ramai atau di HP yang belum bisa mengenali suara.",
    ],
  },
  {
    version: "0.19.0",
    date: "2026-12-21",
    title: "Kategori sendiri & Riwayat lebih rapi",
    points: [
      "Buat kategori keuangan sendiri lengkap dengan ikon, langsung dari lembar Catat. Ganti nama atau sembunyikan kategori yang tidak dipakai di Keuangan › Kategori.",
      "Riwayat keuangan di HP kini mudah dibaca: nama catatan dan kantong tampil lebih lengkap. Ketuk catatan untuk Ubah, Bukti, atau Hapus.",
      "Isian Catat tidak hilang lagi saat lembar tertutup atau halaman tergeser kembali. Isian baru dihapus saat menekan tanda silang (X).",
    ],
  },
  {
    version: "0.18.3",
    date: "2026-12-21",
    title: "Laporan affiliate untuk admin",
    points: ["Admin bisa melihat laporan per affiliate: siapa mengajak siapa, jumlah orang per tingkat, hasil, saldo, dan komisi terbaru."],
  },
  {
    version: "0.18.2",
    date: "2026-12-21",
    title: "Catatan versi hanya untuk admin",
    points: [
      "Kartu Apa yang baru, nomor versi, dan halaman catatan pembaruan kini hanya terlihat oleh admin.",
      "Admin bisa menampilkannya lagi untuk semua member lewat Admin › Paket › Catatan versi.",
    ],
  },
  {
    version: "0.18.1",
    date: "2026-12-21",
    title: "Bonus Bertumbuh 3 tingkat",
    points: [
      "Teman Anda ikut membagikan EClub? Anda dapat bonus 5% dari pembelian teman mereka, dan 2% satu tingkat lagi. Berhenti di tingkat 3.",
      "Halaman Affiliate kini menampilkan teman yang ikut bertumbuh, hasil per tingkat, dan kalkulator untuk menghitung potensi bonus Anda.",
      "Semua bonus hanya dari pembelian nyata, bukan dari mengajak daftar.",
    ],
  },
  {
    version: "0.18.0",
    date: "2026-12-21",
    title: "Affiliate adil: masa kunci 60 hari",
    points: [
      "Teman yang daftar lewat link Anda terkunci sebagai ajakan Anda selama 60 hari. Kapan pun ia beli di masa itu, komisinya milik Anda, tidak bisa direbut link atau kupon member lain.",
      "Halaman Affiliate menampilkan berapa teman yang masih terkunci ke Anda beserta sisa harinya, supaya Anda bisa menyapa mereka sebelum waktunya habis.",
      "Lewat 60 hari tanpa membeli, kunci lepas: kupon atau link yang dipakai saat bayar yang menang.",
    ],
  },
  {
    version: "0.17.3",
    date: "2026-12-21",
    title: "Cerita jadi milik Anda",
    points: [
      "Halaman Cerita: isi nama, nama usaha, dan pilih produk atau jasa, ceritanya langsung berubah sesuai Anda.",
      "Bab baru: kenali diri lewat tes di awal, arisan & kas pengajian, Linimasa ala Path, lomba bisnis dengan CV siap unduh, dan mimpi-mimpi baru setelah mimpi pertama tercapai.",
      "Kartu penawaran hemat dengan kode kupon, plus pilihan coba gratis dulu.",
      "Member affiliate: halaman Cerita dan Semua Fitur kini ada di pilihan link untuk dibagikan.",
    ],
  },
  {
    version: "0.17.2",
    date: "2026-12-21",
    title: "Cerita Rina",
    points: [
      "Halaman baru eclub.co.id/cerita: perjalanan 12 bulan seorang pemakai EClub (tokoh ilustrasi), dari masalah sehari-hari sampai mimpi tercapai.",
      "Semua fitur muncul di ceritanya, lengkap dengan jawaban atas keraguan yang biasa muncul, seperti takut tidak konsisten atau data hilang.",
    ],
  },
  {
    version: "0.17.1",
    date: "2026-12-21",
    title: "Halaman Semua Fitur",
    points: [
      "Halaman baru eclub.co.id/fitur: semua fitur EClub lengkap dengan gambar layar, label Gratis/Plus/Pro AI, dan cara setiap fitur saling tersambung.",
      "Cocok dibagikan ke teman yang ingin tahu isi EClub sebelum mendaftar.",
    ],
  },
  {
    version: "0.17.0",
    date: "2026-12-21",
    title: "Backup & Restore ke Google Drive",
    points: [
      "Profil › Backup & Restore: simpan semua data (Aktivitas, Keuangan, Mimpi, Diary, Bisnisku, Linimasa, bukti) sebagai Excel rapi di Google Drive Anda. Gratis untuk semua.",
      "Pilih bagian yang mau di-backup. Folder tersusun rapi: EClub Backup › tanggal jam. Link bukti di Excel membuka salinan bukti di Drive Anda.",
      "Terlihat kapan terakhir backup, dengan tombol Lihat folder backup.",
      "Plus & Pro AI: backup otomatis setiap hari, minggu, bulan, atau pilih sendiri, berjalan dini hari saat Anda tidur.",
      "Pulihkan dari backup sekali tekan: data kembali seperti semula, termasuk anggota tim dan mention tugas.",
      "Pengingat lewat lonceng, notifikasi HP, email, dan WhatsApp: langganan hampir habis, catatan lama akan dihapus, dan ajakan backup.",
    ],
  },
  {
    version: "0.16.0",
    date: "2026-12-21",
    title: "Bisnis terhubung penuh",
    points: [
      "Bisnisku › Terhubung: satu bisnis bisa dihubungkan ke banyak Aktivitas (produksi, marketing, …) dan banyak buku keuangan.",
      "Pilihan \"Saya hanya mengelola\": uang, stok, dan gaji bisnis milik orang lain tidak dihitung sebagai kekayaan Anda.",
      "Bisnisku › Produksi: isi bahan & resep, HPP per produk terhitung sendiri. Stok menipis → tim produksi diberi tahu + usulan tugas. Selesai → isi jumlah jadi, stok bertambah dan bahan berkurang otomatis.",
      "Stok kini menampilkan HPP, harga jual, untung per produk, dan potensi untung.",
      "Laporan: laba setelah perkiraan pajak + usulan zakat & pembagian laba (dana darurat, kebutuhan harian, mimpi, modal) yang sekali klik jadi catatan Keuangan & tabungan mimpi.",
      "Bisnisku › Legal & Pajak: perkiraan pajak sesuai bentuk usaha dan checklist izin per kategori (NIB, halal, PIRT, BPOM, merek, dll). Pro AI menilai kelayakan & izin yang perlu diurus.",
      "Pemberitahuan bisnis lewat HP, WhatsApp, atau email, plus pengingat tenggat produksi 3 hari, 1 hari, dan hari H.",
      "Peta alur & tutorial Bisnisku supaya mudah dipahami (bisa dilihat akun Gratis).",
    ],
  },
  {
    version: "0.15.4",
    date: "2026-12-20",
    title: "Tombol simpan lebih cepat",
    points: ["Catat keuangan, tambah tugas, ubah tugas, checklist, dan komentar kini langsung selesai. Halaman diperbarui sendiri sesaat kemudian.", "Simpan semua (banyak transaksi sekaligus) jauh lebih cepat.", "Kalau sinyal lambat, muncul tulisan \"Masih menyimpan…\". Lewat 15 detik, tombol berhenti berputar dan ada tombol Muat ulang."],
  },
  {
    version: "0.15.3",
    date: "2026-12-20",
    title: "Linimasa terhubung ke CV, Acara, dan Keuangan",
    points: ["Setelah membagikan momen seperti \"jadi pembicara pelatihan UMKM di Jogja\", EClub menawarkan: masukkan ke CV Saya, jadikan Acara, catat uang masuk/keluar, atau buat Aktivitas/Project.", "Tidak ada yang tersimpan sebelum Anda menekan tombolnya. Nominal uang tidak pernah tampil di Linimasa.", "Berlaku untuk member Plus dan Pro AI yang membagikan momen. Akun Gratis tetap bisa melihat momen teman."],
  },
  {
    version: "0.15.2",
    date: "2026-12-20",
    title: "Filter notifikasi & pengingat afirmasi",
    points: ["Di lonceng ada pilihan Semua atau Belum dibaca, jadi yang perlu dibaca mudah ditemukan.", "Tiap pagi dan sore, saat membuka aplikasi, muncul pengingat kecil untuk main Doa & Afirmasi. Kalau sudah main di pagi atau sore itu, pengingat tidak muncul lagi."],
  },
  {
    version: "0.15.1",
    date: "2026-12-20",
    title: "Keuangan lebih rapi",
    points: ["Menu yang berlaku untuk semua uang (kekayaan bersih, tagihan & piutang, laporan, keuangan project, buku bersama) kini ada satu tempat di bagian paling atas Keuangan.", "Dompet Pribadi, usaha, keluarga, dan kas hanya menampilkan uangnya sendiri, jadi tidak ramai lagi.", "Grafik tren kekayaan bersih pindah ke halaman Kekayaan bersih."],
  },
  {
    version: "0.15.0",
    date: "2026-12-20",
    title: "Mimpi Bersama",
    points: ["Ajak teman atau keluarga ke mimpi Anda lewat username, bisa lebih dari satu orang. Cocok untuk liburan bareng, umrah sekeluarga, atau kado patungan.", "Tiap orang mencatat setorannya sendiri: berapa dan disimpan di mana. Semua bisa melihat siapa sudah menabung berapa.", "Ada saran patungan adil per orang per bulan, langkah bersama yang bisa dicentang siapa saja, dan notifikasi setiap ada setoran.", "Setoran dari kantong sendiri ikut ditandai di Keuangan.", "Gratis: bisa diajak dan ikut menabung. Plus: mengajak sampai 10 teman. Pro AI: tanpa batas + saran patungan AI."],
  },
  {
    version: "0.14.0",
    date: "2026-12-20",
    title: "Laporan keuangan siap unduh PDF",
    points: ["Rekening koran per kantong dengan saldo berjalan, plus arus kas dan laba rugi, rapi dalam satu PDF.", "Pilih bulan, tahun, atau tanggal bebas. Excel juga memuat rekening koran.", "Gratis: rekening koran bulan ini. Plus: semua laporan dan periode bebas."],
  },
  {
    version: "0.13.0",
    date: "2026-12-20",
    title: "Dua permainan baru di Doa & Afirmasi",
    points: ["Tangkap bintang: tiap ucapan, satu bintang jatuh dan avatar menangkapnya dengan keranjang emas di langit malam.", "Balon terbang: tiap ucapan, balon bertambah dan avatar terbang makin tinggi melewati awan.", "Tetap tanpa kalah, dan poinnya memakai tarif hemat yang sama."],
  },
  {
    version: "0.12.2",
    date: "2026-12-20",
    title: "Game Doa & Afirmasi lebih cepat",
    points: ["Avatar langsung bergerak begitu ucapanmu mulai terdengar, tanpa menunggu kalimat selesai."],
  },
  {
    version: "0.12.1",
    date: "2026-12-20",
    title: "Diary makin terhubung",
    points: ["Hari ini mengingatkan Kilas Balik Diary (seminggu, sebulan, setahun lalu) tanpa menampilkan isinya (Plus).", "Selesai bercerita ke Tumbu, ada tombol untuk melanjutkan cerita panjang di Diary."],
  },
  {
    version: "0.12.0",
    date: "2026-12-20",
    title: "Diary: buku harian rahasia",
    points: ["Menu baru Diary: tulis bebas cerita dan keluh kesah, lengkap dengan hari, tanggal, jam, dan suasana hati.", "Kunci dengan PIN. Saat terkunci, isinya tidak bisa dibuka siapa pun walau HP dipinjam.", "Pilih desain kertas: bergaris, polos, titik-titik, kotak, kertas lawas, pastel, atau malam.", "Catatan bisa diubah, dihapus, dijadikan rencana besok, disimpan ke Jurnal Syukur, atau dibagikan ke Linimasa bila Anda mau.", "Menulis Diary ikut mengisi hari Anda dan memberi poin Teman Tumbuh."],
  },
  {
    version: "0.11.3",
    date: "2026-12-20",
    title: "Username saat daftar & ajakan teman",
    points: ["Akun baru langsung memilih username di langkah Lengkapi data diri. Username dipakai teman untuk mengajak Anda.", "Ajakan berteman Linimasa kini masuk lonceng dan notifikasi HP, plus kartu Terima / Tolak di Hari ini."],
  },
  {
    version: "0.11.2",
    date: "2026-12-20",
    title: "Check-in lebih lengkap & atur foto",
    points: ["Check-in menampilkan tempat sekitar (kafe, masjid, kantor, toko) dalam radius sekitar 1 km, urut dari yang terdekat.", "Bisa ketik nama tempat untuk mencari, tetap hanya tempat yang dekat.", "Ganti sampul atau foto profil: geser dan perbesar dulu, tekan OK, baru tampil."],
  },
  {
    version: "0.11.1",
    date: "2026-12-20",
    title: "Linimasa lebih lengkap",
    points: ["Menu Aktivitas langsung membuka Linimasa. Kelola aktivitas satu ketuk di tab sebelah.", "Ganti sampul dan foto profil langsung dari Linimasa.", "Syukur harian dan kebiasaan lengkap bisa muncul otomatis di Linimasa. Momen \"bersyukur\" ikut masuk Jurnal Syukur.", "Check-in lebih andal (server peta cadangan).", "Pemberitahuan di Kelola aktivitas dipersingkat, tekan Lihat semua untuk sisanya."],
  },
  {
    version: "0.11.0",
    date: "2026-12-20",
    title: "Linimasa ala Path",
    points: ["Aktivitas › Linimasa: bagikan momen ke teman dekat (maks 150) lewat tombol + : foto, sama siapa, check-in, lagu/buku/film, pikiran, tidur/bangun.", "Check-in hanya tempat asli di sekitar GPS Anda. Lokasi disimpan kasar.", "5 reaksi, komentar, dan jumlah teman yang sudah melihat. Capaian (mimpi tercapai, lulus langkah) bisa muncul otomatis, hanya yang Anda pilih.", "Kilas balik momen setahun lalu di Hari ini. Gratis: lihat + reaksi + terima ajakan. Plus: semuanya. Pro AI: rangkuman bulanan."],
  },
  {
    version: "0.10.0",
    date: "2026-12-20",
    title: "Doa & Afirmasi lebih nyaman, poin lebih berharga",
    points: ["Pilih bacaan dan permainan dulu, lihat contohnya bergerak, lalu tekan Mulai main.", "Mode Afirmasi positif saja untuk semua keyakinan.", "Doa harian baru: untuk orang tua, keluarga, dimudahkan urusan, ilmu, dan keteguhan hati. Selesai doa, avatar dapat piala.", "Lompat kini benar-benar melewati rintangan, dan panah memecahkan balon.", "Poin lebih hemat supaya barang di Toko terasa berharga. Poin lama tidak berkurang.", "Teman Tumbuh tumbuh pelan dari laporan harianmu sejak ia lahir, jadi terasa setiap hari."],
  },
  {
    version: "0.9.0",
    date: "2026-12-20",
    title: "Game Doa & Afirmasi",
    points: ["Taman Tumbuh › Main Doa & Afirmasi: ucapkan dzikir, doa, atau afirmasi, avatarmu ikut melompat, memotong buah, atau memanah bintang.", "Tidak ada kalah. Selesai, muncul ayat penutup yang menenangkan, Amalan Baik tercatat, dan dapat poin.", "Suara tidak direkam dan tidak dikirim ke server EClub. Bisa juga pakai tombol tahan.", "Khusus Plus ke atas: semua bacaan, permainan, level, Laporan Amalan (akun Gratis bisa melihat pilihannya). Pro AI: afirmasi pribadi."],
  },
  {
    version: "0.8.0",
    date: "2026-12-20",
    title: "Gaji karyawan & slip gaji",
    points: ["Bisnisku › Gaji: hitung gaji pokok, tunjangan, lembur, bonus, kasbon, PPh 21, dan BPJS. Semua angka bisa diubah.", "Saran lembur & bonus dari jam kerja dan tugas selesai di Aktivitas.", "Bayar sekali tekan: tercatat di Keuangan, slip PDF langsung sampai ke HP karyawan.", "Karyawan (akun Gratis juga) melihat slipnya di Profil › Slip gaji saya."],
  },
  {
    version: "0.7.0",
    date: "2026-12-20",
    title: "Banyak bisnis & operator",
    points: ["Punya lebih dari satu usaha? Kelola semuanya dari Bisnisku, pindah dengan sekali ketuk.", "Ringkasan omzet semua usaha dalam satu kartu.", "Tunjuk karyawan jadi operator kasir, stok, atau laporan. Mereka memakai akun sendiri (boleh gratis) dan tidak melihat saldo Anda."],
  },
  {
    version: "0.6.0",
    date: "2026-12-19",
    title: "Cadangan data & catatan pembaruan",
    points: ["Data Anda dicadangkan otomatis tiap malam.", "Halaman Pembaruan ini: lihat apa yang baru di EClub.", "Pengamanan tambahan untuk impor kalender dan form pesanan."],
  },
  {
    version: "0.5.0",
    date: "2026-12-14",
    title: "Taman Tumbuh",
    points: ["Teman Tumbuh: avatar yang ikut tumbuh bersama Anda, 12 tahap, peta, poin, dan koleksi.", "Cerita ke Tumbu, target harian, lencana, papan juara, musim.", "Hadiah ulang tahun: diskon khusus tahunan.", "Notifikasi langsung membuka kartu tugas yang dimaksud."],
  },
  {
    version: "0.4.0",
    date: "2026-12-11",
    title: "Aktivitas tim yang rapi",
    points: ["Tampilan Sederhana untuk akun Gratis.", "Checklist bergrup, bukti wajib per poin (simpan ke Google Drive), ACC atasan.", "Laporan Aktivitas PDF/PowerPoint, Catatan Rapat, Timer kerja & presensi.", "Uang dari tugas, Tugas Rutin terlewat, arsip otomatis.", "Pusat Informasi + Salsa, tur sambutan, halaman lebih cepat, audit keamanan."],
  },
  {
    version: "0.3.0",
    date: "2026-12-07",
    title: "Bisnis & pembayaran",
    points: ["Etalase Bisnis, Kartu Member, dan Bisnisku (kasir, stok, pelanggan).", "Bayar QRIS otomatis (Mutasiku).", "Foto nota per item, lonceng pemberitahuan, notifikasi iPhone.", "Pengelola Aktivitas, template checklist, Tugas Rutin, Aktivitas Induk.", "Sumber pendaftar (UTM) dan kupon."],
  },
  {
    version: "0.2.0",
    date: "2026-12-01",
    title: "Hari ini, Aktivitas, dan Pro AI",
    points: ["Hari ini dan Home ditata ulang tanpa tumpang tindih.", "Aktivitas (tim, keluarga, kuliah, komunitas) menggantikan Tim.", "Paket Gratis, Plus (+ coba 7 hari), dan Pro AI dengan kredit AI.", "Acara + sinkron kalender, masuk dengan Google, catat banyak sekaligus.", "CV Saya, Asisten WhatsApp, ringkasan pagi."],
  },
  {
    version: "0.1.0",
    date: "2026-11-21",
    title: "Fondasi EClub",
    points: ["Daftar & masuk, Cek Posisi di peta SEF, kelas bertahap.", "Mimpi, kebiasaan, syukur, Wheel of Life, Tes Gaya Diri (DISC).", "Keuangan pribadi: kantong, tagihan, utang-piutang, laporan.", "Notifikasi HP dan WhatsApp, komunitas, event."],
  },
];
