"use client";

import { useEffect, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Calculator, Eye, EyeOff, Package, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { deleteShopProduct, saveShopProduct, toggleShopProduct } from "@/app/actions/shop";
import { SubmitButton } from "@/components/submit-button";
import { askConfirm } from "@/components/confirm";
import { FormMessage } from "@/components/ui";
import { MoneyInput } from "@/components/money-input";
import { PhotoList } from "@/components/shop/image-upload";
import { lowStock, qtyLabel, type ShopProduct } from "@/lib/shop";

type Hpp = { id: string; name: string; hpp: number; price: number };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function ProductManager({ products, hpp }: { products: ShopProduct[]; hpp: Hpp[] }) {
  const [edit, setEdit] = useState<ShopProduct | "new" | null>(null);
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{products.length} produk · dipakai di Kasir & etalase · ketuk untuk mengubah</p>
        <button type="button" onClick={() => setEdit("new")} className="btn-primary"><Plus className="h-4 w-4" /> Tambah produk</button>
      </div>
      {products.length === 0 ? (
        <button type="button" onClick={() => setEdit("new")} className="card flex w-full flex-col items-center border-dashed p-10 text-center hover:border-brand/40">
          <Package className="h-10 w-10 text-gold" />
          <p className="mt-3 font-bold text-heading">Belum ada produk</p>
          <p className="mt-1 text-sm text-muted">Mulai dari produk terlaris Anda. Foto yang terang dan jelas paling cepat laku.</p>
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => {
            const h = hpp.find((x) => x.id === p.fin_product_id);
            return (
              <div key={p.id} className={`card overflow-hidden ${p.available ? "" : "opacity-60"}`}>
                <button type="button" onClick={() => setEdit(p)} className="block w-full text-left">
                  <div className="relative aspect-square bg-paper">
                    {p.photos[0] ? <img src={p.photos[0]} alt="" className="h-full w-full object-cover" /> : <Package className="absolute inset-0 m-auto h-8 w-8 text-line" />}
                    {p.featured && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-heading"><Star className="h-3 w-3" />Unggulan</span>}
                    {!p.available && <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-[11px] font-bold text-white">Disembunyikan</span>}
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-semibold text-heading">{p.name}</p>
                    <p className="mt-1 font-bold text-brand">{rp(p.price)}{p.unit && <span className="text-xs font-normal text-muted"> /{p.unit}</span>}</p>
                    {(p.cost || h?.hpp || 0) > 0 && <p className={`mt-0.5 text-[11px] font-semibold ${p.price - (p.cost || h?.hpp || 0) > 0 ? "text-success" : "text-danger"}`}>Untung {rp(p.price - (p.cost || h?.hpp || 0))}/item</p>}
                    {p.track_stock && <p className={`mt-0.5 text-[11px] font-semibold ${lowStock(p) ? "text-danger" : "text-muted"}`}>Stok {qtyLabel(Number(p.stock ?? 0))}</p>}
                    {p.online === false && <p className="mt-0.5 text-[11px] text-muted">Khusus kasir</p>}
                  </div>
                </button>
                <div className="flex border-t border-line">
                  <form action={toggleShopProduct} className="flex-1">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="on" value={p.available ? "0" : "1"} />
                    <button className="flex w-full items-center justify-center gap-1 py-2 text-xs font-semibold text-muted hover:text-heading">{p.available ? <><EyeOff className="h-3.5 w-3.5" />Sembunyikan</> : <><Eye className="h-3.5 w-3.5" />Tampilkan</>}</button>
                  </form>
                  <button type="button" onClick={() => setEdit(p)} className="flex flex-1 items-center justify-center gap-1 border-l border-line py-2 text-xs font-semibold text-muted hover:text-heading"><Pencil className="h-3.5 w-3.5" />Ubah</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {edit && <ProductSheet key={edit === "new" ? "new" : edit.id} product={edit === "new" ? null : edit} sections={[...new Set(products.map((p) => p.section).filter((x): x is string => !!x))]} hpp={hpp} onClose={() => setEdit(null)} />}
    </>
  );
}

function ProductSheet({ product, sections, hpp, onClose }: { product: ShopProduct | null; sections: string[]; hpp: Hpp[]; onClose: () => void }) {
  const [state, action] = useActionState(saveShopProduct, undefined);
  const [photos, setPhotos] = useState<string[]>(product?.photos ?? []);
  const [link, setLink] = useState(product?.fin_product_id ?? "");
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price ?? 0);
  const h = hpp.find((x) => x.id === link);
  const [cost, setCost] = useState(product?.cost || h?.hpp || 0);
  const [track, setTrack] = useState(!!product?.track_stock);
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <form action={action} onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl lg:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-heading">{product ? "Ubah produk" : "Produk baru"}</h2>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        {product && <input type="hidden" name="id" value={product.id} />}
        <input type="hidden" name="photos" value={JSON.stringify(photos)} />
        <div className="space-y-4">
          <div>
            <p className="label">Foto (maks 5, foto pertama jadi utama)</p>
            <PhotoList value={photos} onChange={setPhotos} />
          </div>
          {hpp.length > 0 && (
            <div className="rounded-xl bg-gold-soft/60 p-3">
              <label className="label flex items-center gap-1.5 text-xs" htmlFor="fin_product_id"><Calculator className="h-3.5 w-3.5" />Ambil dari Kalkulator HPP</label>
              <select
                id="fin_product_id"
                name="fin_product_id"
                value={link}
                onChange={(e) => {
                  setLink(e.target.value);
                  const x = hpp.find((y) => y.id === e.target.value);
                  if (x) {
                    if (!name) setName(x.name);
                    if (!price && x.price) setPrice(x.price);
                    if (x.hpp) setCost(x.hpp);
                  }
                }}
                className="input bg-white"
              >
                <option value="">Tidak disambungkan</option>
                {hpp.map((x) => <option key={x.id} value={x.id}>{x.name} · HPP {rp(x.hpp)}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="pname">Nama produk</label>
            <input id="pname" name="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Nasi box ayam bakar" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="section">Kelompok di etalase (opsional)</label>
            <input id="section" name="section" list="kelompok" maxLength={40} defaultValue={product?.section ?? ""} placeholder="mis. Minuman, Paket hemat, Servis ringan" className="input" />
            <datalist id="kelompok">{sections.map((x) => <option key={x} value={x} />)}</datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="price">Harga jual</label>
              <MoneyInput key={`p-${link}`} id="price" name="price" defaultValue={price} onValue={setPrice} />
            </div>
            <div>
              <label className="label" htmlFor="compare_price">Harga coret (opsional)</label>
              <MoneyInput id="compare_price" name="compare_price" defaultValue={product?.compare_price ?? undefined} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="cost">Modal per item (HPP)</label>
            <MoneyInput key={`c-${link}-${cost === (h?.hpp ?? -1)}`} id="cost" name="cost" defaultValue={cost} onValue={setCost} placeholder="Harga beli / biaya buat 1 item" />
          </div>
          {cost > 0 && price > 0 && (
            <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${price - cost > 0 ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
              {price - cost > 0 ? `Untung ${rp(price - cost)} per item (${Math.round(((price - cost) / Math.max(price, 1)) * 100)}% dari harga jual)` : `Harga jual di bawah modal (${rp(cost)}). Anda rugi per item.`}
            </p>
          )}
          <div className="rounded-xl border border-line p-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" name="track_stock" checked={track} onChange={(e) => setTrack(e.target.checked)} className="h-4 w-4 accent-brand" /> Pantau stok produk ini</label>
            {track && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs" htmlFor="stock">{product?.track_stock ? "Stok sekarang" : "Stok awal"}</label>
                  <input id="stock" name="stock" inputMode="decimal" defaultValue={product?.track_stock ? String(product.stock ?? 0) : ""} className="input" />
                </div>
                <div>
                  <label className="label text-xs" htmlFor="min_stock">Ingatkan bila sisa</label>
                  <input id="min_stock" name="min_stock" inputMode="decimal" defaultValue={String(product?.min_stock ?? 0)} className="input" />
                </div>
                <p className="col-span-2 text-[11px] text-muted">Stok berkurang otomatis setiap terjual. Untuk barang yang dibeli, pakai menu Stok › Belanja stok supaya uang keluarnya ikut tercatat. Produk buatan sendiri: isi resep di Produksi, lalu saat stok menyentuh batas ini EClub mengusulkan produksi ke tim.</p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="unit">Satuan (opsional)</label>
              <input id="unit" name="unit" maxLength={20} defaultValue={product?.unit ?? ""} placeholder="porsi, pcs, kg" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="sku">Kode / SKU (opsional)</label>
              <input id="sku" name="sku" maxLength={40} defaultValue={product?.sku ?? ""} placeholder="mis. KPI-01" className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="description">Deskripsi</label>
            <textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={product?.description ?? ""} placeholder="Bahan, ukuran, varian, cara pesan, lama proses." className="input" />
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={product?.featured} className="h-4 w-4 accent-brand" /> Jadikan produk unggulan</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="available" defaultChecked={product ? product.available : true} className="h-4 w-4 accent-brand" /> Aktif dijual</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="online" defaultChecked={product ? product.online !== false : true} className="h-4 w-4 accent-brand" /> Tampil di etalase online</label>
          </div>
          <FormMessage state={state} />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary flex-1">{product ? "Simpan" : "Tambahkan"}</SubmitButton>
            {product && (
              <button
                type="submit"
                formAction={deleteShopProduct}
                formNoValidate
                onClick={(e) => {
                  e.preventDefault();
                  const btn = e.currentTarget;
                  askConfirm("Yakin hapus produk ini dari etalase?").then((yes) => {
                    if (!yes || !btn.form) return;
                    btn.form.requestSubmit(btn);
                    setTimeout(onClose, 300);
                  });
                }}
                className="btn-ghost text-danger"
              >
                <Trash2 className="h-4 w-4" /> Hapus
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
