"use client";

import { safe } from "@/lib/safe-action";
import { useEffect, useState } from "react";
import { useActionState } from "@/lib/action-state";
import Link from "next/link";
import { accDecide, accDecideMany, accEdit, lateDecide, saveApproval, saveLateDays } from "@/app/actions/team-acc";
import { LATE_OPTIONS } from "@/lib/repeat";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

type Opt = { id: string; name: string };

/** Atasan: ✅ Setujui atau ↩️ Kembalikan + catatan (SQL 066). */
export function AccDecideForm({ task }: { task: string }) {
  const [state, action] = useActionState<FormState, FormData>(safe(accDecide), undefined);
  const [back, setBack] = useState(false);
  if (state?.message) return <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success">{state.message}</p>;
  return (
    <div className="space-y-2">
      {!back ? (
        <div className="flex flex-wrap gap-2">
          <form action={action}>
            <input type="hidden" name="task" value={task} />
            <input type="hidden" name="ok" value="1" />
            <SubmitButton className="btn-primary px-4 py-2 text-sm" pendingText="Menyimpan…">
              ✅ Setujui
            </SubmitButton>
          </form>
          <button type="button" onClick={() => setBack(true)} className="btn-ghost px-4 py-2 text-sm">
            ↩️ Kembalikan
          </button>
        </div>
      ) : (
        <form action={action} className="space-y-2">
          <input type="hidden" name="task" value={task} />
          <input type="hidden" name="ok" value="0" />
          <textarea name="note" rows={2} maxLength={500} required autoFocus className="input text-sm" placeholder="Apa yang perlu diperbaiki? mis. Fotonya kurang jelas, tolong ulang." />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary px-4 py-2 text-sm" pendingText="Mengirim…">
              Kirim & kembalikan
            </SubmitButton>
            <button type="button" onClick={() => setBack(false)} className="btn-ghost px-4 py-2 text-sm">
              Batal
            </button>
          </div>
        </form>
      )}
      <FormMessage state={state} />
    </div>
  );
}

