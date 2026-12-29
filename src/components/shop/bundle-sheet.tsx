"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Gift, Loader2, Lock, Minus, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import { deleteShopProduct, saveBundle } from "@/app/actions/shop";
import { askConfirm } from "@/components/confirm";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { AiState } from "@/components/shop/ai-write";
import { PhotoList } from "@/components/shop/image-upload";
import { RpInput } from "@/components/shop/price-fields";
import { SectionPicker } from "@/components/shop/section-picker";
import { useActionState } from "@/lib/action-state";
import { MAX_BUNDLE, bundleMath, type BundleIdea, type BundleItem } from "@/lib/bundles";
import { qtyLabel, type ShopProduct } from "@/lib/shop";
import { fromPrice } from "@/lib/variants";
import { BackLayer } from "@/lib/back-layer";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** "Rp50.000 · 5 ukuran · stok 12" */
const about = (p: ShopProduct) => {
  const kids = p.has_variants ? (p.variants ?? []).filter((v) => v.variant_on !== false) : [p];
  const tracked = kids.length > 0 && kids.every((v) => v.track_stock);
  return `${fromPrice(p)}${rp(p.price)}${p.has_variants ? ` · ${kids.length} ${(p.options?.length === 1 ? p.options[0].name : "varian").toLowerCase()}` : ""}${tracked ? ` · stok ${qtyLabel(kids.reduce((n, v) => n + Math.max(0, Number(v.stock ?? 0)), 0))}` : ""}`;
};

