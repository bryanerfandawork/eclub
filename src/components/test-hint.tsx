import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SIAPA_HREF, TESTS, type TestKey } from "@/lib/siapa";

/** Satu baris di atas setiap tes: tes ini menjawab apa, dan tautan ke penjelasan kelima tes. */
export function TestHint({ test }: { test: TestKey }) {
  const t = TESTS[test];
  return (
    <Link href={`${SIAPA_HREF}?tes=${test}#${test}`} className="mb-5 flex min-h-[56px] items-center gap-3 rounded-2xl bg-gold-soft px-4 py-3 transition hover:brightness-95 print:hidden">
      <span className="text-2xl" aria-hidden>{t.emoji}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] leading-snug text-heading">{t.name} · {t.tag}</b>
        <span className="block text-xs text-muted">Apa bedanya dengan tes lain?</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-brand" />
    </Link>
  );
}
