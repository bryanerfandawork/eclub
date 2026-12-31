import Link from "next/link";
import { Info } from "@/components/info";
import type { TargetNow } from "@/lib/target-server";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Satu baris progres target. Dipakai di Hari ini, Bisnisku, dan halaman Mimpi. */
export function TargetRow({ n, link = true }: { n: TargetNow; link?: boolean }) {
  const { t, got, goal, done } = n;
  const show = (v: number) => (n.unit === "pcs" ? v.toLocaleString("id-ID") : rp(v));
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <b className="min-w-0 truncate text-heading">
          {t.kind === "sell" ? `🛒 Jual ${t.units} ${t.product}` : `💰 ${t.product}`}
          <span className="font-normal text-muted">{t.kind === "sell" ? " hari ini" : " bulan ini"}</span>
        </b>
        <span className={`shrink-0 text-xs font-bold ${done ? "text-success" : "text-brand"}`}>{done ? "Tercapai 🎉" : `${n.pct}%`}</span>
      </span>
      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-paper">
        <span className={`block h-full rounded-full ${done ? "bg-success" : "bg-gold"}`} style={{ width: `${Math.max(n.pct, 3)}%` }} />
      </span>
      <span className="mt-1 block text-xs text-muted">
        {show(got)} dari {show(goal)}
        {n.unit === "pcs" ? " terjual" : ""}
        {!done && n.perDayLeft > 0 ? ` · perlu ${rp(n.perDayLeft)}/hari` : ""}
      </span>
    </>
  );
  return link ? <Link href="/target" className="block py-2.5">{body}</Link> : <div className="py-2.5">{body}</div>;
}

/** Kartu kecil untuk halaman lain. Kosong = tidak tampil. */
export function TargetCard({ list, title = "Target" }: { list: TargetNow[]; title?: string }) {
  if (!list.length) return null;
  return (
    <section className="card px-4 pt-3 pb-1">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-heading">🎯 {title}<Info title={title}>Terisi sendiri dari Kasir dan catatan Keuangan. Target yang sama juga tampil di Hari ini. Tekan Atur untuk mengubah atau menghentikannya.</Info></h2>
        <Link href="/target" className="text-xs font-semibold text-brand">Atur ›</Link>
      </div>
      <div className="divide-y divide-line">{list.map((n) => <TargetRow key={n.t.id} n={n} />)}</div>
    </section>
  );
}
