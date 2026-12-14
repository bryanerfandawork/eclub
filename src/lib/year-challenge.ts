/**
 * Tantangan Tahunan (Ridha, 13 Des 2026): member memilih 1, 3, atau 5 tahun untuk mewujudkan satu mimpi.
 * Tersimpan di profiles.year_challenge (SQL 089). Gratis untuk semua.
 */
export const YEAR_OPTIONS = [
  { years: 1, label: "1 tahun", note: "Mimpi dekat. Fokus dan cepat." },
  { years: 3, label: "3 tahun", note: "Mimpi menengah. Bangun pelan-pelan." },
  { years: 5, label: "5 tahun", note: "Mimpi besar. Perjalanan panjang." },
] as const;

export type YearChallenge = { years: 1 | 3 | 5; dream_id: string; start: string };

export function parseYearChallenge(v: unknown): YearChallenge | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const years = Number(o.years);
  if (![1, 3, 5].includes(years) || typeof o.dream_id !== "string" || typeof o.start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.start)) return null;
  return { years: years as 1 | 3 | 5, dream_id: o.dream_id, start: o.start };
}

export type YearView = {
  years: number;
  start: string;
  end: string;
  /** Tahun ke berapa sekarang (1..years). */
  yearNo: number;
  /** Waktu yang sudah berjalan 0–100. */
  timePct: number;
  daysLeft: number;
  /** Tonggak akhir tiap tahun. */
  marks: { year: number; date: string; passed: boolean }[];
};

function addYears(d: string, n: number) {
  const [y, m, dd] = d.split("-").map(Number);
  return `${y + n}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

export function yearView(c: YearChallenge, today: string): YearView {
  const end = addYears(c.start, c.years);
  const t0 = Date.parse(`${c.start}T00:00:00Z`);
  const t1 = Date.parse(`${end}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  const timePct = Math.max(0, Math.min(100, Math.round(((now - t0) / (t1 - t0)) * 100)));
  const marks = Array.from({ length: c.years }, (_, i) => {
    const date = addYears(c.start, i + 1);
    return { year: i + 1, date, passed: today >= date };
  });
  const yearNo = Math.min(c.years, marks.filter((m) => m.passed).length + 1);
  return { years: c.years, start: c.start, end, yearNo, timePct, daysLeft: Math.max(0, Math.round((t1 - now) / 86_400_000)), marks };
}

export type PlanItem = { emoji: string; title: string; why: string; href: string; warn?: boolean };

/**
 * "Yang perlu dilakukan" untuk Tantangan Tahunan (gratis, berbasis aturan).
 * Urutan: peringatan bila tertinggal, uang, langkah mimpi, tonggak tahun berikutnya, kebiasaan harian, cek mingguan.
 */
export function yearPlan(
  v: YearView,
  d: { id: string; title: string; target: number | null; saved: number; achieved: boolean } | null,
  steps: { open: number; done: number; next: string | null },
): PlanItem[] {
  if (!d) return [{ emoji: "💎", title: "Pilih ulang mimpi untuk tantangan ini", why: "Mimpi yang dipilih sudah tidak ada.", href: "/goals" }];
  if (d.achieved) return [{ emoji: "🎉", title: `Mimpi "${d.title}" sudah tercapai!`, why: "Rayakan, lalu mulai tantangan baru untuk mimpi berikutnya.", href: "/goals" }];
  const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
  const href = `/goals/${d.id}`;
  const items: PlanItem[] = [];
  const pct = d.target ? Math.min(100, Math.round((d.saved / d.target) * 100)) : 0;
  if (d.target && pct < v.timePct) items.push({ emoji: "⚠️", title: "Mimpi tertinggal dari waktu", why: `Waktu sudah berjalan ${v.timePct}%, dana baru ${pct}%. Tambah tabungan mimpi pekan ini.`, href, warn: true });
  if (!d.target) items.push({ emoji: "🎯", title: "Beri angka target untuk mimpi ini", why: "Tanpa angka, sulit tahu harus menabung berapa. Isi target dana & tanggalnya.", href });
  else if (d.saved < d.target) {
    const months = Math.max(1, Math.ceil(v.daysLeft / 30));
    const perMonth = (d.target - d.saved) / months;
    items.push({ emoji: "💰", title: `Sisihkan ${rp(perMonth)} per bulan`, why: `Sekitar ${rp(perMonth / 30)} per hari selama ${months} bulan supaya dana terkumpul tepat waktu.`, href });
  }
  if (steps.open + steps.done === 0) items.push({ emoji: "🪜", title: "Pecah mimpi jadi 3–5 langkah kecil", why: "Langkah kecil membuat mimpi besar terasa bisa dikerjakan, dan muncul di Peta Mimpi.", href });
  else if (steps.next) items.push({ emoji: "🪜", title: `Langkah berikut: ${steps.next}`, why: `${steps.done} langkah selesai, ${steps.open} lagi. Kerjakan satu ini dulu.`, href });
  else items.push({ emoji: "🪜", title: "Semua langkah selesai. Tambah langkah berikutnya", why: "Lanjutkan dengan langkah baru menuju mimpi ini.", href });
  const mark = v.marks.find((m) => !m.passed);
  if (mark) {
    const goal = Math.round((mark.year / v.years) * 100);
    items.push({ emoji: "🏁", title: `Tonggak tahun ke-${mark.year}: dana ${goal}%`, why: `Targetkan dana mimpi mencapai ${goal}% sebelum ${new Date(`${mark.date}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.`, href });
  }
  items.push({ emoji: "🍚", title: "Isi 4 laporan harian", why: "Rencana, kebiasaan, syukur, lapor uang. Teman Tumbuh ikut tumbuh bersama mimpimu.", href: "/today" });
  items.push({ emoji: "📋", title: "Cek Rapor setiap Minggu", why: "Lihat apa yang sudah jalan dan apa yang perlu dibenahi.", href: "/evaluasi" });
  return items;
}
