import Link from "next/link";
import type { Flashback } from "@/lib/linimasa-server";
import { KIND_STYLE, type MomentKind } from "@/lib/linimasa";

/** Kilas balik di Hari ini: momen sendiri di tanggal yang sama setahun (atau sebulan) lalu. */
export function FlashbackCard({ items }: { items: Flashback[] }) {
  if (!items.length) return null;
  const first = items[0];
  const yrs = new Date().getFullYear() - new Date(first.created_at).getFullYear();
  const label = first.ago === "bulan" ? "Sebulan lalu" : yrs > 1 ? `${yrs} tahun lalu` : "Setahun lalu";
  return (
    <Link href={`/tim/linimasa?tab=saya#m-${first.id}`} className="card mb-5 flex items-center gap-3 border-gold/50 bg-gold-soft/60 p-4 transition hover:shadow-md">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl text-white ${KIND_STYLE[(first.kind as MomentKind) in KIND_STYLE ? (first.kind as MomentKind) : "thought"].bg}`}>
        {KIND_STYLE[(first.kind as MomentKind) in KIND_STYLE ? (first.kind as MomentKind) : "thought"].icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="eyebrow">Kilas balik · {label}</span>
        <span className="block truncate text-sm font-semibold text-heading">{first.body || first.place_name || first.media_title || "Lihat momen Anda hari itu"}</span>
        {items.length > 1 && <span className="text-xs text-muted">+{items.length - 1} momen lain</span>}
      </span>
    </Link>
  );
}
