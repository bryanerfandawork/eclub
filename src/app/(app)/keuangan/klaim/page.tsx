import Link from "next/link";
import { pocketName } from "@/lib/pockets";
import { ArrowLeft, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { PlusLock } from "@/components/plus-lock";
import { getClaim, getModalTransfers, isMinus } from "@/lib/claim-server";
import { BOOK_EMOJI } from "@/lib/finance";
import { periodRange } from "@/lib/finance-report";
import { getBooks, getPockets } from "@/lib/finance-server";
import { rupiah, todayJakarta } from "@/lib/format";
import { NetCard } from "@/components/finance/net-card";
import { getAdvances, getHolds, getNetView } from "@/lib/networth-server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { safeHref } from "@/lib/safe-path";
import { AdvanceActions } from "../kekayaan/client";
import { ModalList } from "./client";

export const metadata = { title: "Rekap klaim" };

const tgl = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
function shift(month: string, d: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7);
}

export default async function KlaimPage({ searchParams }: { searchParams: Promise<{ b?: string; m?: string }> }) {
  const sp = await searchParams;
  const thisMonth = todayJakarta().slice(0, 7);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m ?? "") && sp.m! <= thisMonth ? sp.m! : thisMonth;
  const [allBooks, pockets, adv, acc, limit] = await Promise.all([getBooks(), getPockets(), getAdvances(), getAccount(), getLimit("fin_claim")]);
  const books = allBooks.filter((b) => b.status === "active" && b.role !== "recorder");
  const book = books.find((b) => b.id === sp.b) ?? books.find((b) => adv.has(b.id)) ?? books.find((b) => b.kind === "business") ?? books[0];
  const open = limit !== 0 || isAdmin(acc.role);
  const header = <PageHeader eyebrow="Keuangan" title="Uang pribadi untuk usaha" desc="Biaya yang Anda bayar dan kas yang Anda isi pakai uang sendiri, lalu ditagihkan ke usaha." />;
  if (!book)
    return (
      <>
        {header}
        <section className="card p-5 text-sm text-muted">
          Belum ada buku usaha yang Anda kelola. <Link href="/keuangan/buku" className="font-semibold text-brand">Buat buku usaha ›</Link>
        </section>
      </>
    );
  const range = periodRange(month);
  const left = adv.get(book.id) ?? 0;
  const [netView, held] = await Promise.all([getNetView(book.id), getHolds()]);
  const [modal, c] = await Promise.all([getModalTransfers(book.id), open ? getClaim(book.id, range.from, range.to, netView.on) : null]);
  const netLine = c && c.held !== null ? { held: c.held, label: c.closing >= c.held ? "Selisih yang perlu diganti" : `Sisa uang ${book.name} di saya`, value: Math.abs(c.closing - c.held) } : null;
  const biz = pockets.filter((p) => p.book_id === book.id).map((p) => ({ id: p.id, name: pocketName(p), balance: p.balance }));
  const personal = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal").map((p) => ({ id: p.id, name: p.name, balance: p.balance }));
  const href = (m: string, b = book.id) => `/keuangan/klaim?b=${b}${m !== thisMonth ? `&m=${m}` : ""}`;
  const text = c
    ? [
        `*Rekap klaim ${book.name} · ${range.label}*`,
        ...(c.opening ? [`Belum diganti sebelumnya: ${rupiah(c.opening)}`] : []),
        ...c.rows.slice(0, 40).map((r) => `• ${tgl(r.date)} · ${r.title}: ${isMinus(r.kind) ? "-" : ""}${rupiah(r.amount)}`),
        ...(c.rows.length > 40 ? [`…dan ${c.rows.length - 40} catatan lain (lengkapnya di PDF)`] : []),
        `*Total yang perlu diganti: ${rupiah(c.closing)}*`,
        ...(netLine ? [`Uang ${book.name} yang masih saya pegang: ${rupiah(netLine.held)}`, `*${netLine.label}: ${rupiah(netLine.value)}*`] : []),
      ].join("\n")
    : "";

  return (
    <>
      <Link href={`/keuangan?b=${book.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> {book.name}
      </Link>
      {header}
      {books.length > 1 && (
        <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
          {books.map((b) => (
            <Link key={b.id} href={href(month, b.id)} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${b.id === book.id ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
              {BOOK_EMOJI[b.kind]} {b.name}
            </Link>
          ))}
        </div>
      )}

      <section className="card p-5">
        <p className="text-sm text-muted">{book.name} berutang ke Anda</p>
        <p className="mt-1 text-3xl font-bold text-heading">{rupiah(left)}</p>
        <p className="mt-1 text-xs text-muted">{left > 0 ? "Talangan dan top up kas yang belum diganti sampai hari ini." : "Belum ada talangan yang menunggu diganti."}</p>
        {left > 0 && biz.length > 0 && personal.length > 0 && <AdvanceActions key={left} bookId={book.id} left={left} bizPockets={biz} personal={personal} />}
      </section>
      <NetCard bookId={book.id} name={book.name} adv={left} held={held.get(book.id) ?? 0} on={netView.on} canSettle={open} offsets={netView.offsets} />

      {modal.length > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="font-bold text-heading">🔁 Modal & pindah dana</h2>
          <p className="mt-0.5 text-xs text-muted">Uang pribadi ini belum dihitung utang. Kalau sebenarnya akan diganti, centang lalu jadikan talangan. Saldo kantong tidak berubah. Jangan centang yang sudah pernah diganti.</p>
          <ModalList key={modal.length} list={modal.map((t) => ({ id: t.id, title: t.note || (t.move ? "Pindah dana" : "Top up kas"), sub: `${t.move ? "Pindah dana" : "Modal"} · ${tgl(t.date)} · ${t.from} → ${t.to}`, amount: rupiah(t.amount) }))} />
        </section>
      )}

      <div className="mt-4">
        {!c ? (
          <PlusLock title="Rekap klaim siap kirim" desc="Rincian per bulan untuk pemilik usaha, tanpa menyusun ulang di Excel." points={["Semua talangan & top up per bulan, lengkap dengan bukti", "Unduh PDF atau kirim lewat WhatsApp", "Belanja dari kas usaha tidak tertagih dua kali"]} />
        ) : (
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <Link href={href(shift(month, -1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Bulan sebelumnya"><ChevronLeft className="h-5 w-5" /></Link>
              <h2 className="font-bold text-heading">Rekap klaim {range.label}</h2>
              {month < thisMonth ? <Link href={href(shift(month, 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Bulan berikutnya"><ChevronRight className="h-5 w-5" /></Link> : <span className="w-9" />}
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              {([["Belum diganti dari bulan sebelumnya", c.opening], ["Biaya yang dibayar langsung", c.cost], ["Top up kas (talangan)", c.topup], ...(c.repaid ? [["Sudah diganti", -c.repaid]] : []), ...(c.capital ? [["Dijadikan modal (tidak ditagih)", -c.capital]] : []), ...(c.offset ? [["Dipotong uang usaha yang Anda pegang", -c.offset]] : [])] as [string, number][]).map(([l, v]) => (
                <div key={l} className="flex justify-between gap-3"><dt className="text-muted">{l}</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(v)}</dd></div>
              ))}
            </dl>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
              <b className="text-heading">Total yang perlu diganti</b>
              <b className="text-lg whitespace-nowrap text-brand">{rupiah(c.closing)}</b>
            </div>
            {netLine && (
              <dl className="mt-2 space-y-1.5 px-4 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-muted">Uang {book.name} yang masih Anda pegang</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(netLine.held)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="font-semibold text-heading">{c.closing >= netLine.held ? netLine.label : `Sisa uang ${book.name} di Anda`}</dt><dd className="font-bold whitespace-nowrap text-brand">{rupiah(netLine.value)}</dd></div>
              </dl>
            )}
            {c.rows.length > 0 ? (
              <ul className="mt-3 divide-y divide-line">
                {c.rows.map((r) => {
                  const minus = isMinus(r.kind);
                  const proof = r.proof ? safeHref(r.proof) : null;
                  return (
                    <li key={r.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="block font-semibold break-words text-heading">{r.title}</span>
                        <span className="text-xs text-muted">{tgl(r.date)} · {r.cat}{proof && <> · <a href={proof} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand">📎 Bukti</a></>}</span>
                      </span>
                      <b className={`whitespace-nowrap ${minus ? "text-success" : "text-heading"}`}>{minus ? "−" : ""}{rupiah(r.amount)}</b>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted">Tidak ada catatan di bulan ini.</p>
            )}
            <p className="mt-3 text-xs text-muted">Belanja yang dibayar dari kas {book.name} bulan ini: {rupiah(c.kasOut)}. Tidak ditambahkan ke klaim, karena uang top up sudah dihitung di atas.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <a href={`/api/keuangan/klaim/pdf?b=${book.id}&m=${month}`} className="btn-primary"><FileText className="h-4 w-4" /> Unduh PDF</a>
              <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn bg-[#25D366] text-white hover:brightness-95">Kirim lewat WhatsApp</a>
            </div>
          </section>
        )}
      </div>
      <div className="h-16 lg:hidden" />
    </>
  );
}
