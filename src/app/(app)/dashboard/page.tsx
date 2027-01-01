import { panggil } from "@/lib/greet";
import { GrowUp } from "@/components/avatar/grow-up";
import { BadgeShelf } from "@/components/game/badge-shelf";
import { WeekCard } from "@/components/game/week-card";
import { SeasonCard } from "@/components/game/season-card";
import { ChallengeCard } from "@/components/challenge/today-card";
import { getChallenges } from "@/lib/challenge-server";
import { AdventureTabs } from "@/components/game/adventure-tabs";
import { FlipStage } from "@/components/avatar/flip-stage";
import { INSIGHTS } from "@/lib/disc/insights";
import { badgesOf } from "@/lib/badges";
import { CharacterCard } from "@/components/avatar/character-card";
import { getJalur } from "@/lib/jalur/server";
import { getDiscResult } from "@/lib/disc/server";
import { communityWaUrl, getLimit, getSettings } from "@/lib/plans";
import { latestPosts } from "@/lib/community";
import { CommunityCard } from "@/components/game/community-card";
import { getWheelHistory } from "@/lib/data";
import { getMeals } from "@/lib/feed-plan-server";
import type { PlannedMeals } from "@/lib/feed-plan";
import { getAvatarShop, getBirthday, getFoodSources, getGame, getGrowth, getSeason } from "@/lib/game-server";
import Link from "next/link";
import { ArrowRight, CalendarDays, Gift } from "lucide-react";
import { getAssessmentResults, getConsistency, getDreams, getProfile } from "@/lib/data";
import { compactRupiah, greeting, todayJakarta } from "@/lib/format";
import { getJourney, getStartChoice } from "@/lib/steps-server";
import { JourneyCard } from "@/components/journey-card";
import { getAffiliate } from "@/lib/affiliate";
import { PLACEMENT_KEY, type Placement } from "@/lib/placement";
import { getEvents } from "@/lib/schedule";
import { myShare, refUrl } from "@/lib/share";
import { ShareRef } from "@/components/share-ref";
import { getTeamState } from "@/lib/team";
import { WorkHome } from "@/components/team/work-home";
import { isLite } from "@/lib/lite";
import { getAvatarState } from "@/lib/avatar-server";
import { hourJakarta, moodLine, moodOf, skyOf, fedOf, waitLine } from "@/lib/avatar";
import { getDreamPaths } from "@/lib/journey-map";
import { getSefProgress, listCourses } from "@/lib/lms";
import { AvatarStage } from "@/components/avatar/avatar-stage";
import { FeedCelebrate } from "@/components/avatar/feed-celebrate";
import { isDemoMode } from "@/lib/supabase/config";
import { Part } from "@/components/part";
import { StageCard } from "@/components/sef/stage-card";
import { JourneyMap } from "@/components/avatar/journey-map";
import { BirthOverlay } from "@/components/avatar/birth-overlay";
import { GenderAsk } from "@/components/avatar/gender-ask";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";

export const metadata = { title: "Taman Tumbuh" };

/**
 * Taman Tumbuh (dulu Home) = Peta Perjalanan (Ridha, 13 Des 2026): Teman Tumbuh (avatar) + peta mimpi + wilayah SEF.
 * Sengaja tanpa deretan angka. Isi harian tetap hanya di Hari ini; angka ada di Keuangan, Evaluasi & Profil.
 */
