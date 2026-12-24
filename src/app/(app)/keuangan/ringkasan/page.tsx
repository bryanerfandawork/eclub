import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { getBookSummary, type Rec } from "@/lib/book-summary-server";
import { getScopes, periodRange } from "@/lib/finance-report";
import { rupiah, todayJakarta } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";

export const metadata = { title: "Ringkasan buku" };

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const real = (d?: string) => !!d && DAY.test(d) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
const tgl = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shiftDay = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
function shiftMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

const PERIODS = [["bulan", "Bulan ini"], ["lalu", "Bulan lalu"], ["3bln", "3 bulan"], ["tahun", "Tahun ini"], ["semua", "Semua"]] as const;
const MAX = 50;

function Records({ rows, signed = false }: { rows: Rec[]; signed?: boolean }) {
  if (!rows.length) return <p className="py-2 text-sm text-muted">Belum ada catatan.</p>;
  return (
    <ul className="divide-y divide-line">
      {rows.slice(0, MAX).map((r) => (
        <li key={r.id} className="flex items-start justify-between gap-3 py-2 text-sm">
          <span className="min-w-0"><span className="block break-words text-heading">{r.title}</span><span className="block text-xs text-muted">{tgl(r.date)}</span></span>
          <span className={`font-semibold whitespace-nowrap ${signed && r.amount < 0 ? "text-danger" : "text-heading"}`}>{signed ? (r.amount < 0 ? "−" : "+") : ""}{rupiah(Math.abs(r.amount))}</span>
        </li>
      ))}
      {rows.length > MAX && <li className="py-2 text-xs text-muted">{MAX} catatan terbaru ditampilkan dari {rows.length}.</li>}
    </ul>
  );
}

/** Satu angka yang bisa diketuk untuk melihat catatannya. */
function Fold({ title, sub, value, tone = "text-heading", children }: { title: string; sub?: string; value: number; tone?: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line last:border-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-heading">{title}</span>{sub && <span className="block text-xs text-muted">{sub}</span>}</span>
        <b className={`whitespace-nowrap ${tone}`}>{rupiah(value)}</b>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180 print:hidden" />
      </summary>
      <div className="mb-3 rounded-2xl bg-paper px-4 py-2">{children}</div>
    </details>
  );
}

function Section({ emoji, title, total, hint, children }: { emoji: string; title: string; total: number; hint: string; children: React.ReactNode }) {
  return (
    <section className="card mt-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold text-heading">{emoji} {title}</h2>
        <b className="whitespace-nowrap text-heading">{rupiah(total)}</b>
      </div>
      <p className="mt-0.5 text-xs text-muted">{hint}</p>
      <div className="mt-2">{children}</div>
    </section>
  );
}

