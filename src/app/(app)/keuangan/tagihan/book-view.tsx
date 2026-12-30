import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { NeedSql } from "@/components/shop/need-sql";
import { aiConfigured } from "@/lib/ai";
import { getBookDebts, getBookDebtsDone, getBookTotals, payrollHref } from "@/lib/book-debts-server";
import { daysBetween, dueAmount, isLent, nextDue, type Debt } from "@/lib/debts";
import { BOOK_EMOJI, bookWallet, catList, scopeCats, type Book } from "@/lib/finance";
import { getCustomCats, getPockets } from "@/lib/finance-server";
import { rupiah, todayJakarta } from "@/lib/format";
import { getBizLoans, getBookAdvances, getBookHolds } from "@/lib/networth-server";
import { periodLabel } from "@/lib/payroll";
import { getAccount, getFeatures, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { AddBookDebt, MoveLoans } from "./book-form";
import { DebtRow, type PocketOpt } from "./client";

/** Pilihan dompet di Tagihan & Piutang: Pribadi dan setiap buku yang saya miliki atau kelola. */
export function DebtPills({ books, active }: { books: Book[]; active: string }) {
  if (!books.length) return null;
  const pill = (on: boolean) => `rounded-full border px-3.5 py-2 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand/40"}`;
  return (
    <nav className="mb-4 flex flex-wrap gap-2" aria-label="Pilih dompet">
      <Link href="/keuangan/tagihan" className={pill(!active)}>🙂 Pribadi</Link>
      {books.map((b) => <Link key={b.id} href={`/keuangan/tagihan?b=${b.id}`} className={pill(active === b.id)}>{BOOK_EMOJI[b.kind]} {b.name}</Link>)}
    </nav>
  );
}

/** Karyawan bisnis yang uangnya dicatat di buku ini (untuk kasbon yang dipotong lewat gaji). */
async function staffOf(book: Book, pocketIds: string[]): Promise<{ list: { id: string; name: string }[]; shop: boolean }> {
  if (isDemoMode) return { list: [{ id: "s1", name: "Rina" }], shop: true };
  if (book.kind !== "business" || !book.mine) return { list: [], shop: false };
  const supabase = await createClient();
  const { data: shops } = await supabase.from("shops").select("id, pocket_id").eq("owner_id", book.owner_id);
  const ids = (shops ?? []).filter((s) => s.pocket_id && pocketIds.includes(s.pocket_id as string)).map((s) => s.id as string);
  if (!ids.length) return { list: [], shop: false };
  const { data } = await supabase.from("payroll_staff").select("id, name").in("shop_id", ids).eq("active", true).order("name");
  return { list: (data ?? []) as { id: string; name: string }[], shop: true };
}

const LinkRow = ({ href, emoji, title, sub, hard }: { href: string | null; emoji: string; title: string; sub: string; hard?: boolean }) => {
  const body = (
    <>
      <span className="text-xl">{emoji}</span>
      <span className="min-w-0 flex-1"><b className="block text-heading">{title}</b><span className="text-xs text-muted">{sub}</span></span>
      {href && <ChevronRight className="h-4 w-4 shrink-0 text-muted" />}
    </>
  );
  const cls = "mt-2 flex items-center gap-3 rounded-2xl bg-paper p-3 text-sm";
  if (!href) return <div className={cls}>{body}</div>;
  return hard ? <a href={href} className={`${cls} hover:bg-gold-soft/40`}>{body}</a> : <Link href={href} className={`${cls} hover:bg-gold-soft/40`}>{body}</Link>;
};

export async function BookDebtsPage({ book, books, start }: { book: Book; books: Book[]; start?: { side: "owe" | "lend"; type?: string; staff?: string } }) {
  const today = todayJakarta();
  const [{ list: all, ready }, totals, done, advs, holds, loans, pockets, features, acc, custom] = await Promise.all([
    getBookDebts(), getBookTotals(book.id), getBookDebtsDone(book.id), getBookAdvances(book.id), getBookHolds(book.id), getBizLoans([book.id]), getPockets(), getFeatures(), getAccount(), getCustomCats(),
  ]);
  if (!ready) return <NeedSql n="132" />;
  const own = pockets.filter((p) => p.book_id === book.id);
  const staff = await staffOf(book, own.map((p) => p.id));
  const opts: PocketOpt[] = [
    ...own.map((p) => ({ id: p.id, name: p.name, balance: p.balance })),
    ...pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal").map((p) => ({ id: p.id, name: p.name, balance: p.balance, personal: true })),
  ];
  const by = (a: Debt, b: Debt) => (nextDue(a, today) ?? "9999").localeCompare(nextDue(b, today) ?? "9999");
  const owe = totals.list.filter((d) => !isLent(d)).sort(by);
  const lend = totals.list.filter(isLent).sort(by);
  const loan = loans.get(book.id) ?? 0;
  const advTotal = advs.reduce((n, a) => n + a.left, 0);
  const heldTotal = holds.reduce((n, h) => n + h.left, 0);
  const plus = isDemoMode || book.owner_plus;
  const free = features.find((f) => f.key === "fin_book_debts")?.free_limit ?? 2;
  const mineActive = all.filter((d) => books.find((b) => b.id === d.book_id)?.mine).length;
  const locked = !plus && book.mine && mineActive >= free ? `Paket gratis bisa mencatat ${free} utang atau piutang usaha yang masih berjalan. Dengan Plus, catat semuanya, diingatkan sebelum jatuh tempo, dan tagih pelanggan lewat WhatsApp.` : null;
  const ai = !aiConfigured() ? "off" : acc.tier === "pro" || isAdmin(acc.role) ? "on" : "upsell";
  const soon = [...owe, ...lend].filter((d) => { const x = nextDue(d, today); return x && daysBetween(today, x) <= 7; });
  const row = (d: Debt) => <DebtRow key={d.id} d={d} today={today} pockets={opts} myName={book.name} waLocked={!plus} />;

  return (
    <>
      <Link href={`/keuangan?b=${book.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Keuangan</Link>
      <PageHeader eyebrow={book.name} title="Tagihan & Piutang" desc="Yang harus dibayar dan yang harus diterima. Belanja, pesanan, dan gaji dari Bisnisku masuk ke sini sendiri." />
      <DebtPills books={books} active={book.id} />

      <section className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">🧾 Harus dibayar</p>
          <p className="mt-1 text-lg tracking-tight sm:text-xl font-bold text-danger">{rupiah(totals.owe + totals.payroll + loan + advTotal)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">🤲 Harus diterima</p>
          <p className="mt-1 text-lg tracking-tight sm:text-xl font-bold text-success">{rupiah(totals.lend + heldTotal)}</p>
        </div>
      </section>

      {soon.length > 0 && (
        <section className="mt-3 rounded-2xl border border-gold bg-gold-soft/40 p-4">
          <p className="text-sm font-bold text-heading">⏰ Jatuh tempo 7 hari ke depan</p>
          <ul className="mt-1.5 space-y-1 text-sm">
            {soon.map((d) => (
              <li key={d.id} className="flex justify-between gap-3">
                <span className="truncate text-ink">{isLent(d) ? "🤲" : "🧾"} {d.name}</span>
                <span className="shrink-0 font-semibold text-heading">{rupiah(dueAmount(d))}</span>
              </li>
            ))}
          </ul>
          {!plus && <p className="mt-2 text-xs text-muted">Dengan <Link href="/paket" className="font-semibold text-brand">Plus</Link>, Anda diingatkan lewat HP sejak 3 hari sebelumnya.</p>}
        </section>
      )}

      <div id="tambah" className="mt-4 scroll-mt-24">
        <AddBookDebt
          key={start ? `${start.side}-${start.type ?? ""}-${start.staff ?? ""}` : "x"}
          book={{ id: book.id, name: book.name, kind: book.kind }}
          pockets={opts}
          staff={staff.list}
          cats={catList(bookWallet(book.kind), "out", book.kind, scopeCats(custom, book.id)).filter((c) => !["lewat", "bayar_pinjaman", "modal_kembali", "gaji_karyawan"].includes(c.key) || (c.key === "gaji_karyawan" && !staff.shop))}
          locked={locked}
          start={start}
          ai={ai}
          gajiHref={staff.shop ? "/bisnis/gaji" : null}
        />
      </div>

      <section className="card mt-4 p-5">
        <h2 className="font-bold text-heading">🧾 Harus dibayar</h2>
        {totals.pay.map((p) => (
          <LinkRow key={p.run_id} href={book.mine ? payrollHref(p) : null} hard emoji="👷" title={`Gaji ${periodLabel(p.period)} ${rupiah(p.total)}`} sub={`${p.people} karyawan, belum dibayar${p.due_date ? ` · gajian ${new Date(p.due_date + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" })}` : ""}`} />
        ))}
        {owe.length > 0 && <ul className="mt-1 divide-y divide-line">{owe.map(row)}</ul>}
        {loan > 0 && (
          <div className="mt-2 rounded-2xl bg-paper p-3 text-sm">
            <b className="block text-heading">🏦 Pinjaman usaha {rupiah(loan)}</b>
            <span className="text-xs text-muted">Dari catatan &quot;Pinjaman usaha&quot; di Catat. Saldo kantong tidak berubah saat dipindahkan.</span>
            <MoveLoans book={book.id} />
          </div>
        )}
        {advs.map((a) => (
          <LinkRow key={a.user_id} href={`/keuangan/klaim?b=${book.id}`} emoji="🤝" title={`${a.me ? "Uang pribadi Anda" : `Uang pribadi ${a.name}`} ${rupiah(a.left)}`} sub={`${[a.talangan ? "Talangan" : "", a.pinjaman ? "pinjaman" : ""].filter(Boolean).join(" & ")}, dikembalikan lewat Uang saya`} />
        ))}
        {owe.length + totals.pay.length + advs.length === 0 && loan === 0 && <p className="mt-2 text-sm text-muted">Tidak ada yang harus dibayar. Beli barang tapi bayarnya nanti? Catat di sini supaya tidak lupa.</p>}
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-bold text-heading">🤲 Harus diterima</h2>
        {lend.length > 0 && <ul className="mt-1 divide-y divide-line">{lend.map(row)}</ul>}
        {holds.map((h) => (
          <LinkRow key={h.user_id} href={`/keuangan/klaim?b=${book.id}`} emoji="📲" title={`Di kantong pribadi ${h.name} ${rupiah(h.left)}`} sub="Uang buku ini yang belum disetor" />
        ))}
        {lend.length + holds.length === 0 && <p className="mt-2 text-sm text-muted">Tidak ada yang harus diterima. Pelanggan bayar nanti atau baru DP? Pilih &quot;Bayar nanti&quot; di Kasir, atau catat di sini.</p>}
      </section>

      {done.length > 0 && (
        <details className="card mt-4 px-5 py-1">
          <summary className="cursor-pointer py-3 text-sm font-bold text-heading">✅ Sudah lunas ({done.length})</summary>
          <ul className="divide-y divide-line pb-2 text-sm">
            {done.map((d) => (
              <li key={d.id} className="flex justify-between gap-3 py-2"><span className="truncate text-ink">{isLent(d) ? "🤲" : "🧾"} {d.name}</span><span className="shrink-0 font-semibold text-muted">{rupiah(d.principal ?? 0)}</span></li>
            ))}
          </ul>
        </details>
      )}

      <details className="card mt-4 p-5 text-sm">
        <summary className="cursor-pointer font-bold text-heading">Cara kerjanya</summary>
        <ul className="mt-2 space-y-2 text-muted">
          <li>💸 <b className="text-heading">Biaya dihitung sekali</b>, yaitu saat Anda menekan Bayar. Jadi jangan catat lagi di Catat.</li>
          <li>🧺 <b className="text-heading">Belanja stok atau bahan</b> dengan pilihan Bayar nanti langsung masuk ke sini, dan stoknya sudah bertambah.</li>
          <li>🧍 <b className="text-heading">Pesanan Bayar nanti atau DP</b> di Kasir masuk ke Harus diterima, lalu lunas saat Anda menerima sisanya.</li>
          <li>👷 <b className="text-heading">Kasbon karyawan</b> bisa dipotong saat gajian, sisanya berkurang sendiri.</li>
          <li>🔔 <b className="text-heading">Diingatkan bertahap</b> (Plus): 3 hari dan 1 hari sebelumnya, di hari H, dan setelah lewat.</li>
        </ul>
      </details>
      <div className="h-16 lg:hidden" />
    </>
  );
}
