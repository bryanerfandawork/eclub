"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Sparkles } from "lucide-react";
import { YEAR_OPTIONS, type PlanItem } from "@/lib/year-challenge";
import type { YearAi, YearState } from "@/lib/game-server";
import { setYearChallenge } from "@/app/actions/game";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";

const tgl = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric" });

function PlanRow({ p, first }: { p: PlanItem; first?: boolean }) {
  return (
    <Link href={p.href} className={`flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm transition hover:bg-paper ${p.warn ? "bg-danger/5" : first ? "bg-gold-soft/50" : ""}`}>
      <span className="text-lg leading-none">{p.emoji}</span>
      <span className="min-w-0 flex-1">
        <b className={`block ${p.warn ? "text-danger" : "text-heading"}`}>{p.title}</b>
        <span className="block text-xs text-muted">{p.why}</span>
      </span>
      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
    </Link>
  );
}

/** Daftar ringkas: 2 teratas tampil, sisanya muncul saat "Lihat semua" ditekan. */
function Short<T>({ items, render, open: open0 = false, more }: { items: T[]; render: (x: T, i: number) => React.ReactNode; open?: boolean; more: string }) {
  const [open, setOpen] = useState(open0);
  const shown = open ? items : items.slice(0, 2);
  return (
    <>
      {shown.map(render)}
      {items.length > 2 && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 px-3 text-xs font-semibold text-brand">
          {open ? "Ringkas" : `${more} (${items.length}) ›`}
        </button>
      )}
    </>
  );
}

/**
 * Wujudkan mimpi, dulu "Tantangan Tahunan" (gratis), tampil di /tantangan/mimpi: pilih 1/3/5 tahun untuk satu mimpi. Setelah mulai langsung tampil "Yang perlu dilakukan".
 * Pro AI: saran langkah pribadi dari data diri & kondisi saat ini (kuota Coach).
 */
