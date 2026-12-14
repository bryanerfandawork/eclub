/**
 * Catatan rapat (SQL 072): tipe & fungsi bantu yang dipakai server maupun browser.
 */

export type MeetStatus = "draft" | "live" | "closed";
export type Meeting = {
  id: string;
  workspace_id: string;
  created_by: string;
  title: string;
  meet_date: string;
  started_at: string | null;
  ended_at: string | null;
  place: string | null;
  agenda: string | null;
  discussed: string | null;
  decided: string | null;
  followup: string | null;
  status: MeetStatus;
  secret: boolean;
  agenda_id: string | null;
  prev_id: string | null;
  template: string | null;
  closed_at: string | null;
  closed_by: string | null;
  edited_at: string | null;
  edited_by: string | null;
  created_at: string;
  updated_at: string;
};
export type MeetPersonStatus = "hadir" | "izin" | "absen";
export type MeetPerson = { id: string; meeting_id: string; user_id: string | null; guest_name: string | null; status: MeetPersonStatus };
export type MeetComment = { id: string; meeting_id: string; user_id: string; body: string; created_at: string };
export type MeetRevision = { id: string; meeting_id: string; user_id: string | null; changes: Record<string, { b: unknown; a: unknown }>; created_at: string };
export type ActionKind = "task" | "item" | "section" | "agenda" | "repeat";
export type MeetAction = {
  id: string;
  meeting_id: string;
  workspace_id: string;
  kind: ActionKind;
  title: string;
  data: Proposal;
  status: "proposed" | "done" | "dropped";
  ref_task: string | null;
  ref_section: string | null;
  ref_agenda: string | null;
  ref_repeat: string | null;
  created_by: string | null;
  decided_by: string | null;
  created_at: string;
};

export const STATUS_LABEL: Record<MeetStatus, string> = { draft: "Dijadwalkan", live: "Sedang berlangsung", closed: "Selesai" };
export const PERSON_LABEL: Record<MeetPersonStatus, string> = { hadir: "Hadir", izin: "Izin", absen: "Tidak hadir" };
export const FIELD_LABEL: Record<string, string> = {
  title: "Judul",
  meet_date: "Tanggal",
  started_at: "Jam mulai",
  ended_at: "Jam selesai",
  place: "Tempat / link",
  agenda: "Agenda",
  discussed: "Dibahas",
  decided: "Diputuskan",
  followup: "Tindak lanjut",
  secret: "Rahasia",
  peserta: "Peserta",
};

/** Template rapat: agenda yang langsung terisi. */
export const MEET_TEMPLATES: { key: string; label: string; emoji: string; title: string; agenda: string }[] = [
  { key: "mingguan", label: "Rapat mingguan", emoji: "📅", title: "Rapat mingguan", agenda: "1. Cek tindak lanjut minggu lalu\n2. Capaian & kendala minggu ini\n3. Rencana minggu depan\n4. Lain-lain" },
  { key: "evaluasi", label: "Evaluasi", emoji: "🔍", title: "Rapat evaluasi", agenda: "1. Apa yang berjalan baik\n2. Apa yang belum berjalan\n3. Penyebabnya\n4. Perbaikan & siapa yang mengerjakan" },
  { key: "briefing", label: "Briefing singkat", emoji: "⚡", title: "Briefing", agenda: "1. Target hari ini\n2. Pembagian tugas\n3. Hal yang perlu diperhatikan" },
  { key: "kickoff", label: "Mulai project", emoji: "🚀", title: "Rapat mulai project", agenda: "1. Tujuan & hasil akhir project\n2. Tahapan & tenggat\n3. Pembagian peran\n4. Anggaran\n5. Cara komunikasi & laporan" },
  { key: "bulanan", label: "Rapat bulanan", emoji: "🗓️", title: "Rapat bulanan", agenda: "1. Capaian target bulan ini\n2. Keuangan singkat\n3. Masalah utama\n4. Target & rencana bulan depan" },
];

const TZ = "Asia/Jakarta";
export const timeOf = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "");
export const wib = (date: string, time = "00:00") => new Date(`${date}T${time}:00+07:00`).toISOString();

