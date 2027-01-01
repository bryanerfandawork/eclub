"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import Link from "next/link";
import { ChevronLeft, HelpCircle, Lightbulb, PencilLine, Plus, X } from "lucide-react";
import { createDream } from "@/app/actions/dreams";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { DREAM_CATEGORIES } from "@/lib/types";
import { monthsUntil, rupiah } from "@/lib/format";
import { HELP } from "@/lib/income";
import { DreamScene } from "@/components/dreams/scene";
import { sceneOf } from "@/lib/dream-scene";
import { dreamTemplates, FINDER, findDreams, STEP_IDEAS, type DreamTemplate } from "@/lib/dream-templates";

const endOf = (t: DreamTemplate) => {
  const d = new Date();
  if (t.days) d.setDate(d.getDate() + t.days);
  else d.setFullYear(d.getFullYear() + t.years);
  return d.toISOString().slice(0, 10);
};

/**
 * Menulis mimpi dalam 2 tahap (Ridha, 21 Des 2026):
 * 1. Pilih contoh mimpi (atau tulis sendiri).
 * 2. Formulir pendek yang sudah terisi: judul, alasan, 3 langkah kecil siap pakai. Dana & tanggal boleh nanti.
 */
export function DreamForm({ faith, help = false, pick }: { faith: string | null; /** Contoh yang sudah dipilih di Hari ini. */ pick?: string; /** Langsung buka 3 pertanyaan untuk yang belum tahu mimpinya. */ help?: boolean }) {
  const [state, action] = useActionState(createDream, undefined);
  const [tpl, setTpl] = useState<DreamTemplate | "own" | null>(() => dreamTemplates(faith).find((t) => t.key === pick) ?? null);

  const [finding, setFinding] = useState(help);

  if (!tpl && finding) return <DreamFinder faith={faith} onPick={setTpl} onBack={() => setFinding(false)} />;
  if (!tpl) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-gold/40 bg-gold-soft/60 p-4 text-sm text-ink">
          <b className="text-heading">Sudah terbayang?</b> Pilih contoh yang paling dekat dengan keinginan Anda. Semua isinya bisa diubah. Langkah kecilnya juga sudah kami siapkan.
        </div>
        <button type="button" data-no-busy onClick={() => setFinding(true)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-4 text-left text-sm hover:border-gold">
          <span className="text-2xl" aria-hidden>🧭</span>
          <span className="min-w-0 flex-1"><b className="block text-heading">Belum tahu mimpinya?</b><span className="text-muted">Jawab 3 pertanyaan, EClub menyarankan 3 mimpi.</span></span>
          <span className="shrink-0 font-semibold text-brand">Bantu saya ›</span>
        </button>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {dreamTemplates(faith).map((t) => (
            <button key={t.key} type="button" onClick={() => setTpl(t)} className="card flex flex-col overflow-hidden p-0 text-left transition hover:border-gold hover:shadow-soft">
              <DreamScene scene={sceneOf(t)} glow={80} still className="block h-24 w-full" />
              <span className="block px-3.5 pt-2.5 text-sm leading-snug font-semibold text-heading">{t.title}</span>
              <span className="block px-3.5 pt-0.5 pb-3 text-[11px] text-muted">{t.category}</span>
            </button>
          ))}
          <button type="button" onClick={() => setTpl("own")} className="flex flex-col items-start gap-1.5 rounded-2xl border-2 border-dashed border-brand/30 bg-white p-4 text-left transition hover:border-brand">
            <PencilLine className="h-6 w-6 text-brand" />
            <span className="text-sm font-semibold text-brand">Tulis mimpi sendiri</span>
          </button>
        </div>
      </div>
    );
  }

  const t = tpl === "own" ? null : tpl;
  return <DreamDetailsForm key={t?.key ?? "own"} t={t} action={action} state={state} back={() => setTpl(null)} />;
}

