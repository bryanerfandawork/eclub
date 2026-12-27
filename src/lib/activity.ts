/**
 * Jenis Aktivitas (ruang kerja). Dipakai server maupun browser, tanpa akses database.
 * Perusahaan & Project punya fitur khusus (buku usaha, keuangan project). Aktivitas lain
 * (kuliah, komunitas, pengajian, …) memakai mesin yang sama: anggota, bagian, tugas, checklist, kalender.
 * SQL 038 menambah kolom icon, act_type, kind_label, level_label.
 */

export type WsKind = "company" | "project" | "activity";
export type WsLike = { kind: string; icon?: string | null; act_type?: string | null; kind_label?: string | null; level_label?: string | null };

type Preset = {
  label: string;
  icon: string;
  /** Contoh singkat di kartu pilihan. */
  desc: string;
  /** Nama tingkat ke-2 (bagian). */
  level: string;
  levelEx: string;
  taskEx: string;
  /** Bagian awal yang ditawarkan saat dibuat. */
  sections: string[];
  /** Contoh bagian yang bisa diketuk saat menambah bagian. */
  ideas: string[];
  /** Saran fitur yang cocok, tampil di halaman aktivitas. */
  tip: string;
};

export const ACT_PRESETS: Record<string, Preset> = {
  kuliah: {
    label: "Kuliah",
    icon: "🎓",
    desc: "Tugas, ujian, kerja kelompok",
    level: "Mata kuliah",
    levelEx: "Statistika",
    taskEx: "Makalah bab 2",
    sections: [],
    ideas: ["UTS", "UAS", "Kerja kelompok", "Organisasi kampus", "Skripsi"],
    tip: "Buat 1 bagian per mata kuliah. Isi tenggat tugas & ujian supaya muncul di Laporan Harian. Kerja kelompok? Undang teman lalu bagi tugasnya.",
  },
  komunitas: {
    label: "Komunitas",
    icon: "🤝",
    desc: "Kopdar, acara, relawan",
    level: "Program",
    levelEx: "Kopdar bulanan",
    taskEx: "Booking tempat",
    sections: ["Acara", "Anggota & relawan", "Kas & iuran"],
    ideas: ["Acara", "Anggota & relawan", "Kas & iuran", "Publikasi", "Kolaborasi"],
    tip: "Agenda rutin cukup dibuat sekali sebagai tugas rutin 🔁, nanti muncul sendiri sesuai jadwal. Kas & iuran bisa dicatat rapi di Keuangan › Uang titipan, lalu dihubungkan ke aktivitas ini.",
  },
  pengajian: {
    label: "Pengajian",
    icon: "🕌",
    desc: "Kajian rutin, konsumsi, infaq",
    level: "Agenda",
    levelEx: "Kajian rutin",
    taskEx: "Hubungi ustaz pengisi",
    sections: ["Kajian rutin", "Konsumsi & tempat", "Kas & infaq"],
    ideas: ["Kajian rutin", "Konsumsi & tempat", "Kas & infaq", "Santunan", "Hari besar"],
    tip: "Kajian mingguan cukup dibuat sekali sebagai tugas rutin 🔁 (pilih harinya), nanti muncul sendiri tiap pekan. Infaq & kas dicatat di Keuangan › Uang titipan supaya tidak tercampur uang pribadi.",
  },
  ibadah: {
    label: "Kegiatan ibadah",
    icon: "🙏",
    desc: "Jadwal rutin, tempat, donasi",
    level: "Agenda",
    levelEx: "Ibadah mingguan",
    taskEx: "Hubungi pengisi acara",
    sections: ["Jadwal rutin", "Konsumsi & tempat", "Kas & donasi"],
    ideas: ["Jadwal rutin", "Konsumsi & tempat", "Kas & donasi", "Bakti sosial", "Hari besar"],
    tip: "Jadwal mingguan cukup dibuat sekali sebagai tugas rutin 🔁 (pilih harinya), nanti muncul sendiri tiap pekan. Kas & donasi dicatat di Keuangan › Uang titipan supaya tidak tercampur uang pribadi.",
  },
  organisasi: {
    label: "Organisasi",
    icon: "🏛️",
    desc: "Divisi, rapat, program kerja",
    level: "Divisi",
    levelEx: "Humas",
    taskEx: "Buat poster acara",
    sections: ["Rapat", "Program kerja", "Kas"],
    ideas: ["Rapat", "Program kerja", "Kas", "Humas", "Acara"],
    tip: "Buat 1 bagian per divisi, jadikan ketua divisi Pengelola supaya bisa membagi tugas sendiri.",
  },
  keluarga: {
    label: "Keluarga",
    icon: "🏠",
    desc: "Urusan rumah & anak",
    level: "Urusan",
    levelEx: "Rumah",
    taskEx: "Bayar listrik",
    sections: ["Rumah", "Anak", "Belanja"],
    ideas: ["Rumah", "Anak", "Belanja", "Kesehatan", "Liburan"],
    tip: "Pekerjaan rumah rutin cukup dibuat sekali sebagai tugas rutin 🔁 lengkap dengan checklist. Keuangan keluarga bisa dibuka di Keuangan › Buku keluarga.",
  },
};
export const CUSTOM = "lainnya";
const CUSTOM_PRESET: Preset = { label: "Aktivitas", icon: "📌", desc: "Nama & ikon sendiri", level: "Bagian", levelEx: "Persiapan", taskEx: "Langkah pertama", sections: [], ideas: ["Persiapan", "Pelaksanaan", "Evaluasi"], tip: "Bagi aktivitas ini menjadi beberapa bagian, lalu isi tugas lengkap dengan siapa yang mengerjakan dan tenggatnya." };

