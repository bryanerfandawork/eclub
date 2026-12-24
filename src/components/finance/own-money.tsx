import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { rupiah } from "@/lib/format";

/** Satu baris uang: angkanya langsung terlihat, tombol dan rinciannya muncul setelah diketuk. */
export function MoneyFold({ emoji, title, hint, amount, children }: { emoji: string; title: string; hint: string; amount: number; children: React.ReactNode }) {
  return (
    <details className="group border-t border-line py-1 first-of-type:border-t-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <span className="text-2xl" aria-hidden>{emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-snug text-heading">{title}</span>
          <b className="block text-lg text-heading">{rupiah(amount)}</b>
          <span className="block text-xs text-muted">{hint}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

export function PeopleList({ items }: { items: { user_id: string; name: string; left: number; note?: string }[] }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {items.map((a) => (
        <li key={a.user_id} className="flex items-center justify-between gap-3">
          <span className="min-w-0 text-ink">
            {a.name}
            {a.note && <span className="block text-xs text-muted">{a.note}</span>}
          </span>
          <b className="shrink-0 text-heading">{rupiah(a.left)}</b>
        </li>
      ))}
    </ul>
  );
}

/** Di dompet Pribadi: semua buku yang uangnya bercampur dengan uang saya, dua arah dalam satu kartu. */
export function MixedMoney({ rows }: { rows: { id: string; emoji: string; name: string; adv: number; held: number; href: string }[] }) {
  if (!rows.length) return null;
  return (
    <section className="card mt-4 p-4">
      <h2 className="text-sm font-bold text-heading">🤝 Uang Anda dan usaha</h2>
      <ul className="mt-1 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={r.href} className="flex items-center gap-3 py-3 hover:text-brand">
              <span className="min-w-0 flex-1 text-sm">
                <b className="block truncate text-heading">{r.emoji} {r.name}</b>
                {r.adv > 0 && <span className="mt-1 flex justify-between gap-3 text-muted"><span>Uang Anda di sana</span><b className="shrink-0 text-heading">{rupiah(r.adv)}</b></span>}
                {r.held > 0 && <span className="mt-1 flex justify-between gap-3 text-muted"><span>Uangnya di kantong Anda</span><b className="shrink-0 text-heading">{rupiah(r.held)}</b></span>}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
