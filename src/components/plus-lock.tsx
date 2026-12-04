import Link from "next/link";
import { Crown, Lock, Sparkles } from "lucide-react";
import { aiConfigured } from "@/lib/ai";
import { getTrial } from "@/lib/trial";
import { TrialButton } from "./trial-button";

/** Kotak "khusus Plus" untuk fitur yang terkunci di paket gratis. Bila member memenuhi syarat, langsung tawarkan Trial Plus. */
export async function PlusLock({ title, desc, points = [] }: { title: string; desc: string; points?: string[] }) {
  const trial = await getTrial();
  return (
    <section className="card mx-auto max-w-xl p-6 text-center">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gold-soft text-brand">
        <Lock className="h-7 w-7" />
      </div>
      <p className="eyebrow mt-4">Khusus EClub Plus{aiConfigured() ? " & Pro AI" : ""}</p>
      <h2 className="mt-1 text-lg font-bold text-heading">{title}</h2>
      <p className="mt-2 text-sm text-muted">{desc}</p>
      {points.length > 0 && (
        <ul className="mx-auto mt-4 max-w-sm space-y-1.5 text-left text-sm text-ink">
          {points.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" /> {p}
            </li>
          ))}
        </ul>
      )}
      <div className="mx-auto mt-5 max-w-sm space-y-2">
        {trial.state === "eligible" ? (
          <>
            <TrialButton days={trial.days} />
            <p className="text-[11px] text-muted">Anda memenuhi syarat Trial Plus: gratis, sekali per akun.</p>
          </>
        ) : (
          <Link href="/paket" className="btn-gold w-full">
            <Crown className="h-4 w-4" /> Buka dengan EClub Plus
          </Link>
        )}
        {aiConfigured() && (
          <Link href="/paket#pro-ai" className="flex items-center justify-center gap-1.5 pt-1 text-xs font-semibold text-brand hover:underline">
            <Sparkles className="h-3.5 w-3.5 text-gold" /> Atau langsung EClub Pro AI: semua fitur Plus + asisten AI
          </Link>
        )}
      </div>
    </section>
  );
}
