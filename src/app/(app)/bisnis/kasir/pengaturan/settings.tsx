"use client";

import { Info } from "@/components/info";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "@/components/toast";
import { saveMethod, savePosSettings } from "@/app/actions/pos";
import { PAY_KINDS, payEmoji, type PayMethod } from "@/lib/shift";

type Pocket = { id: string; label: string };
type Draft = { id: string | null; name: string; kind: string; pocket: string; info: string };

export function MethodList({ methods, pockets, main }: { methods: PayMethod[]; pockets: Pocket[]; /** Nama kantong utama toko. */ main: string | null }) {
  const [d, setD] = useState<Draft | null>(null);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const save = (x: Draft & { active?: boolean }, ok: string) => start(async () => { setErr(""); const r = await saveMethod(x); if (r.error) return setErr(r.error); toast(ok); setD(null); router.refresh(); });
  const label = (id: string | null) => (id ? pockets.find((p) => p.id === id)?.label ?? "Kantong lain" : main ? `${main} (utama)` : null);
  const form = d && (
    <div className="space-y-3 rounded-2xl bg-paper p-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">Nama<input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={40} className="input" placeholder="mis. GoPay, BCA, Voucher" /></label>
        <label className="text-xs text-muted">Jenis<select value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value })} className="input">{PAY_KINDS.map((k) => <option key={k.key} value={k.key}>{k.emoji} {k.label}</option>)}</select></label>
      </div>
      <label className="block text-xs text-muted">Uangnya masuk ke kantong<select value={d.pocket} onChange={(e) => setD({ ...d, pocket: e.target.value })} className="input"><option value="">{main ? `${main} (kantong utama toko)` : "Belum dihubungkan"}</option>{pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <label className="block text-xs text-muted">Keterangan untuk pembeli (ikut di tagihan WhatsApp)<input value={d.info} onChange={(e) => setD({ ...d, info: e.target.value })} maxLength={160} className="input" placeholder="mis. BCA 1234567890 a.n. Rina" /></label>
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy || !d.name.trim()} onClick={() => save(d, "Cara bayar tersimpan ✓")} className="btn-primary flex-1 disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Simpan</button>
        <button type="button" onClick={() => setD(null)} className="btn-ghost">Batal</button>
      </div>
    </div>
  );
  return (
    <section className="card p-5">
      <h2 className="font-bold text-heading">Cara bayar<Info>Boleh apa saja. Uangnya otomatis tercatat di kantong yang Anda pilih, termasuk QRIS di rekening pribadi.</Info></h2>
      <ul className="mt-3 divide-y divide-line">
        {methods.map((m) => (
          <li key={m.id} className={`py-3 ${m.active ? "" : "opacity-60"}`}>
            {d?.id === m.id ? form : (
              <div className="flex items-center gap-3">
                <span className="text-xl">{payEmoji(m.kind)}</span>
                <span className="min-w-0 flex-1 text-sm"><b className="text-heading">{m.name}</b><span className={`block truncate text-xs ${label(m.pocket_id) ? "text-muted" : "font-semibold text-danger"}`}>{m.active ? label(m.pocket_id) ? `Masuk ke ${label(m.pocket_id)}` : "Belum ada kantong, belum masuk Keuangan" : "Dimatikan"}</span></span>
                <button type="button" onClick={() => { setErr(""); setD({ id: m.id, name: m.name, kind: m.kind, pocket: m.pocket_id ?? "", info: m.info ?? "" }); }} className="text-xs font-semibold text-brand">Ubah</button>
                <button type="button" disabled={busy} onClick={() => save({ id: m.id, name: m.name, kind: m.kind, pocket: m.pocket_id ?? "", info: m.info ?? "", active: !m.active }, m.active ? "Dimatikan" : "Dinyalakan ✓")} className="text-xs font-semibold text-muted">{m.active ? "Matikan" : "Nyalakan"}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {d && !d.id ? form : !d && <button type="button" onClick={() => { setErr(""); setD({ id: null, name: "", kind: "ewallet", pocket: "", info: "" }); }} className="btn-ghost mt-2 w-full"><Plus className="h-4 w-4" /> Tambah cara bayar</button>}
      {err && !d && <p className="mt-2 text-sm font-semibold text-danger">{err}</p>}
      {pockets.length === 0 && <p className="mt-2 text-xs text-muted">Belum ada kantong. Buat di <Link href="/keuangan/kantong" className="font-semibold text-brand">Keuangan, Kantong</Link>.</p>}
    </section>
  );
}

export function ShiftRule({ on }: { on: boolean }) {
  const [v, setV] = useState(on);
  const [busy, start] = useTransition();
  return (
    <section className="card p-5">
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={v} disabled={busy} onChange={(e) => { const x = e.target.checked; setV(x); start(async () => { const r = await savePosSettings({ require_shift: x }); if (r.error) { setV(!x); toast(r.error); } else toast("Tersimpan ✓"); }); }} className="mt-0.5 h-5 w-5" /><span><b className="text-heading">Tim harus mulai shift sebelum berjualan</b><span className="block text-xs text-muted">Supaya jelas siapa kasirnya dan uang lacinya bisa dicocokkan. Anda sebagai pemilik boleh langsung berjualan.</span></span></label>
    </section>
  );
}
