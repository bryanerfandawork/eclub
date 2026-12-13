import Link from "next/link";
import { Target } from "lucide-react";
import type { TargetToday } from "@/lib/target-server";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Kartu kecil "Target hari ini": jual N produk untuk mimpi, terisi dari Kasir & uang masuk usaha. */
export function TargetBar({ t }: { t: TargetToday }) {
  const done = t.goal > 0 && t.omzet >= t.goal;
  return (
    <Link href="/target" className={`block rounded-2xl border p-4 transition hover:shadow-soft ${done ? "border-success/40 bg-success/5" : "border-gold/40 bg-card"}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 text-sm font-bold text-heading">
          <Target className="h-4 w-4 shrink-0 text-brand" />
          <span className="truncate">
            Target hari ini: jual {t.t.units} {t.t.product}
          </span>
        </p>
        <span className={`shrink-0 text-sm font-bold ${done ? "text-success" : "text-brand"}`}>{done ? "Tercapai 🎉" : `${t.pct}%`}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
        <div className={`h-full rounded-full ${done ? "bg-success" : "bg-gold"}`} style={{ width: `${Math.max(t.pct, 3)}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-muted">
        {t.t.price > 0 ? `≈ ${t.sold} dari ${t.t.units} terjual · ` : ""}uang masuk usaha {rp(t.omzet)}
        {t.goal > 0 ? ` dari ${rp(t.goal)}` : ""}
        {t.t.dream_title ? ` · untuk ${t.t.dream_title}` : ""}
      </p>
    </Link>
  );
}
