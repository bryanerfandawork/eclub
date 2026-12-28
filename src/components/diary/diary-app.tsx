"use client";

import { Info } from "@/components/info";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookHeart, Brush, CalendarPlus, HandHeart, History, Lock, LockOpen, MessageCircleHeart, Pencil, Pin, PinOff, Plus, Search, Settings, Share2, Sparkles, Trash2, Wand2 } from "lucide-react";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { MOODS, PAPERS, diaryWhen, fromLocalInput, moodOf, paperOf, toLocalInput, type DiaryEntry, type DiaryStatus } from "@/lib/diary";
import type { JournalPage } from "@/lib/jurnal";
import type { HajatCtx } from "@/lib/amalanku-server";
import { DiaryIkhtiar } from "./ikhtiar";
import { KreatifEditor } from "./kreatif-editor";
import { useBackLayer } from "@/lib/back-layer";
import { KreatifReader } from "./kreatif-reader";
import { deleteDiaryEntry, diaryToLinimasa, diaryToPlan, diaryToSyukur, lockDiary, pinDiaryEntry, removeDiaryPin, saveDiaryEntry, setDiaryPaper, setDiaryPin, unlockDiary, type DiaryResult } from "@/app/actions/diary";

type Props = {
  /** Agama dan isi Amalanku, untuk saran yang dihitung di HP. */
  ikhtiar: HajatCtx;
  status: DiaryStatus;
  entries: DiaryEntry[];
  flashback: (DiaryEntry & { ago: string })[];
  full: boolean;
  pro: boolean;
  ai: boolean;
  limit: number | null;
  used: number;
  kLimit: number | null;
  kUsed: number;
};

type View = { kind: "list" } | { kind: "read"; id: string } | { kind: "edit"; id: string | null } | { kind: "kreatif"; id: string | null; page?: JournalPage } | { kind: "settings" };

const PlusTag = () => <span className="rounded-full bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-heading">PLUS</span>;
const ProTag = () => <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-brand">PRO AI</span>;

