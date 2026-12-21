/**
 * Isi halaman /fitur ("Semua fitur EClub, selengkap-lengkapnya"). Halaman ini terpisah dari halaman depan:
 * boleh panjang, setiap fitur dijelaskan + gambar layar asli (public/fitur/*.webp, data contoh) + keterkaitannya.
 * Saat fitur berubah: perbarui file ini bersama lib/all-in-one.ts, landing, /fitur-plus, /paket, dan lib/guide.ts.
 * `feature` = kunci fitur di Admin > Paket: bila Gratis 0, label otomatis jadi "Plus".
 */
export type FTier = "Gratis" | "Plus" | "Pro AI" | "Gratis + Plus";
export type FItem = { t: string; d: string; tier: FTier; feature?: string; ai?: boolean };
export type FShot = { src: string; cap: string };
export type FSection = {
  id: string;
  emoji: string;
  nav: string;
  eyebrow: string;
  title: string;
  accent: string;
  desc: string;
  shots: FShot[];
  items: FItem[];
  /** Keterkaitan: id bagian lain + kalimat singkat apa yang tersambung. */
  links: { to: string; t: string }[];
  /** Kemudahan: hal kecil yang membuat fitur ini enak dipakai. */
  ease: string[];
  ai?: boolean;
  dark?: boolean;
};

