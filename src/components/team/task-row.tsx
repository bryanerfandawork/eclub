import Link from "next/link";
import { CheckCircle2, Circle, MessageCircle, MoreHorizontal } from "lucide-react";
import { setTaskStatus } from "@/app/actions/team";
import { geoTag } from "@/lib/work-geo";
import { Popover } from "@/components/popover";
import { PendingButton } from "@/components/pending-button";
import { daysBetween } from "@/lib/assistant";
import { tanggalPendek as tanggal } from "@/lib/format";
import { isLate, type TeamTask } from "@/lib/team";
import { fmtDurShort } from "@/lib/worktime";
import { safeHref } from "@/lib/safe-path";

/** Satu baris tugas tim: centang selesai, lanjut besok, dan buka detail (komentar). */
export function TaskRow({
  t,
  today,
  canAct,
  label,
  who,
  comments = 0,
  section,
  items,
  start = false,
  running,
  report,
  when,
}: {
  t: TeamTask;
  today: string;
  /** Boleh mencentang (penanggung jawab atau pemilik/admin). */
  canAct: boolean;
  /** Label kecil, mis. nama ruang kerja. */
  label?: string;
  /** Nama penanggung jawab (tampilan ruang kerja). */
  who?: string;
  comments?: number;
  /** Nama poin (tampilan lintas poin). */
  section?: string;
  /** Checklist: selesai / total. */
  items?: { done: number; total: number };
  /** Saya yang mengerjakan → tampilkan tombol hijau "Mulai" (timer kerja, SQL 076). */
  start?: boolean;
  /** Id tugas yang timernya sedang saya jalankan: tugas itu tidak menampilkan Lanjut besok. */
  running?: string | null;
  /** Sudah dilaporkan belum selesai (SQL 124), mis. "🚫 Tidak dikerjakan". */
  report?: string;
  /** Deadline dengan jarak harinya ("Besok", "Sel, 5 Jan · 3 hari lagi"). Dipakai Hari ini, menggantikan "tenggat …". */
  when?: string;
}) {
  const done = t.status === "done";
  /** Menunggu ACC atasan (SQL 066). */
  const review = t.status === "review";
  const returned = t.status === "open" && (t.review_count ?? 0) > 0 && !!t.review_note;
  /** Tugas rutin yang lewat tenggat (SQL 077; data lama: semua rutin yang ditutup). */
  const missed = t.status === "closed" && !!t.repeat_id && (t.late_state === undefined || t.late_state === "missed");
  /** Tugas rutin kemarin yang belum beres, masih dalam tenggat (SQL 077). */
  const rutinLate = t.status === "open" && !!t.repeat_id && (t.repeat_date ?? t.plan_date) < today;
  const lateDone = t.status === "done" && (t.late_state === "late" || t.late_state === "accepted");
  const late = t.status === "open" && t.plan_date < today && !rutinLate ? daysBetween(t.plan_date, today) : 0;
  const ago = rutinLate ? daysBetween(t.repeat_date ?? t.plan_date, today) : 0;
  const dueLate = t.status === "open" && t.due_date && t.due_date < today;
  // Di Hari ini yang menentukan deadline-nya: mulai lebih dulu tidak berarti terlambat.
  const red = when && !t.repeat_id ? !!dueLate : isLate(t, today);
  const meta = [
    when && t.status === "open" && !rutinLate && `⏰ ${when}`,
    rutinLate &&
      `${ago === 1 ? "Kemarin" : `${ago} hari lalu`} ${t.items_left ? `kurang ${t.items_left} poin` : "belum selesai"}${t.late_until ? ` · selesaikan ${t.late_until === today ? "hari ini" : `sampai ${tanggal(t.late_until)}`}` : ""}`,
    lateDone && (t.late_state === "accepted" ? "✅ Diterima atasan" : "⏰ Selesai terlambat"),
    review && "🟡 Menunggu ACC atasan",
    returned && `↩️ Dikembalikan: ${(t.review_note ?? "").slice(0, 60)}`,
    report && `Dilaporkan: ${report}`,
    t.status === "open" && t.started_at && "▶ dikerjakan",
    section && `📌 ${section}`,
    (t.repeat_id || t.repeat) && "🔁 rutin",
    items && items.total > 0 && `☑ ${items.done}/${items.total}`,
    label && `🏢 ${label}`,
    who && `👤 ${who}`,
    t.plan_date > today && t.status === "open" && !(when && t.due_date === t.plan_date) && `mulai ${tanggal(t.plan_date)}`,
    t.due_date && !rutinLate && !(when && t.status === "open") && `tenggat ${tanggal(t.due_date)}`,
    late > 0 && !when && `tertunda ${late} hari`,
    t.followups > 0 && `dilanjutkan ${t.followups}x`,
    (t.work_seconds ?? 0) > 0 && `⏱ ${fmtDurShort(t.work_seconds ?? 0)}`,
  ].filter(Boolean);
  // Mode jam kerja shift / tanpa jam kerja (SQL 137): tidak perlu Mulai kerjakan, langsung bisa diselesaikan.
  const wsMode = (t as TeamTask & { ws_mode?: string }).ws_mode;
  const showStart = start && t.status === "open" && !t.started_at && t.plan_date <= today && (!wsMode || wsMode === "task");
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 py-3 ${red ? "-mx-2 rounded-xl bg-danger/5 px-2" : ""}`}>
      {review ? (
        <span className="grid h-9 w-9 shrink-0 place-items-center text-lg" title="Menunggu ACC atasan" aria-label="Menunggu ACC atasan">
          ⏳
        </span>
      ) : canAct && t.status !== "closed" ? (
        <form action={setTaskStatus} className="shrink-0">
          <input type="hidden" name="id" value={t.id} />
          <input type="hidden" name="to" value={done ? "open" : "done"} />
          <PendingButton className="grid h-9 w-9 place-items-center rounded-full" aria-label={done ? "Tandai belum" : "Tandai selesai"}>
            {done ? <CheckCircle2 className="h-6 w-6 text-success" /> : <Circle className="h-6 w-6 text-line" strokeWidth={2.2} />}
          </PendingButton>
        </form>
      ) : (
        <span className="grid h-9 w-9 shrink-0 place-items-center">
          {done ? <CheckCircle2 className="h-6 w-6 text-success" /> : <Circle className="h-6 w-6 text-line" strokeWidth={2.2} />}
        </span>
      )}
      <Link href={`/tim/${t.workspace_id}/tugas/${t.id}`} className="min-w-0 flex-1">
        <span className={`block text-[15px] ${done || t.status === "closed" ? "text-muted line-through" : "text-ink"}`}>
          {t.important && t.status === "open" && <span className="mr-1.5 rounded bg-danger/10 px-1.5 py-0.5 align-middle text-[10px] font-bold text-danger uppercase">Penting</span>}
          {t.title}
          {t.status === "closed" && <span className="ml-1.5 text-xs no-underline">{missed ? "(terlewat)" : "(batal)"}</span>}
        </span>
        {meta.length > 0 && <span className={`block text-xs ${dueLate || red || returned ? "font-medium text-danger" : review ? "font-medium text-heading" : "text-muted"}`}>{meta.join(" · ")}</span>}
      </Link>
      {(done || review) && safeHref(t.proof_link) && (
        <a href={safeHref(t.proof_link) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" title="Buka bukti" aria-label="Buka bukti" className="grid h-8 w-8 place-items-center rounded-full text-base hover:bg-paper">
          📎
        </a>
      )}
      {comments > 0 && (
        <Link href={`/tim/${t.workspace_id}/tugas/${t.id}`} className="flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand">
          <MessageCircle className="h-4 w-4" /> {comments}
        </Link>
      )}
      {showStart && (
        <form action={setTaskStatus} {...geoTag("ws", t.workspace_id)}>
          <input type="hidden" name="id" value={t.id} />
          <input type="hidden" name="to" value="start" />
          <input type="hidden" name="go" value="1" />
          <PendingButton aria-label="Mulai kerjakan" className="grid h-9 w-9 place-items-center rounded-full bg-success text-xs font-bold text-white shadow-sm ring-2 ring-success/25 sm:block sm:h-auto sm:w-auto sm:rounded-lg sm:px-3 sm:py-1.5">
            ▶<span className="hidden sm:inline"> Mulai</span>
          </PendingButton>
        </form>
      )}
      {canAct && t.status === "open" && t.plan_date <= today && !t.repeat_id && running !== t.id && (
        <Popover label={<MoreHorizontal className="h-5 w-5 text-muted" aria-label="Pilihan lain" />} title="Belum dikerjakan?" hint="Pilihan lain">
          <form action={setTaskStatus}>
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="to" value="tomorrow" />
            <PendingButton className="w-full rounded-lg border border-line px-3 py-2 text-xs font-semibold text-heading hover:border-gold">Lanjut besok</PendingButton>
          </form>
        </Popover>
      )}
    </li>
  );
}
