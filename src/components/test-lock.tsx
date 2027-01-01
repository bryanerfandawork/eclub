import { Lock } from "lucide-react";
import { PlusLock } from "@/components/plus-lock";
import { TESTS, type TestKey } from "@/lib/siapa";

/** Tes yang terkunci di paket Gratis: gunanya dan contoh hasil terlihat, langkahnya tersamar. */
export function TestLock({ test }: { test: TestKey }) {
  const t = TESTS[test];
  return (
    <>
      <section className="card mx-auto mb-4 max-w-xl p-5">
        <p className="eyebrow">Contoh hasil {t.name}</p>
        <p className="mt-2 text-[17px] leading-relaxed font-semibold text-heading">{t.sample}</p>
        <div className="relative mt-3 overflow-hidden rounded-2xl bg-gold-soft p-4">
          <p className="text-[15px] leading-relaxed text-ink blur-[5px] select-none" aria-hidden>{t.then}</p>
          <p className="absolute inset-0 flex items-center justify-center gap-2 px-3 text-center text-sm font-bold text-brand"><Lock className="h-4 w-4 shrink-0" /> Langkah untuk Anda terbuka di Plus</p>
        </div>
      </section>
      <PlusLock title={t.question} desc={t.use} points={t.when.map((w) => `Membantu saat: ${w.charAt(0).toLowerCase()}${w.slice(1)}`)} />
    </>
  );
}
