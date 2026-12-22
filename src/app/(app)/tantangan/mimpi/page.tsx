import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { YearCard } from "@/components/game/year-card";
import { aiConfigured } from "@/lib/ai";
import { getDreams } from "@/lib/data";
import { getYearChallenge } from "@/lib/game-server";
import { getLimit } from "@/lib/plans";

export const metadata = { title: "Wujudkan mimpi" };

/** Tantangan "Wujudkan mimpi" 1/3/5 tahun (dulu kartu Tantangan Tahunan di Taman). Data & aturan: lib/year-challenge.ts. */
export default async function WujudkanMimpiPage() {
  const [y, dreams, coach] = await Promise.all([getYearChallenge(), getDreams(), getLimit("ai_coach")]);
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/tantangan" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ArrowLeft className="h-4 w-4" /> Semua tantangan
      </Link>
      <YearCard y={y} dreams={dreams.filter((d) => d.status !== "paused").map((d) => ({ id: d.id, title: d.title }))} ai={!aiConfigured() ? "off" : coach === 0 ? "locked" : "on"} />
    </div>
  );
}