function Box({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl lg:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-heading"><Gift className="h-5 w-5 text-gold" /> {title}</h2>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Contoh paket untuk yang belum berlangganan. Bukan produk sungguhan. */
export function BundleSample() {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold text-muted">Contoh paket di Bisnisku</p>
      <div className="mt-2 flex gap-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-3xl" aria-hidden>🎁</span>
        <div className="min-w-0 flex-1 text-sm">
          <b className="text-heading">Paket Santai</b>
          <p><b className="text-brand">Rp92.000</b> <s className="text-xs text-muted">Rp100.000</s> <span className="rounded-full bg-success/10 px-1.5 py-0.5 text-[11px] font-bold text-success">Hemat Rp8.000</span></p>
          <p className="mt-1 text-xs text-muted">Isi: 1x Kaos polos (S, M, L), 1x Topi (stok 4)</p>
          <p className="mt-2 rounded-xl bg-paper p-2 text-xs text-heading">Pembeli memilih ukuran kaosnya sendiri. Terjual 1 paket ukuran M, stok kaos M berkurang 1 dan topi berkurang 1.</p>
        </div>
      </div>
    </div>
  );
}

/** Buat atau ubah paket. goods = semua produk selain paket, termasuk yang disembunyikan. Produk bervarian membawa variants-nya; ukurannya dipilih saat paket dijual (SQL 155). */
export function BundleSheet({ bundle, goods, sections, ai, plus, onClose }: { bundle: ShopProduct | null; goods: ShopProduct[]; sections: { name: string; count: number }[]; ai: AiState; plus: boolean; onClose: () => void }) {
  const [state, action] = useActionState(saveBundle, undefined);
  const find = (id: string) => goods.find((p) => p.id === id) ?? goods.flatMap((p) => p.variants ?? []).find((v) => v.id === id);
  const parentOf = (id: string) => goods.find((p) => p.has_variants && (p.id === id || p.variants?.some((v) => v.id === id)));
  const [items, setItems] = useState<BundleItem[]>(() => (bundle?.bundle ?? []).filter((b) => find(b.id)).map((b) => ({ id: b.id, qty: Number(b.qty) })));
  const gone = (bundle?.bundle?.length ?? 0) - (bundle?.bundle ?? []).filter((b) => find(b.id)).length;
  const [q, setQ] = useState("");
  const [name, setName] = useState(bundle?.name ?? "");
  const [price, setPrice] = useState(bundle?.price ?? 0);
  const [photos, setPhotos] = useState<string[]>(bundle?.photos ?? []);
  const [section, setSection] = useState(bundle?.section ?? "Paket hemat");
  const m = bundleMath(items, find);
  const count = items.reduce((n, x) => n + x.qty, 0);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = goods.filter((p) => !items.some((x) => x.id === p.id || p.variants?.some((v) => v.id === x.id)) && words.every((w) => [p, ...(p.variants ?? [])].some((y) => y.name.toLowerCase().includes(w) || (y.sku ?? "").toLowerCase().includes(w))));
  const setQty = (id: string, qty: number) => setItems((l) => (qty <= 0 ? l.filter((x) => x.id !== id) : l.map((x) => (x.id === id ? { ...x, qty: Math.min(999, qty) } : x))));
  const profit = price - m.cost;
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);

  if (!plus && !bundle)
    return (
      <Box title="Buat paket" onClose={onClose}>
        <p className="mb-3 text-sm text-muted">Gabungkan beberapa produk dengan harga hemat. Stok tiap isinya berkurang sendiri setiap paket terjual.</p>
        <BundleSample />
        <Link href="/paket" className="btn-primary mt-4 w-full"><Lock className="h-4 w-4" /> Buka dengan Plus</Link>
      </Box>
    );
  if (goods.length === 0)
    return <Box title="Buat paket" onClose={onClose}><p className="text-sm text-muted">Tambahkan produknya dulu. Setelah itu, gabungkan jadi paket di sini.</p><button type="button" onClick={onClose} className="btn-primary mt-4 w-full">Mengerti</button></Box>;

  return (
    <Box title={bundle ? "Ubah paket" : "Buat paket"} onClose={onClose}>
      <form action={action} className="space-y-4">
        {bundle && <input type="hidden" name="id" value={bundle.id} />}
        <input type="hidden" name="bundle" value={JSON.stringify(items)} />
        <input type="hidden" name="photos" value={JSON.stringify(photos)} />
        <input type="hidden" name="price" value={price} />
        <input type="hidden" name="section" value={section} />
        {!bundle && <Ideas ai={ai} find={find} onPick={(x) => { setItems(x.items); setName(x.name); setPrice(x.price); }} />}

        <div>
          <p className="label">1. Isi paket</p>
          {gone > 0 && <p className="mb-2 rounded-xl bg-danger/10 p-3 text-xs font-semibold text-danger">{gone} isi paket ini sudah dihapus atau berubah. Pilih gantinya, lalu simpan supaya paket bisa dijual lagi.</p>}
          {items.length > 0 && (
            <ul className="mb-2 divide-y divide-line overflow-hidden rounded-2xl border border-gold/50 bg-gold-soft/30">
              {items.map((x) => {
                const p = find(x.id)!;
                const par = parentOf(x.id);
                const sizes = (par?.variants ?? []).filter((v) => v.variant_on !== false || v.id === x.id);
                return (
                  <li key={x.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm font-semibold text-heading">{p.name}</span><span className="text-xs text-muted">{about(p)}</span></span>
                    <button type="button" aria-label={`Kurangi ${p.name}`} onClick={() => setQty(x.id, x.qty - 1)} className="grid h-10 w-10 place-items-center rounded-full bg-white">{x.qty <= 1 ? <Trash2 className="h-4 w-4 text-danger" /> : <Minus className="h-4 w-4" />}</button>
                    <b className="w-7 text-center text-sm">{qtyLabel(x.qty)}</b>
                    <button type="button" aria-label={`Tambah ${p.name}`} onClick={() => setQty(x.id, x.qty + 1)} className="grid h-10 w-10 place-items-center rounded-full bg-brand text-white"><Plus className="h-4 w-4" /></button>
                    {par && (
                      <select value={x.id} aria-label={`Ukuran ${par.name}`} onChange={(e) => setItems((l) => l.map((y) => (y.id === x.id ? { ...y, id: e.target.value } : y)))} className="input min-h-10 basis-full bg-white py-1.5 text-sm">
                        <option value={par.id}>Pembeli memilih {(par.options?.[0]?.name ?? "varian").toLowerCase()}</option>
                        {sizes.map((v) => <option key={v.id} value={v.id} disabled={v.id !== x.id && items.some((y) => y.id === v.id)}>Selalu {(v.variant_values ?? []).join(" / ") || v.name}</option>)}
                      </select>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {items.length < MAX_BUNDLE && (
            <div className="overflow-hidden rounded-2xl border border-line">
              <div className="relative border-b border-line">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Cari produk" aria-label="Cari isi paket" className="min-h-11 w-full bg-transparent pl-9 pr-3 text-sm outline-none" />
              </div>
              <ul className="max-h-52 divide-y divide-line overflow-y-auto">
                {found.slice(0, 40).map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => { setItems((l) => [...l, { id: p.id, qty: 1 }]); setQ(""); }} className="flex min-h-11 w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-paper">
                      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper text-sm font-bold text-muted">{p.photos[0] ? <img src={p.photos[0]} alt="" className="h-full w-full object-cover" /> : p.name.slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-heading">{p.name}</span><span className="text-xs text-muted">{about(p)}</span></span>
                      <Plus className="h-4 w-4 text-brand" />
                    </button>
                  </li>
                ))}
                {!found.length && <li className="p-3 text-sm text-muted">Tidak ada produk lain yang cocok.</li>}
                {found.length > 40 && <li className="p-3 text-xs text-muted">Ketik namanya untuk melihat yang lain.</li>}
              </ul>
            </div>
          )}
        </div>

        {count > 1 && (
          <p className="rounded-xl bg-paper p-3 text-sm text-heading">
            {m.stock === null ? "Stok isinya belum dipantau, jadi paket bisa dijual tanpa batas." : <>Bisa dijual <b>{qtyLabel(m.stock)} paket</b>{m.limit ? `, mengikuti stok ${m.limit}` : ""}.</>}
            <span className="block text-xs text-muted">Stok paket dihitung dari isinya. {items.some((x) => find(x.id)?.has_variants) ? "Pembeli atau kasir memilih ukurannya saat paket dijual, dan stok ukuran itu yang berkurang." : "Setiap paket terjual, stok tiap isinya berkurang sendiri."}</span>
          </p>
        )}

        <div>
          <label className="label" htmlFor="bname">2. Nama paket</label>
          <input id="bname" name="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Paket Hemat Berdua" className="input" />
        </div>

        <div>
          <label className="label" htmlFor="bprice">3. Harga paket</label>
          {m.normal > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted">Harga satuan {rp(m.normal)}.</span>
              {[5, 10, 15, 20].map((d) => { const v = Math.round((m.normal * (1 - d / 100)) / 500) * 500; return v > 0 && <button key={d} type="button" aria-pressed={price === v} onClick={() => setPrice(v)} className={`min-h-9 rounded-full px-3 font-bold ${price === v ? "bg-brand text-white" : "border border-line text-heading"}`}>Hemat {d}%</button>; })}
            </div>
          )}
          <RpInput id="bprice" value={price} onChange={setPrice} placeholder="Harga yang dibayar pembeli" />
          {price > 0 && m.normal > 0 && (
            <p className="mt-2 text-xs text-heading">{price < m.normal ? <>Pembeli melihat: <s className="text-muted">{rp(m.normal)}</s> <b className="text-brand">{rp(price)}</b> <b className="text-success">Hemat {rp(m.normal - price)}</b></> : "Harga paket belum lebih murah dari harga satuannya, jadi tulisan Hemat tidak tampil."}</p>
          )}
          {price > 0 && count > 1 && (m.noCost.length ? <p className="mt-2 rounded-xl bg-gold-soft p-3 text-xs text-heading">Modal {m.noCost.slice(0, 3).join(", ")} belum diisi, jadi untung paket belum tepat.</p> : <p className={`mt-2 rounded-xl px-3 py-2 text-sm font-semibold ${profit > 0 ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{profit > 0 ? `Untung ${rp(profit)} per paket (modal ${rp(m.cost)})` : `Harga ini tidak menutup modal isinya (${rp(m.cost)}).`}</p>)}
        </div>

        <details className="rounded-xl border border-line p-3" open={!!bundle}>
          <summary className="cursor-pointer text-sm font-semibold text-heading">Foto, kategori & deskripsi (opsional)</summary>
          <div className="mt-3 space-y-4">
            <div><PhotoList value={photos} onChange={setPhotos} />{!photos.length && <p className="mt-1 text-xs text-muted">Dikosongkan? Foto isinya dipakai otomatis.</p>}</div>
            <div><label className="label" htmlFor="bsection">Kategori</label><SectionPicker id="bsection" value={section} onChange={setSection} list={sections} suggest={["Paket hemat", "Hampers"]} /></div>
            <div><label className="label" htmlFor="bdesc">Deskripsi</label><textarea id="bdesc" name="description" rows={3} maxLength={2000} defaultValue={bundle?.description ?? ""} placeholder="Isi paket sudah tampil sendiri. Tambahkan cerita atau cara pesannya." className="input" /></div>
          </div>
        </details>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="available" defaultChecked={bundle ? bundle.available || gone > 0 : true} className="h-4 w-4 accent-brand" /> Aktif dijual</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="online" defaultChecked={bundle ? bundle.online !== false : true} className="h-4 w-4 accent-brand" /> Tampil di etalase online</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={bundle?.featured} className="h-4 w-4 accent-brand" /> Unggulan</label>
        </div>
        <FormMessage state={state} />
        <div className="flex gap-2">
          <SubmitButton className="btn-primary flex-1" disabled={count <= 1 || !price || !name.trim()}><Check className="h-4 w-4" /> {bundle ? "Simpan" : "Buat paket"}</SubmitButton>
          {bundle && (
            <button
              type="submit"
              formAction={deleteShopProduct}
              formNoValidate
              onClick={(e) => {
                e.preventDefault();
                const btn = e.currentTarget;
                askConfirm("Yakin hapus paket ini? Produk di dalamnya tetap ada.").then((yes) => {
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
        {count <= 1 && <p className="text-center text-xs text-muted">Pilih minimal 2 barang dulu.</p>}
      </form>
    </Box>
  );
}

/** Pro AI: saran paket dari barang yang sering dibeli bersama. Paket lain melihat tombolnya terkunci. */
function Ideas({ ai, find, onPick }: { ai: AiState; find: (id: string) => ShopProduct | undefined; onPick: (x: BundleIdea) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ideas, setIdeas] = useState<BundleIdea[]>([]);
  if (ai === "off") return null;
  if (ai === "locked") return <Link href="/paket" className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand"><Lock className="h-3.5 w-3.5" /> Saran paket yang cocok dari penjualan Anda · Pro AI</Link>;
  const ask = async () => {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/ai/paket", { method: "POST" }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { ideas?: BundleIdea[]; error?: string } | null;
    setBusy(false);
    if (!d?.ideas) return setErr(d?.error ?? "Koneksi terputus. Coba lagi.");
    setIdeas(d.ideas);
  };
  return (
    <div>
      <button type="button" disabled={busy} onClick={ask} className="flex min-h-10 items-center gap-1.5 rounded-full bg-gold-soft px-4 text-xs font-bold text-brand-deep disabled:opacity-60">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold" />} {busy ? "Melihat penjualan Anda…" : "Sarankan paket (1 kredit)"}</button>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
      {ideas.length > 0 && (
        <ul className="mt-2 space-y-2">
          {ideas.map((x, i) => (
            <li key={i}>
              <button type="button" onClick={() => onPick(x)} className="w-full rounded-2xl border border-gold/50 p-3 text-left text-sm hover:bg-gold-soft/40">
                <b className="text-heading">{x.name}</b> <b className="text-brand">{rp(x.price)}</b>
                <span className="block text-xs text-heading">{x.items.map((y) => `${y.qty}x ${find(y.id)?.name ?? "barang"}`).join(", ")}</span>
                <span className="block text-xs text-muted">{x.reason}</span>
              </button>
            </li>
          ))}
          <li className="text-xs text-muted">Ketuk salah satu untuk mengisinya. Belum tersimpan, periksa dulu.</li>
        </ul>
      )}
    </div>
  );
}
