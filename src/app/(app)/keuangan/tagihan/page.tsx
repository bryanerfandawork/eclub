import { Info } from "@/components/info";
import { IkhtiarSatu } from "@/components/ikhtiar/recommend-card";
import Link from "next/link";
import { AskAi } from "@/components/ai/ask-ai";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { getBooks, getPockets } from "@/lib/finance-server";
import { getAdvanceParts, getAssets, getBizDebts } from "@/lib/networth-server";
import { getProjectDue } from "@/lib/project-money-server";
import { getIncomeNow } from "@/lib/income-notes-server";
import { summarize } from "@/lib/income";
import { getLimit } from "@/lib/plans";
import { partsText } from "@/lib/advance-split";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";
import { rupiah, todayJakarta } from "@/lib/format";
import { daysBetween, debtHealth, dueAmount, isDebt, isLent, monthlyInstallments, nextDue, type Debt } from "@/lib/debts";
import { BookDebtsPage, DebtPills } from "./book-view";
import { AddDebt, DebtRow } from "./client";

import { Part } from "@/components/part";
import { warm } from "@/lib/warm";

export const metadata = { title: "Tagihan & Piutang" };

const HEALTH = { success: "border-success/30 bg-success/5", warn: "border-gold bg-gold-soft/50", danger: "border-danger/30 bg-danger/5", muted: "border-line bg-white" } as const;

