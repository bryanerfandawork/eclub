import { Part, Wait } from "@/components/part";
import { PageHeader } from "@/components/ui";
import { DayAiCard } from "@/components/day/day-ai";
import { GuideParts } from "@/components/day/guide-parts";
import { Hours } from "@/components/day/hours";
import { NowSection } from "@/components/day/now-section";
import { Picks } from "@/components/day/picks";
import { canOwnHours, getBestHours, getDayAi, getDayGuide } from "@/lib/day-guide-server";

export const metadata = { title: "Panduan hari" };

/** Panduan hari (Ridha, 1 Jan 2027): satu hal sekarang, 1 sampai 3 hal penting, lalu empat bagian hari. */
export default function PanduanHariPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Panduan hari" desc="Empat bagian hari, tanpa jadwal yang kaku. Isinya dari rencana, tugas, dan kebiasaan Anda sendiri." />
      <Part wait={<Wait h="h-40" />}><NowSection page /></Part>
      <Part wait={<Wait h="h-64" />}><Guide /></Part>
      <Part quiet><Ai /></Part>
      <Part quiet><OwnHours /></Part>
    </div>
  );
}

async function Guide() {
  const g = await getDayGuide();
  const kept = g.list.filter((i) => i.pick && i.done).map((i) => ({ id: i.id, title: i.title, note: i.note }));
  return (
    <>
      <Picks key={g.picks.join()} choices={g.choices} picks={g.picks} kept={kept} />
      <GuideParts list={g.list} part={g.part} starts={g.starts} />
    </>
  );
}

async function Ai() {
  const [{ saved, access }, g] = await Promise.all([getDayAi(), getDayGuide()]);
  if (access === "off") return null;
  return <DayAiCard saved={saved} access={access} choices={g.choices} best={access === "on" ? await getBestHours(g.starts).catch(() => null) : null} />;
}

async function OwnHours() {
  const [g, full] = await Promise.all([getDayGuide(), canOwnHours()]);
  return <Hours key={g.starts.join()} starts={g.starts} full={full} />;
}
