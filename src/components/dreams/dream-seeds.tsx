import Link from "next/link";
import { DreamScene } from "./scene";

/** Benih mimpi untuk yang belum punya. Kuncinya sama dengan contoh di lib/dream-templates.ts. */
const SEEDS = [
  { key: "umroh", label: "🕋 Umroh", faith: true },
  { key: "rumah", label: "🏠 Rumah" },
  { key: "usaha", label: "🏪 Usaha" },
  { key: "utang", label: "🕊️ Bebas utang" },
  { key: "liburan", label: "🏝️ Liburan" },
  { key: "pendidikan", label: "🎓 Sekolah anak" },
];
const ASK = "Kalau uang sudah rapi, ingin dipakai untuk apa?";

/** Yang belum punya mimpi dibuka dengan pertanyaan yang akrab, yaitu uang. `small` untuk Hari ini: pilihannya digeser, satu baris saja. */
export function DreamSeeds({ islam, small }: { islam: boolean; small?: boolean }) {
  const chip = "inline-flex min-h-11 shrink-0 items-center rounded-full border border-line px-4 text-sm font-semibold text-heading hover:border-gold";
  const list = (
    <>
      {SEEDS.filter((s) => !s.faith || islam).map((s) => (
        <Link key={s.key} href={`/goals/baru?pilih=${s.key}`} className={chip}>{s.label}</Link>
      ))}
      <Link href="/goals/baru" className={chip}>✏️ Lainnya</Link>
    </>
  );
  const help = <Link href="/goals/baru?bantu=1" className="mt-2 flex min-h-10 items-center text-sm font-semibold text-brand">Belum tahu? Jawab 3 pertanyaan, sekitar 1 menit ›</Link>;
  if (small)
    return (
      <section id="mimpi" className="card scroll-mt-24 p-4 pb-2" aria-label="Mulai dari satu mimpi">
        <b className="text-heading">✨ {ASK}</b>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">{list}</div>
        {help}
      </section>
    );
  return (
    <section className="card overflow-hidden p-0" aria-label="Mulai dari satu mimpi">
      <div className="relative h-36">
        <DreamScene scene="puncak" glow={35} className="block h-full w-full" />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <b className="absolute inset-x-4 bottom-3 text-lg leading-tight text-white">{ASK}</b>
      </div>
      <div className="p-4 pb-2">
        <div className="flex flex-wrap gap-2">{list}</div>
        {help}
      </div>
    </section>
  );
}
