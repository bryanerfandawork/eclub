"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Minus, PencilLine, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { askChange, decideChange } from "@/app/actions/pos";
import { MoneyInput } from "@/components/money-input";
import { PayFields, type PayDraft, type PayValue } from "@/components/shop/pay-fields";
import { toast } from "@/components/toast";
import { ITEM_NOTE_MAX, partsText, qtyLabel, type OrderItem } from "@/lib/shop";
import type { PayMethod } from "@/lib/shift";
import type { OrderRequest, OrderSnap } from "@/lib/shift-server";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const when = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const REASONS = ["Salah jumlah barang", "Salah cara bayar", "Barang dikembalikan", "Pelanggan batal beli"];

/** Ubah atau batalkan transaksi. Atasan: langsung berlaku. Kasir: dikirim dulu untuk di-ACC. */
export function ChangeOrder({ id, items: start0, extra: extra0, pct, pays, methods, boss, done, credit }: { id: string; items: OrderItem[]; extra: number; pct: number; pays: { method: string | null; amount: number }[]; methods: PayMethod[]; boss: boolean; /** false = pesanan belum selesai, hanya bisa dibatalkan. */ done: boolean; /** Bayar nanti / DP: hanya bisa dibatalkan. */ credit: boolean }) {
  const [kind, setKind] = useState<"edit" | "void" | null>(null);
  const [items, setItems] = useState(start0);
  const [extra, setExtra] = useState(extra0);
  const [pay, setPay] = useState<PayValue | null>(null);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const sub = items.reduce((n, i) => n + Math.round(i.price * i.qty), 0);
  const afterPct = sub - Math.floor((sub * pct) / 100);
  const total = afterPct - Math.min(extra, afterPct);
  const set = (k: number, x: Partial<OrderItem>) => setItems((l) => l.map((i, n) => (n === k ? { ...i, ...x } : i)));
  const init: PayDraft = { a: pays[0]?.method ?? "", b: pays[1]?.method ?? null, first: pays[1] ? pays[0].amount : 0, given: 0, pocket: "" };
  const send = () =>
    start(async () => {
      setErr("");
      const r = await askChange(id, { kind: kind!, reason, items: items.map((i) => ({ id: i.id || null, name: i.name, price: i.price, qty: i.qty, note: i.note, pick: i.parts })), extra, pays: total > 0 ? pay?.pays ?? [] : [] });
      if (r.error) return setErr(r.error);
      toast(r.status === "approved" ? "Sudah dibetulkan. Stok dan uangnya ikut berubah ✓" : "Terkirim. Menunggu ACC atasan ✓");
      setKind(null);
      router.refresh();
    });
  if (!kind)
    return (
      <div className="mt-4 border-t border-line pt-3">
        <div className="flex flex-wrap gap-2">
          {done && !credit && <button type="button" onClick={() => setKind("edit")} className="btn-ghost px-3 py-2 text-sm"><PencilLine className="h-4 w-4" /> {boss ? "Ubah transaksi" : "Minta ubah"}</button>}
          <button type="button" onClick={() => setKind("void")} className="btn-ghost px-3 py-2 text-sm text-danger"><X className="h-4 w-4" /> {boss ? "Batalkan" : "Minta batal"}</button>
        </div>
        <p className="mt-2 text-[11px] text-muted">{boss ? "Alasan dan isi sebelumnya tetap tersimpan di riwayat." : "Perubahan berlaku setelah disetujui atasan."}</p>
      </div>
    );
  return (
    <div className="mt-4 space-y-3 border-t border-line pt-3">
      <p className="font-bold text-heading">{kind === "void" ? "Batalkan transaksi ini" : "Isi yang benar"}</p>
      {kind === "edit" && (
        <>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {items.map((i, k) => (
              <li key={k} className="space-y-1.5 p-2.5">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-heading">{i.name}</span>{!!i.parts?.length && <span className="block text-[11px] text-muted">Isi: {partsText(i.parts)}</span>}</span>
                  <button type="button" aria-label={`Kurangi ${i.name}`} onClick={() => (i.qty <= 1 ? items.length > 1 && setItems((l) => l.filter((_, n) => n !== k)) : set(k, { qty: i.qty - 1 }))} className="grid h-8 w-8 place-items-center rounded-lg bg-paper">{i.qty <= 1 ? <Trash2 className="h-3.5 w-3.5 text-danger" /> : <Minus className="h-3.5 w-3.5" />}</button>
                  <b className="w-7 text-center text-sm">{qtyLabel(i.qty)}</b>
                  <button type="button" aria-label={`Tambah ${i.name}`} onClick={() => set(k, { qty: i.qty + 1 })} className="grid h-8 w-8 place-items-center rounded-lg bg-paper"><Plus className="h-3.5 w-3.5" /></button>
                </div>
                {i.note !== undefined && <textarea value={i.note} onChange={(e) => set(k, { note: e.target.value })} rows={Math.min(4, Math.max(1, i.note.split("\n").length))} maxLength={ITEM_NOTE_MAX} className="input text-sm" placeholder="Catatan" aria-label={`Catatan ${i.name}`} />}
                <MoneyInput name={`price_${k}`} defaultValue={i.price} onValue={(n) => set(k, { price: n })} />
              </li>
            ))}
          </ul>
          <div><p className="label">Potongan harga</p><MoneyInput name="extra" defaultValue={extra} onValue={setExtra} /></div>
          <p className="flex justify-between text-sm"><span className="text-muted">Total baru</span><b className="text-lg text-brand">{rp(total)}</b></p>
          {total > 0 && <PayFields total={total} methods={methods} init={init} onChange={setPay} showGiven={false} />}
        </>
      )}
      <div>
        <p className="label">Alasannya</p>
        <div className="mb-2 flex flex-wrap gap-1.5">{REASONS.map((r) => <button key={r} type="button" onClick={() => setReason(r)} className={`rounded-full border px-2.5 py-1 text-xs ${reason === r ? "border-brand bg-brand/5 font-bold text-brand" : "border-line text-heading"}`}>{r}</button>)}</div>
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Tulis alasannya" className="input" aria-label="Alasan" />
      </div>
      {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy || reason.trim().length < 3 || (kind === "edit" && total > 0 && !pay?.ok)} onClick={send} className="btn-primary flex-1 disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} {boss ? (kind === "void" ? "Batalkan sekarang" : "Simpan perubahan") : "Kirim ke atasan"}</button>
        <button type="button" onClick={() => { setKind(null); setErr(""); }} className="btn-ghost">Tutup</button>
      </div>
    </div>
  );
}

