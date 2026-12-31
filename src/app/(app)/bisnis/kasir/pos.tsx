"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Crown, Loader2, Minus, Package, Plus, QrCode, Search, ShoppingCart, Trash2, UserRound, X } from "lucide-react";
import { findPosMember, type CartLine, type PosMember } from "@/app/actions/bisnis";
import type { SaleBrief } from "@/app/actions/pos";
import { MoneyInput } from "@/components/money-input";
import { QrScanner } from "@/components/shop/qr-scanner";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { TIER_LABEL, lowStock, normWa, partsText, qtyLabel, type BundlePart, type ShopCustomer, type ShopProduct } from "@/lib/shop";
import { ItemNote } from "@/components/shop/item-note";
import type { AiState } from "@/components/shop/ai-write";
import { VariantPicker } from "@/components/shop/variant-picker";
import { fromPrice } from "@/lib/variants";
import { autoPick, bundleSaving, needsPick, pickKey, pickOk, pickWord, pickedParts, shortStock, type BundleItem } from "@/lib/bundles";
import { BundlePicker } from "@/components/shop/bundle-picker";
import { Checkout, SaleDone, newForm, type PayForm, type PosSetup } from "./checkout";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
/** base = harga daftar saat dimasukkan, supaya harga yang tidak diubah ikut harga terbaru. */
type Line = CartLine & { key: string; stock?: number | null; base?: number };
type Pocket = { id: string; label: string };
type Cust = { id: string | null; name: string; wa: string };
type Step = "items" | "customer" | "pay";
type Sheet = "manual" | "scan" | "variant" | null;
/** Posisi di riwayat peramban: i = berapa langkah dari layar Barang. Tombol kembali HP mundur satu langkah. */
type Hist = { i: number; step: Step; sheet: Sheet };
type Draft = { at: number; cart: Line[]; member: PosMember | null; cust: Cust; extra: number; form: PayForm };

const TIER_TONE: Record<string, string> = { free: "bg-white text-heading", plus: "bg-gold text-heading", pro: "bg-gradient-to-r from-gold to-amber-300 text-heading" };
const NOBODY: Cust = { id: null, name: "", wa: "" };
const KEEP_MS = 12 * 3600_000;
const STEPS: { key: Step; label: string }[] = [{ key: "items", label: "Barang" }, { key: "customer", label: "Pelanggan" }, { key: "pay", label: "Bayar" }];
const histNow = (): Hist | null => (typeof window === "undefined" ? null : ((window.history.state as { kasir?: Hist } | null)?.kasir ?? null));

