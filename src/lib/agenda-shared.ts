/** Hal-hal Acara yang dipakai di server dan browser. Semua jam memakai WIB. */

export type Agenda = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  workspace_id: string | null;
  task_id: string | null;
  dream_id: string | null;
  remind: number[];
  source: "manual" | "task" | "import";
  ext_uid: string | null;
  edited: boolean;
  created_at: string;
  updated_at: string;
};
export type GuestStatus = "invited" | "going" | "maybe" | "declined";
export type AgendaPerson = { user_id: string; full_name: string | null; username: string | null; status: GuestStatus | "owner" };
/** Acara yang saya lihat: milik saya, atau saya diundang (my = jawaban saya). */
export type MyAgenda = Agenda & { mine: boolean; my: GuestStatus | null; ws_name?: string | null };

/** Pilihan pengingat (menit sebelum mulai). */
export const REMIND_OPTS: [number, string][] = [
  [0, "Saat mulai"],
  [10, "10 menit sebelum"],
  [30, "30 menit sebelum"],
  [60, "1 jam sebelum"],
  [180, "3 jam sebelum"],
  [1440, "1 hari sebelum"],
  [4320, "3 hari sebelum"],
  [10080, "1 minggu sebelum"],
];
export const remindLabel = (m: number) => REMIND_OPTS.find(([v]) => v === m)?.[1] ?? (m % 1440 === 0 ? `${m / 1440} hari sebelum` : m % 60 === 0 ? `${m / 60} jam sebelum` : `${m} menit sebelum`);

export const GUEST_LABEL: Record<GuestStatus, string> = { invited: "Belum menjawab", going: "Hadir", maybe: "Mungkin", declined: "Tidak hadir" };

const TZ = "Asia/Jakarta";
/** YYYY-MM-DD (WIB) dari waktu ISO. */
export const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
/** HH:MM (WIB). */
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
/** "Rab, 3 Des" */
export const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
/** Gabungkan tanggal + jam WIB menjadi ISO. */
export const wib = (date: string, time = "00:00") => new Date(`${date}T${time}:00+07:00`).toISOString();

/** "09.00–10.30 WIB" / "Sepanjang hari". */
export function timeRange(a: Pick<Agenda, "starts_at" | "ends_at" | "all_day">) {
  if (a.all_day) return "Sepanjang hari";
  const s = timeOf(a.starts_at).replace(":", ".");
  if (!a.ends_at) return `${s} WIB`;
  const sameDay = dayOf(a.ends_at) === dayOf(a.starts_at);
  return `${s}–${sameDay ? timeOf(a.ends_at).replace(":", ".") : `${dayLabel(a.ends_at)} ${timeOf(a.ends_at).replace(":", ".")}`} WIB`;
}

/** Acara sudah lewat? (selesai, atau mulai + 1 jam bila tanpa jam selesai; sepanjang hari = besoknya). */
export function isPast(a: Pick<Agenda, "starts_at" | "ends_at" | "all_day">, now = Date.now()) {
  if (a.all_day) return Date.parse(a.starts_at) + 86_400_000 <= now;
  return (a.ends_at ? Date.parse(a.ends_at) : Date.parse(a.starts_at) + 3600_000) <= now;
}

/**
 * Patokan pengingat: jam mulai; untuk acara sepanjang hari = jam 07.00 WIB di hari itu
 * (jadi "1 hari sebelum" = jam 07.00 sehari sebelumnya).
 */
export const remindBase = (a: Pick<Agenda, "starts_at" | "all_day">) => Date.parse(a.starts_at) + (a.all_day ? 7 * 3600_000 : 0);