export const FITUR_SECTIONS: FSection[] = [
  {
    id: "mimpi",
    emoji: "💎",
    nav: "Mimpi",
    eyebrow: "Mimpi & arah hidup",
    title: "Mimpi tidak lagi sekadar angan.",
    accent: "Jadi angka, tanggal, dan langkah harian.",
    desc: "Semua fitur EClub bekerja untuk satu hal: mimpi Anda. Tulis mimpinya, EClub menghitung berapa yang perlu ditabung, apa yang perlu dikerjakan hari ini, dan di mana posisi Anda sekarang.",
    shots: [
      { src: "dream", cap: "Mimpi lengkap dengan target, tenggat & langkah" },
      { src: "journey", cap: "Perjalanan 5 Langkah SEF" },
    ],
    items: [
      { t: "Mulai 3 langkah + contoh mimpi", d: "Setup awal cukup ±7 menit: Cek Posisi, pilih contoh mimpi (umroh, usaha, rumah, bebas utang…) yang langkah kecilnya sudah disiapkan, lalu kenali cara fitur saling terhubung. Isian lain boleh nanti.", tier: "Gratis" },
      { t: "Dream Planner", d: "Mimpi diubah jadi target uang, tanggal, dan langkah-langkah kecil yang jelas.", tier: "Gratis" },
      { t: "Tabungan mimpi di kantong", d: "Tandai uang di kantong untuk mimpi tertentu. Progres mimpi naik sendiri setiap kali menabung.", tier: "Gratis" },
      { t: "Mimpi Bersama", d: "Liburan bareng sahabat atau umrah sekeluarga: tiap orang catat setorannya, semua lihat siapa sudah menabung berapa, plus saran patungan adil per bulan.", tier: "Gratis + Plus" },
      { t: "Target harian dari mimpi", d: "Mimpi Rp60 juta dalam 2 tahun? EClub menghitung target jualan atau tabungan per hari, progresnya terisi dari Kasir.", tier: "Gratis + Plus" },
      { t: "My Life", d: "Definisi sukses, 5 nilai hidup, visi 10 tahun, dan 3 prioritas. Bisa dicetak sebagai dokumen hidup Anda.", tier: "Gratis" },
      { t: "Cek Posisi", d: "10 pertanyaan singkat menempatkan Anda di peta Sustainable Entrepreneur Framework (SEF), lalu langsung diarahkan ke langkah yang tepat.", tier: "Gratis" },
      { t: "Perjalanan 5 Langkah SEF", d: "Spark → Personal Mapping → Acquisition → Systemation → Transformation → Investation, lengkap dengan kelas dan level.", tier: "Gratis" },
      { t: "Tantangan Tahunan", d: "Target 1, 3, atau 5 tahun yang langsung dipecah jadi daftar yang perlu dilakukan.", tier: "Gratis" },
      { t: "Simulasi mimpi AI", d: "\"Kalau nabung 500rb sebulan, kapan tercapai?\" Dihitung langsung dari target mimpi Anda.", tier: "Pro AI", ai: true },
    ],
    links: [
      { to: "keuangan", t: "Tabungan mimpi & bagi laba masuk dari Keuangan" },
      { to: "hari-ini", t: "Langkah mimpi jadi rencana di Hari ini" },
      { to: "teman-tumbuh", t: "Mimpi jadi peta bergambar, avatar berjalan ke sana" },
      { to: "bisnisku", t: "Laba usaha 1 klik jadi tabungan mimpi" },
    ],
    ease: ["Satu mimpi pertama cukup 1 menit", "Angka per hari dihitung otomatis", "Semua fitur lain menunjuk ke mimpi yang sama"],
  },
  {
    id: "teman-tumbuh",
    emoji: "🌱",
    nav: "Teman Tumbuh",
    eyebrow: "Teman Tumbuh · game konsistensi",
    title: "Susah konsisten?",
    accent: "Sekarang rasanya seperti main game.",
    desc: "Avatar kartun Anda ikut senang setiap Anda lapor. Laporan harian jadi makanannya, misi kecil memberi poin, dan ia tumbuh dari bayi sampai sesepuh bijak mengikuti kemajuan Anda yang asli. Poin tidak bisa dibeli, jadi semuanya hasil usaha sendiri.",
    shots: [
      { src: "taman", cap: "Taman Tumbuh: avatar, misi & level" },
      { src: "startday", cap: "Layar Mulai Hari + hadiah kejutan" },
      { src: "amalan", cap: "Game Doa & Afirmasi" },
      { src: "toko", cap: "Toko Avatar (pakai poin)" },
      { src: "tukar", cap: "Tukar Koleksi antar member" },
    ],
    items: [
      { t: "Avatar 12 tahap tumbuh", d: "Dari bayi sampai sesepuh bijak, tumbuh pelan hanya dari aktivitas nyata. Pilih laki-laki atau perempuan, warna rambut & baju.", tier: "Gratis" },
      { t: "Laporan = makanan", d: "Rencana, kebiasaan, syukur, dan lapor uang jadi 4 makanan. Setiap diberi makan, avatar berterima kasih dengan kata-kata yang selalu berbeda.", tier: "Gratis" },
      { t: "Cerita ke Tumbu", d: "Ceritakan hari Anda, avatar membalas dengan empati. Di Plus, ceritanya langsung jadi isian laporan.", tier: "Gratis + Plus" },
      { t: "Misi harian, poin, level & perisai api", d: "3 misi kecil tiap hari, peti hadiah, naik level, dan perisai supaya api semangat tidak padam saat bolong sehari.", tier: "Gratis" },
      { t: "Peta Perjalanan bergambar", d: "Mimpi Anda jadi peta, avatar berjalan ke tujuannya. Gratis membuka wilayah pertama, Plus membuka seluruh peta.", tier: "Gratis + Plus" },
      { t: "Kartu Karakter", d: "Geser kartu avatar untuk membalik dan melihat gaya diri, kekuatan, dan capaian Anda.", tier: "Gratis" },
      { t: "Lencana, Kartu Pekan Ini & Papan Juara", d: "Capaian mingguan yang enak dibagikan, plus papan juara antar member.", tier: "Gratis" },
      { t: "Musim tiap 3 bulan", d: "Jalur hadiah per musim, jalur emas untuk Plus.", tier: "Gratis + Plus" },
      { t: "Layar Mulai Hari", d: "Sapaan pagi yang berbeda setiap hari, lengkap dengan hadiah kejutan.", tier: "Plus", feature: "start_screen" },
      { t: "Game Doa & Afirmasi", d: "Ucapkan dzikir, doa harian, atau \"Aku bisa\", avatar melompat, memotong buah, memecahkan balon, menangkap bintang, atau terbang. Main dengan suara, atau ketuk tasbih digital di tempat ramai. Ada mode afirmasi untuk semua keyakinan. Suara tidak direkam.", tier: "Plus", feature: "amalan_game" },
      { t: "Toko Avatar & gerakan", d: "Topi, jersey, batik, jas, edisi terbatas, gerakan salto/joget/terbang, ditukar dengan poin.", tier: "Plus", feature: "avatar_game" },
      { t: "Tukar Koleksi", d: "Tawarkan barang koleksi ke member lain, tukar pakai poin.", tier: "Plus" },
      { t: "Ruang diskusi member", d: "Bagikan syukur, capaian, dan pertanyaan ke sesama member di Taman Tumbuh. Saling menyemangati setiap hari.", tier: "Gratis" },
      { t: "Hadiah ulang tahun", d: "Ucapan lewat WhatsApp + kode diskon spesial paket tahunan di hari ulang tahun Anda.", tier: "Gratis" },
      { t: "Afirmasi pribadi AI", d: "Afirmasi yang disusun dari mimpi dan tugas Anda sendiri.", tier: "Pro AI", ai: true },
    ],
    links: [
      { to: "hari-ini", t: "Laporan di Hari ini = makanan avatar" },
      { to: "mimpi", t: "Peta dibentuk dari mimpi Anda" },
      { to: "keuangan", t: "Lapor uang ikut menghitung" },
    ],
    ease: ["Bolong sehari tidak apa-apa: target 5 dari 7 hari", "Tidak ada kalah, permainan menunggu Anda", "Tiap pagi alasan kecil untuk membuka EClub"],
  },
  {
    id: "hari-ini",
    emoji: "☀️",
    nav: "Hari ini",
    eyebrow: "Hari ini",
    title: "Satu layar untuk semua yang dikerjakan hari ini.",
    accent: "Pribadi, tim, dan mimpi jadi satu daftar.",
    desc: "Tidak perlu membuka banyak aplikasi untuk tahu apa yang harus dikerjakan. Rencana pribadi, tugas dari tim, acara, tagihan, dan langkah mimpi berkumpul di satu daftar. Yang terlambat naik paling atas.",
    shots: [
      { src: "today", cap: "Rencana pribadi + tugas tim dalam satu daftar" },
      { src: "diary", cap: "Diary rahasia berkunci PIN" },
    ],
    items: [
      { t: "Ada kabar apa hari ini?", d: "Cerita sekali, EClub menyarankan isian rencana, kebiasaan, dan syukur.", tier: "Gratis" },
      { t: "Rencana harian + tugas tim", d: "Satu daftar, diberi label sumbernya. Tugas yang terlambat ditandai merah di atas.", tier: "Gratis" },
      { t: "Kebiasaan baik", d: "Centang kebiasaan harian, lihat seberapa konsisten Anda.", tier: "Gratis" },
      { t: "Jurnal syukur", d: "Satu kalimat syukur tiap hari, terkumpul jadi pengingat yang menguatkan.", tier: "Gratis" },
      { t: "Laporan harian & Rapor Mingguan", d: "Setiap Minggu ada rapor: apa yang berjalan, apa yang perlu dibenahi.", tier: "Gratis" },
      { t: "Konsisten 5 dari 7", d: "Target realistis dengan 2 jatah libur, sambutan hangat saat kembali setelah lama absen.", tier: "Gratis" },
      { t: "Diary rahasia", d: "Berkunci PIN, 7 desain kertas, cari catatan, sematkan, dan Kilas Balik setahun lalu. Saat terkunci, isinya tidak dikirim sama sekali.", tier: "Gratis + Plus", feature: "diary" },
      { t: "Pengingat pagi & malam", d: "Notifikasi HP yang ramah, bukan yang mengomel.", tier: "Gratis" },
      { t: "Rapor Mingguan AI", d: "AI membaca seminggu Anda lalu memberi 3 saran yang langsung jadi rencana.", tier: "Pro AI", ai: true },
    ],
    links: [
      { to: "aktivitas", t: "Tugas tim otomatis masuk daftar Anda" },
      { to: "teman-tumbuh", t: "Laporan memberi makan avatar" },
      { to: "mimpi", t: "Langkah mimpi jadi rencana" },
      { to: "acara-linimasa", t: "Acara & kilas balik momen" },
    ],
    ease: ["Tambah rencana dengan satu tombol", "Satu tugas dihitung sekali, tidak dobel", "Aplikasi langsung terbuka di Hari ini"],
  },
  {
    id: "keuangan",
    emoji: "💰",
    nav: "Keuangan",
    eyebrow: "Keuangan lengkap",
    title: "Malas catat uang?",
    accent: "Cukup ketik seperti chat.",
    desc: "Satu kalimat berisi banyak belanjaan langsung dipecah per transaksi, lengkap dengan kategori dan kantongnya. Uang pribadi, usaha, keluarga, dan kas bersama tidak tercampur lagi, dan laporan siap unduh kapan saja.",
    shots: [
      { src: "catat", cap: "Satu kalimat jadi banyak transaksi" },
      { src: "keuangan", cap: "Semua buku & kantong di satu tempat" },
      { src: "kekayaan", cap: "Kekayaan bersih: aset & utang" },
      { src: "tagihan", cap: "Tagihan, cicilan & piutang" },
    ],
    items: [
      { t: "Catat banyak sekaligus", d: "\"Bawang 5rb, cabe 10rb, bensin 50rb pakai OVO\" langsung jadi 3 catatan yang rapi.", tier: "Gratis" },
      { t: "Kantong tunai, bank & e-wallet", d: "Saldo tiap kantong selalu terlihat, transfer antar kantong tercatat.", tier: "Gratis" },
      { t: "Kategori sendiri", d: "Buat kategori sesuai hidup Anda lengkap dengan ikon (Jajan anak, Jualan online), ganti nama, atau sembunyikan yang tidak dipakai. Gratis beberapa kategori, Plus tanpa batas.", tier: "Gratis + Plus" },
      { t: "Buku pribadi, usaha & keluarga", d: "Pisahkan uang usaha dari uang rumah tangga. Gratis 1 buku usaha, Plus tanpa batas.", tier: "Gratis + Plus" },
      { t: "Talangan & uang usaha di rekening pribadi", d: "Pakai uang pribadi untuk usaha? Tercatat sebagai talangan dan diingatkan untuk diganti. Pemasukan usaha di rekening pribadi bisa disetor ke usaha.", tier: "Gratis" },
      { t: "Tagihan, cicilan & piutang", d: "Diingatkan sebelum jatuh tempo, lengkap dengan grafik 6 bulan.", tier: "Gratis + Plus" },
      { t: "Kas bersama", d: "Kas kantor, RT, arisan, infaq masjid: beberapa orang mencatat di buku yang sama.", tier: "Plus" },
      { t: "Kekayaan bersih", d: "Emas, saham, kripto, properti dikurangi utang. Lihat kekayaan Anda tumbuh tiap bulan.", tier: "Plus" },
      { t: "Laporan PDF & Excel", d: "Rekening koran per kantong (gratis bulan ini), arus kas, laba rugi & neraca periode bebas (Plus).", tier: "Gratis + Plus" },
      { t: "Bukti & nota sekali tekan", d: "Foto bukti tersimpan di Google Drive, atasan bisa membuka tanpa minta akses.", tier: "Gratis", feature: "drive_upload" },
      { t: "Keuangan project", d: "Pembayaran klien, biaya, dan bagi laba ke mimpi per project.", tier: "Plus" },
      { t: "Foto nota", d: "Foto struk belanja, tiap barang terinci dan tersimpan sekali tekan.", tier: "Pro AI", ai: true },
      { t: "Analisis keuangan AI", d: "\"Bulan ini boros di mana?\" Dijawab dari catatan Anda sendiri.", tier: "Pro AI", ai: true },
    ],
    links: [
      { to: "mimpi", t: "Tabungan mimpi naik otomatis" },
      { to: "aktivitas", t: "Uang dari tugas tim langsung masuk buku" },
      { to: "bisnisku", t: "Kasir, gaji & pajak tercatat sendiri" },
      { to: "acara-linimasa", t: "Momen Linimasa 1 ketuk jadi catatan" },
    ],
    ease: ["Tidak perlu pilih kategori satu per satu", "Uang tetap di rekening Anda, EClub hanya mencatat", "Anggota tim tidak melihat saldo"],
  },
  {
    id: "aktivitas",
    emoji: "🗂️",
    nav: "Aktivitas & tim",
    eyebrow: "Aktivitas & tim",
    title: "Tim sering lupa tugas?",
    accent: "Atasan tinggal cek & ACC.",
    desc: "Usaha, kantor, kuliah, komunitas, pengajian, atau keluarga. Bagi tugas dengan checklist, minta bukti foto per poin, pantau jam kerja, dan laporan jadi sendiri. Mulai sendiri gratis, ajak tim saat butuh bantuan. Anggota cukup akun gratis.",
    shots: [
      { src: "task", cap: "Checklist bergrup, CC & deadline per poin" },
      { src: "acc", cap: "Hasil kerja menunggu ACC atasan" },
      { src: "laporan", cap: "Laporan PDF & PowerPoint" },
      { src: "rapat", cap: "Catatan rapat jadi tugas" },
      { src: "timer", cap: "Timer kerja & presensi" },
      { src: "progres", cap: "Progres tim & target" },
    ],
    items: [
      { t: "Aktivitas sendiri", d: "Kelola pekerjaan pribadi, kuliah, atau usaha kecil Anda sendiri.", tier: "Gratis" },
      { t: "Ajak tim", d: "Usaha, project, kuliah, komunitas, pengajian, organisasi, keluarga. Hingga {teamY} anggota per aktivitas (tahunan).", tier: "Plus" },
      { t: "Checklist bergrup", d: "Judul grup, CC, dan tenggat per poin. Urutan bisa digeser.", tier: "Plus" },
      { t: "Bukti wajib per poin", d: "Foto, video, link, lokasi, angka, atau dokumen. Tersimpan rapi di folder Google Drive.", tier: "Plus" },
      { t: "Pekerjaan Selesai & ACC atasan", d: "Satu formulir (catatan, bukti, uang) lalu atasan menyetujui atau mengembalikan. Bisa ACC sekaligus.", tier: "Plus", feature: "ws_approval" },
      { t: "Laporan PDF & PowerPoint", d: "Per minggu atau bulan, terkirim otomatis ke pimpinan.", tier: "Plus", feature: "ws_report" },
      { t: "Catatan rapat", d: "Peserta, catatan rahasia, riwayat ubah, lalu langsung jadi tugas dan acara berikutnya.", tier: "Plus", feature: "ws_meeting" },
      { t: "Timer kerja & presensi", d: "Mulai, Jeda, Stop. Jam kerja tercatat dan diingatkan bila lupa dimatikan.", tier: "Plus" },
      { t: "Tugas rutin", d: "Tugas harian/mingguan muncul sendiri, dengan tenggat, terlambat, dan terlewat.", tier: "Plus" },
      { t: "Template tugas", d: "Simpan tugas yang sering dipakai lengkap dengan checklist & buktinya.", tier: "Plus" },
      { t: "Uang dari tugas", d: "Tugas selesai menanyakan uang masuk/keluar, langsung tercatat di buku keuangan.", tier: "Plus", feature: "ws_money" },
      { t: "Pengelola", d: "Jadikan asisten (akun gratis) pengelola tugas. Menghapus tetap minta izin pemilik.", tier: "Plus" },
      { t: "Aktivitas Induk", d: "Pantau semua tim & cabang dari satu layar, target dibagi dan dijumlah otomatis, ringkasan tiap Senin.", tier: "Plus" },
      { t: "Arsip otomatis & urutan area kerja", d: "Tugas lama rapi terarsip, area kerja diurutkan sesuai kebutuhan.", tier: "Plus" },
      { t: "Action plan rapat AI", d: "AI menyusun tugas lengkap dari catatan rapat: siapa, tenggat, checklist, bukti.", tier: "Pro AI", ai: true },
      { t: "Saran AI untuk pimpinan", d: "AI membaca progres semua tim lalu memberi tahu tim mana yang perlu dibantu.", tier: "Pro AI", ai: true },
    ],
    links: [
      { to: "hari-ini", t: "Tugas muncul di Hari ini tiap anggota" },
      { to: "keuangan", t: "Uang dari tugas masuk buku keuangan" },
      { to: "bisnisku", t: "Stok menipis jadi tugas produksi" },
      { to: "acara-linimasa", t: "Rapat & jadwal jadi Acara" },
    ],
    ease: ["Anggota, asisten & tamu cukup akun gratis", "Lonceng membuka kartu tugas yang tepat", "Laporan tidak perlu disusun manual lagi"],
  },
  {
    id: "acara-linimasa",
    emoji: "📅",
    nav: "Acara & Linimasa",
    eyebrow: "Acara & Linimasa",
    title: "Jadwal tidak terlewat,",
    accent: "momen berharga tidak hilang.",
    desc: "Buat acara, undang orang, dan pengingat datang sendiri ke HP. Bagikan momen ke teman dekat ala Path, dan satu ketukan mengubahnya jadi isi CV, acara, atau catatan keuangan.",
    shots: [
      { src: "acara", cap: "Acara, undangan & pengingat" },
      { src: "linimasa", cap: "Linimasa ala Path" },
    ],
    items: [
      { t: "Acara & undangan", d: "Tamu bisa konfirmasi hadir, pengingat otomatis ke HP sebelum acara.", tier: "Plus" },
      { t: "Sinkron Google Calendar", d: "Acara EClub muncul di kalender HP, dan jadwal Google ikut masuk.", tier: "Plus" },
      { t: "Ikut acara yang mengundang Anda", d: "Diundang orang lain? Bisa ikut penuh dengan akun gratis.", tier: "Gratis" },
      { t: "Linimasa untuk 150 teman dekat", d: "Pikiran, foto, check-in lokasi asli, sedang bersama siapa, lagu/buku/film, tidur/bangun.", tier: "Gratis + Plus", feature: "linimasa" },
      { t: "5 reaksi & komentar", d: "Gratis bisa melihat dan memberi reaksi. Plus membagikan momen, komentar, dan mengajak teman.", tier: "Gratis + Plus" },
      { t: "Capaian otomatis", d: "Syukur, kebiasaan lengkap, mimpi tercapai, hanya yang Anda pilih. Angka uang tidak pernah tampil.", tier: "Gratis" },
      { t: "Momen jadi catatan", d: "Setelah posting, EClub menyarankan: masukkan ke CV, Acara, Keuangan, atau Aktivitas.", tier: "Plus" },
      { t: "Kilas balik setahun lalu", d: "Momen tahun lalu muncul lagi di Hari ini.", tier: "Gratis" },
    ],
    links: [
      { to: "karier", t: "Seminar & kegiatan masuk CV" },
      { to: "keuangan", t: "Momen belanja jadi catatan uang" },
      { to: "aktivitas", t: "Rapat & tugas jadi acara" },
    ],
    ease: ["Lokasi disimpan kasar untuk privasi", "Tidak ada yang tersimpan tanpa Anda tekan", "Tamu undangan cukup akun gratis"],
  },
  {
    id: "bisnisku",
    emoji: "🏪",
    nav: "Bisnisku",
    eyebrow: "Bisnisku",
    title: "Usaha jalan, catatan rapi,",
    accent: "pemilik tidak pusing.",
    desc: "Kasir di HP, stok, produksi & HPP otomatis, pelanggan, gaji karyawan, toko online, sampai perkiraan pajak dan izin usaha. Semuanya terhubung ke Keuangan dan tim Aktivitas Anda.",
    shots: [
      { src: "kasir", cap: "Kasir di HP + scan Kartu Member" },
      { src: "stok", cap: "Stok, modal & HPP" },
      { src: "etalase", cap: "Etalase toko online member" },
      { src: "kartu", cap: "Kartu Member ber-QR" },
    ],
    items: [
      { t: "Kasir di HP", d: "Jualan langsung tercatat di buku usaha, stok berkurang sendiri.", tier: "Plus" },
      { t: "Stok & modal", d: "HPP, harga jual, untung per produk, dan potensi untung terlihat jelas.", tier: "Plus" },
      { t: "Produksi & resep", d: "Isi resep bahan, HPP terhitung sendiri. Selesai produksi, stok bertambah dan bahan berkurang otomatis.", tier: "Plus" },
      { t: "Stok menipis → tugas produksi", d: "Tim produksi diberi tahu lewat HP, WhatsApp, atau email, plus usulan tugas di Aktivitas.", tier: "Plus" },
      { t: "Data pelanggan & pesanan", d: "Riwayat belanja tiap pelanggan dan pesanan dari toko online.", tier: "Plus" },
      { t: "Laba, pajak, zakat & bagi laba", d: "Perkiraan pajak sesuai bentuk usaha, usulan zakat, dan pembagian laba sekali klik ke dompet & mimpi.", tier: "Plus" },
      { t: "Checklist izin usaha", d: "NIB, halal, PIRT, BPOM, merek, sesuai kategori usaha Anda.", tier: "Plus" },
      { t: "Banyak usaha + operator", d: "Kelola beberapa usaha, karyawan jadi operator kasir, stok, atau laporan.", tier: "Plus" },
      { t: "Penggajian + slip PDF", d: "Usulan gaji bisa diubah, bayar tercatat di Keuangan, slip langsung ke HP karyawan.", tier: "Plus" },
      { t: "Bisnis terhubung", d: "Satu bisnis ke banyak Aktivitas & buku. Pilihan \"Saya hanya mengelola\" untuk bisnis milik orang lain.", tier: "Plus" },
      { t: "Etalase / toko online", d: "Katalog produk dengan pesan lewat WhatsApp, tampil di Etalase EClub.", tier: "Plus" },
      { t: "Kartu Member", d: "Kartu digital ber-QR, dapat harga khusus di usaha sesama member.", tier: "Gratis" },
      { t: "Peta alur & tutorial", d: "Alur Bisnisku digambar jelas supaya mudah dipahami, bisa dilihat akun Gratis.", tier: "Gratis" },
      { t: "Coach & analisis bisnis AI", d: "3 strategi berikutnya dari omzet, laba, pelanggan, stok, plus penilaian kelayakan & izin.", tier: "Pro AI", ai: true },
    ],
    links: [
      { to: "keuangan", t: "Jualan, gaji & pajak masuk buku usaha" },
      { to: "aktivitas", t: "Produksi jadi tugas tim" },
      { to: "mimpi", t: "Bagi laba ke tabungan mimpi" },
    ],
    ease: ["Karyawan cukup akun gratis", "Pemberitahuan lewat HP, WA, atau email", "Tidak ada catatan dua kali"],
  },
  {
    id: "karier",
    emoji: "🎓",
    nav: "Karier & belajar",
    eyebrow: "Karier, potensi & belajar",
    title: "Kenali diri,",
    accent: "tunjukkan perjalanan Anda.",
    desc: "Tes gaya diri, peta potensi, kelas berjenjang dengan sertifikat, dan CV yang tersusun sendiri dari perjalanan Anda di EClub. Ditambah komunitas, mentoring, dan event untuk tumbuh bersama.",
    shots: [
      { src: "cv", cap: "CV Saya terisi dari perjalanan Anda" },
      { src: "gayadiri", cap: "Tes Gaya Diri + saran karier" },
      { src: "learn", cap: "Kelas berjenjang & sertifikat" },
    ],
    items: [
      { t: "CV Saya", d: "CV standar perusahaan (PDF), terisi dari Aktivitas, kelas, dan momen Linimasa Anda.", tier: "Plus" },
      { t: "Tes Gaya Diri", d: "Kenali cara Anda bekerja, berkomunikasi, dan karier yang cocok.", tier: "Plus" },
      { t: "8 Wheel Entrepreneur", d: "Ukur 8 sisi diri entrepreneur dan lihat yang perlu diperkuat.", tier: "Plus" },
      { t: "Personal SWOT & Peta Income", d: "Kekuatan, peluang, dan 9 ide income personal yang cocok untuk Anda.", tier: "Gratis" },
      { t: "Kelas berjenjang & sertifikat", d: "Kelas mengikuti 5 langkah SEF, sertifikat bisa dicek keasliannya.", tier: "Gratis + Plus" },
      { t: "Artikel", d: "Bacaan singkat yang praktis, sebagian khusus Plus.", tier: "Gratis + Plus" },
      { t: "Komunitas, mentoring & event", d: "Grup komunitas, mentoring 1-on-1 (harga khusus Plus), dan gathering member.", tier: "Gratis + Plus" },
      { t: "Affiliate", d: "Bagikan kode kupon: teman hemat, Anda dapat bagi hasil. Ajakan terkunci 60 hari, plus bonus jaringan 3 tingkat dari pembelian nyata.", tier: "Plus" },
      { t: "CV dipoles AI", d: "Ringkasan profil dan narasi capaian ditulis AI dari perjalanan Anda.", tier: "Pro AI", ai: true },
    ],
    links: [
      { to: "acara-linimasa", t: "Momen & kegiatan masuk CV" },
      { to: "mimpi", t: "Kelas mengikuti posisi SEF Anda" },
      { to: "aktivitas", t: "Peran di Aktivitas jadi pengalaman CV" },
    ],
    ease: ["CV tidak perlu ditulis dari nol", "Kelas dibuka sesuai langkah Anda", "Praktikkan pelajaran langsung jadi rencana besok"],
  },
  {
    id: "pro-ai",
    emoji: "✨",
    nav: "Pro AI",
    eyebrow: "EClub Pro AI",
    title: "Tidak sempat buka aplikasi?",
    accent: "Cukup cerita, atau balas WhatsApp.",
    desc: "Asisten pribadi yang sudah kenal mimpi, rencana, dan keuangan Anda. Setiap pagi daftar kerja datang ke WhatsApp. Balas seperti chat biasa, semuanya tercatat. Setiap usulan AI baru tersimpan setelah Anda setujui. Sudah termasuk semua fitur Plus.",
    shots: [{ src: "asisten", cap: "Asisten Pro AI: cerita, coach, jurnal" }],
    items: [],
    links: [
      { to: "hari-ini", t: "Rencana & syukur tersusun sendiri" },
      { to: "keuangan", t: "Catat uang lewat WA & foto nota" },
      { to: "aktivitas", t: "Action plan rapat & saran pimpinan" },
      { to: "bisnisku", t: "Coach & analisis bisnis" },
    ],
    ease: ["Bisa lewat suara", "Ringkasan pagi otomatis di WhatsApp", "Anda selalu menyetujui dulu"],
    ai: true,
    dark: true,
  },
  {
    id: "aman",
    emoji: "🛡️",
    nav: "Aman & mudah",
    eyebrow: "Data aman & mudah dipakai",
    title: "Data Anda aman,",
    accent: "dan selalu milik Anda.",
    desc: "Backup semua data sebagai Excel rapi ke Google Drive Anda sendiri, pulihkan sekali tekan, dan buka EClub dari HP, tablet, atau laptop dengan data yang selalu sama.",
    shots: [],
    items: [
      { t: "Backup ke Google Drive Anda", d: "Excel rapi per fitur, link bukti ikut tersalin. Gratis untuk semua.", tier: "Gratis" },
      { t: "Backup otomatis", d: "Harian, mingguan, bulanan, atau pilih sendiri, berjalan dini hari saat Anda tidur.", tier: "Plus", feature: "backup_auto" },
      { t: "Pulihkan sekali tekan", d: "Data kembali seperti semula, termasuk anggota tim dan mention tugas.", tier: "Gratis" },
      { t: "Cadangan server tiap malam", d: "Data EClub dicadangkan terenkripsi setiap malam.", tier: "Gratis" },
      { t: "Kunci per akun", d: "Setiap akun hanya bisa membuka datanya sendiri. Admin tidak membaca mimpi atau catatan pribadi Anda.", tier: "Gratis" },
      { t: "HP, tablet & laptop", d: "Pasang ke layar utama Android atau iPhone tanpa Play Store/App Store.", tier: "Gratis" },
      { t: "Notifikasi HP, WA & email", d: "Pengingat berjenjang yang tidak dobel.", tier: "Gratis" },
      { t: "Tampilan Sederhana", d: "Akun Gratis melihat menu yang simpel. Upgrade, menu lengkap muncul sendiri.", tier: "Gratis" },
      { t: "Tur Salsa & Pusat Informasi", d: "Tur 1 menit saat pertama masuk, semua panduan di Profil, admin siap membantu lewat WhatsApp.", tier: "Gratis" },
    ],
    links: [],
    ease: [],
  },
];

