/**
 * Timer kerja (SQL 076): bantu-bantu yang aman dipakai di server maupun klien.
 * Satu baris ws_time_logs = satu sesi kerja satu orang di satu tugas (mulai → jeda / selesai).
 */
export type TimeLog = {
  id: string;
  task_id: string;
  workspace_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  end_reason: "pause" | "stop" | "switch" | "done" | "cancel" | "auto" | null;
  /** Lokasi kerja saat mulai, mis. "Toko Pusat · 20 m" (SQL 182). */
  place?: string | null;
};

/** Batas satu sesi yang lupa dihentikan (sama dengan SQL). */
export const MAX_SESSION = 12 * 3600;

/** Lama satu sesi dalam detik. Yang masih berjalan dihitung sampai `now`. */
export function logSeconds(l: Pick<TimeLog, "started_at" | "ended_at">, now = Date.now()) {
  const end = l.ended_at ? Date.parse(l.ended_at) : now;
  return Math.max(0, Math.min(MAX_SESSION, Math.round((end - Date.parse(l.started_at)) / 1000)));
}

/** "1 jam 5 menit 3 detik" (bagian nol dilewati, kecuali semuanya nol). */
export function fmtDur(sec: number, withSeconds = true) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const d = s % 60;
  const parts = [h && `${h} jam`, m && `${m} menit`, withSeconds && d && `${d} detik`].filter(Boolean);
  return parts.length ? parts.join(" ") : withSeconds ? "0 detik" : "0 menit";
}

/** Versi pendek untuk daftar: "1j 05m" / "12m" / "40d". */
export function fmtDurShort(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}j ${String(m).padStart(2, "0")}m`;
  if (m) return `${m}m`;
  return `${s}d`;
}

/** Jam dinding "01:05:03". */
export function fmtClock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

const jkt = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Total detik per orang. */
export function secondsByUser(logs: TimeLog[], now = Date.now()) {
  const out = new Map<string, number>();
  for (const l of logs) out.set(l.user_id, (out.get(l.user_id) ?? 0) + logSeconds(l, now));
  return out;
}

export type Attendance = { user_id: string; day: string; first: string; last: string; seconds: number; tasks: number; running: boolean; auto: boolean };

/**
 * Presensi harian per orang dari sesi kerja: jam mulai pertama, jam selesai terakhir, total kerja, jumlah tugas.
 * Hari dihitung dari jam mulai sesi (WIB).
 */
export function attendance(logs: TimeLog[], now = Date.now()): Attendance[] {
  const map = new Map<string, Attendance & { set: Set<string> }>();
  for (const l of logs) {
    const day = jkt(l.started_at);
    const key = `${l.user_id}|${day}`;
    const end = l.ended_at ?? new Date(Math.min(now, Date.parse(l.started_at) + MAX_SESSION * 1000)).toISOString();
    const a = map.get(key) ?? { user_id: l.user_id, day, first: l.started_at, last: end, seconds: 0, tasks: 0, running: false, auto: false, set: new Set<string>() };
    if (l.started_at < a.first) a.first = l.started_at;
    if (end > a.last) a.last = end;
    a.seconds += logSeconds(l, now);
    a.set.add(l.task_id);
    a.tasks = a.set.size;
    if (!l.ended_at) a.running = true;
    if (l.end_reason === "auto") a.auto = true;
    map.set(key, a);
  }
  return [...map.values()].map((a): Attendance => ({ user_id: a.user_id, day: a.day, first: a.first, last: a.last, seconds: a.seconds, tasks: a.tasks, running: a.running, auto: a.auto })).sort((x, y) => y.day.localeCompare(x.day) || x.first.localeCompare(y.first));
}

export const clock = jam;
export const dayOf = jkt;
