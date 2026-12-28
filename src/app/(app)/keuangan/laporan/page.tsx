import { Info } from "@/components/info";
import Link from "next/link";
import { getBookTotals } from "@/lib/book-debts-server";
import { ArrowLeft, ChevronLeft, ChevronRight, Crown, Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { getReminders } from "@/lib/reminder-server";
import { monthlyCost } from "@/lib/reminder";
import { PrintButton } from "@/components/print-button";
import { catInfo } from "@/lib/finance";
import { buildReport, type Line } from "@/lib/finance-report";
import { getBizLoans, getBookAdvances, getBookHolds, getAssets, getNetWorth } from "@/lib/networth-server";
import { getCapitalLog } from "@/lib/claim-server";
import { KINDS, groupOf, nowValue } from "@/lib/networth";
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
const Lines = ({ list }: { list: Line[] }) => (list.length ? <>{list.map((l) => <Row key={l.label} label={l.label} value={l.amount} sub />)}</> : <p className="py-1 pl-4 text-sm text-muted">Tidak ada</p>);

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
  const [nw, { assets }] = personal ? await Promise.all([getNetWorth(), getAssets()]) : [null, { assets: [] }];
  const routine = personal ? monthlyCost((await getReminders()).list.filter((x) => !x.is_business)) : 0;
  const q = (o: { m?: string; b?: string }) => {
    const m = o.m ?? period;
    const b = o.b ?? r.scope.key;
    const qs = [m !== thisMonth ? `m=${m}` : "", b ? `b=${b}` : ""].filter(Boolean).join("&");
    return `/keuangan/laporan${qs ? `?${qs}` : ""}`;
  };
  const next = shift(period, 1);
  const canNext = yearly ? next <= thisYear : next <= thisMonth;
  // Utang buku ke semua anggota yang menalangi, bukan hanya ke yang membuka laporan.
  // Uang buku yang masih dipegang semua anggota di kantong pribadi (SQL 071) = piutang buku.
  const [totals, advs, holds, loans, capital] = r.scope.key ? await Promise.all([getBookTotals(r.scope.key), getBookAdvances(r.scope.key), getBookHolds(r.scope.key), getBizLoans([r.scope.key]), r.scope.business ? getCapitalLog(r.scope.key) : null]) : [null, [], [], new Map<string, number>(), null];
  const bookAdv = advs.reduce((n, a) => n + a.left, 0);
  const bookHeld = holds.reduce((n, a) => n + a.left, 0);
  const bookLoan = loans.get(r.scope.key) ?? 0;

  const userCats = await getCustomCats();
  const scopePockets = (await getPockets()).filter((p) => r.scope.ids.includes(p.id));
  const pdfBase = `/api/keuangan/laporan/pdf`;

  return (
    <>
      <Link href={r.scope.key ? `/keuangan?b=${r.scope.key}` : "/keuangan"} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading print:hidden">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader
        eyebrow="Keuangan"
        title="Laporan keuangan"
        desc="Rekening koran, arus kas, laba rugi, dan neraca dari catatan Anda. Unduh PDF atau Excel."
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

      <section className="card mb-4 p-4 print:hidden">
        <h2 className="flex items-center gap-2 font-bold text-heading"><FileText className="h-5 w-5 text-brand" /> Unduh laporan (PDF){plus && <Info>Kosongkan tanggal untuk memakai periode di bawah ({r.label}). Isi keduanya untuk rentang bebas.</Info>}</h2>
        {plus ? (
          <form action={pdfBase} method="get" target="_blank" className="mt-3 grid gap-3 sm:grid-cols-2">
            {r.scope.key && <input type="hidden" name="b" value={r.scope.key} />}
            <label className="text-sm font-semibold text-heading">Isi laporan
              <select name="jenis" className="input mt-1 w-full" defaultValue="ringkas,arus,labarugi,rekening">
                <option value="ringkas,arus,labarugi,rekening">Lengkap (ringkasan, arus kas, laba rugi, rekening koran)</option>
                <option value="ringkas,arus">Ringkasan + arus kas</option>
                <option value="labarugi">Laba rugi (buku usaha)</option>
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
        ) : (
          <div className="mt-2 text-sm text-muted">
            <p>Gratis: rekening koran semua kantong Pribadi bulan ini, siap dicetak.</p>
            <a href={`${pdfBase}?jenis=rekening`} className="btn-ghost mt-3 w-full">Unduh rekening koran bulan ini</a>
            <p className="mt-3 text-xs">Dengan Plus: arus kas, laba rugi, per kantong, periode bebas, buku usaha, plus Excel.</p>
          </div>
        )}
      </section>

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

      <div className="relative">
        <div className={`space-y-4 ${plus ? "" : "pointer-events-none blur-[6px] select-none"}`} aria-hidden={!plus}>
          <p className="hidden text-lg font-bold text-heading print:block">
            Laporan keuangan {r.scope.label} · {r.label}
          </p>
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
            <p className="mt-2 text-sm font-semibold text-heading">Pindah dana, modal, talangan & pinjaman</p>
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
            <h2 className="text-lg font-bold text-heading">Neraca {personal ? "(kekayaan bersih)" : ""}<Info>Posisi per hari ini.{r.scope.fund ? " Uang titipan: bukan milik pribadi pengelola." : ""}</Info></h2>
            {personal && nw ? (
              <>
                <Row label="Uang di kantong" value={nw.cash} sub />
                <Row label="Talangan yang belum dikembalikan usaha" value={nw.talangan} sub />
                {nw.pinjaman > 0 && <Row label="Pinjaman ke usaha" value={nw.pinjaman} sub />}
                {nw.capital > 0 && <Row label="Modal saya di usaha" value={nw.capital} sub />}
                {nw.projectDue > 0 && <Row label="Piutang project (belum dibayar klien)" value={nw.projectDue} sub />}
                {assets.filter((a) => groupOf(a) !== "debt").map((a) => (
                  <Row key={a.id} label={`${KINDS[a.kind].emoji} ${a.name}`} value={nowValue(a)} sub />
                ))}
                <Row label="Total aset" value={nw.cash + nw.receivable + nw.capital + nw.lent + nw.projectDue + nw.invest + nw.other} bold />
                {assets.filter((a) => groupOf(a) === "debt").map((a) => (
                  <Row key={a.id} label={`${KINDS[a.kind].emoji} ${a.name}`} value={-nowValue(a)} sub />
                ))}
                {nw.held > 0 && <Row label="📲 Uang usaha di kantong pribadi (belum disetor)" value={-nw.held} sub />}
                <Row label="Total utang & tagihan" value={-(nw.debt + nw.held)} bold />
                <div className="mt-2 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
                  <span className="font-bold text-heading">Kekayaan bersih</span>
                  <span className={`text-lg font-bold ${nw.net < 0 ? "text-danger" : "text-success"}`}>{rupiah(nw.net)}</span>
                </div>
              </>
            ) : (
              <>
                <Row label="Kas & rekening" value={r.scope.balance} sub />
                {bookHeld > 0 && <Row label="Uang usaha di kantong pribadi (belum disetor)" value={bookHeld} sub />}
                {!!totals?.lend && <Row label="Piutang (belum diterima)" value={totals.lend} sub />}
                {!!totals?.owe && <Row label="Utang supplier, sewa, dan pinjaman" value={-totals.owe} sub />}
                {!!totals?.payroll && <Row label="Gaji belum dibayar" value={-totals.payroll} sub />}
                {advs.map((a) => <Row key={a.user_id} label={`Utang ke ${a.name} (${[a.talangan ? "talangan" : "", a.pinjaman ? "pinjaman" : ""].filter(Boolean).join(" & ")})`} value={-a.left} sub />)}
                {bookLoan > 0 && <Row label="Pinjaman usaha (bank / orang lain)" value={-bookLoan} sub />}
                <div className="mt-2 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
                  <span className="font-bold text-heading">{r.scope.fund ? "Dana titipan yang dikelola" : "Kekayaan bersih usaha"}</span>
                  <span className="text-lg font-bold text-heading">{rupiah(r.scope.balance + bookHeld + (totals ? totals.lend - totals.owe - totals.payroll : 0) - bookAdv - bookLoan)}</span>
                </div>
                {!!capital?.total && <p className="mt-2 text-xs text-muted">Modal yang disetor: {capital.byPerson.map((p) => `${p.name} ${rupiah(p.amount)}`).join(" · ")}.</p>}
                {r.scope.trackedIds.length > 0 && <p className="mt-2 text-xs text-muted">Di luar neraca: {rupiah(r.scope.tracked)} di kantong yang hanya dicatat, karena uangnya dipegang orang lain.</p>}
              </>
            )}
          </section>
        </div>
        {!plus && (
          <div className="absolute inset-0 grid place-items-start justify-center pt-16">
            <div className="card max-w-sm p-6 text-center shadow-lift">
              <Crown className="mx-auto h-8 w-8 text-gold" />
              <p className="mt-2 text-lg font-bold text-heading">Laporan keuangan lengkap</p>
              <p className="mt-1 text-sm text-muted">Arus kas, laba rugi, dan neraca per bulan atau setahun, siap diunduh Excel atau disimpan PDF untuk pengajuan pinjaman maupun evaluasi usaha.</p>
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
