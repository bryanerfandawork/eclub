import Link from "next/link";

/** Tab atas menu Aktivitas: Linimasa (momen teman, ala Path) + Kelola (aktivitas & tim). */
export function AktivitasTabs({ active, badge = 0 }: { active: "linimasa" | "kelola"; badge?: number }) {
  const tab = (href: string, key: "linimasa" | "kelola", label: string, n = 0) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`relative flex-1 rounded-xl px-4 py-2 text-center text-sm font-bold transition ${active === key ? "bg-brand text-white shadow-sm" : "text-muted hover:text-heading"}`}
    >
      {label}
      {n > 0 && <span className="ml-1.5 rounded-full bg-gold px-1.5 text-[11px] text-heading">{n}</span>}
    </Link>
  );
  return (
    <div className="mb-5 flex gap-1 rounded-2xl border border-line bg-white p-1">
      {tab("/tim/linimasa", "linimasa", "Linimasa", badge)}
      {tab("/tim", "kelola", "Kelola aktivitas")}
    </div>
  );
}
