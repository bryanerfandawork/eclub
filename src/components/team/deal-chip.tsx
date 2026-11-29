import Link from "next/link";
import { rupiah } from "@/lib/format";
import { getDealSummaries } from "@/lib/project-money-server";
import { PAY_LABEL } from "@/lib/project-money";

/** Chip status bayar project di kepala halaman (hanya pemilik). */
export async function DealChip({ ws }: { ws: string }) {
  const s = (await getDealSummaries([ws]))[ws];
  const href = `/tim/${ws}?tab=keuangan`;
  if (!s || s.status === "none")
    return (
      <Link href={href} className="mt-2 mr-2 inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-muted hover:text-brand">
        💰 Catat nilai project & klien ›
      </Link>
    );
  const tone = s.closed || s.status === "paid" ? "bg-success/10 text-success" : s.status === "partial" ? "bg-gold-soft text-brand" : "bg-danger/10 text-danger";
  return (
    <Link href={href} className={`mt-2 mr-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>
      💰 {s.closed ? "Selesai & lunas" : PAY_LABEL[s.status]}
      {s.left > 0 ? ` · sisa ${rupiah(s.left)}` : ""} · laba {rupiah(s.net)} ›
    </Link>
  );
}
