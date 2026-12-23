"use client";

import { safe } from "@/lib/safe-action";
import Link from "next/link";
import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { CheckCircle2 } from "lucide-react";
import { finishTask } from "@/app/actions/team";
import { DriveField } from "@/components/drive-field";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { FollowupFields, type FollowupPerson } from "@/components/team/followup";
import { DRIVE_FOLDER } from "@/lib/drive";
import type { Cat } from "@/lib/finance";
import type { MoneyAsk } from "@/lib/ws-money";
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
  itemProofs,
  link,
  note,
  money,
  followup = null,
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
  itemProofs: number;
  link?: string | null;
  note?: string | null;
  /** Pertanyaan uang (SQL 070); null = tidak ditanyakan / sudah dijawab. */
  money: {
    ask: MoneyAsk;
    bookName: string;
    pockets: { id: string; name: string }[];
    cats: { in: Cat[]; out: Cat[] };
  } | null;
  /** Tindak lanjut (SQL 120): "locked" = aktivitas ini belum Plus, null = tidak ditampilkan. */
  followup?: { people: FollowupPerson[]; me: string; today: string; open: number } | "locked" | null;
  label?: string;
}) {
  const [open, setOpen] = useState(startOpen);
  const [state, action] = useActionState<FormState, FormData>(safe(finishTask), undefined);
  const must = money?.ask === "must";
  const [dir, setDir] = useState<"none" | "in" | "out" | "">(money && !must ? "none" : "");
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
        <p className="text-xs text-muted">Lengkapi dulu, supaya {toAcc ? "atasan bisa langsung cek semuanya sebelum ACC" : "tim tahu hasil pekerjaannya"}.</p>
      </div>
      {(points > 0 || itemProofs > 0) && (
        <p className="rounded-xl bg-white px-3 py-2 text-sm text-heading">
          {points > 0 && (
            <>
              ☑ Checklist {points}/{points} beres
            </>
          )}
          {itemProofs > 0 && <> · 📎 {itemProofs} bukti per poin</>}
        </p>
      )}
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
      {money && (
        <fieldset className="rounded-xl bg-white p-3">
          <legend className="sr-only">Uang masuk atau keluar</legend>
          <p className="text-sm font-semibold text-heading">💰 Ada uang masuk/keluar dari tugas ini? {must && <span className="ml-1 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] text-danger">Wajib dijawab</span>}</p>
          <p className="text-[11px] text-muted">Tercatat di buku {money.bookName}. Saldo hanya dilihat pemilik buku.</p>
          <input type="hidden" name="money" value={dir} />
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["none", "Tidak ada"],
                ["out", "➖ Uang keluar"],
                ["in", "➕ Uang masuk"],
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
          {(dir === "in" || dir === "out") && money.pockets.length > 0 && (
            <div className="mt-3 space-y-2">
              <label className="block">
                <span className="text-xs text-muted">Berapa?</span>
                <MoneyInput name="amount" required placeholder="mis. 150.000" />
              </label>
              <label className="block">
                <span className="text-xs text-muted">{dir === "in" ? "Dari apa?" : "Untuk apa?"}</span>
                <input name="money_note" required maxLength={200} className="input" placeholder={dir === "in" ? "mis. Penjualan 20 cup" : "mis. Beli gelas plastik 2 slop"} />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs text-muted">{dir === "in" ? "Masuk ke kantong" : "Dari kantong"}</span>
                  <select name="pocket" className="input text-sm" defaultValue={money.pockets[0].id}>
                    {money.pockets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Jenis</span>
                  <select name="category" className="input text-sm" defaultValue="lain">
                    {money.cats[dir].map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.emoji} {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-[11px] text-muted">Lebih dari satu catatan uang? Tambahkan lagi setelah dikirim, di kartu uang di bawah.</p>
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
