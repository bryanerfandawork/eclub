import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { JALUR, JALUR_HREF, JALUR_NAME } from "@/lib/jalur/data";
import type { JalurResult } from "@/lib/jalur/score";

/** Kartu kecil hasil Talent Type (atau ajakan mengisi). */
export function JalurSummary({ result, locked = false, className = "" }: { result: JalurResult | null; locked?: boolean; className?: string }) {
  const top = result ? JALUR[result.rank[0]] : null;
  return (
    <Link href={JALUR_HREF} className={`card flex items-center gap-4 p-6 transition hover:border-gold ${className}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl" aria-hidden>{top?.emoji ?? "🧭"}</span>
      <span className="min-w-0 flex-1">
        <span className="eyebrow block">{top ? "Talent Type Anda" : JALUR_NAME}</span>
        <b className="mt-0.5 block text-heading">{top ? `${top.name} · ${JALUR[result!.rank[1]].name}` : "Pekerjaan apa yang paling menghidupkan Anda?"}</b>
        <span className="block text-sm text-muted">{top ? top.tagline : locked ? "Lihat contoh hasilnya. Terbuka di Plus." : "28 pilihan, sekitar 5 menit."}</span>
      </span>
      <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
    </Link>
  );
}
