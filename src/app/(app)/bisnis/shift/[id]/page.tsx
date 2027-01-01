import { Go } from "@/components/go";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ShiftNumbers } from "@/components/shift/my-shift";
import { PomodoroList } from "@/components/pomodoro/list";
import { getPomodoros } from "@/lib/pomodoro-server";
import { OwnerShiftActions } from "@/components/shift/owner-actions";
import { rupiah, tanggalPanjang } from "@/lib/format";
import { CASH_LABEL, clockAt, closedLate, diffText, diffTone, durText, lateText, overdue } from "@/lib/shift";
import { getShift } from "@/lib/shift-server";
import { shopZone } from "@/lib/shop-profile";
import { canShop, getMyShop } from "@/lib/shop-server";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Rincian shift" };

export default async function ShiftDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [res, { shop, access, shops }] = await Promise.all([getShift(id), getMyShop()]);
  const pomos = await getPomodoros({ shiftIds: [id] });
  // Shift dari bisnis lain milik member: pindah ke bisnis itu dulu.
  if (res && shop && res.shift.shop_id !== shop.id && shops.some((x) => x.id === res.shift.shop_id)) return <Go to={`/api/bisnis/pilih?id=${res.shift.shop_id}&ke=shift-${id}`} />;
  if (!res || !shop || res.shift.shop_id !== shop.id || !(access.owner || canShop(access, "laporan"))) notFound();
  const { shift: s, stats, cash } = res;
  const supabase = await createClient();
  const { data: orders } = await supabase.from("shop_orders").select("id, code, total, buyer_name, done_at, status").eq("shift_id", id).order("done_at", { ascending: false }).limit(200);
  const { tz, label } = shopZone(shop.province);
  const diff = s.counted_cash == null ? null : s.counted_cash - (s.expected_cash ?? 0);
  return (
    <>
      <Link href="/bisnis/shift" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Shift tim</Link>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <p className="text-xs text-muted">{tanggalPanjang(s.work_date)}</p>
          <h1 className="text-xl font-bold text-heading">{s.user_name}</h1>
          <p className="text-sm text-muted">Shift {s.plan_name}{s.duty ? ` · ${s.duty}` : ""}</p>
          <p className="mt-2 text-sm text-heading">{clockAt(s.started_at, tz)}–{s.ended_at ? clockAt(s.ended_at, tz) : "sekarang"} {label} · <b>{durText(s.started_at, s.ended_at)}</b>{s.late_min > 0 && <span className="font-semibold text-danger"> · {lateText(s.late_min)}</span>}</p>
          {s.place && <p className="mt-1 text-sm text-muted">📍 Mulai di {s.place}</p>}
          {overdue(s) && <p className="mt-1 text-sm font-semibold text-danger">Jadwalnya selesai {clockAt(s.plan_end!, tz)}, tapi shift belum ditutup.</p>}
          {closedLate(s) && <p className="mt-1 text-xs text-muted">Jam selesai dipilih {s.end_reason === "owner" ? "pemilik" : "petugas"}. Shift baru ditutup jam {clockAt(s.closed_at!, tz)}.</p>}
          {s.end_reason === "auto" && <p className="mt-1 text-xs text-muted">Lupa ditutup, jadi jam selesainya memakai jadwal.</p>}
          {s.note && <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-ink">“{s.note}”</p>}
          <div className="mt-4"><ShiftNumbers s={stats} opening={s.opening_cash} /></div>
          {!!pomos?.length && <div className="mt-4 border-t border-line pt-4"><PomodoroList list={pomos} /></div>}
          {s.ended_at && s.opening_cash != null && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-paper p-3 text-sm">
              <span className="text-muted">Dihitung kasir {s.counted_cash == null ? "–" : rupiah(s.counted_cash)}</span>
              <b className={diffTone(diff)}>{diffText(diff)}</b>
            </div>
          )}
          {access.owner && <OwnerShiftActions id={s.id} started={s.started_at} planEnd={s.plan_end} tz={tz} running={!s.ended_at} drawer={s.opening_cash != null} diff={diff} settled={!!s.settled_at} />}
        </section>
        <div className="space-y-5">
          {cash.length > 0 && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Uang laci selain penjualan</h2>
              <ul className="mt-2 divide-y divide-line text-sm">{cash.map((c) => <li key={c.id} className="flex justify-between gap-3 py-2"><span><b className="text-heading">{CASH_LABEL[c.kind]}</b> <span className="text-muted">{c.note} · {clockAt(c.created_at, tz)}</span>{c.kind === "out" && <span className="block text-xs text-muted">{c.tx_id ? "Tercatat di Keuangan" : "Belum tercatat di Keuangan (kantong Tunai belum dipilih)"}</span>}</span><b className={c.kind === "in" ? "text-success" : "text-danger"}>{rupiah(c.amount)}</b></li>)}</ul>
            </section>
          )}
          <section className="card p-5">
            <h2 className="font-bold text-heading">Penjualan di shift ini</h2>
            {orders?.length ? (
              <ul className="mt-2 divide-y divide-line text-sm">{orders.map((o) => <li key={o.id}><Link href={`/bisnis/pesanan/${o.id}`} className={`flex justify-between gap-3 py-2 hover:text-brand ${o.status === "cancel" ? "text-muted line-through" : ""}`}><span><b>#{o.code}</b> <span className="text-muted">{o.buyer_name}{o.done_at ? ` · ${clockAt(o.done_at, tz)}` : ""}</span></span><b>{rupiah(Number(o.total))}</b></Link></li>)}</ul>
            ) : <p className="mt-2 text-sm text-muted">Belum ada penjualan.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