/** Atasan: ubah catatan pengerjaan / link bukti sebelum menyetujui (SQL 075). */
export function AccEditForm({ task, note, link }: { task: string; note?: string | null; link?: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(safe(accEdit), undefined);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-brand">
        ✏️ Ubah catatan / bukti dulu
      </button>
    );
  return (
    <form action={action} className="space-y-2 rounded-xl bg-white p-3">
      <input type="hidden" name="task" value={task} />
      <label className="block">
        <span className="text-xs text-muted">Catatan pengerjaan</span>
        <textarea name="proof_note" rows={3} maxLength={2000} defaultValue={note ?? ""} className="input text-sm" />
      </label>
      <label className="block">
        <span className="text-xs text-muted">Link bukti</span>
        <input name="proof_link" maxLength={500} defaultValue={link ?? ""} className="input text-sm" placeholder="https://..." />
      </label>
      <p className="text-[11px] text-muted">Catatan uang bisa diubah di kartu 💰 di bawah (hapus ✕ lalu catat ulang).</p>
      <div className="flex gap-2">
        <SubmitButton className="btn-primary px-4 py-2 text-sm">Simpan perubahan</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost px-4 py-2 text-sm">
          Tutup
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/**
 * ACC beberapa sekaligus: kotak centang di tiap tugas memakai atribut form="acc-bulk".
 * Bar ini menghitung yang dicentang, bisa "Pilih semua", lalu menyetujui semuanya.
 */
export function AccBulkBar({ total }: { total: number }) {
  const [state, action] = useActionState<FormState, FormData>(safe(accDecideMany), undefined);
  const [n, setN] = useState(0);
  useEffect(() => {
    const count = () => setN(document.querySelectorAll<HTMLInputElement>('input[form="acc-bulk"]:checked').length);
    document.addEventListener("change", count);
    count();
    return () => document.removeEventListener("change", count);
  }, []);
  const all = (on: boolean) => {
    document.querySelectorAll<HTMLInputElement>('input[form="acc-bulk"]').forEach((x) => (x.checked = on));
    setN(on ? total : 0);
  };
  if (total < 2) return null;
  return (
    <form id="acc-bulk" action={action} className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-gold-soft/60 px-3 py-2">
      <button type="button" onClick={() => all(n < total)} className="text-xs font-semibold text-brand">
        {n < total ? "☑ Pilih semua" : "Batal pilih"}
      </button>
      <span className="text-xs text-muted">{n} dipilih</span>
      <SubmitButton className="btn-primary ml-auto px-4 py-1.5 text-sm" pendingText="Menyetujui…">
        ✅ ACC {n > 0 ? n : ""} tugas
      </SubmitButton>
      <div className="w-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** Pengaturan ACC atasan di tab Pengaturan aktivitas (khusus pemilik). */
export function AccSettingsForm({
  ws,
  mode,
  approvers,
  parent,
  hasParent,
  people,
  sections,
  level,
  plus,
}: {
  ws: string;
  mode: "off" | "all" | "some";
  approvers: string[];
  parent: boolean;
  /** Aktivitas ini sudah terhubung ke Aktivitas Induk. */
  hasParent: boolean;
  /** Anggota aktif selain pemilik. */
  people: Opt[];
  sections: (Opt & { approver_id: string | null })[];
  level: string;
  plus: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(safe(saveApproval), undefined);
  const [m, setM] = useState(mode);
  if (!plus && mode === "off")
    return (
      <p className="mt-2 rounded-xl bg-gold-soft px-3.5 py-3 text-sm text-heading">
        🔒 Fitur ACC atasan khusus <b>EClub Plus</b>.{" "}
        <Link href="/paket" className="font-semibold text-brand">
          Lihat paket ›
        </Link>
      </p>
    );
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="ws" value={ws} />
      <div className="grid gap-1.5">
        {(
          [
            ["off", "Tidak perlu", "Tugas langsung selesai saat ditandai (seperti biasa)."],
            ["all", "Semua tugas", "Setiap tugas yang selesai dicek atasan dulu."],
            ["some", "Pilih per tugas", "Hanya tugas yang dicentang “Perlu ACC atasan” (saat membuat / mengubah tugas atau tugas rutin)."],
          ] as const
        ).map(([k, t, d]) => (
          <label key={k} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${m === k ? "border-brand bg-brand/5" : "border-line bg-white"}`}>
            <input type="radio" name="approval" value={k} checked={m === k} onChange={() => setM(k)} className="mt-0.5 h-4 w-4 accent-brand" />
            <span>
              <b className="text-heading">{t}</b>
              <span className="block text-xs text-muted">{d}</span>
            </span>
          </label>
        ))}
      </div>
      {m !== "off" && (
        <>
          <div>
            <span className="label">Siapa atasannya?</span>
            {people.length === 0 ? (
              <p className="text-xs text-muted">Belum ada anggota lain. Untuk sementara Anda (pemilik) yang meng-ACC.</p>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {people.map((p) => (
                  <label key={p.id} className="flex items-center gap-1.5 text-sm text-ink">
                    <input type="checkbox" name="approver" value={p.id} defaultChecked={approvers.includes(p.id)} className="h-4 w-4 accent-brand" />
                    {p.name}
                  </label>
                ))}
              </div>
            )}
            <p className="mt-1 text-[11px] text-muted">Tidak ada yang dicentang = Anda + semua Pengelola. Anda (pemilik) selalu bisa ACC. Orang tidak bisa meng-ACC tugasnya sendiri.</p>
          </div>
          {sections.length > 0 && people.length > 0 && (
            <details className="rounded-xl border border-line bg-white px-3 py-2">
              <summary className="cursor-pointer text-xs font-semibold text-brand">Atasan berbeda per {level.toLowerCase()} (opsional)</summary>
              <div className="mt-2 space-y-1.5">
                {sections.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate text-ink">{s.name}</span>
                    <select name={`sec_${s.id}`} defaultValue={s.approver_id ?? ""} className="input h-9 w-44 py-1 text-sm">
                      <option value="">Ikut atasan umum</option>
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </details>
          )}
          {hasParent && (
            <label className="flex items-start gap-2 rounded-xl bg-paper p-3 text-sm">
              <input type="checkbox" name="approval_parent" defaultChecked={parent} className="mt-0.5 h-4 w-4 accent-brand" />
              <span>
                <b className="text-heading">Pimpinan Aktivitas Induk juga bisa ACC</b>
                <span className="block text-xs text-muted">Pemilik & Pengelola induk melihat tugas ini di daftar &quot;Perlu ACC&quot; mereka.</span>
              </span>
            </label>
          )}
        </>
      )}
      <SubmitButton>Simpan</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Atasan, tugas rutin yang lewat harinya (SQL 077): ✅ Terima saja atau ↩️ Minta lengkapi (catatan opsional). */
export function LateDecideForm({ task, compact = false }: { task: string; compact?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(safe(lateDecide), undefined);
  const [ask, setAsk] = useState(false);
  if (state?.message) return <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success">{state.message}</p>;
  const sz = compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  return (
    <div className="space-y-2">
      {!ask ? (
        <div className="flex flex-wrap gap-2">
          <form action={action}>
            <input type="hidden" name="task" value={task} />
            <input type="hidden" name="ok" value="1" />
            <SubmitButton className={`btn-primary ${sz}`} pendingText="Menyimpan…">
              ✅ Terima saja
            </SubmitButton>
          </form>
          <button type="button" onClick={() => setAsk(true)} className={`btn-ghost ${sz}`}>
            ↩️ Minta lengkapi
          </button>
        </div>
      ) : (
        <form action={action} className="space-y-2">
          <input type="hidden" name="task" value={task} />
          <input type="hidden" name="ok" value="0" />
          <textarea name="note" rows={2} maxLength={500} autoFocus className="input text-sm" placeholder="Catatan (opsional), mis. Tolong upload TikTok-nya hari ini ya." />
          <div className="flex gap-2">
            <SubmitButton className={`btn-primary ${sz}`} pendingText="Mengirim…">
              Kirim
            </SubmitButton>
            <button type="button" onClick={() => setAsk(false)} className={`btn-ghost ${sz}`}>
              Batal
            </button>
          </div>
        </form>
      )}
      <FormMessage state={state} />
    </div>
  );
}

/** Pemilik / Pengelola: tenggat menyelesaikan tugas rutin yang belum beres di harinya (SQL 077). */
export function LateDaysForm({ ws, value }: { ws: string; value: number }) {
  const [state, action] = useActionState<FormState, FormData>(safe(saveLateDays), undefined);
  return (
    <form action={action} className="mt-3 rounded-xl bg-paper p-3">
      <input type="hidden" name="ws" value={ws} />
      <label className="block text-xs font-semibold text-heading" htmlFor={`late-${ws}`}>
        ⏰ Kalau belum beres di harinya, masih boleh diselesaikan
      </label>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <select id={`late-${ws}`} name="late_days" defaultValue={String(value)} className="input h-9 w-auto py-0 text-sm">
          {LATE_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <SubmitButton className="btn-primary px-3 py-1.5 text-xs">Simpan</SubmitButton>
      </div>
      <p className="mt-1.5 text-[11px] text-muted">Berlaku untuk semua tugas rutin di aktivitas ini (bisa diatur beda per tugas rutin). Selesai dalam tenggat = &quot;Selesai terlambat&quot;. Lewat tenggat = &quot;Terlewat&quot;, lalu masuk Arsip. Atasan diberi tahu poin yang kurang.</p>
      <FormMessage state={state} />
    </form>
  );
}
