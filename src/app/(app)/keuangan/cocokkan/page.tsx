import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { MatchForm } from "./client";
import { PocketBadge } from "@/components/finance/pocket-badge";
import { QuickAdd } from "@/components/finance/quick-add";
import { PageHeader } from "@/components/ui";
import { getBooks, getCustomCats, getPockets, pocketTxs } from "@/lib/finance-server";
import { bookWallet, catInfo, type Tx } from "@/lib/finance";
import { rupiah, todayJakarta } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";

export const metadata = { title: "Cocokkan saldo" };

const tgl = (d: string) => new Date(d.slice(0, 10) + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const wib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Catatan 90 hari terakhir yang tanggal, arah, nominal, dan keterangannya persis sama: mungkin tercatat dua kali. */
function twins(txs: Tx[]) {
  const by = new Map<string, Tx[]>();
  for (const t of txs) {
    const k = [t.tx_date, t.kind, t.pocket_id, t.to_pocket_id, t.amount, (t.note ?? "").trim().toLowerCase(), t.category].join("|");
    by.set(k, [...(by.get(k) ?? []), t]);
  }
  return [...by.values()].filter((l) => l.length > 1).slice(0, 5);
}

/** Cocokkan saldo kantong dengan saldo asli (Ridha, 30 Des 2026). Semua paket. */
export default async function CocokkanPage({ searchParams }: { searchParams: Promise<{ k?: string; b?: string }> }) {
  const sp = await searchParams;
  const [pockets, books, cats, acc] = await Promise.all([getPockets(), getBooks(), getCustomCats(), getAccount()]);
  const role = new Map(books.filter((b) => b.status === "active").map((b) => [b.id, b]));
  // Hanya kantong sendiri dan kantong buku yang saya kelola.
  const list = pockets.filter((p) => (p.book_id ? ["owner", "manager"].includes(role.get(p.book_id)?.role ?? "") : p.own !== false));
  const p = list.find((x) => x.id === sp.k);
  // Dibuka dari satu buku (?b=): hanya kantong buku itu yang tampil, dan tombol kembali ke buku itu.
  const inBook = list.filter((x) => sp.b && x.book_id === sp.b);
  const shown = inBook.length ? inBook : list;
  const from = p ? p.book_id : inBook.length ? sp.b : null;
  const back = `/keuangan${from ? `?b=${from}` : ""}`;
  const head = (
    <>
      <Link href={back} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader eyebrow="Keuangan" title="Cocokkan saldo" desc="Samakan saldo di EClub dengan saldo asli Anda. Selisihnya menjadi satu catatan yang bisa dihapus lagi." />
    </>
  );
  if (!p)
    return (
      <>
        {head}
        <section className="card divide-y divide-line">
          {shown.map((x) => (
            <Link key={x.id} href={`/keuangan/cocokkan?k=${x.id}`} className="flex items-center gap-3 p-4 hover:bg-paper">
              <PocketBadge type={x.type} provider={x.provider} size={32} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-heading">{x.name}</b>
                <span className="block text-xs text-muted">{x.book_id ? role.get(x.book_id)?.name : "Pribadi"} · {x.checked_at ? `dicocokkan ${tgl(wib(x.checked_at))}` : "belum pernah dicocokkan"}</span>
              </span>
              <b className={`text-sm whitespace-nowrap ${x.balance < 0 ? "text-danger" : "text-heading"}`}>{rupiah(x.balance)}</b>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
            </Link>
          ))}
        </section>
      </>
    );
  const book = p.book_id ? role.get(p.book_id) : undefined;
  const all = isDemoMode ? [] : await pocketTxs([p.id], "2000-01-01");
  const dup = twins(all.filter((t) => t.tx_date >= todayJakarta(-90)));
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  return (
    <>
      {head}
      <div className="mx-auto max-w-xl">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-heading">
          <PocketBadge type={p.type} provider={p.provider} size={28} /> {p.name}
          <span className="font-normal text-muted">· {book?.name ?? "Pribadi"}{p.checked_at ? ` · dicocokkan ${tgl(wib(p.checked_at))}` : ""}</span>
        </p>
        <MatchForm key={p.balance} pocket={{ id: p.id, name: p.name, balance: p.balance }} book={book?.id ?? (books.length ? "" : p.wallet)} hasOpening={all.some((t) => t.category === "saldo_awal")} cash={p.type === "cash"}>
          {dup.length > 0 && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Periksa dulu, mungkin tercatat dua kali</h2>
              <ul className="mt-2 divide-y divide-line">
                {dup.map((l) => (
                  <li key={l[0].id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0">
                      <b className="block truncate text-heading">{l[0].note || catInfo(l[0], cats).label}</b>
                      <span className="block text-xs text-muted">{tgl(l[0].tx_date)} · {rupiah(l[0].amount)} · {l.length} kali</span>
                    </span>
                    <Link href={`/keuangan?${[book ? `b=${book.id}` : "", `m=${l[0].tx_date.slice(0, 7)}`, `k=${p.id}`].filter(Boolean).join("&")}#riwayat-semua`} className="btn-ghost shrink-0 px-4 py-2 text-xs">Lihat</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </MatchForm>
      </div>
      <QuickAdd fab={false} custom={cats} defaultWallet={book ? bookWallet(book.kind) : p.wallet} defaultBook={books.length ? (book?.id ?? "") : undefined} pockets={pockets} books={books} plus={plus} />
    </>
  );
}
