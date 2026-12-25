"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChevronUp, Crown, Loader2, Minus, Package, Plus, Printer, QrCode, Search, Send, ShoppingCart, Trash2, UserRound, Wallet, X } from "lucide-react";
import { findPosMember, posCheckout, type CartLine, type PosMember, type PosResult } from "@/app/actions/bisnis";
import { QrScanner } from "@/components/shop/qr-scanner";
import { MoneyInput } from "@/components/money-input";
import { Checkout, SaleDone, type PosSetup } from "./checkout";
import type { SaleBrief } from "@/app/actions/pos";
import { TIER_LABEL, lowStock, qtyLabel, receiptText, type ShopCustomer, type ShopProduct } from "@/lib/shop";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
type Line = CartLine & { key: string; stock?: number | null };
type Pocket = { id: string; label: string; business: boolean };
const TIER_TONE: Record<string, string> = { free: "bg-white text-heading", plus: "bg-gold text-heading", pro: "bg-gradient-to-r from-gold to-amber-300 text-heading" };

export function Pos({
  shop,
  products,
  customers,
  pockets,
  defaultPocket,
  initialMember,
  operatorNote,
  setup,
}: {
  shop: { name: string; /** Halaman etalase untuk link ulasan di struk (SQL 133). */ reviewUrl?: string | null; disc_free: number; disc_plus: number; disc_pro: number; whatsapp: string | null };
  products: ShopProduct[];
  customers: ShopCustomer[];
  pockets: Pocket[];
  defaultPocket: string | null;
  initialMember?: string;
  /** Operator (SQL 098): tidak memilih kantong, uang otomatis ke buku bisnis. */
  operatorNote?: string;
  /** Checkout baru (SQL 135). null = SQL belum dijalankan, pakai cara lama. */
  setup?: PosSetup | null;
}) {
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [member, setMember] = useState<PosMember | null>(null);
  const [cust, setCust] = useState<{ id: string | null; name: string; wa: string } | null>(null);
  const [extra, setExtra] = useState(0);
  const [sheet, setSheet] = useState<"cart" | "customer" | "pay" | "manual" | null>(null);
  const [scan, setScan] = useState(false);
  const [memberText, setMemberText] = useState("");
  const [memberErr, setMemberErr] = useState("");
  const [looking, startLook] = useTransition();
  const [done, setDone] = useState<(PosResult & { items: Line[]; at: string; paidAmt: number | null; member: PosMember | null; cust: typeof cust }) | null>(null);

  const [sale, setSale] = useState<SaleBrief | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) => p.available && (!s || p.name.toLowerCase().includes(s) || (p.sku ?? "").toLowerCase().includes(s)));
  }, [products, q]);

  const subtotal = cart.reduce((n, l) => n + Math.round(l.price * l.qty), 0);
  const pct = member?.pct ?? 0;
  const memberDisc = Math.floor((subtotal * pct) / 100);
  const extraOk = Math.min(extra, subtotal - memberDisc);
  const total = subtotal - memberDisc - extraOk;
  const count = cart.reduce((n, l) => n + l.qty, 0);

  const add = (p: ShopProduct) =>
    setCart((c) => {
      const i = c.findIndex((l) => l.id === p.id);
      if (i >= 0) return c.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { key: p.id, id: p.id, name: p.name, price: p.price, qty: 1, stock: p.track_stock ? Number(p.stock ?? 0) : null }];
    });
  const setQty = (key: string, qty: number) => setCart((c) => (qty <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, qty } : l))));
  const setPrice = (key: string, price: number) => setCart((c) => c.map((l) => (l.key === key ? { ...l, price } : l)));

  const lookup = useCallback((text: string) => {
    setMemberErr("");
    startLook(async () => {
      const r = await findPosMember(text);
      if (r.member) {
        setMember(r.member);
        setMemberText("");
        const c = r.member.customer_id ? customers.find((x) => x.id === r.member!.customer_id) : null;
        setCust(c ? { id: c.id, name: c.name, wa: c.wa ?? "" } : { id: null, name: r.member.name, wa: "" });
        setSheet((s) => (s === "customer" ? null : s));
      } else setMemberErr(r.error ?? "Member tidak ditemukan.");
    });
  }, [customers]);

  useEffect(() => {
    if (initialMember) lookup(initialMember);
  }, [initialMember, lookup]);

  const onScan = useCallback((text: string) => {
    setScan(false);
    lookup(text);
  }, [lookup]);

  const reset = () => {
    setCart([]);
    setMember(null);
    setCust(null);
    setExtra(0);
    setDone(null);
    setSale(null);
    setSheet(null);
  };

  if (sale && setup) return <SaleDone sale={sale} setup={setup} onNew={reset} />;
  if (done) return <Receipt shop={shop} done={done} onNew={reset} />;

  const cartPanel = (
    <CartPanel
      cart={cart}
      member={member}
      cust={cust}
      subtotal={subtotal}
      pct={pct}
      memberDisc={memberDisc}
      extra={extra}
      setExtra={setExtra}
      total={total}
      setQty={setQty}
      setPrice={setPrice}
      clearMember={() => { setMember(null); setCust(null); }}
      openCustomer={() => setSheet("customer")}
      openScan={() => setScan(true)}
      looking={looking}
      onPay={() => setSheet("pay")}
    />
  );

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari produk / kode" className="input pl-10" />
            </div>
            <button type="button" onClick={() => setScan(true)} className="btn-gold shrink-0 lg:hidden"><QrCode className="h-4 w-4" /> Member</button>
          </div>
          {products.length === 0 ? (
            <Link href="/bisnis/produk" className="card flex flex-col items-center border-dashed p-10 text-center hover:border-brand/40">
              <Package className="h-10 w-10 text-gold" />
              <p className="mt-3 font-bold text-heading">Tambahkan produk dulu</p>
              <p className="mt-1 text-sm text-muted">Produk yang sama dipakai di Kasir dan Etalase online. Atau pakai &quot;Item manual&quot; untuk jual cepat.</p>
            </Link>
          ) : null}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
            {list.map((p) => {
              const inCart = cart.find((l) => l.id === p.id)?.qty ?? 0;
              const empty = p.track_stock && Number(p.stock ?? 0) <= 0;
              return (
                <button key={p.id} type="button" onClick={() => add(p)} className={`card relative overflow-hidden text-left transition active:scale-95 ${inCart ? "ring-2 ring-brand" : ""}`}>
                  <div className="relative aspect-square bg-paper">
                    {p.photos[0] ? <img src={p.photos[0]} alt="" className="h-full w-full object-cover" /> : <span className="absolute inset-0 grid place-items-center text-2xl font-extrabold text-line">{p.name.slice(0, 1).toUpperCase()}</span>}
                    {inCart > 0 && <span className="absolute right-1.5 top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">{qtyLabel(inCart)}</span>}
                    {p.track_stock && (
                      <span className={`absolute bottom-1.5 left-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${empty ? "bg-danger text-white" : lowStock(p) ? "bg-gold text-heading" : "bg-white/90 text-heading"}`}>
                        {empty ? "Habis" : `Sisa ${qtyLabel(Number(p.stock))}`}
                      </span>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="line-clamp-2 text-xs font-semibold leading-tight text-heading">{p.name}</p>
                    <p className="mt-0.5 text-xs font-bold text-brand">{rp(p.price)}</p>
                  </div>
                </button>
              );
            })}
            <button type="button" onClick={() => setSheet("manual")} className="card grid aspect-[3/4] place-items-center border-dashed p-2 text-center text-xs font-semibold text-muted hover:border-brand/40 hover:text-brand">
              <span><Plus className="mx-auto mb-1 h-6 w-6" />Item manual</span>
            </button>
          </div>
        </div>
        <div className="hidden lg:block">
          <div className="sticky top-4">{cartPanel}</div>
        </div>
      </div>

      {/* HP: bilah total di bawah */}
      {cart.length > 0 && (
        <div className="fixed bottom-[calc(100px+env(safe-area-inset-bottom))] left-3 right-[84px] z-40 lg:hidden">
          <button type="button" onClick={() => setSheet("cart")} className="flex w-full items-center gap-3 rounded-2xl bg-brand px-4 py-3 text-white shadow-lift">
            <ShoppingCart className="h-5 w-5" />
            <span className="flex-1 text-left text-sm font-semibold">{qtyLabel(count)} item{member ? ` · diskon ${pct}%` : ""}</span>
            <span className="text-lg font-extrabold">{rp(total)}</span>
            <ChevronUp className="h-5 w-5" />
          </button>
        </div>
      )}

      {sheet === "cart" && <Sheet title="Keranjang" onClose={() => setSheet(null)}>{cartPanel}</Sheet>}
      {sheet === "manual" && <ManualItem onClose={() => setSheet(null)} onAdd={(name, price) => { setCart((c) => [...c, { key: `m${Date.now()}`, id: null, name, price, qty: 1 }]); setSheet(null); }} />}
      {sheet === "customer" && (
        <Sheet title="Pelanggan" onClose={() => setSheet(null)}>
          <div className="space-y-4">
            <div className="rounded-2xl bg-gold-soft/60 p-3">
              <p className="text-sm font-bold text-heading">Member EClub?</p>
              <p className="text-xs text-muted">Pindai QR Kartu Member, atau ketik nomor member / username. Diskon member langsung terpasang.</p>
              <div className="mt-2 flex gap-2">
                <input value={memberText} onChange={(e) => setMemberText(e.target.value)} placeholder="26AB000001 atau username" className="input bg-white" />
                <button type="button" disabled={!memberText.trim() || looking} onClick={() => lookup(memberText)} className="btn-primary shrink-0">{looking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cek"}</button>
              </div>
              <button type="button" onClick={() => setScan(true)} className="btn-gold mt-2 w-full"><QrCode className="h-4 w-4" /> Pindai Kartu Member</button>
              {memberErr && <p className="mt-2 text-xs font-semibold text-danger">{memberErr}</p>}
            </div>
            <CustomerPicker customers={customers} onPick={(c) => { setCust(c); setSheet(null); }} />
          </div>
        </Sheet>
      )}
      {sheet === "pay" && setup && (
        <Sheet title={`Checkout ${rp(total)}`} onClose={() => setSheet(null)}>
          <Checkout
            total={total}
            items={cart.map(({ id, name, price, qty }) => ({ id, name, price, qty }))}
            extra={extraOk}
            buyer={{ customerId: cust?.id ?? member?.customer_id ?? null, memberId: member?.member_id ?? null, name: cust?.name || member?.name || "", wa: cust?.wa ?? "" }}
            setup={setup}
            owner={!operatorNote}
            pockets={pockets}
            defaultPocket={defaultPocket}
            onDone={(x) => { setSheet(null); setSale(x); }}
          />
        </Sheet>
      )}
      {sheet === "pay" && !setup && (
        <PaySheet
          total={total}
          pockets={pockets}
          defaultPocket={defaultPocket}
          operatorNote={operatorNote}
          custName={cust?.name ?? member?.name ?? ""}
          onClose={() => setSheet(null)}
          onPaid={async (pocketId, paid, note, credit) => {
            const r = await posCheckout({ items: cart.map(({ id, name, price, qty }) => ({ id, name, price, qty })), customerId: cust?.id ?? member?.customer_id ?? null, name: credit?.name || cust?.name || member?.name || "", wa: cust?.wa || credit?.wa || "", memberId: member?.member_id ?? null, extra: extraOk, paid, note, pocketId, credit: credit ? { down: credit.down, due: credit.due } : null });
            const buyer = credit ? { id: cust?.id ?? null, name: credit.name || cust?.name || member?.name || "", wa: cust?.wa || credit.wa } : cust;
            if (r.ok) setDone({ ...r, items: cart, at: new Date().toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }), paidAmt: paid, member, cust: buyer });
            return r.error ?? null;
          }}
        />
      )}
      {scan && <QrScanner onResult={onScan} onClose={() => setScan(false)} />}
      {memberErr && !sheet && <p className="fixed inset-x-3 top-3 z-50 rounded-xl bg-danger px-4 py-3 text-sm font-semibold text-white shadow-lift" onClick={() => setMemberErr("")}>{memberErr}</p>}
    </>
  );
}

