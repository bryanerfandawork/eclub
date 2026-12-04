/** Isi paket EClub Pro AI (dipakai di Paket, Beli Pro AI, Asisten, dan halaman depan). */
export const PRO_PERKS: { emoji: string; title: string; desc: string }[] = [
  { emoji: "💬", title: "Teman Cerita", desc: "Curhat & diskusi dengan AI yang sudah kenal mimpi, kondisi, dan gaya diri Anda." },
  { emoji: "📓", title: "Jurnal jadi sistem", desc: "Tulis seperti diary. Rencana, catatan uang, kebiasaan, dan syukur tersusun sendiri, Anda tinggal setuju." },
  { emoji: "🎙️", title: "Pesan suara", desc: "Malas mengetik? Cukup bicara, AI yang mencatat." },
  { emoji: "🧾", title: "Foto nota", desc: "Foto struk belanja langsung jadi catatan keuangan." },
  { emoji: "⏰", title: "Pengingat cerdas", desc: "Tiap pagi AI menagih kerjaan yang tertunda, tagihan dekat, dan memberi saran perbaikan." },
  { emoji: "📊", title: "Rapor Mingguan AI", desc: "AI membaca seminggu Anda lalu memberi 3 saran yang langsung jadi rencana." },
  { emoji: "🔍", title: "Analisis keuangan", desc: "\"Bulan ini boros di mana?\" Dijawab dari catatan Anda sendiri." },
  { emoji: "💎", title: "Simulasi mimpi", desc: "\"Kalau nabung 500rb, kapan tercapai?\" Langsung dihitung dari target mimpi Anda." },
  { emoji: "🧭", title: "Coach bisnis", desc: "SWOT, harga jual, rencana 90 hari dari posisi SEF, dan rencana pelunasan utang." },
  { emoji: "✍️", title: "Bantu tulis", desc: "Caption jualan, pesan tagihan yang sopan, bio usaha, penawaran kerja sama." },
  { emoji: "📄", title: "CV dipoles AI", desc: "Ringkasan profil, narasi capaian, dan analisis CV ditulis AI dari perjalanan Anda di EClub." },
];

/** Ke mana hasil obrolan Pro AI masuk: semuanya tersambung ke fitur yang sudah ada. */
export const PRO_FLOW: { emoji: string; title: string; desc: string }[] = [
  { emoji: "📌", title: "Hari ini", desc: "Rencana & langkah mimpi" },
  { emoji: "💸", title: "Keuangan", desc: "Catatan uang & foto nota" },
  { emoji: "🔁", title: "Kebiasaan", desc: "Kebiasaan baru dipantau" },
  { emoji: "🙏", title: "Jurnal syukur", desc: "Syukur tersimpan" },
  { emoji: "💎", title: "Mimpi", desc: "Simulasi & langkah" },
  { emoji: "📊", title: "Evaluasi", desc: "Rapor Mingguan AI" },
];

/** Nama paket untuk tampilan. Pro AI adalah keanggotaan tersendiri (sudah termasuk semua fitur Plus). */
export const TIER_NAME = { free: "EClub Free", plus: "EClub Plus", pro: "EClub Pro AI" } as const;

/** Kalimat jujur soal batas wajar Pro AI (kredit bulanan dari Admin > Paket). */
export function proFairUse(settings: Record<string, unknown>) {
  const v = settings.ai_monthly_credits;
  const pool = v === null || v === "" ? null : Number(v ?? 750);
  return pool == null
    ? "Dipakai dengan batas wajar harian. Butuh lebih? Tambah Kredit AI kapan saja."
    : `Termasuk ${pool.toLocaleString("id-ID")} kredit AI per bulan (±${pool.toLocaleString("id-ID")} pesan) dengan batas wajar harian. Butuh lebih? Tambah Kredit AI kapan saja.`;
}
