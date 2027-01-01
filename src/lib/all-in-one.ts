/**
 * "Semua dalam satu genggaman": daftar fitur EClub per kebutuhan.
 * Dipakai di halaman depan (bagian "Semua jadi satu") dan halaman Paket,
 * supaya keduanya selalu menyebut fitur yang sama. Halaman /fitur (lib/fitur-lengkap.ts) juga memakai daftar ini
 * di bagian Ringkasan; penjelasan lengkap + gambar per fitur ada di lib/fitur-lengkap.ts.
 */
export type Tier = "Gratis" | "Plus" | "Pro AI";
export type AioItem = { name: string; tier?: Tier; ai?: boolean; /** Hilang bila Al-Qur'an disembunyikan di Admin > Paket. */ quran?: boolean; /** Kunci fitur di Admin > Paket: Gratis 0 = tampil "Plus". */ feature?: string };
export type AioGroup = { emoji: string; title: string; replaces: string; items: AioItem[] };

export const ALL_IN_ONE: AioGroup[] = [
  {
    emoji: "💎",
    title: "Mimpi & arah hidup",
    replaces: "Planner & buku target",
    items: [
      { name: "Mimpi bergambar: gambar bergerak atau foto sendiri, makin terang setiap Anda melangkah" },
      { name: "Contoh mimpi + langkah kecil siap pakai" },
      { name: "Dream Planner: mimpi jadi angka & tanggal" },
      { name: "Satu langkah kecil untuk mimpi setiap hari" },
      { name: "3 pertanyaan untuk yang belum tahu mimpinya" },
      { name: "Tabungan mimpi di kantong" },
      { name: "Mimpi Bersama: nabung bareng teman & keluarga" },
      { name: "Target dari mimpi: jualan per hari atau uang masuk per bulan" },
      { name: "My Life: nilai, visi & prioritas" },
      { name: "Tahap SEF: tahu posisi Anda dan apa langkah berikutnya" },
      { name: "Teman Tumbuh: avatar yang Anda suapi dari kegiatan harian" },
      { name: "Peta Perjalanan bergambar dari mimpi Anda" },
      { name: "Misi harian, poin, level & perisai api" },
      { name: "Ikhtiar Langit: doa & amalan sesuai hajat Anda, enam agama" },
      { name: "Al-Qur'an 30 juz: arti per kata, tajwid berwarna, suara & tanda berhenti", quran: true },
      { name: "Game Doa & Afirmasi: ucap, avatar ikut bermain", feature: "amalan_game" },
      { name: "Hadiah ulang tahun: ucapan WA + kode diskon tahunan" },
      { name: "Dandani avatar & buka seluruh peta", feature: "avatar_game" },
      { name: "Layar Mulai Hari + hadiah kejutan", feature: "start_screen" },
    ],
  },
  {
    emoji: "☀️",
    title: "Hari ini",
    replaces: "To-do list, habit tracker, diary & aplikasi jurnal gambar",
    items: [
      { name: "Sekarang ngapain? Cukup satu hal terpenting saat ini" },
      { name: "Kartu geser: rekap pekan ini, keuangan & hasil tes" },
      { name: "Jam Panduan hari sesuai jadwal Anda", feature: "day_guide" },
      { name: "AI memilih 1 sampai 3 hal terpenting hari ini", tier: "Pro AI", ai: true },
      { name: "Pomodoro 25/5 dengan suara hujan" },
      { name: "Pomodoro 50/10 dengan lofi, up-beat, ombak & hutan", feature: "pomodoro_plus" },
      { name: "Ada kabar apa hari ini? Cerita sekali, isian tersaran sendiri" },
      { name: "Tugas pribadi & tim urut: terlewat, hari ini, akan datang" },
      { name: "Catat tugas, langsung masuk ke aktivitas tim", tier: "Plus" },
      { name: "Satu kalimat jadi tugas lengkap dengan deadline", tier: "Pro AI", ai: true },
      { name: "Kebiasaan baik & jurnal syukur" },
      { name: "Tantangan dengan Mode Fokus: ibadah, diet, nabung, atau pilihanmu, lalu jadi kebiasaan tetap", feature: "challenge" },
      { name: "Pilih sendiri notifikasi yang masuk" },
      { name: "Pengingat waktu sholat sesuai kotamu", feature: "challenge_remind" },
      { name: "Evaluasi tantangan: tahu apa yang perlu diperbaiki", feature: "challenge" },
      { name: "Pengingat berulang: pajak, langganan, BPJS, SIM, sewa", feature: "reminder" },
      { name: "Diary rahasia berkunci PIN, 7 desain kertas", feature: "diary" },
      { name: "Halaman Kreatif: gambar, stiker, selotip & potongan kertas", feature: "diary_kreatif" },
      { name: "Rapor Mingguan yang terisi sendiri, tinggal pilih satu fokus" },
      { name: "Pengingat pagi & malam di HP" },
    ],
  },
  {
    emoji: "💰",
    title: "Keuangan lengkap",
    replaces: "Aplikasi catatan keuangan & akuntansi",
    items: [
      { name: "Buku pribadi, usaha & keluarga" },
      { name: "Kantong tunai, bank & e-wallet" },
      { name: "Peta Income: uang Anda datang dari mana, terisi dari catatan" },
      { name: "Catat banyak transaksi sekaligus, cukup diketik" },
      { name: "Riwayat per kantong, salah catat tinggal diubah" },
      { name: "Kategori sendiri lengkap dengan ikon", feature: "fin_categories" },
      { name: "Foto nota, semua barang terinci otomatis", tier: "Pro AI", ai: true },
      { name: "Bukti & nota sekali tekan, atasan buka tanpa minta akses", feature: "drive_upload" },
      { name: "Talangan, pinjaman & modal usaha, langsung ketahuan siapa berutang ke siapa" },
      { name: "Ringkasan buku: modal, utang & piutang per orang, pilih waktunya", tier: "Plus" },
      { name: "Hitung gabungan uang pribadi & usaha: kurang atau sisa berapa" },
      { name: "Rekap klaim: tagih uang pribadi yang dipakai usaha", tier: "Plus" },
      { name: "Tagihan, cicilan & piutang + pengingat" },
      { name: "Kas bersama: kantor, RT, arisan, infaq", tier: "Plus" },
      { name: "Kekayaan bersih: emas, saham, kripto", tier: "Plus" },
      { name: "Perjalanan uang bulan ini: awal, masuk, belanja, sekarang" },
      { name: "Cocokkan saldo dengan aplikasi bank" },
      { name: "Uang lewat: uang orang lain tidak dihitung penghasilan" },
      { name: "Laporan 1 halaman & rekening koran PDF (Pribadi, bulan ini)" },
      { name: "Laporan lengkap: laba rugi, arus kas, neraca, umur piutang, PDF/Excel", tier: "Plus" },
      { name: "Laporan dijelaskan dengan bahasa sehari-hari", tier: "Pro AI", ai: true },
      { name: "Kalkulator HPP & harga jual" },
      { name: "Keuangan project & bagi laba ke mimpi", tier: "Plus" },
    ],
  },
  {
    emoji: "🗂️",
    title: "Kerja & aktivitas",
    replaces: "Aplikasi tugas tim & kalender",
    items: [
      { name: "Aktivitas: usaha, project, kuliah, komunitas", tier: "Plus" },
      { name: "Linimasa ala Path: momen & check-in, langsung bisa dicatat ke CV, Acara, Keuangan", feature: "linimasa" },
      { name: "Timer kerja: Jeda/Stop, jam kerja & presensi tercatat, diingatkan bila lupa dimatikan", tier: "Plus" },
      { name: "Lokasi kerja: tim mulai kerja hanya di tempat yang Anda tentukan", feature: "work_geo" },
      { name: "Checklist bergrup: CC & deadline per poin", tier: "Plus" },
      { name: "Bukti wajib per poin: foto, video, link, lokasi", tier: "Plus" },
      { name: "Catatan rapat yang langsung jadi tugas", feature: "ws_meeting" },
      { name: "Action plan rapat disusun AI", tier: "Pro AI", ai: true },
      { name: "ACC atasan: hasil kerja dicek sebelum selesai", feature: "ws_approval" },
      { name: "Papan pengumuman tim: ketahuan siapa yang belum baca", feature: "ws_notice" },
      { name: "Poin belum selesai otomatis masuk ke pekerjaan berikutnya, ada alasannya", feature: "ws_unfinished" },
      { name: "Tindak lanjut di laporan tugas: tidak ada yang terlupa", feature: "ws_followup" },
      { name: "Laporan uang tim: cek per item, ACC atau minta revisi", feature: "ws_money" },
      { name: "QRIS masuk rekening pribadi: tim lapor, Anda tinggal ACC", feature: "ws_money" },
      { name: "Laporan PDF & PowerPoint, terkirim otomatis", feature: "ws_report" },
      { name: "Aktivitas Induk: pantau semua tim & cabang", tier: "Plus" },
      { name: "Tugas rutin yang muncul sendiri", tier: "Plus" },
      { name: "Template tugas & checklist", tier: "Plus" },
      { name: "Arsip otomatis & area kerja bisa diurutkan", tier: "Plus" },
      { name: "Bukti kerja langsung upload + backup ke Drive Anda", feature: "drive_upload" },
      { name: "Pengelola: asisten bantu kelola tugas", tier: "Plus" },
      { name: "Acara, event, mentoring & shift di satu daftar jadwal" },
      { name: "Acara, undangan & pengingat HP", tier: "Plus" },
      { name: "Sinkron dengan Google Calendar", tier: "Plus" },
    ],
  },
  {
    emoji: "🏪",
    title: "Usaha (Bisnisku)",
    replaces: "Aplikasi kasir, stok, produksi, toko online, gaji & konsultan usaha",
    items: [
      { name: "Produk lengkap ukuran, warna & rasa, unggah banyak sekaligus", tier: "Plus" },
      { name: "Tim mengusulkan produk, Anda tinggal ACC", tier: "Plus" },
      { name: "Paket hemat (bundling), pembeli pilih ukurannya", tier: "Plus" },
      { name: "Saran paket hemat AI dari penjualan", tier: "Pro AI", ai: true },
      { name: "Nama & deskripsi produk ditulis AI dari foto", tier: "Pro AI", ai: true },
      { name: "Kasir di HP: semua cara bayar, nota WA & printer Bluetooth", tier: "Plus" },
      { name: "Pesanan jadi tugas tim, catatan per barang", tier: "Plus" },
      { name: "Langkah kerja pesanan disusun AI", tier: "Pro AI", ai: true },
      { name: "Shift tim: jadwal, jam kerja & uang laci", feature: "shop_shift" },
      { name: "Penjualan aman: ubah atau batal harus Anda ACC", tier: "Plus" },
      { name: "Tim bisnis: ketuk orangnya, beri tugas atau peran", tier: "Plus" },
      { name: "Stok & modal (inventory)", tier: "Plus" },
      { name: "Utang supplier & piutang pelanggan: bayar nanti, DP, kasbon, diingatkan" },
      { name: "Foto nota supplier langsung jadi catatan utang", tier: "Pro AI", ai: true },
      { name: "Data pelanggan", tier: "Plus" },
      { name: "Laporan laba per produk", tier: "Plus" },
      { name: "Resep bahan → HPP otomatis + produksi terhubung Aktivitas", tier: "Plus" },
      { name: "Stok menipis → notifikasi HP/WA/email + tugas produksi", tier: "Plus" },
      { name: "Ruang produksi tim: pilih produk, cek bahan, mulai dari HP", tier: "Plus" },
      { name: "Perkiraan pajak, zakat & bagi laba 1 klik ke buku & mimpi", tier: "Plus" },
      { name: "Checklist izin usaha per kategori", tier: "Plus" },
      { name: "Analisa kelayakan & izin dengan AI", tier: "Pro AI", ai: true },
      { name: "Banyak usaha + tim & tugas karyawan", tier: "Plus" },
      { name: "Penggajian + slip gaji PDF", tier: "Plus" },
      { name: "Etalase / katalog online + pesan via WA", tier: "Plus" },
      { name: "Profil toko: jam buka, galeri, promo, ulasan & angka kunjungan", tier: "Plus" },
      { name: "Promo & balasan ulasan toko ditulis AI", tier: "Pro AI", ai: true },
      { name: "Kartu Member ber-QR + diskon member" },
    ],
  },
  {
    emoji: "🎓",
    title: "Karier & potensi diri",
    replaces: "Pembuat CV & kelas online",
    items: [
      { name: "CV Saya: CV standar perusahaan (PDF)", tier: "Plus" },
      { name: "Growth Stage: lihat tahap perjalanan Anda" },
      { name: "EClub Growth Compass: 5 tes dengan satu kesimpulan", tier: "Plus" },
      { name: "Talent Type: kenali bakat bawaan Anda", feature: "jalur_test" },
      { name: "People Style: kenali cara Anda menghadapi orang lain", tier: "Plus" },
      { name: "Business Skills: ukur keterampilan usaha Anda", tier: "Plus" },
      { name: "Life Balance: cek keseimbangan hidup dalam 2 menit", feature: "wheel_test" },
      { name: "Personal SWOT & Tes potensi" },
      { name: "Kelas berjenjang & sertifikat" },
      { name: "Perintah AI, balasan WA & ide konten siap pakai" },
    ],
  },
  {
    emoji: "🛡️",
    title: "Data aman & milik Anda",
    replaces: "Hard disk & file Excel cadangan",
    items: [
      { name: "Backup ke Google Drive Anda: Excel rapi per fitur (termasuk Bisnis), link bukti ikut" },
      { name: "Backup otomatis harian, mingguan, bulanan, atau pilih sendiri", feature: "backup_auto" },
      { name: "Pulihkan sekali tekan, anggota & mention tugas ikut kembali" },
    ],
  },
  {
    emoji: "🤝",
    title: "Teman bertumbuh",
    replaces: "Asisten AI & grup belajar",
    items: [
      { name: "Asisten WhatsApp: catat cukup balas WA", tier: "Pro AI", ai: true },
      { name: "Teman cerita & coach bisnis AI", tier: "Pro AI", ai: true },
      { name: "Komunitas, mentoring & event" },
      { name: "Affiliate + papan peringkat", tier: "Plus" },
    ],
  },
];

/** Semua kunci fitur di daftar ini. Dipakai untuk menentukan mana yang tampil "Plus", supaya fitur baru tidak terlewat. */
export const AIO_KEYS = [...new Set(ALL_IN_ONE.flatMap((g) => g.items.map((i) => i.feature).filter((k): k is string => !!k)))];

/** Grup fitur yang tampil (fitur AI disembunyikan bila AI dimatikan). */
export function allInOne(ai: boolean, plusOnly: string[] = [], quran = true): AioGroup[] {
  return ALL_IN_ONE.map((g) => ({ ...g, items: g.items.filter((i) => (ai || !i.ai) && (quran || !i.quran)).map((i) => (i.feature && plusOnly.includes(i.feature) ? { ...i, tier: "Plus" as Tier } : i)) })).filter((g) => g.items.length > 0);
}

/** Tarif parkir motor sekali parkir yang umum (pembanding harga harian). */
export const PARKIR_MOTOR = 2000;

/** Harga Plus tahunan per hari (dibulatkan ke rupiah terdekat). 0 bila harga belum diisi. */
export function perDayPrice(yearly: number): number {
  return yearly > 0 ? Math.round(yearly / 365) : 0;
}
