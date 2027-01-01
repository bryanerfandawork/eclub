import Link from "next/link";
import { ArrowRight, Flame, Palette, Shield, ShoppingBag } from "lucide-react";
import { AvatarPlay } from "./avatar-play";
import { CharacterTag } from "./flip-stage";
import { StoryChat } from "./story-chat";
import { SnackRow } from "./snack-row";
import { MealRow } from "./meal-row";
import { Info } from "@/components/info";
import { FOODS, FOOD_HREF, fedOf, type AvatarConfig, type Feed, type FoodSource, type Meals, type Mood } from "@/lib/avatar";
import type { SnackState } from "@/lib/game";
import type { FeedPlan, PlannedMeals } from "@/lib/feed-plan";
import type { Growth } from "@/lib/growth";

const SKY = {
  pagi: "from-[#FFF4DD] via-[#FDEBD0] to-[#F7DDBA] text-heading",
  siang: "from-[#FFF9EE] via-[#FBEFD9] to-[#F3E1C3] text-heading",
  sore: "from-[#FBE1C4] via-[#F2BE9A] to-[#E3977A] text-heading",
  malam: "from-[#241014] via-[#3A1719] to-[#5A1F1F] text-white",
} as const;

/** Panggung Teman Tumbuh di Home: avatar + suasana hati + 4 "makanan" laporan harian hari ini. */
export type StageGame = { level: number; title: string; pct: number; points: number; missionsDone: number; shields: number; snacks?: SnackState[] | null; /** Ada Tantangan berjalan: baris Misi harian disembunyikan. */ quiet?: boolean };

