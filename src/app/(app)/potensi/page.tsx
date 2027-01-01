import { getLimit } from "@/lib/plans";
import Link from "next/link";
import { AskAi } from "@/components/ai/ask-ai";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { JalurSummary } from "@/components/jalur/summary";
import { getJalur } from "@/lib/jalur/server";
import { DiscSummary } from "@/components/disc-summary";
import { getDiscResult } from "@/lib/disc/server";
import { EMPTY_PROFILE } from "@/lib/income";
import { getIncomeProfile } from "@/lib/income-server";
import { getAssessmentResults } from "@/lib/data";
import { PotensiForm } from "./client";

export const metadata = { title: "Potensi Diri" };

export default async function PotensiPage() {
  const [saved, disc, ew, jalur, jalurLimit] = await Promise.all([getIncomeProfile(), getDiscResult(), getAssessmentResults("8-wheel-entrepreneur", 1), getJalur(), getLimit("jalur_test")]);
  return (
    <>
      <PageHeader eyebrow="Langkah 3 · Potensi Diri" title="Kenali bekal Anda" desc="People Style, minat dan bakat, kekuatan dan kelemahan, serta aset yang sudah Anda punya. Semua dengan pilihan cepat, tidak perlu menulis panjang." action={<AskAi mode="coach" q="Dari People Style, minat, kekuatan, kelemahan, dan aset saya, apa peluang terbaik yang cocok untuk saya? Buatkan analisis SWOT singkat dan 3 langkah pertama.">Coach AI</AskAi>} />
      <div id="gaya" className="grid scroll-mt-20 gap-4 md:grid-cols-2">
        <JalurSummary locked={jalurLimit === 0} result={jalur?.result ?? null} className="md:col-span-2" />
        <DiscSummary result={disc?.result ?? null} />
        <Link href="/assessment/8-wheel-entrepreneur" className="card flex items-center gap-4 p-6 transition hover:border-gold">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">🛞</span>
          <span className="min-w-0 flex-1">
            <span className="eyebrow block">Business Skills</span>
            <b className="mt-0.5 block text-heading">{ew[0] ? "Sudah diisi · lihat hasil" : "Ukur 8 keterampilan usaha Anda"}</b>
            <span className="block text-sm text-muted">Opsional, sangat berguna bagi yang punya atau merintis usaha.</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
        </Link>
      </div>
      <Link href="/siapa-saya" className="btn-ghost mt-4 w-full">Growth Compass: arti dan kesimpulan semua tes <ArrowRight className="h-4 w-4" /></Link>
      <PotensiForm initial={saved ?? EMPTY_PROFILE} isNew={!saved} />
    </>
  );
}
