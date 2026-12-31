import { getShopDebtBook } from "@/lib/payroll-server";
import { Info } from "@/components/info";
import Link from "next/link";
import { Go } from "@/components/go";
import { PackageCheck } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { byProduct } from "@/lib/variants";
import { getAccount, isAdmin } from "@/lib/plans";
import { bizV2Ready, getMyShop, getStockMoves } from "@/lib/shop-server";
import { canShop } from "@/lib/shop-server";
import { NoAccess } from "@/components/shop/no-access";
import { getBooks, getPockets } from "@/lib/finance-server";
import { MOVE_LABEL, lowStock, qtyLabel } from "@/lib/shop";
import { rupiah } from "@/lib/format";
import { BuyButton } from "@/components/shop/buy-sheet";
import { getMaterials } from "@/lib/biz-connect-server";
import { StockGrid } from "./stock-client";

export const metadata = { title: "Stok · Bisnisku" };

export default async function StokPage() {
  const [{ ready, shop, products, catalog, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (access.owner ? !(account.plan === "plus" || isAdmin(account.role)) : !canShop(access, "stok")) return access.owner ? <BizPitch /> : <NoAccess what="Stok" />;
  if (!(await bizV2Ready())) return <NeedSql n="057" />;
  const [mats, moves, pockets, books, debtBook] = await Promise.all([getMaterials(shop.id).catch(() => []), getStockMoves(60), access.owner ? getPockets() : Promise.resolve([]), access.owner ? getBooks() : Promise.resolve([]), access.owner ? getShopDebtBook(shop.id) : null]);
  const bookName = (id?: string | null) => (id ? books.find((b) => b.id === id)?.name ?? "Buku" : "Pribadi");
  const opts = pockets
    .filter((p) => p.own !== false || p.book_id)
    .sort((a, b) => Number(b.wallet === "business") - Number(a.wallet === "business"))
    .map((p) => ({ id: p.id, label: `${p.name} · ${p.wallet === "business" ? bookName(p.book_id) : "Pribadi"}`, book: !!p.book_id }));
  // Operator (SQL 098): uang belanja hanya bisa dicatat ke buku bisnis pilihan pemilik.
  if (!access.owner && shop.pocket_id) opts.push({ id: "bisnis", label: "Buku bisnis (pemilik)", book: true });
  // Paket tidak punya stok sendiri: yang dibeli dan dihitung adalah isinya.
  const goods = products.filter((p) => !p.bundle?.length);
  const tracked = goods.filter((p) => p.track_stock);
  const low = tracked.filter(lowStock);
  const value = tracked.reduce((n, p) => n + Math.max(0, Number(p.stock ?? 0)) * Number(p.cost ?? 0), 0);
  const name = (id: string | null) => products.find((p) => p.id === id)?.name ?? "Produk terhapus";
  const lite = goods.map((p) => ({ id: p.id, name: p.name, cost: Number(p.cost ?? 0), stock: Number(p.stock ?? 0), track: !!p.track_stock, min: Number(p.min_stock ?? 0), unit: p.unit ?? null, price: p.price }));
  const photo = new Map(catalog.map((p) => [p.id, p.photos[0] ?? null]));
  const groups = byProduct(goods, catalog).map((g) => ({ id: g.id, name: g.name, photo: photo.get(g.id) ?? null, items: g.items.map((p) => ({ ...lite.find((x) => x.id === p.id)!, label: p.label })) }));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Bisnisku</p>
          <h1 className="text-2xl font-bold text-heading">Stok & modal<Info>Terjual, stok berkurang sendiri. Belanja stok, uangnya tercatat sendiri. Stok paket mengikuti isinya. Isi &quot;Ingatkan bila sisa&quot; di Produk supaya diberi tahu saat menipis.</Info></h1>
          <p className="mt-1 text-sm text-muted">Nilai stok {rupiah(value)}{low.length > 0 && <b className="text-danger"> · {low.length} perlu diisi</b>}</p>
        </div>
        <BuyButton products={lite} materials={mats.map((m) => ({ id: m.id, name: m.name, cost: m.price, stock: m.stock, track: m.track_stock, min: m.min_stock, unit: m.unit }))} pockets={opts} defaultPocket={shop.pocket_id} debtBook={debtBook} />
      </div>

      {products.length === 0 ? (
        <Link href="/bisnis/produk" className="card mt-5 block border-dashed p-8 text-center text-sm text-muted hover:border-brand/40">
          <PackageCheck className="mx-auto h-8 w-8 text-gold" />
          <p className="mt-2 font-bold text-heading">Tambahkan produk dulu</p>
          Stok dihitung per produk.
        </Link>
      ) : (
        <StockGrid groups={groups} />
      )}

      <details className="card mt-5 p-5">
        <summary className="cursor-pointer font-bold text-heading">Riwayat stok</summary>
        {moves.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada pergerakan stok.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line text-sm">
            {moves.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2">
                <span className={`w-16 shrink-0 text-right font-bold ${m.qty > 0 ? "text-success" : "text-danger"}`}>{m.qty > 0 ? "+" : ""}{qtyLabel(m.qty)}</span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 font-semibold text-heading">{name(m.product_id)}</span>
                  <span className="block truncate text-xs text-muted">{MOVE_LABEL[m.kind]}{m.note ? ` · ${m.note}` : ""} · {new Date(m.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}</span>
                </span>
                {m.kind === "buy" && <span className="text-xs font-semibold text-muted">{rupiah(m.total)}</span>}
              </li>
            ))}
          </ul>
        )}
      </details>
    </>
  );
}