export function DiaryApp(p: Props) {
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: "list" });
  const [q, setQ] = useState("");
  const [busy, start] = useTransition();

  // Kembali dari halaman baca atau pengaturan = ke daftar. Editor punya penjaganya sendiri.
  useBackLayer(view.kind === "read" || view.kind === "settings", () => setView({ kind: "list" }));

  // Kunci otomatis saat waktu terbuka (15 menit) habis.
  useEffect(() => {
    if (!p.status.hasPin || !p.status.open || !p.status.until) return;
    const ms = new Date(p.status.until).getTime() - Date.now();
    const t = setTimeout(() => router.refresh(), Math.max(1000, ms + 500));
    return () => clearTimeout(t);
  }, [p.status, router]);

  const run = (fn: () => Promise<DiaryResult>, after?: (r: DiaryResult) => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast(r.error ?? "Gagal.", "error");
      else {
        if (r.info) toast(r.info);
        after?.(r);
        router.refresh();
      }
    });

  if (p.status.hasPin && !p.status.open) return <LockScreen status={p.status} />;

  const entry = view.kind === "read" || (view.kind === "edit" && view.id) ? p.entries.find((e) => e.id === (view as { id: string }).id) : undefined;

  if (view.kind === "kreatif") {
    const ke = view.id ? p.entries.find((e) => e.id === view.id) : undefined;
    return <KreatifEditor islam={p.ikhtiar.chosen && p.ikhtiar.faith === "islam"} key={view.id ?? "new"} entry={ke} initial={view.page} defPaper={p.status.paper} full={p.full} pro={p.pro} ai={p.ai} onClose={() => setView(ke ? { kind: "read", id: ke.id } : { kind: "list" })} onSaved={(id) => setView({ kind: "read", id })} />;
  }
  if (view.kind === "edit") return <Editor key={view.id ?? "new"} entry={entry} defPaper={p.status.paper} full={p.full} onClose={() => setView(entry ? { kind: "read", id: entry.id } : { kind: "list" })} onSaved={(id) => setView({ kind: "read", id })} />;
  if (view.kind === "settings") return <SettingsPanel status={p.status} full={p.full} onBack={() => setView({ kind: "list" })} />;
  if (view.kind === "read" && entry?.kind === "kreatif") {
    return <KreatifReader key={entry.id} e={entry} ikhtiar={p.ikhtiar} full={p.full} pro={p.pro} ai={p.ai} onBack={() => setView({ kind: "list" })} onEdit={(page) => setView({ kind: "kreatif", id: entry.id, page })} onDeleted={() => setView({ kind: "list" })} />;
  }
  if (view.kind === "read" && entry) {
    return <Reader e={entry} ikhtiar={p.ikhtiar} full={p.full} pro={p.pro} ai={p.ai} busy={busy} run={run} onBack={() => setView({ kind: "list" })} onEdit={() => setView({ kind: "edit", id: entry.id })} onDeleted={() => setView({ kind: "list" })} />;
  }

  const atLimit = p.limit !== null && p.used >= p.limit;
  const kAtLimit = p.kLimit !== null && p.kUsed >= p.kLimit;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => (atLimit ? toast(`Batas ${p.limit} catatan bulan ini sudah tercapai. Buka Plus untuk menulis tanpa batas.`, "error") : setView({ kind: "edit", id: null }))} className="btn-primary flex-1 sm:flex-none">
          <Plus className="h-4 w-4" /> Tulis catatan
        </button>
        <button type="button" onClick={() => (kAtLimit ? toast(`Batas ${p.kLimit} Halaman Kreatif bulan ini sudah tercapai. Buka Plus untuk tanpa batas.`, "error") : setView({ kind: "kreatif", id: null }))} className="btn-ghost flex-1 border-gold sm:flex-none">
          <Brush className="h-4 w-4 text-gold" /> Halaman kreatif
        </button>
        {p.status.hasPin ? (
          <button type="button" disabled={busy} onClick={() => run(() => lockDiary())} className="btn-ghost" title="Kunci sekarang">
            <Lock className="h-4 w-4" /> Kunci
          </button>
        ) : null}
        <button type="button" onClick={() => setView({ kind: "settings" })} className="btn-ghost" aria-label="Pengaturan Diary">
          <Settings className="h-4 w-4" />
        </button>
      </div>

      {!p.status.hasPin && (
        <button type="button" onClick={() => setView({ kind: "settings" })} className="card flex w-full items-center gap-3 p-4 text-left hover:shadow-lift">
          <LockOpen className="h-5 w-5 shrink-0 text-gold" />
          <span className="text-sm">
            <span className="block font-semibold text-heading">Kunci Diary dengan PIN</span>
            <span className="block text-muted">Supaya isinya tetap rahasia walau HP dipinjam orang lain.</span>
          </span>
        </button>
      )}

      {(p.limit !== null || p.kLimit !== null) && (
        <div className="card space-y-2.5 p-4 text-sm">
          {p.limit !== null && <Usage label="Catatan bulan ini" used={p.used} limit={p.limit} />}
          {p.kLimit !== null && <Usage label="Halaman kreatif bulan ini" used={p.kUsed} limit={p.kLimit} />}
          <Link href="/fitur-plus" className="inline-block text-xs font-semibold text-brand">
            Plus: tanpa batas, 7 desain kertas, semua alat gambar & stiker, cari, sematkan & Kilas Balik →
          </Link>
        </div>
      )}

      {p.full ? (
        p.flashback.length > 0 && (
          <section className="card p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-heading">
              <History className="h-4 w-4 text-gold" /> Kilas balik
            </h2>
            <ul className="mt-2 space-y-2">
              {p.flashback.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => setView({ kind: "read", id: e.id })} className="w-full rounded-xl bg-paper p-3 text-left text-sm hover:bg-line/40">
                    <span className="block text-xs font-semibold text-gold">{e.ago}</span>
                    <span className="line-clamp-2 text-ink">{e.title || e.body}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      ) : (
        <div className="card flex items-center gap-3 p-4 text-sm opacity-80">
          <History className="h-5 w-5 shrink-0 text-muted" />
          <span className="flex-1 text-muted">Kilas balik: baca lagi catatan seminggu, sebulan & setahun lalu.</span>
          <PlusTag />
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          className="input pl-9"
          placeholder={p.full ? "Cari catatan…" : "Cari catatan (khusus Plus)"}
          value={q}
          disabled={!p.full}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <EntryList entries={p.entries} q={q} onOpen={(id) => setView({ kind: "read", id })} />
    </div>
  );
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-muted">{label}</span>
        <span className="font-semibold text-heading">
          {used}/{limit}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (used / Math.max(1, limit)) * 100)}%` }} />
      </div>
    </div>
  );
}

function EntryList({ entries, q, onOpen }: { entries: DiaryEntry[]; q: string; onOpen: (id: string) => void }) {
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? entries.filter((e) => `${e.title ?? ""} ${e.body}`.toLowerCase().includes(s)) : entries;
  }, [entries, q]);
  if (!entries.length)
    return (
      <div className="card p-8 text-center">
        <BookHeart className="mx-auto h-10 w-10 text-gold" />
        <p className="mt-3 font-semibold text-heading">Belum ada catatan</p>
        <p className="mt-1 text-sm text-muted">Tulis apa saja: cerita hari ini, keluh kesah, atau hal yang mengganjal. Tidak ada yang menilai. Suka menggambar? Coba Halaman kreatif: coret, tempel stiker, dan hias sesukamu.</p>
      </div>
    );
  if (!list.length) return <p className="py-6 text-center text-sm text-muted">Tidak ada catatan yang cocok.</p>;
  return (
    <ul className="space-y-2.5">
      {list.map((e) => {
        const paper = paperOf(e.paper);
        const mood = moodOf(e.mood);
        return (
          <li key={e.id}>
            <button type="button" onClick={() => onOpen(e.id)} className="card flex w-full overflow-hidden text-left hover:shadow-lift">
              <span className="w-2 shrink-0" style={paper.style} />
              <span className="min-w-0 flex-1 p-3.5">
                <span className="flex items-center gap-1.5 text-xs text-muted">
                  {e.pinned && <Pin className="h-3 w-3 text-gold" />}
                  {diaryWhen(e.entry_at)}
                  {mood && <span title={mood.label}>{mood.emoji}</span>}
                </span>
                {e.title && <span className="mt-0.5 block truncate font-semibold text-heading">{e.title}</span>}
                {e.kind === "kreatif" ? (
                  <span className="mt-0.5 line-clamp-2 block text-sm text-ink">
                    <span className="font-semibold text-gold">🎨 Halaman kreatif</span>
                    {!e.body.startsWith("🎨") && ` · ${e.body}`}
                  </span>
                ) : (
                  <span className="mt-0.5 line-clamp-2 block text-sm text-ink">{e.body}</span>
                )}
              </span>
              {e.kind === "kreatif" && e.thumb && <img src={e.thumb} alt="" className="m-2 h-20 w-[57px] shrink-0 rounded-md border border-line object-cover" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function PaperView({ paper, children, className = "" }: { paper: string; children: React.ReactNode; className?: string }) {
  const pp = paperOf(paper);
  return (
    <div className={`rounded-2xl border border-line px-5 py-4 shadow-soft ${className}`} style={{ ...pp.style, color: pp.ink }}>
      {children}
    </div>
  );
}

function Reader({ e, ikhtiar, full, pro, ai, busy, run, onBack, onEdit, onDeleted }: { ikhtiar: HajatCtx; e: DiaryEntry; full: boolean; pro: boolean; ai: boolean; busy: boolean; run: (fn: () => Promise<DiaryResult>, after?: (r: DiaryResult) => void) => void; onBack: () => void; onEdit: () => void; onDeleted: () => void }) {
  const mood = moodOf(e.mood);
  const [plan, setPlan] = useState<string | null>(null);
  const firstLine = (e.title || e.body.split("\n").find((l) => l.trim()) || "").trim().slice(0, 160);
  const aiText = encodeURIComponent(`${e.title ? e.title + "\n" : ""}${e.body}`.slice(0, 480));
  const locked = (msg: string) => toast(msg, "error");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ArrowLeft className="h-4 w-4" /> Semua catatan
      </button>
      <PaperView paper={e.paper}>
        <p className="text-xs opacity-70" style={{ lineHeight: "inherit" }}>
          {diaryWhen(e.entry_at)} {mood && `· ${mood.emoji} ${mood.label}`}
        </p>
        {e.title && <h2 className="text-lg font-bold" style={{ lineHeight: "inherit" }}>{e.title}</h2>}
        <p className="whitespace-pre-wrap break-words text-[15px]">{e.body}</p>
      </PaperView>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button type="button" onClick={onEdit} className="btn-ghost">
          <Pencil className="h-4 w-4" /> Ubah
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (await askConfirm("Yakin hapus catatan ini? Tidak bisa dikembalikan.", "Hapus")) run(() => deleteDiaryEntry(e.id), onDeleted);
          }}
          className="btn-ghost text-danger"
        >
          <Trash2 className="h-4 w-4" /> Hapus
        </button>
        <button type="button" disabled={busy} onClick={() => (full ? run(() => pinDiaryEntry(e.id)) : locked("Sematkan catatan khusus member Plus."))} className="btn-ghost">
          {e.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />} {e.pinned ? "Lepas sematan" : "Sematkan"} {!full && <PlusTag />}
        </button>
      </div>

      <DiaryIkhtiar e={e} ctx={ikhtiar} />

      <section className="card p-4">
        <h3 className="text-sm font-bold text-heading">Lanjutkan dari catatan ini<Info>Catatan tetap rahasia. Hanya yang Anda pilih yang dipakai.</Info></h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => setPlan(plan === null ? firstLine : null)} className="btn-ghost justify-start">
            <CalendarPlus className="h-4 w-4 text-gold" /> Jadikan rencana besok
          </button>
          <button type="button" disabled={busy} onClick={() => (full ? run(() => diaryToSyukur(e.id)) : locked("Simpan ke Jurnal Syukur dari Diary khusus member Plus."))} className="btn-ghost justify-start">
            <HandHeart className="h-4 w-4 text-gold" /> Simpan ke Jurnal Syukur {!full && <PlusTag />}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (!full) return locked("Membagikan ke Linimasa khusus member Plus.");
              if (await askConfirm("Bagikan isi catatan ini ke Linimasa teman dekat? Catatan aslinya tetap di Diary.", "Bagikan")) run(() => diaryToLinimasa(`${e.title ? e.title + "\n" : ""}${e.body}`));
            }}
            className="btn-ghost justify-start"
          >
            <Share2 className="h-4 w-4 text-gold" /> Bagikan ke Linimasa {!full && <PlusTag />}
          </button>
          {ai &&
            (pro ? (
              <>
                <Link href={`/asisten?mode=cerita&q=${aiText}`} className="btn-ghost justify-start">
                  <MessageCircleHeart className="h-4 w-4 text-brand" /> Ceritakan ke Teman Cerita AI
                </Link>
                <Link href={`/asisten?mode=jurnal&q=${aiText}`} className="btn-ghost justify-start">
                  <Wand2 className="h-4 w-4 text-brand" /> AI susun jadi rencana & syukur
                </Link>
              </>
            ) : (
              <Link href="/beli/pro" className="btn-ghost justify-start">
                <Sparkles className="h-4 w-4 text-brand" /> Ceritakan ke AI <ProTag />
              </Link>
            ))}
        </div>
        {plan !== null && (
          <div className="mt-3 flex gap-2">
            <input className="input" value={plan} maxLength={160} onChange={(ev) => setPlan(ev.target.value)} placeholder="Rencana untuk besok" />
            <button type="button" disabled={busy || !plan.trim()} onClick={() => run(() => diaryToPlan(plan), () => setPlan(null))} className="btn-primary shrink-0">
              Simpan
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function Editor({ entry, defPaper, full, onClose, onSaved }: { entry?: DiaryEntry; defPaper: string; full: boolean; onClose: () => void; onSaved: (id: string) => void }) {
  const router = useRouter();
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [mood, setMood] = useState<string | null>(entry?.mood ?? null);
  const startPaper = entry?.paper ?? defPaper;
  const [paper, setPaper] = useState(full || paperOf(startPaper).free ? startPaper : "garis");
  const [when, setWhen] = useState(toLocalInput(entry?.entry_at ?? new Date().toISOString()));
  const [busy, start] = useTransition();
  const pp = paperOf(paper);

  const save = () =>
    start(async () => {
      const r = await saveDiaryEntry({ id: entry?.id ?? null, title, body, mood, paper, entry_at: fromLocalInput(when) });
      if (!r.ok) return toast(r.error ?? "Gagal menyimpan.", "error");
      toast(r.points ? `Tersimpan · +${r.points} poin Teman Tumbuh 🌱` : "Tersimpan.");
      router.refresh();
      if (r.id) onSaved(r.id);
    });

  const cancel = async () => {
    const dirty = body !== (entry?.body ?? "") || title !== (entry?.title ?? "");
    if (!dirty || (await askConfirm("Tutup tanpa menyimpan? Tulisan yang belum disimpan akan hilang.", "Tutup"))) onClose();
  };
  useBackLayer(true, cancel);

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={cancel} className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
          <ArrowLeft className="h-4 w-4" /> Batal
        </button>
        <input type="datetime-local" className="input w-auto py-1.5 text-sm" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Hari, tanggal & jam" />
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {MOODS.map((m) => (
          <button key={m.key} type="button" onClick={() => setMood(mood === m.key ? null : m.key)} className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${mood === m.key ? "border-brand bg-brand/5 font-semibold text-brand" : "border-line bg-white text-ink"}`}>
            {m.emoji} {m.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-line shadow-soft" style={{ ...pp.style, color: pp.ink }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Judul (boleh kosong)" className="mt-4 block w-full bg-transparent px-5 text-lg font-bold outline-none placeholder:opacity-50" style={{ color: pp.ink, height: pp.style.lineHeight as string }} />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={20000}
          autoFocus
          placeholder="Ceritakan apa saja yang Anda rasakan hari ini…"
          className="min-h-[55vh] w-full resize-none bg-transparent block px-5 pb-6 pt-0 text-[15px] outline-none placeholder:opacity-50"
          style={{ lineHeight: pp.style.lineHeight as string, color: pp.ink }}
        />
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {PAPERS.map((x) => {
          const lock = !x.free && !full;
          return (
            <button key={x.key} type="button" onClick={() => (lock ? toast(`Kertas ${x.label} khusus member Plus.`, "error") : setPaper(x.key))} className={`shrink-0 text-center ${lock ? "opacity-60" : ""}`}>
              <span className={`block h-12 w-12 rounded-xl border-2 ${paper === x.key ? "border-brand" : "border-line"}`} style={x.style} />
              <span className="mt-1 block text-[11px] text-muted">
                {lock && "🔒 "}
                {x.label}
              </span>
            </button>
          );
        })}
      </div>

      <button type="button" disabled={busy || !body.trim()} onClick={save} className="btn-primary w-full">
        Simpan catatan
      </button>
    </div>
  );
}

