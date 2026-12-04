/**
 * CV Saya: tipe & aturan bersama (server maupun browser, tanpa akses database).
 * Data disimpan di cv_profiles & cv_entries (SQL 048).
 */

export type CvSection = "experience" | "education" | "project" | "organization" | "training" | "certification" | "award";
export type CvSource = "manual" | "workspace" | "agenda" | "course" | "certificate" | "event" | "dream" | "book";

export type CvProfile = {
  headline: string | null;
  summary: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  links: string | null;
  skills: string[];
  languages: string[];
  ai_analysis?: CvAiAnalysis | null;
  ai_analysis_at?: string | null;
};

export type CvEntry = {
  id: string;
  section: CvSection;
  title: string;
  org: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  description: string | null;
  source: CvSource;
  source_id: string | null;
  auto_dates: boolean;
  included: boolean;
  sort: number;
};

/** Bahan CV yang ditemukan dari data EClub, belum dipilih pengguna. */
export type CvSuggestion = {
  source: Exclude<CvSource, "manual">;
  source_id: string;
  section: CvSection;
  icon: string;
  /** Asal data untuk ditampilkan, mis. "Aktivitas · Project". */
  origin: string;
  title: string;
  org: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  /** Narasi capaian (template), satu poin per baris. */
  description: string;
  /** Fakta mentah untuk AI (Pro AI). */
  facts: string[];
};

export type CvAiAnalysis = { kekuatan: string[]; kembangkan: string[]; saran_cv: string[]; posisi_cocok: string[] };

