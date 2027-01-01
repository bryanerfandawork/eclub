import Link from "next/link";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { Info } from "@/components/info";
import type { AvatarConfig } from "@/lib/avatar";
import type { DreamDay } from "@/lib/dream-daily-server";
import { DreamHero } from "./dream-hero";
import { DreamSeeds } from "./dream-seeds";

/** Mimpi lengkap di Taman, di atas Tahap saya (Ridha, 1 Jan 2027). Peta Mimpi yang lama menjadi deretan titik di bawah gambarnya. */
export function DreamGarden({ list, a, islam, lite }: { list: DreamDay[]; a: AvatarConfig; islam: boolean; lite: boolean }) {
  const many = list.length > 1;
  return (
    <section id="mimpi" className="scroll-mt-24">
      <div id="peta" className="mb-3 flex scroll-mt-24 items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-heading">Mimpi saya<Info>Setiap titik adalah satu langkah. Selesaikan langkahnya, {a.name} ikut maju sampai ke tujuan, dan gambarnya makin jelas.{many ? " Geser ke samping untuk melihat mimpi lain." : ""}</Info></h2>
        {list.length > 0 && <Link href="/goals" className="shrink-0 text-sm font-semibold text-brand">Semua{many ? ` (${list.length})` : ""} ›</Link>}
      </div>
      {!list.length ? (
        <DreamSeeds islam={islam} />
      ) : (
        <div className={many ? "no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0" : ""}>
          {list.map((d) => (
            <div key={d.dream.id} className={many ? "w-[90%] shrink-0 snap-start sm:w-[75%]" : ""}>
              <DreamHero d={d} tag={many} face={<TemanTumbuh a={a} mood="ceria" size={34} still className="-mb-0.5" />} />
            </div>
          ))}
        </div>
      )}
      {lite && list.length > 0 && (
        <Link href="/fitur-plus" className="mt-3 block rounded-2xl border border-dashed border-gold/60 px-4 py-3 text-center text-xs font-semibold text-brand hover:bg-gold-soft/40">
          🔒 Punya lebih dari 1 mimpi? Plus membuka mimpi tanpa batas ›
        </Link>
      )}
    </section>
  );
}