export default async function TagihanPage({ searchParams }: { searchParams: Promise<{ baru?: string; b?: string; jenis?: string; staf?: string }> }) {
  const sp = await searchParams;
  // Tanpa buku tertentu = daftar pribadi: datanya dimulai sekarang, tidak menunggu daftar buku.
  if (!sp.b) warm(getAssets, getAdvanceParts, getBizDebts, getPockets, getProjectDue, getIncomeNow);
  const manage = (await getBooks()).filter((b) => b.status === "active" && b.role !== "recorder");
  const book = manage.find((b) => b.id === sp.b);
  if (book) return <BookDebtsPage book={book} books={manage} start={sp.baru === "owe" || sp.baru === "lend" ? { side: sp.baru, type: sp.jenis, staff: sp.staf } : undefined} />;
  const today = todayJakarta();
  const [{ assets, ready }, adv, bizDebts, books, pockets, project, profile, limit, me] = await Promise.all([
    getAssets(),
    getAdvanceParts(),
    getBizDebts(),
    getBooks(),
    getPockets(),
    getProjectDue(),
    getIncomeNow().catch(() => null),
    getLimit("fin_debts"),
    isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(),
  ]);
  const list = assets as Debt[];
  const due = (d: Debt) => nextDue(d, today) ?? "9999-12-31";
  const debts = list.filter(isDebt).sort((a, b) => due(a).localeCompare(due(b)));
  const lent = list.filter(isLent).sort((a, b) => due(a).localeCompare(due(b)));
  const personal = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal").map((p) => ({ id: p.id, name: p.name, balance: p.balance }));
  const totalDebt = debts.reduce((n, d) => n + d.value, 0);
  const monthly = monthlyInstallments(debts);
  const income = profile ? summarize(profile, []).income : 0;
  const health = debtHealth(monthly, income);
  const advTotal = [...adv.values()].reduce((n, v) => n + v.left, 0);
  const lentTotal = lent.reduce((n, d) => n + d.value, 0);
  const soon = [...debts, ...lent].filter((d) => {
    const x = nextDue(d, today);
    return x && daysBetween(today, x) <= 7;
  });
  const active = debts.length + lent.length;
  const locked = limit !== null && active >= limit ? `Paket gratis bisa mencatat ${limit} tagihan/piutang aktif. Dengan Plus, catat semuanya, lengkap dengan pengingat jatuh tempo.` : null;
  const myName = (me.row?.full_name ?? me.user?.full_name ?? "").split(" ")[0] || "saya";
  const bookName = (id: string) => books.find((b) => b.id === id)?.name ?? "Usaha";

  return (
    <>
      <Link href="/keuangan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader eyebrow="Keuangan" title="Tagihan & Piutang" desc="Cicilan, pinjaman, kartu kredit/paylater, dan uang yang Anda pinjamkan. EClub mengingatkan sebelum jatuh tempo. Untuk langganan, pajak, atau dokumen, pakai Pengingat." action={<AskAi mode="coach" q="Buatkan rencana pelunasan tagihan saya: mana yang dilunasi dulu, berapa per bulan, dan kapan perkiraan lunas.">Rencana pelunasan AI</AskAi>} />

      <DebtPills books={manage} active="" />

      {!ready && <section className="card mb-4 p-5 text-sm text-muted">Fitur ini aktif setelah pembaruan database (SQL 032 dan 037) dijalankan.</section>}

      <section className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">🧾 Sisa tagihan</p>
          <p className="mt-1 text-xl font-bold text-danger">{rupiah(totalDebt)}</p>
          <p className="text-[11px] text-muted">{monthly ? `Cicilan ${rupiah(monthly)}/bulan` : `${debts.length} tagihan`}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">🤲 Piutang</p>
          <p className="mt-1 text-xl font-bold text-success">{rupiah(lentTotal + advTotal + project.left)}</p>
        </div>
      </section>

      {health && (
        <section className={`mt-3 rounded-2xl border p-4 text-sm ${HEALTH[health.tone]}`}>
          <p className="font-bold text-heading">{health.pct != null ? `Cicilan = ${health.pct}% dari penghasilan` : "Seberapa berat cicilan Anda?"}</p>
          <p className="mt-0.5 text-xs text-ink">{health.text}</p>
          {health.pct == null && (
            <Link href="/income#kondisi" className="mt-1 inline-block text-xs font-semibold text-brand">
              Isi penghasilan ›
            </Link>
          )}
        </section>
      )}

      {debts.length > 0 && (
        <div className="mt-3">
          <Part quiet><IkhtiarSatu hajat="utang" title="Ikhtiar langit supaya lunas" sub="Doa dan amalan yang menemani rencana bayarmu." /></Part>
        </div>
      )}

      {soon.length > 0 && (
        <section className="mt-3 rounded-2xl border border-gold bg-gold-soft/40 p-4">
          <p className="text-sm font-bold text-heading">⏰ Jatuh tempo 7 hari ke depan</p>
          <ul className="mt-1.5 space-y-1 text-sm">
            {soon.map((d) => (
              <li key={d.id} className="flex justify-between gap-3">
                <span className="truncate text-ink">{isLent(d) ? "🤲" : "🧾"} {d.name}</span>
                <span className="shrink-0 font-semibold text-heading">
                  {rupiah(dueAmount(d))} · {new Date(nextDue(d, today) + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card mt-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-heading">🧾 Tagihan saya</h2>
          {totalDebt > 0 && <span className="text-sm font-bold text-danger">{rupiah(totalDebt)}</span>}
        </div>
        {debts.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada tagihan. Catat cicilan, pinjaman, kartu kredit, paylater, atau utang ke keluarga supaya kekayaan bersih Anda akurat dan diingatkan sebelum jatuh tempo.</p>
        ) : (
          <ul className="mt-1 divide-y divide-line">
            {debts.map((d) => (
              <DebtRow key={d.id} d={d} today={today} pockets={personal} myName={myName} />
            ))}
          </ul>
        )}
      </section>

      <section className="card mt-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-heading">🤲 Piutang (uang saya di orang lain)</h2>
        </div>
        {lent.length > 0 && (
          <ul className="mt-1 divide-y divide-line">
            {lent.map((d) => (
              <DebtRow key={d.id} d={d} today={today} pockets={personal} myName={myName} />
            ))}
          </ul>
        )}
        {[...adv.entries()].map(([id, p]) => (
          <Link key={id} href={`/keuangan/klaim?b=${id}`} className="mt-2 flex items-center gap-3 rounded-2xl bg-paper p-3 text-sm hover:bg-gold-soft/40">
            <span className="text-xl">🤝</span>
            <span className="flex-1">
              <b className="block text-heading">{bookName(id)} berutang {rupiah(p.left)}</b>
              <span className="text-xs text-muted">{partsText(p, rupiah)}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted" />
          </Link>
        ))}
        {project.left > 0 && (
          <Link href="/keuangan/project" className="mt-2 flex items-center gap-3 rounded-2xl bg-paper p-3 text-sm hover:bg-gold-soft/40">
            <span className="text-xl">📁</span>
            <span className="flex-1">
              <b className="block text-heading">Project belum dibayar klien {rupiah(project.left)}</b>
              <span className="text-xs text-muted">{project.count} project</span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted" />
          </Link>
        )}
        {lent.length === 0 && advTotal === 0 && project.left === 0 && <p className="mt-2 text-sm text-muted">Belum ada uang Anda yang dipinjam orang.</p>}
      </section>

      {bizDebts.some((b) => b.members + b.loans > 0) && (
        <section className="card mt-4 p-5">
          <h2 className="font-bold text-heading">🏪 Utang usaha saya<Info>Dibayar dari kas usaha, jadi tidak dihitung sebagai tagihan pribadi.</Info></h2>
          {bizDebts.filter((b) => b.members + b.loans > 0).map((b) => (
            <Link key={b.book_id} href={`/keuangan/tagihan?b=${b.book_id}`} className="mt-2 flex items-center gap-3 rounded-2xl bg-paper p-3 text-sm hover:bg-gold-soft/40">
              <span className="flex-1">
                <b className="block text-heading">{b.name} {rupiah(b.members + b.loans)}</b>
                <span className="text-xs text-muted">{[b.members > 0 ? `Talangan & pinjaman anggota ${rupiah(b.members)}` : "", b.loans > 0 ? `Supplier, gaji, bank, dan lainnya ${rupiah(b.loans)}` : ""].filter(Boolean).join(" · ")}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted" />
            </Link>
          ))}
        </section>
      )}

      <div id="tambah" className="mt-4 scroll-mt-24">
        <AddDebt pockets={personal} locked={locked} start={sp.baru === "lend" ? "lend" : sp.baru === "owe" ? "owe" : undefined} />
      </div>

      <details className="card mt-4 p-5 text-sm">
        <summary className="cursor-pointer font-bold text-heading">Cara kerjanya</summary>
        <ul className="mt-2 space-y-2 text-muted">
          <li>🔔 <b className="text-heading">Diingatkan otomatis</b> lewat notifikasi HP: 3 hari dan 1 hari sebelum jatuh tempo, lalu pagi di hari H.</li>
          <li>💸 <b className="text-heading">Bayar pokok bukan pengeluaran.</b> Uang di kantong berkurang, utang juga berkurang, jadi kekayaan bersih tetap. Bunga dan denda baru dihitung pengeluaran.</li>
          <li>🤲 <b className="text-heading">Meminjamkan uang juga bukan pengeluaran.</b> Uangnya pindah menjadi piutang sampai dikembalikan.</li>
          <li>🤝 <b className="text-heading">Talangan dan pinjaman ke usaha</b> otomatis muncul di Piutang dari catatan Keuangan. Tidak perlu diisi lagi di sini.</li>
          <li>🎯 <b className="text-heading">Lunasi yang bunganya paling tinggi dulu</b> (pinjol, paylater, kartu kredit). Kalau butuh semangat, lunasi yang paling kecil dulu supaya cepat terasa ringan.</li>
          <li>🚫 <b className="text-heading">Hindari gali lubang tutup lubang.</b> Di tahap Survive, rapikan utang konsumtif sebelum menabung mimpi besar atau berinvestasi.</li>
        </ul>
      </details>
      <div className="h-16 lg:hidden" />
    </>
  );
}