/** Contoh alur nyata yang menunjukkan fitur saling tersambung. */
export const FITUR_ALUR: { title: string; steps: { e: string; t: string }[] }[] = [
  {
    title: "Dari jualan ke mimpi",
    steps: [
      { e: "🧾", t: "Jual 12 kue di Kasir" },
      { e: "📒", t: "Masuk buku usaha, stok berkurang" },
      { e: "📊", t: "Laba dihitung setelah pajak" },
      { e: "💎", t: "Bagi laba 1 klik ke tabungan Umroh" },
      { e: "🌱", t: "Progres mimpi naik, Tumbu senang" },
    ],
  },
  {
    title: "Dari rapat ke laporan",
    steps: [
      { e: "📝", t: "Catatan rapat" },
      { e: "✅", t: "Jadi tugas + checklist & bukti" },
      { e: "☀️", t: "Muncul di Hari ini anggota" },
      { e: "🟡", t: "Pekerjaan selesai, atasan ACC" },
      { e: "📄", t: "Laporan PDF terkirim Senin pagi" },
    ],
  },
  {
    title: "Dari stok menipis ke produksi",
    steps: [
      { e: "📦", t: "Stok kopi tinggal 5" },
      { e: "🔔", t: "Tim produksi dikabari HP/WA" },
      { e: "🗂️", t: "Usulan tugas produksi di Aktivitas" },
      { e: "🧮", t: "Selesai: stok bertambah, bahan berkurang" },
      { e: "💰", t: "HPP & biaya tercatat sendiri" },
    ],
  },
  {
    title: "Dari momen ke CV",
    steps: [
      { e: "📍", t: "Check-in di seminar" },
      { e: "📸", t: "Bagikan ke Linimasa" },
      { e: "🎓", t: "1 ketuk masuk CV Saya" },
      { e: "📅", t: "Atau jadi Acara + pengingat" },
      { e: "💸", t: "Atau catat biaya tiketnya" },
    ],
  },
];