const Snap = ({ title, s, tone }: { title: string; s: OrderSnap; tone?: string }) => (
  <div className={`min-w-0 flex-1 rounded-xl p-2.5 text-xs ${tone ?? "bg-paper"}`}>
    <p className="font-bold text-heading">{title} · {rp(s.total)}</p>
    <p className="mt-0.5 text-muted">{s.items.map((i) => `${qtyLabel(Number(i.qty))}x ${i.name}`).join(", ")}</p>
    {s.pays.length > 0 && <p className="mt-0.5 text-muted">{s.pays.map((p) => `${p.name} ${rp(p.amount)}`).join(" + ")}</p>}
  </div>
);

/** Satu permintaan. canDecide = tampilkan tombol ACC / Tolak. */
export function RequestCard({ r, canDecide, link = false }: { r: OrderRequest; canDecide: boolean; link?: boolean }) {
  const [no, setNo] = useState(false);
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const decide = (ok: boolean) => start(async () => { setErr(""); const x = await decideChange(r.id, ok, reply, r.order_id); if (x.error) return setErr(x.error); toast(ok ? "Disetujui. Stok dan uangnya sudah dibetulkan ✓" : "Ditolak. Kasir sudah dikabari."); router.refresh(); });
  return (
    <div className="space-y-2 py-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-heading"><b>{r.by_name ?? "Kasir"}</b> {r.status === "approved" && r.by_name === r.decided_name ? (r.kind === "void" ? "membatalkan" : "mengubah") : r.kind === "void" ? "minta batal" : "minta ubah"} {link && r.order_id ? <Link href={`/bisnis/pesanan/${r.order_id}`} className="font-semibold text-brand">#{r.code}</Link> : `#${r.code}`}<span className="block text-xs text-muted">{when(r.created_at)}</span></p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${r.status === "pending" ? "bg-gold-soft text-heading" : r.status === "approved" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{r.status === "pending" ? "Menunggu ACC" : r.status === "approved" ? "Berlaku" : "Ditolak"}</span>
      </div>
      <p className="text-ink">“{r.reason}”</p>
      <div className="flex gap-2"><Snap title={r.after ? "Sebelum" : "Isinya"} s={r.before} />{r.after && <Snap title="Jadi" s={r.after} tone="bg-success/10" />}</div>
      {r.status !== "pending" && (r.reply || r.decided_name !== r.by_name) && <p className="text-xs text-muted">{r.decided_name}{r.reply ? `: ${r.reply}` : r.status === "approved" ? " menyetujui" : " menolak"}</p>}
      {canDecide && r.status === "pending" && (
        <>
          {no && <input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={300} placeholder="Alasan menolak" className="input" aria-label="Alasan menolak" />}
          {err && <p className="font-semibold text-danger">{err}</p>}
          <div className="flex gap-2">
            {!no && <button type="button" disabled={busy} onClick={() => decide(true)} className="btn flex-1 bg-success text-white hover:brightness-110">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} ACC</button>}
            <button type="button" disabled={busy || (no && reply.trim().length < 3)} onClick={() => (no ? decide(false) : setNo(true))} className="btn-ghost flex-1 text-danger disabled:opacity-50">{no ? "Kirim penolakan" : "Tolak"}</button>
            {no && <button type="button" onClick={() => setNo(false)} className="btn-ghost">Kembali</button>}
          </div>
        </>
      )}
    </div>
  );
}