/** Untuk yang belum tahu mau ke mana: 3 ketukan, 3 saran. Tidak perlu mimpi yang sempurna untuk mulai. */
function DreamFinder({ faith, onPick, onBack }: { faith: string | null; onPick: (t: DreamTemplate | "own") => void; onBack: () => void }) {
  const [picks, setPicks] = useState<number[]>([]);
  const at = picks.length;
  const back = (
    <button type="button" data-no-busy onClick={() => (at ? setPicks((p) => p.slice(0, -1)) : onBack())} className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-muted hover:text-brand">
      <ChevronLeft className="h-4 w-4" /> {at ? "Kembali" : "Lihat semua contoh"}
    </button>
  );
  if (at < FINDER.length) {
    const answers: readonly { l: string; faith?: boolean }[] = FINDER[at].a;
    return (
      <div className="card mx-auto max-w-xl p-5 lg:p-7">
        {back}
        <p className="mt-1 text-xs text-muted">Pertanyaan {at + 1} dari {FINDER.length}</p>
        <h2 className="mt-1 text-lg font-bold text-heading">{FINDER[at].q}</h2>
        <div className="mt-4 space-y-2">
          {answers.map((x, i) => (x.faith && faith === "umum" ? null : (
            <button key={x.l} type="button" data-no-busy onClick={() => setPicks((p) => [...p, i])} className="block min-h-12 w-full rounded-2xl border border-line px-4 py-3 text-left text-[15px] font-semibold text-heading hover:border-brand">{x.l}</button>
          )))}
        </div>
      </div>
    );
  }
  return (
    <div className="card mx-auto max-w-xl p-5 lg:p-7">
      {back}
      <h2 className="mt-1 text-lg font-bold text-heading">Mungkin salah satu dari ini</h2>
      <p className="mt-1 text-sm text-muted">Tidak harus sempurna. Mulai dari yang paling menarik, nanti boleh diganti.</p>
      <div className="mt-4 space-y-2">
        {findDreams(faith, picks).map((t) => (
          <button key={t.key} type="button" data-no-busy onClick={() => onPick(t)} className="flex w-full items-start gap-3 rounded-2xl border border-line p-4 text-left hover:border-brand">
            <span className="text-2xl" aria-hidden>{t.emoji}</span>
            <span className="min-w-0 flex-1">
              <b className="block text-heading">{t.title}</b>
              <span className="block text-sm text-muted">{t.why}</span>
              <span className="mt-1 block text-xs font-semibold text-brand">Langkah pertama: {t.steps[0]}</span>
            </span>
          </button>
        ))}
      </div>
      <button type="button" data-no-busy onClick={() => onPick("own")} className="mt-3 min-h-10 text-sm font-semibold text-brand">Tulis sendiri saja</button>
    </div>
  );
}

