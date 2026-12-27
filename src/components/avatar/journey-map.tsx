import { compactRupiah } from "@/lib/format";
import Link from "next/link";
import { Info } from "@/components/info";
import { Check, Lock, Plus } from "lucide-react";
import { TemanTumbuh } from "./teman-tumbuh";
import { SEF_STEPS, SPARK, phaseName, type SefStepKey } from "@/lib/sef";
import { DREAM_ICON, type DreamPath } from "@/lib/journey-map";
import type { AvatarConfig } from "@/lib/avatar";
import type { Placement } from "@/lib/placement";

const LANDMARK: Record<"spark" | SefStepKey, string> = {
  spark: "🔥",
  personal_mapping: "🧭",
  acquisition: "🎯",
  systemation: "⚙️",
  transformation: "🚀",
  investation: "🌳",
};

/** Jalur satu mimpi: Mulai → langkah-langkah → tujuan. Avatar berdiri di langkah yang sedang dikerjakan. */
function Bar({ label, value, note }: { label: string; value: number | null; note: string }) {
  return (
    <div>
      <p className="flex items-center justify-between text-[11px] text-muted">
        <span>
          <b className="text-heading">{label}</b> · {note}
        </span>
        {value !== null && <b className="text-heading">{value}%</b>}
      </p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper">
        <div className={`h-full rounded-full ${value === null ? "" : "bg-gradient-to-r from-gold to-brand"}`} style={{ width: `${value === null ? 0 : Math.max(value, 2)}%` }} />
      </div>
    </div>
  );
}