/** Urutan bagian di CV (standar perusahaan: pengalaman dulu). */
export const SECTIONS: { key: CvSection; label: string; add: string; titleLabel: string; orgLabel: string; titleEx: string; orgEx: string }[] = [
  { key: "experience", label: "Pengalaman Kerja & Usaha", add: "Tambah pengalaman kerja", titleLabel: "Posisi / jabatan", orgLabel: "Perusahaan / usaha", titleEx: "Staf Admin Penjualan", orgEx: "PT Maju Bersama" },
  { key: "project", label: "Project", add: "Tambah project", titleLabel: "Peran", orgLabel: "Nama project", titleEx: "Pemimpin Project", orgEx: "Bazar UMKM Ramadan" },
  { key: "organization", label: "Organisasi & Kegiatan", add: "Tambah organisasi", titleLabel: "Peran", orgLabel: "Organisasi / kegiatan", titleEx: "Bendahara", orgEx: "Karang Taruna RW 05" },
  { key: "education", label: "Pendidikan", add: "Tambah pendidikan", titleLabel: "Jenjang & jurusan", orgLabel: "Sekolah / kampus", titleEx: "S1 Manajemen", orgEx: "Universitas Gadjah Mada" },
  { key: "training", label: "Pelatihan & Kursus", add: "Tambah pelatihan", titleLabel: "Nama pelatihan", orgLabel: "Penyelenggara", titleEx: "Digital Marketing Dasar", orgEx: "Kemnaker" },
  { key: "certification", label: "Sertifikasi", add: "Tambah sertifikat", titleLabel: "Nama sertifikat", orgLabel: "Penerbit", titleEx: "Sertifikat Halal", orgEx: "BPJPH" },
  { key: "award", label: "Prestasi & Pencapaian", add: "Tambah prestasi", titleLabel: "Prestasi", orgLabel: "Pemberi / konteks", titleEx: "Juara 1 Lomba Business Plan", orgEx: "Dinas Koperasi DIY" },
];
export const sectionOf = (k: string) => SECTIONS.find((s) => s.key === k) ?? SECTIONS[0];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** "Mar 2025" */
export const monthYear = (d: string | null) => (d ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "");
/** "Mar 2025 – Sekarang" / "Mar 2025 – Jun 2025" / "Jun 2025". */
export function dateRange(e: Pick<CvEntry, "start_date" | "end_date" | "is_current">) {
  const a = monthYear(e.start_date);
  const b = e.is_current ? "Sekarang" : monthYear(e.end_date);
  if (a && b && a !== b) return `${a} – ${b}`;
  return a || b;
}
/** Lama berjalan, mis. "1 thn 3 bln". */
export function duration(e: Pick<CvEntry, "start_date" | "end_date" | "is_current">, today: string) {
  if (!e.start_date) return "";
  const end = e.is_current || !e.end_date ? today : e.end_date;
  const m = (Number(end.slice(0, 4)) - Number(e.start_date.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(e.start_date.slice(5, 7)) + 1;
  if (m <= 0) return "";
  const y = Math.floor(m / 12);
  const r = m % 12;
  return [y ? `${y} thn` : "", r ? `${r} bln` : ""].filter(Boolean).join(" ");
}

/** Urutan standar CV: yang digeser manual (sort), lalu yang masih berjalan, lalu terbaru dulu. */
export function sortEntries<T extends { id: string; sort: number; is_current: boolean; start_date: string | null; end_date: string | null }>(xs: T[]): T[] {
  return [...xs].sort((a, b) => a.sort - b.sort || Number(b.is_current) - Number(a.is_current) || (b.end_date ?? b.start_date ?? "").localeCompare(a.end_date ?? a.start_date ?? "") || (b.start_date ?? "").localeCompare(a.start_date ?? ""));
}

export const bullets = (d: string | null) =>
  (d ?? "")
    .split("\n")
    .map((l) => l.replace(/^[-•*\s]+/, "").trim())
    .filter(Boolean);

/** Soft skill dari Gaya Diri (faktor dominan). */
export const DISC_SKILLS: Record<"D" | "I" | "S" | "C", string[]> = {
  D: ["Kepemimpinan", "Pengambilan keputusan", "Orientasi hasil", "Negosiasi", "Pemecahan masalah"],
  I: ["Komunikasi", "Presentasi", "Membangun jejaring", "Persuasi & penjualan", "Kerja sama tim"],
  S: ["Kerja sama tim", "Pelayanan pelanggan", "Konsistensi & ketekunan", "Mendengarkan aktif", "Mendampingi orang lain"],
  C: ["Analisis data", "Ketelitian", "Perencanaan", "Kontrol kualitas", "Penyusunan SOP"],
};
/** Keahlian dari dimensi 8 Wheel Entrepreneur yang tinggi. */
export const WHEEL_SKILLS: Record<string, string> = {
  visi: "Perencanaan strategis",
  mindset: "Belajar cepat",
  tangguh: "Ketangguhan di bawah tekanan",
  peluang: "Kreativitas & melihat peluang",
  pasar: "Pemasaran & penjualan",
  uang: "Literasi keuangan",
  sistem: "Manajemen waktu & produktivitas",
  jejaring: "Kepemimpinan & jejaring",
};

export type CvCheck = { ok: boolean; text: string; tip?: string };

/** Pemeriksaan kelengkapan CV standar perusahaan (ramah ATS). */
export function cvChecks(p: CvProfile, name: string | null, entries: CvEntry[]): { score: number; checks: CvCheck[] } {
  const inc = entries.filter((e) => e.included);
  const words = (p.summary ?? "").trim().split(/\s+/).filter(Boolean).length;
  const work = inc.filter((e) => ["experience", "project", "organization"].includes(e.section));
  const withBullets = work.filter((e) => bullets(e.description).length >= 2);
  const withNumbers = work.filter((e) => /\d/.test(e.description ?? ""));
  const checks: CvCheck[] = [
    { ok: !!name?.trim(), text: "Nama lengkap", tip: "Isi nama lengkap di Profil." },
    { ok: !!p.headline?.trim(), text: "Judul profesi di bawah nama", tip: "Contoh: \"Admin Keuangan | Pemilik Usaha Kuliner\"." },
    { ok: !!p.phone?.trim() && !!p.email?.trim(), text: "Nomor HP & email", tip: "Perekrut menghubungi lewat dua kontak ini." },
    { ok: !!p.city?.trim(), text: "Kota domisili" },
    { ok: words >= 30 && words <= 120, text: "Ringkasan profil 30–120 kata", tip: words ? `Sekarang ${words} kata.` : "Tulis 3–4 kalimat: siapa Anda, keahlian utama, dan yang ingin Anda capai." },
    { ok: work.length >= 1, text: "Minimal 1 pengalaman, project, atau organisasi" },
    { ok: inc.some((e) => e.section === "education"), text: "Riwayat pendidikan" },
    { ok: inc.every((e) => !!e.start_date || !!e.end_date), text: "Semua isi punya tanggal", tip: "Perusahaan & sistem ATS membaca urutan waktu." },
    { ok: work.length > 0 && withBullets.length === work.length, text: "Setiap pengalaman punya 2+ poin capaian" },
    { ok: work.length > 0 && withNumbers.length * 2 >= work.length, text: "Capaian memakai angka", tip: "Contoh: \"Menyelesaikan 24 tugas\", \"Mengelola 15 anggota\"." },
    { ok: p.skills.length >= 5, text: "Minimal 5 keahlian", tip: p.skills.length ? `Sekarang ${p.skills.length}.` : undefined },
  ];
  return { score: Math.round((checks.filter((c) => c.ok).length / checks.length) * 100), checks };
}
