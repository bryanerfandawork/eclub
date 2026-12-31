import { Info } from "@/components/info";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Crown, Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { getReminders } from "@/lib/reminder-server";
import { monthlyCost } from "@/lib/reminder";
import { PrintButton } from "@/components/print-button";
import { catInfo } from "@/lib/finance";
import { buildReport, cashFlow, periodRange, pl, type Line } from "@/lib/finance-report";
import { getAssets, getNetWorth } from "@/lib/networth-server";
import { getBalance } from "@/lib/finance-balance";
import { comparePl, compareStory } from "@/lib/finance-compare";
import { onePage, storyWords } from "@/lib/finance-onepage";
import { buildStory } from "@/lib/finance-story";
import { StoryCard } from "@/components/finance/story-card";
import { ReportAi } from "@/components/finance/report-ai";
import { aiConfigured } from "@/lib/ai";
import { rupiah, todayJakarta } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";
import { getCustomCats, getPockets } from "@/lib/finance-server";
import { FileText } from "lucide-react";

import { warm } from "@/lib/warm";

export const metadata = { title: "Laporan Keuangan" };

function shift(p: string, d: number) {
  if (/^\d{4}$/.test(p)) return String(Number(p) + d);
  const [y, m] = p.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}

function Row({ label, value, bold, sub, tone }: { label: string; value: number; bold?: boolean; sub?: boolean; tone?: string }) {
  return (
    <div className={`flex items-center justify-between gap-3 py-1.5 ${sub ? "pl-4 text-sm text-muted" : ""} ${bold ? "font-bold text-heading" : ""}`}>
      <span>{label}</span>
      <span className={`whitespace-nowrap ${tone ?? ""}`}>{rupiah(value)}</span>
    </div>
  );
}
const Lines = ({ list }: { list: Line[] }) => (list.length ? <>{list.map((l, i) => <Row key={i} label={l.label} value={l.amount} sub />)}</> : <p className="py-1 pl-4 text-sm text-muted">Tidak ada</p>);

