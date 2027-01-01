import Link from "next/link";
import { tanggalPendek, tanggalWib } from "@/lib/format";
import { Pause, Play, Square } from "lucide-react";
import { setTaskStatus, taskTimer } from "@/app/actions/team";
import { PendingButton } from "@/components/pending-button";
import { LiveClock } from "./live-clock";
import { clock, fmtDur, fmtDurShort, logSeconds, secondsByUser, type TimeLog } from "@/lib/worktime";
import { geoTag } from "@/lib/work-geo";
import type { RunningTimer } from "@/lib/worktime-server";

const REASON: Record<string, string> = { pause: "dijeda", stop: "stop kerja", switch: "pindah tugas", done: "selesai", cancel: "dibatalkan", auto: "lupa dihentikan (maks 12 jam)" };
const tgl = tanggalWib;

/**
 * Kartu "Waktu pengerjaan" di halaman tugas (SQL 076): timer saya (Mulai / Jeda / Lanjut),
 * total per orang, dan riwayat sesi. Setelah Pekerjaan Selesai menampilkan rangkuman.
 */
export function TaskTimerCard({
  title,
  logs,
  me,
  nameOf,
  open,
  justFinished,
}: {
  title: string;
  logs: TimeLog[];
  me: string;
  nameOf: (uid: string) => string;
  /** Tugas masih berjalan. */
  open: boolean;
  /** Baru saja menekan Pekerjaan Selesai → tampilkan rangkuman. */
  justFinished: boolean;
}) {
  const mySec = logs.filter((l) => l.user_id === me).reduce((n, l) => n + logSeconds(l), 0);
  const byUser = [...secondsByUser(logs)].sort((a, b) => b[1] - a[1]);
  const total = byUser.reduce((n, [, s]) => n + s, 0);
  const runningUsers = new Set(logs.filter((l) => !l.ended_at).map((l) => l.user_id));
  if (!logs.length && !justFinished) return null;
  return (
    <section id="waktu" className="card scroll-mt-24 p-5 lg:p-6">
      {justFinished && !open && (
        <div className="mb-4 rounded-2xl border border-success/40 bg-success/10 p-4 text-heading">
          <p className="text-lg font-bold">🎉 Kerja bagus!</p>
          {mySec > 0 ? (
            <p className="mt-1 text-[15px]">
              Anda mengerjakan <b>&quot;{title}&quot;</b> selama <b className="text-success">{fmtDur(mySec)}</b>.
              {byUser.length > 1 && <span className="block text-sm text-muted">Total bersama tim: {fmtDur(total)}.</span>}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">Waktu pengerjaan tidak tercatat karena timer tidak dinyalakan. Lain kali tekan <b>Mulai kerjakan</b> dulu, supaya jam kerja Anda terhitung.</p>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-heading">⏱️ Waktu pengerjaan</h2>
        {total > 0 && <span className="text-xs font-semibold text-muted">Total {fmtDurShort(total)}</span>}
      </div>

      {byUser.length > 0 ? (
        <ul className="mt-3 divide-y divide-line text-sm">
          {byUser.map(([uid, sec]) => (
            <li key={uid} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 truncate text-heading">
                {runningUsers.has(uid) && <span className="mr-1 inline-block h-2 w-2 animate-pulse rounded-full bg-success align-middle" aria-label="sedang berjalan" />}
                {uid === me ? "Saya" : nameOf(uid)}
              </span>
              <b className="shrink-0 text-heading">{fmtDur(sec, sec < 3600)}</b>
            </li>
          ))}
        </ul>
      ) : null}

      {logs.length > 0 && (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer font-semibold text-muted hover:text-heading">Riwayat sesi ({logs.length})</summary>
          <ul className="mt-2 space-y-1 text-muted">
            {[...logs].reverse().map((l) => (
              <li key={l.id}>
                {tgl(l.started_at)} · {l.user_id === me ? "Saya" : nameOf(l.user_id)} · {clock(l.started_at)}–{l.ended_at ? clock(l.ended_at) : "sekarang"} · <b className="text-heading">{fmtDurShort(logSeconds(l))}</b>
                {l.end_reason && l.end_reason !== "done" ? ` · ${REASON[l.end_reason]}` : ""}
                {l.place ? ` · 📍 ${l.place}` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** Pita "Timer berjalan" (Hari ini & halaman aktivitas): supaya tidak lupa menjeda / menyelesaikan. */
export function RunningBar({ r, back }: { r: RunningTimer; back: string }) {
  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl border border-success/40 bg-success/10 px-4 py-3 text-sm">
      <span className="inline-block h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-success" />
      <Link href={`/tim/${r.workspace_id}/tugas/${r.task_id}#waktu`} className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-heading">⏱️ {r.title}</span>
        <span className="block truncate text-xs text-muted">
          {r.ws_name} · berjalan <LiveClock base={0} since={r.started_at} className="font-semibold text-success" />
        </span>
      </Link>
      <form action={taskTimer}>
        <input type="hidden" name="id" value={r.task_id} />
        <input type="hidden" name="op" value="pause" />
        <input type="hidden" name="back" value={back} />
        <PendingButton className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-heading">⏸ Jeda</PendingButton>
      </form>
      <form action={taskTimer}>
        <input type="hidden" name="id" value={r.task_id} />
        <input type="hidden" name="op" value="stop" />
        <input type="hidden" name="back" value={back} />
        <PendingButton className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-heading">⏹ Stop</PendingButton>
      </form>
    </div>
  );
}

/** Konfirmasi saat mengerjakan tugas yang jadwalnya belum hari ini. */
export function earlyConfirm(planDate: string, today: string) {
  if (planDate <= today) return {};
  return {
    "data-confirm": `Ini pekerjaan untuk ${tanggalPendek(planDate)}. Kerjakan hari ini?`,
    "data-confirm-ok": "Ya, kerjakan hari ini",
    "data-confirm-tone": "info",
  };
}

/**
 * Timer saya + tombol (SQL 076/097). Saat berjalan hanya ada Jeda (istirahat) dan Stop kerja.
 * Setelah dijeda / distop baru muncul Lanjut kerjakan (dan Lanjut besok di halaman tugas).
 * Tugas yang jadwalnya besok: dikonfirmasi dulu sebelum dikerjakan hari ini.
 */
export function TimerControls({ ws, task, logs, me, started, planDate, today }: { ws: string; task: string; logs: TimeLog[]; me: string; started: boolean; planDate: string; today: string }) {
  const mine = logs.filter((l) => l.user_id === me);
  const running = mine.find((l) => !l.ended_at) ?? null;
  const myBase = mine.filter((l) => l.ended_at).reduce((n, l) => n + logSeconds(l), 0);
  const last = [...mine].reverse().find((l) => l.ended_at);
  const ask = earlyConfirm(planDate, today);
  return (
        <div className={`w-full rounded-2xl p-4 text-center ${running ? "bg-success/10" : "bg-paper"}`}>
          <p className="text-xs font-semibold text-muted">
            {running ? "🟢 Timer Anda berjalan" : !mine.length ? "Timer Anda belum dinyalakan" : last?.end_reason === "stop" ? "⏹ Kerja dihentikan" : "⏸ Timer Anda dijeda"}
          </p>
          <LiveClock base={myBase} since={running?.started_at ?? null} className={`mt-1 block text-4xl font-bold ${running ? "text-success" : "text-heading"}`} />
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {running ? (
              <>
                <form action={taskTimer}>
                  <input type="hidden" name="id" value={task} />
                  <input type="hidden" name="op" value="pause" />
                  <PendingButton className="btn-ghost px-5 py-2.5">
                    <Pause className="h-4 w-4" /> Jeda (istirahat)
                  </PendingButton>
                </form>
                <form action={taskTimer}>
                  <input type="hidden" name="id" value={task} />
                  <input type="hidden" name="op" value="stop" />
                  <PendingButton className="btn-ghost px-5 py-2.5">
                    <Square className="h-4 w-4" /> Stop kerja
                  </PendingButton>
                </form>
              </>
            ) : started || mine.length ? (
              <form action={taskTimer} {...ask} {...geoTag("ws", ws)}>
                <input type="hidden" name="id" value={task} />
                <input type="hidden" name="op" value="start" />
                <PendingButton className="btn-start px-5 py-2.5">
                  <Play className="h-4 w-4" /> {mine.length ? "Lanjut kerjakan" : "Mulai kerjakan"}
                </PendingButton>
              </form>
            ) : (
              <form action={setTaskStatus} {...ask} {...geoTag("ws", ws)}>
                <input type="hidden" name="id" value={task} />
                <input type="hidden" name="to" value="start" />
                <PendingButton className="btn-start px-5 py-2.5">
                  <Play className="h-4 w-4" /> Mulai kerjakan
                </PendingButton>
              </form>
            )}
          </div>
          <p className="mt-2 text-[11px] text-muted">
            {running
              ? "Jeda = istirahat sebentar. Stop kerja = selesai kerja untuk sekarang, lalu bisa dilanjut nanti atau besok. Timer berhenti sendiri saat Anda menekan Pekerjaan Selesai."
              : "Timer berhenti sendiri saat Anda menekan Pekerjaan Selesai. Mulai tugas lain = timer di sini otomatis dijeda."}
          </p>
        </div>
      );
}
