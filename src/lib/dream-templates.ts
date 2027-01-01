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
  /** Mimpi kecil: lamanya dalam hari, mengalahkan `years`. */
  days?: number;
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

/** Mimpi kecil 30 hari: untuk yang belum tahu mau ke mana, mencoba dulu lebih mudah daripada memutuskan (Ridha, 1 Jan 2027). */
export const SMALL_DREAMS: DreamTemplate[] = [
  { key: "k_tabung", emoji: "🐷", title: "Tabungan pertama Rp300 ribu", category: "Keuangan", why: "Membuktikan ke diri sendiri bahwa saya bisa menyisihkan uang.", amount: 300_000, years: 0, days: 30, steps: ["Pilih kantong untuk tabungan ini", "Sisihkan Rp10 ribu hari ini", "Pilih 1 jajan yang dikurangi minggu ini"] },
  { key: "k_usaha", emoji: "🛍️", title: "Menjual 1 produk ke 10 orang", category: "Bisnis", why: "Mencoba dulu sebelum membesarkan.", amount: 0, years: 0, days: 30, steps: ["Tulis 3 hal yang bisa saya jual", "Tanya 3 teman mana yang mau mereka beli", "Tawarkan ke 1 orang hari ini"] },
  { key: "k_karier", emoji: "📚", title: "Menguasai 1 keahlian baru", category: "Karier", why: "Supaya pilihan kerja saya lebih banyak.", amount: 0, years: 0, days: 30, steps: ["Pilih 1 keahlian yang paling dibutuhkan", "Belajar 10 menit hari ini", "Praktikkan 1 kali minggu ini"] },
  { key: "k_sehat", emoji: "🚶", title: "Badan lebih segar dalam 30 hari", category: "Kesehatan", why: "Supaya tidak cepat lelah.", amount: 0, years: 0, days: 30, steps: ["Jalan kaki 10 menit hari ini", "Siapkan botol minum di meja", "Tidur 30 menit lebih awal malam ini"] },
  { key: "k_keluarga", emoji: "🏡", title: "Waktu khusus keluarga setiap minggu", category: "Keluarga", why: "Supaya kesibukan tidak mengambil semuanya.", amount: 0, years: 0, days: 30, steps: ["Tanya keluarga ingin melakukan apa", "Pilih hari dan jamnya", "Simpan HP 30 menit saat bersama"] },
  { key: "k_ibadah", emoji: "🤲", title: "Ibadah lebih teratur", category: "Spiritual", why: "Supaya hati lebih tenang.", amount: 0, years: 0, days: 30, steps: ["Pilih 1 ibadah yang ingin dijaga", "Tentukan waktunya setiap hari", "Lakukan hari ini, sebentar saja"] },
];

/** 3 pertanyaan untuk yang belum tahu mimpinya. `t` = contoh mimpi yang didukung jawaban itu. */
export const FINDER = [
  {
    q: "Apa yang paling sering Anda pikirkan akhir-akhir ini?",
    a: [
      { l: "💸 Uang terasa kurang", t: ["utang", "darurat", "usaha", "k_tabung"] },
      { l: "👨‍👩‍👧 Keluarga saya", t: ["rumah", "pendidikan", "liburan", "k_keluarga"] },
      { l: "💼 Pekerjaan atau usaha", t: ["usaha", "omzet", "karier", "k_usaha", "k_karier"] },
      { l: "😮‍💨 Badan dan pikiran lelah", t: ["sehat", "liburan", "k_sehat", "k_keluarga"] },
      { l: "🤲 Ingin lebih dekat dengan Tuhan", t: ["umroh", "ibadah", "k_ibadah"], faith: true },
    ],
  },
  {
    q: "Kalau hidup Anda membaik, siapa yang paling ingin Anda lihat tersenyum?",
    a: [
      { l: "🙂 Diri saya sendiri", t: ["sehat", "karier", "utang", "k_sehat", "k_karier"] },
      { l: "👵 Orang tua", t: ["umroh", "ibadah", "rumah", "k_keluarga"] },
      { l: "💑 Pasangan dan anak", t: ["pendidikan", "rumah", "liburan", "k_keluarga", "k_tabung"] },
      { l: "🤝 Banyak orang", t: ["usaha", "omzet", "k_usaha", "k_ibadah"] },
    ],
  },
  {
    q: "Mau mulai seberapa besar?",
    a: [
      { l: "🌱 Kecil dulu, 30 hari", t: [], size: "small" },
      { l: "🎯 Sekitar 1 tahun", t: [], size: "year" },
      { l: "⛰️ Beberapa tahun, yang besar sekalian", t: [], size: "big" },
    ],
  },
] as const satisfies { q: string; a: { l: string; t: string[]; faith?: boolean; size?: "small" | "year" | "big" }[] }[];

/** 3 mimpi yang paling cocok dengan jawabannya. Jawaban pertama dihitung paling berat. */
export function findDreams(faith: string | null, picks: number[]): DreamTemplate[] {
  const [a, b, c] = FINDER.map((f, i) => f.a[picks[i]] as { t: readonly string[]; size?: string } | undefined);
  const pool = c?.size === "small" ? SMALL_DREAMS.filter((t) => faith !== "umum" || t.key !== "k_ibadah") : dreamTemplates(faith);
  const near = (t: DreamTemplate) => (c?.size === "year" && t.years <= 1) || (c?.size === "big" && t.years > 1) ? 1 : 0;
  const score = (t: DreamTemplate) => (a?.t.includes(t.key) ? 3 : 0) + (b?.t.includes(t.key) ? 2 : 0) + near(t);
  return pool.map((t, i) => ({ t, i, s: score(t) })).sort((x, y) => y.s - x.s || x.i - y.i).slice(0, 3).map((x) => x.t);
}
