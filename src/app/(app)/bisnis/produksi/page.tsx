import { Info } from "@/components/info";
import Link from "next/link";
import { Go } from "@/components/go";
import { Link2, Network } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { NoAccess } from "@/components/shop/no-access";
import { FinishProductionForm, ToTaskForm } from "@/components/biz/production-forms";
import { getAccount, isAdmin } from "@/lib/plans";
import { canShop, getMyShop } from "@/lib/shop-server";
import { getMaterials, getProductions, getShopLinks } from "@/lib/biz-connect-server";
import { PROD_STATUS, linkRoleName, qtyText, recipeHpp, type Recipe } from "@/lib/biz-connect";
import { rupiah } from "@/lib/format";
import { cancelProduction } from "@/app/actions/bisnis-terhubung";
import { BuyButton } from "@/components/shop/buy-sheet";
import { getBooks, getPockets } from "@/lib/finance-server";
import { RecipeEditor } from "./produksi-client";
import { ProductionBoard } from "@/components/biz/production-board";

export const metadata = { title: "Produksi · Bisnisku" };

export default async function ProduksiPage() {
  const [{ ready, shop, products, catalog, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (access.owner ? !(account.plan === "plus" || isAdmin(account.role)) : !canShop(access, "stok")) return access.owner ? <BizPitch /> : <NoAccess what="Produksi" />;
  const [links, mats, prods, pockets, books] = await Promise.all([getShopLinks(shop.id), getMaterials(shop.id), getProductions(shop.id), access.owner ? getPockets() : Promise.resolve([]), access.owner ? getBooks() : Promise.resolve([])]);
  if (links === null) return <NeedSql n="107" />;
  // Pilihan kantong untuk belanja bahan, sama seperti di Stok.
  const buyFrom = access.owner
    ? pockets.filter((p) => p.own !== false || p.book_id).sort((a, b) => Number(b.wallet === "business") - Number(a.wallet === "business")).map((p) => ({ id: p.id, label: `${p.name} · ${p.book_id ? books.find((b) => b.id === p.book_id)?.name ?? "Buku" : "Pribadi"}`, book: !!p.book_id }))
    : shop.pocket_id ? [{ id: "bisnis", label: "Buku bisnis (pemilik)", book: true }] : [];
  // Satu Aktivitas bisa punya beberapa peran (SQL 137): tampil sekali, perannya digabung, yang Produksi di atas.
  const actLinks = links.filter((l) => l.kind === "activity");
  const acts = [...new Set(actLinks.map((l) => l.ref_id))]
    .map((id) => { const ls = actLinks.filter((l) => l.ref_id === id); return { id, prod: ls.some((l) => l.role === "produksi"), name: `${ls[0].name} · ${ls.map(linkRoleName).join(", ")}` }; })
    .sort((a, b) => Number(b.prod) - Number(a.prod))
    .map(({ id, name }) => ({ id, name }));
  const open = prods.filter((p) => p.status === "suggest" || p.status === "plan");
  const done = prods.filter((p) => p.status === "done").slice(0, 15);
  const pList = products.filter((p) => !p.bundle?.length).map((p) => ({
    id: p.id,
    name: p.name,
    unit: p.unit,
    price: p.price,
    cost: Number(p.cost ?? 0),
    recipe: (p.recipe ?? null) as Recipe | null,
    reorder: Number(p.reorder_qty ?? 0),
    stock: Number(p.stock ?? 0),
    track: !!p.track_stock,
    photo: p.photos?.[0] ?? catalog.find((c) => c.id === p.parent_id)?.photos?.[0] ?? null,
    min: Number(p.min_stock ?? 0),
  }));
  const board = pList.map((p) => ({
    id: p.id, name: p.name, unit: p.unit, photo: p.photo, stock: p.stock, track: p.track, min: p.min,
    suggest: p.reorder || (p.track && p.stock < p.min * 2 ? p.min * 2 - p.stock : 0),
    yield: Number(p.recipe?.yield) || 1,
    lines: (p.recipe?.lines ?? []).map((l) => ({ m: l.m, name: l.name, qty: Number(l.qty) || 0, unit: l.unit })),
  }));

  return (
    <>
      <div className="mb-5">
        <p className="eyebrow">Bisnisku</p>
        <h1 className="text-2xl font-bold text-heading">Produksi & HPP<Info>Tab Produksi untuk mulai membuat, Bahan baku untuk cek sisa bahan, Produk untuk resep dan HPP. Saat stok menipis, EClub mengusulkan produksi ke tim. Begitu jumlah jadi dikonfirmasi, stok bertambah dan bahan berkurang otomatis. <Link href="/bisnis/alur" className="inline-flex items-center gap-1 font-semibold text-brand"><Network className="h-3.5 w-3.5" /> Peta alur</Link></Info></h1>
      </div>

      {acts.length === 0 && access.owner && (
        <Link href="/bisnis/terhubung" className="mb-4 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold-soft p-4 text-sm hover:border-brand/40">
          <Link2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <span><b className="text-heading">Hubungkan Aktivitas tim produksi</b> <span className="text-muted">supaya usulan produksi bisa langsung jadi tugas, dan tim dapat notifikasi saat stok menipis.</span></span>
        </Link>
      )}

      <ProductionBoard
        mode={{ kind: "owner", acts }}
        products={board}
        materials={mats.map((m) => ({ id: m.id, name: m.name, unit: m.unit, stock: m.stock, track: m.track_stock, min: m.min_stock, price: m.price }))}
        editMaterials
        buy={<BuyButton products={[]} materials={mats.map((m) => ({ id: m.id, name: m.name, cost: m.price, stock: m.stock, track: m.track_stock, min: m.min_stock, unit: m.unit }))} pockets={buyFrom} defaultPocket={shop.pocket_id} label="Belanja bahan" className="btn-primary w-full justify-center" />}
        openCount={open.length}
        running={
        <section className="card p-4">
          <h2 className="font-bold text-heading">Usulan & sedang dibuat</h2>
          {open.length === 0 ? (
            <p className="mt-2 rounded-xl bg-paper p-3 text-sm text-muted">Belum ada. Usulan muncul otomatis saat stok produk yang punya resep turun sampai batas minimum (atur batasnya di Stok).</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {open.map((p) => (
                <li key={p.id} className="rounded-2xl border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${PROD_STATUS[p.status].tone}`}>{PROD_STATUS[p.status].label}</span>
                    <span className="font-semibold text-heading">{p.product_name} · {qtyText(p.qty_plan)} {p.unit ?? "pcs"}</span>
                    <span className="text-xs text-muted">HPP ±{rupiah(p.unit_cost)}/{p.unit ?? "pcs"} · biaya ±{rupiah(p.unit_cost * p.qty_plan)}</span>
                    {p.task_id && p.workspace_id && <Link href={`/tim/${p.workspace_id}/tugas/${p.task_id}`} className="ml-auto text-xs font-semibold text-brand">Buka tugas →</Link>}
                  </div>
                  {p.note && <p className="mt-1 text-xs text-muted">{p.note}</p>}
                  <div className="mt-2">
                    {p.status === "suggest" && !p.task_id ? <ToTaskForm id={p.id} plan={p.qty_plan} acts={acts} /> : <FinishProductionForm id={p.id} plan={p.qty_plan} unit={p.unit} wsId={p.workspace_id} taskId={p.task_id} />}
                    {p.status === "suggest" && acts.length === 0 && <FinishProductionForm id={p.id} plan={p.qty_plan} unit={p.unit} />}
                  </div>
                  <form action={cancelProduction} className="mt-2 text-right">
                    <input type="hidden" name="id" value={p.id} />
                    <button className="text-xs font-semibold text-muted hover:text-danger" data-confirm="Batalkan produksi ini?">Batalkan</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
        }
        history={
          done.length > 0 && (
          <section className="card p-4">
            <h2 className="font-bold text-heading">Riwayat produksi</h2>
            <ul className="mt-2 divide-y divide-line text-sm">
              {done.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <span className="w-20 shrink-0 text-right font-bold text-success">+{qtyText(p.qty_made)}</span>
                  <span className="min-w-0 flex-1 truncate"><b className="text-heading">{p.product_name}</b> <span className="text-xs text-muted">target {qtyText(p.qty_plan)} · {p.done_at ? new Date(p.done_at).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }) : ""}</span></span>
                  <span className="text-xs text-muted">{rupiah(p.unit_cost * Number(p.qty_made ?? 0))}</span>
                </li>
              ))}
            </ul>
          </section>
          )
        }
        recipes={
          products.length === 0 ? (
            <p className="card p-5 text-sm text-muted">Tambahkan produk dulu di <Link href="/bisnis/produk" className="font-semibold text-brand">Produk</Link>.</p>
          ) : (
            <section className="card overflow-hidden">
              <p className="px-4 pt-4 text-sm font-bold text-heading">Resep & HPP per produk<Info title="Resep & HPP">HPP = (bahan + biaya lain sekali produksi) ÷ jumlah jadi + biaya per pcs. Harga bahan berubah? HPP ikut berubah.</Info></p>
              <ul className="divide-y divide-line">
                {access.owner
                  ? pList.map((p) => <RecipeEditor key={p.id} p={p} mats={mats} />)
                  : pList.map((p) => <li key={p.id} className="p-4 text-sm"><b className="text-heading">{p.name}</b> <span className="text-muted">HPP {rupiah(recipeHpp(p.recipe, mats).hpp || p.cost)}</span></li>)}
              </ul>
            </section>
          )
        }
      />
    </>
  );
}
