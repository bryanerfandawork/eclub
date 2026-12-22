/**
 * Setup awal EClub = 3 langkah ringan (Ridha, 21 Des 2026: 5 langkah terasa seperti dicecar pertanyaan):
 * 1 Mulai dari pilihan "Mau mulai dari mana?" (22 Des: mimpi/keuangan/tim/usaha/kebiasaan) -> 2 Cek Posisi (3 menit)
 * -> 3 Kenali cara EClub bekerja.
 * Isian lain (nilai hidup, kondisi keuangan, potensi diri, rencana income, rutinitas) TIDAK menahan setup:
 * pindah ke LATER ("Lengkapi kapan saja"), disarankan satu per satu setelah setup selesai.
 */
export type StepItem = {
  key: string;
  label: string;
  href: string;
  optional?: boolean;
  /** khusus Plus, terkunci di akun gratis */
  locked?: boolean;
  /** tidak tampil sebagai chip di atas halaman */
  hidden?: boolean;
  /** manfaat singkat (dipakai di daftar "Lengkapi kapan saja") */
  why?: string;
  /** perkiraan menit */
  min?: number;
};
export type Step = { no: number; key: string; title: string; q: string; why: string; items: StepItem[] };

export const STEPS: Step[] = [
  {
    no: 1,
    key: "pilihan",
    title: "Mulai dari Pilihan",
    q: "Coba satu fitur yang Anda butuhkan",
    why: "Satu isian kecil di bagian yang Anda pilih saat daftar (mau mulai dari mana). Pilihan bisa diganti kapan saja.",
    // Hanya SATU item yang aktif, sesuai pilihan "Mau mulai dari mana?" (lib/start-choice.ts). Sisanya off (done[`${key}_off`]).
    items: [
      { key: "dream", label: "Tulis 1 mimpi (pakai contoh)", href: "/goals/baru", min: 2 },
      { key: "finance", label: "Catat 1 uang masuk atau keluar", href: "/keuangan", min: 1 },
      { key: "work", label: "Buat 1 aktivitas (sendiri atau tim)", href: "/tim", min: 2 },
      { key: "biz", label: "Siapkan usaha Anda", href: "/bisnis", min: 3 },
      { key: "challenge", label: "Mulai 1 tantangan atau kebiasaan", href: "/tantangan", min: 1 },
    ],
  },
  {
    no: 2,
    key: "posisi",
    title: "Cek Posisi",
    q: "Di mana posisi Anda sekarang?",
    why: "10 pertanyaan pilihan ganda, sekitar 3 menit. Hasilnya menentukan kelas dan saran yang cocok untuk Anda.",
    items: [{ key: "placement", label: "Cek Posisi (3 menit)", href: "/posisi", min: 3 }],
  },
  {
    no: 3,
    key: "kenalan",
    title: "Kenali EClub",
    q: "Bagaimana semuanya terhubung?",
    why: "Lihat sebentar cara fitur EClub saling terhubung dan apa manfaatnya untuk Anda. Setelah itu Teman Tumbuh Anda bangun.",
    items: [{ key: "ritme", label: "Kenali cara EClub bekerja", href: "/kenalan", min: 2 }],
  },
];

/** Item yang tidak dipakai untuk member ini (bukan pilihan langkah 1-nya). */
export const isOff = (key: string, done: Record<string, boolean> | null | undefined) => !!done?.[`${key}_off`];

