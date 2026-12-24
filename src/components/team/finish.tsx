"use client";

import { safe } from "@/lib/safe-action";
import Link from "next/link";
import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { CheckCircle2 } from "lucide-react";
import { finishTask } from "@/app/actions/team";
import { DriveField } from "@/components/drive-field";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { FollowupFields, type FollowupPerson } from "@/components/team/followup";
import { PointsFields, type PointsSetup } from "@/components/team/points-form";
import { DRIVE_FOLDER } from "@/lib/drive";
import type { Cat } from "@/lib/finance";
import { MoneyRows } from "@/components/team/money-rows";
import type { MoneyAsk, MoneyRoute } from "@/lib/ws-money";
import type { FormState } from "@/app/actions/auth";

/**
 * Tombol + isian "Pekerjaan Selesai" (SQL 075).
 * Checklist yang sudah dicentang semua belum dianggap selesai: yang mengerjakan menulis catatan pengerjaan,
 * menambah bukti, dan menjawab uang masuk/keluar. Setelah dikirim → selesai, atau "Menunggu ACC" bila perlu ACC.
 */
export function FinishTask({
  task,
  wsName,
  title,
  open: startOpen,
  toAcc,
  proofRequired,
  points,
  settled = 0,
  itemProofs,
  link,
  note,
  money,
  followup = null,
  rest = null,
  simple = false,
  label = "Pekerjaan Selesai",
}: {
  task: string;
  wsName: string;
  title: string;
  open: boolean;
  /** Setelah dikirim masuk "Menunggu ACC". */
  toAcc: boolean;
  proofRequired: boolean;
  points: number;
  /** Poin yang sudah diberi status (tidak dicentang). */
  settled?: number;
  itemProofs: number;
  link?: string | null;
  note?: string | null;
  /** Pertanyaan uang (SQL 070); null = tidak ditanyakan / sudah dijawab. */
  money: {
    ask: MoneyAsk;
    bookName: string;
    pockets: { id: string; name: string }[];
    routes?: MoneyRoute[];
    cats: { in: Cat[]; out: Cat[] };
  } | null;
  /** Tindak lanjut (SQL 120): "locked" = aktivitas ini belum Plus, null = tidak ditampilkan. */
  followup?: { people: FollowupPerson[]; me: string; today: string; open: number } | "locked" | null;
  /** Poin yang belum dicentang (SQL 125): masing-masing dipilih kelanjutannya sebelum ditutup. */
  rest?: PointsSetup | null;
  /** Aktivitas sendiri: cukup status poinnya, tanpa catatan & bukti. */
  simple?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(startOpen);
  const [state, action] = useActionState<FormState, FormData>(safe(finishTask), undefined);
  const must = money?.ask === "must";
  const [dir, setDir] = useState<"none" | "yes" | "">(money && !must ? "none" : "");
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-primary px-4 py-2 text-sm">
        <CheckCircle2 className="h-4 w-4" /> {label}
      </button>
    );
  return (
    <form action={action} id="selesai" className="w-full scroll-mt-24 space-y-3 rounded-2xl border border-success/40 bg-success/5 p-4">
      <input type="hidden" name="id" value={task} />
      <div>
        <p className="font-bold text-heading">✅ {label}</p>
        <p className="text-xs text-muted">{simple ? "Pilih dulu kelanjutan poin yang belum dicentang." : `Lengkapi dulu, supaya ${toAcc ? "atasan bisa langsung cek semuanya sebelum ACC" : "tim tahu hasil pekerjaannya"}.`}</p>
      </div>
      {(points > 0 || itemProofs > 0) && (
        <p className="rounded-xl bg-white px-3 py-2 text-sm text-heading">
          {points > 0 && (
            <>
              ☑ Checklist {points - (rest?.items.length ?? 0) - settled}/{points} beres
            </>
          )}
          {itemProofs > 0 && <> · 📎 {itemProofs} bukti per poin</>}
        </p>
      )}
      {rest && <PointsFields {...rest} />}
      {rest && <p className="text-[11px] text-muted">{rest.next === null ? 'Poin yang dilanjutkan masuk ke kartu "Lanjutan" untuk orang yang sama. Kartu ini boleh ditutup.' : "Poin yang dilanjutkan masuk ke checklist jadwal berikutnya. Yang sudah ada di sana tidak dobel."}</p>}
      {!simple && (
        <>
          <label className="block">
            <span className="text-sm font-semibold text-heading">📝 Catatan pengerjaan {proofRequired ? "*" : "(opsional)"}</span>
            <textarea
              name="proof_note"
              rows={3}
              defaultValue={note ?? ""}
              maxLength={2000}
              className="input mt-1 text-sm"
              placeholder="Ceritakan singkat: hasilnya, kendala, hal yang perlu diketahui atasan. Mis. 50 pcs terkirim via JNE, 2 pcs rusak diganti besok."
            />
          </label>
          <div>
            <span className="text-sm font-semibold text-heading">📎 Bukti hasil kerja {proofRequired ? "*" : "(opsional)"}</span>
            <div className="mt-1">
              <DriveField
                name="proof_link"
                defaultValue={link}
                label={title}
                folder={[DRIVE_FOLDER.tugas, wsName, title]}
                accept="image/*,video/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                placeholder="Tempel link hasil kerja, mis. Google Drive / postingan / foto"
                team
              />
            </div>
            {proofRequired && <p className="mt-1 text-[11px] text-muted">Aktivitas ini meminta bukti: isi catatan atau upload/link bukti.</p>}
          </div>
        </>
      )}
      {money && (
        <fieldset className="rounded-xl bg-white p-3">
          <legend className="sr-only">Uang masuk atau keluar</legend>
          <p className="text-sm font-semibold text-heading">💰 Ada uang masuk/keluar dari tugas ini? {must && <span className="ml-1 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] text-danger">Wajib dijawab</span>}</p>
          <p className="text-[11px] text-muted">Boleh banyak item sekaligus. Tercatat di buku {money.bookName} (setelah di-ACC, bila perlu ACC). Saldo hanya dilihat pemilik buku.</p>
          <input type="hidden" name="money" value={dir} />
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["none", "Tidak ada"],
                ["yes", "Ada, isi di sini"],
              ] as const
            ).map(([k, t]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDir(k)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 ${dir === k ? "bg-brand text-white ring-brand" : "bg-white text-heading ring-line hover:ring-gold"}`}
              >
                {t}
              </button>
            ))}
          </div>
          {dir === "yes" && (
            <div className="mt-3">
              <MoneyRows pockets={money.pockets} routes={money.routes} cats={money.cats} />
            </div>
          )}
        </fieldset>
      )}
      {followup === "locked" ? (
        <p className="rounded-xl bg-white px-3 py-2 text-xs text-muted">
          📌 Mau menulis tindak lanjut untuk tim, lengkap dengan deadline?{" "}
          <Link href="/fitur-plus" className="font-semibold text-brand">
            🔒 Lihat fitur Plus ›
          </Link>
        </p>
      ) : (
        followup && (
          <fieldset>
            <legend className="text-sm font-semibold text-heading">📌 Tindak lanjut berikutnya (opsional)</legend>
            <p className="mb-2 text-xs text-muted">Ada yang perlu dikerjakan setelah ini? Tujukan ke anggota lain atau diri sendiri.{followup.open > 0 ? ` Sudah ada ${followup.open} yang belum beres di tugas ini.` : ""}</p>
            <FollowupFields people={followup.people} me={followup.me} today={followup.today} />
          </fieldset>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <SubmitButton className="btn-primary flex-1" pendingText="Mengirim…">
          {toAcc ? "Kirim ke atasan untuk ACC" : "✓ Simpan & tandai selesai"}
        </SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost px-4">
          Nanti
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
