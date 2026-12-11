import Link from "next/link";
import { AccDecideForm } from "@/components/team/acc";
import type { AccItem } from "@/lib/team";
import { ProofView } from "@/components/team/item-proof";
import { plainTitle } from "@/lib/proof";

const waktu = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const safeLink = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : null);

/** Daftar "Perlu ACC" milik atasan (Hari ini & halaman aktivitas). Bisa langsung Setujui / Kembalikan. */
export function AccQueue({ items, showWs = false }: { items: AccItem[]; showWs?: boolean }) {
  if (!items.length) return null;
  return (
    <section id="acc" className="card scroll-mt-20 border-gold/60 p-5 lg:p-6">
      <h2 className="font-bold text-heading">🟡 Perlu ACC Anda ({items.length})</h2>
      <p className="mt-0.5 text-xs text-muted">Tim sudah menandai selesai. Cek hasilnya, lalu setujui atau kembalikan dengan catatan.</p>
      <ul className="mt-2 divide-y divide-line">
        {items.map((q) => {
          const link = safeLink(q.proof_link);
          return (
            <li key={q.id} className="space-y-2 py-3">
              <div>
                {q.member ? (
                  <Link href={`/tim/${q.ws}/tugas/${q.id}`} className="block text-[15px] font-medium text-ink hover:text-brand">
                    {q.title} ›
                  </Link>
                ) : (
                  <span className="block text-[15px] font-medium text-ink">{q.title}</span>
                )}
                <span className="block text-xs text-muted">
                  {[showWs && `🏢 ${q.ws_name}`, `👤 ${q.who}`, `diajukan ${waktu(q.review_at)}`, q.items_total > 0 && `☑ ${q.items_done}/${q.items_total}`, q.review_count > 0 && `sudah ${q.review_count}x dikembalikan`].filter(Boolean).join(" · ")}
                </span>
                {(q.proof_note || link) && (
                  <p className="mt-1.5 rounded-lg bg-paper px-3 py-2 text-xs text-ink">
                    {q.proof_note && <span className="block whitespace-pre-line">📝 {q.proof_note.slice(0, 300)}</span>}
                    {link && (
                      <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="mt-0.5 block truncate font-semibold text-brand">
                        📎 Buka bukti
                      </a>
                    )}
                  </p>
                )}
                {(q.item_proofs ?? []).length > 0 && (
                  <div className="mt-1.5 space-y-1 rounded-lg bg-paper px-3 py-2">
                    <p className="text-[11px] font-bold text-heading">Bukti per poin ({q.item_proofs!.length})</p>
                    {q.item_proofs!.slice(0, 12).map((p, i) => (
                      <div key={i}>
                        <span className="block text-xs text-ink">☑ {plainTitle(p.title)}</span>
                        <ProofView kind={p.kind} value={p.value} small />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <AccDecideForm task={q.id} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