export default async function RingkasanPage({ searchParams }: { searchParams: Promise<{ b?: string; p?: string; dari?: string; sampai?: string }> }) {
  const sp = await searchParams;
  const [scopes, acc] = await Promise.all([getScopes(), getAccount()]);
  const books = scopes.filter((s) => s.key);
  const book = books.find((b) => b.key === sp.b) ?? books.find((b) => b.business) ?? books[0];
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const header = <PageHeader eyebrow="Keuangan" title="Ringkasan buku" desc="Uang masuk, uang keluar, saldo, modal, utang, dan piutang dalam satu halaman." action={plus && book ? <PrintButton /> : undefined} />;
  if (!book)
    return (
      <>
        {header}
        <section className="card p-5 text-sm text-muted">
          Belum ada buku usaha, keluarga, atau kas bersama yang Anda kelola. <Link href="/keuangan/buku" className="font-semibold text-brand">Buat buku ›</Link>
        </section>
      </>
    );

  const today = todayJakarta();
  const month = today.slice(0, 7);
  // Gratis: bulan ini. Periode lain khusus Plus & Pro AI.
  const custom = plus && real(sp.dari) && real(sp.sampai) && sp.dari! <= sp.sampai!;
  const p = custom ? "" : plus && PERIODS.some(([k]) => k === sp.p) ? sp.p! : "bulan";
  const end = periodRange(month).to;
  const range = custom
    ? { from: sp.dari!, to: shiftDay(sp.sampai!, 1), label: `${tgl(sp.dari!)} – ${tgl(sp.sampai!)}` }
    : p === "lalu" ? periodRange(shiftMonth(month, -1))
    : p === "3bln" ? { from: `${shiftMonth(month, -2)}-01`, to: end, label: "3 bulan terakhir" }
    : p === "tahun" ? periodRange(month.slice(0, 4))
    : p === "semua" ? { from: "2000-01-01", to: end, label: "Semua waktu" }
    : periodRange(month);
  const s = await getBookSummary(book, range.from, range.to);
  const debtTotal = s.debts.reduce((n, d) => n + d.left, 0);
  const claimTotal = s.claims.reduce((n, d) => n + d.left, 0);
  const asOf = range.to > today ? "hari ini" : tgl(shiftDay(range.to, -1));
  const href = (q: { b?: string; p?: string }) => `/keuangan/ringkasan?b=${q.b ?? book.key}&p=${q.p ?? (p || "bulan")}`;
  const pill = (on: boolean) => `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:bg-paper"}`;
  const lock = (
    <Link href="/fitur-plus" className="mt-1 block rounded-2xl bg-gold-soft/50 p-3 text-xs text-heading print:hidden">
      🔒 Rincian per orang dan catatannya tersedia di <b>EClub Plus</b>. <span className="font-semibold text-brand">Lihat ›</span>
    </Link>
  );

  return (
    <>
      <Link href={`/keuangan?b=${book.key}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading print:hidden">
        <ArrowLeft className="h-4 w-4" /> {book.label}
      </Link>
      {header}

      {books.length > 1 && (
        <div className="mb-3 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 print:hidden">
          {books.map((b) => <Link key={b.key} href={href({ b: b.key })} className={pill(b.key === book.key)}>{b.emoji} {b.label}</Link>)}
        </div>
      )}
      <div className="mb-4 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 print:hidden">
        {PERIODS.map(([k, l]) => <Link key={k} href={plus || k === "bulan" ? href({ p: k }) : "/fitur-plus"} className={pill(p === k)}>{l}{!plus && k !== "bulan" && " 🔒"}</Link>)}
      </div>
      {plus && (
        <details className="mb-4 text-sm print:hidden" open={custom}>
          <summary className="cursor-pointer text-xs font-semibold text-brand">Pilih tanggal sendiri</summary>
          <form className="mt-2 flex flex-wrap items-end gap-2">
            <input type="hidden" name="b" value={book.key} />
            <label className="flex-1 text-xs text-muted">Dari<input type="date" name="dari" required max={today} defaultValue={custom ? sp.dari : `${month}-01`} className="input mt-1" /></label>
            <label className="flex-1 text-xs text-muted">Sampai<input type="date" name="sampai" required max={today} defaultValue={custom ? sp.sampai : today} className="input mt-1" /></label>
            <button type="submit" className="btn-ghost py-2.5">Lihat</button>
          </form>
        </details>
      )}

      <section className="rounded-3xl bg-brand p-5 text-white shadow-lift">
        <p className="text-xs font-semibold text-gold">{book.emoji} {book.label} · {range.label}</p>
        <p className="mt-3 text-xs text-white/70">Saldo per {asOf}</p>
        <p className="text-3xl font-bold">{rupiah(s.cf.closing)}</p>
        {!!s.cf.closingTracked && <p className="mt-0.5 text-xs text-white/70">Termasuk {rupiah(s.cf.closingTracked)} di kantong yang hanya dicatat.</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/10 p-3"><p className="text-xs text-white/70">⬆️ Uang masuk</p><p className="mt-0.5 font-bold">{rupiah(s.in.total)}</p></div>
          <div className="rounded-2xl bg-white/10 p-3"><p className="text-xs text-white/70">⬇️ Uang keluar</p><p className="mt-0.5 font-bold">{rupiah(s.out.total)}</p></div>
        </div>
      </section>

      <section className="card mt-4 px-5 py-2">
        <Fold title="⬆️ Uang masuk" sub={`${s.in.rows.length} catatan`} value={s.in.total} tone="text-success">
          {s.in.cats.map((c) => <p key={c.label} className="flex justify-between gap-3 py-1 text-xs text-muted"><span>{c.label}</span><span>{rupiah(c.amount)}</span></p>)}
          <Records rows={s.in.rows} />
        </Fold>
        <Fold title="⬇️ Uang keluar" sub={`${s.out.rows.length} catatan`} value={s.out.total} tone="text-brand">
          {s.out.cats.map((c) => <p key={c.label} className="flex justify-between gap-3 py-1 text-xs text-muted"><span>{c.label}</span><span>{rupiah(c.amount)}</span></p>)}
          <Records rows={s.out.rows} />
        </Fold>
        {s.other.lines.length > 0 && (
          <Fold title="🔁 Bukan pemasukan / pengeluaran" sub="Modal, pinjaman, talangan, dan pindah dana" value={s.other.total}>
            {s.other.lines.map((c) => <p key={c.label} className="flex justify-between gap-3 py-1.5 text-sm"><span className="text-muted">{c.label}</span><span className="font-semibold text-heading">{rupiah(c.amount)}</span></p>)}
          </Fold>
        )}
        <div className="flex justify-between gap-3 py-3 text-sm"><span className="text-muted">Saldo awal periode</span><b className="text-heading">{rupiah(s.cf.opening)}</b></div>
        {s.pl && (
          <Link href={`/keuangan/laba-rugi?b=${book.key}`} className="flex justify-between gap-3 border-t border-line py-3 text-sm">
            <span className="text-muted">📊 Laba bersih periode ini</span><b className={s.pl.net < 0 ? "text-danger" : "text-success"}>{rupiah(s.pl.net)}</b>
          </Link>
        )}
      </section>

      {s.capital && (
        <Section emoji="🌱" title="Modal" total={s.capital.total} hint={`Uang yang disetor dan tidak ditagih, posisi ${asOf}.`}>
          {!s.capital.byPerson.length ? <p className="py-2 text-sm text-muted">Belum ada modal tercatat.</p> : plus ? s.capital.byPerson.map((c) => (
            <Fold key={c.key} title={`Modal ${c.name}`} value={c.amount}>
              <Records signed rows={s.capital!.rows.filter((r) => r.key === c.key).map((r) => ({ id: r.id, date: r.date, title: r.note || (r.kind === "out" ? "Modal dikembalikan" : r.kind === "from_debt" ? "Talangan/pinjaman dijadikan modal" : "Modal masuk"), amount: r.kind === "out" ? -r.amount : r.amount }))} />
            </Fold>
          )) : lock}
          <Link href={`/keuangan/klaim?b=${book.key}#modal`} className="mt-1 inline-block text-xs font-semibold text-brand print:hidden">Catatan modal & kembalikan modal ›</Link>
        </Section>
      )}

      {([["🤝", "Utang", debtTotal, s.debts, `Yang harus dibayar ${book.label}, posisi ${asOf}.`, "Tidak ada utang.", "Utang ke"], ["🤲", "Piutang", claimTotal, s.claims, `Uang ${book.label} yang masih dipegang orang, posisi ${asOf}.`, "Tidak ada piutang.", "Piutang ke"]] as const).map(([emoji, title, total, list, hint, empty, pre]) => (
        <Section key={title} emoji={emoji} title={title} total={total} hint={hint}>
          {!list.length ? <p className="py-2 text-sm text-muted">{empty}</p> : plus ? list.map((d) => (
            <Fold key={d.key} title={`${pre} ${d.name}`} sub={d.sub} value={d.left}><Records signed rows={d.rows} /></Fold>
          )) : lock}
          {title === "Utang" && list.some((d) => d.me) && <Link href={`/keuangan/klaim?b=${book.key}`} className="mt-1 inline-block text-xs font-semibold text-brand print:hidden">Uang saya di sini & kembalikan ›</Link>}
          {title === "Piutang" && list.some((d) => d.me) && <Link href="/keuangan/kekayaan" className="mt-1 inline-block text-xs font-semibold text-brand print:hidden">Setor uang yang saya pegang ›</Link>}
        </Section>
      ))}

      <p className="mt-4 px-1 text-xs text-muted">Uang masuk dan keluar dihitung selama periode yang dipilih. Saldo, modal, utang, dan piutang adalah posisi di akhir periode.{plus && <> Butuh Excel atau laporan resmi? <Link href={`/keuangan/laporan?b=${book.key}`} className="font-semibold text-brand print:hidden">Buka Laporan ›</Link></>}</p>
    </>
  );
}
