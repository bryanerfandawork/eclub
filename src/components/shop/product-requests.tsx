"use client";

import { useState, useTransition } from "react";
import { Check, Package, Plus, Trash2, X } from "lucide-react";
import { askProduct, cancelProductRequest, decideProduct, type NewProduct } from "@/app/actions/produk-ajuan";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Info } from "@/components/info";
import { PhotoList } from "@/components/shop/image-upload";
import { RpInput } from "@/components/shop/price-fields";
import { SectionPicker } from "@/components/shop/section-picker";
import { BackLayer } from "@/lib/back-layer";
import type { ProductRequest } from "@/lib/product-requests";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const STATUS: Record<ProductRequest["status"], [string, string]> = {
  pending: ["Menunggu ACC", "bg-gold-soft text-heading"],
  approved: ["Disetujui", "bg-success/10 text-success"],
  rejected: ["Ditolak", "bg-danger/10 text-danger"],
  cancelled: ["Dibatalkan", "bg-paper text-muted"],
};

function Thumb({ src }: { src?: string }) {
  return (
    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper">
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <Package className="h-5 w-5 text-line" />}
    </span>
  );
}

/** Pemilik: ajuan tim yang menunggu ACC. notes = peringatan per id produk (paket yang memakainya, jumlah varian). */
export function ProductApprovals({ requests, notes }: { requests: ProductRequest[]; notes: Record<string, string> }) {
  const wait = requests.filter((r) => r.status === "pending");
  const [busy, start] = useTransition();
  const [reject, setReject] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  if (!wait.length) return null;
  const decide = (r: ProductRequest, ok: boolean) =>
    start(async () => {
      if (ok && r.kind === "delete" && !(await askConfirm(`Yakin hapus ${r.name}?`, "Hapus produk"))) return;
      const res = await decideProduct(r.id, ok, ok ? "" : reply);
      if (res.error) return toast(res.error, "error");
      setReject(null);
      setReply("");
      toast(ok ? (r.kind === "add" ? `${r.name} masuk daftar produk ✓` : `${r.name} dihapus ✓`) : "Ajuan ditolak");
    });
  return (
    <section id="ajuan" className="card mb-5 scroll-mt-20 border-gold/60 p-4">
      <h2 className="font-bold text-heading">
        Perlu ACC Anda ({wait.length})<Info title="ACC produk dari tim">Tim yang Anda beri peran Produk di Bisnisku › Tim bisa mengajukan produk baru atau minta menghapus produk. Daftar produk, Kasir, dan Etalase baru berubah setelah Anda setujui.</Info>
      </h2>
      <ul className="mt-2 divide-y divide-line">
        {wait.map((r) => (
          <li key={r.id} className="py-3">
            <div className="flex gap-3">
              <Thumb src={r.data.photos?.[0]} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-heading">
                  <span className={r.kind === "add" ? "text-success" : "text-danger"}>{r.kind === "add" ? "Produk baru" : "Hapus produk"}</span> · {r.name}
                </p>
                <p className="text-xs text-muted">
                  {[rp(r.price) + (r.data.unit ? ` /${r.data.unit}` : ""), r.data.section, r.data.stock != null ? `stok awal ${r.data.stock}` : "", `dari ${r.by_name ?? "tim"}`].filter(Boolean).join(" · ")}
                </p>
                {r.data.description && <p className="mt-1 line-clamp-3 text-xs text-muted">{r.data.description}</p>}
                {r.data.reason && <p className="mt-1 text-xs text-heading">Alasan: {r.data.reason}</p>}
                {r.kind === "delete" && r.product_id && notes[r.product_id] && <p className="mt-1 text-xs font-semibold text-danger">{notes[r.product_id]}</p>}
              </div>
            </div>
            {reject === r.id ? (
              <div className="mt-2 space-y-2">
                <input value={reply} maxLength={300} onChange={(e) => setReply(e.target.value)} placeholder="Alasan (boleh dikosongkan)" aria-label="Alasan menolak" className="input" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setReject(null)} className="btn-ghost flex-1">Batal</button>
                  <button type="button" disabled={busy} onClick={() => decide(r, false)} className="btn-primary flex-1 disabled:opacity-50">Tolak ajuan</button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={busy} onClick={() => { setReject(r.id); setReply(""); }} className="btn-ghost flex-1"><X className="h-4 w-4" /> Tolak</button>
                <button type="button" disabled={busy} onClick={() => decide(r, true)} className="btn-primary flex-1 disabled:opacity-50"><Check className="h-4 w-4" /> Setujui</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export type TeamProduct = { id: string; name: string; price: number; photo?: string };

/** Anggota tim berperan Produk: lihat daftar, ajukan tambah atau hapus. Modal dan pengaturan lain tetap milik pemilik. */
export function TeamProducts({ products, sections, requests }: { products: TeamProduct[]; sections: { name: string; count: number }[]; requests: ProductRequest[] }) {
  const [add, setAdd] = useState(false);
  const [del, setDel] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [q, setQ] = useState("");
  const [busy, start] = useTransition();
  const waiting = new Set(requests.filter((r) => r.status === "pending" && r.kind === "delete").map((r) => r.product_id));
  const list = products.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const fail = (m: string) => toast(m, "error");
  return (
    <>
      <button type="button" onClick={() => setAdd(true)} className="btn-primary mb-4 w-full"><Plus className="h-4 w-4" /> Ajukan produk baru</button>
      {requests.length > 0 && (
        <section className="card mb-4 p-4">
          <h2 className="font-bold text-heading">Ajuan saya</h2>
          <ul className="mt-2 divide-y divide-line">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-heading">{r.kind === "add" ? "Tambah" : "Hapus"} · {r.name}</span>
                  {r.reply && <span className="block text-xs text-muted">{r.reply}</span>}
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span>
                {r.status === "pending" && (
                  <button type="button" disabled={busy} onClick={() => start(async () => { const res = await cancelProductRequest(r.id); if (res.error) return fail(res.error); toast("Ajuan dibatalkan"); })} className="min-h-9 shrink-0 text-xs font-semibold text-danger">Batalkan</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card p-4">
        <h2 className="font-bold text-heading">Daftar produk ({products.length})</h2>
        {products.length > 8 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari produk" aria-label="Cari produk" className="input mt-2" />}
        <ul className="mt-2 divide-y divide-line">
          {list.map((p) => (
            <li key={p.id} className="py-2.5">
              <div className="flex items-center gap-3">
                <Thumb src={p.photo} />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-semibold text-heading">{p.name}</span>
                  <span className="block text-xs text-muted">{rp(p.price)}</span>
                </span>
                {waiting.has(p.id) ? (
                  <span className="shrink-0 text-xs font-semibold text-muted">Menunggu ACC</span>
                ) : (
                  <button type="button" onClick={() => { setDel(del === p.id ? null : p.id); setReason(""); }} className="flex min-h-9 shrink-0 items-center gap-1 text-xs font-semibold text-danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</button>
                )}
              </div>
              {del === p.id && !waiting.has(p.id) && (
                <div className="mt-2 flex gap-2">
                  <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Alasan, mis. sudah tidak dijual" aria-label="Alasan hapus" className="input" />
                  <button type="button" disabled={busy || !reason.trim()} onClick={() => start(async () => { const res = await askProduct({ kind: "delete", id: p.id, reason }); if (res.error) return fail(res.error); setDel(null); toast("Terkirim ke pemilik untuk ACC ✓"); })} className="btn-primary shrink-0 disabled:opacity-50">Ajukan</button>
                </div>
              )}
            </li>
          ))}
          {!list.length && <li className="py-3 text-sm text-muted">{products.length ? "Tidak ketemu." : "Belum ada produk."}</li>}
        </ul>
      </section>
      {add && <AddSheet sections={sections} onClose={() => setAdd(false)} />}
    </>
  );
}

function AddSheet({ sections, onClose }: { sections: { name: string; count: number }[]; onClose: () => void }) {
  const [p, setP] = useState<NewProduct>({ name: "", price: 0, unit: "", section: "", description: "", photos: [], stock: "" });
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const set = <K extends keyof NewProduct>(k: K, v: NewProduct[K]) => setP((x) => ({ ...x, [k]: v }));
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <form
        data-no-busy
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          setErr("");
          start(async () => {
            const res = await askProduct({ kind: "add", product: p });
            if (res.error) return setErr(res.error);
            toast("Terkirim ke pemilik untuk ACC ✓");
            onClose();
          });
        }}
        className="max-h-[92dvh] w-full max-w-lg animate-rise space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-heading">Ajukan produk baru</h2>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        <div>
          <p className="label">Foto (maks 5)</p>
          <PhotoList value={p.photos} onChange={(v) => set("photos", v)} />
        </div>
        <div>
          <label className="label" htmlFor="aj-name">Nama produk</label>
          <input id="aj-name" required maxLength={80} value={p.name} onChange={(e) => set("name", e.target.value)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="aj-price">Harga jual</label>
          <RpInput id="aj-price" value={p.price} onChange={(n) => set("price", n)} />
        </div>
        <div>
          <label className="label" htmlFor="section">Kategori</label>
          <SectionPicker value={p.section} onChange={(v) => set("section", v)} list={sections} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="aj-unit">Satuan</label>
            <input id="aj-unit" maxLength={20} value={p.unit} onChange={(e) => set("unit", e.target.value)} placeholder="pcs, porsi" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="aj-stock">Stok awal</label>
            <input id="aj-stock" inputMode="decimal" value={p.stock} onChange={(e) => set("stock", e.target.value)} placeholder="boleh kosong" className="input" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="aj-desc">Deskripsi</label>
          <textarea id="aj-desc" rows={3} maxLength={2000} value={p.description} onChange={(e) => set("description", e.target.value)} className="input" />
        </div>
        {err && <p className="text-sm text-danger">{err}</p>}
        <button type="submit" disabled={busy || !p.name.trim()} className="btn-primary w-full disabled:opacity-50">{busy ? "Mengirim…" : "Kirim untuk di-ACC"}</button>
      </form>
    </div>
  );
}