export function AvatarStage({ a, mood, line, feed, streak, weekFilled, sky, game, hat = false, growth, plus = false, charLabel = null, moves = [], first = "", meals, plan, close, sources = [] }: { close?: PlannedMeals["close"]; a: AvatarConfig; mood: Mood; line: string; feed: Feed; streak: number; weekFilled: number; sky: keyof typeof SKY; game?: StageGame; hat?: boolean; growth?: Growth; plus?: boolean; charLabel?: string | null; moves?: string[]; first?: string; /** undefined = SQL 166 belum dijalankan: makanan masih termakan sendiri. */ meals?: Meals; plan?: FeedPlan | null; sources?: FoodSource[] }) {
  // Suapan = laporan + camilan dari aktivitas lain (SQL 147), kenyang di 4.
  const fed = meals ? Math.min(4, meals.today.length) : fedOf(feed, game?.snacks?.filter((s) => s.state !== "kosong").map((s) => s.key));
  const nextFood = FOODS.find((f) => !feed[f.key]);
  const night = sky === "malam";
  return (
    <section id="taman-avatar" className={`relative scroll-mt-24 overflow-hidden rounded-3xl bg-gradient-to-b p-5 shadow-soft lg:p-6 ${SKY[sky]}`} data-tour="avatar">
      {night && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {[12, 28, 46, 70, 84, 92].map((x, i) => (
            <span key={x} className="av-twinkle absolute h-1 w-1 rounded-full bg-gold" style={{ left: `${x}%`, top: `${8 + ((i * 13) % 30)}%`, animationDelay: `${i * 0.3}s` }} />
          ))}
        </div>
      )}
      {/* Baris atas: nama + level di kiri, 2 tombol bulat di kanan. Api & perisai di baris sendiri supaya tidak menabrak tepi (Ridha, 14 Des 2026). */}
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className={`text-[11px] font-bold tracking-wider uppercase ${night ? "text-gold" : "text-brand"}`}>Teman Tumbuh</p>
          <p className="truncate text-xl font-extrabold">{a.name}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/avatar/toko" aria-label="Toko Avatar" className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${night ? "bg-white/10 hover:bg-white/20" : "bg-white/70 hover:bg-white"}`}>
            <ShoppingBag className="h-4 w-4" />
          </Link>
          <Link href="/avatar" aria-label="Ubah tampilan avatar" className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${night ? "bg-white/10 hover:bg-white/20" : "bg-white/70 hover:bg-white"}`}>
            <Palette className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <div className="relative mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {game && (
          <div className="w-36" title={`${game.pct}% menuju level ${game.level + 1}`}>
            <p className={`text-[11px] font-bold ${night ? "text-white/85" : "text-heading/80"}`}>
              Lv {game.level} · {game.title} · {game.points.toLocaleString("id-ID")} poin
            </p>
            <div className={`mt-0.5 h-1.5 overflow-hidden rounded-full ${night ? "bg-white/15" : "bg-white/70"}`}>
              <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, game.pct)}%` }} />
            </div>
          </div>
        )}
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${night ? "bg-white/10" : "bg-white/70"}`} title="Hari terisi berturut-turut (bolos 2 hari seminggu tidak memutus)">
          <Flame className="h-3.5 w-3.5 text-[#E07A3F]" /> {streak} hari
        </span>
        {game && game.shields > 0 && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${night ? "bg-white/10" : "bg-white/70"}`} title="Perisai api: +1 setiap minggu mencapai 5 dari 7 hari. Menjaga api saat bolos melebihi jatah libur.">
            <Shield className="h-3.5 w-3.5 text-brand" /> {game.shields}
          </span>
        )}
      </div>

      <div className="relative mt-3 flex flex-col items-center">
        <CharacterTag label={charLabel} night={night} />
        <div className={`relative max-w-sm rounded-2xl px-4 py-2.5 text-center text-sm font-medium shadow-soft ${night ? "bg-white/10 text-white" : "bg-white text-ink"}`}>
          {line}
          <span className={`absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 ${night ? "bg-white/10" : "bg-white"}`} />
        </div>
        <AvatarPlay fed={fed} a={a} mood={mood} size={avatarSize(growth?.scale ?? 1)} hat={hat} sky={sky} plus={plus} moves={moves} />
        {growth && (
          <div className={`mt-1 w-full max-w-xs rounded-2xl px-3 py-2 text-center text-xs ${night ? "bg-white/10" : "bg-white/70"}`}>
            <p className="font-bold">
              {growth.emoji} {growth.name} · tinggi {growth.height} cm
              {meals && (
                <Info title={`Kenapa ${a.name} tumbuh pelan?`} light={night}>
                  {a.name} hanya tumbuh kalau kamu suapi. Satu suapan = 1 gizi, paling banyak 4 sehari, dan makanannya baru siap setelah jadwalmu hari itu selesai. Jadi ia besar pelan-pelan bersama usahamu yang nyata. Mulai usia remaja, ia juga butuh kemajuan mimpimu.
                </Info>
              )}
            </p>
            {growth.next && (
              <>
                <div className={`mt-1 h-1.5 overflow-hidden rounded-full ${night ? "bg-white/15" : "bg-white"}`}>
                  <div className="h-full rounded-full bg-[#7BC47F]" style={{ width: `${Math.max(3, growth.pct)}%` }} />
                </div>
                <p className={`mt-1 text-[10px] ${night ? "text-white/70" : "text-muted"}`}>
                  {growth.blocked ? `Gizi cukup! Syarat tumbuh jadi ${growth.next.name}: ${growth.blocked}` : `${growth.next.need.toLocaleString("id-ID")} gizi lagi menuju ${growth.next.emoji} ${growth.next.name}`}
                </p>
              </>
            )}
          </div>
        )}
        {/* Cerita ke Tumbu: tombol kecil, kotaknya baru muncul saat diklik (Ridha, 14 Des 2026). */}
        <StoryChat name={a.name} first={first} night={night} />
      </div>

      <div className="relative mt-3">
        {meals && plan ? (
          <MealRow close={close} feed={feed} meals={meals} plan={plan} sources={sources} snacks={game?.snacks ?? null} name={a.name} first={first} night={night} weekFilled={weekFilled} />
        ) : (
        <>
        <p className={`mb-2 flex items-center justify-between text-xs font-semibold ${night ? "text-white/80" : "text-heading/80"}`}>
          <span>Makan hari ini: {fed}/4{fed >= 4 ? " · kenyang!" : ""}</span>
          <span>{weekFilled}/7 hari minggu ini</span>
        </p>
        <div className="grid grid-cols-4 gap-2">
          {FOODS.map((f) => (
            <Link
              key={f.key}
              href={FOOD_HREF[f.key]}
              className={`flex flex-col items-center rounded-2xl px-1 py-2 text-center transition ${feed[f.key] ? "bg-gold text-white shadow-soft" : night ? "bg-white/10 text-white/70 hover:bg-white/20" : "bg-white/70 text-muted hover:bg-white"}`}
            >
              <span className={`text-xl ${feed[f.key] ? "" : "opacity-50 grayscale"}`}>{f.emoji}</span>
              <span className="mt-0.5 text-[10px] leading-tight font-semibold">{f.label}</span>
            </Link>
          ))}
        </div>
        {game?.snacks && <SnackRow items={game.snacks} name={a.name} night={night} />}
        </>
        )}
        {game && !game.quiet && (
          <Link href="/dashboard#misi" className={`mt-2 flex items-center justify-between rounded-2xl px-3 py-2 text-xs font-semibold ${night ? "bg-white/10 hover:bg-white/20" : "bg-white/70 hover:bg-white"}`}>
            <span>🎯 Misi hari ini {game.missionsDone}/3 {game.missionsDone === 3 ? "· peti hadiah siap!" : ""}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
        {nextFood && !meals && (
          <Link href={FOOD_HREF[nextFood.key]} className="btn-primary mt-3 w-full py-3">
            {fed === 0 ? `Beri makan ${a.name}` : "Lanjut isi"}: {nextFood.label} <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * Ukuran avatar di panggung Taman (Ridha 14 Des): relatif ke tinggi panggung STAGE_H.
 * Bayi (skala 0.56) setinggi ~58% panggung, Sesepuh (skala 1) ~90%; tahap lain bertahap.
 * Lebar terbesar ~208 px, tetap muat di HP 320 px.
 */
export const STAGE_H = 270;
export function avatarSize(scale: number) {
  const t = Math.min(1, Math.max(0, (scale - 0.56) / (1 - 0.56)));
  const h = STAGE_H * (0.58 + t * 0.32);
  return Math.round((h * 120) / 140);
}
