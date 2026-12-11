/* Tugas Rutin (SQL 054): aturan jadwal + hitungan konsisten. Dipakai di server & client. */

export type RepeatFreq = "daily" | "days" | "monthly";
export type RepeatRule = {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  assignee_id: string | null;
  helpers: string[];
  section_id: string | null;
  goal_id: string | null;
  important: boolean;
  freq: RepeatFreq;
  /** 1 = Senin … 7 = Minggu (untuk freq "days"). */
  days: number[];
  items: string[];
  start_date: string;
  end_date: string | null;
  active: boolean;
  /** SQL 066: tugas dari aturan ini perlu ACC atasan. */
  need_approval?: boolean;
  last_date: string | null;
  created_by: string | null;
  created_at: string;
};

export const DAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;
const DAY_LONG = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

/** Hari ISO (1 = Senin … 7 = Minggu) dari tanggal YYYY-MM-DD. */
export const isoDay = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

export function ruleLabel(r: Pick<RepeatRule, "freq" | "days" | "start_date">) {
  if (r.freq === "daily") return "Setiap hari";
  if (r.freq === "monthly") return `Setiap bulan, tgl ${Number(r.start_date.slice(8, 10))}`;
  const d = [...r.days].sort((a, b) => a - b);
  if (d.length === 7) return "Setiap hari";
  if (d.join() === "1,2,3,4,5") return "Senin–Jumat";
  if (d.join() === "1,2,3,4,5,6") return "Senin–Sabtu";
  if (d.length === 1) return `Setiap ${DAY_LONG[d[0] - 1]}`;
  return d.map((x) => DAY_LONG[x - 1]).join(", ");
}

/** Jatuh pada tanggal ini? Sama persis dengan ws_repeat_due di SQL. */
export function isDue(r: Pick<RepeatRule, "freq" | "days" | "start_date">, date: string) {
  if (r.freq === "daily") return true;
  if (r.freq === "days") return r.days.includes(isoDay(date));
  const [y, m] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Number(date.slice(8, 10)) === Math.min(Number(r.start_date.slice(8, 10)), last);
}

/** Jadwal berikutnya mulai dari tanggal `from` (termasuk). */
export function nextDue(r: Pick<RepeatRule, "freq" | "days" | "start_date" | "end_date">, from: string) {
  const start = from < r.start_date ? r.start_date : from;
  const d = new Date(`${start}T00:00:00Z`);
  for (let i = 0; i < 400; i++) {
    const s = d.toISOString().slice(0, 10);
    if (r.end_date && s > r.end_date) return null;
    if (isDue(r, s)) return s;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return null;
}

export type RepeatRun = { id: string; repeat_date: string; status: "open" | "done" | "closed" | "review" };
export type RepeatStats = { streak: number; done: number; total: number; best: number; last: RepeatRun[] };

/**
 * Hitungan konsisten dari riwayat tugas rutin.
 * Tugas hari ini yang belum selesai tidak memutus rantai (masih ada waktu).
 * Yang masih "Menunggu ACC" (SQL 066) juga belum dihitung: dihitung setelah disetujui atasan.
 */
export function repeatStats(runs: RepeatRun[], today: string): RepeatStats {
  const list = [...runs].sort((a, b) => b.repeat_date.localeCompare(a.repeat_date));
  const counted = list.filter((r) => r.status !== "review" && !(r.repeat_date === today && r.status === "open"));
  let streak = 0;
  for (const r of counted) {
    if (r.status !== "done") break;
    streak++;
  }
  let best = 0;
  let run = 0;
  for (const r of [...counted].reverse()) {
    run = r.status === "done" ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { streak, best, done: counted.filter((r) => r.status === "done").length, total: counted.length, last: list.slice(0, 14).reverse() };
}

/** Isi checklist dari teks: satu langkah per baris (atau dipisah koma bila satu baris). */
export function parseItems(text: string) {
  const lines = text.split(/\r?\n/).map((x) => x.replace(/^[-•*\d.)\s]+/, "").trim());
  const list = lines.length === 1 && lines[0].includes(",") ? lines[0].split(",").map((x) => x.trim()) : lines;
  return list.filter(Boolean).map((x) => x.slice(0, 160)).slice(0, 50);
}
