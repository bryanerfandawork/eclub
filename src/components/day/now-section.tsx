import { getDayGuide } from "@/lib/day-guide-server";
import { NowCard } from "./now-card";

async function load() {
  const g = await getDayGuide();
  const mine = g.list.filter((i) => i.kind !== "acara" && i.kind !== "tutup" && i.id !== "langkah");
  return { g, left: g.closed ? 0 : mine.filter((i) => !i.done).length, total: mine.length, team: g.list.some((i) => i.part === "tim" && i.kind !== "mimpi") };
}

/** "Sekarang ngapain?" lengkap, di halaman Panduan hari. */
export async function NowSection({ page }: { page?: boolean }) {
  const { g, left, total, team } = await load();
  return <NowCard key={`${g.next[0]?.id}-${g.picks.length}`} next={g.next} part={g.part} left={left} total={total} page={page} team={team} />;
}

/** Di Hari ini cukup satu baris, tombolnya muncul setelah ditekan (Ridha, 1 Jan 2027). Langkah mimpi tidak diulang: tombolnya sudah ada di kartu mimpi. */
export async function NowLine() {
  const { g, left, total, team } = await load();
  const next = g.next.filter((i) => i.id !== "langkah");
  return (
    <details className="group rounded-2xl bg-brand text-white shadow-soft">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="text-xl" aria-hidden>🧭</span>
        <span className="min-w-0 flex-1">
          <b className="block text-sm">Sekarang ngapain?</b>
          <span className="line-clamp-1 text-xs text-white/80 group-open:hidden">{next[0]?.title ?? (total ? "Semua sudah beres 🎉" : "Belum ada rencana hari ini")}</span>
        </span>
        <span className="shrink-0 text-xs font-bold text-gold group-open:hidden">Buka ›</span>
        <span className="hidden shrink-0 text-xs font-bold text-white/80 group-open:inline">Tutup</span>
      </summary>
      <NowCard key={`${next[0]?.id}-${g.picks.length}`} next={next} part={g.part} left={left} total={total} team={team} inner />
    </details>
  );
}
