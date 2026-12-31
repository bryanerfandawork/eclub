import Link from "next/link";
import { Factory } from "lucide-react";
import { FinishProductionForm, ToTaskForm } from "./production-forms";
import { PROD_STATUS, qtyText, type Production } from "@/lib/biz-connect";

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
        {list.map((p) => (
          <li key={p.id} className="rounded-xl bg-white p-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${PROD_STATUS[p.status].tone}`}>{PROD_STATUS[p.status].label}</span>
              <b className="text-heading">Buat {p.product_name} {qtyText(p.qty_plan)} {p.unit ?? "pcs"}</b>
              {p.auto && <span className="text-xs text-muted">· dari stok menipis</span>}
              {p.task_id && <Link href={`/tim/${wsId}/tugas/${p.task_id}`} className="ml-auto text-xs font-semibold text-brand">Buka tugas →</Link>}
            </div>
            <div className="mt-2">
              {p.status === "suggest" && !p.task_id ? (
                manage ? <ToTaskForm id={p.id} plan={p.qty_plan} acts={[{ id: wsId, name: "" }]} people={people} /> : <p className="text-xs text-muted">Menunggu pengelola menjadikannya tugas.</p>
              ) : (
                <FinishProductionForm id={p.id} plan={p.qty_plan} unit={p.unit} wsId={wsId} taskId={p.task_id} />
              )}
            </div>
          </li>
        ))}
      </ul>
  );
}
