"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpToLine, ChevronDown, ClipboardPaste, Crop, ImagePlus, Loader2, Package, Plus, Sparkles, Trash2 } from "lucide-react";
import { saveProductBatch, type BulkRow } from "@/app/actions/shop";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import type { AiState } from "@/components/shop/ai-write";
import { uploadCentered, useCropUpload } from "@/components/shop/image-upload";
import { PhotoWrite, writeFromPhoto, type PhotoDraft } from "@/components/shop/photo-write";
import { PriceFields, RpInput, type Price } from "@/components/shop/price-fields";
import { SectionPicker } from "@/components/shop/section-picker";
import { OptionsEditor, TypeSelect } from "@/components/shop/variant-editor";
import { MAX_VARIANTS, combos, guessType, parseList, productType, sameSection, type VariantOption } from "@/lib/variants";

/** null = ikut isian "Sama untuk semua". */
type Row = { key: string; name: string; description: string; photos: string[]; section: string | null; price: Price | null; cost: number | null; options: VariantOption[] | null; stock: string | null; error?: string };
type Common = { section: string; price: Price; cost: number; unit: string; type: string | null; multi: boolean; options: VariantOption[]; track: boolean; stock: string; min: string };
const START: Common = { section: "", price: { init: 0, price: 0 }, cost: 0, unit: "", type: null, multi: false, options: [], track: false, stock: "", min: "" };
const MAX_ROWS = 50;
const MAX_PICK = 30;
let seq = 0;
const newRow = (x: Partial<Row> = {}): Row => ({ key: `${Date.now()}-${seq++}`, name: "", description: "", photos: [], section: null, price: null, cost: null, options: null, stock: null, ...x });
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function BulkUpload({ shopId, category, sections, ai }: { shopId: string; category: string; sections: { name: string; count: number }[]; ai: AiState }) {
  const router = useRouter();
  const draftKey = `eclub_produk_massal_${shopId}`;
  const [rows, setRows] = useState<Row[]>([]);
  const [all, setAll] = useState<Common>(START);
  const [loaded, setLoaded] = useState(false);
  const [up, setUp] = useState<{ done: number; total: number } | null>(null);
  const [busy, setBusy] = useState<{ t: string } | null>(null);
  const [err, setErr] = useState("");
  const [paste, setPaste] = useState<string | null>(null);
  const [priceKey, setPriceKey] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const live = useRef(rows);
  live.current = rows;

  // Isian yang belum disimpan bertahan di HP ini.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null") as { rows: Row[]; all: Common } | null;
      if (d?.rows?.length) { setRows(d.rows); setAll({ ...START, ...d.all }); setPriceKey(1); }
    } catch {}
    setLoaded(true);
  }, [draftKey]);
  useEffect(() => {
    if (!loaded) return;
    try {
      if (rows.length) localStorage.setItem(draftKey, JSON.stringify({ rows, all }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [loaded, rows, all, draftKey]);

  const set = (key: string, x: Partial<Row>) => setRows((l) => l.map((r) => (r.key === key ? { ...r, error: undefined, ...x } : r)));
  const { edit, dialog, err: cropErr } = useCropUpload("product", (url, old) => setRows((l) => l.map((r) => ({ ...r, photos: r.photos.map((u) => (u === old ? url : u)) }))));
  const type = all.type ?? guessType(all.section, rows.find((r) => r.name)?.name ?? "", category);
  const info = productType(type)!;

  const pick = async (files: File[]) => {
    const room = MAX_ROWS - live.current.length;
    const list = files.slice(0, Math.min(MAX_PICK, room));
    if (!list.length) return setErr(`Paling banyak ${MAX_ROWS} produk sekali simpan. Simpan dulu yang ini.`);
    setErr(files.length > list.length ? `Yang diunggah ${list.length} foto dulu. Sisanya bisa dipilih lagi sesudah ini.` : "");
    setUp({ done: 0, total: list.length });
    const urls: (string | null)[] = list.map(() => null);
    let next = 0;
    let failed = 0;
    // Tiga foto sekaligus: cepat, tapi tidak membuat HP macet. Urutan mengikuti urutan memilih.
    await Promise.all(Array.from({ length: Math.min(3, list.length) }, async () => {
      while (next < list.length) {
        const i = next++;
        const r = await uploadCentered(list[i]).catch(() => ({ error: "x" }) as { url?: string; error?: string });
        if (r.url) urls[i] = r.url;
        else { failed++; if (r.error && r.error !== "x") setErr(r.error); }
        setUp((u) => (u ? { ...u, done: u.done + 1 } : u));
      }
    }));
    const ok = urls.filter((u): u is string => !!u);
    setRows((l) => {
      // Baris dari daftar tempel yang belum berfoto diisi lebih dulu, berurutan.
      const q = [...ok];
      const filled = l.map((r) => (!r.photos.length && q.length ? { ...r, photos: [q.shift()!] } : r));
      return [...filled, ...q.map((u) => newRow({ photos: [u] }))];
    });
    setUp(null);
    if (failed) setErr(`${failed} foto belum terunggah. Coba pilih lagi foto itu.`);
  };

  const applyList = () => {
    const items = parseList(paste ?? "");
    if (!items.length) return setErr("Tempel dulu daftarnya, satu baris satu produk.");
    setRows((l) => {
      const q = [...items];
      const fill = (r: Row): Row => { const x = q.shift()!; return { ...r, name: x.name, description: x.description || r.description, price: x.price ? { init: x.price, price: x.price } : r.price, error: undefined }; };
      const next = l.map((r) => (!r.name && q.length ? fill(r) : r));
      while (q.length && next.length < MAX_ROWS) next.push(fill(newRow()));
      return next;
    });
    setPaste(null);
    setErr("");
  };

  const draftInto = (r: Row, d: PhotoDraft): Partial<Row> => ({ name: d.name, description: d.description, ...(all.section || r.section || !d.section ? {} : { section: d.section }) });
  const known = [...new Set([...sections.map((x) => x.name), ...rows.map((r) => r.section ?? "").filter(Boolean)])];
  const blank = rows.filter((r) => !r.name.trim() && r.photos[0]);
  const writeAll = async () => {
    if (!(await askConfirm(`AI akan menulis ${blank.length} produk yang belum bernama. Memakai ${blank.length} kredit.`, "Ya, tulis"))) return;
    setErr("");
    for (let i = 0; i < blank.length; i++) {
      setBusy({ t: `AI menulis ${i + 1} dari ${blank.length}…` });
      const d = await writeFromPhoto(blank[i].photos[0], "", known);
      if (d.error) { setErr(d.error); break; }
      set(blank[i].key, draftInto(blank[i], d));
    }
    setBusy(null);
  };

  const optionsOf = (r: Row) => (all.multi ? (r.options ?? all.options).filter((o) => o.values.length) : []);
  const priceOf = (r: Row) => r.price ?? all.price;
  const save = async () => {
    setErr("");
    const problem = (r: Row) => (!r.name.trim() ? "Isi nama produk." : priceOf(r).price > priceOf(r).init ? "Harga setelah diskon harus lebih rendah dari harga awal." : all.multi && !optionsOf(r).length ? "Pilih ukuran atau variannya." : combos(optionsOf(r)).length > MAX_VARIANTS ? `Variannya lebih dari ${MAX_VARIANTS}.` : undefined);
    const bad = rows.filter(problem);
    if (bad.length) {
      setRows((l) => l.map((r) => ({ ...r, error: problem(r) })));
      setErr(`${bad.length} produk belum lengkap. Yang perlu diisi ditandai merah.`);
      document.getElementById(`r-${bad[0].key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const free = rows.filter((r) => !priceOf(r).price);
    if (free.length && !(await askConfirm(`${free.length} produk harganya masih kosong (Rp0). Tetap simpan?`, "Tetap simpan"))) return;
    const send: BulkRow[] = rows.map((r) => {
      const p = priceOf(r);
      const section = r.section ?? all.section;
      return { key: r.key, name: r.name, description: r.description, section, price: p.price, compare: p.init > p.price ? p.init : null, cost: r.cost ?? all.cost, unit: all.unit, photos: r.photos, ptype: all.multi || all.type ? type : guessType(section, r.name, category), track: all.track, stock: r.stock ?? all.stock, min: all.min, options: optionsOf(r) };
    });
    let ok = 0;
    const failed = new Map<string, string>();
    for (let i = 0; i < send.length; i += 5) {
      setBusy({ t: `Menyimpan ${Math.min(i + 5, send.length)} dari ${send.length}…` });
      const part = send.slice(i, i + 5);
      const res = await saveProductBatch(part).catch(() => null);
      if (!res || res.error) { setErr(res?.error ?? "Koneksi terputus. Buka daftar Produk dulu untuk melihat yang sudah masuk, lalu simpan sisanya."); break; }
      const good = new Set<string>();
      for (const x of res.results ?? []) if (x.error) failed.set(x.key, x.error); else good.add(x.key);
      ok += good.size;
      // Yang sudah masuk langsung hilang dari daftar, jadi menekan Simpan lagi tidak membuatnya dobel.
      setRows((l) => l.filter((r) => !good.has(r.key)).map((r) => (failed.has(r.key) ? { ...r, error: failed.get(r.key) } : r)));
    }
    setBusy(null);
    if (ok) toast(`${ok} produk tersimpan ✓`);
    if (ok === send.length) router.push("/bisnis/produk");
    else if (failed.size) setErr(`${ok} produk tersimpan, ${failed.size} belum. Alasannya ada di tiap produk.`);
  };

  const count = all.multi ? combos(all.options).length : 0;
  return (
    <div className="space-y-4 pb-40">
      <section className="card p-4">
        <h2 className="font-bold text-heading">1. Pilih fotonya</h2>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" disabled={!!up} onClick={() => file.current?.click()} className="btn-primary min-h-12">{up ? <><Loader2 className="h-4 w-4 animate-spin" /> {up.done}/{up.total} foto</> : <><ImagePlus className="h-5 w-5" /> Pilih foto</>}</button>
          <button type="button" onClick={() => setPaste(paste === null ? "" : null)} className="btn-ghost min-h-12"><ClipboardPaste className="h-5 w-5" /> Tempel daftar</button>
        </div>
        <p className="mt-2 text-xs text-muted">Paling banyak {MAX_PICK} foto sekali pilih. Foto dipotong rata tengah, dan zoom-nya bisa diatur sesudahnya.</p>
        <input ref={file} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void pick(l); }} />
        {paste !== null && (
          <div className="mt-3 rounded-xl bg-paper p-3">
            <label htmlFor="paste" className="text-xs font-semibold text-heading">Satu baris satu produk: nama; harga; deskripsi</label>
            <textarea id="paste" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Jersey kuning; 200.000; Bahan dry fit\nJersey merah 185rb"} className="input mt-1 bg-white" />
            <p className="mt-1 text-xs text-muted">Bisa disalin dari WhatsApp, catatan, atau Excel. Diisikan berurutan ke foto yang belum bernama.</p>
            <button type="button" onClick={applyList} className="btn-primary mt-2 w-full">Isikan ke daftar</button>
          </div>
        )}
        {(err || cropErr) && <p role="alert" className="mt-3 rounded-xl bg-danger/10 p-3 text-sm font-semibold text-danger">{err || cropErr}</p>}
      </section>

      {rows.length > 0 && (
        <section className="card space-y-4 p-4">
          <div><h2 className="font-bold text-heading">2. Sama untuk semua</h2><p className="text-xs text-muted">Isi sekali, berlaku untuk {rows.length} produk. Yang berbeda bisa diganti di tiap produk.</p></div>
          <div><label className="label" htmlFor="all-section">Kategori</label><SectionPicker id="all-section" value={all.section} onChange={(section) => setAll((a) => ({ ...a, section }))} list={sections} suggest={info.sections} /></div>
          <PriceFields key={`all-${priceKey}`} id="all-price" value={all.price} onChange={(price) => setAll((a) => ({ ...a, price }))} />
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="all-cost">Modal per item</label><RpInput id="all-cost" value={all.cost} onChange={(cost) => setAll((a) => ({ ...a, cost }))} /></div>
            <div><label className="label" htmlFor="all-unit">Satuan</label><input id="all-unit" value={all.unit} maxLength={20} onChange={(e) => setAll((a) => ({ ...a, unit: e.target.value }))} placeholder={info.units[0]} className="input" /></div>
          </div>
          <div className="rounded-xl border border-line bg-paper/50 p-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" checked={all.multi} onChange={(e) => setAll((a) => ({ ...a, multi: e.target.checked, options: a.options.length ? a.options : [{ name: info.options[0].name, values: [] }] }))} className="h-4 w-4 accent-brand" /> Ada pilihan ukuran atau varian</label>
            {all.multi && (
              <div className="mt-3 space-y-3">
                <TypeSelect id="all-type" value={type} onChange={(k) => setAll((a) => ({ ...a, type: k, options: a.options.some((o) => o.values.length) ? a.options : [{ name: productType(k)!.options[0].name, values: [] }] }))} />
                <OptionsEditor type={type} options={all.options} onChange={(options) => setAll((a) => ({ ...a, options }))} />
                {count > 0 && <p className={`text-xs ${count > MAX_VARIANTS ? "font-semibold text-danger" : "text-muted"}`}>{count} varian per produk{count > MAX_VARIANTS ? `. Paling banyak ${MAX_VARIANTS}.` : "."}</p>}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-line p-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" checked={all.track} onChange={(e) => setAll((a) => ({ ...a, track: e.target.checked }))} className="h-4 w-4 accent-brand" /> Pantau stok</label>
            {all.track && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div><label className="label text-xs" htmlFor="all-stock">Stok awal {all.multi ? "tiap varian" : "tiap produk"}</label><input id="all-stock" inputMode="decimal" value={all.stock} onChange={(e) => setAll((a) => ({ ...a, stock: e.target.value }))} placeholder="0" className="input" /></div>
                <div><label className="label text-xs" htmlFor="all-min">Ingatkan bila sisa</label><input id="all-min" inputMode="decimal" value={all.min} onChange={(e) => setAll((a) => ({ ...a, min: e.target.value }))} placeholder="0" className="input" /></div>
              </div>
            )}
          </div>
        </section>
      )}

      {rows.length > 0 && (
        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-heading">3. Lengkapi tiap produk ({rows.length})</h2>
            {ai === "on" && blank.length > 0 && <button type="button" disabled={!!busy} onClick={writeAll} className="flex min-h-10 items-center gap-1.5 rounded-full bg-gold-soft px-3 text-xs font-bold text-brand-deep"><Sparkles className="h-3.5 w-3.5 text-gold" /> Tulis semua dari foto ({blank.length} kredit)</button>}
          </div>
          <ul className="space-y-3">
            {rows.map((r, i) => (
              <RowCard key={r.key} r={r} first={i === 0} all={all} type={type} sections={sections} known={known} suggest={info.sections} ai={ai} example={info.example} set={(x) => set(r.key, x)} onDraft={(d) => set(r.key, draftInto(r, d))} onCrop={edit}
                onMerge={() => setRows((l) => { const at = l.findIndex((x) => x.key === r.key); const prev = l[at - 1]; return !prev || prev.photos.length + r.photos.length > 5 ? l : l.filter((_, j) => j !== at).map((x) => (x.key === prev.key ? { ...x, photos: [...x.photos, ...r.photos] } : x)); })}
                canMerge={i > 0 && rows[i - 1].photos.length + r.photos.length <= 5 && r.photos.length > 0}
                onSplit={() => setRows((l) => l.flatMap((x) => (x.key === r.key ? [{ ...x, photos: x.photos.slice(0, 1) }, ...x.photos.slice(1).map((u) => newRow({ photos: [u] }))] : [x])))}
                onRemove={() => setRows((l) => l.filter((x) => x.key !== r.key))} />
            ))}
          </ul>
          <button type="button" onClick={() => rows.length < MAX_ROWS && setRows((l) => [...l, newRow()])} className="btn-ghost mt-3 w-full"><Plus className="h-4 w-4" /> Tambah produk tanpa foto</button>
          <button type="button" onClick={() => { void askConfirm("Yakin kosongkan semua isian ini?", "Ya, kosongkan").then((y) => { if (y) { setRows([]); setAll(START); setPriceKey((k) => k + 1); } }); }} className="mt-2 min-h-10 w-full text-center text-xs font-semibold text-muted">Kosongkan semua</button>
        </section>
      )}

      {rows.length > 0 && (
        <div className="fixed bottom-[calc(100px+env(safe-area-inset-bottom))] left-3 right-[84px] z-40 mx-auto max-w-lg lg:bottom-6 lg:right-3">
          <button type="button" disabled={!!busy || !!up} onClick={save} className="btn-primary min-h-12 w-full text-base shadow-lift disabled:opacity-80">{busy ? <><Loader2 className="h-5 w-5 animate-spin" /> {busy.t}</> : `Simpan ${rows.length} produk`}</button>
        </div>
      )}
      {dialog}
    </div>
  );
}

type CardProps = { r: Row; first: boolean; all: Common; type: string; sections: { name: string; count: number }[]; known: string[]; suggest: string[]; ai: AiState; example: string; set: (x: Partial<Row>) => void; onDraft: (d: PhotoDraft) => void; onCrop: (url: string) => void; onMerge: () => void; canMerge: boolean; onSplit: () => void; onRemove: () => void };

function RowCard({ r, first, all, type, sections, known, suggest, ai, example, set, onDraft, onCrop, onMerge, canMerge, onSplit, onRemove }: CardProps) {
  const [open, setOpen] = useState(false);
  const p = r.price ?? all.price;
  const section = r.section ?? all.section;
  const n = all.multi ? combos(r.options ?? all.options).length : 0;
  const list = [...sections, ...known.filter((x) => !sameSection(x, sections.map((s) => s.name))).map((name) => ({ name, count: 0 }))];
  return (
    <li id={`r-${r.key}`} className={`card p-3 ${r.error ? "ring-2 ring-danger" : ""}`}>
      <div className="flex gap-3">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-paper">
          {r.photos[0] ? <button type="button" onClick={() => onCrop(r.photos[0])} aria-label="Atur zoom foto" className="h-full w-full"><img src={r.photos[0]} alt="" className="h-full w-full object-cover" /><span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/50 py-0.5 text-[9px] font-bold text-white"><Crop className="h-2.5 w-2.5" />{r.photos.length > 1 ? `${r.photos.length} FOTO` : "ATUR"}</span></button> : <Package className="absolute inset-0 m-auto h-7 w-7 text-line" />}
        </div>
        <div className="min-w-0 flex-1">
          <input value={r.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder={`Nama, mis. ${example}`} aria-label="Nama produk" aria-invalid={!!r.error && !r.name.trim()} className="input" />
          <p className="mt-1.5 truncate text-xs text-muted"><b className="text-brand">{rp(p.price)}</b>{p.init > p.price && <> <s>{rp(p.init)}</s></>}{n ? ` · ${n} varian` : ""} · {section || "tanpa kategori"}</p>
          {r.error && <p className="mt-1 text-xs font-semibold text-danger">{r.error}</p>}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-10 items-center gap-1 text-brand"><ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} /> Harga, deskripsi, dll</button>
        {!first && canMerge && <button type="button" onClick={onMerge} className="flex min-h-10 items-center gap-1 text-muted"><ArrowUpToLine className="h-3.5 w-3.5" /> Gabung ke atas</button>}
        <button type="button" onClick={onRemove} aria-label="Hapus dari daftar" className="ml-auto grid h-10 w-10 place-items-center text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button>
      </div>
      {open && (
        <div className="mt-2 space-y-3 border-t border-line pt-3">
          <PhotoWrite ai={ai} photo={r.photos[0]} note={`${r.name} ${r.description}`.trim()} sections={known} onDraft={onDraft} />
          <div><label className="label text-xs" htmlFor={`d-${r.key}`}>Deskripsi</label><textarea id={`d-${r.key}`} rows={3} maxLength={2000} value={r.description} onChange={(e) => set({ description: e.target.value })} className="input" /></div>
          <Own on={r.price !== null} label="Harga sendiri" onToggle={(b) => set({ price: b ? all.price : null })}><PriceFields id={`p-${r.key}`} compact value={p} onChange={(price) => set({ price })} /></Own>
          <Own on={r.section !== null} label="Kategori sendiri" onToggle={(b) => set({ section: b ? all.section : null })}><SectionPicker id={`s-${r.key}`} value={r.section ?? ""} onChange={(v) => set({ section: v })} list={list} suggest={suggest} /></Own>
          <Own on={r.cost !== null} label="Modal sendiri" onToggle={(b) => set({ cost: b ? all.cost : null })}><RpInput label="Modal" value={r.cost ?? 0} onChange={(cost) => set({ cost })} /></Own>
          {all.multi && <Own on={r.options !== null} label="Ukuran / varian sendiri" onToggle={(b) => set({ options: b ? all.options : null })}><OptionsEditor type={type} options={r.options ?? []} onChange={(options) => set({ options })} /></Own>}
          {all.track && <Own on={r.stock !== null} label={`Stok awal sendiri${all.multi ? " (tiap varian)" : ""}`} onToggle={(b) => set({ stock: b ? all.stock : null })}><input inputMode="decimal" aria-label="Stok awal" value={r.stock ?? ""} onChange={(e) => set({ stock: e.target.value })} className="input" /></Own>}
          {r.photos.length > 1 && <button type="button" onClick={onSplit} className="min-h-10 text-xs font-semibold text-brand">Pisahkan fotonya jadi produk sendiri-sendiri</button>}
        </div>
      )}
    </li>
  );
}

const Own = ({ on, label, onToggle, children }: { on: boolean; label: string; onToggle: (b: boolean) => void; children: React.ReactNode }) => (
  <div>
    <label className="flex min-h-9 items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} className="h-4 w-4 accent-brand" /> {label}</label>
    {on && <div className="mt-1.5">{children}</div>}
  </div>
);