/** Isian yang boleh dilengkapi kapan saja setelah setup. Urutan = urutan saran. */
export type LaterGroup = { key: string; title: string; why: string; items: StepItem[] };
export const LATER: LaterGroup[] = [
  {
    key: "rencana",
    title: "Hidupkan mimpi",
    why: "Supaya mimpi punya angka, tanggal, dan langkah harian.",
    items: [
      { key: "dream_num", label: "Beri angka & tanggal pada mimpi", href: "/goals", min: 2, why: "EClub menghitung berapa yang perlu disisihkan per bulan." },
      { key: "rutinitas", label: "Aktivitas & kebiasaan", href: "/rutinitas", min: 3, why: "Jadi pengingat harian dan makanan Teman Tumbuh." },
      { key: "life", label: "Definisi sukses & nilai hidup", href: "/my-life", min: 3, why: "Pegangan saat harus memilih prioritas." },
    ],
  },
  {
    key: "kondisi",
    title: "Rapikan kondisi",
    why: "Titik awal yang jujur membuat jarak ke mimpi bisa dihitung.",
    items: [
      { key: "finance", label: "Catat uang masuk & keluar", href: "/keuangan", min: 1, why: "Cukup ketik, misal: beli bensin 30rb." },
      { key: "income", label: "Kesibukan, penghasilan & pengeluaran", href: "/income#kondisi", min: 4, why: "Dasar rekomendasi ide income untuk Anda." },
    ],
  },
  {
    key: "potensi",
    title: "Kenali diri lebih dalam",
    why: "Rencana yang cocok dengan gaya dan bakat lebih mudah dijalankan.",
    items: [
      { key: "minat", label: "Minat, bakat, passion & hobi", href: "/potensi#minat", min: 2, why: "Pilih saja dari daftar." },
      { key: "gaya", label: "Tes Gaya Diri", href: "/gaya-diri", min: 8, why: "Kenali cara Anda bekerja dan berkomunikasi." },
      { key: "swot", label: "Personal SWOT", href: "/potensi#swot", min: 4, why: "Kekuatan, kelemahan, peluang, tantangan." },
      { key: "aset", label: "Peta Aset", href: "/potensi#aset", min: 3, why: "Modal uang, relasi, keahlian, dan barang." },
      { key: "wheel", label: "8 Wheel Entrepreneur", href: "/assessment/8-wheel-entrepreneur", min: 5, why: "Cek 8 sisi kehidupan wirausaha." },
    ],
  },
  {
    key: "income",
    title: "Rencana income",
    why: "Mimpi diterjemahkan jadi rencana penghasilan.",
    items: [
      { key: "plan", label: "Tentukan rencana income", href: "/rencana", min: 4, why: "Dari mana uang untuk mimpi akan datang." },
      { key: "target", label: "Pecah mimpi jadi target jualan", href: "/target", min: 3, why: "Berapa yang perlu dijual setiap hari." },
      { key: "rekap", label: "Rekap & rekomendasi untuk Anda", href: "/rekap", min: 2, why: "Semua isian dalam satu halaman + saran kelas." },
    ],
  },
];

export const base = (href: string) => href.split("#")[0];

/** Halaman mana termasuk langkah berapa (untuk penunjuk "Langkah X dari 5").  */
export function stepOfPath(path: string, done?: Record<string, boolean> | null): Step | null {
  for (const s of STEPS) if (s.items.some((i) => !isOff(i.key, done) && (path === base(i.href) || path.startsWith(base(i.href) + "/")))) return s;
  return null;
}

/** Urutan isian setup (tombol Lanjut mengikuti urutan ini). */
const FLOW = STEPS.flatMap((s) => s.items.map((i) => ({ ...i, step: s.no })));

export type NextInfo = { blocked: StepItem | null; target: { label: string; href: string } };

/**
 * Tujuan tombol Lanjut dari halaman ini.
 * - Kalau isian wajib di halaman ini belum selesai: terkunci (blocked).
 * - Selain itu: isian wajib berikutnya yang belum selesai SETELAH halaman ini; kalau tidak ada, yang terlewat sebelumnya;
 *   kalau semua sudah: rekap, lalu evaluasi.
 */
export function nextFrom(path: string, done: Record<string, boolean>): NextInfo | null {
  const at = (href: string) => path === base(href) || path.startsWith(base(href) + "/");
  const here = FLOW.map((x, i) => ({ x, i })).filter(({ x }) => at(x.href) && !isOff(x.key, done));
  if (!here.length) return null;
  const pos = here[here.length - 1].i;
  const req = (x: StepItem) => !x.optional && !done[`${x.key}_locked`] && !isOff(x.key, done);
  const blocked = here.map(({ x }) => x).find((x) => req(x) && !done[x.key]) ?? null;
  const open = (x: (typeof FLOW)[number]) => req(x) && !done[x.key] && !at(x.href);
  const after = FLOW.slice(pos + 1).find(open);
  const before = FLOW.slice(0, pos).find(open);
  const t = before ?? after; // yang terlewat diselesaikan dulu, baru maju
  const label = (x: (typeof FLOW)[number]) => `Langkah ${x.step} · ${x.label}`;
  if (t) return { blocked, target: { label: label(t), href: t.href } };
  if (path === "/evaluasi" || path === "/kenalan") return { blocked, target: { label: "Mulai laporan harian", href: "/today" } };
  return { blocked, target: { label: "Kembali ke Taman Tumbuh", href: "/dashboard" } };
}
