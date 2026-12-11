import { todayJakarta } from "./format";

/** Periode Laporan Aktivitas (dipakai halaman, unduhan, dan kiriman otomatis). */
export type PeriodKey = "minggu-lalu" | "minggu-ini" | "bulan-lalu" | "bulan-ini" | "custom";
const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
const monday = (d: string) => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
const isDate = (v?: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Rentang periode laporan (WIB, kedua tanggal termasuk). */
export function reportPeriod(p?: string | null, dari?: string | null, sampai?: string | null, today = todayJakarta()) {
  let key: PeriodKey = (["minggu-lalu", "minggu-ini", "bulan-lalu", "bulan-ini", "custom"] as const).find((k) => k === p) ?? "minggu-lalu";
  let from: string, to: string;
  if (isDate(dari) && isDate(sampai)) {
    if (key !== p) key = "custom";
    [from, to] = dari <= sampai ? [dari, sampai] : [sampai, dari];
    if (Date.parse(to) - Date.parse(from) > 400 * 86_400_000) from = addDays(to, -400);
  } else if (key === "minggu-ini") [from, to] = [monday(today), today];
  else if (key === "bulan-ini") [from, to] = [today.slice(0, 8) + "01", today];
  else if (key === "bulan-lalu") {
    const first = today.slice(0, 8) + "01";
    to = addDays(first, -1);
    from = to.slice(0, 8) + "01";
  } else {
    key = key === "custom" ? "minggu-lalu" : key;
    to = addDays(monday(today), -1);
    from = addDays(to, -6);
  }
  const fmt = (d: string, y = true) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", ...(y ? { year: "numeric" } : {}), timeZone: "UTC" });
  const label = from === to ? fmt(from) : `${fmt(from, from.slice(0, 4) !== to.slice(0, 4))} – ${fmt(to)}`;
  const name = key === "minggu-lalu" ? "Laporan Mingguan" : key === "minggu-ini" ? "Laporan Minggu Ini" : key === "bulan-lalu" || key === "bulan-ini" ? "Laporan Bulanan" : "Laporan Aktivitas";
  return { key, from, to, label, name };
}

