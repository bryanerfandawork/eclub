"use client";

import { useEffect, useMemo, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { useRouter } from "next/navigation";
import { Crown, Loader2, MessageCircle, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { deleteCustomer, fixCustomer, saveCustomer } from "@/app/actions/bisnis";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { TIER_LABEL, localWa, type ShopCustomer } from "@/lib/shop";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { BackLayer } from "@/lib/back-layer";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
type H = { customer_id: string; code: string; total: number; at: string; channel: string; items: string };
const ago = (iso: string | null) => {
  if (!iso) return "belum pernah";
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return d <= 0 ? "hari ini" : d === 1 ? "kemarin" : d < 30 ? `${d} hari lalu` : `${Math.floor(d / 30)} bln lalu`;
};

export function CustomerList({ customers, history, shopName, shopSlug }: { customers: ShopCustomer[]; history: H[]; shopName: string; shopSlug: string | null }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"last" | "spent" | "visits" | "away">("last");
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<ShopCustomer | "new" | null>(null);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const f = customers.filter((c) => !s || c.name.toLowerCase().includes(s) || (c.wa ?? "").includes(s.replace(/\D/g, "") || "~") || (c.member_no ?? "").toLowerCase().includes(s));
    const t = (c: ShopCustomer) => (c.last_at ? Date.parse(c.last_at) : 0);
    if (sort === "spent") return [...f].sort((a, b) => b.total_spent - a.total_spent);
    if (sort === "visits") return [...f].sort((a, b) => b.visits - a.visits);
    if (sort === "away") return [...f].filter((c) => c.wa && c.last_at && Date.now() - t(c) > 30 * 86_400_000).sort((a, b) => t(a) - t(b));
    return f;
  }, [customers, q, sort]);
  const greet = (c: ShopCustomer) => `Halo Kak ${c.name.split(" ")[0]} 👋 Terima kasih sudah belanja di ${shopName}. ${shopSlug ? `Ada produk baru & promo untuk pelanggan setia, lihat di sini: https://www.eclub.co.id/toko/${shopSlug}` : "Kami tunggu kunjungan berikutnya ya 🙏"}`;
  return (
    <>
      <div className="mt-5 flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, WA, nomor member" className="input pl-10" />
        </div>
        <button type="button" onClick={() => setEdit("new")} className="btn-primary"><Plus className="h-4 w-4" /> Pelanggan</button>
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        {([["last", "Terbaru"], ["spent", "Belanja terbanyak"], ["visits", "Paling sering"], ["away", "Lama tidak kembali"]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setSort(k)} className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold ${sort === k ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{l}</button>
        ))}
      </div>
      {sort === "away" && <p className="mt-2 text-xs text-muted">Pelanggan yang lebih dari 30 hari tidak belanja. Sapa mereka dengan satu ketukan.</p>}
      <div className="card mt-3 overflow-hidden">
        {list.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">{customers.length ? "Tidak ada yang cocok." : "Belum ada pelanggan. Mereka tercatat otomatis saat Anda berjualan lewat Kasir atau pesanan etalase selesai."}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((c) => (
              <li key={c.id}>
                <div className="flex items-center gap-3 p-3">
                  <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-bold ${c.member_id ? "bg-gold text-heading" : "bg-paper text-muted"}`}>{c.name.slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 truncate text-sm font-semibold text-heading">{c.name}{c.member_id && <Crown className="h-3.5 w-3.5 shrink-0 text-gold" />}</span>
                      <span className="block truncate text-xs text-muted">{c.visits}x belanja · {rp(c.total_spent)} · {ago(c.last_at)}</span>
                    </span>
                  </button>
                  {c.wa && <a href={`https://wa.me/${c.wa}?text=${encodeURIComponent(greet(c))}`} target="_blank" rel="noopener noreferrer" className="grid h-9 w-9 place-items-center rounded-full text-white" style={{ background: "#25D366" }} aria-label="Sapa lewat WhatsApp"><MessageCircle className="h-4 w-4" /></a>}
                </div>
                {open === c.id && (
                  <div className="space-y-2 bg-paper/60 px-4 pb-4 pt-1 text-sm">
                    {c.member_no && <p className="text-xs text-muted">{TIER_LABEL[c.member_tier ?? "free"] ?? "Member"} · {c.member_no}</p>}
                    {c.wa && <p className="text-xs text-muted">WA {localWa(c.wa)}</p>}
                    {c.note && <p className="text-xs italic text-muted">{c.note}</p>}
                    <ul className="space-y-1">
                      {history.filter((h) => h.customer_id === c.id).slice(0, 6).map((h) => (
                        <li key={h.code} className="flex justify-between gap-3 rounded-lg bg-white px-3 py-2 text-xs">
                          <span className="min-w-0 truncate"><b className="text-heading">#{h.code}</b> {h.channel === "pos" ? "Kasir" : "Online"} · {h.items}</span>
                          <span className="shrink-0 font-semibold text-heading">{rp(h.total)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setEdit(c)} className="btn-ghost py-1.5 text-xs"><Pencil className="h-3.5 w-3.5" /> Ubah</button>
                      <form action={deleteCustomer} data-confirm="Yakin hapus pelanggan ini? Riwayat pesanan tetap ada.">
                        <input type="hidden" name="id" value={c.id} />
                        <button className="btn-ghost py-1.5 text-xs text-danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</button>
                      </form>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {edit && <CustomerSheet c={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function CustomerSheet({ c, onClose }: { c: ShopCustomer | null; onClose: () => void }) {
  const [state, action] = useActionState(saveCustomer, undefined);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);
  /** Mengubah: pesanan dan nota pelanggan ini ikut memakai nama dan nomor yang baru. */
  async function change(e: React.FormEvent<HTMLFormElement>) {
    if (!c) return;
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const x = { name: String(f.get("name") ?? "").trim(), wa: String(f.get("wa") ?? ""), note: String(f.get("note") ?? "") };
    setErr("");
    setBusy(true);
    const send = (merge: boolean) => fixCustomer(c.id, { ...x, merge }).catch(() => ({ error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof fixCustomer>>);
    let r = await send(false);
    if (r.dup) {
      const yes = await askConfirm(`Nomor ini sudah tersimpan atas nama ${r.dup.name}. Gabungkan? Riwayat belanja keduanya jadi satu, dengan nama ${x.name}, dan tidak bisa dipisah lagi.`, "Gabungkan", "info");
      if (!yes) return setBusy(false);
      r = await send(true);
    }
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Belum tersimpan. Coba lagi.");
    toast("Pelanggan diperbarui, pesanan dan notanya ikut ✓");
    router.refresh();
    onClose();
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <form action={c ? undefined : action} onSubmit={c ? change : undefined} data-no-busy={c ? "" : undefined} onClick={(e) => e.stopPropagation()} className="w-full max-w-md animate-rise space-y-3 rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-heading">{c ? "Ubah pelanggan" : "Pelanggan baru"}</h2>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        <input name="name" required maxLength={80} defaultValue={c?.name ?? ""} placeholder="Nama" className="input" aria-label="Nama" />
        <input name="wa" inputMode="tel" defaultValue={localWa(c?.wa)} placeholder="No. WhatsApp (opsional)" className="input" aria-label="Nomor WhatsApp" />
        <textarea name="note" rows={2} maxLength={400} defaultValue={c?.note ?? ""} placeholder="Catatan, mis. suka pedas, langganan tiap Jumat" className="input" aria-label="Catatan" />
        {c && <p className="text-xs text-muted">Pesanan dan nota pelanggan ini ikut berubah.</p>}
        <FormMessage state={err ? { error: err } : state} />
        {c ? <button disabled={busy} className="btn-primary w-full disabled:opacity-60">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Simpan</button> : <SubmitButton className="btn-primary w-full">Simpan</SubmitButton>}
      </form>
    </div>
  );
}
