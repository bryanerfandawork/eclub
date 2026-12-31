"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, ChevronDown, Factory, Minus, Package, Plus, Search, Wheat, X } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { deleteMaterial, startProduction } from "@/app/actions/bisnis-terhubung";
import { MaterialForm } from "@/app/(app)/bisnis/produksi/produksi-client";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { BackLayer } from "@/lib/back-layer";
import { qtyText, type Material } from "@/lib/biz-connect";

export type BoardProduct = {
  id: string;
  name: string;
  unit: string | null;
  photo: string | null;
  stock: number;
  track: boolean;
  min: number;
  /** Jumlah yang disarankan untuk dibuat. */
  suggest: number;
  /** Resep: bahan untuk sekali produksi → jadi `yield`. */
  yield: number;
  lines: { m: string | null; name: string; qty: number; unit: string }[];
};
export type BoardMaterial = { id: string; name: string; unit: string; stock: number; track: boolean; min: number; price?: number };
type Mode = { kind: "owner"; acts: { id: string; name: string }[] } | { kind: "team"; wsId: string };
type Tab = "produksi" | "bahan" | "produk";

/** 0 = habis, 1 = menipis, 2 = aman, 3 = tidak dipantau. Dipakai untuk warna dan urutan. */
const level = (x: { track: boolean; stock: number; min: number }) => (!x.track ? 3 : x.stock <= 0 ? 0 : x.min > 0 && x.stock <= x.min ? 1 : 2);
const PILL = [
  { label: "Habis", tone: "bg-danger text-white" },
  { label: "Menipis", tone: "bg-gold text-heading" },
  { label: "Aman", tone: "bg-success/10 text-success" },
  { label: "Tidak dipantau", tone: "bg-paper text-muted" },
];
const sorted = <T extends { track: boolean; stock: number; min: number; name: string }>(list: T[]) => [...list].sort((a, b) => level(a) - level(b) || a.name.localeCompare(b.name, "id"));

