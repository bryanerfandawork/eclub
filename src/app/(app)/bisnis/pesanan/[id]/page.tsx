import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, MapPin, MessageCircle, Star, Wallet } from "lucide-react";
import { canShop, getMyShop, getOrder } from "@/lib/shop-server";
import { SITE } from "@/lib/share";
import { CopyButton } from "@/components/agenda/copy-button";
import { NoAccess } from "@/components/shop/no-access";
import { shopOptions } from "@/lib/shop-options";
import { STATUS, STATUS_FLOW, TIER_LABEL, localWa, normWa, reviewPath } from "@/lib/shop";
import { rupiah, tanggalPendek, todayJakarta } from "@/lib/format";
import { BuyerFix } from "@/components/shop/buyer-fix";
import { OrderTask, TaskEdit } from "@/components/shop/order-task";
import { getOrderTasks } from "@/lib/order-task-server";
import { aiConfigured } from "@/lib/ai";
import { getLimit } from "@/lib/plans";
import { deleteOrder, setOrderStatus } from "@/app/actions/shop";
import { needsPick } from "@/lib/bundles";
import { OrderEditor } from "./order-editor";
import { ChangeOrder, RequestCard } from "@/components/shop/order-change";
import { getMe } from "@/lib/me";
import { FinishOrder, SettleOrder } from "./finish";
import { ReceiptActions } from "@/components/shop/receipt-actions";
import { getOrderPays, getOrderRequests, getPayMethods } from "@/lib/shift-server";
import { receiptOf, receiptShop } from "@/lib/receipt";
import { shopZone } from "@/lib/shop-profile";
import { Go } from "@/components/go";
import { getTxPlace } from "@/lib/finance-server";
import { getOrderDebt } from "@/lib/book-debts-server";