/** Durasi rapat dalam menit (null bila belum lengkap). */
export function durationMin(m: Pick<Meeting, "started_at" | "ended_at">) {
  if (!m.started_at || !m.ended_at) return null;
  return Math.max(0, Math.round((Date.parse(m.ended_at) - Date.parse(m.started_at)) / 60000));
}
/** "1 jam 15 menit" */
export function durationLabel(min: number | null) {
  if (min == null) return "";
  if (min < 60) return `${min} menit`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h} jam ${r} menit` : `${h} jam`;
}
/** "09.00–10.15 WIB" */
export function meetTime(m: Pick<Meeting, "started_at" | "ended_at">) {
  if (!m.started_at) return "";
  const a = timeOf(m.started_at).replace(":", ".");
  return m.ended_at ? `${a}–${timeOf(m.ended_at).replace(":", ".")} WIB` : `${a} WIB`;
}

/** Baris yang berisi (untuk menghitung keputusan / tindak lanjut). */
export const lines = (t: string | null | undefined) =>
  (t ?? "")
    .split(/\n+/)
    .map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);

/* ---------------- Usulan action plan ---------------- */

export type RepeatPick = "" | "daily" | "days" | "monthly";
/**
 * Satu usulan hasil rapat. kind:
 *  task = tugas baru (semua isian tugas), repeat = tugas rutin (task + repeat diisi),
 *  item = poin checklist ke tugas yang sudah ada, section = tahapan/area kerja baru, agenda = acara.
 */
export type Proposal = {
  key: string;
  on: boolean;
  kind: "task" | "item" | "section" | "agenda";
  title: string;
  note?: string;
  assignee?: string | null;
  helpers?: string[];
  plan_date?: string;
  due_date?: string;
  important?: boolean;
  need_approval?: boolean;
  /** id tahapan yang ada, "new:Nama" untuk tahapan baru, atau "" */
  section?: string;
  goal?: string;
  repeat?: RepeatPick;
  days?: number[];
  /** Checklist: satu baris satu poin. "# Judul" = grup, "(bukti: foto)", "(cc: @user)", "(deadline: +2 hari)". */
  items?: string;
  /** Untuk kind=item: tugas yang dituju. */
  task_id?: string;
  /** Untuk kind=agenda. */
  date?: string;
  start?: string;
  end?: string;
  place?: string;
  guests?: string[];
  /** Alasan singkat dari AI / tanda tebakan. */
  why?: string;
  guessed?: string[];
};

export const KIND_META: Record<Proposal["kind"], { emoji: string; label: string }> = {
  task: { emoji: "✅", label: "Tugas baru" },
  item: { emoji: "➕", label: "Tambah ke tugas yang ada" },
  section: { emoji: "📌", label: "Tahapan / area baru" },
  agenda: { emoji: "🗓️", label: "Acara" },
};

/* ---------------- Tanda bagian yang berubah ---------------- */

export type DiffPart = { t: string; k: "same" | "add" | "del" };
/** Beda kata per kata (untuk menandai bagian yang diubah setelah rapat ditutup). */
export function wordDiff(before: string, after: string): DiffPart[] {
  const a = before.split(/(\s+)/).filter((x) => x !== "");
  const b = after.split(/(\s+)/).filter((x) => x !== "");
  if (a.length * b.length > 250_000) return [...(before ? [{ t: before, k: "del" as const }] : []), ...(after ? [{ t: after, k: "add" as const }] : [])];
  const n = a.length;
  const m = b.length;
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffPart[] = [];
  const push = (t: string, k: DiffPart["k"]) => {
    const last = out[out.length - 1];
    if (last && last.k === k) last.t += t;
    else out.push({ t, k });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(a[i], "same");
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push(a[i++], "del");
    else push(b[j++], "add");
  }
  while (i < n) push(a[i++], "del");
  while (j < m) push(b[j++], "add");
  return out;
}

/** Nilai kolom riwayat jadi teks yang mudah dibaca. */
export function revText(key: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (key === "secret") return v ? "Ya" : "Tidak";
  if (key === "started_at" || key === "ended_at") return `${timeOf(String(v)).replace(":", ".")} WIB`;
  if (key === "meet_date") return new Date(`${v}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return String(v);
}

/* ---------------- Aktivitas Induk ---------------- */

export type ChildMeetStats = { child_id: string; week: number; month: number; decisions: number; actions: number; actions_done: number; last: { title: string; date: string } | null };
export type ChildMeeting = { id: string; title: string; meet_date: string; started_at: string | null; ended_at: string | null; decided: string | null; present: number; actions: number; actions_done: number };