function Pill({ x }: { x: { track: boolean; stock: number; min: number } }) {
  const p = PILL[level(x)];
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.tone}`}>{p.label}</span>;
}

function Photo({ src, className }: { src: string | null; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" loading="lazy" className={`object-cover ${className}`} /> : <span className={`grid place-items-center bg-gold-soft text-brand ${className}`}><Package className="h-7 w-7" /></span>;
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 print:hidden sm:items-center sm:p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-md animate-rise overflow-y-auto rounded-t-3xl bg-card p-5 pb-8 shadow-xl sm:rounded-3xl sm:pb-5">
        <BackLayer onBack={onClose} />
        <div className="mb-3 flex items-start gap-3">
          <p className="min-w-0 flex-1 text-lg leading-snug font-bold text-heading">{title}</p>
          <button type="button" data-no-busy onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full bg-paper text-muted"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Ruang produksi: tiga tab (Produksi, Bahan baku, Produk). Dipakai pemilik di Bisnisku dan tim di Aktivitas.
 * `running` = kartu produksi yang sedang jalan; `history` = riwayat; `recipes` = pengatur resep (hanya pemilik).
 */
export function ProductionBoard({ mode, products, materials, running, openCount, history, recipes, editMaterials = false, buy }: {
  mode: Mode;
  products: BoardProduct[];
  materials: BoardMaterial[];
  running: React.ReactNode;
  openCount: number;
  history?: React.ReactNode;
  recipes?: React.ReactNode;
  editMaterials?: boolean;
  buy?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("produksi");
  const [make, setMake] = useState<BoardProduct | null>(null);
  const [mat, setMat] = useState<BoardMaterial | "baru" | null>(null);
  /** Daftar barang untuk satu kartu produksi: id produk → jumlah. */
  const [list, setList] = useState<Record<string, number>>({});
  const [review, setReview] = useState(false);
  const chosen = products.filter((p) => list[p.id] > 0);
  const [q, setQ] = useState("");
  const match = (name: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => name.toLowerCase().includes(w));
  const lowMats = materials.filter((m) => level(m) < 2).length;
  const lowProds = products.filter((p) => level(p) < 2).length;
  const tabs = [
    { key: "produksi" as const, label: "Produksi", icon: Factory, badge: openCount },
    { key: "bahan" as const, label: "Bahan baku", icon: Wheat, badge: lowMats },
    { key: "produk" as const, label: "Produk", icon: Package, badge: lowProds },
  ];
  const search = (n: number, what: string) => n > 8 && (
    <label className="relative mb-3 block">
      <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Cari ${what}`} aria-label={`Cari ${what}`} className="input pl-9" />
    </label>
  );

  return (
    <>
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-white p-1">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" data-no-busy aria-selected={tab === t.key} onClick={() => { setTab(t.key); setQ(""); }} className={`relative flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-xs font-bold transition sm:flex-row sm:justify-center sm:gap-2 sm:text-sm ${tab === t.key ? "bg-brand text-white shadow-soft" : "text-muted hover:bg-paper"}`}>
            <t.icon className="h-5 w-5" /> {t.label}
            {t.badge > 0 && <span className={`absolute top-1 right-2 rounded-full px-1.5 text-[11px] sm:static ${tab === t.key ? "bg-white text-brand" : "bg-gold text-heading"}`}>{t.badge}</span>}
          </button>
        ))}
      </div>

      {tab === "produksi" && (
        <div className="mt-4 space-y-5">
          {openCount > 0 && running}
          <section>
            <h2 className="mb-2 font-bold text-heading">Mau buat apa? <span className="font-normal text-muted">Ketuk produknya, boleh lebih dari satu.</span></h2>
            {products.length === 0 ? (
              <p className="rounded-2xl bg-white p-4 text-sm text-muted">Belum ada produk. {mode.kind === "owner" ? "Tambahkan dulu di menu Produk." : "Minta pemilik usaha menambahkannya."}</p>
            ) : (
              <>
                {search(products.length, "produk")}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {sorted(products).filter((p) => match(p.name)).map((p) => (
                    <button key={p.id} type="button" data-no-busy onClick={() => setMake(p)} className="card overflow-hidden text-left transition hover:border-brand/40 active:scale-[0.98]">
                      <Photo src={p.photo} className="aspect-[4/3] w-full" />
                      <span className="block p-2.5">
                        <span className="line-clamp-2 min-h-10 text-sm font-bold text-heading">{p.name}</span>
                        <span className="mt-1 flex items-center justify-between gap-1">
                          <span className="text-xs text-muted">{p.track ? `Stok ${qtyText(p.stock)}` : ""}</span>
                          {level(p) < 2 && <Pill x={p} />}
                        </span>
                        <span className={`mt-2 flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${list[p.id] ? "bg-brand text-white" : "bg-brand/10 text-brand"}`}>{list[p.id] ? <><CheckCircle2 className="h-3.5 w-3.5" /> Dipilih {qtyText(list[p.id])}</> : <><Plus className="h-3.5 w-3.5" /> Buat</>}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
          {openCount === 0 && running}
          {history}
        </div>
      )}

      {tab === "bahan" && (
        <div className="mt-4">
          {(buy || editMaterials) && (
            <div className="mb-3 flex gap-2 *:flex-1">
              {materials.length > 0 && buy}
              {editMaterials && <button type="button" data-no-busy onClick={() => setMat("baru")} className="btn-ghost justify-center"><Plus className="h-4 w-4" /> Bahan baru</button>}
            </div>
          )}
          {materials.length === 0 ? (
            <p className="rounded-2xl bg-white p-4 text-sm text-muted">Belum ada bahan baku.{editMaterials ? " Tekan \"Bahan baru\" untuk mulai." : " Minta pemilik usaha menambahkannya."}</p>
          ) : (
            <>
              {search(materials.length, "bahan")}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {sorted(materials).filter((m) => match(m.name)).map((m) => {
                  const body = (
                    <>
                      <span className="line-clamp-2 text-sm font-bold text-heading">{m.name}</span>
                      <span className={`mt-1 block text-2xl font-extrabold ${level(m) === 0 ? "text-danger" : "text-heading"}`}>{m.track ? qtyText(m.stock) : "–"} <span className="text-xs font-semibold text-muted">{m.unit}</span></span>
                      <span className="mt-1 block"><Pill x={m} /></span>
                      {editMaterials && <span className="mt-2 block text-xs font-semibold text-brand">Ubah ›</span>}
                    </>
                  );
                  const cls = `card p-3 text-left ${level(m) === 0 ? "border-danger/40" : level(m) === 1 ? "border-gold" : ""}`;
                  return editMaterials ? (
                    <button key={m.id} type="button" data-no-busy onClick={() => setMat(m)} className={`${cls} transition active:scale-[0.98]`}>{body}</button>
                  ) : (
                    <div key={m.id} className={cls}>{body}</div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {tab === "produk" && (
        <div className="mt-4">
          {recipes ?? (
            <>
              {search(products.length, "produk")}
              <ul className="grid gap-3 sm:grid-cols-2">
                {sorted(products).filter((p) => match(p.name)).map((p) => (
                  <li key={p.id} className="card p-3">
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-center gap-3">
                        <Photo src={p.photo} className="h-14 w-14 shrink-0 rounded-xl" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-sm font-bold text-heading">{p.name}</span>
                          <span className="mt-1 flex items-center gap-2 text-xs text-muted">{p.track && `Stok ${qtyText(p.stock)} ${p.unit ?? "pcs"}`} <Pill x={p} /></span>
                        </span>
                        <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180" />
                      </summary>
                      <div className="mt-3 rounded-xl bg-paper p-3 text-sm">
                        {p.lines.length === 0 ? <p className="text-muted">Resep belum diisi.</p> : (
                          <>
                            <p className="text-xs font-bold text-heading">Resep (jadi {qtyText(p.yield || 1)} {p.unit ?? "pcs"})</p>
                            <ul className="mt-1">{p.lines.map((l, i) => <li key={i} className="flex justify-between gap-2"><span>{l.name}</span><span className="text-muted">{qtyText(l.qty)} {l.unit}</span></li>)}</ul>
                          </>
                        )}
                        <button type="button" data-no-busy onClick={() => setMake(p)} className="btn-primary mt-3 w-full justify-center"><Factory className="h-4 w-4" /> Buat produk ini</button>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {chosen.length > 0 && !make && !review && (
        <div className="sticky bottom-24 z-10 mt-4 lg:bottom-4">
          <button type="button" data-no-busy onClick={() => setReview(true)} className="btn-primary w-full justify-center py-3.5 text-base shadow-xl"><Factory className="h-5 w-5" /> {chosen.length} barang dipilih · Lanjut</button>
        </div>
      )}
      {make && (
        <ItemSheet
          key={make.id}
          p={make}
          mats={materials}
          qty={list[make.id]}
          others={chosen.filter((x) => x.id !== make.id).length}
          onClose={() => setMake(null)}
          onPick={(n, go) => { setList((v) => ({ ...v, [make.id]: n })); setMake(null); setTab("produksi"); if (go) setReview(true); }}
          onRemove={() => { setList((v) => ({ ...v, [make.id]: 0 })); setMake(null); }}
        />
      )}
      {review && <ReviewSheet items={chosen} list={list} mats={materials} mode={mode} onQty={(id, n) => setList((v) => ({ ...v, [id]: n }))} onClose={() => setReview(false)} onDone={() => { setList({}); setReview(false); setTab("produksi"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
      {mat && (
        <Sheet title={mat === "baru" ? "Bahan baru" : mat.name} onClose={() => setMat(null)}>
          <MaterialForm m={mat === "baru" ? undefined : ({ ...mat, shop_id: "", price: mat.price ?? 0, track_stock: mat.track, min_stock: mat.min } as Material)} />
          {mat !== "baru" && (
            <form action={async (f) => { await deleteMaterial(f); setMat(null); }} className="mt-2 text-right">
              <input type="hidden" name="id" value={mat.id} />
              <button className="text-xs font-semibold text-muted hover:text-danger" data-confirm={`Yakin hapus bahan ${mat.name}?`}>Hapus bahan</button>
            </form>
          )}
        </Sheet>
      )}
    </>
  );
}

/** Bahan yang dibutuhkan untuk beberapa barang sekaligus; bahan yang sama dijumlahkan. */
function needsOf(items: { p: BoardProduct; qty: number }[], mats: BoardMaterial[]) {
  const map = new Map<string, { name: string; need: number; unit: string; have: number | null }>();
  for (const { p, qty } of items)
    for (const l of p.lines) {
      const m = l.m ? mats.find((x) => x.id === l.m) : null;
      const key = m?.id ?? `${l.name}|${l.unit}`;
      const cur = map.get(key) ?? { name: m?.name ?? l.name, need: 0, unit: m?.unit ?? l.unit, have: m?.track ? m.stock : null };
      cur.need += (l.qty * qty) / (p.yield || 1);
      map.set(key, cur);
    }
  return [...map.values()];
}

function Needs({ needs }: { needs: ReturnType<typeof needsOf> }) {
  if (!needs.length) return null;
  const short = needs.filter((x) => x.have !== null && x.have < x.need).length;
  return (
    <div className="mt-4 rounded-2xl border border-line p-3">
      <p className="flex items-center gap-1.5 text-sm font-bold text-heading">
        {short > 0 ? <><AlertTriangle className="h-4 w-4 text-danger" /> {short} bahan kurang</> : <><Wheat className="h-4 w-4 text-gold" /> Bahan yang dipakai</>}
      </p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {needs.map((x, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">{x.name}</span>
            <span className={`shrink-0 font-semibold ${x.have !== null && x.have < x.need ? "text-danger" : "text-heading"}`}>
              {qtyText(x.need)} {x.unit}{x.have !== null && <span className="font-normal text-muted"> · ada {qtyText(x.have)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const toNum = (s: string) => Number(s.replace(",", ".")) || 0;

/** Jumlah besar dengan tombol − +. */
function Stepper({ value, onChange, step, unit, small }: { value: string; onChange: (v: string) => void; step: number; unit: string; small?: boolean }) {
  const bump = (d: number) => onChange(String(Math.max(step, Math.round((toNum(value) + d) * 100) / 100)));
  const btn = `grid shrink-0 place-items-center rounded-2xl bg-paper text-heading active:scale-95 ${small ? "h-10 w-10" : "h-14 w-14"}`;
  return (
    <div className="flex items-center gap-2">
      <button type="button" data-no-busy onClick={() => bump(-step)} aria-label="Kurangi" className={btn}><Minus className="h-5 w-5" /></button>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} aria-label={`Jumlah ${unit}`} className={`input min-w-0 flex-1 text-center font-extrabold ${small ? "h-10 text-lg" : "h-14 text-3xl"}`} />
      <button type="button" data-no-busy onClick={() => bump(step)} aria-label="Tambah" className={btn}><Plus className="h-5 w-5" /></button>
    </div>
  );
}

/** Ketuk produk: atur jumlah, lalu lanjut ke kartu atau tambah barang lain dulu. */
function ItemSheet({ p, mats, qty: picked, others, onClose, onPick, onRemove }: { p: BoardProduct; mats: BoardMaterial[]; qty?: number; others: number; onClose: () => void; onPick: (qty: number, go: boolean) => void; onRemove: () => void }) {
  const [qty, setQty] = useState(String(picked || p.suggest || p.yield || 1));
  const n = toNum(qty);
  const unit = p.unit ?? "pcs";
  return (
    <Sheet title={p.name} onClose={onClose}>
      <p className="mb-2 text-sm font-semibold text-muted">Buat berapa {unit}?</p>
      <Stepper value={qty} onChange={setQty} step={p.yield > 1 ? p.yield : 1} unit={unit} />
      <Needs needs={needsOf([{ p, qty: n }], mats)} />
      <button type="button" data-no-busy disabled={!(n > 0)} onClick={() => onPick(n, true)} className="btn-primary mt-4 w-full justify-center py-3.5 text-base"><Factory className="h-5 w-5" /> {others > 0 ? `Lanjut (${others + 1} barang)` : "Lanjut"}</button>
      <button type="button" data-no-busy disabled={!(n > 0)} onClick={() => onPick(n, false)} className="btn-ghost mt-2 w-full justify-center py-3"><Plus className="h-4 w-4" /> Tambah barang lain</button>
      {!!picked && <button type="button" data-no-busy onClick={onRemove} className="mt-3 w-full text-xs font-semibold text-muted">Keluarkan dari daftar</button>}
    </Sheet>
  );
}

/** Kartu sebelum dimulai: judul, poin barang + jumlah, total bahan, satu tombol. */
function ReviewSheet({ items, list, mats, mode, onQty, onClose, onDone }: { items: BoardProduct[]; list: Record<string, number>; mats: BoardMaterial[]; mode: Mode; onQty: (id: string, n: number) => void; onClose: () => void; onDone: () => void }) {
  const [state, action] = useActionState(startProduction, undefined);
  const [title, setTitle] = useState("");
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(items.map((p) => [p.id, String(list[p.id])])));
  const payload = items.map((p) => ({ id: p.id, qty: toNum(text[p.id] ?? "") }));

  if (state?.message)
    return (
      <Sheet title="Produksi" onClose={onDone}>
        <p className="flex items-center gap-2 rounded-2xl bg-success/10 p-4 font-semibold text-success"><CheckCircle2 className="h-5 w-5 shrink-0" /> {state.message}</p>
        <button type="button" data-no-busy onClick={onDone} className="btn-primary mt-4 w-full justify-center py-3">Lihat kartu</button>
      </Sheet>
    );

  return (
    <Sheet title="Kartu produksi" onClose={onClose}>
      <form action={action}>
        <input type="hidden" name="items" value={JSON.stringify(payload)} />
        {mode.kind === "team" && <><input type="hidden" name="team" value="1" /><input type="hidden" name="workspace_id" value={mode.wsId} /></>}
        <label className="text-xs font-semibold text-muted">Judul (boleh kosong)<input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="mis. Pesanan arisan Sabtu" className="input mt-1" /></label>
        <ul className="mt-3 divide-y divide-line">
          {items.map((p) => (
            <li key={p.id} className="py-2.5">
              <p className="mb-1.5 text-sm font-bold text-heading">{p.name} <span className="font-normal text-muted">({p.unit ?? "pcs"})</span></p>
              <Stepper small value={text[p.id] ?? ""} onChange={(v) => { setText((x) => ({ ...x, [p.id]: v })); if (toNum(v) > 0) onQty(p.id, toNum(v)); }} step={p.yield > 1 ? p.yield : 1} unit={p.name} />
            </li>
          ))}
        </ul>
        <button type="button" data-no-busy onClick={onClose} className="mt-1 text-sm font-semibold text-brand">+ Tambah barang lain</button>
        <Needs needs={needsOf(items.map((p) => ({ p, qty: toNum(text[p.id] ?? "") })), mats)} />
        <details className="mt-3">
          <summary className="cursor-pointer py-1 text-sm font-semibold text-brand">Tenggat & catatan (boleh kosong)</summary>
          <div className="mt-2 grid gap-2">
            <label className="text-xs">Harus jadi tanggal<input name="due" type="date" className="input mt-1" /></label>
            <label className="text-xs">Catatan<input name="note" maxLength={200} className="input mt-1" /></label>
            {mode.kind === "owner" && mode.acts.length > 0 && (
              <label className="text-xs">Jadikan tugas di<select name="workspace_id" defaultValue={mode.acts[0].id} className="input mt-1"><option value="">Tidak usah (catat di sini saja)</option>{mode.acts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            )}
          </div>
        </details>
        <SubmitButton className="btn-primary mt-4 w-full justify-center py-3.5 text-base"><Factory className="h-5 w-5" /> Mulai produksi</SubmitButton>
        <div className="mt-2"><FormMessage state={state} /></div>
      </form>
    </Sheet>
  );
}