export function Pos({ draftKey, shop, products, catalog, customers, pockets, initialMember, owner, setup, itemNote, ai }: {
  /** Kunci penyimpanan isian yang belum selesai (per bisnis dan per akun). */
  draftKey: string;
  shop: { name: string };
  /** Semua yang bisa dijual (tiap varian satu barang). */
  products: ShopProduct[];
  /** Kartu di layar Barang; produk bervarian dibuka dulu untuk memilih ukurannya. */
  catalog: ShopProduct[];
  customers: ShopCustomer[];
  pockets: Pocket[];
  initialMember?: string;
  owner: boolean;
  setup: PosSetup;
  /** SQL 144 aktif: catatan per barang + Tambahkan ke Aktivitas. */
  itemNote: boolean;
  ai: AiState;
}) {
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [member, setMember] = useState<PosMember | null>(null);
  const [cust, setCust] = useState<Cust>(NOBODY);
  const [extra, setExtra] = useState(0);
  const [form, setForm] = useState<PayForm>(newForm);
  const [step, setStep] = useState<Step>("items");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [variantOf, setVariantOf] = useState<string | null>(null);
  const [sale, setSale] = useState<SaleBrief | null>(null);
  const [memberErr, setMemberErr] = useState("");
  const [looking, startLook] = useTransition();
  const [loaded, setLoaded] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const saleRef = useRef(false);
  /** Isian tugas sedang terbuka: tombol kembali HP menutup isian itu saja. */
  const taskRef = useRef(false);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const hit = (p: ShopProduct) => p.name.toLowerCase().includes(s) || (p.sku ?? "").toLowerCase().includes(s);
    const cards = catalog.filter((p) => p.available && (!p.has_variants || p.variants?.some((v) => v.available)));
    if (!s) return cards;
    // "jersey m merah" atau kode varian: varian yang cocok semua katanya langsung tampil, jadi cukup sekali ketuk.
    const words = s.split(/\s+/);
    return cards.flatMap((p) => {
      if (hit(p)) return [p];
      return (p.variants ?? []).filter((v) => { if (!v.available) return false; const t = v.name.toLowerCase().split(/[^a-z0-9]+/); return (v.sku ?? "").toLowerCase().includes(s) || words.every((w) => t.some((x) => (w.length < 3 ? x === w : x.startsWith(w)))); });
    });
  }, [catalog, q]);
  const variantProduct = variantOf ? (catalog.find((p) => p.id === variantOf) ?? null) : null;

  // Paket dan barang satuan memakai stok yang sama, jadi kekurangannya dihitung bersama.
  const short = useMemo(() => shortStock(cart, (id) => products.find((p) => p.id === id)), [cart, products]);

  const subtotal = cart.reduce((n, l) => n + Math.round(l.price * l.qty), 0);
  const pct = member?.pct ?? 0;
  const memberDisc = Math.floor((subtotal * pct) / 100);
  const extraOk = Math.min(extra, subtotal - memberDisc);
  const total = subtotal - memberDisc - extraOk;
  const count = cart.reduce((n, l) => n + l.qty, 0);
  const custOk = !!cust.name.trim() && !!normWa(cust.wa);

  // ---- Isian terakhir disimpan di HP ini, jadi tidak hilang saat keluar halaman ----
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null") as Draft | null;
      if (d && Date.now() - d.at < KEEP_MS) {
        setCart(d.cart.flatMap((l) => {
          if (!l.id) return [l];
          const p = products.find((x) => x.id === l.id && x.available);
          // Paket yang isi atau ukurannya sudah berubah dipilih ulang.
          return p && pickOk(p, l.pick) ? [{ ...l, name: p.name, price: l.price === l.base ? p.price : l.price, base: p.price, stock: p.track_stock ? Number(p.stock ?? 0) : null }] : [];
        }));
        setMember(d.member);
        setCust({ ...NOBODY, ...d.cust });
        setExtra(d.extra);
        setForm({ ...newForm(), ...d.form });
      }
    } catch {}
    setLoaded(true);
    // Hanya sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!loaded || sale) return;
    try {
      if (cart.length || cust.name || cust.wa || member) localStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), cart, member, cust, extra, form } satisfies Draft));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [loaded, sale, cart, member, cust, extra, form, draftKey]);

  // ---- Langkah ----
  const go = useCallback((next: Step, sh: Sheet = null) => {
    window.history.pushState({ kasir: { i: (histNow()?.i ?? 0) + 1, step: next, sheet: sh } satisfies Hist }, "");
    setStep(next);
    setSheet(sh);
  }, []);
  const back = useCallback(() => {
    if (histNow()) window.history.back();
    else {
      setSheet(null);
      setStep((s) => (s === "pay" ? "customer" : "items"));
    }
  }, []);
  /** Kembali ke layar Barang tanpa meninggalkan sisa langkah di riwayat. */
  const toBase = useCallback(() => {
    const i = histNow()?.i ?? 0;
    setStep("items");
    setSheet(null);
    if (i > 0) window.history.go(-i);
  }, []);

  const reset = useCallback(() => {
    saleRef.current = false;
    setCart([]);
    setMember(null);
    setCust(NOBODY);
    setExtra(0);
    setForm(newForm());
    setSale(null);
    try { localStorage.removeItem(draftKey); } catch {}
  }, [draftKey]);

  useEffect(() => {
    const onPop = () => {
      if (taskRef.current) return;
      const h = histNow();
      // Sesudah transaksi tersimpan, kembali = mulai transaksi baru, bukan membuka checkout yang sudah dibayar.
      if (saleRef.current) {
        reset();
        toBase();
        return;
      }
      setStep(h?.step ?? "items");
      setSheet(h?.sheet ?? null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [reset, toBase]);

  // Ganti langkah = layar mulai dari atas lagi.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (window.innerWidth < 1024) top.current?.scrollIntoView({ block: "start" });
  }, [step, sale]);

  const add = (p: ShopProduct, pick?: BundleItem[]) =>
    setCart((c) => {
      const key = pickKey(p.id, pick);
      const i = c.findIndex((l) => l.key === key);
      if (i >= 0) return c.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { key, id: p.id, ...(pick?.length ? { pick } : {}), name: p.name, price: p.price, base: p.price, qty: 1, stock: p.track_stock ? Number(p.stock ?? 0) : null }];
    });
  const setQty = (key: string, qty: number) => setCart((c) => (qty <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, qty } : l))));
  const setPrice = (key: string, price: number) => setCart((c) => c.map((l) => (l.key === key ? { ...l, price } : l)));

  const setNote = (key: string, note: string) => setCart((c) => c.map((l) => (l.key === key ? { ...l, note } : l)));

  /** Pelanggan sudah lengkap: langsung ke Bayar. */
  const chosen = useCallback((c: Cust, ready: boolean) => {
    setCust(c);
    if (ready && c.name.trim() && normWa(c.wa)) go("pay");
    else if (!normWa(c.wa)) setTimeout(() => document.getElementById("kasir-hp")?.focus(), 60);
  }, [go]);

  const lookup = useCallback((text: string, ready: boolean) => {
    setMemberErr("");
    startLook(async () => {
      const r = await findPosMember(text);
      if (!r.member) return setMemberErr(r.error ?? "Member tidak ditemukan.");
      const m = r.member;
      const c = m.customer_id ? customers.find((x) => x.id === m.customer_id) : null;
      setMember(m);
      toast(m.pct > 0 ? `${m.name}: diskon member ${m.pct}% terpasang ✓` : `${m.name} terpasang ✓`);
      chosen({ id: m.customer_id ?? null, name: c?.name ?? m.name, wa: c?.wa ?? "" }, ready);
    });
  }, [customers, chosen]);

  useEffect(() => {
    if (initialMember) lookup(initialMember, false);
    // Hanya dari link kartu member saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMember]);

  const onScan = useCallback((text: string) => {
    back();
    lookup(text, cart.length > 0);
  }, [back, lookup, cart.length]);

  const finish = (x: SaleBrief) => {
    saleRef.current = true;
    setSale(x);
    try { localStorage.removeItem(draftKey); } catch {}
  };

  if (sale) return <div ref={top} className="scroll-mt-20"><SaleDone sale={sale} note={form.note} address={form.mode === "wa" ? form.address : ""} setup={setup} owner={owner} task={itemNote ? { ai, onOpen: (v) => { taskRef.current = v; } } : null} onFix={{ open: (v) => { taskRef.current = v; }, saved: (name, wa) => setSale({ ...sale, name, wa }) }} onNew={() => { reset(); toBase(); }} /></div>;

  const customerPanel = (
    <div className="space-y-4">
      <CustomerForm customers={customers} cust={cust} setCust={setCust} member={member} pct={pct} clearMember={() => { setMember(null); }} onChosen={(c) => chosen(c, cart.length > 0)} onScan={() => go(step, "scan")} onCode={(t) => lookup(t, cart.length > 0)} looking={looking} err={memberErr} onEnter={() => custOk && cart.length > 0 && go("pay")} />
      <CartList cart={cart} short={short} partsOf={(l) => { const p = products.find((x) => x.id === l.id); return p ? pickedParts(p, l.pick) : []; }} setQty={setQty} setPrice={setPrice} setNote={itemNote ? setNote : undefined} subtotal={subtotal} memberDisc={memberDisc} pct={pct} extra={extra} setExtra={setExtra} total={total} />
      <button type="button" disabled={!cart.length || !custOk} onClick={() => go("pay")} className="btn-primary hidden w-full py-3 text-base disabled:opacity-50 lg:flex">Lanjut bayar {rp(total)} <ArrowRight className="h-5 w-5" /></button>
      {cart.length > 0 && !custOk && <p className="text-center text-xs font-semibold text-muted">{!cust.name.trim() ? "Isi nama pelanggan dulu." : !cust.wa ? "Isi nomor HP pelanggan dulu." : "Nomor HP belum lengkap. Contoh: 081234567890"}</p>}
    </div>
  );
  const payPanel = (
    <Checkout total={total} items={cart.map(({ id, name, price, qty, note, pick }) => ({ id, name, price, qty, note, pick }))} extra={extraOk} buyer={{ customerId: cust.id ?? member?.customer_id ?? null, memberId: member?.member_id ?? null, name: cust.name.trim(), wa: cust.wa }} form={form} setForm={setForm} setup={setup} owner={owner} pockets={pockets} onEditBuyer={back} onDone={finish} />
  );
  const at = STEPS.findIndex((x) => x.key === step);

  return (
    <div ref={top} className="scroll-mt-20">
      {/* Penunjuk langkah */}
      <div className="mb-3 flex items-center gap-2">
        {step !== "items" && <button type="button" onClick={back} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white text-heading" aria-label="Kembali satu langkah"><ArrowLeft className="h-5 w-5" /></button>}
        <ol className={`grid flex-1 grid-cols-3 gap-1 rounded-2xl bg-white p-1 text-center text-xs font-bold ${step === "items" ? "lg:hidden" : ""}`} aria-label="Langkah transaksi">
          {STEPS.map((x, i) => (
            <li key={x.key} aria-current={i === at ? "step" : undefined} className={`flex items-center justify-center gap-1 rounded-xl py-2 ${i === at ? "bg-brand text-white" : i < at ? "text-success" : "text-muted"}`}>{i < at ? <Check className="h-3.5 w-3.5" /> : `${i + 1}.`} {x.label}</li>
          ))}
        </ol>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        <div className={step === "items" ? "" : "hidden lg:block"}>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama barang atau kodenya" className="input pl-10" aria-label="Cari barang" />
          </div>
          {products.length === 0 ? (
            <Link href="/bisnis/produk" className="card flex flex-col items-center border-dashed p-10 text-center hover:border-brand/40">
              <Package className="h-10 w-10 text-gold" />
              <p className="mt-3 font-bold text-heading">Tambahkan produk dulu</p>
              <p className="mt-1 text-sm text-muted">Produk yang sama dipakai di Kasir dan Etalase online. Atau pakai &quot;Barang lain&quot; untuk jual cepat.</p>
            </Link>
          ) : null}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
            {list.map((p) => {
              const kids = p.has_variants ? (p.variants ?? []).filter((v) => v.available) : null;
              const units = kids ?? [p];
              const inCart = cart.reduce((n, l) => (units.some((u) => u.id === l.id) ? n + l.qty : n), 0);
              const tracked = units.every((u) => u.track_stock);
              const left = units.reduce((n, u) => n + Math.max(0, Number(u.stock ?? 0)), 0);
              const empty = tracked && left <= 0;
              return (
                <button key={p.id} type="button" onClick={() => { if (kids || needsPick(p)) { setVariantOf(p.id); go(step, "variant"); } else add(p); }} className={`card relative flex flex-col justify-start overflow-hidden text-left transition active:scale-95 ${inCart ? "ring-2 ring-brand" : ""}`}>
                  <div className="relative aspect-square w-full overflow-hidden bg-paper">
                    {p.photos[0] ? <img src={p.photos[0]} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute inset-0 grid place-items-center text-2xl font-extrabold text-line">{p.name.slice(0, 1).toUpperCase()}</span>}
                    {inCart > 0 && <span className="absolute right-1.5 top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">{qtyLabel(inCart)}</span>}
                    {tracked && (
                      <span className={`absolute bottom-1.5 left-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${empty ? "bg-danger text-white" : units.some(lowStock) ? "bg-gold text-heading" : "bg-white/90 text-heading"}`}>
                        {empty ? "Habis" : `Sisa ${qtyLabel(left)}`}
                      </span>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="line-clamp-2 text-xs font-semibold leading-tight text-heading">{p.name}</p>
                    <p className="mt-0.5 text-xs font-bold text-brand">{fromPrice(p)}{rp(p.price)}</p>
                    {kids && <p className="text-[10px] text-muted">{kids.length} pilihan</p>}
                    {!!p.parts?.length && <p className="line-clamp-2 text-[10px] leading-tight text-muted">{bundleSaving(p) > 0 && <b className="text-success">Hemat {rp(bundleSaving(p))} · </b>}{partsText(p.parts)}</p>}
                  </div>
                </button>
              );
            })}
            <button type="button" onClick={() => go(step, "manual")} className="card grid aspect-[3/4] place-items-center border-dashed p-2 text-center text-xs font-semibold text-muted hover:border-brand/40 hover:text-brand">
              <span><Plus className="mx-auto mb-1 h-6 w-6" />Barang lain</span>
            </button>
          </div>
        </div>
        <div className={step === "items" ? "hidden lg:block" : ""}>
          <div className="mx-auto max-w-lg lg:sticky lg:top-4">{step === "pay" ? payPanel : customerPanel}</div>
        </div>
      </div>

      {/* HP: tombol lanjut selalu terlihat di bawah */}
      {cart.length > 0 && step !== "pay" && (
        <div className="fixed bottom-[calc(100px+env(safe-area-inset-bottom))] left-3 right-[84px] z-40 lg:hidden">
          <button type="button" disabled={step === "customer" && !custOk} onClick={() => go(step === "items" ? "customer" : "pay")} className="flex w-full items-center gap-2 rounded-2xl bg-brand px-4 py-3 text-white shadow-lift disabled:bg-muted">
            <ShoppingCart className="h-5 w-5 shrink-0" />
            <span className="min-w-0 flex-1 text-left leading-tight"><span className="block text-[11px] text-white/80">{qtyLabel(count)} barang{memberDisc > 0 ? ` · diskon ${pct}%` : ""}</span><span className="block text-base font-extrabold">{rp(total)}</span></span>
            <span className="flex items-center gap-1 text-sm font-bold">{step === "items" ? "Lanjut" : "Bayar"} <ArrowRight className="h-5 w-5" /></span>
          </button>
        </div>
      )}
      {step === "items" && cart.length > 0 && <button type="button" onClick={() => { void askConfirm("Yakin kosongkan transaksi ini?").then((y) => y && reset()); }} className="mt-4 block w-full text-center text-xs font-semibold text-muted lg:hidden">Kosongkan transaksi</button>}

      {sheet === "manual" && <ManualItem onClose={back} onAdd={(name, price) => { setCart((c) => [...c, { key: `m${Date.now()}`, id: null, name, price, qty: 1 }]); back(); }} />}
      {sheet === "variant" && variantProduct && needsPick(variantProduct) && <BundleItemSheet p={variantProduct} onClose={back} onAdd={(pick) => { add(variantProduct, pick); back(); }} />}
      {sheet === "variant" && variantProduct?.has_variants && (
        <SheetBox title={variantProduct.name} onClose={back}>
          <VariantPicker product={variantProduct} qtyOf={(id) => cart.find((l) => l.id === id)?.qty ?? 0} onAdd={(v, n) => (n > 0 ? add(v) : setQty(v.id, (cart.find((l) => l.id === v.id)?.qty ?? 0) - 1))} />
          <button type="button" onClick={back} className="btn-primary mt-4 min-h-12 w-full">Selesai</button>
        </SheetBox>
      )}
      {sheet === "scan" && <QrScanner onResult={onScan} onClose={back} />}
      {memberErr && step === "items" && <p className="fixed inset-x-3 top-3 z-50 rounded-xl bg-danger px-4 py-3 text-sm font-semibold text-white shadow-lift" onClick={() => setMemberErr("")}>{memberErr}</p>}
      <span className="sr-only">{shop.name}</span>
    </div>
  );
}

/** Satu tempat untuk pelanggan: ketik nama atau nomor HP, pelanggan lama muncul sendiri. */
function CustomerForm({ customers, cust, setCust, member, pct, clearMember, onChosen, onScan, onCode, looking, err, onEnter }: { customers: ShopCustomer[]; cust: Cust; setCust: (c: Cust) => void; member: PosMember | null; pct: number; clearMember: () => void; onChosen: (c: Cust) => void; onScan: () => void; onCode: (t: string) => void; looking: boolean; err: string; onEnter: () => void }) {
  const [code, setCode] = useState("");
  const digits = cust.wa.replace(/\D/g, "").replace(/^(62|0)/, "");
  const name = cust.name.trim().toLowerCase();
  const picked = customers.find((c) => c.id === cust.id);
  const found = picked && picked.name === cust.name && normWa(picked.wa) === normWa(cust.wa) ? [] : customers.filter((c) => (digits.length >= 4 && (c.wa ?? "").replace(/\D/g, "").includes(digits)) || (digits.length < 4 && name.length >= 2 && c.name.toLowerCase().includes(name))).slice(0, 5);
  return (
    <section className="card space-y-3 p-4">
      <h2 className="flex items-center gap-2 font-bold text-heading"><UserRound className="h-5 w-5 text-gold" /> Siapa pelanggannya?</h2>
      {member && (
        <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-deep to-brand p-3 text-white">
          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/15">{member.avatar_url ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover" /> : <Crown className="h-5 w-5" />}</span>
          <span className="min-w-0 flex-1 text-[11px] text-white/80"><span className="block truncate text-sm font-bold text-white">{member.name}</span><span className={`rounded-full px-1.5 py-0.5 font-bold ${TIER_TONE[member.tier]}`}>{TIER_LABEL[member.tier]}</span> {member.visits > 0 && `${member.visits}x belanja`}</span>
          <b className="text-lg text-gold">{pct}%</b>
          <button type="button" onClick={clearMember} aria-label="Lepas kartu member" className="grid h-8 w-8 place-items-center rounded-full bg-white/15"><X className="h-4 w-4" /></button>
        </div>
      )}
      <label className="block text-sm font-semibold text-heading">Nama
        <input value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("kasir-hp")?.focus(); }} enterKeyHint="next" autoComplete="off" maxLength={80} placeholder="Nama pelanggan" className="input mt-1 font-normal" />
      </label>
      <label className="block text-sm font-semibold text-heading">Nomor HP / WhatsApp
        <input id="kasir-hp" value={cust.wa} onChange={(e) => setCust({ ...cust, id: null, wa: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") onEnter(); }} enterKeyHint="go" autoComplete="off" inputMode="tel" maxLength={20} placeholder="0812xxxxxxxx" className="input mt-1 font-normal" />
      </label>
      {found.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-gold/50 bg-gold-soft/30">
          {found.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onChosen({ id: c.id, name: c.name, wa: c.wa ?? "" })} className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-gold-soft">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-heading">{c.name}{c.member_no && <Crown className="ml-1 inline h-3 w-3 text-gold" />}</span><span className="text-xs text-muted">{c.wa ?? "belum ada nomor HP"} · {c.visits}x belanja</span></span>
                <span className="text-xs font-bold text-brand">Pilih</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!member && (
        <details className="text-sm">
          <summary className="cursor-pointer text-xs font-semibold text-brand">Pelanggan punya Kartu Member EClub? {looking && <Loader2 className="inline h-3 w-3 animate-spin" />}</summary>
          <div className="mt-2 space-y-2">
            <button type="button" onClick={onScan} className="btn-gold w-full"><QrCode className="h-4 w-4" /> Pindai kartunya</button>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="atau ketik nomor membernya" className="input" aria-label="Nomor member" />
              <button type="button" disabled={!code.trim() || looking} onClick={() => onCode(code)} className="btn-ghost shrink-0 disabled:opacity-50">Cek</button>
            </div>
          </div>
        </details>
      )}
      {err && <p className="text-xs font-semibold text-danger">{err}</p>}
    </section>
  );
}

function CartList(p: { cart: Line[]; short: Map<string, { name: string; stock: number }>; partsOf: (l: Line) => BundlePart[]; setQty: (k: string, q: number) => void; setPrice: (k: string, n: number) => void; /** SQL 144: catatan per barang. */ setNote?: (k: string, note: string) => void; subtotal: number; memberDisc: number; pct: number; extra: number; setExtra: (n: number) => void; total: number }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState(p.extra > 0);
  if (!p.cart.length) return <p className="card p-6 text-center text-sm text-muted">Belum ada barang. Ketuk barang yang dibeli dulu.</p>;
  return (
    <section className="card overflow-hidden">
      <ul className="divide-y divide-line lg:max-h-[38dvh] lg:overflow-y-auto">
        {p.cart.map((l) => (
          <li key={l.key} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold text-heading">{l.name}</p>
              {editing === l.key ? <div className="mt-1 w-32"><MoneyInput name="p" defaultValue={l.price} onValue={(n) => p.setPrice(l.key, n)} /></div> : <button type="button" onClick={() => setEditing(l.key)} className="text-xs text-muted hover:text-brand">{rp(l.price)} · ubah harga</button>}
              {p.partsOf(l).length > 0 && <p className="text-[11px] text-muted">Isi: {partsText(p.partsOf(l))}</p>}
              {p.short.has(l.key) && <p className="text-[11px] font-semibold text-danger">Stok {p.partsOf(l).length ? p.short.get(l.key)!.name : "tercatat"} tinggal {qtyLabel(p.short.get(l.key)!.stock)}</p>}
            </div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label={`Kurangi ${l.name}`} onClick={() => p.setQty(l.key, l.qty - 1)} className="grid h-9 w-9 place-items-center rounded-lg bg-paper">{l.qty <= 1 ? <Trash2 className="h-3.5 w-3.5 text-danger" /> : <Minus className="h-3.5 w-3.5" />}</button>
              <input value={qtyLabel(l.qty)} aria-label={`Jumlah ${l.name}`} onChange={(e) => p.setQty(l.key, Number(e.target.value.replace(",", ".")) || 0)} inputMode="decimal" className="h-9 w-10 rounded-lg border border-line text-center text-sm font-bold" />
              <button type="button" aria-label={`Tambah ${l.name}`} onClick={() => p.setQty(l.key, l.qty + 1)} className="grid h-9 w-9 place-items-center rounded-lg bg-paper"><Plus className="h-3.5 w-3.5" /></button>
            </div>
            <p className="w-20 text-right text-sm font-bold text-heading">{rp(l.price * l.qty)}</p>
            {p.setNote && <div className="-mt-1 basis-full"><ItemNote name={l.name} qty={l.qty} value={l.note ?? ""} onChange={(v) => p.setNote!(l.key, v)} /></div>}
          </li>
        ))}
      </ul>
      <div className="space-y-1.5 border-t border-line bg-paper/60 p-3 text-sm">
        {(p.memberDisc > 0 || p.extra > 0) && <Row label="Subtotal" value={rp(p.subtotal)} />}
        {p.memberDisc > 0 && <Row label={`Diskon member ${p.pct}%`} value={`-${rp(p.memberDisc)}`} tone="text-success" />}
        {showExtra ? (
          <div className="flex items-center justify-between gap-3"><span className="text-muted">Potongan harga</span><div className="w-36"><MoneyInput name="extra" defaultValue={p.extra} onValue={p.setExtra} /></div></div>
        ) : (
          <button type="button" onClick={() => setShowExtra(true)} className="text-xs font-semibold text-brand">+ Potongan harga</button>
        )}
        <div className="flex items-end justify-between pt-1"><span className="font-bold text-heading">Total</span><span className="text-2xl font-extrabold text-brand">{rp(p.total)}</span></div>
      </div>
    </section>
  );
}

const Row = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
  <div className="flex justify-between"><span className="text-muted">{label}</span><span className={`font-semibold ${tone ?? "text-heading"}`}>{value}</span></div>
);

function SheetBox({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-4 sm:rounded-3xl sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-heading">{title}</h2>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Paket yang isinya bervarian: pilih ukurannya, lalu masuk keranjang. Ukuran berbeda jadi baris sendiri. */
function BundleItemSheet({ p, onClose, onAdd }: { p: ShopProduct; onClose: () => void; onAdd: (pick: BundleItem[]) => void }) {
  const [pick, setPick] = useState<BundleItem[]>(() => autoPick(p));
  const ok = pickOk(p, pick);
  return (
    <SheetBox title={p.name} onClose={onClose}>
      <BundlePicker product={p} pick={pick} onChange={setPick} />
      <button type="button" disabled={!ok} onClick={() => onAdd(pick)} className="btn-primary mt-4 min-h-12 w-full disabled:opacity-50">{ok ? `Tambahkan · ${rp(p.price)}` : `Pilih ${pickWord(p, pick)} dulu`}</button>
    </SheetBox>
  );
}

function ManualItem({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string, price: number) => void }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  return (
    <SheetBox title="Barang lain" onClose={onClose}>
      <div className="space-y-3">
        <div>
          <label className="label" htmlFor="mname">Nama barang / jasa</label>
          <input id="mname" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="input" placeholder="mis. Ongkos kirim, Jasa pasang" />
        </div>
        <div>
          <label className="label" htmlFor="mprice">Harga</label>
          <MoneyInput id="mprice" name="mprice" onValue={setPrice} />
        </div>
        <button type="button" disabled={!name.trim() || price <= 0} onClick={() => onAdd(name.trim(), price)} className="btn-primary w-full disabled:opacity-50"><Plus className="h-4 w-4" /> Tambahkan</button>
      </div>
    </SheetBox>
  );
}

