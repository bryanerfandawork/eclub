"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, X } from "lucide-react";
import { fixBuyer, sameBuyer } from "@/app/actions/pos";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { localWa, normWa } from "@/lib/shop";
import { useBackGuard } from "@/lib/use-back-guard";

type P = { id: string; name: string; wa: string | null };

/** Salah ketik nama atau nomor pelanggan: dibetulkan di sini, nota dan pesanan lainnya ikut (SQL 159). */
export function BuyerFix({ order, label = "Betulkan nama / nomor", className = "btn-ghost", onOpen, onSaved }: { order: P; label?: string; className?: string; onOpen?: (open: boolean) => void; onSaved?: (name: string, wa: string) => void }) {
  const [open, setOpen] = useState(false);
  const toggle = (v: boolean) => { onOpen?.(v); setOpen(v); };
  return (
    <>
      <button type="button" onClick={() => toggle(true)} className={className}><Pencil className="h-3.5 w-3.5" /> {label}</button>
      {open && <Sheet order={order} onClose={() => toggle(false)} onSaved={onSaved} />}
    </>
  );
}

function Sheet({ order, onClose, onSaved }: { order: P; onClose: () => void; onSaved?: (name: string, wa: string) => void }) {
  const leave = useBackGuard(onClose);
  const router = useRouter();
  const [name, setName] = useState(order.name);
  const [wa, setWa] = useState(localWa(order.wa));
  const [others, setOthers] = useState(0);
  const [all, setAll] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { sameBuyer(order.id).then(setOthers).catch(() => {}); }, [order.id]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!normWa(wa)) return setErr("Nomor HP belum benar. Contoh: 081234567890");
    setErr("");
    setBusy(true);
    const send = (merge: boolean) => fixBuyer(order.id, { name, wa, all, merge }).catch(() => ({ error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof fixBuyer>>);
    let r = await send(false);
    if (r.dup) {
      const yes = await askConfirm(`Nomor ini sudah tersimpan atas nama ${r.dup.name}. Gabungkan? Riwayat belanja keduanya jadi satu, dengan nama ${name.trim()}, dan tidak bisa dipisah lagi.`, "Gabungkan", "info");
      if (!yes) return setBusy(false);
      r = await send(true);
    }
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Belum tersimpan. Coba lagi.");
    toast("Nama dan nomor sudah dibetulkan ✓");
    onSaved?.(r.name!, r.wa!);
    leave();
    router.refresh();
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 text-left backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Betulkan data pelanggan">
      <form onSubmit={save} data-no-busy className="max-h-[92dvh] w-full max-w-md animate-rise space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-heading">Betulkan data pelanggan</h2>
          <button type="button" onClick={leave} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        <label className="block text-sm font-semibold text-heading">Nama
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="off" className="input mt-1 font-normal" />
        </label>
        <label className="block text-sm font-semibold text-heading">Nomor HP / WhatsApp
          <input value={wa} onChange={(e) => setWa(e.target.value)} required inputMode="tel" maxLength={20} autoComplete="off" placeholder="0812xxxxxxxx" className="input mt-1 font-normal" />
        </label>
        {others > 0 && (
          <label className="flex items-start gap-2.5 rounded-xl bg-paper p-3 text-sm text-heading">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span>Ubah juga di {others} transaksi lain pelanggan ini<span className="block text-xs text-muted">Hapus centangnya kalau hanya pesanan ini yang salah orang.</span></span>
          </label>
        )}
        {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
        <button disabled={busy} className="btn-primary w-full py-3 disabled:opacity-60">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Simpan</button>
      </form>
    </div>
  );
}
