"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { rupiah } from "@/lib/format";
import type { Cat } from "@/lib/finance";
import { MONEY_ROWS_MAX, routeValue, type MoneyRoute, type MoneyRow } from "@/lib/ws-money";

export type MoneyChoices = { pockets: { id: string; name: string }[]; routes?: MoneyRoute[]; cats: { in: Cat[]; out: Cat[] } };
type Row = MoneyRow & { key: number };

/**
 * Isian uang banyak baris (SQL 122): tiap baris masuk/keluar, jumlah, keterangan, dan kantong / QRIS sendiri.
 * Dikirim sebagai JSON di input tersembunyi `money_items`, dibaca `readMoneyRows`.
 */
export function MoneyRows({ pockets, routes = [], cats, first, single = false }: MoneyChoices & { first?: Partial<MoneyRow>; single?: boolean }) {
  const canOut = pockets.length > 0;
  const next = useRef(1);
  // Hanya satu pilihan? Langsung terpilih. Kalau ada QRIS, sengaja dipilih sendiri supaya tidak salah rekening.
  const target = (dir: "in" | "out") => (dir === "out" || routes.length === 0 ? (pockets[0]?.id ?? "") : "");
  const make = (key: number, dir: "in" | "out", r: Partial<MoneyRow> = {}): Row => ({ key, dir, amount: 0, note: "", to: target(dir), category: "lain", ...r });
  const [rows, setRows] = useState<Row[]>(() => [make(0, first?.dir ?? "in", first)]);
  const set = (key: number, v: Partial<MoneyRow>) => setRows((l) => l.map((r) => (r.key === key ? { ...r, ...v } : r)));
  const add = (dir: "in" | "out") => {
    const key = next.current++;
    setRows((l) => [...l, make(key, dir)]);
  };
  const sum = (dir: "in" | "out") => rows.filter((r) => r.dir === dir).reduce((n, r) => n + r.amount, 0);
  // React mereset form setelah dikirim, termasuk saat gagal, dan pilihan <select> ikut kembali ke awal. Gambar ulang supaya sama dengan isian.
  const box = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const form = box.current?.closest("form");
    const redraw = () => setTimeout(() => setTick((n) => n + 1), 0);
    form?.addEventListener("reset", redraw);
    return () => form?.removeEventListener("reset", redraw);
  }, []);
  return (
    <div ref={box} className="space-y-2">
      <input type="hidden" name="money_items" value={JSON.stringify(rows.map((r) => ({ dir: r.dir, amount: r.amount, note: r.note, to: r.to, category: r.category })))} />
      {rows.map((r, i) => (
        <div key={r.key} className="space-y-2 rounded-2xl border border-line bg-white p-3">
          <div className="flex items-center gap-2">
            {(["in", "out"] as const)
              .filter((d) => d === "in" || canOut)
              .map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={r.dir === d}
                  onClick={() => r.dir !== d && set(r.key, { dir: d, to: target(d), category: "lain" })}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${r.dir === d ? (d === "in" ? "bg-success text-white ring-success" : "bg-danger text-white ring-danger") : "bg-white text-muted ring-line"}`}
                >
                  {d === "in" ? "Uang masuk" : "Uang keluar"}
                </button>
              ))}
            <span className="flex-1" />
            {rows.length > 1 && (
              <button type="button" onClick={() => setRows((l) => l.filter((x) => x.key !== r.key))} aria-label={`Buang item ${i + 1}`} className="rounded-full p-1.5 text-muted hover:text-danger">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs text-muted">Berapa?</span>
              <MoneyInput name="" required defaultValue={r.amount} onValue={(n) => set(r.key, { amount: n })} placeholder="mis. 50.000" />
            </label>
            <label className="block">
              <span className="text-xs text-muted">{r.dir === "in" ? "Dari apa?" : "Untuk apa?"}</span>
              <input required maxLength={200} value={r.note} onChange={(e) => set(r.key, { note: e.target.value })} className="input" placeholder={r.dir === "in" ? "mis. Penjualan 20 cup" : "mis. Beli sabun"} />
            </label>
            <label className="block">
              <span className="text-xs text-muted">{r.dir === "in" ? "Masuk ke mana?" : "Dibayar dari mana?"}</span>
              <select key={`to${tick}`} required value={r.to} onChange={(e) => set(r.key, { to: e.target.value })} className="input text-sm">
                <option value="" disabled>
                  Pilih dulu
                </option>
                {r.dir === "in" &&
                  routes.map((q) => (
                    <option key={q.id} value={routeValue(q.id)}>
                      📲 {q.name} ({q.holder})
                    </option>
                  ))}
                {pockets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-muted">Jenis</span>
              <select key={`cat${tick}`} value={r.category} onChange={(e) => set(r.key, { category: e.target.value })} className="input text-sm">
                {cats[r.dir].map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ))}
      {!single && (
        <>
          {rows.length < MONEY_ROWS_MAX && (
            <div className="flex flex-wrap gap-2">
              {(["in", "out"] as const)
                .filter((d) => d === "in" || canOut)
                .map((d) => (
                  <button key={d} type="button" onClick={() => add(d)} className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-semibold text-heading ring-1 ring-line hover:ring-gold">
                    <Plus className="h-4 w-4" /> {d === "in" ? "Uang masuk" : "Uang keluar"}
                  </button>
                ))}
            </div>
          )}
          {rows.length > 1 && (
            <p className="text-sm text-heading">
              {rows.length} item · masuk <b className="text-success">{rupiah(sum("in"))}</b> · keluar <b className="text-danger">{rupiah(sum("out"))}</b>
            </p>
          )}
        </>
      )}
    </div>
  );
}
