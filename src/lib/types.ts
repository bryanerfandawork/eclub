export type Profile = {
  id: string;
  full_name: string | null;
  segment: string | null;
  success_definition: string | null;
};

export type Dream = {
  id: string;
  title: string;
  category: string;
  why: string | null;
  target_amount: number | null;
  saved_amount: number;
  target_date: string | null;
  status: "active" | "achieved" | "paused";
  created_at: string;
  /** Animasi pilihan (SQL 179). Kosong = dipilihkan dari judul dan kategorinya. */
  scene?: string | null;
};

export type DreamAction = {
  id: string;
  dream_id: string;
  title: string;
  done: boolean;
  created_at: string;
};

export const SEGMENTS = [
  "Pelajar / Mahasiswa",
  "Fresh Graduate",
  "Karyawan",
  "Profesional",
  "Freelancer",
  "Entrepreneur",
  "Pemilik Bisnis",
] as const;

/** Dana darurat disimpan sebagai "mimpi" khusus (kategori ini), agar bisa ditabung lewat kantong seperti mimpi lain. Tidak dihitung batas mimpi. */
export const EMERGENCY_CAT = "Dana darurat";
export const isEmergency = (d: { category?: string | null }) => d.category === EMERGENCY_CAT;

export const DREAM_CATEGORIES = [
  "Karier",
  "Bisnis",
  "Keuangan",
  "Keluarga",
  "Pendidikan",
  "Kesehatan",
  "Perjalanan",
  "Spiritual",
  "Sosial",
  "Lainnya",
] as const;

export const WHEEL_AREAS = [
  { key: "karier", label: "Karier & Pekerjaan" },
  { key: "keuangan", label: "Keuangan" },
  { key: "kesehatan", label: "Kesehatan" },
  { key: "keluarga", label: "Keluarga" },
  { key: "relasi", label: "Relasi & Sosial" },
  { key: "diri", label: "Pengembangan Diri" },
  { key: "spiritual", label: "Spiritual" },
  { key: "rekreasi", label: "Rekreasi & Lingkungan" },
] as const;

export type WheelKey = (typeof WHEEL_AREAS)[number]["key"];
export type WheelScores = Record<WheelKey, number>;

export type WheelAssessment = {
  id: string;
  scores: WheelScores;
  note: string | null;
  created_at: string;
};

export type DailyAction = {
  id: string;
  title: string;
  action_date: string;
  done: boolean;
  dream_id: string | null;
  created_at: string;
  /** Kolom SQL 021 (opsional agar tetap jalan sebelum SQL dijalankan). */
  work_id?: string | null;
  /** SQL 074: rencana ini "Bagian dari" aktivitas mana (pengganti work_id). */
  workspace_id?: string | null;
  status?: "open" | "done" | "closed";
  origin_date?: string | null;
  followups?: number;
  /** SQL 177: langkah mimpi asalnya, dan apakah ini hanya sebagian kecil dari langkah itu. */
  dream_action_id?: string | null;
  dream_part?: boolean;
};

/** Aktivitas yang bisa dipilih untuk rencana harian (Aktivitas sendiri + aktivitas tim yang saya ikuti). */
export type Work = { id: string; name: string; dream_id: string | null; solo?: boolean; icon?: string | null };
export type HabitItem = { id: string; name: string; emoji: string; dream_id?: string | null; /** SQL 116: baris khusus Tantangan (diisi dari Mode Fokus, tidak dihitung di batas paket Kebiasaan). */ from_challenge?: boolean };

export type LifePlan = {
  core_values: string[];
  vision: string | null;
  priorities: string[];
  updated_at: string | null;
};

export const VALUE_OPTIONS = [
  "Iman", "Keluarga", "Kejujuran", "Integritas", "Tanggung jawab", "Kebebasan",
  "Keamanan", "Kesehatan", "Prestasi", "Pertumbuhan", "Kreativitas", "Keberanian",
  "Kemandirian", "Kebermanfaatan", "Kepedulian", "Persahabatan", "Kesederhanaan", "Keadilan",
  "Disiplin", "Kerja keras", "Kolaborasi", "Kepemimpinan", "Inovasi", "Pengetahuan",
  "Kedamaian", "Kebahagiaan", "Kemakmuran", "Pengaruh", "Petualangan", "Rasa syukur",
] as const;
