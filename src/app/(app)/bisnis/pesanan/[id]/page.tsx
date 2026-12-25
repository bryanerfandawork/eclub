import Link from "next/link";
import { voidOrder } from "@/app/actions/bisnis";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, ClipboardList, MapPin, MessageCircle, Star, Wallet } from "lucide-react";
import { canShop, getMyShop, getOrder } from "@/lib/shop-server";
import { SITE } from "@/lib/share";
import { CopyButton } from "@/components/agenda/copy-button";
import { NoAccess } from "@/components/shop/no-access";
import { shopOptions } from "@/lib/shop-options";
import { STATUS, STATUS_FLOW, TIER_LABEL, normWa, reviewPath } from "@/lib/shop";
import { rupiah, todayJakarta } from "@/lib/format";
import { deleteOrder, orderToTask, setOrderStatus } from "@/app/actions/shop";
import { OrderEditor } from "./order-editor";
import { CompleteForm } from "./complete-form";
import { ReceivePay } from "./receive-pay";
import { FinishOrder, SettleOrder } from "./finish";
import { ReceiptActions } from "@/components/shop/receipt-actions";
import { getOrderPays, getPayMethods } from "@/lib/shift-server";
import { receiptOf } from "@/lib/receipt";
import { shopZone } from "@/lib/shop-profile";
import { getOrderDebt } from "@/lib/book-debts-server";

