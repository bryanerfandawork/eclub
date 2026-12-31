import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { rupiah } from "@/lib/format";
import type { Story, StoryPart } from "@/lib/finance-story";

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${rupiah(Math.abs(n))}`;

/** Satu baris cerita. Rinciannya baru muncul setelah diketuk, dan jumlahnya selalu sama dengan angka barisnya. */
function Line({ title, sub, value, tone, children }: { title: string; sub: string; value: number; tone: string; children?: React.ReactNode }) {
  const inner = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] text-heading">{title}</span>
        <span className="line-clamp-2 text-xs text-muted">{sub}</span>
      </span>
      <b className={`text-[15px] whitespace-nowrap ${tone}`}>{signed(value)}</b>
    </>
  );
  if (!children) return <div className="flex items-center gap-3 border-t border-line py-3 pr-6">{inner}</div>;
  return (
    <details className="group border-t border-line">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-3 [&::-webkit-details-marker]:hidden">
        {inner}
        <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

function Bars({ part, color }: { part: StoryPart; color: string }) {
  return (
    <ul className="space-y-2.5">
      {part.lines.map((l) => {
        const pct = part.total ? Math.round((l.amount / part.total) * 100) : 0;
        return (
          <li key={l.key}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-ink">{l.label}</span>
              <span className="font-semibold whitespace-nowrap text-heading">{rupiah(l.amount)} <span className="text-xs font-normal text-muted">{pct}%</span></span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-paper"><div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} /></div>
          </li>
        );
      })}
    </ul>
  );
}

/** Perjalanan uang sebulan: awal, masuk, keluar, hanya lewat, akhir (Ridha, 30 Des 2026). Tanpa pengetahuan akuntansi. */
export function StoryCard({ story: s, month, current, kind, pass, noted = 0, book }: { story: Story; month: string; current: boolean; kind: "personal" | "business" | "shared"; /** Kartu sisa uang lewat. */ pass?: React.ReactNode; /** Bagian uang akhir di kantong yang hanya dicatat (dipegang orang lain). */ noted?: number; /** id buku yang sedang dibuka, kosong = Pribadi. */ book?: string }) {
  const words = {
    personal: { in: "Masuk untuk saya", out: "Belanja saya", other: "Hanya lewat", none: "Uang orang lain, pindah dana, talangan" },
    business: { in: "Pemasukan usaha", out: "Biaya usaha", other: "Bukan untung atau biaya", none: "Modal, talangan, gaji pemilik, pindah dana" },
    shared: { in: "Uang masuk", out: "Uang keluar", other: "Pindah dan lainnya", none: "Pindah dana, talangan, penyesuaian" },
  }[kind];
  const top = s.expense.lines[0];
  return (
    <section className="card p-5">
      <h2 className="font-bold text-heading">Perjalanan uang {month}</h2>
      <div className="mt-2 flex items-center gap-3 py-3 pr-6">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] text-heading">{month.startsWith("Tahun") ? "Uang di awal tahun" : "Uang di awal bulan"}</span>
          {s.initial !== 0 && <span className="block text-xs text-muted">Termasuk saldo awal {rupiah(s.initial)}</span>}
        </span>
        <b className={`text-[15px] whitespace-nowrap ${s.opening < 0 ? "text-danger" : "text-heading"}`}>{rupiah(s.opening)}</b>
      </div>
      <Line title={words.in} sub={s.income.lines.length ? s.income.lines.slice(0, 2).map((l) => l.label.replace(/^\S+\s/, "")).join(", ") : "Belum ada"} value={s.income.total} tone="text-success">
        {s.income.lines.length > 0 && <Bars part={s.income} color="bg-success/70" />}
      </Line>
      <Line title={words.out} sub={top ? `Paling banyak: ${top.label.replace(/^\S+\s/, "")}` : "Belum ada"} value={-s.expense.total} tone="text-brand">
        {s.expense.lines.length > 0 && <Bars part={s.expense} color="bg-gold" />}
      </Line>
      <Line title={words.other} sub={s.other.lines.length ? [...new Set(s.other.lines.map((l) => l.label.replace(/^\S+\s/, "")))].slice(0, 2).join(", ") : words.none} value={s.other.total} tone="text-heading">
        {(s.other.lines.length > 0 || s.moves.count > 0 || !!pass) && (
          <>
            <ul className="divide-y divide-line text-sm">
              {s.other.lines.map((l) => (
                <li key={l.key} className="flex justify-between gap-3 py-2"><span className="min-w-0 text-ink">{l.label}{l.count > 1 && <span className="text-xs text-muted"> · {l.count} kali</span>}</span><b className="whitespace-nowrap text-heading">{signed(l.amount)}</b></li>
              ))}
              {s.moves.count > 0 && <li className="flex justify-between gap-3 py-2 text-muted"><span>🔁 Pindah antar kantong sendiri · {s.moves.count} kali</span><span className="whitespace-nowrap">⇄ {rupiah(s.moves.total)}</span></li>}
            </ul>
            {pass}
          </>
        )}
      </Line>
      <div className="mt-1 flex items-center justify-between gap-3 rounded-xl bg-gold-soft/60 px-4 py-3">
        <b className="text-heading">{current ? "Uang sekarang" : "Uang di akhir bulan"}</b>
        <b className={`text-lg whitespace-nowrap ${s.closing < 0 ? "text-danger" : "text-heading"}`}>{rupiah(s.closing)}</b>
      </div>
      {noted !== 0 && (
        <dl className="mt-2 space-y-1 px-1 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">Anda pegang</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(s.closing - noted)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Hanya dicatat, dipegang orang lain</dt><dd className="font-semibold whitespace-nowrap text-heading">{rupiah(noted)}</dd></div>
        </dl>
      )}
      {s.closing < 0 && <p className="mt-2 text-xs text-muted">Kenapa minus? Biasanya karena uang yang sudah ada sebelum mencatat belum diisi. <Link href={`/keuangan/cocokkan${book ? `?b=${book}` : ""}`} className="font-semibold text-brand">Cocokkan saldo</Link></p>}
    </section>
  );
}
