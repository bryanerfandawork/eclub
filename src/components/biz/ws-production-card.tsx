import Link from "next/link";
import { Factory } from "lucide-react";
import { ToTaskForm } from "./production-forms";
import { ProductionCard } from "./production-card";
import { productionCards, qtyText, type Production } from "@/lib/biz-connect";

/**
 * Kartu "Produksi bisnis" di halaman Aktivitas yang terhubung ke Bisnisku (SQL 107):
 * pintu ke ruang produksi, usulan dari stok menipis → jadikan tugas (pengelola), produksi berjalan → konfirmasi jumlah jadi.
 */
export function WsProductionCard({ wsId, list, shops, manage, people }: { wsId: string; list: Production[]; shops: { shop_id: string; shop_name: string; role: string }[]; manage: boolean; people: Person[] }) {
  const room = shops.some((s) => s.role === "produksi");
  if (!shops.length || (!room && !list.length)) return null;
  return (
    <section id="produksi" className="mb-5 scroll-mt-24 rounded-2xl border border-gold/50 bg-gold-soft/50 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-heading"><Factory className="h-4 w-4 text-brand" /> Produksi untuk {[...new Set(shops.map((s) => s.shop_name))].join(", ")}</p>
      {room && (
        <Link href={`/tim/${wsId}/produksi`} className="btn-primary mt-3 w-full justify-center py-3">
          <Factory className="h-4 w-4" /> Mulai produksi · Bahan · Produk
        </Link>
      )}
      {list.length > 0 && <div className="mt-3"><ProductionList wsId={wsId} list={list} manage={manage} people={people} /></div>}
    </section>
  );
}

type Person = { user_id: string; name: string };

/** Produksi yang sedang jalan di satu Aktivitas. Dipakai kartu di Aktivitas dan ruang produksi. */
export function ProductionList({ wsId, list, manage, people }: { wsId: string; list: Production[]; manage: boolean; people: Person[] }) {
  if (!list.length) return null;
  return (
    <ul className="space-y-3">
      {productionCards(list).map((c) => (
        <li key={c.key}>
          {c.items.length === 1 && c.items[0].status === "suggest" && !c.items[0].task_id ? (
            <div className="rounded-2xl border border-gold/50 bg-white p-3.5">
              <p className="font-bold text-heading">Usulan: buat {c.items[0].product_name} {qtyText(c.items[0].qty_plan)} {c.items[0].unit ?? "pcs"}</p>
              <p className="mb-2 text-xs text-muted">Stok menipis.</p>
              {manage ? <ToTaskForm id={c.items[0].id} plan={c.items[0].qty_plan} acts={[{ id: wsId, name: "" }]} people={people} /> : <p className="text-xs text-muted">Menunggu pengelola menjadikannya tugas.</p>}
            </div>
          ) : (
            <ProductionCard title={c.title} items={c.items} wsId={wsId} />
          )}
        </li>
      ))}
    </ul>
  );
}