function PinInput({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean }) {
  return (
    <input
      className="input text-center text-lg tracking-[0.5em]"
      type="password"
      inputMode="numeric"
      autoComplete="off"
      maxLength={8}
      autoFocus={autoFocus}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
    />
  );
}

function LockScreen({ status }: { status: DiaryStatus }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [busy, start] = useTransition();
  const submit = () =>
    start(async () => {
      const r = await unlockDiary(pin);
      setPin("");
      if (!r.ok) return toast(r.error ?? "PIN salah.", "error");
      router.refresh();
    });
  return (
    <div className="mx-auto max-w-sm">
      <form
        className="card space-y-4 p-6 text-center"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-deep text-white">
          <Lock className="h-6 w-6" />
        </span>
        <div>
          <h2 className="font-bold text-heading">Diary terkunci</h2>
          <p className="text-sm text-muted">Masukkan PIN Diary Anda.</p>
        </div>
        {status.waitUntil && <p className="text-xs text-danger">Terlalu banyak salah. Coba lagi setelah {new Date(status.waitUntil).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}.</p>}
        <PinInput value={pin} onChange={setPin} placeholder="••••" autoFocus />
        <button type="submit" disabled={busy || pin.length < 4} className="btn-primary w-full">
          Buka Diary
        </button>
        <p className="text-xs text-muted">Lupa PIN? Keluar lalu masuk lagi ke akun Anda, kemudian buka Diary › Pengaturan untuk membuat PIN baru (dalam 10 menit).</p>
      </form>
    </div>
  );
}