function DreamTrail({ p, a }: { p: DreamPath; a: AvatarConfig }) {
  const doneCount = p.steps.filter((s) => s.done).length;
  const cur = p.steps.findIndex((s) => !s.done);
  // Tampilkan paling banyak 5 titik di sekitar posisi sekarang supaya tetap ringkas di HP.
  const from = Math.max(0, Math.min((cur === -1 ? p.steps.length : cur) - 2, p.steps.length - 5));
  const shown = p.steps.slice(from, from + 5);
  const allDone = p.steps.length > 0 && cur === -1;
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/goals/${p.id}`} className="min-w-0 font-bold text-heading hover:text-brand">
          <span className="block text-[10px] font-semibold tracking-wide text-gold uppercase">{p.category}</span>
          <span className="line-clamp-1">{p.title}</span>
        </Link>
        <span className="shrink-0 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-heading">{p.pct}%</span>
      </div>
      <div className="mt-3 flex items-end gap-0 overflow-x-auto pb-1">
        <Node label={from > 0 ? `✓ ${from} langkah` : "Mulai"} kind="start" />
        {shown.map((s, i) => {
          const idx = from + i;
          return (
            <div key={s.id} className="flex items-end">
              <Line done={s.done || idx < cur} />
              <Node label={s.title} kind={s.done ? "done" : idx === cur ? "now" : "todo"} avatar={idx === cur ? a : undefined} href={`/goals/${p.id}`} />
            </div>
          );
        })}
        {p.steps.length === 0 && (
          <>
            <Line done={false} />
            <Node label="Tambah langkah" kind="add" href={`/goals/${p.id}`} avatar={a} />
          </>
        )}
        <Line done={allDone} />
        <Node label={p.emergency ? "Dana aman" : "Tujuan"} kind="goal" icon={DREAM_ICON[p.category] ?? "⭐"} avatar={allDone ? a : undefined} href={`/goals/${p.id}`} />
      </div>
      {p.steps.length > 0 && (
        <p className="mt-1 text-xs text-muted">{allDone ? "Semua langkah selesai. Tambah langkah atau tandai tercapai 🎉" : `Berikutnya: ${p.steps[cur]?.title}`}</p>
      )}
      {/* Grafik capaian (pindahan slider mimpi dari Hari ini, 13 Des 2026): dana terkumpul + langkah selesai. */}
      {(p.target || p.steps.length > 0) && (
        <div className="mt-3 space-y-2 border-t border-line pt-3">
          {p.target ? <Bar label="Dana" value={p.fundPct} note={`${compactRupiah(p.saved)} dari ${compactRupiah(p.target)}`} /> : null}
          {p.steps.length > 0 && <Bar label="Langkah" value={p.stepPct} note={`${doneCount} dari ${p.steps.length}`} />}
        </div>
      )}
    </div>
  );
}

function Line({ done }: { done: boolean }) {
  return <span className={`mb-[14px] h-1 w-6 shrink-0 rounded-full sm:w-10 ${done ? "bg-gold" : "bg-line"}`} />;
}

function Node({ label, kind, avatar, icon, href }: { label: string; kind: "start" | "done" | "now" | "todo" | "goal" | "add"; avatar?: AvatarConfig; icon?: string; href?: string }) {
  const dot =
    kind === "goal" ? (
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand text-xl shadow-soft ring-2 ring-gold">{icon}</span>
    ) : kind === "start" ? (
      <span className="grid h-7 w-7 place-items-center rounded-full bg-paper text-xs ring-2 ring-line">🏁</span>
    ) : kind === "done" ? (
      <span className="grid h-7 w-7 place-items-center rounded-full bg-gold text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>
    ) : kind === "add" ? (
      <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-dashed border-gold text-brand"><Plus className="h-4 w-4" /></span>
    ) : (
      <span className={`h-7 w-7 rounded-full ring-2 ${kind === "now" ? "bg-white ring-brand" : "bg-white ring-line"}`} />
    );
  const body = (
    <span className="flex w-16 shrink-0 flex-col items-center text-center sm:w-20">
      {avatar && <TemanTumbuh a={avatar} mood="ceria" size={38} className="-mb-1" />}
      {dot}
      <span className={`mt-1 line-clamp-2 text-[10px] leading-tight ${kind === "now" || kind === "goal" ? "font-bold text-heading" : "text-muted"}`}>{label}</span>
    </span>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

const REGIONS = [{ key: "spark" as const, name: SPARK.name, sub: SPARK.sub, phase: "" }, ...SEF_STEPS.map((s) => ({ key: s.key, name: s.name, sub: s.desc, phase: phaseName(s.phase) }))];

/** Peta wilayah SEF: Spark → 5 langkah. Avatar berdiri di posisi hasil Cek Posisi. */
function Regions({ placement, a, stepPct, full }: { placement: Placement | null; a: AvatarConfig; stepPct: Partial<Record<SefStepKey, number | null>>; full: boolean }) {
  const list = REGIONS;
  const here = placement ? list.findIndex((r) => r.key === placement) : 0;
  // Gratis: terbuka sampai wilayah tempat avatar berada (minimal Spark + Personal Mapping). Plus: semua terbuka.
  const openUpTo = full ? list.length - 1 : Math.max(1, here);
  // Cukup posisi sekarang + tujuan berikutnya. Wilayah lain dilipat supaya halaman tidak panjang.
  const near = Math.min(Math.max(here, 0), list.length - 2);
  const rows = list.map((r, i) => {
        const fog = i > openUpTo;
        const isHere = i === here;
        const pct = r.key === "spark" ? null : stepPct[r.key as SefStepKey];
        return (
          <li key={r.key} className={`relative flex items-center gap-3 ${i % 2 ? "sm:pl-10" : ""}`}>
            <span className={`relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl shadow-soft ${fog ? "bg-line/60 grayscale" : i < here ? "bg-gold-soft" : isHere ? "bg-brand ring-4 ring-gold/40" : "bg-white"}`}>
              {fog ? <Lock className="h-5 w-5 text-muted" /> : LANDMARK[r.key]}
            </span>
            {fog ? (
              <Link href="/fitur-plus" className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border border-dashed border-gold/60 bg-white/60 px-4 py-3 backdrop-blur-sm hover:bg-gold-soft/50">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-heading/50 blur-[2px] select-none">{r.name}</span>
                  <span className="text-xs font-bold text-brand">🔒 Wilayah berkabut · Buka dengan Plus</span>
                </span>
              </Link>
            ) : (
              <Link href={r.key === "spark" ? "/my-life" : "/learn"} className={`flex min-w-0 flex-1 items-center gap-2 rounded-2xl border px-4 py-3 transition hover:shadow-soft ${isHere ? "border-gold bg-gold-soft/60" : "border-line bg-white"}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-bold tracking-wider text-gold uppercase">{r.phase || "Titik awal"}</span>
                  <span className="block font-bold text-heading">{r.name}</span>
                  {isHere && <span className="block text-xs font-semibold text-brand">Anda di sini</span>}
                  {pct != null && (
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                        <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(pct, 2)}%` }} />
                      </span>
                      <span className="text-[10px] font-semibold text-muted">kelas {pct}%</span>
                    </span>
                  )}
                </span>
                {isHere && <TemanTumbuh a={a} mood="ceria" size={44} />}
              </Link>
            )}
          </li>
        );
      });
  const line = <span aria-hidden className="absolute top-6 bottom-6 left-[27px] w-1 rounded-full bg-gradient-to-b from-gold via-gold/60 to-line" />;
  return (
    <>
      <ol className="relative space-y-3">
        {line}
        {rows.slice(near, near + 2)}
      </ol>
      <details className="group mt-3">
        <summary className="cursor-pointer list-none rounded-xl py-2 text-center text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Lihat semua wilayah ({list.length})</span>
          <span className="hidden group-open:inline">Tutup</span>
        </summary>
        <ol className="relative mt-2 space-y-3">
          {line}
          {rows}
        </ol>
      </details>
    </>
  );
}

export function JourneyMap({ paths, a, placement, stepPct, full, lite }: { paths: DreamPath[]; a: AvatarConfig; placement: Placement | null; stepPct: Partial<Record<SefStepKey, number | null>>; full: boolean; lite: boolean }) {
  return (
    <div className="space-y-6">
      <section id="peta" className="scroll-mt-24">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-heading">Peta Mimpi<Info>Setiap langkah mimpi adalah satu titik. Selesaikan langkahnya, {a.name} ikut maju sampai ke tujuan.{paths.length > 1 ? " Geser kartunya ke samping untuk melihat mimpi lain." : ""}</Info></h2>
          </div>
          <Link href="/goals" className="shrink-0 text-sm font-semibold text-brand">Semua ›</Link>
        </div>
        {paths.length === 0 ? (
          <Link href="/goals/baru" className="card flex flex-col items-center gap-2 border-dashed p-8 text-center hover:border-gold">
            <TemanTumbuh a={a} mood="ceria" size={70} />
            <b className="text-heading">Ke mana kita pergi?</b>
            <span className="max-w-xs text-sm text-muted">Tulis mimpi pertama Anda. Mimpi itu jadi tujuan di peta, dan {a.name} siap berjalan bersama Anda.</span>
          </Link>
        ) : (
          <div className="space-y-3">
            {/* Slider: geser ke samping bila mimpi lebih dari satu. */}
            <div className={paths.length > 1 ? "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 no-scrollbar overflow-x-auto px-5 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0" : ""}>
              {paths.map((p) => (
                <div key={p.id} className={paths.length > 1 ? "w-[86%] shrink-0 snap-start sm:w-[70%]" : ""}>
                  <DreamTrail p={p} a={a} />
                </div>
              ))}
            </div>
            {lite && (
              <Link href="/fitur-plus" className="block rounded-2xl border border-dashed border-gold/60 px-4 py-3 text-center text-xs font-semibold text-brand hover:bg-gold-soft/40">
                🔒 Punya lebih dari 1 mimpi? Plus membuka tujuan tanpa batas di peta ›
              </Link>
            )}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3">
          <h2 className="text-lg font-bold text-heading">
            Wilayah perjalanan
            <Info>
              Dari Spark sampai Spread Up. Posisi {a.name} mengikuti hasil Cek Posisi Anda.
              <span className="mt-3 block space-y-2">
                {REGIONS.map((r) => (
                  <span key={r.key} className="flex gap-2 text-sm">
                    <span>{LANDMARK[r.key]}</span>
                    <span><b className="text-heading">{r.name}</b>: {r.sub}</span>
                  </span>
                ))}
              </span>
            </Info>
          </h2>
        </div>
        <Regions placement={placement} a={a} stepPct={stepPct} full={full} />
        <Link href="/posisi" className="mt-1 block py-2 text-center text-sm font-semibold text-brand">
          {placement ? "Cek posisi lagi ›" : "Cek Posisi, 3 menit ›"}
        </Link>
      </section>
    </div>
  );
}