/** Sehari bersama EClub: menunjukkan kemudahan dari pagi sampai malam. */
export const FITUR_SEHARI: { jam: string; t: string; d: string; tier?: FTier; ai?: boolean }[] = [
  { jam: "05.30", t: "Layar Mulai Hari", d: "Sapaan pagi + hadiah kejutan, api semangat menyala.", tier: "Plus" },
  { jam: "06.00", t: "Ringkasan pagi di WhatsApp", d: "Daftar kerja hari ini + yang terlewat datang sendiri.", tier: "Pro AI", ai: true },
  { jam: "07.30", t: "Mulai timer kerja", d: "Presensi tercatat, tim tahu Anda sudah mulai.", tier: "Plus" },
  { jam: "10.00", t: "Jualan di Kasir", d: "Stok berkurang, buku usaha terisi, target mimpi naik.", tier: "Plus" },
  { jam: "12.30", t: "Ketik satu kalimat", d: "\"Makan siang 30rb, bensin 20rb pakai OVO\" jadi 2 catatan.", tier: "Gratis" },
  { jam: "15.00", t: "ACC hasil kerja tim", d: "Lihat bukti foto, tekan Setujui. Selesai.", tier: "Plus" },
  { jam: "19.30", t: "Pengingat acara pengajian", d: "Notifikasi HP datang sebelum acara dimulai.", tier: "Plus" },
  { jam: "21.00", t: "Laporan harian + syukur", d: "Tumbu kenyang, poin bertambah, satu hari terisi.", tier: "Gratis" },
  { jam: "22.00", t: "Tulis diary", d: "Isi hati tersimpan aman di balik PIN.", tier: "Gratis" },
  { jam: "02.00", t: "Backup otomatis", d: "Semua data tersalin ke Google Drive Anda saat Anda tidur.", tier: "Plus" },
];

/** Aplikasi yang biasanya dipakai terpisah, digantikan EClub. */
export const FITUR_GANTI = [
  "📒 Catatan keuangan",
  "🧮 Akuntansi & laporan",
  "✅ To-do & tugas tim",
  "📅 Kalender",
  "🔁 Habit tracker",
  "📔 Diary",
  "🧾 Kasir",
  "📦 Buku stok",
  "🏭 Catatan produksi",
  "💸 Aplikasi gaji",
  "🛍️ Toko online",
  "⏱️ Absensi & timer",
  "📄 Pembuat CV",
  "🎓 Kelas online",
  "🎮 Game motivasi",
  "💾 Backup data",
];