export default async function LaporanPage({ searchParams }: { searchParams: Promise<{ m?: string; b?: string }> }) {
  const sp = await searchParams;
  const thisMonth = todayJakarta().slice(0, 7);
  const thisYear = thisMonth.slice(0, 4);
  const period = /^\d{4}-\d{2}$/.test(sp.m ?? "") && sp.m! <= thisMonth ? sp.m! : /^\d{4}$/.test(sp.m ?? "") && sp.m! <= thisYear ? sp.m! : thisMonth;
  const yearly = period.length === 4;
  warm(() => getCustomCats(), () => getPockets(), () => getReminders());
  if (!sp.b) warm(() => getNetWorth(), () => getAssets());
  const acc = await getAccount();
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const { report: r, scopes } = await buildReport(sp.b ?? "", period);
  const personal = r.scope.key === "";
  const routine = personal ? monthlyCost((await getReminders()).list.filter((x) => !x.is_business)) : 0;
  const q = (o: { m?: string; b?: string }) => {
    const m = o.m ?? period;
    const b = o.b ?? r.scope.key;
    const qs = [m !== thisMonth ? `m=${m}` : "", b ? `b=${b}` : ""].filter(Boolean).join("&");
    return `/keuangan/laporan${qs ? `?${qs}` : ""}`;
  };
  const next = shift(period, 1);
  const canNext = yearly ? next <= thisYear : next <= thisMonth;
  const userCats = await getCustomCats();
  const scopePockets = (await getPockets()).filter((p) => r.scope.ids.includes(p.id));
  const words = storyWords(r.scope);
  // Laporan 1 halaman: Gratis untuk Pribadi bulan berjalan. Selain itu bagian dari Plus.
  const open = plus || (personal && period === thisMonth);
  const [one, bal, prev] = await Promise.all([onePage(r.scope, r.cf, periodRange(period).to), getBalance(r.scope), plus ? cashFlow(r.scope, shift(period, -1)) : null]);
  const rows = !prev ? [] : r.pl ? comparePl(r.pl, pl(prev.txs, new Set(r.scope.ids))) : compareStory(one.story, buildStory(prev.txs, r.scope.ids, prev.closing, userCats));
  const pdfBase = `/api/keuangan/laporan/pdf`;

  return (
    <>
      <Link href={r.scope.key ? `/keuangan?b=${r.scope.key}` : "/keuangan"} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading print:hidden">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader
        eyebrow="Keuangan"
        title="Laporan keuangan"
        desc="Bagian atas untuk dibaca cepat. Bagian bawah lengkap untuk bank, partner, atau akuntan."
        action={
          plus ? (
            <span className="flex gap-2 print:hidden">
              <a href={`${pdfBase}?m=${period}${r.scope.key ? `&b=${r.scope.key}` : ""}`} className="btn-ghost py-2 text-sm">
                <FileText className="h-4 w-4" /> PDF
              </a>
              <a href={`/api/keuangan/laporan?m=${period}${r.scope.key ? `&b=${r.scope.key}` : ""}`} className="btn-ghost py-2 text-sm">
                <Download className="h-4 w-4" /> Excel
              </a>
              <PrintButton />
            </span>
          ) : undefined
        }
      />

      {routine > 0 && (
        <Link href="/pengingat" className="card mb-4 block p-4 text-sm print:hidden">
          <b className="text-heading">🔔 Biaya rutin sekitar {rupiah(routine)} per bulan</b>
          <span className="block text-muted">Sisihkan dulu sebelum belanja lain.</span>
        </Link>
      )}

      <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 print:hidden">
        {scopes.map((s) => (
          <Link key={s.key} href={q({ b: s.key })} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${s.key === r.scope.key ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
            {s.emoji} {s.label}
          </Link>
        ))}
      </div>
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-line bg-white px-2 py-1.5 print:hidden">
        <Link href={q({ m: shift(period, -1) })} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Sebelumnya">
          <ChevronLeft className="h-5 w-5 text-muted" />
        </Link>
        <div className="text-center">
          <p className="font-bold text-heading capitalize">{r.label}</p>
          <Link href={q({ m: yearly ? thisMonth : period.slice(0, 4) })} className="text-[11px] font-semibold text-brand">
            {yearly ? "Lihat per bulan" : "Lihat setahun"}
          </Link>
        </div>
        {canNext ? (
          <Link href={q({ m: next })} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper" aria-label="Berikutnya">
            <ChevronRight className="h-5 w-5 text-muted" />
          </Link>
        ) : (
          <span className="h-9 w-9" />
        )}
      </div>

      {open ? (
        <div>
          <p className="mb-4 rounded-2xl bg-gold-soft p-4 text-[15px] leading-relaxed text-heading">{one.summary}</p>
          <StoryCard book={r.scope.key || undefined} story={one.story} month={r.label} current={one.current} kind={personal ? "personal" : r.scope.business ? "business" : "shared"} noted={r.cf.closingTracked ?? 0} />
          {one.attention.length > 0 && (
            <section className="card mt-4 p-5">
              <h2 className="font-bold text-heading">Yang perlu diperhatikan</h2>
              <ul className="mt-2 space-y-1.5 text-sm text-ink">{one.attention.map((x) => <li key={x}>• {x}</li>)}</ul>
            </section>
          )}
          <p className="mt-3 px-1 text-xs text-muted">{one.checked} <Link href={`/keuangan/cocokkan${r.scope.key ? `?b=${r.scope.key}` : ""}`} className="font-semibold text-brand print:hidden">Cocokkan saldo</Link></p>
          {aiConfigured() && <ReportAi key={`${r.scope.key}-${period}`} pro={acc.tier === "pro" || isAdmin(acc.role)} book={r.scope.key} period={period} />}
          <div className="mt-4 grid gap-2 sm:grid-cols-2 print:hidden">
            <a href={`${pdfBase}?jenis=satu&m=${period}${r.scope.key ? `&b=${r.scope.key}` : ""}`} className="btn-primary text-sm"><FileText className="h-4 w-4" /> Unduh 1 halaman</a>
            {plus ? (
              <a href={`${pdfBase}?m=${period}${r.scope.key ? `&b=${r.scope.key}` : ""}`} className="btn-ghost text-sm"><FileText className="h-4 w-4" /> Unduh lengkap</a>
            ) : (
              <a href={`${pdfBase}?jenis=rekening`} className="btn-ghost text-sm"><FileText className="h-4 w-4" /> Unduh rekening koran</a>
            )}
          </div>
        </div>
      ) : (
        <div className="card p-5 text-sm text-muted">
          <p>Paket Gratis: laporan 1 halaman untuk buku Pribadi bulan ini.</p>
          <Link href="/keuangan/laporan" className="btn-ghost mt-3 w-full">Buka laporan Pribadi bulan ini</Link>
        </div>
      )}
      {plus && (
      <details className="group card mt-4 p-4 print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-heading [&::-webkit-details-marker]:hidden">
            <FileText className="h-5 w-5 text-brand" /> <span className="flex-1">Atur isi dan tanggal PDF</span>
            <ChevronDown className="h-4 w-4 text-muted transition group-open:rotate-180" />
          </summary>
          <form action={pdfBase} method="get" target="_blank" className="mt-3 grid gap-3 sm:grid-cols-2">
              {r.scope.key && <input type="hidden" name="b" value={r.scope.key} />}
              <label className="text-sm font-semibold text-heading">Isi laporan
                <select name="jenis" className="input mt-1 w-full" defaultValue="satu,labarugi,arus,neraca,rekening">
                  <option value="satu,labarugi,arus,neraca,rekening">Lengkap, dengan rekening koran</option>
                  <option value="satu,labarugi,arus,neraca">Lengkap, tanpa rekening koran</option>
                  <option value="satu">1 halaman saja</option>
                  {r.scope.business && <option value="labarugi">Laba rugi saja</option>}
                  <option value="rekening">Rekening koran saja</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-heading">Rekening koran untuk
                <select name="k" className="input mt-1 w-full" defaultValue="">
                  <option value="">Semua kantong</option>
                  {scopePockets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-heading">Dari tanggal
                <input type="date" name="dari" max={todayJakarta()} className="input mt-1 w-full" />
              </label>
              <label className="text-sm font-semibold text-heading">Sampai tanggal
                <input type="date" name="sampai" max={todayJakarta()} className="input mt-1 w-full" />
              </label>
              <input type="hidden" name="m" value={period} />
              <button className="btn-primary sm:col-span-2" data-no-busy>Unduh PDF</button>
          </form>
          <p className="mt-2 text-xs text-muted">Kosongkan tanggal untuk memakai periode di atas ({r.label}).</p>
        </details>
      )}
      <h2 className="mt-8 mb-3 text-lg font-bold text-heading">Laporan lengkap</h2>

      <div className="relative">
        <div className={`space-y-4 ${plus ? "" : "pointer-events-none blur-[6px] select-none"}`} aria-hidden={!plus}>
          <p className="hidden text-lg font-bold text-heading print:block">
            Laporan keuangan {r.scope.label} · {r.label}
          </p>
          {rows.length > 0 && (
            <section className="card overflow-x-auto p-5">
              <h2 className="mb-2 text-lg font-bold text-heading">Dibanding sebelumnya<Info>{r.label} dibanding {periodRange(shift(period, -1)).label}. Bila periode ini belum selesai, angkanya masih bisa berubah.</Info></h2>
              {rows.map((x) => {
                const d = x.now - x.before;
                return (
                  <div key={x.label} className={`flex items-center justify-between gap-3 border-t border-line py-2 ${x.bold ? "font-bold text-heading" : "text-sm"}`}>
                    <span className="min-w-0"><span className="block">{x.label}</span><span className="block text-xs font-normal text-muted">Sebelumnya {rupiah(x.before)}</span></span>
                    <span className="text-right whitespace-nowrap"><span className="block">{rupiah(x.now)}</span><span className={`block text-xs font-semibold ${!d ? "text-muted" : d > 0 === x.good ? "text-success" : "text-danger"}`}>{d > 0 ? "+" : d < 0 ? "−" : ""}{rupiah(Math.abs(d))}</span></span>
                  </div>
                );
              })}
            </section>
          )}
          <section className="card p-5">
            <h2 className="mb-2 text-lg font-bold text-heading">Arus kas</h2>
            <Row label="Saldo awal" value={r.cf.opening} bold />
            <p className="mt-2 text-sm font-semibold text-heading">Kegiatan sehari-hari</p>
            <Lines list={r.cf.operating} />
            <Row label="Bersih dari kegiatan sehari-hari" value={r.cf.opNet} tone={r.cf.opNet < 0 ? "text-danger" : "text-success"} />
            {(personal || r.cf.investing.length > 0) && (
              <>
                <p className="mt-2 text-sm font-semibold text-heading">Investasi & aset</p>
                <Lines list={r.cf.investing} />
                <Row label="Bersih dari investasi" value={r.cf.invNet} />
              </>
            )}
            <p className="mt-2 text-sm font-semibold text-heading">Pindah dana, uang lewat, modal, talangan & pinjaman</p>
            <Lines list={r.cf.financing} />
            <Row label="Bersih dari pendanaan" value={r.cf.finNet} />
            <div className="mt-2 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
              <span className="font-bold text-heading">Saldo akhir</span>
              <span className="text-lg font-bold text-heading">{rupiah(r.cf.closing)}</span>
            </div>
            {r.cf.closingTracked !== null && (
              <div className="mt-1">
                <Row label="Dipegang pengelola" value={r.cf.closing - r.cf.closingTracked} sub />
                <Row label="Hanya dicatat (dipegang orang lain)" value={r.cf.closingTracked} sub />
              </div>
            )}
          </section>

          {r.pl && (
            <section className="card p-5">
              <h2 className="mb-2 text-lg font-bold text-heading">Laba rugi</h2>
              <Row label="Pendapatan" value={r.pl.rev} bold />
              {r.pl.revenue.map(([k, v]) => (
                <Row key={k} label={catInfo({ wallet: "business", kind: "in", category: k }, userCats).label} value={v} sub />
              ))}
              <Row label="Biaya bahan (HPP)" value={-r.pl.cogs} bold />
              <Row label="Laba kotor" value={r.pl.gross} bold />
              <Row label="Biaya operasional" value={-r.pl.op} bold />
              {r.pl.opex.map(([k, v]) => (
                <Row key={k} label={catInfo({ wallet: "business", kind: "out", category: k }, userCats).label} value={-v} sub />
              ))}
              <div className="mt-2 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
                <span className="font-bold text-heading">Laba bersih</span>
                <span className={`text-lg font-bold ${r.pl.net < 0 ? "text-danger" : "text-success"}`}>{rupiah(r.pl.net)}</span>
              </div>
            </section>
          )}

          <section className="card p-5">
            <h2 className="text-lg font-bold text-heading">Neraca<Info>Posisi per hari ini.{r.scope.fund ? " Uang titipan: bukan milik pribadi pengelola." : ""}</Info></h2>
            <Lines list={bal.assets} />
            <Row label="Total aset" value={bal.totalAssets} bold />
            <Lines list={bal.debts.map((l) => ({ ...l, amount: -l.amount }))} />
            <Row label="Total kewajiban" value={-bal.totalDebts} bold />
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
              <span className="font-bold text-heading">{bal.netLabel}</span>
              <span className={`text-lg font-bold whitespace-nowrap ${bal.net < 0 ? "text-danger" : "text-heading"}`}>{rupiah(bal.net)}</span>
            </div>
            {bal.notes.map((x) => <p key={x} className="mt-2 text-xs text-muted">{x}</p>)}
          </section>

          {bal.aging.total > 0 && (
            <section className="card p-5">
              <h2 className="mb-2 text-lg font-bold text-heading">Umur piutang<Info>Uang yang belum Anda terima, dikelompokkan menurut lama lewat jatuh temponya.</Info></h2>
              <Lines list={bal.aging.buckets} />
              <Row label="Total piutang" value={bal.aging.total} bold />
            </section>
          )}
        </div>
        {!plus && (
          <div className="absolute inset-0 grid place-items-start justify-center pt-16">
            <div className="card max-w-sm p-6 text-center shadow-lift">
              <Crown className="mx-auto h-8 w-8 text-gold" />
              <p className="mt-2 text-lg font-bold text-heading">Laporan keuangan lengkap</p>
              <p className="mt-1 text-sm text-muted">Semua buku dan semua periode: laba rugi, arus kas, neraca, umur piutang, dan perbandingan. Siap diunduh PDF atau Excel.</p>
              <Link href="/beli/plus" className="btn-gold mt-4 w-full">
                Buka dengan EClub Plus
              </Link>
            </div>
          </div>
        )}
      </div>
      <div className="h-16 lg:hidden" />
    </>
  );
}
