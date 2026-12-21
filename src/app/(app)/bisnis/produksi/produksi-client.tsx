"use client";

import { useMemo, useState, useTransition } from "react";
import { useActionState } from "@/lib/action-state";
import { Check, ChevronDown, Loader2, Plus, Trash2 } from "lucide-react";
import { createProduction, saveMaterial, saveRecipe } from "@/app/actions/bisnis-terhubung";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { lineCost, recipeHpp, type Material, type Recipe, type RecipeLine } from "@/lib/biz-connect";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const num = (s: string) => Number(String(s).replace(",", ".").replace(/[^\d.]/g, "")) || 0;

type Prod = { id: string; name: string; unit: string | null; price: number; cost: number; recipe: Recipe | null; reorder: number; stock: number; track: boolean };

export function RecipeEditor({ p, mats }: { p: Prod; mats: Material[] }) {
  const [open, setOpen] = useState(false);
  const [r, setR] = useState<Recipe>(p.recipe?.lines?.length ? { lines: p.recipe.lines, yield: p.recipe.yield ?? 1, overhead: p.recipe.overhead ?? 0, perUnit: p.recipe.perUnit ?? 0 } : { lines: [{ m: null, name: "", qty: 1, unit: "", cost: 0 }], yield: 1, overhead: 0, perUnit: 0 });
  const [reorder, setReorder] = useState(p.reorder || 0);
  const [apply, setApply] = useState(true);
  const [msg, setMsg] = useState<{ error?: string; message?: string }>({});
  const [busy, start] = useTransition();
  const calc = useMemo(() => recipeHpp(r, mats), [r, mats]);
  const saved = p.recipe?.hpp ?? 0;
  const hpp = open ? calc.hpp : saved || p.cost;
  const profit = p.price - hpp;
  const setLine = (i: number, x: Partial<RecipeLine>) => setR((v) => ({ ...v, lines: v.lines.map((l, j) => (j === i ? { ...l, ...x } : l)) }));
  return (
    <li className="p-4">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-heading">{p.name}</span>
          <span className="block text-xs text-muted">
            {p.recipe?.lines?.length ? `${p.recipe.lines.length} bahan · ` : "Belum ada resep · "}HPP {rp(hpp)} · jual {rp(p.price)} · untung <b className={profit >= 0 ? "text-success" : "text-danger"}>{rp(profit)}</b>/{p.unit ?? "pcs"}
            {p.price > 0 && ` (${Math.round((profit / p.price) * 100)}%)`}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3 space-y-3 rounded-xl bg-paper p-3">
          <p className="text-xs font-semibold text-heading">Bahan untuk sekali produksi</p>
          {r.lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_4.5rem_auto] gap-2 sm:grid-cols-[1fr_5rem_8rem_auto]">
              <select
                value={l.m ?? ""}
                onChange={(e) => {
                  const m = mats.find((x) => x.id === e.target.value);
                  setLine(i, m ? { m: m.id, name: m.name, unit: m.unit } : { m: null });
                }}
                className="input bg-white text-sm"
              >
                <option value="">Bahan lain (ketik)</option>
                {mats.map((m) => <option key={m.id} value={m.id}>{m.name} · {rp(m.price)}/{m.unit}</option>)}
              </select>
              <input inputMode="decimal" value={l.qty || ""} onChange={(e) => setLine(i, { qty: num(e.target.value) })} placeholder="Jml" className="input bg-white text-sm" aria-label="Jumlah" />
              {l.m ? (
                <span className="hidden items-center text-xs text-muted sm:flex">{l.unit} = {rp(lineCost(l, mats))}</span>
              ) : (
                <input inputMode="numeric" value={l.cost || ""} onChange={(e) => setLine(i, { cost: num(e.target.value) })} placeholder="Biaya Rp" className="input hidden bg-white text-sm sm:block" aria-label="Biaya" />
              )}
              <button type="button" onClick={() => setR((v) => ({ ...v, lines: v.lines.filter((_, j) => j !== i) }))} className="grid w-9 place-items-center rounded-lg text-muted hover:text-danger" aria-label="Hapus bahan"><Trash2 className="h-4 w-4" /></button>
              {!l.m && (
                <div className="col-span-3 grid grid-cols-2 gap-2 sm:col-span-4">
                  <input value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} placeholder="Nama bahan, mis. Gas" className="input bg-white text-sm" />
                  <input inputMode="numeric" value={l.cost || ""} onChange={(e) => setLine(i, { cost: num(e.target.value) })} placeholder="Total biaya Rp" className="input bg-white text-sm sm:hidden" />
                </div>
              )}
            </div>
          ))}
          <button type="button" onClick={() => setR((v) => ({ ...v, lines: [...v.lines, { m: null, name: "", qty: 1, unit: "", cost: 0 }] }))} className="flex items-center gap-1 text-sm font-semibold text-brand"><Plus className="h-4 w-4" /> Tambah bahan</button>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="text-xs">Jadi berapa {p.unit ?? "pcs"}?<input inputMode="decimal" value={r.yield || ""} onChange={(e) => setR({ ...r, yield: num(e.target.value) })} className="input mt-1 bg-white" /></label>
            <label className="text-xs">Biaya lain sekali produksi<input inputMode="numeric" value={r.overhead || ""} onChange={(e) => setR({ ...r, overhead: num(e.target.value) })} placeholder="listrik, tenaga" className="input mt-1 bg-white" /></label>
            <label className="text-xs">Biaya per {p.unit ?? "pcs"}<input inputMode="numeric" value={r.perUnit || ""} onChange={(e) => setR({ ...r, perUnit: num(e.target.value) })} placeholder="kemasan, stiker" className="input mt-1 bg-white" /></label>
            <label className="text-xs">Usulan produksi sekali buat<input inputMode="decimal" value={reorder || ""} onChange={(e) => setReorder(num(e.target.value))} placeholder="otomatis" className="input mt-1 bg-white" /></label>
          </div>
          <div className="rounded-xl bg-white p-3 text-sm">
            <p>Bahan {rp(calc.bahan)} + biaya lain {rp(r.overhead)} = <b>{rp(calc.batch)}</b> per produksi</p>
            <p className="mt-1 text-base font-bold text-heading">HPP {rp(calc.hpp)} / {p.unit ?? "pcs"} · untung <span className={p.price - calc.hpp >= 0 ? "text-success" : "text-danger"}>{rp(p.price - calc.hpp)}</span></p>
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} className="h-4 w-4 accent-brand" /> Pakai HPP ini sebagai modal produk (laporan laba ikut)</label>
          {(msg.error || msg.message) && <FormMessage state={msg} />}
          <button
            type="button"
            disabled={busy}
            onClick={() => start(async () => setMsg(await saveRecipe({ productId: p.id, recipe: r, reorder, applyCost: apply }).catch(() => ({ error: "Gagal menyimpan. Coba lagi." }))))}
            className="btn-primary"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Simpan resep
          </button>
        </div>
      )}
    </li>
  );
}

