"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, Plus, Settings2 } from "lucide-react";
import { addCategory } from "@/app/actions/fin-categories";
import type { CustomCat, Wallet } from "@/lib/finance";

/** Pilihan ikon kategori sendiri. Bisa juga mengetik emoji apa saja. */
export const CAT_EMOJIS = [
  "🏷️", "🍜", "☕", "🍰", "🛒", "🧺", "🏠", "💡", "🚗", "⛽", "🛵", "🚌",
  "📱", "💻", "🎮", "🎬", "🎵", "📚", "🎓", "💊", "🏥", "💇", "👕", "👟",
  "👶", "🧸", "🐱", "🌱", "🎁", "🤲", "🕌", "✈️", "🏖️", "🏋️", "⚽", "💳",
  "🧾", "🏦", "💼", "🤝", "📦", "🚚", "🛠️", "📣", "🎯", "💰", "📈", "🐷",
];

export function EmojiPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <div className="grid grid-cols-8 gap-1 sm:grid-cols-12">
        {CAT_EMOJIS.map((e) => (
          <button key={e} type="button" onClick={() => onChange(e)} className={`grid h-9 place-items-center rounded-xl text-xl transition ${value === e ? "bg-brand/10 ring-2 ring-brand" : "hover:bg-paper"}`} aria-label={`Ikon ${e}`}>
            {e}
          </button>
        ))}
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs text-muted">
        Atau ketik emoji lain:
        <input value={CAT_EMOJIS.includes(value) ? "" : value} onChange={(e) => onChange([...e.target.value.trim()].slice(0, 4).join(""))} placeholder="😀" className="input w-20 py-1 text-center text-lg" />
      </label>
    </div>
  );
}

/**
 * Lembar Catat › Kategori › "+ Kategori baru" (SQL 112): buat kategori sendiri tanpa meninggalkan isian.
 * Ada di dalam form Catat, jadi tidak memakai <form> sendiri (Enter tidak ikut menyimpan transaksi).
 */
export function CategoryQuickNew({ scope, plus, manageHref, onAdded }: { scope: { book: string | null; wallet: Wallet; kind: "in" | "out" }; plus: boolean; manageHref: string; onAdded: (c: CustomCat) => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [emoji, setEmoji] = useState("🏷️");
  const [err, setErr] = useState<{ text: string; locked?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const save = () =>
    start(async () => {
      setErr(null);
      const r = await addCategory({ ...scope, label, emoji }).catch(() => ({ error: "Koneksi terputus. Coba lagi." }) as { error: string; locked?: boolean });
      if ("cat" in r && r.cat) {
        onAdded(r.cat);
        setOpen(false);
        setLabel("");
        setEmoji("🏷️");
      } else setErr({ text: r.error ?? "Gagal menyimpan.", locked: "locked" in r ? r.locked : false });
    });
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} className={`flex flex-col items-center gap-1 rounded-2xl border border-dashed px-1 py-2.5 text-center transition ${open ? "border-brand bg-brand/5" : "border-line hover:border-gold"}`}>
        <Plus className="h-6 w-6 text-brand" />
        <span className="line-clamp-2 text-[11px] leading-tight font-semibold text-brand">Kategori baru</span>
      </button>
      {open && (
        <div className="col-span-full rounded-2xl border border-line bg-paper/60 p-3">
          <p className="text-sm font-semibold text-heading">Buat kategori {scope.kind === "in" ? "pemasukan" : "pengeluaran"} sendiri</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-2xl">{emoji || "🏷️"}</span>
            <input
              autoFocus
              value={label}
              maxLength={40}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (label.trim() && !busy) save();
                }
              }}
              placeholder={scope.kind === "in" ? "misal: Jualan online" : "misal: Jajan anak, Bensin, Arisan"}
              className="input flex-1"
            />
          </div>
          <div className="mt-2">
            <EmojiPick value={emoji} onChange={setEmoji} />
          </div>
          {err && (
            <p className="mt-2 rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">
              {err.text}{" "}
              {err.locked && (
                <Link href="/paket" className="font-semibold text-brand underline">
                  Lihat Plus
                </Link>
              )}
            </p>
          )}
          <div className="mt-3 flex items-center gap-2">
            <button type="button" disabled={!label.trim() || busy} onClick={save} className="btn-primary flex-1 py-2 text-sm disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan kategori"}
            </button>
            <Link href={manageHref} className="btn-ghost flex items-center gap-1 py-2 text-sm">
              <Settings2 className="h-4 w-4" /> Atur
            </Link>
          </div>
          {!plus && <p className="mt-2 text-[11px] text-muted">Akun Gratis bisa membuat beberapa kategori sendiri. Plus: tanpa batas.</p>}
        </div>
      )}
    </>
  );
}