function CartPanel(p: {
  cart: Line[];
  member: PosMember | null;
  cust: { id: string | null; name: string; wa: string } | null;
  subtotal: number;
  pct: number;
  memberDisc: number;
  extra: number;
  setExtra: (n: number) => void;
  total: number;
  setQty: (k: string, q: number) => void;
  setPrice: (k: string, n: number) => void;
  clearMember: () => void;
  openCustomer: () => void;
  openScan: () => void;
  looking: boolean;
  onPay: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState(p.extra > 0);
  return (
    <div className="card overflow-hidden">
      {p.member ? (
        <div className="flex items-center gap-3 bg-gradient-to-r from-brand-deep to-brand p-3 text-white">
          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/15">{p.member.avatar_url ? <img src={p.member.avatar_url} alt="" className="h-full w-full object-cover" /> : <UserRound className="h-5 w-5" />}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{p.member.name}</span>
            <span className="flex flex-wrap items-center gap-1 text-[11px] text-white/80">
              <span className={`rounded-full px-1.5 py-0.5 font-bold ${TIER_TONE[p.member.tier]}`}>{TIER_LABEL[p.member.tier]}</span>
              {p.member.member_no}{p.member.visits > 0 && ` · ${p.member.visits}x belanja`}
            </span>
          </span>
          <span className="text-right">
            <span className="block text-lg font-extrabold text-gold">{p.pct}%</span>
            <button type="button" onClick={p.clearMember} className="text-[11px] text-white/70 underline">hapus</button>
          </span>
        </div>
      ) : (
        <div className="flex gap-2 border-b border-line p-3">
          <button type="button" onClick={p.openScan} className="btn-gold flex-1 py-2 text-sm">{p.looking ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />} Scan member</button>
          <button type="button" onClick={p.openCustomer} className="btn-ghost flex-1 py-2 text-sm"><UserRound className="h-4 w-4" /> {p.cust ? <span className="truncate">{p.cust.name}</span> : "Pelanggan"}</button>
        </div>
      )}
      {p.member && <button type="button" onClick={p.openCustomer} className="w-full border-b border-line px-3 py-2 text-left text-xs text-muted hover:text-heading">Pelanggan: <b className="text-heading">{p.cust?.name ?? p.member.name}</b> · ubah</button>}
      {p.member && p.pct === 0 && <p className="border-b border-line bg-paper px-3 py-2 text-[11px] text-muted">Diskon untuk {TIER_LABEL[p.member.tier]} di toko Anda masih 0%. Atur di <Link href="/bisnis/toko" className="font-semibold text-brand">Pengaturan toko</Link>.</p>}

      <div className="max-h-[42dvh] overflow-y-auto">
        {p.cart.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">Ketuk produk untuk menambah ke keranjang.</p>
        ) : (
          <ul className="divide-y divide-line">
            {p.cart.map((l) => (
              <li key={l.key} className="flex items-center gap-2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-heading">{l.name}</p>
                  {editing === l.key ? (
                    <div className="mt-1 w-32"><MoneyInput name="p" defaultValue={l.price} onValue={(n) => p.setPrice(l.key, n)} /></div>
                  ) : (
                    <button type="button" onClick={() => setEditing(l.key)} className="text-xs text-muted hover:text-brand">{rp(l.price)} · ubah harga</button>
                  )}
                  {l.stock != null && l.qty > l.stock && <p className="text-[11px] font-semibold text-danger">Stok tercatat tinggal {qtyLabel(l.stock)}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => p.setQty(l.key, l.qty - 1)} className="grid h-8 w-8 place-items-center rounded-lg bg-paper">{l.qty <= 1 ? <Trash2 className="h-3.5 w-3.5 text-danger" /> : <Minus className="h-3.5 w-3.5" />}</button>
                  <input value={qtyLabel(l.qty)} onChange={(e) => p.setQty(l.key, Number(e.target.value.replace(",", ".")) || 0)} inputMode="decimal" className="h-8 w-10 rounded-lg border border-line text-center text-sm font-bold" />
                  <button type="button" onClick={() => p.setQty(l.key, l.qty + 1)} className="grid h-8 w-8 place-items-center rounded-lg bg-paper"><Plus className="h-3.5 w-3.5" /></button>
                </div>
                <p className="w-20 text-right text-sm font-bold text-heading">{rp(l.price * l.qty)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-1.5 border-t border-line bg-paper/60 p-3 text-sm">
        <Row label="Subtotal" value={rp(p.subtotal)} />
        {p.memberDisc > 0 && <Row label={`Diskon member ${p.pct}%`} value={`-${rp(p.memberDisc)}`} tone="text-success" />}
        {showExtra ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted">Potongan lain</span>
            <div className="w-36"><MoneyInput name="extra" defaultValue={p.extra} onValue={p.setExtra} /></div>
          </div>
        ) : (
          <button type="button" onClick={() => setShowExtra(true)} className="text-xs font-semibold text-brand">+ Potongan lain</button>
        )}
        <div className="flex items-end justify-between pt-1">
          <span className="font-bold text-heading">Total</span>
          <span className="text-2xl font-extrabold text-brand">{rp(p.total)}</span>
        </div>
        <button type="button" disabled={!p.cart.length} onClick={p.onPay} className="btn-primary mt-2 w-full py-3 text-base disabled:opacity-50"><Wallet className="h-5 w-5" /> Bayar {rp(p.total)}</button>
      </div>
    </div>
  );
}

const Row = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
  <div className="flex justify-between"><span className="text-muted">{label}</span><span className={`font-semibold ${tone ?? "text-heading"}`}>{value}</span></div>
);

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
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

function ManualItem({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string, price: number) => void }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  return (
    <Sheet title="Item manual" onClose={onClose}>
      <div className="space-y-3">
        <div>
          <label className="label" htmlFor="mname">Nama barang / jasa</label>
          <input id="mname" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="input" placeholder="mis. Ongkos kirim, Jasa pasang" />
        </div>
        <div>
          <label className="label" htmlFor="mprice">Harga</label>
          <MoneyInput id="mprice" name="mprice" onValue={setPrice} />
        </div>
        <button type="button" disabled={!name.trim() || price <= 0} onClick={() => onAdd(name.trim(), price)} className="btn-primary w-full disabled:opacity-50"><Plus className="h-4 w-4" /> Tambah ke keranjang</button>
      </div>
    </Sheet>
  );
}

function CustomerPicker({ customers, onPick }: { customers: ShopCustomer[]; onPick: (c: { id: string | null; name: string; wa: string }) => void }) {
  const [s, setS] = useState("");
  const [name, setName] = useState("");
  const [wa, setWa] = useState("");
  const found = customers.filter((c) => !s || c.name.toLowerCase().includes(s.toLowerCase()) || (c.wa ?? "").includes(s.replace(/\D/g, "") || "~")).slice(0, 8);
  return (
    <div className="space-y-3">
      <div>
        <p className="label">Pelanggan lama</p>
        <input value={s} onChange={(e) => setS(e.target.value)} placeholder="Cari nama / nomor WA" className="input" />
        {found.length > 0 && (
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
            {found.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => onPick({ id: c.id, name: c.name, wa: c.wa ?? "" })} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-paper">
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-heading">{c.name}{c.member_no && <Crown className="ml-1 inline h-3 w-3 text-gold" />}</span><span className="text-xs text-muted">{c.wa ?? "tanpa WA"} · {c.visits}x</span></span>
                  <span className="text-xs font-semibold text-muted">{rp(c.total_spent)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="rounded-xl border border-dashed border-line p-3">
        <p className="label">Pelanggan baru</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama" maxLength={80} className="input" />
          <input value={wa} onChange={(e) => setWa(e.target.value)} placeholder="No. WhatsApp (opsional)" inputMode="tel" className="input" />
        </div>
        <button type="button" disabled={!name.trim()} onClick={() => onPick({ id: null, name: name.trim(), wa })} className="btn-primary mt-2 w-full disabled:opacity-50">Pakai</button>
        <p className="mt-1 text-[11px] text-muted">Otomatis tersimpan di daftar Pelanggan setelah transaksi.</p>
      </div>
    </div>
  );
}

/** Pelanggan bayar nanti atau baru DP (SQL 132). */
type Credit = { name: string; wa: string; down: number; due: string };

function PaySheet({ total, pockets, defaultPocket, operatorNote, custName, onClose, onPaid }: { total: number; pockets: Pocket[]; defaultPocket: string | null; operatorNote?: string; custName: string; onClose: () => void; onPaid: (pocketId: string | null, paid: number | null, note: string, credit: Credit | null) => Promise<string | null> }) {
  const [later, setLater] = useState(false);
  const [cr, setCr] = useState<Credit>({ name: custName, wa: "", down: 0, due: "" });
  const [pocket, setPocket] = useState<string | null>(defaultPocket && pockets.some((p) => p.id === defaultPocket) ? defaultPocket : pockets[0]?.id ?? null);
  const [paid, setPaid] = useState<number>(0);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const quick = [...new Set([total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000])].filter((n) => n >= total).slice(0, 4);
  const change = paid > total ? paid - total : 0;
  return (
    <Sheet title={`Bayar ${rp(total)}`} onClose={onClose}>
      <div className="space-y-4">
        {total > 0 && (
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-paper p-1">
            <button type="button" onClick={() => setLater(false)} className={`rounded-xl py-2 text-sm font-semibold ${later ? "text-muted" : "bg-white text-heading shadow-soft"}`}>💵 Lunas</button>
            <button type="button" onClick={() => setLater(true)} className={`rounded-xl py-2 text-sm font-semibold ${later ? "bg-white text-heading shadow-soft" : "text-muted"}`}>🧾 Bayar nanti / DP</button>
          </div>
        )}
        {later && (
          <div className="space-y-2 rounded-2xl border border-gold/50 bg-gold-soft/30 p-3">
            <div className="grid grid-cols-2 gap-2">
              <input value={cr.name} onChange={(e) => setCr({ ...cr, name: e.target.value })} placeholder="Nama pelanggan" maxLength={60} className="input" aria-label="Nama pelanggan" />
              <input value={cr.wa} onChange={(e) => setCr({ ...cr, wa: e.target.value })} placeholder="No. WA (opsional)" inputMode="tel" className="input" aria-label="Nomor WA" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><p className="text-xs text-muted">Uang muka (opsional)</p><MoneyInput name="down" defaultValue={cr.down} onValue={(n) => setCr((c) => ({ ...c, down: n }))} /></div>
              <label className="text-xs text-muted">Dibayar paling lambat<input type="date" value={cr.due} onChange={(e) => setCr({ ...cr, due: e.target.value })} className="input" /></label>
            </div>
            <p className="text-xs text-muted">Sisa <b className="text-heading">{rp(Math.max(0, total - cr.down))}</b> masuk ke Tagihan &amp; Piutang usaha dan diingatkan saat jatuh tempo.</p>
          </div>
        )}
        {later && cr.down <= 0 ? null : operatorNote ? (
          <p className="rounded-xl bg-paper px-3 py-2 text-sm text-muted">{operatorNote}</p>
        ) : (
        <div>
          <p className="label">{later ? "Uang muka masuk ke" : "Uang masuk ke"}</p>
          <div className="grid grid-cols-2 gap-2">
            {pockets.filter((p) => !later || p.business).map((p) => (
              <button key={p.id} type="button" onClick={() => setPocket(p.id)} className={`rounded-xl border px-3 py-2.5 text-left text-sm transition ${pocket === p.id ? "border-brand bg-brand/5 font-bold text-brand ring-1 ring-brand" : "border-line text-heading hover:border-brand/40"}`}>
                <span className="line-clamp-2">{p.label}</span>
              </button>
            ))}
            {!later && <button type="button" onClick={() => setPocket(null)} className={`rounded-xl border px-3 py-2.5 text-left text-xs ${pocket === null ? "border-brand bg-brand/5 font-bold text-brand" : "border-line text-muted"}`}>Jangan catat ke Keuangan</button>}
          </div>
          {pockets.length === 0 && <p className="mt-1 text-xs text-muted">Belum ada kantong. Buat di <Link href="/keuangan/kantong" className="font-semibold text-brand">Keuangan › Kantong</Link>.</p>}
        </div>
        )}
        {!later && <div>
          <p className="label">Uang diterima (untuk hitung kembalian)</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {quick.map((n) => (
              <button key={n} type="button" onClick={() => setPaid(n)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${paid === n ? "border-brand bg-brand text-white" : "border-line text-heading"}`}>{n === total ? "Uang pas" : rp(n)}</button>
            ))}
          </div>
          <MoneyInput key={paid} name="paid" defaultValue={paid} onValue={setPaid} placeholder="Boleh dikosongkan" />
          {change > 0 && <p className="mt-2 rounded-xl bg-success/10 px-3 py-2 text-lg font-extrabold text-success">Kembalian {rp(change)}</p>}
        </div>}
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan (opsional)" maxLength={400} className="input" />
        {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
        <button
          type="button"
          disabled={busy || (later ? !cr.name.trim() || cr.down >= total : paid > 0 && paid < total)}
          onClick={() => start(async () => { const e = await onPaid(pocket, later ? null : paid || null, note, later ? { ...cr, name: cr.name.trim() } : null); if (e) setErr(e); })}
          className="btn-primary w-full py-3 text-base disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />} Simpan transaksi
        </button>
        {!later && paid > 0 && paid < total && <p className="text-center text-xs font-semibold text-danger">Uang diterima kurang dari total. Baru bayar sebagian? Pilih Bayar nanti / DP.</p>}
        {later && cr.down >= total && <p className="text-center text-xs font-semibold text-danger">Uang muka sudah sama dengan total. Pilih Lunas saja.</p>}
      </div>
    </Sheet>
  );
}

function Receipt({ shop, done, onNew }: { shop: { name: string; reviewUrl?: string | null }; done: PosResult & { items: Line[]; at: string; paidAmt: number | null; member: PosMember | null; cust: { name: string; wa: string } | null }; onNew: () => void }) {
  const memberDisc = done.member ? Math.floor(((done.subtotal ?? 0) * (done.discountPct ?? 0)) / 100) : 0;
  const extra = Math.max(0, (done.discount ?? 0) - memberDisc);
  const text = receiptText({ shop: shop.name, code: done.code ?? "", date: done.at, items: done.items.map((l) => ({ ...l, id: l.id ?? "" })), subtotal: done.subtotal ?? 0, discountPct: done.discountPct ?? 0, memberDisc, extra, total: done.total ?? 0, paid: done.paidAmt, pocket: done.pocket, member: done.member?.member_no, left: done.left, review: shop.reviewUrl && done.code ? `${shop.reviewUrl}?ulasan=${done.code}#ulasan` : null });
  const wa = (done.cust?.wa ?? "").replace(/\D/g, "").replace(/^0/, "62");
  return (
    <div className="mx-auto max-w-md">
      <div className="card overflow-hidden text-center print:hidden">
        <div className="bg-gradient-to-br from-success to-emerald-600 p-6 text-white">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/20"><Check className="h-8 w-8" /></span>
          <p className="mt-3 text-sm text-white/80">Transaksi #{done.code} tersimpan</p>
          <p className="text-3xl font-extrabold">{rp(done.total ?? 0)}</p>
          {done.paidAmt && done.paidAmt > (done.total ?? 0) ? <p className="mt-1 text-lg font-bold">Kembalian {rp(done.paidAmt - (done.total ?? 0))}</p> : null}
        </div>
        <div className="space-y-1 p-4 text-sm text-muted">
          {done.warn && <p className="font-semibold text-danger">{done.warn}</p>}
          {!!done.left && <p>🧾 Belum dibayar <b className="text-heading">{rp(done.left)}</b>, tercatat di Tagihan &amp; Piutang.</p>}
          {done.recorded ? <p>✓ {done.left ? "Uang muka" : "Uang"} masuk ke <b className="text-heading">{done.pocket}</b> dan tercatat di Keuangan.</p> : done.left || done.warn ? null : <p>Tidak dicatat ke Keuangan.</p>}
          <p>✓ Stok produk yang dipantau sudah berkurang.</p>
          {done.cust?.name && <p>✓ Tercatat untuk pelanggan <b className="text-heading">{done.cust.name}</b>.</p>}
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-line p-4">
          <a href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn text-white" style={{ background: "#25D366" }}><Send className="h-4 w-4" /> Struk WA</a>
          <button type="button" onClick={() => window.print()} className="btn-ghost"><Printer className="h-4 w-4" /> Cetak struk</button>
          <button type="button" onClick={onNew} className="btn-primary col-span-2 py-3"><Plus className="h-4 w-4" /> Transaksi baru</button>
        </div>
      </div>
      {/* Struk cetak 58 mm */}
      <pre className="hidden whitespace-pre-wrap font-mono text-[11px] leading-snug text-black print:block" style={{ width: "58mm" }}>{text.replace(/\*/g, "")}</pre>
    </div>
  );
}
