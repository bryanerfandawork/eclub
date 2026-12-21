"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Pencil, Plus } from "lucide-react";
import { addCategory, updateCategory } from "@/app/actions/fin-categories";
import { EmojiPick } from "@/components/finance/category-new";
import { toast } from "@/components/toast";
import type { Wallet } from "@/lib/finance";

export type CatItem = { key: string; label: string; emoji: string; hidden: boolean; custom: boolean; locked: boolean };
type Scope = { book: string | null; wallet: Wallet };

export function CategoryManager({ scope, out, inc, plus, shared }: { scope: Scope; out: CatItem[]; inc: CatItem[]; plus: boolean; shared: boolean }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
      <KindList title="Pengeluaran" kind="out" list={out} scope={scope} plus={plus} />
      <KindList title="Pemasukan" kind="in" list={inc} scope={scope} plus={plus} />
      {shared && <p className="text-xs text-muted lg:col-span-2">Kategori buku ini dipakai semua anggota buku. Hanya pemilik & pengelola yang bisa mengaturnya.</p>}
    </div>
  );
}

function KindList({ title, kind, list, scope, plus }: { title: string; kind: "in" | "out"; list: CatItem[]; scope: Scope; plus: boolean }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const shown = list.filter((c) => !c.hidden);
  const hidden = list.filter((c) => c.hidden);
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-heading">{title}</h2>
        <span className="text-xs text-muted">{shown.length} kategori</span>
      </div>
      <ul className="mt-3 divide-y divide-line/70">
        {shown.map((c) => (
          <Row key={c.key} c={c} kind={kind} scope={scope} />
        ))}
      </ul>
      {adding ? (
        <NewForm kind={kind} scope={scope} plus={plus} onDone={() => { setAdding(false); router.refresh(); }} onCancel={() => setAdding(false)} />
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3 text-sm font-semibold text-brand hover:border-gold">
          <Plus className="h-4 w-4" /> Buat kategori {kind === "in" ? "pemasukan" : "pengeluaran"} sendiri
        </button>
      )}
      {hidden.length > 0 && (
        <div className="mt-4">
          <p className="mb-1 text-xs font-semibold text-muted">Disembunyikan ({hidden.length}) · tidak muncul saat Catat</p>
          <ul className="divide-y divide-line/70 opacity-70">
            {hidden.map((c) => (
              <Row key={c.key} c={c} kind={kind} scope={scope} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Row({ c, kind, scope }: { c: CatItem; kind: "in" | "out"; scope: Scope }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [label, setLabel] = useState(c.label);
  const [emoji, setEmoji] = useState(c.emoji);
  const [busy, start] = useTransition();
  const run = (patch: { label?: string; emoji?: string; hidden?: boolean }, done?: string) =>
    start(async () => {
      const r = await updateCategory({ ...scope, kind, key: c.key, ...patch }).catch(() => ({ error: "Koneksi terputus. Coba lagi.", locked: false }));
      if (r.error) {
        toast(r.error, "error");
        return;
      }
      if (done) toast(done);
      setEdit(false);
      router.refresh();
    });
  if (edit)
    return (
      <li className="py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-xl">{emoji || c.emoji}</span>
          <input value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} className="input flex-1" autoFocus />
        </div>
        <div className="mt-2">
          <EmojiPick value={emoji} onChange={setEmoji} />
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy || !label.trim()} onClick={() => run({ label, emoji }, "Kategori diperbarui ✓")} className="btn-primary flex-1 py-2 text-sm disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan"}
          </button>
          <button type="button" onClick={() => setEdit(false)} className="btn-ghost py-2 text-sm">
            Batal
          </button>
        </div>
      </li>
    );
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-xl">{c.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold break-words text-heading">{c.label}</span>
        {c.custom && <span className="text-[11px] font-semibold text-gold">Buatan Anda</span>}
      </span>
      {c.locked ? (
        <span className="text-[11px] text-muted">Tetap</span>
      ) : (
        <span className="flex shrink-0 items-center gap-1">
          {busy && <Loader2 className="h-4 w-4 animate-spin text-muted" />}
          <button type="button" onClick={() => setEdit(true)} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-paper hover:text-brand" aria-label="Ubah nama & ikon" title="Ubah nama & ikon">
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run({ hidden: !c.hidden }, c.hidden ? "Kategori ditampilkan lagi" : "Kategori disembunyikan")}
            className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-paper hover:text-brand"
            aria-label={c.hidden ? "Tampilkan" : "Sembunyikan"}
            title={c.hidden ? "Tampilkan lagi" : "Sembunyikan"}
          >
            {c.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </span>
      )}
    </li>
  );
}

function NewForm({ kind, scope, plus, onDone, onCancel }: { kind: "in" | "out"; scope: Scope; plus: boolean; onDone: () => void; onCancel: () => void }) {
  const [label, setLabel] = useState("");
  const [emoji, setEmoji] = useState("🏷️");
  const [err, setErr] = useState<{ text: string; locked?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const save = () =>
    start(async () => {
      setErr(null);
      const r = await addCategory({ ...scope, kind, label, emoji }).catch(() => ({ error: "Koneksi terputus. Coba lagi.", locked: false }));
      if (r.error) return setErr({ text: r.error, locked: r.locked });
      toast("Kategori baru siap dipakai ✓");
      onDone();
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (label.trim()) save();
      }}
      className="mt-3 rounded-2xl border border-line bg-paper/60 p-3"
    >
      <div className="flex items-center gap-2">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-2xl">{emoji || "🏷️"}</span>
        <input autoFocus value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} placeholder={kind === "in" ? "misal: Jualan online" : "misal: Jajan anak"} className="input flex-1" />
      </div>
      <div className="mt-2">
        <EmojiPick value={emoji} onChange={setEmoji} />
      </div>
      {err && (
        <p className="mt-2 rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">
          {err.text}{" "}
          {err.locked && !plus && (
            <Link href="/paket" className="font-semibold text-brand underline">
              Lihat Plus
            </Link>
          )}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button disabled={busy || !label.trim()} data-no-busy className="btn-primary flex-1 py-2 text-sm disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan kategori"}
        </button>
        <button type="button" onClick={onCancel} className="btn-ghost py-2 text-sm">
          Batal
        </button>
      </div>
    </form>
  );
}
