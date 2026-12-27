import { Info } from "@/components/info";
import Link from "next/link";
import { AccBulkBar, AccDecideForm } from "@/components/team/acc";
import { rupiah, waktuWib } from "@/lib/format";
import type { AccItem } from "@/lib/team";
import { ProofView } from "@/components/team/item-proof";
import { plainTitle } from "@/lib/proof";
import { DecisionTag } from "@/components/team/decision-tag";

const waktu = waktuWib;
const safeLink = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : null);

/** Daftar "Perlu ACC" milik atasan (Hari ini & halaman aktivitas). Bisa langsung Setujui / Kembalikan. */
export function AccQueue({ items, showWs = false }: { items: AccItem[]; showWs?: boolean }) {
  if (!items.length) return null;
  return (
    <section id="acc" className="card scroll-mt-20 border-gold/60 p-5 lg:p-6">
      <h2 className="font-bold text-heading">🟡 Perlu ACC Anda ({items.length})<Info>Tim sudah menekan Pekerjaan Selesai. Cek checklist, bukti, catatan & uangnya, lalu setujui atau kembalikan dengan catatan. Mau mengubah dulu? Buka tugasnya.</Info></h2>
      <AccBulkBar total={items.length} />
      <ul className="mt-2 divide-y divide-line">
        {items.map((q) => {
          const link = safeLink(q.proof_link);
          return (
            <li key={q.id} className="flex gap-3 py-3">
              {items.length > 1 && <input type="checkbox" name="task" value={q.id} form="acc-bulk" aria-label={`Pilih ${q.title}`} className="mt-1 h-5 w-5 shrink-0 accent-brand" />}
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <DecisionTag>Putuskan: Setujui atau Kembalikan</DecisionTag>
                  {q.member ? (
                    <Link href={`/tim/${q.ws}/tugas/${q.id}`} className="block text-[15px] font-medium text-ink hover:text-brand">
                      {q.title} ›
                    </Link>
                  ) : (
                    <span className="block text-[15px] font-medium text-ink">{q.title}</span>
                  )}
                  <span className="block text-xs text-muted">
                    {[showWs && `🏢 ${q.ws_name}`, `👤 ${q.who}`, `diajukan ${waktu(q.review_at)}`, q.items_total > 0 && `☑ ${q.items_done}/${q.items_total}`, q.review_count > 0 && `sudah ${q.review_count}x dikembalikan`]
                      .filter(Boolean)
                      .join(" · ")}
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
                  {q.money_on && (
                    <div className="mt-1.5 rounded-lg bg-paper px-3 py-2 text-xs">
                      <p className="text-[11px] font-bold text-heading">💰 Uang dari tugas ini</p>
                      {(q.money ?? []).some((m) => m.status !== "cancelled") ? (
                        (q.money ?? []).filter((m) => m.status !== "cancelled").map((m) => (
                          <span key={m.id} className="block text-ink">
                            <b className={m.kind === "in" ? "text-success" : "text-danger"}>
                              {m.kind === "in" ? "+" : "−"}
                              {rupiah(m.amount)}
                            </b>{" "}
                            {m.note ?? ""}
                            {m.pocket ? ` · ${m.pocket}` : ""}
                            {m.status === "pending" ? " · ⏳ dicek di Keuangan" : m.status === "rejected" ? " · ✏️ perlu revisi" : ""}
                          </span>
                        ))
                      ) : (
                        <span className="block text-muted">{q.fin_state === "none" ? "Tidak ada uang masuk/keluar." : "Belum dijawab."}</span>
                      )}
                    </div>
                  )}
                  {q.edited && <p className="text-[11px] text-muted">✏️ Catatan sudah diperbarui atasan.</p>}
                </div>
                <AccDecideForm task={q.id} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
