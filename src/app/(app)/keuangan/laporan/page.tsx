import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Crown, Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { catInfo } from "@/lib/finance";
import { buildReport, type Line } from "@/lib/finance-report";
import { getAdvances, getAssets, getHolds, getNetWorth } from "@/lib/networth-server";
import { KINDS, groupOf, nowValue } from "@/lib/networth";
import { rupiah, todayJakarta } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";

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
  const acc = await getAccount();
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const { report: r, scopes } = await buildReport(sp.b ?? "", period);
  const personal = r.scope.key === "";
  const [nw, { assets }, adv] = personal ? await Promise.all([getNetWorth(), getAssets(), getAdvances()]) : [null, { assets: [] }, await getAdvances()];
  const q = (o: { m?: string; b?: string }) => {
    const m = o.m ?? period;
    const b = o.b ?? r.scope.key;
    const qs = [m !== thisMonth ? `m=${m}` : "", b ? `b=${b}` : ""].filter(Boolean).join("&");
    return `/keuangan/laporan${qs ? `?${qs}` : ""}`;
  };
  const next = shift(period, 1);
  const canNext = yearly ? next <= thisYear : next <= thisMonth;
  const bookAdv = r.scope.key ? adv.get(r.scope.key) ?? 0 : 0;
  // Uang buku yang masih dipegang di kantong pribadi (SQL 071) = piutang buku.
  const bookHeld = r.scope.key ? (await getHolds()).get(r.scope.key) ?? 0 : 0;

  return (
    <>
      <Link href={r.scope.key ? `/keuangan?b=${r.scope.key}` : "/keuangan"} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading print:hidden">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader
        eyebrow="Keuangan"
        title="Laporan keuangan"
        desc="Arus kas, laba rugi, dan neraca dari catatan Anda. Bisa diunduh Excel atau disimpan PDF."
        action={
          plus ? (
            <span className="flex gap-2 print:hidden">
              <a href={`/api/keuangan/laporan?m=${period}${r.scope.key ? `&b=${r.scope.key}` : ""}`} className="btn-ghost py-2 text-sm">
                <Download className="h-4 w-4" /> Excel
              </a>
              <PrintButton />
            </span>
          ) : undefined
        }
      />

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
            <p className="mt-2 text-sm font-semibold text-heading">Pindah dana, modal & pinjaman</p>
            <Lines list={r.cf.financing} />
            <Row label="Bersih dari pendanaan" value={r.cf.finNet} />
            <div className="mt-2 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
              <span className="font-bold text-heading">Saldo akhir</span>
              <span className="text-lg font-bold text-heading">{rupiah(r.cf.closing)}</span>
            </div>
          </section>

          {r.pl && (
            <section className="card p-5">
              <h2 className="mb-2 text-lg font-bold text-heading">Laba rugi</h2>
              <Row label="Pendapatan" value={r.pl.rev} bold />
              {r.pl.revenue.map(([k, v]) => (
                <Row key={k} label={catInfo({ wallet: "business", kind: "in", category: k }).label} value={v} sub />
              ))}
              <Row label="Modal bahan (HPP)" value={-r.pl.cogs} bold />
              <Row label="Laba kotor" value={r.pl.gross} bold />
              <Row label="Biaya operasional" value={-r.pl.op} bold />
              {r.pl.opex.map(([k, v]) => (
                <Row key={k} label={catInfo({ wallet: "business", kind: "out", category: k }).label} value={-v} sub />
              ))}
              <div className="mt-2 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
                <span className="font-bold text-heading">Laba bersih</span>
                <span className={`text-lg font-bold ${r.pl.net < 0 ? "text-danger" : "text-success"}`}>{rupiah(r.pl.net)}</span>
              </div>
            </section>
          )}

          <section className="card p-5">
            <h2 className="text-lg font-bold text-heading">Neraca {personal ? "(kekayaan bersih)" : ""}</h2>
            <p className="mb-2 text-xs text-muted">Posisi per hari ini.{r.scope.fund ? " Uang titipan: bukan milik pribadi pengelola." : ""}</p>
            {personal && nw ? (
              <>
                <Row label="Uang di kantong" value={nw.cash} sub />
                <Row label="Piutang talangan usaha" value={nw.receivable} sub />
                {nw.projectDue > 0 && <Row label="Piutang project (belum dibayar klien)" value={nw.projectDue} sub />}
                {assets.filter((a) => groupOf(a) !== "debt").map((a) => (
                  <Row key={a.id} label={`${KINDS[a.kind].emoji} ${a.name}`} value={nowValue(a)} sub />
                ))}
                <Row label="Total aset" value={nw.cash + nw.receivable + nw.lent + nw.projectDue + nw.invest + nw.other} bold />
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
                {bookAdv > 0 && <Row label={r.scope.business ? "Utang ke pemilik (talangan)" : "Utang ke anggota (talangan)"} value={-bookAdv} sub />}
                <div className="mt-2 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
                  <span className="font-bold text-heading">{r.scope.fund ? "Dana titipan yang dikelola" : "Modal bersih"}</span>
                  <span className="text-lg font-bold text-heading">{rupiah(r.scope.balance + bookHeld - bookAdv)}</span>
                </div>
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
