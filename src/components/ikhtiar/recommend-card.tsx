import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ChallengeCat } from "@/lib/challenge";
import { recommend, rib, titleOf } from "@/lib/ikhtiar";
import { getFaith } from "@/lib/ikhtiar-server";

/** Selain ikhtiar duniawi: tiga bacaan yang cocok untuk mimpi / tantangan ini, sesuai agama yang dipilih. */
export async function IkhtiarCard({ cat, what }: { cat: ChallengeCat; what: "mimpi" | "tantangan" }) {
  const faith = (await getFaith()) ?? "islam";
  return (
    <section className="card p-5 lg:p-6">
      <h2 className="font-bold text-heading">Ikhtiar langit untuk {what} ini</h2>
      <p className="mt-0.5 text-sm text-muted">Usaha jalan, doa juga jalan. Pilih satu untuk dibaca hari ini.</p>
      <ul className="mt-3 divide-y divide-line">
        {recommend(faith, cat).map((r) => (
          <li key={r.key}>
            <Link href={`/amalan?baca=${r.key}`} className="flex items-center gap-3 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <b className="line-clamp-1 text-heading">{titleOf(r)}</b>
                <span className="line-clamp-1 text-xs text-muted">{r.when}</span>
              </span>
              <span className="shrink-0 text-xs font-bold text-brand">{rib(r.n)}x</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-brand" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