export const metadata = { title: "Detail Pesanan" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, { shop, products, access }] = await Promise.all([getOrder(id), getMyShop()]);
  if (!order || !shop || order.shop_id !== shop.id) notFound();
  if (!canShop(access, "kasir")) return <NoAccess what="Pesanan" />;
  // Operator (SQL 098): kantong pemilik tidak ditampilkan; uang masuk ke buku usaha pilihan pemilik.
  const opts = access.owner ? await shopOptions() : { pockets: [{ id: "bisnis", label: "Buku usaha pemilik" }] };
  const done = order.status === "done";
  const [debt, methods, pays] = await Promise.all([done ? getOrderDebt(order.id) : null, getPayMethods(shop.id), getOrderPays(order.id)]);
  const zone = shopZone(shop.province);
  const left = debt?.value ?? 0;
  const owed = Number(debt?.principal ?? 0);
  const wa = normWa(order.buyer_wa);
  const waText = `Halo ${order.buyer_name}, terima kasih sudah memesan di ${shop.name} 🙏\nPesanan #${order.code} (total ${rupiah(order.total)}) sedang kami ${order.status === "sent" ? "kirim" : "proses"}.`;
  // Link ulasan (SQL 133): hanya pesanan selesai di etalase yang tayang.
  const reviewUrl = done && shop.published && shop.profile !== undefined ? `${SITE}${reviewPath(shop.slug, order.code)}` : null;
  const askText = `Halo ${order.buyer_name}, terima kasih sudah belanja di ${shop.name} 🙏\nBoleh minta waktu sebentar untuk memberi bintang? ${reviewUrl}`;
  const receipt = receiptOf(
    { code: order.code, at: order.done_at ?? order.created_at, status: order.status, cashier: order.cashier_name ?? null, shift: order.shift_name ?? null, name: order.buyer_name, member_no: order.buyer_member_no, items: order.items, subtotal: order.subtotal, discount_pct: order.discount_pct, discount: order.discount, extra: Number(order.extra_discount ?? 0), total: order.total, pays, paid: order.paid ?? null, left, address: order.buyer_address },
    { name: shop.name, whatsapp: shop.whatsapp, address: shop.address, tz: zone.tz, zone: zone.label, footer: shop.pos?.footer, reviewUrl: shop.published && shop.profile !== undefined ? `${SITE}/toko/${shop.slug}` : null },
    (methods ?? []).filter((m) => m.kind !== "cash"),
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
              {shop.workspace_id && !done && (
                <form action={orderToTask}>
                  <input type="hidden" name="id" value={order.id} />
                  <button className="btn-ghost"><ClipboardList className="h-4 w-4" /> Jadikan tugas di Aktivitas</button>
                </form>
              )}
            </div>
          </section>
          <OrderEditor order={order} products={products.map((p) => ({ id: p.id, name: p.name, price: p.price }))} locked={done} />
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
          {!done && order.status !== "cancel" && methods && <FinishOrder id={order.id} total={order.total} methods={methods} pockets={access.owner ? opts.pockets : []} defaultPocket={shop.pocket_id} owner={access.owner} today={todayJakarta()} />}
          {!done && order.status !== "cancel" && !methods && <CompleteForm id={order.id} total={order.total} pockets={opts.pockets} defPocket={shop.pocket_id} today={todayJakarta()} />}
          {done && (
            <section className="card p-5 text-sm">
              <p className="flex items-center gap-2 font-bold text-success"><Wallet className="h-4 w-4" /> Pesanan selesai</p>
              <p className="mt-1 text-muted">{debt ? (left > 0 ? `Sudah dibayar ${rupiah(owed - left)} dari ${rupiah(owed)}.` : `${rupiah(owed)} sudah lunas dan tercatat di Keuangan.`) : order.tx_id && pays.length > 1 ? `${rupiah(order.total)} sudah tercatat sebagai pemasukan.` : order.tx_id ? `${rupiah(order.total)} sudah tercatat sebagai pemasukan${pocketName ? ` di ${pocketName}` : ""}.` : "Tidak dicatat ke Keuangan."}</p>
              {order.cashier_name && <p className="mt-1 text-muted">Kasir <b className="text-heading">{order.cashier_name}</b>{order.shift_name ? ` · shift ${order.shift_name}` : ""}{access.owner && order.shift_id ? <> · <Link href={`/bisnis/shift/${order.shift_id}`} className="font-semibold text-brand">lihat shift</Link></> : null}</p>}
              {pays.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-muted">{pays.map((p, i) => <li key={i} className="flex justify-between gap-3"><span>{p.stage === "down" ? "Uang muka" : p.stage === "settle" ? "Pelunasan" : "Dibayar"} {p.name}{p.by ? ` · ${p.by.split(" ")[0]}` : ""}</span><b className="text-heading">{rupiah(p.amount)}</b></li>)}</ul>}
              {debt && left > 0 && (
                <div className="mt-3 rounded-2xl border border-gold/50 bg-gold-soft/30 p-3">
                  <p className="font-bold text-heading">🧾 Belum dibayar {rupiah(left)}</p>
                  {methods ? <SettleOrder id={order.id} left={left} methods={methods} pockets={access.owner ? opts.pockets : []} defaultPocket={shop.pocket_id} owner={access.owner} today={todayJakarta()} /> : <ReceivePay debtId={debt.id} orderId={order.id} left={left} pockets={opts.pockets} defPocket={shop.pocket_id} owner={access.owner} today={todayJakarta()} />}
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
              {order.tx_id && access.owner && <Link href="/keuangan" className="mt-3 inline-block font-semibold text-brand">Lihat di Keuangan →</Link>}
              {access.owner && <form action={voidOrder} className="mt-4 border-t border-line pt-3">
                <input type="hidden" name="id" value={order.id} />
                <button className="text-xs font-semibold text-danger">Batalkan transaksi ini (salah input / retur)</button>
                <p className="mt-1 text-[11px] text-muted">Stok dikembalikan dan catatan uang serta piutangnya di Keuangan dihapus.</p>
              </form>}
            </section>
          )}
          {!done && (
            <div className="flex gap-2">
              {order.status !== "cancel" ? (
                <form action={setOrderStatus} className="flex-1">
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value="cancel" />
                  <button className="btn-ghost w-full text-muted">Batalkan pesanan</button>
                </form>
              ) : (
                <>
                  <form action={setOrderStatus} className="flex-1">
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="status" value="new" />
                    <button className="btn-ghost w-full">Aktifkan lagi</button>
                  </form>
                  {access.owner && <form action={deleteOrder} data-confirm="Yakin hapus pesanan ini?" className="flex-1">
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
