"use client";

import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Minus, Package, Plus, Search, ShoppingBag, Tag, X } from "lucide-react";
import { checkMemberCode, placeOrder } from "@/app/actions/shop";
import { Turnstile } from "@/components/turnstile";
import { track } from "./shop-extras";
import { ProductCard } from "@/components/shop/product-card";
import { VariantPicker } from "@/components/shop/variant-picker";
import { fromPrice } from "@/lib/variants";
import { autoPick, bundleSaving, needsPick, pickKey, pickMax, pickOk, pickWord, pickedParts, readKey, type BundleItem } from "@/lib/bundles";
import { BundlePicker } from "@/components/shop/bundle-picker";
import { ItemNote } from "@/components/shop/item-note";
import { TIER_LABEL, orderWaText, partsText, pctLabel, priceAfter, qtyLabel, type ShopProduct } from "@/lib/shop";
import { BackLayer } from "@/lib/back-layer";

type ShopInfo = { id: string; slug: string; name: string; whatsapp: string | null; accent: string; published: boolean };
/** Jumlah terbanyak yang bisa dipesan, dihitung di halaman (withOrderMax, lib/shop.ts). */
const maxOf = (p: ShopProduct) => p.order_max ?? 999;
/** Satu baris keranjang. key = id barang, atau id paket + ukuran yang dipilih. */
type FrontLine = { key: string; p: ShopProduct; qty: number; max: number; pick?: BundleItem[] };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function ShopFront({ shop, products, disc, tier, buyer, isOwner, closed, itemNote }: { shop: ShopInfo; products: ShopProduct[]; disc: number; tier: string | null; buyer: { name: string; wa: string }; isOwner: boolean; /** Pesan bila toko sedang tutup (SQL 133). */ closed?: string | null; /** SQL 144: catatan per barang. */ itemNote?: boolean }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [view, setView] = useState<ShopProduct | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [q, setQ] = useState("");
  const key = `eclub_cart_${shop.id}`;
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setCart(JSON.parse(raw));
    } catch {}
  }, [key]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(cart));
    } catch {}
  }, [cart, key]);
  const add = (id: string, n = 1) => setCart((c) => {
    const { id: pid, pick } = readKey(id);
    const p = items.find((x) => x.id === pid);
    const top = p ? pickMax(p, pick ?? [], maxOf(p)) : 999;
    const v = Math.max(0, Math.min(top, Math.min(top, c[id] ?? 0) + n));
    const next = { ...c, [id]: v };
    if (!v) delete next[id];
    return next;
  });
  // Yang bisa dipesan: produk biasa dan tiap varian. Produk bervarian harus dipilih ukurannya dulu.
  const items = useMemo(() => products.flatMap((p) => (p.has_variants ? (p.variants ?? []).filter((v) => v.available) : maxOf(p) > 0 ? [p] : [])), [products]);
  const lines = items.flatMap((p): FrontLine[] =>
    Object.keys(cart).flatMap((key) => {
      const { id, pick } = readKey(key);
      if (id !== p.id || !cart[key] || !pickOk(p, pick)) return [];
      const max = pickMax(p, pick ?? [], maxOf(p));
      return max > 0 ? [{ key, p, max, pick, qty: Math.min(cart[key], max) }] : [];
    }),
  );
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const sub = lines.reduce((n, l) => n + l.p.price * l.qty, 0);
  const total = sub - Math.floor((sub * disc) / 100);
  // Kelompok produk / menu (SQL 133), urut sesuai kemunculan pertama.
  const [sec, setSec] = useState("");
  const sections = useMemo(() => [...new Set(products.map((p) => p.section).filter((x): x is string => !!x))], [products]);
  const list = useMemo(() => products.filter((p) => (!q || p.name.toLowerCase().includes(q.toLowerCase())) && (!sec || p.section === sec)), [products, q, sec]);

  return (
    <>
      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-heading">Produk <span className="text-sm font-normal text-muted">({products.length})</span></h2>
        {products.length > 6 && (
          <label className="flex w-48 items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm sm:w-64">
            <Search className="h-4 w-4 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari produk" className="w-full bg-transparent outline-none" />
          </label>
        )}
      </div>
      {sections.length > 0 && (
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          {["", ...sections].map((x) => <button key={x} type="button" onClick={() => setSec(x)} aria-pressed={sec === x} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${sec === x ? "text-white" : "border border-line bg-white text-heading"}`} style={sec === x ? { background: shop.accent } : undefined}>{x || "Semua"}</button>)}
        </div>
      )}
      {list.length === 0 ? (
        <div className="card mt-4 flex flex-col items-center p-10 text-center text-sm text-muted">
          <Package className="h-10 w-10 text-gold" />
          <p className="mt-2">{products.length ? "Produk tidak ditemukan." : "Produk segera hadir. Hubungi penjual lewat WhatsApp untuk bertanya."}</p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          {list.map((p) => {
            const sold = maxOf(p) <= 0;
            const saving = bundleSaving(p);
            const varian = needsPick(p) ? pickWord(p) : (p.options?.[0]?.name ?? "varian");
            const kids = p.has_variants ? (p.variants ?? []).filter((v) => v.available) : [];
            const choose = needsPick(p);
            const picked = choose ? lines.reduce((s, l) => (l.p.id === p.id ? s + l.qty : s), 0) : kids.reduce((s, v) => s + (cart[v.id] ?? 0), 0);
            const btn = "btn h-10 w-full px-2 py-0 text-[13px]";
            return (
              <ProductCard
                key={p.id}
                name={p.name}
                photo={p.photos[0]}
                icon={<Package className="h-10 w-10" />}
                price={priceAfter(p.price, disc)}
                strike={disc > 0 ? p.price : p.compare_price}
                from={!!fromPrice(p)}
                unit={p.unit}
                color={shop.accent}
                soldOut={sold}
                onOpen={() => setView(p)}
                badge={disc > 0 ? <span className="absolute left-2 top-2 rounded-full bg-success px-2 py-0.5 text-[10px] font-bold text-white">Member -{pctLabel(disc)}</span> : p.featured ? <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-heading">Unggulan</span> : null}
                info={saving > 0 ? <b className="text-success">Paket hemat {rp(saving)}</b> : p.parts?.length ? `Isi: ${partsText(p.parts)}` : p.has_variants ? `${kids.length} pilihan` : null}
                footer={
                  sold ? (
                    <button type="button" disabled className={`${btn} bg-paper text-muted`}>Habis</button>
                  ) : p.has_variants || choose ? (
                    <button type="button" onClick={() => setView(p)} className={`${btn} text-white`} style={{ background: shop.accent }}><span className="truncate">{picked ? `${picked} dipilih` : `Pilih ${varian.toLowerCase()}`}</span></button>
                  ) : cart[p.id] ? (
                    <div className="flex h-10 items-center justify-between rounded-xl border border-line">
                      <button type="button" onClick={() => add(p.id, -1)} className="grid h-9 w-9 place-items-center" aria-label="Kurangi"><Minus className="h-4 w-4" /></button>
                      <span className="text-sm font-bold">{cart[p.id]}</span>
                      <button type="button" disabled={cart[p.id] >= maxOf(p)} onClick={() => add(p.id)} className="grid h-9 w-9 place-items-center disabled:opacity-30" aria-label="Tambah"><Plus className="h-4 w-4" /></button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => add(p.id)} className={`${btn} text-white`} style={{ background: shop.accent }}><Plus className="h-4 w-4" /> Pesan</button>
                  )
                }
              />
            );
          })}
        </div>
      )}

      {count > 0 && !checkout && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-5">
          <button type="button" onClick={() => setCheckout(true)} className="mx-auto flex w-full max-w-xl animate-rise items-center gap-3 rounded-2xl px-5 py-4 text-left text-white shadow-lift" style={{ background: shop.accent }}>
            <span className="relative"><ShoppingBag className="h-6 w-6" /><span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-bold" style={{ color: shop.accent }}>{count}</span></span>
            <span className="flex-1">
              <span className="block text-xs text-white/80">{disc > 0 ? `Sudah termasuk diskon member ${pctLabel(disc)}` : `${count} item`}</span>
              <span className="block text-lg font-extrabold">{rp(total)}</span>
            </span>
            <span className="rounded-xl bg-white/20 px-4 py-2 text-sm font-bold">Pesan sekarang</span>
          </button>
        </div>
      )}

      {view && <ProductSheet p={view} disc={disc} accent={shop.accent} qtyOf={(id) => cart[id] ?? 0} onAdd={(id, n) => add(id, n)} onPack={(pick) => { add(pickKey(view.id, pick)); setView(null); }} onClose={() => setView(null)} onCheckout={() => { setView(null); setCheckout(true); }} />}
      {checkout && <Checkout shop={shop} lines={lines} sub={sub} disc={disc} tier={tier} buyer={buyer} isOwner={isOwner} closed={closed} itemNote={itemNote} onAdd={add} onClose={() => setCheckout(false)} onDone={() => setCart({})} />}
    </>
  );
}

function ProductSheet({ p, disc, accent, qtyOf, onAdd, onPack, onClose, onCheckout }: { /** Paket yang ukurannya sudah dipilih. */ onPack: (pick: BundleItem[]) => void; p: ShopProduct; disc: number; accent: string; qtyOf: (id: string) => number; onAdd: (id: string, n: number) => void; onClose: () => void; onCheckout: () => void }) {
  const [i, setI] = useState(0);
  const choose = needsPick(p);
  const [pick, setPick] = useState<BundleItem[]>(() => autoPick(p));
  const photos = p.photos.length ? p.photos : [];
  const qtyMax = maxOf(p);
  const qty = p.has_variants ? (p.variants ?? []).reduce((n, v) => n + qtyOf(v.id), 0) : qtyOf(p.id);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <div onClick={(e) => e.stopPropagation()} className="max-h-[94dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white sm:rounded-3xl">
        <div className="relative aspect-square bg-paper">
          {photos[i] ? <img src={photos[i]} alt={p.name} className="absolute inset-0 h-full w-full object-cover" /> : <Package className="absolute inset-0 m-auto h-14 w-14 text-line" />}
          <button type="button" onClick={onClose} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow" aria-label="Tutup"><X className="h-5 w-5" /></button>
          {photos.length > 1 && (
            <>
              <button type="button" onClick={() => setI((i - 1 + photos.length) % photos.length)} className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronLeft className="h-5 w-5" /></button>
              <button type="button" onClick={() => setI((i + 1) % photos.length)} className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronRight className="h-5 w-5" /></button>
              <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">{photos.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-white" : "w-1.5 bg-white/60"}`} />)}</div>
            </>
          )}
        </div>
        <div className="p-5">
          <h3 className="break-words text-xl font-bold text-heading">{p.name}</h3>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold" style={{ color: accent }}>{fromPrice(p)}{rp(priceAfter(p.price, disc))}</span>
            {disc > 0 ? <span className="text-sm text-muted line-through">{rp(p.price)}</span> : p.compare_price && p.compare_price > p.price ? <span className="text-sm text-muted line-through">{rp(p.compare_price)}</span> : null}
            {p.unit && <span className="text-sm text-muted">/{p.unit}</span>}
          </div>
          {disc > 0 && <p className="mt-1 text-xs font-semibold text-success">Harga member, hemat {pctLabel(disc)}</p>}
          {!!p.parts?.length && (
            <div className="mt-4 rounded-2xl border border-line p-3 text-sm">
              <p className="font-bold text-heading">Isi paket{bundleSaving(p) > 0 && <span className="ml-1.5 rounded-full bg-success/10 px-2 py-0.5 text-xs text-success">Hemat {rp(bundleSaving(p))}</span>}</p>
              <ul className="mt-1.5 space-y-1">{p.parts.map((x) => <li key={x.id} className="flex gap-2"><b className="w-8 shrink-0 text-heading">{qtyLabel(Number(x.qty))}x</b><span>{x.name}</span></li>)}</ul>
              {p.track_stock && <p className={`mt-2 text-xs ${qtyMax > 0 ? "text-muted" : "font-bold text-danger"}`}>{qtyMax > 0 ? `Sisa ${qtyLabel(qtyMax)} paket` : "Paket sedang habis"}</p>}
            </div>
          )}
          {!p.parts?.length && p.order_max !== undefined && !p.has_variants && qtyMax <= 5 && <p className={`mt-3 text-sm ${qtyMax > 0 ? "text-muted" : "font-bold text-danger"}`}>{qtyMax > 0 ? `Sisa ${qtyLabel(qtyMax)}` : "Sedang habis"}</p>}
          {p.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink">{p.description}</p>}
          {p.has_variants && <div className="mt-5"><VariantPicker product={p} strict={(p.variants ?? []).some((v) => v.order_max !== undefined)} accent={accent} qtyOf={qtyOf} priceOf={(v) => priceAfter(v.price, disc)} onAdd={(v, n) => onAdd(v.id, n)} /></div>}
          {choose && qtyMax > 0 && <div className="mt-5"><BundlePicker product={p} pick={pick} onChange={setPick} strict accent={accent} /></div>}
          {choose ? (
            <button type="button" disabled={qtyMax <= 0 || !pickOk(p, pick)} onClick={() => onPack(pick)} className="btn mt-5 w-full py-3 text-white disabled:opacity-50" style={{ background: accent }}>{qtyMax <= 0 ? "Sedang habis" : pickOk(p, pick) ? "Tambah ke pesanan" : `Pilih ${pickWord(p, pick)} dulu`}</button>
          ) : <div className="mt-5 flex items-center gap-3">
            {!p.has_variants && <div className="flex items-center rounded-full border border-line">
              <button type="button" onClick={() => onAdd(p.id, -1)} disabled={!qty} className="grid h-11 w-11 place-items-center disabled:opacity-30"><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center font-bold">{qty}</span>
              <button type="button" disabled={qty >= qtyMax} onClick={() => onAdd(p.id, 1)} className="grid h-11 w-11 place-items-center disabled:opacity-30"><Plus className="h-4 w-4" /></button>
            </div>}
            <button type="button" disabled={qtyMax <= 0 || (!!p.has_variants && !qty)} onClick={() => (qty ? onCheckout() : onAdd(p.id, 1))} className="btn flex-1 py-3 text-white disabled:opacity-50" style={{ background: accent }}>{qty ? `Lanjut pesan${p.has_variants ? ` (${qty})` : ""}` : p.has_variants ? `Pilih ${(p.options?.[0]?.name ?? "varian").toLowerCase()} dulu` : qtyMax <= 0 ? "Sedang habis" : "Tambah ke pesanan"}</button>
          </div>}
        </div>
      </div>
    </div>
  );
}

