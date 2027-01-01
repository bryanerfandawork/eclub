import Link from "next/link";
import { Lock } from "lucide-react";
import { TemanTumbuh } from "./teman-tumbuh";
import { INSIGHTS } from "@/lib/disc/insights";
import { JALUR, JALUR_HREF, JALUR_NAME } from "@/lib/jalur/data";
import type { JalurRow } from "@/lib/jalur/server";
import { eightWheel } from "@/lib/assessments/eight-wheel";
import { WHEEL_AREAS } from "@/lib/types";
import { SEF_STEPS } from "@/lib/sef";
import type { AvatarConfig } from "@/lib/avatar";
import type { DiscResult } from "@/lib/disc/score";
import type { Placement } from "@/lib/placement";

const RETEST_DAYS = 90;
const stale = (iso?: string | null) => !!iso && Date.now() - new Date(iso).getTime() > RETEST_DAYS * 86_400_000;

function Bars({ items }: { items: { label: string; value: number }[] }) {
  return (
    <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
      {items.map((x) => (
        <div key={x.label} className="min-w-0">
          <p className="flex justify-between gap-1 text-[10px] text-white/75">
            <span className="truncate">{x.label}</span>
            <b className="text-white">{Math.round(x.value * 10) / 10}</b>
          </p>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(4, Math.min(100, x.value * 10))}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Slot({ title, desc, href, locked, cta }: { title: string; desc: string; href: string; locked: boolean; cta: string }) {
  return (
    <Link href={href} className="mt-2 flex items-center gap-3 rounded-xl border border-dashed border-white/25 px-3 py-2.5 text-xs hover:bg-white/10">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-base">{locked ? <Lock className="h-4 w-4 text-gold" /> : "＋"}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-white">{title}</b>
        <span className="block text-white/65">{desc}</span>
      </span>
      <span className="shrink-0 font-semibold text-gold">{locked ? "Plus ›" : cta}</span>
    </Link>
  );
}

/**
 * Kartu Karakter di Taman Tumbuh (Ridha, 13 Des 2026): hasil tes jadi "statistik karakter" seperti di game.
 *  - Jenis karakter = People Style (Plus), kekuatan usaha = Business Skills (Plus),
 *    bakat = Talent Type (Plus), keseimbangan hidup = Life Balance (Plus), wilayah = Growth Stage (Gratis).
 *  - Slot kosong mengajak mengisi tes; hasil lebih dari 90 hari diberi tanda "Waktunya tes ulang".
 */
export function CharacterCard({
  a,
  disc,
  discLocked,
  jalur,
  jalurLocked,
  ew,
  ewLocked,
  wheel,
  wheelLocked,
  placement,
}: {
  a: AvatarConfig;
  disc: { result: DiscResult; created_at: string } | null;
  discLocked: boolean;
  jalur: JalurRow | null;
  jalurLocked: boolean;
  ew: { scores: Record<string, number>; created_at: string } | null;
  ewLocked: boolean;
  wheel: { scores: Record<string, number>; created_at: string } | null;
  wheelLocked: boolean;
  placement: Placement | null;
}) {
  const p = disc?.result.natural.primary;
  const ins = p ? INSIGHTS[p] : null;
  const region = placement === "spark" ? "Spark (titik awal)" : (SEF_STEPS.find((s) => s.key === placement)?.name ?? null);
  const retest = stale(ew?.created_at) || stale(wheel?.created_at) || stale(disc?.created_at) || stale(jalur?.created_at);
  const filled = [disc, jalur, ew, wheel, placement].filter(Boolean).length;
  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#2A1416] via-brand-deep to-brand p-5 text-white shadow-soft">
      <div className="flex items-center gap-3 pr-16">
        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/10">
          <TemanTumbuh a={a} mood="senang" size={52} still className="mt-3" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-widest text-gold uppercase">Kartu Karakter</p>
          <p className="truncate text-lg font-extrabold">{a.name}</p>
          <p className="text-[11px] text-white/70">{filled}/5 statistik terisi</p>
        </div>
              </div>
      {retest && <p className="mt-2 inline-block rounded-full bg-gold px-2 py-1 text-[10px] font-bold text-brand-deep">Waktunya tes ulang</p>}

      <div className="mt-4 space-y-4">
        <div>
          <p className="text-[11px] font-bold tracking-wide text-white/60 uppercase">Jenis karakter</p>
          {ins ? (
            <Link href="/gaya-diri" className="mt-1 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 hover:bg-white/15">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: ins.color }} />
              <span className="min-w-0 flex-1">
                <b className="block">{ins.tagline}</b>
                <span className="block text-[11px] text-white/70">{ins.name}</span>
              </span>
              <span className="text-xs text-gold">Detail ›</span>
            </Link>
          ) : (
            <Slot title="People Style" desc="24 nomor, sekitar 10 menit" href="/gaya-diri" locked={discLocked} cta="Isi tes ›" />
          )}
        </div>

        <div>
          <p className="text-[11px] font-bold tracking-wide text-white/60 uppercase">Talent Type</p>
          {jalur ? (
            <Link href={JALUR_HREF} className="mt-1 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 hover:bg-white/15">
              <span className="text-xl" aria-hidden>{JALUR[jalur.result.rank[0]].emoji}</span>
              <span className="min-w-0 flex-1">
                <b className="block">{JALUR[jalur.result.rank[0]].name}</b>
                <span className="block text-[11px] text-white/70">{JALUR[jalur.result.rank[0]].job}</span>
              </span>
              <span className="text-xs text-gold">Detail ›</span>
            </Link>
          ) : (
            <Slot title={JALUR_NAME} desc="28 pilihan, sekitar 5 menit" href={JALUR_HREF} locked={jalurLocked} cta="Isi tes ›" />
          )}
        </div>

        <div>
          <p className="text-[11px] font-bold tracking-wide text-white/60 uppercase">Kekuatan usaha · Business Skills</p>
          {ew ? (
            <Link href="/assessment/8-wheel-entrepreneur" className="block">
              <Bars items={eightWheel.dimensions.map((d) => ({ label: d.short ?? d.label, value: Number(ew.scores[d.key] ?? 0) }))} />
            </Link>
          ) : (
            <Slot title="Business Skills" desc="40 pernyataan, sekitar 8 menit" href="/assessment/8-wheel-entrepreneur" locked={ewLocked} cta="Isi tes ›" />
          )}
        </div>

        <div>
          <p className="text-[11px] font-bold tracking-wide text-white/60 uppercase">Keseimbangan hidup · Life Balance</p>
          {wheel ? (
            <Link href="/wheel-of-life" className="block">
              <Bars items={WHEEL_AREAS.map((w) => ({ label: w.label.split(" & ")[0], value: Number(wheel.scores[w.key] ?? 0) }))} />
            </Link>
          ) : (
            <Slot title="Life Balance" desc="8 area hidup, 2 menit, ulangi tiap bulan" href="/wheel-of-life" locked={wheelLocked} cta="Isi ›" />
          )}
        </div>

        <div>
          <p className="text-[11px] font-bold tracking-wide text-white/60 uppercase">Wilayah</p>
          {region ? (
            <Link href="/posisi" className="mt-1 flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-sm hover:bg-white/15">
              <b>{region}</b>
              <span className="text-xs text-gold">Cek lagi ›</span>
            </Link>
          ) : (
            <Slot title="Growth Stage" desc="3 menit, gratis" href="/posisi" locked={false} cta="Mulai ›" />
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/15 pt-3 text-xs font-semibold text-gold">
        <Link href="/siapa-saya">Arti gabungan hasilku ›</Link>
        <Link href="/potensi">Lihat bekal & potensiku ›</Link>
        <Link href="/my-life">Nilai hidupku ›</Link>
      </div>
    </section>
  );
}
