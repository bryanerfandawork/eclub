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

/**
 * Di Hari ini: satu hal terpenting di atas, lalu semua yang butuh perhatian terbuka di bawahnya, satu kartu (Ridha, 1 Jan 2027).
 * Dulu dua kartu, padahal ACC dan tagihan muncul di keduanya. Langkah mimpi tidak diulang: tombolnya sudah ada di kartu mimpi.
 */
export async function NowTop() {
  const { g, left, total, team } = await load();
  const next = g.next.filter((i) => i.id !== "langkah");
  return <NowCard key={`${next[0]?.id}-${g.picks.length}`} next={next} part={g.part} left={left} total={total} team={team} inner />;
}