export const metadata = { title: "Detail Pesanan" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, { shop, products, access, shops }] = await Promise.all([getOrder(id), getMyShop()]);
  if (!order || !shop) notFound();
  // Pesanan dari bisnis lain milik member (mis. dari lonceng atau Tagihan): pindah ke bisnis itu dulu, lalu pesanannya terbuka.
  if (order.shop_id !== shop.id) {
    if (shops.some((x) => x.id === order.shop_id)) return <Go to={`/api/bisnis/pilih?id=${order.shop_id}&ke=pesanan-${id}`} />;
    notFound();
  }
  if (!canShop(access, "kasir") && !canShop(access, "acc")) return <NoAccess what="Pesanan" />;
  // Operator (SQL 098): kantong pemilik tidak ditampilkan; uang masuk ke buku usaha pilihan pemilik.
  const opts = access.owner ? await shopOptions() : { pockets: [{ id: "bisnis", label: "Buku usaha pemilik" }] };
  const done = order.status === "done";
  const [debt, pm, pays, requests, me, tasks, aiLimit, txUrl] = await Promise.all([done ? getOrderDebt(order.id) : null, getPayMethods(shop.id), getOrderPays(order.id), getOrderRequests({ orderId: order.id }), getMe(), getOrderTasks(order.id), aiConfigured() ? getLimit("ai_messages") : 0, order.tx_id && access.owner ? getTxPlace(order.tx_id) : null]);
  const methods = pm ?? [];
  // Atasan: pemilik, atau peran Atasan yang bukan kasir transaksi ini (SQL 136).
  const boss = access.owner || (canShop(access, "acc") && order.cashier_id !== me.user?.id);
  const cashier = canShop(access, "kasir");
  const waiting = requests.some((r) => r.status === "pending");
  const zone = shopZone(shop.province);
  const left = debt?.value ?? 0;
  const owed = Number(debt?.principal ?? 0);
  const wa = normWa(order.buyer_wa);
  // Semua tugasnya sudah selesai: pesannya langsung mengabari bahwa pesanan siap (SQL 144).
  const worked = !!tasks?.length && tasks.every((x) => x.status === "done");
  const waText = `Halo ${order.buyer_name}, terima kasih sudah memesan di ${shop.name} 🙏\nPesanan #${order.code} (total ${rupiah(order.total)}) ${worked && order.status !== "sent" ? `sudah selesai dan siap ${order.buyer_address ? "dikirim" : "diambil"}` : `sedang kami ${order.status === "sent" ? "kirim" : "proses"}`}.`;
  // Link ulasan (SQL 133): hanya pesanan selesai di etalase yang tayang.
  const reviewUrl = done && shop.published && shop.profile !== undefined ? `${SITE}${reviewPath(shop.slug, order.code)}` : null;
  const askText = `Halo ${order.buyer_name}, terima kasih sudah belanja di ${shop.name} 🙏\nBoleh minta waktu sebentar untuk memberi bintang? ${reviewUrl}`;
  const receipt = receiptOf(
    { code: order.code, at: order.done_at ?? order.created_at, status: order.status, cashier: order.cashier_name ?? null, shift: order.shift_name ?? null, name: order.buyer_name, member_no: order.buyer_member_no, items: order.items, subtotal: order.subtotal, discount_pct: order.discount_pct, discount: order.discount, extra: Number(order.extra_discount ?? 0), total: order.total, pays, paid: order.paid ?? null, left, address: order.buyer_address },
    receiptShop(shop, zone, shop.published && shop.profile !== undefined ? `${SITE}/toko/${shop.slug}` : null),
    methods.filter((m) => m.kind !== "cash"),
  );
  const pocketName = opts.pockets.find((p) => p.id === order.pocket_id)?.label;
  return (
    <>
      <Link href="/bisnis/pesanan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Semua pesanan</Link>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted">Pesanan #{order.code} · {new Date(order.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}</p>
                <h1 className="mt-1 text-xl font-bold text-heading">{order.buyer_name}</h1>
                <p className="text-sm text-muted">{localWa(order.buyer_wa) || "Belum ada nomor HP"}</p>
                {order.buyer_member_no && (
                  <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-brand"><BadgeCheck className="h-3.5 w-3.5" /> {TIER_LABEL[order.buyer_tier ?? "free"]} · {order.buyer_member_no}</p>
                )}
                {order.member_code && <p className="mt-1 text-xs text-muted">Memakai kode diskon <b className="text-heading">{order.member_code}</b>. Bila ragu, minta pembeli menunjukkan Kartu Member.</p>}
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS[order.status].tone}`}>{STATUS[order.status].label}</span>
            </div>
            {order.buyer_address && <p className="mt-3 flex gap-2 text-sm text-ink"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{order.buyer_address}</p>}
            {order.note && <p className="mt-2 rounded-xl bg-paper p-3 text-sm text-ink">“{order.note}”</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {wa && <a href={`https://wa.me/${wa}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer" className="btn text-white" style={{ background: "#25D366" }}><MessageCircle className="h-4 w-4" /> Chat pembeli</a>}
              {(cashier || boss) && <BuyerFix order={{ id: order.id, name: order.buyer_name, wa: order.buyer_wa }} />}
              {tasks && cashier && order.status !== "cancel" && <OrderTask order={{ id: order.id, code: order.code, name: order.buyer_name, items: order.items, note: order.note, address: order.buyer_address }} ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"} className="btn-ghost" />}
            </div>
            {!!order.buyer_log?.length && (
              <details className="mt-3 text-xs text-muted">
                <summary className="cursor-pointer font-semibold">Nama / nomor pernah dibetulkan</summary>
                <ul className="mt-1 space-y-0.5">{order.buyer_log.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} · {x.by ?? "Tim"} · sebelumnya {x.name}{x.wa ? `, ${localWa(x.wa)}` : ""}</li>)}</ul>
              </details>
            )}
            {!!tasks?.length && (
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
                {tasks.map((x) => {
                  const late = x.status === "open" && x.due_date && x.due_date < todayJakarta();
                  return (
                    <li key={x.task_id} className="flex items-center gap-3 px-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        {x.member ? <Link href={`/tim/${x.workspace_id}/tugas/${x.task_id}`} className="block truncate font-semibold text-brand">{x.title}</Link> : <span className="block truncate font-semibold text-heading">{x.title}</span>}
                        <span className="block text-xs text-muted">{[x.ws_name, x.who, x.due_date ? `deadline ${tanggalPendek(x.due_date)}` : "", x.total ? `${x.done}/${x.total} poin` : ""].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${x.status === "done" ? "bg-success/10 text-success" : late ? "bg-danger/10 text-danger" : "bg-gold-soft text-heading"}`}>{x.status === "done" ? "Selesai" : x.status === "closed" ? "Dibatalkan" : x.status === "review" ? "Menunggu ACC" : late ? "Terlambat" : "Dikerjakan"}</span>
                      {cashier && x.member && x.status === "open" && order.status !== "cancel" && <TaskEdit order={order.id} task={x.task_id} ws={x.workspace_id} title={x.title} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <OrderEditor order={order} products={products.map((p) => ({ id: p.id, name: p.name, price: p.price, ...(needsPick(p) ? { parts: p.parts } : {}) }))} locked={done} notes={!!tasks} />
        </div>
        <div className="space-y-5">
          {!done && order.status !== "cancel" && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Ubah status</h2>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {STATUS_FLOW.filter((s) => s !== "done").map((s) => (
                  <form key={s} action={setOrderStatus}>
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="status" value={s} />
                    <button className={`w-full rounded-xl px-2 py-2 text-xs font-bold transition ${order.status === s ? STATUS[s].tone + " ring-2 ring-offset-1 ring-brand/20" : "border border-line text-muted hover:text-heading"}`}>{STATUS[s].label}</button>
                  </form>
                ))}
              </div>
            </section>
          )}
          {order.status !== "cancel" && (
            <section className="card p-5">
              <h2 className="mb-3 font-bold text-heading">{done ? "Nota" : "Tagihan"}</h2>
              <ReceiptActions data={receipt} wa={order.buyer_wa} paper={shop.pos?.paper === 80 ? 80 : 58} />
            </section>
          )}
          {!done && order.status !== "cancel" && cashier && !waiting && <FinishOrder id={order.id} total={order.total} methods={methods} pockets={access.owner ? opts.pockets : []} owner={access.owner} today={todayJakarta()} />}
          {done && (
            <section className="card p-5 text-sm">
              <p className="flex items-center gap-2 font-bold text-success"><Wallet className="h-4 w-4" /> Pesanan selesai</p>
              <p className="mt-1 text-muted">{debt ? (left > 0 ? `Sudah dibayar ${rupiah(owed - left)} dari ${rupiah(owed)}.` : `${rupiah(owed)} sudah lunas dan tercatat di Keuangan.`) : order.tx_id && pays.length > 1 ? `${rupiah(order.total)} sudah tercatat sebagai pemasukan.` : order.tx_id ? `${rupiah(order.total)} sudah tercatat sebagai pemasukan${pocketName ? ` di ${pocketName}` : ""}.` : order.total > 0 ? "Sudah terekam, tapi uangnya belum masuk Keuangan karena cara bayarnya belum dihubungkan ke kantong." : "Totalnya Rp0, jadi tidak ada uang yang dicatat."}</p>
              {order.cashier_name && <p className="mt-1 text-muted">Kasir <b className="text-heading">{order.cashier_name}</b>{order.shift_name ? ` · shift ${order.shift_name}` : ""}{access.owner && order.shift_id ? <> · <Link href={`/bisnis/shift/${order.shift_id}`} className="font-semibold text-brand">lihat shift</Link></> : null}</p>}
              {pays.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-muted">{pays.map((p, i) => <li key={i} className="flex justify-between gap-3"><span>{p.stage === "down" ? "Uang muka" : p.stage === "settle" ? "Pelunasan" : "Dibayar"} {p.name}{p.by ? ` · ${p.by.split(" ")[0]}` : ""}</span><b className="text-heading">{rupiah(p.amount)}</b></li>)}</ul>}
              {debt && left > 0 && (
                <div className="mt-3 rounded-2xl border border-gold/50 bg-gold-soft/30 p-3">
                  <p className="font-bold text-heading">🧾 Belum dibayar {rupiah(left)}</p>
                  {cashier && <SettleOrder id={order.id} left={left} methods={methods} pockets={access.owner ? opts.pockets : []} owner={access.owner} today={todayJakarta()} />}
                  {access.owner && <Link href={`/keuangan/tagihan?b=${debt.book_id}`} className="mt-2 inline-block text-xs font-semibold text-brand">Buka Tagihan &amp; Piutang</Link>}
                </div>
              )}
              {reviewUrl && (
                <div className="mt-3 rounded-2xl bg-gold-soft/40 p-3">
                  <p className="flex items-center gap-1.5 font-bold text-heading"><Star className="h-4 w-4 text-gold" /> Minta ulasan pembeli</p>
                  <p className="mt-0.5 text-xs text-muted">Bintang dari pembeli tampil di etalase Anda.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a href={`https://wa.me/${wa ?? ""}?text=${encodeURIComponent(askText)}`} target="_blank" rel="noopener noreferrer" className="btn px-3 py-2 text-sm text-white" style={{ background: "#25D366" }}><MessageCircle className="h-4 w-4" /> Kirim lewat WhatsApp</a>
                    <CopyButton text={reviewUrl} label="Salin link" />
                  </div>
                </div>
              )}
              {txUrl && <Link href={txUrl} className="mt-3 inline-block font-semibold text-brand">Lihat di Keuangan →</Link>}
              {(boss || cashier) && !waiting && <ChangeOrder key={order.updated_at ?? order.total} id={order.id} items={order.items} extra={Number(order.extra_discount ?? 0)} pct={Number(order.discount_pct ?? 0)} pays={pays.map((p) => ({ method: p.method, amount: p.amount }))} methods={methods} boss={boss} done credit={!!debt} />}
            </section>
          )}
          {requests.length > 0 && (
            <section id="acc" className="card scroll-mt-20 p-5">
              <h2 className="font-bold text-heading">{waiting ? "Menunggu ACC" : "Riwayat perubahan"}</h2>
              <div className="divide-y divide-line">{requests.map((r) => <RequestCard key={r.id} r={r} canDecide={boss && r.by_user !== me.user?.id} />)}</div>
            </section>
          )}
          {!done && (
            <div className="flex gap-2">
              {order.status !== "cancel" ? (
                (boss || cashier) && !waiting && <div className="card flex-1 p-4 pt-0"><ChangeOrder id={order.id} items={order.items} extra={0} pct={0} pays={[]} methods={methods} boss={boss} done={false} credit={false} /></div>
              ) : (
                <>
                  <form action={setOrderStatus} className="flex-1">
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="status" value="new" />
                    <button className="btn-ghost w-full">Aktifkan lagi</button>
                  </form>
                  {access.owner && order.channel !== "pos" && !requests.length && <form action={deleteOrder} data-confirm="Yakin hapus pesanan ini?" className="flex-1">
                    <input type="hidden" name="id" value={order.id} />
                    <button className="btn-ghost w-full text-danger">Hapus</button>
                  </form>}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