/** Ikon yang bisa dipilih. */
export const ICONS = ["📌", "🎓", "📚", "🤝", "🕌", "⛪", "🙏", "🏛️", "🏠", "👨‍👩‍👧", "⚽", "🏃", "🎨", "🎵", "📸", "🎤", "💻", "🌱", "🍳", "✈️", "🩺", "💪", "🧕", "🎉", "🛠️", "📖", "❤️", "⭐", "🏪", "🎯"];

export const presetOf = (w: Pick<WsLike, "act_type">) => (w.act_type && ACT_PRESETS[w.act_type]) || CUSTOM_PRESET;

export function wsIcon(w: WsLike) {
  if (w.icon) return w.icon;
  if (w.kind === "project") return "🎯";
  if (w.kind === "company") return "🏢";
  return presetOf(w).icon;
}

export function wsKindLabel(w: WsLike) {
  if (w.kind === "project") return "Project";
  if (w.kind === "company") return "Perusahaan";
  return w.kind_label || presetOf(w).label;
}

/** Nama tingkat ke-2: Project → Tahapan, Perusahaan → Area kerja, aktivitas → sesuai jenis/isian sendiri. */
export function levelName(w: WsLike) {
  if (w.level_label) return w.level_label;
  if (w.kind === "project") return "Tahapan";
  if (w.kind === "company") return "Area kerja";
  return presetOf(w).level;
}

export function levelEx(w: WsLike) {
  if (w.kind === "project") return "Melengkapi dokumen";
  if (w.kind === "company") return "Pengerjaan orderan";
  return presetOf(w).levelEx;
}

/** Contoh bagian untuk diketuk. */
export function levelIdeas(w: WsLike): readonly string[] {
  if (w.kind === "project") return ["Persiapan", "Melengkapi dokumen", "Pelaksanaan", "Promosi", "Laporan & evaluasi"];
  if (w.kind === "company") return ["Pengerjaan orderan", "Promosi & konten", "Pengadaan bahan", "Pengiriman", "Administrasi & keuangan", "Rutin harian"];
  return presetOf(w).ideas;
}

export function taskEx(w: WsLike) {
  if (w.kind === "project") return "Mendaftarkan NIB";
  if (w.kind === "company") return "Press pin orderan 50 pcs";
  return presetOf(w).taskEx;
}

/** Punya tanggal selesai (opsional)? Perusahaan berjalan terus. */
export const hasEnd = (kind: string) => kind !== "company";
/** Bisa dikaitkan ke 1 mimpi? Project memakai pembagian laba di tab Keuangan. */
export const hasDream = (kind: string) => kind !== "project";
/** Bisa dihubungkan ke buku keuangan (usaha / uang titipan)? */
export const hasBook = (kind: string) => kind !== "project";
