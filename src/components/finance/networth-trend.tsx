import Link from "next/link";
import { TrendingUp } from "lucide-react";
import { getNetWorth } from "@/lib/networth-server";
import { getNetWorthTrend } from "@/lib/overview-server";
import { compactRupiah } from "@/lib/format";

const money = (n: number) => (n < 0 ? `−${compactRupiah(-n)}` : compactRupiah(n));
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Kekayaan bersih + tren 6 bulan (dulu di Home, sejak 13 Des 2026 di Keuangan). Membaca & menyimpan angka bulan ini (SQL 039). */
export async function NetWorthTrend() {
  const nw = await getNetWorth();
  const trend = await getNetWorthTrend(nw.net);
  const max = Math.max(1, ...trend.map((t) => Math.abs(t.net)));
  const diff = trend.length > 1 ? nw.net - (trend[0]?.net ?? 0) : 0;
  return (
    <Link href="/keuangan/kekayaan" className="card group mt-3 flex flex-col p-5 transition hover:border-gold">
      <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-gold uppercase">
        <TrendingUp className="h-3.5 w-3.5" /> Kekayaan bersih
      </span>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <b className={`mt-1.5 block text-2xl ${nw.net < 0 ? "text-danger" : "text-heading"}`}>{money(nw.net)}</b>
          {trend.length > 1 ? (
            <span className={`text-xs font-semibold ${diff >= 0 ? "text-success" : "text-danger"}`}>
              {diff >= 0 ? "▲" : "▼"} {money(Math.abs(diff))} dalam {trend.length} bulan
            </span>
          ) : (
            <span className="text-xs text-muted">Grafik tren 6 bulan mulai terlihat bulan depan.</span>
          )}
        </div>
        {trend.length > 1 && (
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5" aria-label="Tren kekayaan bersih">
            {trend.map((t, i) => (
              <div key={t.month} className="flex flex-1 flex-col items-center gap-1">
                <div className={`w-full rounded-t ${i === trend.length - 1 ? "bg-brand" : "bg-gold/60"}`} style={{ height: `${Math.max(6, (Math.abs(t.net) / max) * 44)}px` }} title={`${t.month}: ${money(t.net)}`} />
                <span className="text-[9px] text-muted">{BULAN[Number(t.month.slice(5)) - 1]}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <span className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <span className="rounded-lg bg-paper px-2.5 py-1.5">
          <span className="block text-muted">🧾 Utang & tagihan</span>
          <b className="text-heading">{compactRupiah(nw.debt)}</b>
        </span>
        <span className="rounded-lg bg-paper px-2.5 py-1.5">
          <span className="block text-muted">🤲 Piutang</span>
          <b className="text-heading">{compactRupiah(nw.lent + nw.receivable + nw.projectDue)}</b>
        </span>
      </span>
    </Link>
  );
}
