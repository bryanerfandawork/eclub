import { getDayGuide } from "@/lib/day-guide-server";
import { NowCard } from "./now-card";

export async function NowSection({ page }: { page?: boolean }) {
  const g = await getDayGuide();
  const mine = g.list.filter((i) => i.kind !== "acara" && i.kind !== "tutup" && i.id !== "langkah");
  return <NowCard key={`${g.next[0]?.id}-${g.picks.length}`} next={g.next} part={g.part} left={g.closed ? 0 : mine.filter((i) => !i.done).length} total={mine.length} page={page} team={g.list.some((i) => i.part === "tim" && i.kind !== "mimpi")} />;
}
