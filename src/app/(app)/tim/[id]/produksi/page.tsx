import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Info } from "@/components/info";
import { NeedSql } from "@/components/shop/need-sql";
import { ProductionBoard } from "@/components/biz/production-board";
import { ProductionList } from "@/components/biz/ws-production-card";
import { getProductionKit, getWsProductions } from "@/lib/biz-connect-server";
import { productionCards } from "@/lib/biz-connect";
import { canManage, getWorkspace, personName } from "@/lib/team";

export const metadata = { title: "Ruang produksi" };

export default async function WsProduksiPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, kit, prod] = await Promise.all([getWorkspace(id), getProductionKit(id), getWsProductions(id)]);
  if (!data || data.ws.archived) notFound();
  const { ws, people, role } = data;
  const back = (
    <Link href={`/tim/${id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
      <ArrowLeft className="h-4 w-4" /> {ws.name}
    </Link>
  );
  if (kit === null) return <>{back}<NeedSql n="161" /></>;
  const products = kit.flatMap((s) => s.products.map((p) => ({
    ...p,
    name: kit.length > 1 ? `${p.name} · ${s.shop_name}` : p.name,
    stock: Number(p.stock), min: Number(p.min), yield: Number(p.yield) || 1,
    lines: p.lines.map((l) => ({ ...l, qty: Number(l.qty) || 0 })),
    suggest: Number(p.reorder) || (p.track && Number(p.stock) < Number(p.min) * 2 ? Number(p.min) * 2 - Number(p.stock) : 0),
  })));
  const materials = kit.flatMap((s) => s.materials.map((m) => ({ ...m, stock: Number(m.stock), min: Number(m.min) })));
  const active = people.filter((p) => p.status === "active").map((p) => ({ user_id: p.user_id, name: personName(p) }));

  return (
    <>
      {back}
      <div className="mb-4">
        <p className="eyebrow">{kit.map((s) => s.shop_name).join(", ") || ws.name}</p>
        <h1 className="text-2xl font-bold text-heading">Ruang produksi<Info>Ketuk produk, pilih jumlah, lalu Mulai produksi. Tugasnya langsung atas nama Anda. Setelah jadi, isi jumlahnya supaya stok bertambah sendiri.</Info></h1>
      </div>
      {kit.length === 0 ? (
        <p className="card p-5 text-sm text-muted">Aktivitas ini belum diberi peran &quot;Produksi&quot; di usaha mana pun. Pemilik usaha bisa mengaturnya di Bisnisku › Terhubung.</p>
      ) : (
        <ProductionBoard
          mode={{ kind: "team", wsId: id }}
          products={products}
          materials={materials}
          openCount={productionCards(prod.list).length}
          running={<ProductionList wsId={id} list={prod.list} manage={canManage(role)} people={active} />}
        />
      )}
    </>
  );
}