export function YearCard({ y, dreams, ai }: { y: YearState; dreams: { id: string; title: string }[]; ai: "on" | "locked" | "off" }) {
  const router = useRouter();
  const [edit, setEdit] = useState(!y.c);
  const [years, setYears] = useState<number>(y.c?.years ?? 1);
  const [dream, setDream] = useState(y.c?.dream_id ?? dreams[0]?.id ?? "");
  const [fresh, setFresh] = useState(false);
  const [aiPlan, setAiPlan] = useState<YearAi | null>(y.ai);
  const [aiBusy, setAiBusy] = useState(false);
  const [pending, start] = useTransition();
  const save = (n: number) =>
    start(async () => {
      const r = await setYearChallenge(n, dream);
      if (!r.ok) return toast(r.error ?? "Gagal.", "error");
      toast(n ? (y.c ? "Perubahan disimpan." : "Tantangan dimulai. Bismillah! 💪") : "Tantangan dihentikan.");
      if (n) {
        setEdit(false);
        setFresh(true);
        if (dream !== y.c?.dream_id) setAiPlan(null);
      }
      router.refresh();
    });
  const askAi = async () => {
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/tantangan", { method: "POST" });
      const j = (await res.json()) as { ai?: YearAi; error?: string };
      if (!res.ok || !j.ai) toast(j.error ?? "Saran AI belum berhasil dibuat.", "error");
      else setAiPlan(j.ai);
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setAiBusy(false);
  };

  if (!dreams.length)
    return (
      <section id="tahunan" className="card p-5">
        <h2 className="font-bold text-heading">💎 Wujudkan mimpi</h2>
        <p className="mt-1 text-sm text-muted">Tulis satu mimpi dulu, lalu tantang diri Anda mewujudkannya dalam 1, 3, atau 5 tahun.</p>
        <Link href="/goals" className="mt-3 inline-block text-sm font-semibold text-brand">Tulis mimpi ›</Link>
      </section>
    );

  return (
    <section id="tahunan" className="card p-5">
      <h2 className="font-bold text-heading">💎 Wujudkan mimpi</h2>
      {!edit && y.view && y.c ? (
        <>
          <p className="mt-1 text-sm text-ink">
            <b>{y.dream?.title ?? "Mimpi"}</b> dalam {y.view.years} tahun · <b className="text-brand">Tahun ke-{y.view.yearNo}</b>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-muted">Waktu</span>
                <b className="text-heading">{y.view.timePct}%</b>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                <div className="h-full rounded-full bg-gold" style={{ width: `${y.view.timePct}%` }} />
              </div>
              <p className="mt-0.5 text-[10px] text-muted">sisa {y.view.daysLeft} hari</p>
            </div>
            <div>
              <div className="flex justify-between">
                <span className="text-muted">Mimpi</span>
                <b className={y.dream?.achieved ? "text-success" : "text-heading"}>{y.dream?.achieved ? "Tercapai 🎉" : `${y.dream?.pct ?? 0}%`}</b>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                <div className="h-full rounded-full bg-brand" style={{ width: `${y.dream?.pct ?? 0}%` }} />
              </div>
              <p className="mt-0.5 text-[10px] text-muted">selesai {tgl(y.view.end)}</p>
            </div>
          </div>

          <div className="mt-4">
            <p className="px-1 text-xs font-bold tracking-wide text-muted uppercase">{fresh ? "👇 Mulai dari sini" : "Yang perlu dilakukan"}</p>
            <div className="mt-1 -mx-2">
              <Short key={fresh ? "f" : "n"} items={y.plan} open={fresh} more="Lihat semua" render={(p, i) => <PlanRow key={p.title} p={p} first={i === 0 && fresh} />} />
            </div>
          </div>

          {ai === "on" && (
            <div className="mt-3 rounded-2xl border border-gold/50 bg-gold-soft/30 p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-heading">
                <Sparkles className="h-3.5 w-3.5 text-gold" /> Saran Pro AI untukmu
              </p>
              {aiPlan ? (
                <>
                  <p className="mt-1 text-xs text-ink">{aiPlan.ringkasan}</p>
                  <ul className="mt-2 space-y-1.5">
                    <Short
                      items={aiPlan.langkah}
                      more="Lihat semua saran"
                      render={(l, i) => (
                        <li key={i} className="rounded-xl bg-white/80 px-3 py-2 text-xs">
                          <b className="text-heading">{l.judul}</b> <span className="text-[10px] font-semibold text-gold">· {l.kapan}</span>
                          <span className="block text-muted">{l.alasan}</span>
                        </li>
                      )}
                    />
                  </ul>
                  <button type="button" disabled={aiBusy} onClick={askAi} className="mt-2 text-[11px] font-semibold text-brand disabled:opacity-50">
                    {aiBusy ? "Menyusun…" : "Perbarui saran (pakai kredit AI)"}
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-1 text-xs text-muted">AI membaca karakter, keuangan, dan kondisimu saat ini, lalu menyusun langkah khusus untukmu.</p>
                  <button type="button" disabled={aiBusy} onClick={askAi} className="mt-2 rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                    {aiBusy ? "Menyusun saran…" : "✨ Buat saran AI"}
                  </button>
                </>
              )}
            </div>
          )}
          {ai === "locked" && (
            <Link href="/fitur-plus" className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-gold/60 px-3 py-2 text-xs text-heading">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-gold" />
              <span className="flex-1">Saran langkah pribadi dari AI</span>
              <b className="text-brand">Pro AI ›</b>
            </Link>
          )}

          <div className="mt-3 flex flex-wrap gap-1.5">
            {y.view.marks.map((m) => (
              <span key={m.year} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${m.passed ? "bg-success/15 text-success" : "bg-paper text-muted"}`}>
                {m.passed ? "✓" : "○"} Tahun {m.year} · {tgl(m.date)}
              </span>
            ))}
          </div>
          <button type="button" onClick={() => setEdit(true)} className="mt-2 text-xs font-semibold text-brand">Ubah tantangan</button>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Pilih satu mimpi dan berapa lama Anda menantang diri mewujudkannya. Setelah mulai, langkah-langkahnya langsung muncul.</p>
          <select value={dream} onChange={(e) => setDream(e.target.value)} className="input mt-3 text-sm" aria-label="Pilih mimpi">
            {dreams.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {YEAR_OPTIONS.map((o) => (
              <button key={o.years} type="button" onClick={() => setYears(o.years)} className={`rounded-xl border p-2 text-left text-xs ${years === o.years ? "border-brand bg-brand/5" : "border-line"}`}>
                <b className="block text-heading">{o.label}</b>
                <span className="text-muted">{o.note}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button type="button" disabled={pending || !y.ready} onClick={() => save(years)} className="btn-primary px-4 py-2 text-sm disabled:opacity-50">
              {pending ? "Menyiapkan…" : y.c ? "Simpan perubahan" : "Mulai tantangan"}
            </button>
            {y.c && (
              <>
                <button type="button" onClick={() => setEdit(false)} className="text-xs text-muted">Batal</button>
                <button type="button" disabled={pending} onClick={async () => (await askConfirm("Yakin hentikan tantangan ini? Mimpi dan tabungannya tetap tersimpan.", "Hentikan")) && save(0)} className="text-xs font-semibold text-danger">Hentikan</button>
              </>
            )}
          </div>
          {!y.ready && <p className="mt-2 text-[11px] text-muted">Aktif setelah admin menjalankan SQL 089.</p>}
        </>
      )}
    </section>
  );
}
