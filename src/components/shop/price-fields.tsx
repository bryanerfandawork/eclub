"use client";

import { useState } from "react";
import { BadgePercent } from "lucide-react";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Isian rupiah yang nilainya diatur dari luar. */
export function RpInput({ value, onChange, id, placeholder, label, className = "" }: { value: number; onChange: (n: number) => void; id?: string; placeholder?: string; label?: string; className?: string }) {
  return (
    <span className="relative block">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">Rp</span>
      <input id={id} aria-label={label} inputMode="numeric" value={value ? value.toLocaleString("id-ID") : ""} placeholder={placeholder} onChange={(e) => onChange(Math.min(99_999_999_999, Number(e.target.value.replace(/\D/g, "")) || 0))} className={`input pl-10 ${className}`} />
    </span>
  );
}

/** init = harga awal, price = harga yang dibayar pembeli. Tidak diskon: keduanya sama. */
export type Price = { init: number; price: number };
export const pctOff = (p: Price) => (p.init > p.price && p.init > 0 ? Math.round(((p.init - p.price) / p.init) * 1000) / 10 : 0);
export const cut = (init: number, pct: number) => Math.max(0, Math.round(init * (1 - pct / 100)));
/** Diskon yang sama untuk harga awal lain (varian dengan harga berbeda). */
export const likeBase = (init: number, base: Price) => (init === base.init ? base.price : base.init > base.price && base.init > 0 ? Math.round((init * base.price) / base.init) : init);

/** Harga awal + diskon opsional, diisi sebagai harga setelah diskon atau persen. Yang satu menghitung yang lain. */
export function PriceFields({ value, onChange, id = "price", compact }: { value: Price; onChange: (v: Price) => void; id?: string; compact?: boolean }) {
  const [on, setOn] = useState(value.init > value.price);
  const [mode, setMode] = useState<"rp" | "pct">("rp");
  const [pct, setPct] = useState(() => (pctOff(value) ? String(pctOff(value)).replace(".", ",") : ""));
  const num = (s: string) => Math.min(100, Math.max(0, Number(s.replace(",", ".")) || 0));
  const bad = on && value.price > 0 && value.price >= value.init;
  const setInit = (init: number) => onChange({ init, price: !on ? init : mode === "pct" ? cut(init, num(pct)) : value.price });
  return (
    <div>
      <label className="label" htmlFor={id}>{on ? "Harga awal" : "Harga jual"}</label>
      <RpInput id={id} value={value.init} onChange={setInit} placeholder="0" />
      <label className="mt-2 flex items-center gap-2 text-sm font-semibold text-heading">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            setOn(e.target.checked);
            setPct("");
            onChange({ init: value.init, price: value.init });
          }}
          className="h-4 w-4 accent-brand"
        />
        Sedang diskon
      </label>
      {on && (
        <div className="mt-2 rounded-xl border border-gold/40 bg-gold-soft/40 p-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 text-xs font-bold" role="group" aria-label="Cara mengisi diskon">
            {([["rp", "Harga setelah diskon"], ["pct", "Persen diskon"]] as const).map(([k, t]) => (
              <button key={k} type="button" aria-pressed={mode === k} onClick={() => { setMode(k); if (k === "pct") setPct(pctOff(value) ? String(pctOff(value)).replace(".", ",") : ""); }} className={`rounded-lg px-1 py-2 ${mode === k ? "bg-brand text-white" : "text-muted"}`}>{t}</button>
            ))}
          </div>
          <div className="mt-2">
            {mode === "rp" ? (
              <RpInput label="Harga setelah diskon" value={value.price === value.init ? 0 : value.price} onChange={(price) => onChange({ init: value.init, price: price || value.init })} placeholder="Harga yang dibayar pembeli" className="bg-white" />
            ) : (
              <span className="relative block">
                <input aria-label="Persen diskon" inputMode="decimal" value={pct} placeholder="mis. 10" onChange={(e) => { const v = e.target.value.replace(/[^\d.,]/g, "").slice(0, 5); setPct(v); onChange({ init: value.init, price: cut(value.init, num(v)) }); }} className="input bg-white pr-10" />
                <BadgePercent className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              </span>
            )}
          </div>
          {bad ? (
            <p className="mt-2 text-xs font-semibold text-danger">{value.price > value.init ? "Harga setelah diskon harus lebih rendah dari harga awal." : "Isi diskonnya, atau hilangkan centang Sedang diskon."}</p>
          ) : value.init > 0 ? (
            <p className="mt-2 text-xs text-heading">{compact ? "" : "Pembeli melihat: "}<s className="text-muted">{rp(value.init)}</s> <b className="text-brand">{rp(value.price)}</b> <span className="font-bold text-success">hemat {pctOff(value).toLocaleString("id-ID")}%</span></p>
          ) : null}
        </div>
      )}
    </div>
  );
}
