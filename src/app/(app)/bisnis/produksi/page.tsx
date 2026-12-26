import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, Factory, Link2, Network, PackageCheck, Wheat } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { NoAccess } from "@/components/shop/no-access";
import { FinishProductionForm, ToTaskForm } from "@/components/biz/production-forms";
import { getAccount, isAdmin } from "@/lib/plans";
import { canShop, getMyShop } from "@/lib/shop-server";
import { getMaterials, getProductions, getShopLinks } from "@/lib/biz-connect-server";
import { PROD_STATUS, linkRoleName, qtyText, recipeHpp, type Recipe } from "@/lib/biz-connect";
import { rupiah } from "@/lib/format";
import { cancelProduction, deleteMaterial } from "@/app/actions/bisnis-terhubung";
import { BuyButton } from "@/components/shop/buy-sheet";
import { getBooks, getPockets } from "@/lib/finance-server";
import { MaterialForm, NewProductionForm, RecipeEditor } from "./produksi-client";

export const metadata = { title: "Produksi · Bisnisku" };

export default async function ProduksiPage() {
  const [{ ready, shop, products, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) redirect("/bisnis");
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
  const lowMats = mats.filter((m) => m.track_stock && m.min_stock > 0 && m.stock <= m.min_stock);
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
  }));
  const suggestOf = (p: (typeof pList)[number]) => p.reorder || Math.max(1, Number(products.find((x) => x.id === p.id)?.min_stock ?? 0) * 2 - p.stock);

  return (
    <>
      <div className="mb-5">
        <p className="eyebrow">Bisnisku</p>
        <h1 className="text-2xl font-bold text-heading">Produksi & HPP</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">Atur resep bahan supaya HPP per produk terhitung sendiri. Saat stok menipis, EClub mengusulkan produksi ke tim. Begitu jumlah jadi dikonfirmasi, stok bertambah dan bahan berkurang otomatis. <Link href="/bisnis/alur" className="inline-flex items-center gap-1 font-semibold text-brand"><Network className="h-3.5 w-3.5" /> Peta alur</Link></p>
      </div>

      {acts.length === 0 && access.owner && (
        <Link href="/bisnis/terhubung" className="mb-4 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold-soft p-4 text-sm hover:border-brand/40">
          <Link2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <span><b className="text-heading">Hubungkan Aktivitas tim produksi</b> <span className="text-muted">supaya usulan produksi bisa langsung jadi tugas, dan tim dapat notifikasi saat stok menipis.</span></span>
        </Link>
      )}

      {products.length > 0 && (
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><Factory className="h-4 w-4 text-gold" /> Buat produksi baru</h2>
          <div className="mt-3"><NewProductionForm products={pList.map((p) => ({ id: p.id, name: p.name, unit: p.unit, suggest: suggestOf(p) }))} acts={acts} /></div>
        </section>
      )}

      <section className="card mt-5 p-5">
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

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <section className="card overflow-hidden lg:col-span-3">
          <div className="p-5 pb-2">
            <h2 className="flex items-center gap-2 font-bold text-heading"><PackageCheck className="h-4 w-4 text-gold" /> Resep & HPP per produk</h2>
            <p className="mt-1 text-xs text-muted">HPP = (bahan + biaya lain sekali produksi) ÷ jumlah jadi + biaya per pcs. Harga bahan berubah? HPP ikut berubah.</p>
          </div>
          {products.length === 0 ? (
            <p className="p-5 text-sm text-muted">Tambahkan produk dulu di <Link href="/bisnis/produk" className="font-semibold text-brand">Produk</Link>.</p>
          ) : access.owner ? (
            <ul className="divide-y divide-line">{pList.map((p) => <RecipeEditor key={p.id} p={p} mats={mats} />)}</ul>
          ) : (
            <ul className="divide-y divide-line">
              {pList.map((p) => (
                <li key={p.id} className="p-4 text-sm"><b className="text-heading">{p.name}</b> <span className="text-muted">HPP {rupiah(recipeHpp(p.recipe, mats).hpp || p.cost)}</span></li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-bold text-heading"><Wheat className="h-4 w-4 text-gold" /> Bahan baku</h2>
          {mats.length > 0 && <div className="mt-3"><BuyButton products={[]} materials={mats.map((m) => ({ id: m.id, name: m.name, cost: m.price, stock: m.stock, track: m.track_stock, min: m.min_stock, unit: m.unit }))} pockets={buyFrom} defaultPocket={shop.pocket_id} label="Belanja bahan" className="btn-primary w-full" /></div>}
          {lowMats.length > 0 && (
            <p className="mt-2 flex items-start gap-2 rounded-xl bg-danger/5 p-3 text-xs text-danger"><AlertTriangle className="h-4 w-4 shrink-0" /> Bahan menipis: {lowMats.map((m) => `${m.name} (${qtyText(m.stock)} ${m.unit})`).join(", ")}</p>
          )}
          <ul className="mt-3 divide-y divide-line text-sm">
            {mats.map((m) => (
              <li key={m.id} className="py-2">
                <details>
                  <summary className="flex cursor-pointer items-center gap-2">
                    <span className="flex-1 font-semibold text-heading">{m.name}</span>
                    <span className="text-xs text-muted">{rupiah(m.price)}/{m.unit}{m.track_stock ? ` · stok ${qtyText(m.stock)}` : ""}</span>
                  </summary>
                  <div className="mt-2"><MaterialForm m={m} /></div>
                  <form action={deleteMaterial} className="mt-1 text-right">
                    <input type="hidden" name="id" value={m.id} />
                    <button className="text-xs font-semibold text-muted hover:text-danger" data-confirm={`Yakin hapus bahan ${m.name}?`}>Hapus bahan</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
          <div className="mt-3"><MaterialForm /></div>
        </section>
      </div>

      {done.length > 0 && (
        <section className="card mt-5 p-5">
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
      )}
    </>
  );
}