export function MaterialForm({ m }: { m?: Material }) {
  const [state, action] = useActionState(saveMaterial, undefined);
  const [track, setTrack] = useState(m?.track_stock ?? false);
  return (
    <form action={action} className="grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-[1.5fr_0.7fr_1fr] sm:items-end">
      {m && <input type="hidden" name="id" value={m.id} />}
      <label className="text-xs">Nama bahan<input name="name" required defaultValue={m?.name} placeholder="Tepung terigu" className="input mt-1 bg-white" /></label>
      <label className="text-xs">Satuan<input name="unit" defaultValue={m?.unit ?? "kg"} placeholder="kg" className="input mt-1 bg-white" /></label>
      <label className="text-xs">Harga per satuan (Rp)<input name="price" inputMode="numeric" defaultValue={m?.price ? String(m.price) : ""} placeholder="12000" className="input mt-1 bg-white" /></label>
      <label className="flex items-center gap-2 text-xs sm:col-span-3"><input type="checkbox" name="track" checked={track} onChange={(e) => setTrack(e.target.checked)} className="h-4 w-4 accent-brand" /> Pantau stok bahan (berkurang otomatis saat produksi selesai)</label>
      {track && (
        <>
          <label className="text-xs">Stok sekarang<input name="stock" inputMode="decimal" defaultValue={m ? String(m.stock) : ""} className="input mt-1 bg-white" /></label>
          <label className="text-xs">Batas minimum<input name="min" inputMode="decimal" defaultValue={m ? String(m.min_stock) : ""} className="input mt-1 bg-white" /></label>
        </>
      )}
      <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
        <SubmitButton className="btn-primary">{m ? "Simpan" : "Tambah bahan"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function NewProductionForm({ products, acts }: { products: { id: string; name: string; unit: string | null; suggest: number }[]; acts: { id: string; name: string }[] }) {
  const [state, action] = useActionState(createProduction, undefined);
  const [pid, setPid] = useState(products[0]?.id ?? "");
  const p = products.find((x) => x.id === pid);
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-4 sm:items-end">
      <label className="text-xs sm:col-span-2">Produk<select name="product_id" value={pid} onChange={(e) => setPid(e.target.value)} className="input mt-1">{products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="text-xs">Jumlah ({p?.unit ?? "pcs"})<input key={pid} name="qty" inputMode="decimal" required defaultValue={p?.suggest ? String(p.suggest) : ""} className="input mt-1" /></label>
      <label className="text-xs">Tenggat<input name="due" type="date" className="input mt-1" /></label>
      {acts.length > 0 && (
        <label className="text-xs sm:col-span-2">Jadikan tugas di<select name="workspace_id" defaultValue={acts[0].id} className="input mt-1"><option value="">Tidak usah (catat di sini saja)</option>{acts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      )}
      <label className="text-xs sm:col-span-2">Catatan<input name="note" maxLength={200} placeholder="mis. pesanan arisan Sabtu" className="input mt-1" /></label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-4">
        <SubmitButton className="btn-primary"><Plus className="h-4 w-4" /> Buat produksi</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