function Checkout({ shop, lines, sub, disc, tier, buyer, isOwner, closed, itemNote, onAdd, onClose, onDone }: { shop: ShopInfo; lines: FrontLine[]; sub: number; disc: number; tier: string | null; buyer: { name: string; wa: string }; isOwner: boolean; closed?: string | null; itemNote?: boolean; onAdd: (id: string, n: number) => void; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(buyer.name);
  const [wa, setWa] = useState(buyer.wa);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string; url: string } | null>(null);
  const [promo, setPromo] = useState("");
  const [applied, setApplied] = useState<{ code: string; name: string; tier: string; pct: number } | null>(null);
  const [checking, setChecking] = useState(false);
  const [promoErr, setPromoErr] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState("");
  const [tries, setTries] = useState(0);
  const pct = applied ? applied.pct : disc;
  async function applyCode() {
    setChecking(true);
    setPromoErr(null);
    const r = await checkMemberCode(shop.id, promo);
    setChecking(false);
    if (!r.ok) return setPromoErr(r.error ?? "Kode tidak dikenal.");
    setApplied({ code: promo.trim(), name: r.name ?? "Member", tier: r.tier ?? "free", pct: r.pct ?? 0 });
    if (!r.pct) setPromoErr(`Kode valid (${TIER_LABEL[r.tier ?? "free"]}), tapi toko ini belum memberi diskon untuk tingkat tersebut.`);
  }
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("eclub_buyer") ?? "{}");
      if (!buyer.name && s.name) setName(s.name);
      if (!buyer.wa && s.wa) setWa(s.wa);
      if (s.address) setAddress(s.address);
    } catch {}
  }, [buyer.name, buyer.wa]);
  const discount = Math.floor((sub * pct) / 100);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!shop.whatsapp) return setErr("Penjual belum mengisi nomor WhatsApp.");
    setBusy(true);
    setErr(null);
    try {
      localStorage.setItem("eclub_buyer", JSON.stringify({ name, wa, address }));
    } catch {}
    const r = await placeOrder({ shopId: shop.id, items: lines.map((l) => ({ id: l.p.id, qty: l.qty, note: itemNotes[l.key], pick: l.pick })), name, wa, address, note, code: applied?.code, captcha });
    setBusy(false);
    setTries((n) => n + 1);
    if (r.error || !r.code) return setErr(r.error ?? "Gagal membuat pesanan.");
    const text = orderWaText({ code: r.code, shop: shop.name, name, items: lines.map((l) => ({ id: l.p.id, name: l.p.name, price: l.p.price, qty: l.qty, parts: pickedParts(l.p, l.pick), note: itemNotes[l.key] })), subtotal: r.subtotal ?? sub, discount: r.discount ?? 0, pct: r.pct ?? 0, total: r.total ?? sub, address, note, memberNo: r.memberNo, tier: r.tier, promo: applied?.code ?? null, promoName: r.codeName ?? null });
    const url = `https://wa.me/${shop.whatsapp}?text=${encodeURIComponent(text)}`;
    setDone({ code: r.code, url });
    onDone();
    track(shop.id, "wa");
    window.location.href = url;
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center" onClick={done ? undefined : onClose}>
      <BackLayer onBack={onClose} />
      <div onClick={(e) => e.stopPropagation()} className="max-h-[94dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl lg:p-6">
        {done ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-16 w-16 text-success" />
            <h3 className="mt-3 text-xl font-bold text-heading">Pesanan terkirim!</h3>
            <p className="mt-1 text-sm text-muted">Kode pesanan <b className="text-heading">#{done.code}</b>. Tekan kirim di WhatsApp supaya penjual menerima pesanan Anda.</p>
            <a href={done.url} className="btn mt-5 w-full py-3 text-white" style={{ background: "#25D366" }}>Buka WhatsApp lagi</a>
            <button type="button" onClick={onClose} className="btn-ghost mt-2 w-full">Kembali ke etalase</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-heading">Pesanan Anda</h3>
              <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
            </div>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {lines.map(({ key, p, qty, max, pick }) => (
                <li key={key} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-paper">{p.photos[0] && <img src={p.photos[0]} alt="" className="h-full w-full object-cover" />}</div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold text-heading">{p.name}</p>
                    <p className="text-xs text-muted">{rp(p.price)}</p>
                    {!!p.parts?.length && <p className="text-[11px] text-muted">Isi: {partsText(pickedParts(p, pick))}</p>}
                  </div>
                  <div className="flex items-center rounded-full border border-line">
                    <button type="button" onClick={() => onAdd(key, -1)} className="grid h-8 w-8 place-items-center"><Minus className="h-3.5 w-3.5" /></button>
                    <span className="w-6 text-center text-sm font-bold">{qty}</span>
                    <button type="button" disabled={qty >= max} onClick={() => onAdd(key, 1)} className="grid h-8 w-8 place-items-center disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                  {itemNote && <div className="-mt-1 basis-full"><ItemNote name={p.name} qty={qty} value={itemNotes[key] ?? ""} onChange={(v) => setItemNotes((o) => ({ ...o, [key]: v }))} /></div>}
                </li>
              ))}
            </ul>
            <div className="mt-3 space-y-1 rounded-2xl bg-paper p-4 text-sm">
              <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>{rp(sub)}</span></div>
              {pct > 0 && <div className="flex justify-between text-success"><span>Diskon {applied ? TIER_LABEL[applied.tier] : "member"} {pctLabel(pct)}</span><span>-{rp(discount)}</span></div>}
              <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold text-heading"><span>Total</span><span>{rp(sub - discount)}</span></div>
              <p className="text-[11px] text-muted">Ongkir & cara bayar dikonfirmasi langsung oleh penjual di WhatsApp.</p>
            </div>
            {!isOwner && (
              <div className="mt-3 rounded-2xl border border-gold/40 bg-gold-soft/50 p-3">
                {applied ? (
                  <div className="flex items-center gap-2 text-sm">
                    <BadgeCheck className="h-5 w-5 shrink-0 text-success" />
                    <span className="min-w-0 flex-1"><b className="text-heading">{applied.code}</b> · {applied.name} ({TIER_LABEL[applied.tier]})</span>
                    <button type="button" onClick={() => { setApplied(null); setPromo(""); setPromoErr(null); }} className="text-xs font-semibold text-muted hover:text-danger">Hapus</button>
                  </div>
                ) : (
                  <>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-brand-deep"><Tag className="h-3.5 w-3.5" /> Kode diskon member EClub</label>
                    <div className="mt-1.5 flex gap-2">
                      <input value={promo} onChange={(e) => setPromo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (promo.trim()) applyCode(); } }} placeholder="Username atau nomor member" className="input bg-white py-2" />
                      <button type="button" onClick={applyCode} disabled={!promo.trim() || checking} className="btn-primary shrink-0 py-2">{checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Pakai"}</button>
                    </div>
                    {tier ? <p className="mt-1.5 text-[11px] text-muted">Anda sudah masuk: harga member Anda sudah terpasang otomatis.</p> : <p className="mt-1.5 text-[11px] text-muted">Atau <a href={`/masuk?next=/toko/${shop.slug}`} className="font-semibold underline">masuk ke akun EClub</a> supaya terpasang otomatis.</p>}
                  </>
                )}
                {promoErr && <p className="mt-1.5 text-xs text-danger">{promoErr}</p>}
              </div>
            )}
            <div className="mt-4 space-y-3">
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama Anda" maxLength={80} className="input" />
              <input value={wa} onChange={(e) => setWa(e.target.value)} placeholder="No. WhatsApp Anda (opsional)" inputMode="tel" className="input" />
              <textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Alamat pengiriman (kosongkan bila ambil sendiri)" rows={2} maxLength={400} className="input" />
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan untuk penjual (opsional)" maxLength={400} className="input" />
            </div>
            {closed && <p className="mt-3 rounded-xl bg-gold-soft/60 px-3 py-2 text-sm text-brand-deep">🕘 {closed} Pesanan tetap bisa dikirim sekarang dan dibalas saat toko buka.</p>}
            <Turnstile resetOn={tries} onToken={setCaptcha} className="mt-3" />
            {err && <p className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{err}</p>}
            {isOwner && <p className="mt-3 text-xs text-muted">Anda pemilik toko ini. Pesanan uji coba tetap tercatat di Bisnisku dan bisa dihapus.</p>}
            <button disabled={busy || !lines.length} className="btn mt-4 w-full py-3.5 text-base text-white" style={{ background: "#25D366" }}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>}
              Kirim pesanan lewat WhatsApp
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