export default async function DashboardPage() {
  const today = todayJakarta();
  // Member dari undangan tim yang belum menulis mimpi: Home sederhana (rencana harian & pekerjaan saja).
  const team = await getTeamState();
  if (team.simple) return <WorkHome />;
  const courseList = listCourses();
  const shareInfo = myShare();
  // Semua data diambil bersamaan (bukan satu per satu) supaya Home cepat terbuka.
  const [profile, dreams, cons, placed, events, share, journey, av, lite, game, bday, disc, ewRes, wheelHist, discLimit, ewLimit, shop, growth, sources, food, season, settings, posts, challenge, startChoice, paths, prog, aff, jalur] = await Promise.all([
    getProfile(),
    getDreams(),
    getConsistency(),
    getAssessmentResults(PLACEMENT_KEY, 1),
    getEvents(),
    shareInfo,
    getJourney(),
    getAvatarState(),
    isLite(),
    getGame(),
    getBirthday(),
    getDiscResult(),
    getAssessmentResults("8-wheel-entrepreneur", 1),
    getWheelHistory(1),
    getLimit("disc_test"),
    getLimit("assessment_attempts"),
    getAvatarShop(),
    getGrowth(),
    getFoodSources().catch(() => []),
    getMeals().catch((): PlannedMeals => ({ plan: null })),
    getSeason(),
    getSettings().catch(() => ({}) as Record<string, unknown>),
    latestPosts(3).catch(() => []),
    getChallenges(),
    // "Mau mulai dari mana?" ditanya SETELAH setup selesai, tepat setelah Teman Tumbuh lahir (Ridha, 22 Des 2026).
    getStartChoice(),
    // Yang bergantung pada data lain langsung menyusul begitu datanya ada, tidak menunggu semuanya.
    getDreams().then((d) => getDreamPaths(d)),
    courseList.then((c) => getSefProgress(c)),
    shareInfo.then((s) => (s.eligible && s.code ? getAffiliate() : null)),
    getJalur(),
  ]);

  const firstName = panggil(profile.full_name);
  const a = av.avatar;
  const feed = cons.feed ?? { rencana: false, kebiasaan: false, syukur: false, uang: false };
  const fed = cons.meals ? Math.min(4, cons.meals.today.length) : fedOf(feed, cons.snacks);
  const hour = hourJakarta();
  const mood = moodOf(fed, hour, cons.daysAway);
  const placement = ((placed[0]?.scores as unknown as { placement?: Placement } | undefined)?.placement ?? null) as Placement | null;
  const nowMs = Date.now();
  const nextEvent = (events ?? [])
    .filter((e) => new Date(e.starts_at).getTime() + e.duration_min * 60_000 > nowMs)
    .sort((x, y) => x.starts_at.localeCompare(y.starts_at))[0];
  const eventDays = nextEvent ? Math.round((new Date(new Date(nextEvent.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })).getTime() - new Date(today).getTime()) / 86_400_000) : 99;
  const askGender = av.ready && !av.gender;

  const map = <JourneyMap paths={paths} a={a} placement={placement} stepPct={prog.stepPct} full={av.full} lite={lite} />;
  const ew = ewRes[0] ? { scores: ewRes[0].scores as unknown as Record<string, number>, created_at: ewRes[0].created_at as string } : null;
  const wheel = wheelHist[0] ? { scores: wheelHist[0].scores as unknown as Record<string, number>, created_at: wheelHist[0].created_at } : null;
  const badges = badgesOf({
    reports: game.reports,
    fullDays: game.fullDays,
    streak: cons.streak,
    shields: cons.shields,
    weeksConsistent: cons.weeksConsistent,
    level: game.level.level,
    dreamsAchieved: dreams.filter((d) => d.status === "achieved").length,
    traits: [disc, ew, wheel, placement].filter(Boolean).length,
    items: shop.owned.length,
    referrals: aff?.referrals ?? 0,
    challengeDays: challenge.best,
  });
  const discType = disc?.result.natural.primary;
  const charLabel = discType ? (INSIGHTS[discType]?.tagline ?? null) : null;
  const character = <CharacterCard a={a} disc={disc} discLocked={discLimit === 0} jalur={jalur} ew={ew} ewLocked={ewLimit === 0} wheel={wheel} placement={placement} />;

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Bagian atas merah penuh seperti layar game (Ridha, 13 Des 2026). */}
      <section className="relative -mx-5 overflow-hidden rounded-b-[36px] bg-gradient-to-b from-brand-deep via-brand to-brand-deep px-5 pt-4 pb-7 text-white shadow-lift lg:-mx-10 lg:px-10 lg:pt-10">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-gold/20 blur-3xl" />
        <div className="relative mx-auto max-w-md">
          <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">Taman Tumbuh</p>
          <p className="mt-1 text-sm text-white/75">{greeting()},</p>
          <h1 className="text-[28px] font-bold tracking-tight lg:text-[34px]">{firstName || "Apa kabar?"} 👋</h1>
          <div className="mt-4 space-y-3">
            {!journey.setupDone ? (
              // Sebelum setup selesai: avatar masih "tidur" dan peta berkabut.
              <div className="flex items-center gap-4 rounded-3xl bg-white/10 p-5 ring-1 ring-white/15">
                <TemanTumbuh a={a} mood="lesu" size={84} still className="shrink-0 opacity-50 brightness-0 invert-[.15]" />
                <div>
                  <p className="font-bold">Teman Tumbuh-mu masih tertidur 💤</p>
                  <p className="mt-1 text-sm text-white/75">Cukup 3 langkah ringan di bawah (±7 menit) untuk membangunkannya dan membuka Peta Perjalanan.</p>
                </div>
              </div>
            ) : (
              <>
                <FlipStage
                  back={character}
                  front={<AvatarStage first={profile.full_name ? firstName : ""} plus={av.full} charLabel={charLabel} moves={shop.owned} a={a} mood={mood} line={food.close?.closed && !food.meals?.waiting.some((w) => w.day === today) ? `Terima kasih untuk hari ini${profile.full_name ? `, ${firstName}` : ""}. Istirahat yang cukup, besok kita mulai lagi.` : food.meals?.waiting.length ? waitLine(profile.full_name ? firstName : "", food.meals.waiting.length, fed) : moodLine(mood, a.name, profile.full_name ? firstName : "", hour, fed)} meals={food.meals} plan={food.plan} close={food.close} sources={sources} feed={feed} streak={cons.streak} weekFilled={cons.weekFilled} sky={skyOf(hour)} game={game.ready ? { level: game.level.level, title: game.level.title, pct: game.level.pct, points: game.points, missionsDone: game.missions.filter((m) => m.done).length, shields: cons.shields, snacks: game.snacks, quiet: challenge.items.some((c) => c.status === "active" || c.status === "done") } : undefined} hat={!!bday} growth={growth} />}
                />
                {!cons.meals && (a.born_at || isDemoMode) && <FeedCelebrate here feed={feed} snacks={cons.snacks} a={a} first={firstName} date={today} hat={!!bday} />}
                <GrowUp a={a} stage={growth.stage} name={growth.name} emoji={growth.emoji} />
                <Link href="/amalan" className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-gold to-[#E8B954] px-4 py-3 text-brand-deep shadow-lift">
                  <span className="text-2xl">🤲</span>
                  <span className="flex-1 text-sm">
                    <b className="block text-base">Ikhtiar Langit</b>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0" />
                </Link>
                {!av.full && (
                  <Link href="/fitur-plus" className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm ring-1 ring-gold/40 hover:bg-white/15">
                    <span className="text-xl">🗺️</span>
                    <span className="flex-1">
                      <b className="text-gold">Buka seluruh peta dengan Plus</b>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-gold" />
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {!journey.setupDone ? (
        <>
          <JourneyCard j={journey} />
          <div aria-hidden className="pointer-events-none relative select-none">
            <div className="opacity-50 blur-[3px]">{map}</div>
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-paper/40 to-paper" />
          </div>
        </>
      ) : (
        <>
          {askGender && <GenderAsk />}
          {journey.laterNext && (
            <Link href={journey.laterNext.href} className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/60 px-4 py-3 text-sm hover:brightness-95">
              <span className="text-xl">🌿</span>
              <span className="min-w-0 flex-1">
                <b className="block text-heading">{journey.laterNext.label}</b>
                <span className="block text-xs text-muted">
                  {journey.laterNext.min ? `±${journey.laterNext.min} menit, ` : ""}tidak wajib · {journey.laterDone}/{journey.laterTotal}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
            </Link>
          )}
          <div className="mx-auto max-w-3xl">
            <div className="space-y-6">
              <Part quiet><StageCard /></Part>
              {map}

              <AdventureTabs
                tabs={[
                  { key: "tahunan", label: "Tantangan", emoji: "🎯", help: "Pilih satu hal yang ingin dibiasakan (ibadah, sehat, nabung, atau tulis sendiri), tentukan lamanya, lalu isi setiap hari lewat Mode Fokus. Bisa disambungkan ke mimpimu.", content: <ChallengeCard items={challenge.items} day={today} /> },
                  ...(game.ready
                    ? [
                        {
                          key: "lencana",
                          alias: ["pekan"],
                          label: "Lencana",
                          emoji: "🏅",
                          help: "Medali prestasi dari kebiasaan baik, misalnya 7 hari berturut-turut atau mimpi tercapai. Di bawahnya ada Kartu Pekan Ini: ringkasan 7 hari yang bisa dibagikan ke WhatsApp. Gratis untuk semua.",
                          content: (
                            <div className="space-y-4">
                              <BadgeShelf badges={badges} />
                              {cons.week7 && <WeekCard w={cons.week7} name={firstName} />}
                            </div>
                          ),
                        },
                        { key: "musim", label: "Musim", emoji: season.info.emoji, help: "Setiap 3 bulan ada musim baru (Tanam, Tumbuh, Berbunga, Panen). Capai 3 targetnya selama musim berjalan, lalu ambil hadiah poin. Poin bisa dipakai di Toko Avatar. Jalur biasa untuk semua, jalur emas tambahan untuk Plus.", content: <SeasonCard info={season.info} p={season.p} ready={season.ready} plus={shop.canBuy} /> },
                      ]
                    : []),
                ]}
              />

              {nextEvent && eventDays <= 14 && (
                <Link href="/event" className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-card px-4 py-3 text-sm hover:shadow-soft">
                  <span className="text-xl">📯</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-gold uppercase">
                      <CalendarDays className="h-3.5 w-3.5" /> {eventDays <= 0 ? "Hari ini" : eventDays === 1 ? "Besok" : `${eventDays} hari lagi`} · Papan pengumuman
                    </span>
                    <b className="line-clamp-1 text-heading">{nextEvent.title}</b>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
                </Link>
              )}

              {/* Ruang diskusi berdiri sendiri, tepat di atas ajakan affiliate (Ridha 14 Des). */}
              <CommunityCard posts={posts} waUrl={communityWaUrl(settings)} />

              {share.eligible && share.code ? (
                <section className="relative overflow-hidden rounded-2xl border border-gold/50 bg-gradient-to-br from-gold-soft to-white p-5">
                  <p className="flex items-center gap-2 font-bold text-heading">
                    <Gift className="h-5 w-5 text-brand" /> Ajak teman, dapat komisi {share.rate}%
                  </p>
                  <p className="mt-1 text-sm text-ink">
                    Kode Anda <b className="tracking-wider">{share.code}</b>, teman hemat {share.discount}%.
                  </p>
                  {aff && (
                    <Link href="/affiliate" className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      {(
                        [
                          ["Siap dicairkan", aff.available],
                          ["Menunggu", aff.pending],
                          ["Sudah cair", aff.paid],
                        ] as const
                      ).map(([l, v]) => (
                        <span key={l} className="rounded-xl bg-white/80 px-2 py-2">
                          <b className="block text-sm text-heading">{compactRupiah(v)}</b>
                          <span className="text-muted">{l}</span>
                        </span>
                      ))}
                    </Link>
                  )}
                  <div className="mt-3">
                    <ShareRef url={refUrl("/", share.code)} text={`Aku pakai EClub buat menata mimpi, keuangan, dan belajar bisnis step by step. Coba gratis ya. Pakai kode *${share.code}* biar hemat ${share.discount}% kalau upgrade:`} compact />
                  </div>
                </section>
              ) : (
                <Link href={lite ? "/fitur-plus" : "/affiliate"} className="flex items-center gap-4 rounded-2xl border border-dashed border-gold/60 px-4 py-3 transition hover:bg-gold-soft/40">
                  <Gift className="h-6 w-6 shrink-0 text-brand" />
                  <span className="flex-1 text-sm">
                    <b className="block text-heading">Dapat penghasilan dari EClub</b>
                    <span className="text-muted">Komisi {share.rate}% untuk member Plus & Pro AI.</span>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
                </Link>
              )}
            </div>
          </div>
          {!a.born_at && !askGender && <BirthOverlay a={a} first={firstName} askStart={startChoice === null} />}
        </>
      )}
    </div>
  );
}
