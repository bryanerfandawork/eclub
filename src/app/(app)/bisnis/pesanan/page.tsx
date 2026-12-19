import Link from "next/link";
import { redirect } from "next/navigation";
import { Receipt } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { canShop, getMyOrders, getMyShop } from "@/lib/shop-server";
import { NoAccess } from "@/components/shop/no-access";
import { STATUS, type OrderStatus } from "@/lib/shop";
import { rupiah } from "@/lib/format";

export const metadata = { title: "Pesanan" };

const FILTERS: { key: string; label: string }[] = [
  { key: "aktif", label: "Berjalan" },
  { key: "new", label: "Baru" },
  { key: "process", label: "Diproses" },
  { key: "sent", label: "Dikirim" },
  { key: "done", label: "Selesai" },
  { key: "cancel", label: "Batal" },
  { key: "semua", label: "Semua" },
];

export default async function PesananPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s = "aktif" } = await searchParams;
  const { ready, shop, access } = await getMyShop();
  if (!ready) return <div className="card p-6 text-sm text-muted">Bisnisku aktif setelah SQL 056 dijalankan.</div>;
  if (!shop) redirect("/bisnis");
  if (!canShop(access, "kasir")) return <NoAccess what="Pesanan" />;
  const all = await getMyOrders(300);
  const list = all.filter((o) => (s === "semua" ? true : s === "aktif" ? ["new", "process", "sent"].includes(o.status) : o.status === (s as OrderStatus)));
  const count = (k: string) => all.filter((o) => (k === "semua" ? true : k === "aktif" ? ["new", "process", "sent"].includes(o.status) : o.status === k)).length;
  return (
    <>
      <PageHeader eyebrow="Bisnisku" title="Pesanan" desc="Pesanan dari etalase online (sekaligus terkirim ke WhatsApp Anda) dan transaksi Kasir tercatat di sini." />
      <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1">
        {FILTERS.map((f) => (
          <Link key={f.key} href={`/bisnis/pesanan?s=${f.key}`} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${s === f.key ? "bg-heading text-white" : "border border-line bg-white text-muted hover:text-heading"}`}>
            {f.label} <span className="opacity-60">{count(f.key)}</span>
          </Link>
        ))}
      </div>
      {list.length ? (
        <div className="card divide-y divide-line">
          {list.map((o) => (
            <Link key={o.id} href={`/bisnis/pesanan/${o.id}`} className="flex items-center gap-3 p-4 transition hover:bg-paper">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS[o.status].dot}`} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold text-heading">
                  <span className="truncate">{o.buyer_name}</span>
                  {o.channel === "pos" && <span className="shrink-0 rounded-full bg-paper px-1.5 py-0.5 text-[10px] font-bold text-muted">KASIR</span>}
                  {o.buyer_member_no && <span className="shrink-0 rounded-full bg-gold-soft px-1.5 py-0.5 text-[10px] font-bold text-brand">MEMBER</span>}
                </span>
                <span className="block truncate text-xs text-muted">#{o.code} · {new Date(o.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {o.items.map((i) => `${i.qty}x ${i.name}`).join(", ")}</span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold text-heading">{rupiah(o.total)}</span>
                <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS[o.status].tone}`}>{STATUS[o.status].label}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center p-10 text-center">
          <Receipt className="h-10 w-10 text-gold" />
          <p className="mt-3 font-bold text-heading">Belum ada pesanan di sini</p>
          <p className="mt-1 max-w-sm text-sm text-muted">Pesanan dari WhatsApp atau langsung juga bisa dicatat di Keuangan. Pesanan dari etalase muncul otomatis di halaman ini.</p>
        </div>
      )}
    </>
  );
}
