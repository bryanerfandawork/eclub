import type { ChildCard } from "./team-induk";

/** Ringkasan tim di bawah dalam teks polos: dipakai saran AI dan ringkasan mingguan pimpinan. */
export function childrenText(list: (Pick<ChildCard, "name" | "members" | "stats"> & { meetings?: number })[]) {
  return list
    .map((c) => {
      const s = c.stats;
      if (!s) return `- ${c.name}: belum ada data`;
      const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
      return `- ${c.name} (${c.members} anggota): progres ${pct}% (${s.done}/${s.total} tugas), ${s.open} berjalan, ${s.late} terlambat, ${s.done_week} selesai minggu ini${s.busiest ? `, paling sibuk ${s.busiest.name} (${s.busiest.open} tugas)` : ""}${c.meetings !== undefined ? `, ${c.meetings} rapat tercatat` : ""}`;
    })
    .join("\n");
}

/** Tim yang paling perlu dibantu: tugas terlambat terbanyak. */
export const needsHelp = <T extends Pick<ChildCard, "stats">>(list: T[]) => [...list].filter((c) => (c.stats?.late ?? 0) > 0).sort((a, b) => (b.stats?.late ?? 0) - (a.stats?.late ?? 0))[0];

/** Senin minggu ini (WIB), format YYYY-MM-DD. */
export function weekMonday(today: string) {
  const d = new Date(today + "T00:00:00Z");
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
}
