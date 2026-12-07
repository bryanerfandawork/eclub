"use client";

import { useActionState, useEffect, useState } from "react";
import { Calculator, Eye, EyeOff, Package, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { deleteShopProduct, saveShopProduct, toggleShopProduct } from "@/app/actions/shop";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { MoneyInput } from "@/components/money-input";
import { PhotoList } from "@/components/shop/image-upload";
import type { ShopProduct } from "@/lib/shop";

type Hpp = { id: string; name: string; hpp: number; price: number };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function ProductManager({ products, hpp }: { products: ShopProduct[]; hpp: Hpp[] }) {
  const [edit, setEdit] = useState<ShopProduct | "new" | null>(null);
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{products.length} produk · ketuk untuk mengubah</p>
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
                    {h && h.hpp > 0 && <p className={`mt-0.5 text-[11px] font-semibold ${p.price - h.hpp > 0 ? "text-success" : "text-danger"}`}>Untung {rp(p.price - h.hpp)}/item</p>}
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
      {edit && <ProductSheet key={edit === "new" ? "new" : edit.id} product={edit === "new" ? null : edit} hpp={hpp} onClose={() => setEdit(null)} />}
    </>
  );
}

function ProductSheet({ product, hpp, onClose }: { product: ShopProduct | null; hpp: Hpp[]; onClose: () => void }) {
  const [state, action] = useActionState(saveShopProduct, undefined);
  const [photos, setPhotos] = useState<string[]>(product?.photos ?? []);
  const [link, setLink] = useState(product?.fin_product_id ?? "");
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price ?? 0);
  const h = hpp.find((x) => x.id === link);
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
          {h && h.hpp > 0 && (
            <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${price - h.hpp > 0 ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
              {price - h.hpp > 0 ? `Untung ${rp(price - h.hpp)} per item (${Math.round(((price - h.hpp) / Math.max(price, 1)) * 100)}% dari harga jual)` : `Harga jual di bawah HPP (${rp(h.hpp)}). Anda rugi per item.`}
            </p>
          )}
          <div>
            <label className="label" htmlFor="unit">Satuan (opsional)</label>
            <input id="unit" name="unit" maxLength={20} defaultValue={product?.unit ?? ""} placeholder="mis. porsi, pcs, kg, sesi" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="description">Deskripsi</label>
            <textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={product?.description ?? ""} placeholder="Bahan, ukuran, varian, cara pesan, lama proses." className="input" />
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={product?.featured} className="h-4 w-4 accent-brand" /> Jadikan produk unggulan</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="available" defaultChecked={product ? product.available : true} className="h-4 w-4 accent-brand" /> Tampilkan di etalase</label>
          </div>
          <FormMessage state={state} />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary flex-1">{product ? "Simpan" : "Tambahkan"}</SubmitButton>
            {product && (
              <button
                type="submit"
                formAction={deleteShopProduct}
                formNoValidate
                onClick={(e) => { if (!window.confirm("Hapus produk ini dari etalase?")) e.preventDefault(); else setTimeout(onClose, 300); }}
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
