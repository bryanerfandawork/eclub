"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Timer, X } from "lucide-react";
import { canUsePlusFocus } from "@/app/actions/pomodoro";
import { BackLayer } from "@/lib/back-layer";
import { PomodoroStarter } from "./starter";

/**
 * Tombol "Mulai fokus" yang bisa dipasang di mana saja. Membuka pilihan pomodoro.
 * kind="task" = tugas Aktivitas (ws_tasks, timer kerjanya ikut menyala);
 * kind="plan" = rencana pribadi / langkah mimpi (daily_actions, hanya dicatat di pomodoro).
 */
export function FocusStart({ kind, id, title, workspaceId, className = "btn-start px-4 py-2 text-sm", children }: { kind: "task" | "plan"; id: string; title: string; workspaceId?: string; className?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [plus, setPlus] = useState(false);
  const taskId = kind === "task" ? id : null;
  return (
    <>
      <button
        type="button"
        data-no-busy
        className={className}
        onClick={() => {
          setOpen(true);
          void canUsePlusFocus(taskId).then(setPlus).catch(() => {});
        }}
      >
        {children ?? (<><Timer className="h-4 w-4" /> Mulai fokus</>)}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 p-3 pb-6 sm:items-center print:hidden" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label="Mulai fokus" className="max-h-[85vh] w-full max-w-sm animate-rise overflow-y-auto rounded-3xl bg-card p-5 text-left shadow-xl">
              <BackLayer onBack={() => setOpen(false)} />
              <div className="mb-2 flex items-start justify-between gap-3">
                <p className="min-w-0 break-words font-bold text-heading">{title}</p>
                <button type="button" data-no-busy onClick={() => setOpen(false)} aria-label="Tutup"><X className="h-5 w-5 text-muted" /></button>
              </div>
              <PomodoroStarter bare plus={plus} taskId={taskId} workspaceId={workspaceId} planId={kind === "plan" ? id : null} label={title} onStart={() => setOpen(false)} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
