import Link from "next/link";
import { ChevronDown } from "lucide-react";

export type MenuItem = { href: string; emoji: string; label: string; note?: string; alert?: boolean };

function Tile({ item }: { item: MenuItem }) {
  return (
    <Link href={item.href} className="flex min-h-[92px] flex-col items-center justify-start gap-1 rounded-xl bg-paper px-1.5 py-3 text-center hover:bg-gold-soft/50">
      <span className="text-2xl" aria-hidden>{item.emoji}</span>
      <b className="text-[13px] leading-tight text-heading">{item.label}</b>
      {item.note && <span className={`text-xs leading-tight ${item.alert ? "font-semibold text-danger" : "text-muted"}`}>{item.note}</span>}
    </Link>
  );
}

/**
 * Satu-satunya tempat menu di /keuangan (Ridha, 24 Des 2026): yang sering dipakai langsung terlihat,
 * yang jarang ada di "Menu lainnya". Fitur keuangan baru: tambah di sini, bukan kartu baru di halaman.
 */
export function MoneyMenu({ groups, more }: { groups: { title: string; items: MenuItem[] }[]; more: MenuItem[] }) {
  const alerts = more.filter((m) => m.alert && m.note);
  return (
    <section className="card mt-4 p-4">
      {groups.map((g, i) => (
        <div key={g.title} className={i ? "mt-4" : ""}>
          <h2 className="mb-2 truncate text-sm font-bold text-heading">{g.title}</h2>
          <div className="grid grid-cols-3 gap-2">
            {g.items.map((m) => (
              <Tile key={m.label} item={m} />
            ))}
          </div>
        </div>
      ))}
      <details className="group mt-2">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-1 py-2.5 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
          <span>
            Menu lainnya
            {alerts.length > 0 && <span className="block text-xs font-semibold text-danger group-open:hidden">{alerts.map((m) => `${m.label}: ${m.note}`).join(" · ")}</span>}
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180" />
        </summary>
        <div className="grid grid-cols-3 gap-2">
          {more.map((m) => (
            <Tile key={m.label} item={m} />
          ))}
        </div>
      </details>
    </section>
  );
}
