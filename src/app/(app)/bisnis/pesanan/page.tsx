import Link from "next/link";
import { Go } from "@/components/go";
import { Receipt } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { canShop, getMyOrders, getMyShop } from "@/lib/shop-server";
import { NoAccess } from "@/components/shop/no-access";
import { STATUS, type OrderStatus } from "@/lib/shop";
import { rupiah } from "@/lib/format";
import { RequestCard } from "@/components/shop/order-change";
import { getOrderRequests } from "@/lib/shift-server";
import { getMe } from "@/lib/me";
import { OrderTask } from "@/components/shop/order-task";
import { getOrderTaskCounts } from "@/lib/order-task-server";
import { aiConfigured } from "@/lib/ai";
import { getLimit } from "@/lib/plans";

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
  const { s: pick } = await searchParams;
  const { ready, shop, access } = await getMyShop();
  if (!ready) return <div className="card p-6 text-sm text-muted">Bisnisku aktif setelah SQL 056 dijalankan.</div>;
  if (!shop) return <Go to="/bisnis" />;
  if (!canShop(access, "kasir") && !canShop(access, "acc")) return <NoAccess what="Pesanan" />;
  const [all, requests, me, counts, aiLimit] = await Promise.all([getMyOrders(300), getOrderRequests({ shopId: shop.id, pending: true }), getMe(), getOrderTaskCounts(shop.id), aiConfigured() ? getLimit("ai_messages") : 0]);
  // Tanpa pilihan: pesanan berjalan dulu; kalau tidak ada, langsung tampil semua transaksi.
  const s = pick ?? (all.some((o) => ["new", "process", "sent"].includes(o.status)) ? "aktif" : "semua");
  const cashierOf = (id: string | null) => all.find((o) => o.id === id)?.cashier_id;
  const list = all.filter((o) => (s === "semua" ? true : s === "aktif" ? ["new", "process", "sent"].includes(o.status) : o.status === (s as OrderStatus)));
  const count = (k: string) => all.filter((o) => (k === "semua" ? true : k === "aktif" ? ["new", "process", "sent"].includes(o.status) : o.status === k)).length;
  return (
    <>
      <PageHeader eyebrow="Bisnisku" title="Pesanan" desc="Pesanan dari etalase online (sekaligus terkirim ke WhatsApp Anda) dan transaksi Kasir tercatat di sini." />
      {requests.length > 0 && (
        <section id="acc" className="card mb-4 scroll-mt-20 border-gold/50 p-5">
          <h2 className="font-bold text-heading">Menunggu ACC ({requests.length})</h2>
          <div className="divide-y divide-line">{requests.map((r) => <RequestCard key={r.id} r={r} link canDecide={r.by_user !== me.user?.id && (access.owner || (canShop(access, "acc") && cashierOf(r.order_id) !== me.user?.id))} />)}</div>
        </section>
      )}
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
            <div key={o.id}>
            <Link href={`/bisnis/pesanan/${o.id}`} className="flex items-center gap-3 p-4 transition hover:bg-paper">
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
            {counts && canShop(access, "kasir") && o.status !== "cancel" && (
              <div className="-mt-2 pb-2 pl-9 pr-4">
                {counts.has(o.id) ? (
                  <Link href={`/bisnis/pesanan/${o.id}`} className="inline-flex min-h-10 items-center text-xs font-semibold text-success">✓ Di Aktivitas · {counts.get(o.id)!.done}/{counts.get(o.id)!.n} tugas selesai</Link>
                ) : (
                  <OrderTask order={{ id: o.id, code: o.code, name: o.buyer_name, items: o.items, note: o.note, address: o.buyer_address }} ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"} className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-brand" />
                )}
              </div>
            )}
            </div>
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
