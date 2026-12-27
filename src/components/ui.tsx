import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TitleInfo } from "./info";

/** Satu baris menu di dalam kartu (`card divide-y divide-line`). Cukup ikon + nama; `note` hanya untuk status, bukan penjelasan. */
export function MenuRow({ href, emoji, title, note, badge, external = false }: { href: string; emoji: string; title: string; note?: string; badge?: string; external?: boolean }) {
  const cls = "flex min-h-[56px] items-center gap-3 px-4 py-3 transition hover:bg-paper";
  const inner = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-soft text-lg" aria-hidden>{emoji}</span>
      <span className="min-w-0 flex-1">
        <b className="text-[15px] font-semibold text-heading">{title}</b>
        {badge && <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-brand">{badge}</span>}
        {note && <span className="block text-xs text-muted">{note}</span>}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
  ) : (
    <Link href={href} className={cls}>{inner}</Link>
  );
}

/** Judul halaman. `desc` tampil lewat tanda tanya; pakai `show` hanya bila teksnya harus terbaca (peringatan, halaman beli). */
export function PageHeader({ eyebrow, title, desc, show = false, action }: { eyebrow?: string; title: string; desc?: React.ReactNode; show?: boolean; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex animate-rise flex-col gap-3 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-1 text-[26px] font-bold tracking-tight text-heading lg:text-[32px]">
          {desc && !show ? <TitleInfo title={title}>{desc}</TitleInfo> : title}
        </h1>
        {desc && show && <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-muted">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function ProgressBar({ value, tone = "gold" }: { value: number; tone?: "gold" | "brand" }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-paper">
      <div
        className={`h-full rounded-full transition-all duration-700 ${tone === "gold" ? "bg-gold" : "bg-brand"}`}
        style={{ width: `${Math.max(value, 2)}%` }}
      />
    </div>
  );
}

export function Ring({ value, size = 64 }: { value: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-white/15" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#c6a15b"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c - (c * value) / 100}
      />
    </svg>
  );
}

export function FormMessage({ state }: { state?: { error?: string; message?: string } }) {
  if (!state?.error && !state?.message) return null;
  return (
    <p
      className={`rounded-xl px-3.5 py-2.5 text-sm ${
        state.error ? "bg-danger/8 text-danger" : "bg-success/10 text-success"
      }`}
      role="status"
    >
      {state.error ?? state.message}
    </p>
  );
}
