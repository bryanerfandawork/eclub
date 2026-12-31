import { Info } from "@/components/info";
import Link from "next/link";
import { pocketName } from "@/lib/pockets";
import { ArrowLeft, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { PlusLock } from "@/components/plus-lock";
import { getClaim, getCapitalLog, isMinus } from "@/lib/claim-server";
import { BOOK_EMOJI } from "@/lib/finance";
import { periodRange } from "@/lib/finance-report";
import { getBooks, getPockets } from "@/lib/finance-server";
import { rupiah, todayJakarta } from "@/lib/format";
import { NetCard } from "@/components/finance/net-card";
import { getAdvanceParts, getAdvances, getHolds, getNetView } from "@/lib/networth-server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { safeHref } from "@/lib/safe-path";
import { AdvanceActions } from "../kekayaan/client";
import { OwnList, ReturnCapital, type OwnRow } from "./client";

import { warm } from "@/lib/warm";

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
  warm(getHolds, getAdvanceParts);
  const [allBooks, pockets, adv, acc, limit] = await Promise.all([getBooks(), getPockets(), getAdvances(), getAccount(), getLimit("fin_claim")]);
  const books = allBooks.filter((b) => b.status === "active" && b.role !== "recorder");
  const book = books.find((b) => b.id === sp.b) ?? books.find((b) => adv.has(b.id)) ?? books.find((b) => b.kind === "business") ?? books[0];
  const open = limit !== 0 || isAdmin(acc.role);
  const header = <PageHeader eyebrow="Keuangan" title="Uang pribadi untuk usaha" desc="Talangan, pinjaman, dan modal dari uang Anda sendiri di usaha." />;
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
  const [netView, held, partsAll] = await Promise.all([getNetView(book.id), getHolds(), getAdvanceParts()]);
  const parts = partsAll.get(book.id);
  const [modal, c] = await Promise.all([getCapitalLog(book.id), open ? getClaim(book.id, range.from, range.to, netView.on) : null]);
  const netLine = c && c.held !== null ? { held: c.held, label: c.closing >= c.held ? "Selisih yang perlu dikembalikan" : `Sisa uang ${book.name} di saya`, value: Math.abs(c.closing - c.held) } : null;
  const biz = pockets.filter((p) => p.book_id === book.id).map((p) => ({ id: p.id, name: pocketName(p), balance: p.balance }));
  const personal = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal").map((p) => ({ id: p.id, name: p.name, balance: p.balance }));
  // Dipakai semua daftar "Ubah jenis catatan" untuk menunjukkan akibatnya sebelum disimpan.
  const own = { debt: left, capital: modal.mine, business: book.kind === "business", outside: !book.mine || !!book.managed || book.kind !== "business" };
  const href = (m: string, b = book.id) => `/keuangan/klaim?b=${b}${m !== thisMonth ? `&m=${m}` : ""}`;
  const text = c
    ? [
        `*Rekap klaim ${book.name} · ${range.label}*`,
        ...(c.opening ? [`Belum diganti sebelumnya: ${rupiah(c.opening)}`] : []),
        ...c.rows.slice(0, 40).map((r) => `• ${tgl(r.date)} · ${r.title}: ${isMinus(r.kind) ? "-" : ""}${rupiah(r.amount)}`),
        ...(c.rows.length > 40 ? [`…dan ${c.rows.length - 40} catatan lain (lengkapnya di PDF)`] : []),
        `*Total yang perlu dikembalikan: ${rupiah(c.closing)}*`,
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
        {left > 0 ? (
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">🤝 Talangan <span className="block text-[11px]">belanja usaha yang Anda bayar</span></dt><dd className="font-semibold text-heading">{rupiah(parts?.talangan ?? 0)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">🏦 Pinjaman <span className="block text-[11px]">uang Anda yang masuk ke kas usaha</span></dt><dd className="font-semibold text-heading">{rupiah(parts?.pinjaman ?? 0)}</dd></div>
          </dl>
        ) : <p className="mt-1 text-xs text-muted">Belum ada talangan atau pinjaman yang menunggu dikembalikan.</p>}
        {left > 0 && <p className="mt-2 text-[11px] text-muted">Pengembalian mengurangi catatan yang paling lama lebih dulu.</p>}
        {left > 0 && biz.length > 0 && personal.length > 0 && <AdvanceActions key={left} bookId={book.id} left={left} bizPockets={biz} personal={personal} />}
      </section>
      <NetCard bookId={book.id} name={book.name} adv={left} held={held.get(book.id) ?? 0} on={netView.on} canSettle={open} offsets={netView.offsets} />

      {book.kind === "business" && (
        <section id="modal" className="card mt-4 scroll-mt-24 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-heading">🌱 Catatan modal</h2>
            <b className="whitespace-nowrap text-heading">{rupiah(modal.total)}</b>
          </div>
          <p className="mt-0.5 text-xs text-muted">Uang yang disetor ke usaha dan tidak ditagih. Modal Anda ikut dihitung di Kekayaan bersih.</p>
          {modal.rows.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Belum ada modal. Catat lewat Pindah dana › Tambah modal / pinjaman usaha.</p>
          ) : (
            <>
              {modal.byPerson.length > 0 && (
                <dl className="mt-3 space-y-1.5 rounded-xl bg-paper px-4 py-3 text-sm">
                  {modal.byPerson.map((p) => (
                    <div key={p.key} className="flex justify-between gap-3"><dt className="text-muted">Modal {p.name}</dt><dd className="font-semibold text-heading">{rupiah(p.amount)}</dd></div>
                  ))}
                </dl>
              )}
              <OwnList {...own} rows={modal.rows.map((t): OwnRow => ({ id: t.id, tx: t.tx ? t.id : null, now: t.mine && t.kind === "in" ? "capital" : "fixed", title: t.note || (t.kind === "out" ? "Modal dikembalikan" : t.kind === "from_debt" ? "Talangan/pinjaman dijadikan modal" : "Modal masuk"), sub: `${t.who} · ${tgl(t.date)}${t.route && ` · ${t.route}`}`, amount: t.amount, minus: t.kind === "out" }))} />
              {modal.mine > 0 && biz.length > 0 && personal.length > 0 && <ReturnCapital key={modal.mine} bookId={book.id} left={modal.mine} bizPockets={biz} personal={personal} />}
            </>
          )}
        </section>
      )}

      {modal.moves.length > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="font-bold text-heading">🔁 Pindah dana dari uang pribadi<Info>Tidak ditagih dan bukan modal. Kalau memang hanya pindah dana, biarkan saja.</Info></h2>
          <OwnList {...own} rows={modal.moves.map((t): OwnRow => ({ id: t.id, tx: t.id, now: t.pass ? "pass" : "move", title: t.note || (t.pass ? "Uang lewat" : "Pindah dana"), sub: `${t.pass ? "Uang lewat · " : ""}${tgl(t.date)} · ${t.route}`, amount: t.amount }))} />
        </section>
      )}

      <div className="mt-4">
        {!c ? (
          <PlusLock title="Rekap klaim siap kirim" desc="Rincian per bulan untuk pemilik usaha, tanpa menyusun ulang di Excel." points={["Semua talangan & pinjaman per bulan, lengkap dengan bukti", "Unduh PDF atau kirim lewat WhatsApp", "Belanja dari kas usaha tidak tertagih dua kali"]} />
        ) : (
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <Link href={href(shift(month, -1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Bulan sebelumnya"><ChevronLeft className="h-5 w-5" /></Link>
              <h2 className="font-bold text-heading">Rekap klaim {range.label}</h2>
              {month < thisMonth ? <Link href={href(shift(month, 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Bulan berikutnya"><ChevronRight className="h-5 w-5" /></Link> : <span className="w-9" />}
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              {([["Belum diganti dari bulan sebelumnya", c.opening], ["Talangan (belanja yang Anda bayar)", c.cost], ["Pinjaman ke usaha", c.loan], ...(c.repaid ? [["Sudah diganti", -c.repaid]] : []), ...(c.capital ? [["Dijadikan modal (tidak ditagih)", -c.capital]] : []), ...(c.offset ? [["Dipotong uang usaha yang Anda pegang", -c.offset]] : [])] as [string, number][]).map(([l, v]) => (
                <div key={l} className="flex justify-between gap-3"><dt className="text-muted">{l}</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(v)}</dd></div>
              ))}
            </dl>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
              <b className="text-heading">Total yang perlu dikembalikan</b>
              <b className="text-lg whitespace-nowrap text-brand">{rupiah(c.closing)}</b>
            </div>
            {netLine && (
              <dl className="mt-2 space-y-1.5 px-4 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-muted">Uang {book.name} yang masih Anda pegang</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(netLine.held)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="font-semibold text-heading">{c.closing >= netLine.held ? netLine.label : `Sisa uang ${book.name} di Anda`}</dt><dd className="font-bold whitespace-nowrap text-brand">{rupiah(netLine.value)}</dd></div>
              </dl>
            )}
            {c.rows.length > 0 ? (
              <OwnList {...own} rows={c.rows.map((r): OwnRow => ({ id: r.id, tx: r.tx, now: r.kind === "cost" || r.kind === "loan" ? r.kind : "fixed", title: r.title, sub: `${tgl(r.date)} · ${r.kind === "cost" && r.cat !== "Talangan" ? `Talangan · ${r.cat}` : r.cat}`, proof: r.proof ? safeHref(r.proof) : null, amount: r.amount, minus: isMinus(r.kind) }))} />
            ) : (
              <p className="mt-3 text-sm text-muted">Tidak ada catatan di bulan ini.</p>
            )}
            <p className="mt-3 text-xs text-muted">Belanja yang dibayar dari kas {book.name} bulan ini: {rupiah(c.kasOut)}. Tidak ditambahkan ke klaim, karena uang yang Anda pinjamkan sudah dihitung di atas.</p>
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
