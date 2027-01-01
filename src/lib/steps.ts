/**
 * Setup awal EClub = 3 langkah ringan (Ridha, 21 Des 2026: 5 langkah terasa seperti dicecar pertanyaan).
 * Urutannya sejak 1 Jan 2027 dimulai dari yang sudah akrab, lalu pelan-pelan ke ciri EClub:
 * 1 Satu catatan uang -> 2 Benih mimpi ("Kalau uang sudah rapi, ingin dipakai untuk apa?") -> 3 Kenali posisi (Growth Stage + cara EClub bekerja).
 * Setelah setup selesai & Teman Tumbuh lahir: "Mau mulai dari mana?" (/pilih-awal, Ridha 22 Des 2026).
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
    key: "uang",
    title: "Satu Catatan Uang",
    q: "Uang Anda hari ini ke mana?",
    why: "Cukup ketik seperti mengirim pesan, misalnya: beli bensin 30rb. Kurang dari satu menit.",
    items: [{ key: "finance", label: "Catat 1 uang masuk atau keluar", href: "/keuangan", min: 1 }],
  },
  {
    no: 2,
    key: "mimpi",
    title: "Benih Mimpi",
    q: "Kalau uang sudah rapi, ingin dipakai untuk apa?",
    why: "Pilih dari contoh atau tulis sendiri. Langkah kecilnya sudah kami siapkan, dan gambarnya makin hidup setiap Anda melangkah.",
    items: [{ key: "dream", label: "Pilih 1 mimpi (ada contohnya)", href: "/goals/baru", min: 2 }],
  },
  {
    no: 3,
    key: "posisi",
    title: "Kenali Posisi",
    q: "Anda sedang di tahap mana?",
    why: "10 pertanyaan pilihan, lalu lihat sebentar cara EClub bekerja. Setelah itu Teman Tumbuh Anda bangun.",
    items: [
      { key: "placement", label: "Growth Stage: lihat tahap Anda (3 menit)", href: "/posisi", min: 3 },
      { key: "ritme", label: "Kenali cara EClub bekerja", href: "/kenalan", min: 1 },
    ],
  },
];

/** Item yang tidak dipakai untuk member ini (cadangan; saat ini tidak ada yang diset off). */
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
      { key: "work", label: "Aktivitas yang Anda jalani", href: "/tim#baru", min: 1, why: "Wadah rencana harian, misalnya usaha, kerja, atau kuliah." },
      { key: "challenge", label: "Satu tantangan atau kebiasaan", href: "/tantangan", min: 2, why: "Jadi pengingat harian dan makanan Teman Tumbuh." },
      { key: "life", label: "Definisi sukses & nilai hidup", href: "/my-life", min: 3, why: "Pegangan saat harus memilih prioritas." },
    ],
  },
  {
    key: "kondisi",
    title: "Rapikan kondisi",
    why: "Titik awal yang jujur membuat jarak ke mimpi bisa dihitung.",
    items: [
      { key: "finance", label: "Catat uang masuk & keluar", href: "/keuangan", min: 1, why: "Cukup ketik, misal: beli bensin 30rb." },
      { key: "income", label: "Peta Income: uang datang dari mana", href: "/income", min: 2, why: "Terisi sendiri dari catatan Keuangan." },
    ],
  },
  {
    key: "potensi",
    title: "Kenali diri lebih dalam",
    why: "Rencana yang cocok dengan gaya dan bakat lebih mudah dijalankan.",
    items: [
      { key: "minat", label: "Minat, bakat, passion & hobi", href: "/potensi#minat", min: 2, why: "Pilih saja dari daftar." },
      { key: "jalur", label: "Talent Type", href: "/jalur-rezeki", min: 5, why: "Kenali bakat bawaan Anda." },
      { key: "gaya", label: "People Style", href: "/gaya-diri", min: 8, why: "Kenali cara Anda menghadapi orang lain." },
      { key: "swot", label: "Personal SWOT", href: "/potensi#swot", min: 4, why: "Kekuatan, kelemahan, peluang, tantangan." },
      { key: "aset", label: "Peta Aset", href: "/potensi#aset", min: 3, why: "Modal uang, relasi, keahlian, dan barang." },
      { key: "wheel", label: "Business Skills", href: "/assessment/8-wheel-entrepreneur", min: 5, why: "Lihat keterampilan usaha yang perlu dilatih." },
    ],
  },
  {
    key: "income",
    title: "Action Plan",
    why: "Target adalah tujuannya. Tantangan, Aktivitas, Acara, dan Ikhtiar Langit cara menjalaninya.",
    items: [
      { key: "target", label: "Buat satu target dari mimpi", href: "/target", min: 2, why: "Jualan per hari atau uang masuk per bulan. Progresnya terisi sendiri." },
      { key: "rekap", label: "Rekap & rekomendasi untuk Anda", href: "/siapa-saya#rekap", min: 2, why: "Semua isian dalam satu halaman + saran kelas." },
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
