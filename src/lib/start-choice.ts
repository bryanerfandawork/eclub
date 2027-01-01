/**
 * "Mau mulai dari mana?" (Ridha, 22 Des 2026): ditanya sekali SETELAH setup 3 langkah selesai
 * (Satu catatan uang > Benih mimpi > Kenali posisi > Teman Tumbuh lahir > pertanyaan ini). Pilihan menentukan halaman yang dibuka.
 * `step` hanya dipakai untuk kompatibilitas member v0.29.0 (langkah 1 sempat mengikuti pilihan).
 * Disimpan sebagai assessment_results key START_KEY, scores.choice. "lewati" = tanpa pilihan (default mimpi).
 * Akun dari undangan tim (team.simple) tidak ditanya: langsung ke timnya.
 */
export const START_KEY = "start_choice";

export type StartChoiceKey = "keuangan" | "tim" | "bisnis" | "mimpi" | "kebiasaan" | "lewati";

export type StartChoice = {
  key: Exclude<StartChoiceKey, "lewati">;
  emoji: string;
  label: string;
  desc: string;
  /** item setup yang dipakai sebagai langkah 1 (kunci done map) */
  step: string;
  /** tujuan untuk akun Plus / Pro AI / Trial / admin */
  href: string;
  /** tujuan untuk akun Gratis (bagian yang langsung bisa dipakai) */
  hrefFree?: string;
  /** penjelasan jujur untuk akun Gratis */
  freeNote?: string;
};

export const START_CHOICES: StartChoice[] = [
  { key: "keuangan", emoji: "💰", label: "Atur keuangan", desc: "Catat uang masuk & keluar cukup diketik, saldo dan tagihan rapi.", step: "finance", href: "/keuangan" },
  {
    key: "tim",
    emoji: "👥",
    label: "Kerja bareng tim",
    desc: "Bagi tugas, checklist, laporan, dan acara untuk kantor, kuliah, komunitas, atau keluarga.",
    step: "work",
    href: "/tim",
    freeNote: "Gratis: aktivitas sendiri & ikut tim yang mengundang Anda. Mengajak tim: Plus.",
  },
  {
    key: "bisnis",
    emoji: "🏪",
    label: "Kelola usaha",
    desc: "Pisahkan uang usaha, kasir, stok, dan laporan laba.",
    step: "biz",
    href: "/bisnis",
    hrefFree: "/keuangan/buku?new=business",
    freeNote: "Gratis: 1 buku keuangan usaha (pisah dari uang pribadi). Kasir, stok & etalase: Plus.",
  },
  { key: "mimpi", emoji: "💭", label: "Wujudkan mimpi", desc: "Tulis mimpi dari contoh, langkah kecilnya sudah disiapkan.", step: "dream", href: "/goals/baru" },
  {
    key: "kebiasaan",
    emoji: "🔥",
    label: "Bangun kebiasaan baik",
    desc: "Tantangan (ibadah, sehat, nabung, belajar) dan kebiasaan tetap di satu tempat. Lapor kurang dari 1 menit.",
    step: "challenge",
    href: "/tantangan",
    freeNote: "Gratis: 1 tantangan 7 hari dari daftar + 2 kebiasaan tetap. Plus: 3 tantangan, lama bebas, tulis sendiri, kebiasaan tanpa batas.",
  },
];

/** Item langkah 1 untuk pilihan tertentu (tanpa pilihan / lewati = tulis mimpi). */
export const stepItemOf = (choice: string | null | undefined) => START_CHOICES.find((c) => c.key === choice)?.step ?? "dream";
/** Semua item yang bisa jadi langkah 1. */
export const STEP1_KEYS = START_CHOICES.map((c) => c.step);
