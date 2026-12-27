"use client";

import { Info } from "@/components/info";
import type { HajatCtx } from "@/lib/amalanku-server";
import { DiaryIkhtiar } from "./ikhtiar";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarPlus, Download, Loader2, Pencil, Pin, PinOff, ScanText, Share2, Trash2, Users } from "lucide-react";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { diaryWhen, moodOf, type DiaryEntry } from "@/lib/diary";
import type { JournalPage } from "@/lib/jurnal";
import { deleteDiaryEntry, diaryToPlan, getKreatifPage, pinDiaryEntry, setKreatifText, type DiaryResult } from "@/app/actions/diary";
import { postMoment, uploadTlPhoto } from "@/app/actions/linimasa";
import { postImageToKomunitas } from "@/app/actions/community";
import { pageBlob } from "./jurnal-render";
import { KreatifView } from "./kreatif-editor";

const PlusTag = () => <span className="rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-heading">PLUS</span>;
const ProTag = () => <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-brand">PRO AI</span>;

const CIRCLES = [
  { key: "umum", label: "Semua member" },
  { key: "survive", label: "Survive" },
  { key: "sustain", label: "Sustain" },
  { key: "scale", label: "Scale Up" },
  { key: "spread", label: "Spread Up" },
];

/** Halaman Kreatif yang sudah disimpan: lihat, unduh, bagikan, baca tulisan (Pro AI). */
export function KreatifReader({ e, ikhtiar, full, pro, ai, onBack, onEdit, onDeleted, onPage }: { ikhtiar?: HajatCtx; e: DiaryEntry; full: boolean; pro: boolean; ai: boolean; onBack: () => void; onEdit: (page: JournalPage) => void; onDeleted: () => void; onPage?: (p: JournalPage) => void }) {
  const router = useRouter();
  const [page, setPage] = useState<JournalPage | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [share, setShare] = useState<null | "linimasa" | "komunitas">(null);
  const [caption, setCaption] = useState("");
  const [circle, setCircle] = useState("umum");
  const [read, setRead] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const mood = moodOf(e.mood);
  const hasText = !!e.body && !e.body.startsWith("🎨");

  useEffect(() => {
    let live = true;
    getKreatifPage(e.id).then((r) => {
      if (!live) return;
      if (r.page) setPage(r.page), onPage?.(r.page);
      else setErr(r.error ?? "Halaman tidak terbaca.");
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.id, e.updated_at]);

  const run = (fn: () => Promise<DiaryResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast(r.error ?? "Gagal.", "error");
      if (r.info) toast(r.info);
      after?.();
      router.refresh();
    });

  const download = async () => {
    if (!page) return;
    setBusy(true);
    try {
      const b = await pageBlob(page, e.paper, { watermark: !full });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `jurnal-eclub-${e.entry_at.slice(0, 10)}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      toast("Gambar belum bisa dibuat. Coba lagi.", "error");
    }
    setBusy(false);
  };

  const doShare = async () => {
    if (!page || !share) return;
    setBusy(true);
    try {
      const b = await pageBlob(page, e.paper);
      const fd = new FormData();
      fd.append("file", new File([b], "jurnal.jpg", { type: "image/jpeg" }));
      if (share === "linimasa") {
        const up = await uploadTlPhoto(fd);
        if (!up.path) throw new Error(up.error ?? "Gagal mengunggah.");
        const r = await postMoment({ kind: "photo", body: caption.trim() || (e.title ?? ""), photo_path: up.path, visibility: "friends" });
        if (!r.ok) throw new Error(r.error ?? "Gagal membagikan.");
        toast("Dibagikan ke Linimasa teman dekat. Catatan aslinya tetap di Diary.");
      } else {
        fd.append("body", caption.trim() || e.title || "🎨 Halaman jurnal saya");
        fd.append("circle", circle);
        const r = await postImageToKomunitas(fd);
        if (!r.ok) throw new Error(r.error ?? "Gagal membagikan.");
        toast("Dibagikan ke Komunitas. Catatan aslinya tetap di Diary.");
      }
      setShare(null);
      setCaption("");
    } catch (x) {
      toast(x instanceof Error ? x.message : "Gagal membagikan.", "error");
    }
    setBusy(false);
  };

  const readHandwriting = async () => {
    if (!page) return;
    setBusy(true);
    try {
      const b = await pageBlob(page, e.paper, { scale: 1.2, quality: 0.85 });
      const data = await new Promise<string>((res) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result));
        fr.readAsDataURL(b);
      });
      const r = await fetch("/api/diary/kreatif-ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "baca", image: data }) }).then((x) => x.json());
      if (r.error) toast(r.error, "error");
      else if (!String(r.text ?? "").trim()) toast("Tidak ada tulisan yang terbaca di halaman ini.");
      else setRead(String(r.text));
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setBusy(false);
  };

  const askShare = (k: "linimasa" | "komunitas") => {
    if (!full) return toast(`Membagikan ke ${k === "linimasa" ? "Linimasa" : "Komunitas"} khusus member Plus.`, "error");
    setShare(share === k ? null : k);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ArrowLeft className="h-4 w-4" /> Semua catatan
      </button>
      <div>
        <p className="text-xs text-muted">
          {diaryWhen(e.entry_at)} {mood && `· ${mood.emoji} ${mood.label}`} · 🎨 Halaman kreatif
        </p>
        {e.title && <h2 className="text-lg font-bold text-heading">{e.title}</h2>}
      </div>
      {page ? (
        <KreatifView page={page} paper={e.paper} />
      ) : err ? (
        <div className="card p-6 text-center text-sm text-muted">{err}</div>
      ) : (
        <div className="card grid h-64 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted" />
        </div>
      )}
      {page && page.els.length === 0 && <p className="text-center text-xs text-muted">Gambar halaman ini tidak ikut tersimpan (misalnya dari pemulihan backup). Tulisannya tetap ada di bawah.</p>}

      {hasText && (
        <details className="card p-4 text-sm">
          <summary className="cursor-pointer font-semibold text-heading">Tulisan di halaman ini</summary>
          <p className="mt-2 whitespace-pre-wrap text-ink">{e.body}</p>
        </details>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button type="button" disabled={!page} onClick={() => page && onEdit(page)} className="btn-ghost">
          <Pencil className="h-4 w-4" /> Ubah
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (await askConfirm("Yakin hapus halaman ini? Tidak bisa dikembalikan.", "Hapus")) run(() => deleteDiaryEntry(e.id), onDeleted);
          }}
          className="btn-ghost text-danger"
        >
          <Trash2 className="h-4 w-4" /> Hapus
        </button>
        <button type="button" disabled={pending} onClick={() => (full ? run(() => pinDiaryEntry(e.id)) : toast("Sematkan catatan khusus member Plus.", "error"))} className="btn-ghost">
          {e.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />} {e.pinned ? "Lepas" : "Sematkan"} {!full && <PlusTag />}
        </button>
        <button type="button" disabled={!page || busy} onClick={download} className="btn-ghost">
          {busy && !share ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Unduh gambar
        </button>
      </div>
      {!full && <p className="-mt-2 text-center text-[11px] text-muted">Akun Gratis: gambar unduhan memakai tanda kecil “dibuat di EClub”. Plus tanpa tanda.</p>}

      {ikhtiar && <DiaryIkhtiar e={e} ctx={ikhtiar} />}

      <section className="card p-4">
        <h3 className="text-sm font-bold text-heading">Pamerkan atau lanjutkan<Info>Halaman ini tetap rahasia di Diary. Yang dibagikan hanya salinan gambarnya, dan hanya bila Anda menekan Bagikan.</Info></h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => askShare("linimasa")} className={`btn-ghost justify-start ${share === "linimasa" ? "border-brand text-brand" : ""}`}>
            <Share2 className="h-4 w-4 text-gold" /> Bagikan ke Linimasa (teman dekat) {!full && <PlusTag />}
          </button>
          <button type="button" onClick={() => askShare("komunitas")} className={`btn-ghost justify-start ${share === "komunitas" ? "border-brand text-brand" : ""}`}>
            <Users className="h-4 w-4 text-gold" /> Bagikan ke Komunitas (semua member) {!full && <PlusTag />}
          </button>
          {hasText && (
            <button type="button" onClick={() => setPlan(plan === null ? (e.body.split("\n").find((l) => l.trim()) ?? "").slice(0, 160) : null)} className="btn-ghost justify-start">
              <CalendarPlus className="h-4 w-4 text-gold" /> Jadikan rencana besok
            </button>
          )}
          {ai &&
            (pro ? (
              <button type="button" disabled={!page || busy} onClick={readHandwriting} className="btn-ghost justify-start">
                {busy && !share ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4 text-brand" />} AI baca tulisan tangan (1 kredit)
              </button>
            ) : (
              <Link href="/beli/pro" className="btn-ghost justify-start">
                <ScanText className="h-4 w-4 text-brand" /> AI baca tulisan tangan <ProTag />
              </Link>
            ))}
        </div>

        {share && (
          <div className="mt-3 space-y-2 rounded-xl bg-paper p-3">
            <input value={caption} onChange={(ev) => setCaption(ev.target.value)} maxLength={500} placeholder="Tulis keterangan (boleh kosong)" className="input text-sm" />
            {share === "komunitas" && (
              <select value={circle} onChange={(ev) => setCircle(ev.target.value)} className="input text-sm" aria-label="Circle">
                {CIRCLES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
            <button type="button" disabled={busy} onClick={doShare} className="btn-primary w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Bagikan ke {share === "linimasa" ? "Linimasa" : "Komunitas"}
            </button>
          </div>
        )}

        {plan !== null && (
          <div className="mt-3 flex gap-2">
            <input className="input" value={plan} maxLength={160} onChange={(ev) => setPlan(ev.target.value)} placeholder="Rencana untuk besok" />
            <button type="button" disabled={pending || !plan.trim()} onClick={() => run(() => diaryToPlan(plan), () => setPlan(null))} className="btn-primary shrink-0">
              Simpan
            </button>
          </div>
        )}

        {read !== null && (
          <div className="mt-3 space-y-2 rounded-xl bg-brand/5 p-3">
            <p className="text-xs font-semibold text-brand">Hasil baca AI (boleh dirapikan dulu)</p>
            <textarea value={read} onChange={(ev) => setRead(ev.target.value)} rows={6} className="input text-sm" />
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending || !read.trim()} onClick={() => run(() => setKreatifText(e.id, read), () => setRead(null))} className="btn-primary text-sm">
                Simpan supaya bisa dicari
              </button>
              <button type="button" onClick={() => (setPlan((read.split("\n").find((l) => l.trim()) ?? "").slice(0, 160)), setRead(null))} className="btn-ghost text-sm">
                <CalendarPlus className="h-4 w-4" /> Jadikan rencana
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