function DreamDetailsForm({ t, action, state, back }: { t: DreamTemplate | null; action: (f: FormData) => void; state: Parameters<typeof FormMessage>[0]["state"]; back: () => void }) {
  const [category, setCategory] = useState<string>(t?.category ?? DREAM_CATEGORIES[0]);
  const [title, setTitle] = useState(t?.title ?? "");
  const [steps, setSteps] = useState<string[]>(t?.steps ?? ["", "", ""]);
  const [target, setTarget] = useState(t?.amount ?? 0);
  const [saved, setSaved] = useState(0);
  const [date, setDate] = useState(t && (t.amount || t.days) ? endOf(t) : "");
  const [showMoney, setShowMoney] = useState(!!t?.amount);
  const months = monthsUntil(date || null);
  const perMonth = target && months ? Math.ceil(Math.max(0, target - saved) / months) : 0;
  const ideas = (STEP_IDEAS[category] ?? STEP_IDEAS.Lainnya).filter((x) => !steps.includes(x));
  const setStep = (i: number, v: string) => setSteps((s) => s.map((x, k) => (k === i ? v : x)));
  const addIdea = (v: string) =>
    setSteps((s) => {
      const empty = s.findIndex((x) => !x.trim());
      if (empty >= 0) return s.map((x, k) => (k === empty ? v : x));
      return s.length < 5 ? [...s, v] : s;
    });

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-5">
      <div className="card space-y-5 p-5 lg:col-span-3 lg:p-7">
        <button type="button" onClick={back} className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand">
          <ChevronLeft className="h-4 w-4" /> Pilih contoh lain
        </button>
        <div className="overflow-hidden rounded-2xl">
          {/* Ikut berganti saat judulnya ditulis. Foto sendiri bisa dipasang setelah disimpan. */}
          <DreamScene scene={sceneOf({ title, category })} glow={65} className="block h-40 w-full sm:h-52" />
        </div>
        <div>
          <label className="label" htmlFor="title">Mimpi Anda</label>
          <input id="title" name="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Membuka usaha katering sehat" maxLength={120} required autoFocus={!t} />
          {t && <p className="mt-1 text-xs text-muted">Boleh diubah supaya lebih pas, misal tambahkan nama atau tempat.</p>}
        </div>
        {/* Dari contoh: kategorinya sudah pas, jadi cukup dilipat. */}
        <details open={!t}>
          <summary className="label cursor-pointer list-none [&::-webkit-details-marker]:hidden">Kategori{t && <span className="font-normal text-muted">: {category} · ubah</span>}</summary>
          <div className="flex flex-wrap gap-2">
            {DREAM_CATEGORIES.map((c) => (
              <label key={c} className="cursor-pointer">
                <input type="radio" name="category" value={c} checked={category === c} onChange={() => setCategory(c)} className="peer sr-only" />
                <span className="inline-block rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white">{c}</span>
              </label>
            ))}
          </div>
        </details>
        <div>
          <label className="label" htmlFor="why">
            Kenapa ini penting? <span className="font-normal text-muted">(boleh dilewati)</span>
          </label>
          <textarea id="why" name="why" rows={2} className="input resize-none" defaultValue={t?.why ?? ""} placeholder="Alasan yang kuat membuat Anda tetap bergerak saat sulit." />
        </div>

        <div className="rounded-2xl border border-line bg-paper/60 p-4">
          <p className="label mb-0">Langkah kecil pertama</p>
          <p className="mb-3 text-xs leading-relaxed text-muted">
            Inilah <b>rencana aksi</b> Anda: hal kecil yang bisa dikerjakan minggu ini. Langkah ini otomatis muncul di Peta Mimpi dan bisa dijadikan rencana di Hari ini. Hapus atau ganti sesuka Anda.
          </p>
          <div className="space-y-2">
            {steps.map((v, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">{i + 1}</span>
                <input name="steps" className="input py-2" value={v} onChange={(e) => setStep(i, e.target.value)} maxLength={160} placeholder="Tulis langkah kecil (boleh kosong)" />
                <button type="button" onClick={() => setSteps((s) => (s.length > 1 ? s.filter((_, k) => k !== i) : [""]))} className="shrink-0 rounded-full p-1 text-muted hover:text-danger" aria-label="Hapus langkah">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {ideas.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-semibold text-muted">Ide langkah, ketuk untuk menambah:</p>
              <div className="flex flex-wrap gap-1.5">
                {ideas.map((x) => (
                  <button key={x} type="button" onClick={() => addIdea(x)} className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-xs text-ink hover:border-brand/40">
                    <Plus className="h-3 w-3" /> {x}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {!showMoney ? (
          <button type="button" onClick={() => setShowMoney(true)} className="w-full rounded-2xl border border-dashed border-line p-4 text-left text-sm hover:border-brand/40">
            <b className="text-heading">+ Butuh dana? Isi perkiraan & tanggal</b>
            <span className="mt-0.5 block text-xs text-muted">Boleh dilewati sekarang. EClub akan menghitung berapa yang perlu disisihkan per bulan.</span>
          </button>
        ) : (
          <div className="rounded-2xl border border-line bg-paper/60 p-4">
            <label className="label" htmlFor="target_amount">
              Perkiraan dana <span className="font-normal text-muted">(boleh dikosongkan)</span>
            </label>
            <p className="-mt-1 mb-2 text-xs leading-relaxed text-muted">{t?.amount ? "Angka contoh ini hanya perkiraan kasar. Ubah sesuai kebutuhan Anda." : "Tidak perlu persis, perkiraan dari harga saat ini sudah cukup."}</p>
            <MoneyInput id="target_amount" name="target_amount" defaultValue={t?.amount} placeholder="Misal: 50.000.000" onValue={setTarget} />
            <details className="group mt-2 text-xs leading-relaxed text-ink">
              <summary className="cursor-pointer list-none font-semibold text-brand [&::-webkit-details-marker]:hidden">
                <HelpCircle className="mr-1 inline h-3.5 w-3.5" /> Cara cepat menentukan angkanya
              </summary>
              <ul className="mt-2 space-y-1.5 pl-1">
                <li>🏠 <b>Barang / rumah / kendaraan:</b> cek harga sekarang, ambil rata-rata 3 pilihan.</li>
                <li>🎓 <b>Biaya rutin (sekolah, umroh, liburan):</b> biaya per tahun × jumlah tahun.</li>
                <li>🏪 <b>Usaha:</b> modal awal (alat, tempat, stok) + biaya jalan 3 bulan pertama.</li>
                <li>📈 <b>Lebih dari 2 tahun lagi:</b> tambahkan sekitar 5% per tahun untuk kenaikan harga.</li>
              </ul>
              <Link href={`/artikel/${HELP.dana.slug}`} target="_blank" className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                Baca panduan lengkap menentukan dana →
              </Link>
            </details>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Sudah terkumpul <span className="font-normal text-muted">(boleh 0)</span></label>
                <MoneyInput name="saved_amount" placeholder="0" onValue={setSaved} />
              </div>
              <div>
                <label className="label" htmlFor="target_date">Target tercapai</label>
                <input id="target_date" name="target_date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
          </div>
        )}
        <FormMessage state={state} />
        <SubmitButton className="btn-primary w-full sm:w-auto">Simpan mimpi</SubmitButton>
      </div>

      <aside className="space-y-4 lg:col-span-2">
        <div className="rounded-2xl bg-brand p-6 text-white shadow-lift lg:sticky lg:top-10">
          <p className="eyebrow">Kalkulator mimpi</p>
          <p className="mt-3 text-sm text-white/70">Perlu disisihkan setiap bulan</p>
          <p className="mt-1 text-3xl font-bold">{perMonth ? rupiah(perMonth) : "–"}</p>
          <p className="mt-3 text-xs leading-relaxed text-white/60">{perMonth ? `Selama ${months} bulan untuk mencapai ${rupiah(target)}.` : "Isi perkiraan dana dan tanggal untuk melihat hitungannya. Boleh nanti."}</p>
          <div className="mt-5 flex gap-3 rounded-xl bg-white/8 p-4">
            <Lightbulb className="h-5 w-5 shrink-0 text-gold" />
            <p className="text-xs leading-relaxed text-white/80">
              Setelah disimpan, mimpi ini jadi <b>Peta Mimpi</b> di Taman Tumbuh. Langkah kecilnya bisa dijadikan rencana di <b>Hari ini</b>, dan tabungannya bisa ditandai di <b>Keuangan</b>.
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}
