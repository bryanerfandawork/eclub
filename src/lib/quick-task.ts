/** Catat tugas cepat dari Hari ini (Ridha, 2 Jan 2027): satu isian, masuknya otomatis ke tempat yang dipilih. */

/** Aktivitas yang bisa dipilih. team = tugasnya masuk ke Aktivitas itu, bukan jadi rencana pribadi. */
export type QuickWs = { id: string; title: string; team: boolean };

/** Isi satu aktivitas tim: kartu, tugas yang sudah ada, dan orangnya. */
export type QuickTarget = {
  /** Pemilik atau Pengelola: boleh membuat tugas baru. Anggota hanya menambah poin di tugasnya sendiri. */
  manage: boolean;
  /** "Kartu Tahapan", "Kartu Area kerja", dst. */
  level: string;
  sections: { id: string; name: string }[];
  tasks: { id: string; title: string; section_id: string | null }[];
  people: { id: string; name: string }[];
};

/** Hasil baca satu kalimat (Pro AI). Semua id sudah dicek milik Aktivitas itu. */
export type QuickFields = { title?: string; date?: string; ws?: string; section?: string; task?: string; points?: string[] };

export const MAX_POINTS = 30;
/** Satu baris = satu poin. */
export const linesOf = (text: string) => text.split("\n").map((x) => x.replace(/^\s*(?:[-*•☐]|\d+[.)])\s+/, "").trim().slice(0, 158)).filter(Boolean).slice(0, MAX_POINTS);