function SettingsPanel({ status, full, onBack }: { status: DiaryStatus; full: boolean; onBack: () => void }) {
  const router = useRouter();
  const [oldPin, setOldPin] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, start] = useTransition();
  const done = (r: DiaryResult) => {
    if (!r.ok) return toast(r.error ?? "Gagal.", "error");
    if (r.info) toast(r.info);
    setOldPin("");
    setPin("");
    setPin2("");
    router.refresh();
  };
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ArrowLeft className="h-4 w-4" /> Kembali
      </button>
      <section className="card space-y-3 p-5">
        <h2 className="font-bold text-heading">{status.hasPin ? "Ganti PIN Diary" : "Kunci Diary dengan PIN"}<Info>PIN 4-8 angka. Diary terbuka 15 menit setelah PIN dimasukkan, lalu terkunci lagi otomatis. PIN disimpan teracak, tim EClub pun tidak tahu angkanya.</Info></h2>
        {status.hasPin && <PinInput value={oldPin} onChange={setOldPin} placeholder="PIN lama" />}
        <PinInput value={pin} onChange={setPin} placeholder="PIN baru" />
        <PinInput value={pin2} onChange={setPin2} placeholder="Ulangi PIN baru" />
        <button
          type="button"
          disabled={busy || pin.length < 4}
          onClick={() => (pin !== pin2 ? toast("PIN baru tidak sama.", "error") : start(async () => done(await setDiaryPin(oldPin || null, pin))))}
          className="btn-primary w-full"
        >
          Simpan PIN
        </button>
        {status.hasPin && (
          <button
            type="button"
            disabled={busy || oldPin.length < 4}
            onClick={async () => {
              if (await askConfirm("Matikan kunci PIN? Diary bisa dibuka tanpa PIN.", "Matikan")) start(async () => done(await removeDiaryPin(oldPin)));
            }}
            className="btn-ghost w-full"
          >
            Matikan kunci (isi PIN lama dulu)
          </button>
        )}
        <p className="text-xs text-muted">Lupa PIN lama? Keluar lalu masuk lagi ke akun, lalu dalam 10 menit isi PIN baru di sini tanpa PIN lama.</p>
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-heading">Kertas bawaan<Info>Dipakai setiap menulis catatan baru. Tiap catatan tetap bisa memilih kertasnya sendiri.</Info></h2>
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
          {PAPERS.map((x) => {
            const lock = !x.free && !full;
            return (
              <button key={x.key} type="button" disabled={busy} onClick={() => (lock ? toast(`Kertas ${x.label} khusus member Plus.`, "error") : start(async () => done(await setDiaryPaper(x.key))))} className={`text-center ${lock ? "opacity-60" : ""}`}>
                <span className={`mx-auto block h-12 w-12 rounded-xl border-2 ${status.paper === x.key ? "border-brand" : "border-line"}`} style={x.style} />
                <span className="mt-1 block text-[11px] text-muted">
                  {lock && "🔒 "}
                  {x.label}
                </span>
              </button>
            );
          })}
        </div>
        {!full && (
          <Link href="/fitur-plus" className="mt-3 inline-block text-xs font-semibold text-brand">
            Buka semua desain kertas dengan Plus →
          </Link>
        )}
      </section>
    </div>
  );
}
