"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { payEmoji, type PayMethod } from "@/lib/shift";
import type { Pay } from "@/app/actions/pos";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
export type PocketOpt = { id: string; label: string };
/** Isian yang bisa dipasang lagi saat layar dibuka ulang. */
export type PayDraft = { a: string; b: string | null; first: number; given: number; pocket: string };
export type PayValue = { pays: Pay[]; given: number | null; ok: boolean; why?: string };

/**
 * Pilih cara bayar. Satu cara = otomatis penuh. Dua cara = isi yang pertama, sisanya dihitung sendiri.
 * Uang diterima & kembalian hanya muncul bila ada yang dibayar tunai.
 */
export function PayFields({ total, methods, pockets, owner, init, onDraft, onChange, showGiven = true }: { total: number; methods: PayMethod[]; pockets?: PocketOpt[]; owner?: boolean; init?: PayDraft | null; onDraft?: (d: PayDraft) => void; onChange: (v: PayValue) => void; showGiven?: boolean }) {
  const [a, setA] = useState(methods.some((m) => m.id === init?.a) ? init!.a : methods[0]?.id ?? "");
  const [b, setB] = useState<string | null>(methods.some((m) => m.id === init?.b) ? init!.b : null);
  const [first, setFirst] = useState(init?.first ?? 0);
  const [given, setGiven] = useState(init?.given ?? 0);
  const [pocket, setPocket] = useState(init?.pocket ?? "");
  const of = (id: string | null) => methods.find((m) => m.id === id);
  const split = b !== null;
  const partA = split ? Math.min(first, total) : total;
  const partB = split ? total - partA : 0;
  const cash = (of(a)?.kind === "cash" ? partA : 0) + (split && of(b)?.kind === "cash" ? partB : 0);
  const why = !a ? "Pilih cara bayarnya." : split && (partA <= 0 || partB <= 0) ? "Isi berapa yang dibayar lewat cara pertama." : showGiven && cash > 0 && given > 0 && given < cash ? "Uang diterima masih kurang." : undefined;
  const target = of(a)?.pocket_id ?? null;
  const targetName = pockets?.find((p) => p.id === target)?.label;

  useEffect(() => {
    const pays: Pay[] = [{ method: a, amount: partA, pocket: pocket || null }];
    if (split && b) pays.push({ method: b, amount: partB });
    onChange({ pays, given: cash > 0 && given > 0 ? given : null, ok: !why, why });
    onDraft?.({ a, b, first, given, pocket });
    // onChange sengaja tidak dipantau: pemanggil mengirim fungsi baru setiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, b, first, partA, partB, given, pocket, why]);

  const quick = [...new Set([cash, Math.ceil(cash / 10000) * 10000, Math.ceil(cash / 50000) * 50000, Math.ceil(cash / 100000) * 100000])].filter((n) => n >= cash && n > 0).slice(0, 4);
  const Tiles = ({ value, onPick, skip }: { value: string | null; onPick: (id: string) => void; skip?: string }) => (
    <div className="grid grid-cols-3 gap-2">
      {methods.filter((m) => m.id !== skip).map((m) => (
        <button key={m.id} type="button" onClick={() => onPick(m.id)} aria-pressed={value === m.id} className={`rounded-xl border px-2 py-2.5 text-center text-xs font-semibold transition ${value === m.id ? "border-brand bg-brand/5 text-brand ring-1 ring-brand" : "border-line text-heading hover:border-brand/40"}`}>
          <span className="block text-lg leading-none">{payEmoji(m.kind)}</span>
          <span className="mt-1 line-clamp-2">{m.name}</span>
        </button>
      ))}
    </div>
  );

  if (!methods.length) return <p className="rounded-xl bg-gold-soft p-3 text-sm text-heading">Belum ada cara bayar yang aktif. {owner ? <Link href="/bisnis/kasir/pengaturan" className="font-semibold text-brand">Tambah di Pengaturan Kasir</Link> : "Minta pemilik menambahkannya di Pengaturan Kasir."}</p>;
  return (
    <div className="space-y-3">
      <div>
        <p className="label">{split ? "Cara bayar pertama" : "Dibayar lewat"}</p>
        <Tiles value={a} onPick={(id) => { setA(id); setPocket(""); if (b === id) setB(methods.find((m) => m.id !== id)?.id ?? null); }} />
        {split && <div className="mt-2"><MoneyInput name="part_a" defaultValue={first} placeholder="Berapa lewat cara ini?" onValue={setFirst} /></div>}
      </div>
      {split ? (
        <div>
          <div className="flex items-center justify-between"><p className="label">Sisanya {rp(partB)} lewat</p><button type="button" onClick={() => { setB(null); setFirst(0); }} className="flex items-center gap-1 text-xs font-semibold text-muted"><X className="h-3.5 w-3.5" /> Satu cara saja</button></div>
          <Tiles value={b} onPick={setB} skip={a} />
        </div>
      ) : (
        methods.length > 1 && <button type="button" onClick={() => setB(methods.find((m) => m.id !== a)?.id ?? null)} className="flex items-center gap-1 text-xs font-semibold text-brand"><Plus className="h-3.5 w-3.5" /> Bayar pakai dua cara</button>
      )}
      {of(a)?.info && <p className="rounded-xl bg-paper px-3 py-2 text-xs text-muted">{of(a)!.info}</p>}
      {showGiven && cash > 0 && (
        <div>
          <p className="label">Uang tunai diterima</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {quick.map((n) => <button key={n} type="button" onClick={() => setGiven(n)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${given === n ? "border-brand bg-brand text-white" : "border-line text-heading"}`}>{n === cash ? "Uang pas" : rp(n)}</button>)}
          </div>
          <MoneyInput key={quick.includes(given) ? given : "ketik"} name="given" defaultValue={given} onValue={setGiven} placeholder="Boleh dikosongkan" />
          {given > cash && <p className="mt-2 rounded-xl bg-success/10 px-3 py-2 text-lg font-extrabold text-success">Kembalian {rp(given - cash)}</p>}
        </div>
      )}
      {/* Kantong tujuan baru terlihat setelah cara bayarnya dihubungkan di Pengaturan Kasir. */}
      {owner && pockets && !split && target && targetName && (
        <label className="flex flex-wrap items-center gap-2 text-xs text-muted">Masuk ke
          <select value={pocket} onChange={(e) => setPocket(e.target.value)} className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-semibold text-heading">
            <option value="">{targetName}</option>
            {pockets.filter((p) => p.id !== target).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
      )}
      {why && split && <p className="text-xs font-semibold text-danger">{why}</p>}
    </div>
  );
}
