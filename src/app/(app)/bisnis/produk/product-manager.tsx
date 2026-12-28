"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useActionState } from "@/lib/action-state";
import { Calculator, Check, Eye, EyeOff, FolderOpen, Gift, Images, ListChecks, Package, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { deleteShopProduct, saveShopProduct, setProductSection, toggleShopProduct } from "@/app/actions/shop";
import { SubmitButton } from "@/components/submit-button";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { FormMessage } from "@/components/ui";
import { PhotoList } from "@/components/shop/image-upload";
import type { AiState } from "@/components/shop/ai-write";
import { PhotoWrite } from "@/components/shop/photo-write";
import { PriceFields, RpInput, likeBase, pctOff, type Price } from "@/components/shop/price-fields";
import { SectionPicker } from "@/components/shop/section-picker";
import { OptionsEditor, TypeSelect, VariantRows, fitRows, rowsForSave, rowsOf, type VRow } from "@/components/shop/variant-editor";
import { BundleSheet } from "@/components/shop/bundle-sheet";
import { bundleBroken, bundleSaving } from "@/lib/bundles";
import { lowStock, partsText, qtyLabel, type ShopProduct } from "@/lib/shop";
import { MAX_VARIANTS, combos, fromPrice, guessType, productType, sameSection, sectionNames, variantLabel, type VariantOption } from "@/lib/variants";
import { BackLayer } from "@/lib/back-layer";

type Hpp = { id: string; name: string; hpp: number; price: number };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

type Props = { products: ShopProduct[]; hpp: Hpp[]; category: string; ai: AiState; plus: boolean };
const NONE = "\u0000";

export function ProductManager({ products, hpp, category, ai, plus }: Props) {
  const [edit, setEdit] = useState<ShopProduct | "new" | null>(null);
  const [sec, setSec] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [rename, setRename] = useState<string | null>(null);
  const [pack, setPack] = useState<ShopProduct | "new" | null>(null);
  const goods = products.flatMap((p) => (p.has_variants ? p.variants ?? [] : p.bundle?.length ? [] : [p]));
  const open = (p: ShopProduct) => (p.bundle?.length ? setPack(p) : setEdit(p));
  const packsWith = (p: ShopProduct) => { const ids = [p.id, ...(p.variants ?? []).map((v) => v.id)]; return products.filter((x) => x.bundle?.some((b) => ids.includes(b.id))).map((x) => x.name); };
  const names = sectionNames(products);
  const sections = names.map((name) => ({ name, count: products.filter((p) => p.section === name).length }));
  const loose = products.filter((p) => !p.section);
  const cur = sec === NONE && !loose.length ? null : sec && sec !== NONE && !names.includes(sec) ? null : sec;
  const list = cur === null ? products : cur === NONE ? loose : products.filter((p) => p.section === cur);
  const toggle = (id: string) => setPicked((l) => (l ? (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]) : l));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{products.length} produk · dipakai di Kasir & etalase · ketuk untuk mengubah</p>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <Link href="/bisnis/produk/massal" className="btn-ghost"><Images className="h-4 w-4" /> Unggah banyak</Link>
          <button type="button" onClick={() => setPack("new")} className="btn-ghost"><Gift className="h-4 w-4" /> Buat paket</button>
          <button type="button" onClick={() => setEdit("new")} className="btn-primary col-span-2"><Plus className="h-4 w-4" /> Tambah produk</button>
        </div>
      </div>
      {loose.length > 0 && names.length > 0 && !picked && (
        <button type="button" onClick={() => { setSec(NONE); setPicked(loose.map((p) => p.id)); }} className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-gold/40 bg-gold-soft p-3 text-left text-sm">
          <FolderOpen className="h-5 w-5 shrink-0 text-brand" />
          <span className="flex-1"><b className="text-heading">{loose.length} produk belum punya kategori.</b> <span className="text-muted">Rapikan sekaligus supaya pembeli mudah mencari.</span></span>
          <span className="font-bold text-brand">Rapikan</span>
        </button>
      )}
      {products.length > 0 && names.length > 0 && (
        <div className="no-scrollbar -mx-1 mb-3 flex items-center gap-2 overflow-x-auto px-1">
          {[{ k: null, t: `Semua (${products.length})` }, ...sections.map((x) => ({ k: x.name as string | null, t: `${x.name} (${x.count})` })), ...(loose.length ? [{ k: NONE as string | null, t: `Tanpa kategori (${loose.length})` }] : [])].map((x) => (
            <button key={x.t} type="button" aria-pressed={cur === x.k} onClick={() => setSec(x.k)} className={`min-h-10 shrink-0 rounded-full px-3.5 text-sm font-semibold ${cur === x.k ? "bg-brand text-white" : "border border-line bg-white text-heading"}`}>{x.t}</button>
          ))}
        </div>
      )}
      {products.length > 1 && !picked && (
        <div className="mb-3 flex gap-4 text-sm font-semibold text-brand">
          <button type="button" onClick={() => setPicked([])} className="flex min-h-9 items-center gap-1.5"><ListChecks className="h-4 w-4" /> Atur kategori sekaligus</button>
          {cur && cur !== NONE && <button type="button" onClick={() => setRename(cur)} className="flex min-h-9 items-center gap-1.5"><Pencil className="h-3.5 w-3.5" /> Ganti nama &quot;{cur}&quot;</button>}
        </div>
      )}
      {products.length === 0 ? (
        <button type="button" onClick={() => setEdit("new")} className="card flex w-full flex-col items-center border-dashed p-10 text-center hover:border-brand/40">
          <Package className="h-10 w-10 text-gold" />
          <p className="mt-3 font-bold text-heading">Belum ada produk</p>
          <p className="mt-1 text-sm text-muted">Mulai dari produk terlaris Anda. Punya banyak foto? Pakai Unggah banyak.</p>
        </button>
      ) : (
        <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${picked ? "pb-56" : ""}`}>
          {list.map((p) => {
            const h = hpp.find((x) => x.id === p.fin_product_id);
            const units = p.has_variants ? p.variants ?? [] : [p];
            const cost = Number(p.cost || h?.hpp || 0);
            const tracked = units.filter((v) => v.track_stock);
            const low = units.filter((v) => v.available && lowStock(v));
            const on = picked?.includes(p.id);
            return (
              <div key={p.id} className={`card flex flex-col overflow-hidden ${p.available ? "" : "opacity-60"} ${on ? "ring-2 ring-brand" : ""}`}>
                <button type="button" onClick={() => (picked ? toggle(p.id) : open(p))} aria-pressed={picked ? !!on : undefined} className="flex w-full flex-1 flex-col justify-start text-left">
                  <div className="relative aspect-square overflow-hidden bg-paper">
                    {p.photos[0] ? <img src={p.photos[0]} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <Package className="absolute inset-0 m-auto h-8 w-8 text-line" />}
                    {!!p.bundle?.length && <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white"><Gift className="h-3 w-3" />Paket</span>}
                    {p.featured && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-heading"><Star className="h-3 w-3" />Unggulan</span>}
                    {picked && <span className={`absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full border-2 border-white ${on ? "bg-brand text-white" : "bg-black/30"}`}>{on && <Check className="h-4 w-4" />}</span>}
                    {!p.available && <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-[11px] font-bold text-white">Disembunyikan</span>}
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-semibold text-heading">{p.name}</p>
                    <p className="mt-1 font-bold text-brand">{fromPrice(p)}{rp(p.price)}{p.unit && <span className="text-xs font-normal text-muted"> /{p.unit}</span>}</p>
                    {Number(p.compare_price ?? 0) > p.price && <p className="text-[11px] text-muted"><s>{rp(Number(p.compare_price))}</s> <b className="text-success">-{pctOff({ init: Number(p.compare_price), price: p.price }).toLocaleString("id-ID")}%</b></p>}
                    {!!p.parts?.length && <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{bundleSaving(p) > 0 && <b className="text-success">Hemat {rp(bundleSaving(p))} · </b>}{partsText(p.parts)}</p>}
                    {bundleBroken(p) && <p className="mt-0.5 text-[11px] font-semibold text-danger">Isi paket berubah. Ketuk untuk memperbarui.</p>}
                    {p.has_variants ? <p className="mt-0.5 truncate text-[11px] text-muted">{units.length} varian · {(p.options ?? []).map((o) => o.name).join(", ")}</p> : cost > 0 && <p className={`mt-0.5 text-[11px] font-semibold ${p.price - cost > 0 ? "text-success" : "text-danger"}`}>Untung {rp(p.price - cost)}/item</p>}
                    {tracked.length > 0 && !bundleBroken(p) && <p className={`mt-0.5 text-[11px] font-semibold ${low.length || (p.bundle?.length && !Number(p.stock ?? 0)) ? "text-danger" : "text-muted"}`}>{p.bundle?.length ? "Bisa dijual " : "Stok "}{qtyLabel(tracked.reduce((n, v) => n + Number(v.stock ?? 0), 0))}{p.has_variants && low.length ? ` · ${low.length} varian menipis` : ""}</p>}
                    {p.online === false && <p className="mt-0.5 text-[11px] text-muted">Khusus kasir</p>}
                    {!p.section && <p className="mt-0.5 text-[11px] font-semibold text-brand">Tanpa kategori</p>}
                  </div>
                </button>
                {!picked && (
                  <div className="flex border-t border-line">
                    <form action={toggleShopProduct} className="flex-1">
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="on" value={p.available ? "0" : "1"} />
                      <button className="flex w-full items-center justify-center gap-1 py-2 text-[11px] min-[400px]:text-xs font-semibold text-muted hover:text-heading">{p.available ? <><EyeOff className="hidden h-3.5 w-3.5 min-[400px]:block" />Sembunyikan</> : <><Eye className="h-3.5 w-3.5" />Tampilkan</>}</button>
                    </form>
                    <button type="button" onClick={() => open(p)} className="flex flex-1 items-center justify-center gap-1 border-l border-line py-2 text-xs font-semibold text-muted hover:text-heading"><Pencil className="h-3.5 w-3.5" />Ubah</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {picked && <SectionBar count={picked.length} total={list.length} onAll={() => setPicked(list.length === picked.length ? [] : list.map((p) => p.id))} ids={picked} sections={sections} suggest={productType(guessType("", "", category))?.sections ?? []} onClose={() => { setPicked(null); setSec(null); }} />}
      {rename && <RenameSection name={rename} ids={products.filter((p) => p.section === rename).map((p) => p.id)} names={names} onClose={(to) => { setRename(null); if (to !== undefined) setSec(to); }} />}
      {pack && <BundleSheet key={pack === "new" ? "new" : pack.id} bundle={pack === "new" ? null : pack} goods={goods} sections={sections} ai={ai} plus={plus} onClose={() => setPack(null)} />}
      {edit && <ProductSheet packs={edit === "new" ? [] : packsWith(edit)} key={edit === "new" ? "new" : edit.id} product={edit === "new" ? null : edit} sections={sections} hpp={hpp} category={category} ai={ai} plus={plus} startSection={cur && cur !== NONE ? cur : ""} onClose={() => setEdit(null)} />}
    </>
  );
}

/** Bilah bawah: pilih produk, lalu beri kategori sekaligus. */
function SectionBar({ count, total, onAll, ids, sections, suggest, onClose }: { count: number; total: number; onAll: () => void; ids: string[]; sections: { name: string; count: number }[]; suggest: string[]; onClose: () => void }) {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  return (
    <div className="fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-2xl border border-line bg-white p-3 shadow-lift lg:bottom-6">
      <div className="mb-2 flex items-center justify-between text-sm"><b className="text-heading">{count} produk dipilih</b><button type="button" onClick={onAll} className="min-h-9 font-semibold text-brand">{count === total ? "Lepas semua" : "Pilih semua"}</button></div>
      <SectionPicker id="bar-section" value={v} onChange={setV} list={sections} suggest={suggest} />
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={onClose} className="btn-ghost flex-1">Batal</button>
        <button type="button" disabled={busy || !count || !v.trim()} onClick={() => start(async () => { const r = await setProductSection(ids, v); if (r.error) return setErr(r.error); toast(`${r.count} produk masuk kategori ${r.section} ✓`); onClose(); })} className="btn-primary flex-1 disabled:opacity-50">{busy ? "Menyimpan…" : "Simpan kategori"}</button>
      </div>
    </div>
  );
}

function RenameSection({ name, ids, names, onClose }: { name: string; ids: string[]; names: string[]; onClose: (to?: string | null) => void }) {
  const [v, setV] = useState(name);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const merge = sameSection(v, names.filter((x) => x !== name));
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={() => onClose()}>
      <BackLayer onBack={() => onClose()} />
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md animate-rise rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-heading">Ganti nama kategori</h2>
        <input value={v} maxLength={40} onChange={(e) => setV(e.target.value)} aria-label="Nama kategori" className="input mt-3" />
        <p className="mt-2 text-xs text-muted">{merge ? <>Kategori <b>{merge}</b> sudah ada. {ids.length} produk akan digabung ke sana.</> : `Berlaku untuk ${ids.length} produk.`}</p>
        {err && <p className="mt-1 text-xs text-danger">{err}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => onClose()} className="btn-ghost flex-1">Batal</button>
          <button type="button" disabled={busy || !v.trim() || v.trim() === name} onClick={() => start(async () => { const r = await setProductSection(ids, v); if (r.error) return setErr(r.error); toast("Kategori diperbarui ✓"); onClose(r.section ?? null); })} className="btn-primary flex-1 disabled:opacity-50">{merge ? "Gabungkan" : "Simpan"}</button>
        </div>
      </div>
    </div>
  );
}

function ProductSheet({ product, packs, sections, hpp, category, ai, plus, startSection, onClose }: { product: ShopProduct | null; /** Nama paket yang berisi produk ini. */ packs: string[]; sections: { name: string; count: number }[]; hpp: Hpp[]; category: string; ai: AiState; plus: boolean; startSection: string; onClose: () => void }) {
  const [state, action] = useActionState(saveShopProduct, undefined);
  const [photos, setPhotos] = useState<string[]>(product?.photos ?? []);
  const [link, setLink] = useState(product?.fin_product_id ?? "");
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPriceRaw] = useState<Price>({ init: product?.compare_price ?? product?.price ?? 0, price: product?.price ?? 0 });
  const [section, setSection] = useState(product?.section ?? startSection);
  const [desc, setDesc] = useState(product?.description ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "");
  // Jenis produk menentukan pilihan ukuran dan satuan. Ditebak dari kategori dan nama sampai pemilik memilih sendiri.
  const [typed, setTyped] = useState<string | null>(product?.ptype ?? null);
  const type = typed ?? guessType(section, name, category);
  const info = productType(type)!;
  const [multi, setMulti] = useState(!!product?.has_variants);
  const [options, setOptions] = useState<VariantOption[]>(product?.options ?? []);
  const [rows, setRows] = useState<VRow[]>(() => rowsOf(product));
  const h = hpp.find((x) => x.id === link);
  const [cost, setCost] = useState(Number(product?.variants?.[0]?.cost ?? product?.cost ?? 0) || h?.hpp || 0);
  const [track, setTrack] = useState(!!product?.track_stock || !!product?.variants?.some((v) => v.track_stock));
  const [diff, setDiff] = useState(() => { const r = rowsOf(product); return r.some((x) => x.price !== r[0].price || x.init !== r[0].init || x.cost !== r[0].cost || !!x.sku); });
  const minNow = product?.variants?.[0]?.min_stock ?? product?.min_stock ?? 0;
  const total = combos(options).length;
  const setPrice = (v: Price) => {
    setPriceRaw(v);
    setRows((l) => l.map((r) => (diff ? { ...r, price: likeBase(r.init, v) } : { ...r, init: v.init, price: v.price })));
  };
  const changeCost = (c: number) => {
    setCost(c);
    if (!diff) setRows((l) => l.map((r) => ({ ...r, cost: c })));
  };
  const changeOptions = (o: VariantOption[]) => {
    setOptions(o);
    setRows((l) => fitRows(l, o, price, cost));
  };
  const badPrice = price.init < price.price;
  const lost = multi ? rowsOf(product).filter((r) => Number(r.stock) > 0 && !rows.some((x) => x.id === r.id)) : product?.has_variants ? rowsOf(product).filter((r) => Number(r.stock) > 0) : [];
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <BackLayer onBack={() => onClose()} />
      <form action={action} onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl lg:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-heading">{product ? "Ubah produk" : "Produk baru"}</h2>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        {product && <input type="hidden" name="id" value={product.id} />}
        <input type="hidden" name="photos" value={JSON.stringify(photos)} />
        <input type="hidden" name="price" value={price.price} />
        <input type="hidden" name="compare_price" value={price.init > price.price ? price.init : ""} />
        <input type="hidden" name="cost" value={cost} />
        <input type="hidden" name="section" value={section} />
        <input type="hidden" name="ptype" value={type} />
        <input type="hidden" name="variants" value={multi && rows.length ? JSON.stringify({ options: options.filter((o) => o.values.length), rows: rowsForSave(rows) }) : "null"} />
        <div className="space-y-4">
          <div>
            <p className="label">Foto (maks 5, foto pertama jadi utama)</p>
            <PhotoList value={photos} onChange={setPhotos} />
            <PhotoWrite ai={ai} photo={photos[0]} note={`${name} ${desc}`.trim()} sections={sections.map((x) => x.name)} onDraft={(d) => { setName(d.name); setDesc(d.description); if (!section && d.section) setSection(d.section); if (!product?.has_variants && d.type) setTyped(d.type); }} />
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
                    if (!price.init && x.price) setPrice({ init: x.price, price: x.price });
                    if (x.hpp) changeCost(x.hpp);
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
            <input id="pname" name="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={`mis. ${info.example}`} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="section">Kategori</label>
            <SectionPicker value={section} onChange={setSection} list={sections} suggest={info.sections} />
          </div>
          <PriceFields value={price} onChange={setPrice} />
          <div>
            <label className="label" htmlFor="cost">Modal per item (HPP)</label>
            <RpInput id="cost" value={cost} onChange={changeCost} placeholder="Harga beli / biaya buat 1 item" />
          </div>
          {cost > 0 && price.price > 0 && (
            <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${price.price - cost > 0 ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
              {price.price - cost > 0 ? `Untung ${rp(price.price - cost)} per item (${Math.round(((price.price - cost) / Math.max(price.price, 1)) * 100)}% dari harga yang dibayar)` : `Harga yang dibayar di bawah modal (${rp(cost)}). Anda rugi per item.`}
            </p>
          )}
          <div className="rounded-xl border border-line bg-paper/50 p-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" checked={multi} disabled={!plus && !product?.has_variants} onChange={(e) => { setMulti(e.target.checked); if (e.target.checked && !options.length) { const o = [{ name: info.options[0].name, values: [] }]; changeOptions(o); } }} className="h-4 w-4 accent-brand" /> Ada pilihan ukuran atau varian</label>
            {!multi && <p className="mt-1 text-[11px] text-muted">{info.options.slice(0, 3).map((o) => o.name).join(", ")}, dan lainnya. Stok dan harga bisa beda tiap varian.{!plus && " Khusus Plus & Pro AI."}</p>}
            {multi && (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="label text-xs" htmlFor="ptype">Jenis produk</label>
                  <TypeSelect value={type} onChange={(k) => { setTyped(k); if (!options.some((o) => o.values.length)) changeOptions([{ name: productType(k)!.options[0].name, values: [] }]); }} />
                </div>
                <OptionsEditor type={type} options={options} onChange={changeOptions} />
                {total > MAX_VARIANTS && <p className="text-xs font-semibold text-danger">Gabungannya {total} varian. Paling banyak {MAX_VARIANTS}, jadi kurangi pilihannya.</p>}
                {!product?.has_variants && product?.track_stock && Number(product.stock ?? 0) > 0 && <p className="rounded-xl bg-gold-soft p-3 text-xs text-heading">Stok sekarang {qtyLabel(Number(product.stock))}. Bagikan ke tiap varian di bawah, karena mulai sekarang stok dihitung per varian.</p>}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-line p-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" name="track_stock" checked={track} onChange={(e) => setTrack(e.target.checked)} className="h-4 w-4 accent-brand" /> Pantau stok produk ini</label>
            {track && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {!multi && <div>
                  {product?.track_stock && <input type="hidden" name="stock_was" value={String(product.stock ?? 0)} />}
                  <label className="label text-xs" htmlFor="stock">{product?.track_stock ? "Stok sekarang" : "Stok awal"}</label>
                  <input id="stock" name="stock" inputMode="decimal" defaultValue={product?.track_stock ? String(product.stock ?? 0) : ""} className="input" />
                </div>}
                <div>
                  <label className="label text-xs" htmlFor="min_stock">Ingatkan bila sisa{multi ? " (tiap varian)" : ""}</label>
                  <input id="min_stock" name="min_stock" inputMode="decimal" defaultValue={String(minNow)} className="input" />
                </div>
                <p className="col-span-2 text-[11px] text-muted">Stok berkurang otomatis setiap terjual. Untuk barang yang dibeli, pakai menu Stok › Belanja stok supaya uang keluarnya ikut tercatat. Produk buatan sendiri: isi resep di Produksi, lalu saat stok menyentuh batas ini EClub mengusulkan produksi ke tim.</p>
              </div>
            )}
          </div>
          {multi && (
            <div>
              <p className="label">Stok & harga tiap varian</p>
              <VariantRows rows={rows} onChange={setRows} base={price} cost={cost} track={track} diff={diff} setDiff={setDiff} />
            </div>
          )}
          {lost.length > 0 && <p className="rounded-xl bg-danger/10 p-3 text-xs font-semibold text-danger">{lost.length} varian yang masih ada stoknya akan dihapus: {lost.slice(0, 5).map((r) => `${variantLabel(r.values)} (sisa ${r.stock})`).join(", ")}.</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="unit">Satuan (opsional)</label>
              <input id="unit" name="unit" maxLength={20} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={info.units.join(", ")} className="input" />
              {!unit && <div className="mt-1.5 flex flex-wrap gap-1.5">{info.units.slice(0, 3).map((u) => <button key={u} type="button" onClick={() => setUnit(u)} className="rounded-full border border-line px-2.5 py-1.5 text-xs font-semibold">{u}</button>)}</div>}
            </div>
            <div className={multi ? "hidden" : ""}>
              <label className="label" htmlFor="sku">Kode / SKU (opsional)</label>
              <input id="sku" name="sku" maxLength={40} defaultValue={product?.sku ?? ""} placeholder="mis. KPI-01" className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="description">Deskripsi</label>
            <textarea id="description" name="description" rows={4} maxLength={2000} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Bahan, isi, cara pesan, lama proses." className="input" />
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={product?.featured} className="h-4 w-4 accent-brand" /> Jadikan produk unggulan</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="available" defaultChecked={product ? product.available : true} className="h-4 w-4 accent-brand" /> Aktif dijual</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="online" defaultChecked={product ? product.online !== false : true} className="h-4 w-4 accent-brand" /> Tampil di etalase online</label>
          </div>
          <FormMessage state={state} />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary flex-1" disabled={badPrice || (multi && (!rows.length || total > MAX_VARIANTS))}>{product ? "Simpan" : "Tambahkan"}</SubmitButton>
            {product && (
              <button
                type="submit"
                formAction={deleteShopProduct}
                formNoValidate
                onClick={(e) => {
                  e.preventDefault();
                  const btn = e.currentTarget;
                  askConfirm(`${product.has_variants ? "Yakin hapus produk ini beserta semua variannya?" : "Yakin hapus produk ini dari etalase?"}${packs.length ? ` Paket ${packs.join(", ")} berisi produk ini dan akan berhenti dijual sampai isinya diganti.` : ""}`).then((yes) => {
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
