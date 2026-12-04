import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

/** Ajakan singkat ke Pro AI di dalam fitur lain (Hari ini, Evaluasi, dll.). Hanya dipakai bila AI menyala & member belum Pro. */
export function ProTeaser({ title, desc, href = "/asisten", cta = "Lihat Pro AI" }: { title: string; desc: string; href?: string; cta?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-deep to-brand px-4 py-3 text-sm text-white shadow-soft transition hover:brightness-110">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold text-heading">
        <Sparkles className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block">{title}</b>
        <span className="block text-xs text-white/75">{desc}</span>
      </span>
      <span className="hidden shrink-0 items-center gap-1 text-xs font-bold text-gold sm:flex">
        {cta} <ArrowRight className="h-3.5 w-3.5" />
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-gold sm:hidden" />
    </Link>
  );
}
