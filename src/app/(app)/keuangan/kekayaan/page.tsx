import { Info } from "@/components/info";
import { pocketName } from "@/lib/pockets";
import { Suspense } from "react";
import Link from "next/link";
import { NetWorthTrend } from "@/components/finance/networth-trend";
import { ArrowLeft, BookOpen, ChevronRight, FileSpreadsheet, GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { getBooks, getPockets } from "@/lib/finance-server";
import { getAdvanceParts, getAssets, getCapital, getHolds, getNetWorth } from "@/lib/networth-server";
import { BOOK_EMOJI } from "@/lib/finance";
import { partsText } from "@/lib/advance-split";
import { GROUP_LABEL, groupOf, nowValue, paperGain, type AssetGroup } from "@/lib/networth";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { listArticles } from "@/lib/articles";
import { listCourses } from "@/lib/lms";
import { rupiah } from "@/lib/format";
import { AddAsset, AdvanceActions, AssetRow, HoldActions } from "./client";

export const metadata = { title: "Kekayaan Bersih" };

const LEARN = /invest|saham|emas|reksa|deposito|aset|pasif|passive|spread|kekayaan|dividen/i;

export default async function KekayaanPage() {
  const [nw, { assets, ready, live }, adv, capital, held, pockets, books, acc, limit, articles, courses] = await Promise.all([
    getNetWorth(),
    getAssets(),
    getAdvanceParts(),
    getCapital(),
    getHolds(),
    getPockets(),
    getBooks(),
    getAccount(),
    getLimit("fin_assets"),
    listArticles().catch(() => []),
    listCourses().catch(() => []),
  ]);
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const personal = pockets.filter((p) => !p.book_id && p.own !== false).map((p) => ({ id: p.id, name: p.name, balance: p.balance }));
  const owned = assets.filter((a) => a.side === "asset" && a.kind !== "receivable");
  const locked = limit !== null && owned.length >= limit ? (limit === 0 ? "Catat aset & investasi (emas, deposito, saham, reksa dana, kripto, kendaraan) khusus member Plus, lengkap dengan harga terkini otomatis. Saldo kantong Anda tetap dihitung di kekayaan bersih." : `Paket gratis bisa mencatat ${limit} aset/investasi. Dengan Plus, catat semuanya dan lihat harga emas, saham, dan kripto terkini otomatis.`) : null;
  const gain = assets.reduce((n, a) => n + paperGain(a), 0);
  const learnArticles = articles.filter((a) => LEARN.test(`${a.title} ${a.category ?? ""} ${a.excerpt ?? ""}`) || a.sef_step === "investation").slice(0, 4);
  const learnCourses = courses.filter((c) => LEARN.test(`${c.title} ${c.summary ?? ""} ${c.category ?? ""}`) || c.sef_step === "investation").slice(0, 3);

  const parts: { label: string; value: number; emoji: string; tone?: string; hint?: string }[] = [
    { label: "Uang di kantong pribadi", value: nw.cash, emoji: "👛" },
    { label: "Talangan (dipakai usaha)", value: nw.talangan, emoji: "🤝", hint: "Belanja usaha yang Anda bayar pakai uang pribadi dan belum dikembalikan." },
    ...(nw.pinjaman > 0 ? [{ label: "Pinjaman ke usaha", value: nw.pinjaman, emoji: "🏦", hint: "Uang pribadi yang masuk ke kas usaha dan harus dikembalikan." }] : []),
    ...(nw.capitalPaid > 0 ? [{ label: "Modal saya di usaha", value: nw.capital, emoji: "🌱", hint: nw.capital < nw.capitalPaid ? `Tercatat disetor ${rupiah(nw.capitalPaid)}. Yang dihitung hanya uang yang masih ada, karena sebagian sudah dibelanjakan atau diambil.` : "Sebesar uang yang Anda setor, dikurangi yang sudah dikembalikan." }] : []),
    ...(nw.projectDue > 0 ? [{ label: "Piutang project (belum dibayar klien)", value: nw.projectDue, emoji: "📁", hint: "Sisa nilai project yang belum dibayar. Rinciannya di Keuangan › Project." }] : []),
    ...(nw.lent > 0 ? [{ label: "Piutang ke orang lain", value: nw.lent, emoji: "🤲", hint: "Uang Anda yang sedang dipinjam orang. Rinciannya di Tagihan & Piutang." }] : []),
    { label: "Investasi", value: nw.invest, emoji: "📈" },
    { label: "Aset lain", value: nw.other, emoji: "🏠" },
    { label: "Utang & tagihan", value: -nw.debt, emoji: "💳", tone: "text-danger" },
    ...(nw.held > 0 ? [{ label: "Uang usaha di kantong pribadi", value: -nw.held, emoji: "📲", tone: "text-danger", hint: "Pemasukan usaha yang diterima di rekening pribadi dan belum disetor. Sudah ikut di saldo kantong, jadi dikurangkan di sini." }] : []),
    ...(nw.pass > 0 ? [{ label: "Uang lewat (milik orang lain)", value: -nw.pass, emoji: "📨", tone: "text-danger", hint: "Uang orang lain yang masih di rekening Anda dan belum diteruskan. Sudah ikut di saldo kantong, jadi dikurangkan di sini." }] : []),
  ];
  const maxPart = Math.max(1, ...parts.map((p) => Math.abs(p.value)));

  return (
    <>
      <Link href="/keuangan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader eyebrow="Keuangan" title="Kekayaan bersih" desc="Semua yang Anda miliki dikurangi semua utang. Ini angka yang sebenarnya, bukan hanya saldo kantong." />

      <section className="relative overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-lift">
        <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-gold/25 blur-2xl" />
        <p className="text-xs font-semibold text-gold">Kekayaan bersih pribadi</p>
        <p className={`mt-1 text-4xl font-bold tracking-tight ${nw.net < 0 ? "text-gold" : ""}`}>{rupiah(nw.net)}</p>
        {nw.investCost > 0 && (
          <p className="mt-2 text-sm text-white/80">
            Investasi Anda {gain >= 0 ? "untung" : "rugi"} <b className={gain >= 0 ? "text-gold" : ""}>{rupiah(Math.abs(gain))}</b> di atas kertas (belum dijual).
          </p>
        )}
        {nw.bizCash !== 0 && <p className="mt-1 text-xs text-white/60">Digabung kas usaha milik Anda: {rupiah(nw.total)} (modal, talangan, dan pinjaman Anda di sana tidak dihitung dua kali)</p>}
      </section>
      <Suspense fallback={null}>
        <NetWorthTrend />
      </Suspense>

      <section className="card mt-4 p-5">
        <ul className="space-y-3">
          {parts.map((p) => (
            <li key={p.label}>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <span className="text-lg">{p.emoji}</span> {p.label}
                </span>
                <span className={`font-semibold ${p.tone ?? "text-heading"}`}>{rupiah(p.value)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                <div className={`h-full rounded-full ${p.value < 0 ? "bg-danger/70" : "bg-gold"}`} style={{ width: `${(Math.abs(p.value) / maxPart) * 100}%` }} />
              </div>
              {p.hint && p.value !== 0 && <p className="mt-0.5 text-[11px] text-muted">{p.hint}</p>}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between border-t border-dashed border-line pt-3">
          <span className="font-bold text-heading">Kekayaan bersih</span>
          <span className={`text-lg font-bold ${nw.net < 0 ? "text-danger" : "text-success"}`}>{rupiah(nw.net)}</span>
        </div>
      </section>

      {adv.size > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="font-bold text-heading">🤝 Talangan & pinjaman untuk usaha, keluarga & kas<Info>Belanja yang Anda bayar dan uang yang Anda pinjamkan. Buku tersebut berutang ke Anda sebesar ini.</Info></h2>
          <ul className="mt-3 space-y-4">
            {[...adv.entries()].map(([bookId, p]) => {
              const left = p.left;
              const b = books.find((x) => x.id === bookId);
              const biz = pockets.filter((x) => x.book_id === bookId).map((p) => ({ id: p.id, name: pocketName(p), balance: p.balance }));
              return (
                <li key={bookId} className="rounded-2xl bg-paper p-3.5">
                  <div className="flex items-center justify-between text-sm">
                    <Link href={`/keuangan?b=${bookId}`} className="font-semibold text-heading hover:text-brand">{BOOK_EMOJI[b?.kind ?? "business"]} {b?.name ?? "Usaha"}</Link>
                    <span className="font-bold text-heading">{rupiah(left)}</span>
                  </div>
                  <p className="text-xs text-muted">{partsText(p, rupiah)}</p>
                  <Link href={`/keuangan/klaim?b=${bookId}`} className="text-xs font-semibold text-brand">Rincian & rekap klaim ›</Link>
                  {b && b.role !== "recorder" && biz.length > 0 && <AdvanceActions bookId={bookId} left={left} bizPockets={biz} personal={personal} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {capital.size > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="font-bold text-heading">🌱 Modal saya di usaha<Info>Uang yang Anda setor sebagai modal. Bisa dikembalikan sebagian atau semua.</Info></h2>
          <ul className="mt-3 space-y-2">
            {[...capital.entries()].map(([bookId, amount]) => (
              <li key={bookId}>
                <Link href={`/keuangan/klaim?b=${bookId}#modal`} className="flex items-center justify-between gap-3 rounded-2xl bg-paper p-3.5 text-sm hover:bg-gold-soft/40">
                  <span className="min-w-0 font-semibold text-heading">🏪 {books.find((x) => x.id === bookId)?.name ?? "Usaha"}<span className="block text-xs font-semibold text-brand">Lihat catatan modal ›</span></span>
                  <b className="whitespace-nowrap text-heading">{rupiah(amount)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {held.size > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="font-bold text-heading">📲 Uang usaha di kantong pribadi<Info>Pemasukan buku usaha/keluarga yang diterima di rekening atau uang tunai pribadi Anda. Uangnya milik buku tersebut sampai disetor.</Info></h2>
          <ul className="mt-3 space-y-4">
            {[...held.entries()].map(([bookId, left]) => {
              const b = books.find((x) => x.id === bookId);
              const biz = pockets.filter((p) => p.book_id === bookId).map((p) => ({ id: p.id, name: pocketName(p), balance: p.balance }));
              return (
                <li key={bookId} className="rounded-2xl bg-paper p-3.5">
                  <div className="flex items-center justify-between text-sm">
                    <Link href={`/keuangan?b=${bookId}`} className="font-semibold text-heading hover:text-brand">{BOOK_EMOJI[b?.kind ?? "business"]} {b?.name ?? "Usaha"}</Link>
                    <span className="font-bold text-heading">{rupiah(left)}</span>
                  </div>
                  {b && b.role !== "recorder" && biz.length > 0 && <HoldActions bookId={bookId} left={left} bizPockets={biz} personal={personal} owner={b.role === "owner"} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!ready ? (
        <section className="card mt-4 p-5 text-sm text-muted">Daftar aset & investasi aktif setelah pembaruan database (SQL 032) dijalankan.</section>
      ) : (
        <>
          {(nw.debt > 0 || nw.lent > 0) && (
            <Link href="/keuangan/tagihan" className="card mt-4 flex items-center gap-3 p-4 hover:border-gold">
              <span className="text-2xl">🧾</span>
              <span className="flex-1 text-sm">
                <b className="block text-heading">Tagihan & Piutang</b>
                <span className="text-xs text-muted">
                  {nw.debt > 0 && `Sisa tagihan ${rupiah(nw.debt)}`}
                  {nw.debt > 0 && nw.lent > 0 && " · "}
                  {nw.lent > 0 && `Piutang ${rupiah(nw.lent)}`} · bayar, terima pembayaran & pengingat jatuh tempo
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted" />
            </Link>
          )}
          {(["invest", "asset"] as AssetGroup[]).map((g) => {
            const list = assets.filter((a) => groupOf(a) === g && a.kind !== "receivable");
            if (!list.length) return null;
            return (
              <section key={g} className="card mt-4 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-heading">{GROUP_LABEL[g]}</h2>
                  <span className="text-sm font-bold text-heading">{rupiah(list.reduce((n, a) => n + nowValue(a), 0))}</span>
                </div>
                {g === "invest" && !live && list.some((a) => a.kind === "gold" || a.kind === "stock" || a.kind === "crypto") && (
                  <Link href="/paket" className="mt-2 block rounded-xl bg-gold-soft/60 px-3 py-2 text-xs text-heading">
                    🔒 Member <b>Plus</b> melihat harga emas, saham, dan kripto terkini otomatis setiap membuka aplikasi, jadi langsung tahu sedang untung atau rugi.
                  </Link>
                )}
                <ul className="mt-1 divide-y divide-line">
                  {list.map((a) => (
                    <AssetRow key={a.id} a={a} pockets={personal} />
                  ))}
                </ul>
              </section>
            );
          })}
          <div className="mt-4">
            <AddAsset pockets={personal} locked={locked} plus={plus} />
          </div>
        </>
      )}

      <details className="card mt-4 p-5 text-sm">
        <summary className="cursor-pointer font-bold text-heading">Cara kerjanya</summary>
        <ul className="mt-2 space-y-2 text-muted">
          <li>📥 <b className="text-heading">Beli investasi bukan pengeluaran.</b> Uang tunai berkurang, investasi bertambah, jadi kekayaan Anda tetap sama.</li>
          <li>📊 <b className="text-heading">Nilai naik-turun</b> hanya untung/rugi di atas kertas sampai benar-benar dijual.</li>
          <li>💰 <b className="text-heading">Bunga, dividen, atau untung saat dijual</b> dicatat sebagai penghasilan pasif (tahap Spread Up).</li>
          <li>🤝 <b className="text-heading">Biaya usaha yang dibayar pakai uang pribadi</b> (talangan) dan uang yang Anda pinjamkan ke kas usaha menjadi piutang Anda sampai dikembalikan atau dijadikan modal.</li>
          <li>🌱 <b className="text-heading">Modal ke usaha bukan pengeluaran.</b> Uang di kantong berkurang, modal Anda bertambah, jadi kekayaan tetap sama. Di usaha sendiri, modal dihitung sebesar uang yang masih ada.</li>
        </ul>
      </details>

      {(learnArticles.length > 0 || learnCourses.length > 0) && (
        <section className="card mt-4 p-5">
          <h2 className="font-bold text-heading">Belajar mengembangkan aset</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {learnCourses.map((c) => (
              <li key={c.id}>
                <Link href={`/learn/${c.slug}`} className="flex items-center gap-2 py-2.5 text-ink hover:text-brand">
                  <GraduationCap className="h-4 w-4 shrink-0 text-brand" /> {c.title}
                </Link>
              </li>
            ))}
            {learnArticles.map((a) => (
              <li key={a.id}>
                <Link href={`/artikel/${a.slug}`} className="flex items-center gap-2 py-2.5 text-ink hover:text-brand">
                  <BookOpen className="h-4 w-4 shrink-0 text-brand" /> {a.title}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/learn" className="mt-2 inline-block text-xs font-semibold text-brand">Lihat semua kelas & artikel →</Link>
        </section>
      )}

      <Link href="/keuangan/laporan" className="card mt-4 flex items-center gap-3 p-4 hover:border-gold">
        <FileSpreadsheet className="h-6 w-6 text-brand" />
        <span className="flex-1 text-sm">
          <b className="block text-heading">Unduh laporan keuangan</b>
        </span>
      </Link>
      <div className="h-16 lg:hidden" />
    </>
  );
}
