/**
 * Contoh mimpi siap pakai untuk member baru (Ridha, 21 Des 2026: member bingung menyusun mimpi & action plan).
 * Setiap contoh membawa judul, kategori, alasan, perkiraan dana kasar, lama (tahun), dan 3 langkah kecil.
 * Semua bisa diubah di formulir. Gratis untuk semua paket.
 */
export type DreamTemplate = {
  key: string;
  emoji: string;
  title: string;
  category: string;
  why: string;
  /** perkiraan kasar (Rp), 0 = tidak perlu dana */
  amount: number;
  years: number;
  steps: string[];
};

export const DREAM_TEMPLATES: DreamTemplate[] = [
  {
    key: "umroh",
    emoji: "🕋",
    title: "Umroh bersama orang tua",
    category: "Spiritual",
    why: "Membahagiakan orang tua selagi mereka masih sehat.",
    amount: 70_000_000,
    years: 2,
    steps: ["Cek biaya umroh di 3 travel terpercaya", "Buka kantong tabungan khusus umroh", "Sisihkan uang umroh setiap gajian"],
  },
  {
    key: "usaha",
    emoji: "🏪",
    title: "Punya usaha sendiri",
    category: "Bisnis",
    why: "Punya penghasilan sendiri dan waktu yang lebih bebas.",
    amount: 25_000_000,
    years: 1,
    steps: ["Tulis 3 ide usaha yang paling saya kuasai", "Tanya 10 calon pembeli: mau beli atau tidak", "Coba jual 1 produk kecil minggu ini"],
  },
  {
    key: "omzet",
    emoji: "📈",
    title: "Omzet usaha naik 2 kali lipat",
    category: "Bisnis",
    why: "Usaha lebih stabil dan bisa menggaji orang lain.",
    amount: 15_000_000,
    years: 1,
    steps: ["Catat omzet harian selama 2 minggu", "Cari 1 cara jualan baru (online, reseller, titip)", "Hubungi 5 pelanggan lama untuk pesan lagi"],
  },
  {
    key: "rumah",
    emoji: "🏡",
    title: "Punya rumah sendiri",
    category: "Keluarga",
    why: "Tempat tinggal yang tenang untuk keluarga.",
    amount: 100_000_000,
    years: 5,
    steps: ["Tentukan lokasi & kisaran harga rumah", "Hitung uang muka (DP) yang dibutuhkan", "Sisihkan tabungan DP setiap bulan"],
  },
  {
    key: "pendidikan",
    emoji: "🎓",
    title: "Dana pendidikan anak",
    category: "Pendidikan",
    why: "Anak bisa sekolah di tempat terbaik tanpa berutang.",
    amount: 80_000_000,
    years: 5,
    steps: ["Cari tahu biaya sekolah yang dituju", "Buka kantong tabungan pendidikan", "Sisihkan rutin di awal bulan"],
  },
  {
    key: "utang",
    emoji: "🔓",
    title: "Bebas utang",
    category: "Keuangan",
    why: "Tidur lebih tenang dan penghasilan utuh untuk keluarga.",
    amount: 20_000_000,
    years: 1,
    steps: ["Tulis semua utang & cicilan di Tagihan", "Lunasi dari yang paling kecil dulu", "Kurangi 1 pengeluaran yang tidak perlu"],
  },
  {
    key: "darurat",
    emoji: "🛟",
    title: "Tabungan aman 6 bulan",
    category: "Keuangan",
    why: "Tetap tenang kalau ada musibah atau penghasilan turun.",
    amount: 30_000_000,
    years: 2,
    steps: ["Hitung pengeluaran wajib per bulan", "Pisahkan rekening/kantong tabungan aman", "Mulai sisihkan 10% setiap pemasukan"],
  },
  {
    key: "liburan",
    emoji: "✈️",
    title: "Liburan keluarga",
    category: "Perjalanan",
    why: "Waktu berkualitas dan kenangan indah bersama keluarga.",
    amount: 15_000_000,
    years: 1,
    steps: ["Pilih tujuan & perkiraan biaya", "Tentukan tanggal cuti", "Sisihkan uang liburan setiap minggu"],
  },
  {
    key: "sehat",
    emoji: "💪",
    title: "Badan sehat & bugar",
    category: "Kesehatan",
    why: "Badan sehat supaya kuat mengejar mimpi lainnya.",
    amount: 0,
    years: 1,
    steps: ["Jalan kaki 20 menit, 3 kali seminggu", "Minum air putih 8 gelas sehari", "Tidur sebelum jam 11 malam"],
  },
  {
    key: "karier",
    emoji: "🏢",
    title: "Naik jabatan atau pindah kerja yang lebih baik",
    category: "Karier",
    why: "Penghasilan naik dan pekerjaan lebih sesuai dengan saya.",
    amount: 3_000_000,
    years: 1,
    steps: ["Tulis 1 keahlian yang perlu saya kuasai", "Ikut 1 kelas atau pelatihan", "Perbarui CV dan kirim 5 lamaran"],
  },
];

/**
 * Contoh mimpi sesuai member (Ridha, 27 Des 2026): umroh hanya untuk yang memilih Islam.
 * Belum memilih atau agama lain = perjalanan ibadah. Umum (tanpa agama) = contoh itu tidak ditampilkan.
 */
export function dreamTemplates(faith: string | null): DreamTemplate[] {
  if (faith === "islam") return DREAM_TEMPLATES;
  if (faith === "umum") return DREAM_TEMPLATES.filter((t) => t.key !== "umroh");
  return DREAM_TEMPLATES.map((t) =>
    t.key === "umroh"
      ? { ...t, key: "ibadah", emoji: "🕊️", title: "Perjalanan ibadah bersama orang tua", steps: ["Pilih tujuan dan cek biayanya di 3 travel terpercaya", "Buka kantong tabungan khusus perjalanan ini", "Sisihkan uangnya setiap gajian"] }
      : t,
  );
}

/** Contoh langkah kecil per kategori (untuk yang menulis mimpi sendiri). */
export const STEP_IDEAS: Record<string, string[]> = {
  Karier: ["Tulis keahlian yang perlu dipelajari", "Ikut 1 kelas", "Perbarui CV"],
  Bisnis: ["Tulis 3 ide usaha", "Tanya 10 calon pembeli", "Coba jual 1 produk minggu ini"],
  Keuangan: ["Catat pengeluaran 7 hari", "Buka kantong tabungan khusus", "Sisihkan 10% setiap pemasukan"],
  Keluarga: ["Bicarakan mimpi ini dengan keluarga", "Hitung perkiraan biayanya", "Sisihkan rutin setiap bulan"],
  Pendidikan: ["Cari tahu biaya & syaratnya", "Buka kantong tabungan pendidikan", "Daftar atau tanya info pendaftaran"],
  Kesehatan: ["Jalan kaki 20 menit 3x seminggu", "Kurangi gorengan & manis", "Tidur lebih awal"],
  Perjalanan: ["Pilih tujuan & tanggal", "Cek perkiraan biaya", "Sisihkan uang setiap minggu"],
  Spiritual: ["Tentukan ibadah yang ingin ditingkatkan", "Ikut 1 kegiatan ibadah setiap minggu", "Sisihkan biaya ibadah rutin"],
  Sosial: ["Tentukan siapa yang ingin dibantu", "Ajak 2 teman ikut serta", "Sisihkan sedekah rutin"],
  Lainnya: ["Tulis apa langkah paling kecil yang bisa dimulai", "Cari 1 orang yang sudah berhasil", "Tentukan kapan mulai"],
};
