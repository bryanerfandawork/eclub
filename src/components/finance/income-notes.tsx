"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Pencil, X } from "lucide-react";
import { saveNotePrefs } from "@/app/actions/income";
import { Info } from "@/components/info";
import { toast } from "@/components/toast";
import { KIND_DESC, KIND_LABEL, type IncomeKind } from "@/lib/income";
import { kindOf, type NoteMonth } from "@/lib/income-notes";

const KINDS: IncomeKind[] = ["active", "massive", "passive"];
const TONE: Record<IncomeKind, string> = { active: "bg-brand", massive: "bg-gold", passive: "bg-success" };
const short = (k: IncomeKind) => KIND_LABEL[k].replace(" income", "");
const rp = (n: number) => (n < 0 ? "-" : "") + "Rp" + Math.abs(Math.round(n)).toLocaleString("id-ID");
const monthName = (m: string, long = false) => new Date(`${m}-01T00:00:00`).toLocaleDateString("id-ID", long ? { month: "long", year: "numeric" } : { month: "short" });

/**
 * Peta Income dari catatan Keuangan (31 Des 2026): uang datang dari mana, tanpa mengetik ulang.
 * Bulan ini untuk semua paket, perkembangan 6 bulan untuk Plus.
 */
export function IncomeNotes({ months, kinds: saved, canTag, trend }: { months: NoteMonth[]; kinds: Record<string, IncomeKind>; /** SQL 162 sudah dijalankan. */ canTag: boolean; /** Plus: bulan lain dan grafik. */ trend: boolean }) {
  const router = useRouter();
  const [kinds, setKinds] = useState(saved);
  const [open, setOpen] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const now = months[months.length - 1];
  // Awal bulan sering masih kosong: Plus langsung melihat bulan terakhir yang ada isinya.
  const [pick, setPick] = useState(() => (trend && now && !now.income ? ([...months].reverse().find((m) => m.income > 0)?.month ?? now.month) : now?.month));
  const m = months.find((x) => x.month === pick) ?? now;
  if (!m) return null;
  const hasSalary = m.in.some((x) => x.key === "gaji");
  const by = (mo: NoteMonth, k: IncomeKind) => {
    const sal = mo.in.some((x) => x.key === "gaji");
    return mo.in.filter((x) => kindOf(x.key, kinds, sal) === k).reduce((n, x) => n + x.amount, 0);
  };
  const max = Math.max(1, ...months.map((x) => x.income));
  const tag = (key: string, kind: IncomeKind) => {
    const before = kinds;
    setKinds({ ...kinds, [key]: kind });
    setOpen(null);
    start(async () => {
      const r = await saveNotePrefs({ key, kind }).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
      if (r.ok) return router.refresh();
      setKinds(before);
      toast(r.error ?? "Gagal menyimpan.", "error");
    });
  };

  return (
    <section id="peta" className="card scroll-mt-20 p-5 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-1 font-bold text-heading">
          Uang datang dari mana?
          <Info>
            Diambil dari catatan Keuangan buku Pribadi, jadi tidak perlu diketik lagi. Uang usaha baru dihitung saat Anda ambil lewat Pindah dana, Gaji diri sendiri. Active = dari tenaga Anda. Massive = dari usaha tambahan. Passive = dari aset.
          </Info>
        </h2>
        <span className="shrink-0 text-xs font-semibold text-muted capitalize">{monthName(m.month, true)}</span>
      </div>

      {m.in.length === 0 ? (
        <div className="mt-3 rounded-2xl bg-paper p-4 text-center text-sm">
          <p className="text-muted">Belum ada uang masuk yang dicatat {m.month === now.month ? "bulan ini" : "di bulan ini"}.</p>
          <Link href="/keuangan" className="btn-primary mt-3">
            Catat di Keuangan
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-2xl font-bold text-heading">{rp(m.income)}</p>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-paper" aria-hidden>
            {KINDS.map((k) => (by(m, k) > 0 ? <div key={k} className={TONE[k]} style={{ width: `${(by(m, k) / m.income) * 100}%` }} /> : null))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {KINDS.map((k) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${TONE[k]}`} /> {short(k)} {Math.round((by(m, k) / m.income) * 100)}%
              </span>
            ))}
          </div>
          <ul className="mt-3 divide-y divide-line">
            {m.in.map((x) => {
              const k = kindOf(x.key, kinds, hasSalary);
              return (
                <li key={x.key} className="py-2.5">
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-xl" aria-hidden>{x.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-heading">{x.label}</b>
                      <button type="button" data-no-busy disabled={!canTag || pending} aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)} className="inline-flex items-center gap-1.5 py-1 text-xs font-semibold text-muted">
                        <span className={`h-2 w-2 rounded-full ${TONE[k]}`} /> {short(k)} {canTag && (open === x.key ? <X className="h-3 w-3" /> : <Pencil className="h-3 w-3" />)}
                      </button>
                    </span>
                    <b className="shrink-0 text-heading tabular-nums">{rp(x.amount)}</b>
                  </div>
                  {open === x.key && (
                    <div className="mt-1.5 space-y-1.5">
                      {KINDS.map((o) => (
                        <button key={o} type="button" data-no-busy onClick={() => tag(x.key, o)} className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left text-xs ${o === k ? "border-brand bg-brand/5" : "border-line"}`}>
                          <span className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${TONE[o]}`} />
                          <span><b className="text-heading">{short(o)}.</b> <span className="text-muted">{KIND_DESC[o]}</span></span>
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="mt-4 text-xs font-semibold text-heading">
        Dipakai untuk apa?
        <Info title="Belanja, ditabung, dan sisa">Belanja = uang keluar pribadi. Ditabung = uang yang disisihkan bulan itu. Sisa = uang masuk dikurangi keduanya. Bila sisanya belum cukup untuk mimpi, kekurangannya bisa dijadikan Target.</Info>
      </p>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
        {([["Belanja", m.expense, ""], ["Ditabung", m.saved, "text-success"], ["Sisa", m.income - m.expense - m.saved, m.income - m.expense - m.saved < 0 ? "text-danger" : ""]] as const).map(([l, v, c]) => (
          <div key={l} className="rounded-xl bg-paper px-1 py-2.5">
            <dt className="text-xs text-muted">{l}</dt>
            <dd className={`text-sm font-bold tabular-nums ${c || "text-heading"}`}>{rp(v)}</dd>
          </div>
        ))}
      </dl>

      {trend ? (
        <div className="mt-5">
          <p className="text-xs font-semibold text-heading">Perkembangan 6 bulan</p>
          <div className="mt-2 grid grid-cols-6 gap-1.5">
            {months.map((x) => (
              <button key={x.month} type="button" data-no-busy onClick={() => setPick(x.month)} aria-pressed={x.month === m.month} aria-label={`${monthName(x.month, true)}: ${rp(x.income)}`} className={`flex flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1.5 ${x.month === m.month ? "bg-paper ring-1 ring-brand/30" : ""}`}>
                <span className="flex h-20 w-6 flex-col justify-end overflow-hidden rounded-md bg-line/40">
                  {[...KINDS].reverse().map((k) => (by(x, k) > 0 ? <span key={k} className={`block w-full ${TONE[k]}`} style={{ height: `${(by(x, k) / max) * 100}%` }} /> : null))}
                </span>
                <span className="text-[11px] font-semibold text-muted capitalize">{monthName(x.month)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <Link href="/fitur-plus" className="mt-4 flex items-center gap-2 rounded-xl bg-gold-soft/60 px-3 py-2.5 text-xs text-heading">
          <Lock className="h-3.5 w-3.5 shrink-0 text-gold" />
          <span><b>Plus:</b> lihat perkembangan 6 bulan dan ide income yang cocok untuk Anda.</span>
        </Link>
      )}
    </section>
  );
}

/** Pilih angka dari catatan atau taksiran sendiri. */
export function BasisSwitch({ fromNotes, used }: { fromNotes: boolean; used: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <p className="mt-2 text-xs text-muted">
      {fromNotes ? `Hitungan memakai rata-rata ${used} bulan catatan Keuangan. ` : "Hitungan memakai taksiran Anda. "}
      <button
        type="button"
        disabled={pending}
        className="font-semibold text-brand underline"
        onClick={() =>
          start(async () => {
            const r = await saveNotePrefs({ fromNotes: !fromNotes }).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
            if (r.ok) router.refresh();
            else toast(r.error ?? "Gagal menyimpan.", "error");
          })
        }
      >
        {fromNotes ? "Pakai taksiran saya" : "Pakai catatan Keuangan"}
      </button>
    </p>
  );
}
