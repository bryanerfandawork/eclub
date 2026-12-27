import { Info } from "@/components/info";
import Link from "next/link";
import { LateDaysForm } from "@/components/team/acc";
import { isLateDone, isMissed, nextDue, repeatStats, ruleLabel, type RepeatRule, type RepeatRun } from "@/lib/repeat";
import { tanggalPendek } from "@/lib/format";
import type { TeamTask } from "@/lib/team";

/** Status satu jadwal untuk riwayat: tepat waktu, terlambat, terlewat, dll. */
export function runInfo(r: RepeatRun, today: string): { label: string; cls: string } {
  if (r.status === "done") return isLateDone(r) ? { label: r.late_state === "accepted" ? "diterima atasan" : "selesai terlambat", cls: "bg-gold text-heading" } : { label: "selesai", cls: "bg-success text-white" };
  if (r.status === "review") return { label: "menunggu ACC", cls: "border-2 border-gold bg-white text-heading" };
  if (r.status === "open") return r.repeat_date >= today ? { label: "belum", cls: "border border-line bg-white text-muted" } : { label: "belum lengkap", cls: "border-2 border-danger bg-white text-danger" };
  if (isMissed(r)) return { label: "terlewat", cls: "bg-danger/15 text-danger" };
  return { label: "dibatalkan", cls: "bg-paper text-muted" };
}

/** Riwayat singkat: hijau tepat waktu, kuning terlambat, merah terlewat, putih belum. */
export function RunDots({ runs, today, size = "sm" }: { runs: RepeatRun[]; today: string; size?: "sm" | "lg" }) {
  const box = size === "lg" ? "h-7 w-7 text-xs" : "h-4 w-4 text-[9px]";
  return (
    <span className="flex flex-wrap gap-1">
      {runs.map((r) => {
        const i = runInfo(r, today);
        return (
          <span key={r.id} title={`${tanggalPendek(r.repeat_date)} · ${i.label}`} className={`grid place-items-center rounded-full font-bold ${box} ${i.cls}`}>
            {size === "lg" ? Number(r.repeat_date.slice(8, 10)) : ""}
          </span>
        );
      })}
    </span>
  );
}

export const runsOf = (tasks: TeamTask[], rule: string): RepeatRun[] =>
  tasks.filter((t) => t.repeat_id === rule && t.repeat_date).map((t) => ({ id: t.id, repeat_date: t.repeat_date as string, status: t.status, ...("late_state" in t ? { late_state: t.late_state ?? null } : {}) }));

/** Kartu "🔁 Tugas Rutin" di tab Tugas: daftar aturan + hitungan konsisten. */
export function RepeatCard({ ws, rules, tasks, today, nameOf, manage, lateDays }: { ws: string; rules: RepeatRule[]; tasks: TeamTask[]; today: string; nameOf: (uid: string | null) => string; manage: boolean; /** SQL 077: tenggat aktivitas (hanya untuk pemilik/Pengelola). */ lateDays?: number }) {
  return (
    <section id="rutin" className="card scroll-mt-24 p-5">
      <h2 className="font-bold text-heading">🔁 Tugas rutin<Info>Pekerjaan yang terus berulang, mis. posting konten tiap hari. Tugasnya muncul sendiri tiap jadwal, lengkap dengan checklist.</Info></h2>
      {rules.length === 0 ? (
        <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-ink">
          Cara membuat: tambah tugas seperti biasa, lalu ubah <b>&quot;Sekali saja&quot;</b> menjadi <b>🔁 Setiap hari / hari tertentu / setiap bulan</b>.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rules.map((r) => {
            const st = repeatStats(runsOf(tasks, r.id), today);
            const next = r.active ? nextDue(r, today) : null;
            return (
              <li key={r.id}>
                <Link href={`/tim/${ws}/rutin/${r.id}`} className={`block rounded-xl border border-line p-3 hover:border-gold ${r.active ? "bg-white" : "bg-paper opacity-75"}`}>
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 font-semibold text-heading">{r.title}</span>
                    {st.streak > 0 && <span className="shrink-0 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-heading">🔥 {st.streak}x</span>}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {r.active ? ruleLabel(r) : "⏸ Dijeda"} · 👤 {nameOf(r.assignee_id)}
                    {st.total > 0 ? ` · ${st.done}/${st.total} selesai${st.late ? ` (${st.late} terlambat)` : ""}` : ""}
                    {next && next !== today ? ` · berikutnya ${tanggalPendek(next)}` : ""}
                  </span>
                  {st.last.length > 0 && (
                    <span className="mt-1.5 block">
                      <RunDots runs={st.last} today={today} />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {manage && rules.length > 0 && <p className="mt-2 text-[11px] text-muted">Ketuk untuk mengubah jadwal, checklist, orang, atau menjeda.</p>}
      {manage && lateDays !== undefined && rules.length > 0 && <LateDaysForm ws={ws} value={lateDays} />}
    </section>
  );
}
