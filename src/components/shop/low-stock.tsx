import { AlertTriangle, ChevronDown } from "lucide-react";
import { qtyLabel, type ShopProduct } from "@/lib/shop";
import { byProduct } from "@/lib/variants";

const SHOWN = 4;

/** Daftar belanja stok di HP: satu baris per produk, yang habis didahulukan. Ukuran dibuka dengan diketuk. */
export function LowStock({ items, catalog }: { items: ShopProduct[]; catalog: ShopProduct[] }) {
  const empty = (p: ShopProduct) => Number(p.stock ?? 0) <= 0;
  const groups = byProduct(items, catalog)
    .map((g) => ({ ...g, out: g.items.filter(empty).length }))
    .sort((a, b) => b.out - a.out);
  const out = items.filter(empty).length;
  const row = (g: (typeof groups)[number]) => {
    const variants = !!g.items[0].label;
    const status = (
      <span className="block text-xs text-muted">
        {g.out > 0 && <b className="text-danger">{variants ? `${g.out} habis` : "Habis"}</b>}
        {g.out > 0 && g.items.length > g.out && " · "}
        {g.items.length > g.out && (variants ? `${g.items.length - g.out} menipis` : `Sisa ${qtyLabel(Number(g.items[0].stock ?? 0))}`)}
      </span>
    );
    if (!variants) return <li key={g.id} className="py-2"><span className="block font-semibold text-heading">{g.name}</span>{status}</li>;
    return (
      <li key={g.id}>
        <details className="group/p">
          <summary className="flex cursor-pointer list-none items-center gap-2 py-2 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1"><span className="block font-semibold text-heading">{g.name}</span>{status}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open/p:rotate-180" />
          </summary>
          <ul className="flex flex-wrap gap-1.5 pb-2">
            {g.items.map((p) => (
              <li key={p.id} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${empty(p) ? "bg-danger text-white" : "bg-gold-soft text-heading"}`}>
                {p.label}: {empty(p) ? "habis" : `sisa ${qtyLabel(Number(p.stock))}`}
              </li>
            ))}
          </ul>
        </details>
      </li>
    );
  };

  return (
    <div className="mt-4 rounded-2xl border border-danger/30 bg-danger/5 p-4 text-sm">
      <p className="flex items-center gap-2 font-bold text-danger"><AlertTriangle className="h-4 w-4" /> Segera belanja stok</p>
      <p className="mt-0.5 text-xs text-muted">{[out && `${out} barang habis`, items.length - out && `${items.length - out} menipis`].filter(Boolean).join(", ")}.</p>
      <ul className="mt-1 divide-y divide-danger/15">{groups.slice(0, SHOWN).map(row)}</ul>
      {groups.length > SHOWN && (
        <details className="group/more border-t border-danger/15">
          <summary className="cursor-pointer list-none pt-2 text-xs font-bold text-brand [&::-webkit-details-marker]:hidden">
            <span className="group-open/more:hidden">Lihat {groups.length - SHOWN} produk lainnya</span>
            <span className="hidden group-open/more:inline">Tutup</span>
          </summary>
          <ul className="divide-y divide-danger/15">{groups.slice(SHOWN).map(row)}</ul>
        </details>
      )}
    </div>
  );
}
