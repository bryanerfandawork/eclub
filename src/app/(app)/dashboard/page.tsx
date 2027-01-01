import { panggil } from "@/lib/greet";
import { GrowUp } from "@/components/avatar/grow-up";
import { BadgeShelf } from "@/components/game/badge-shelf";
import { WeekCard } from "@/components/game/week-card";
import { SeasonCard } from "@/components/game/season-card";
import { getChallenges } from "@/lib/challenge-server";
import { AdventureTabs } from "@/components/game/adventure-tabs";
import { FlipStage } from "@/components/avatar/flip-stage";
import { INSIGHTS } from "@/lib/disc/insights";
import { badgesOf } from "@/lib/badges";
import { CharacterCard } from "@/components/avatar/character-card";
import { getJalur } from "@/lib/jalur/server";
import { getDiscResult } from "@/lib/disc/server";
import { getLimit } from "@/lib/plans";
import { getWheelHistory } from "@/lib/data";
import { getMeals } from "@/lib/feed-plan-server";
import type { PlannedMeals } from "@/lib/feed-plan";
import { getAvatarShop, getBirthday, getFoodSources, getGame, getGrowth, getSeason } from "@/lib/game-server";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getAssessmentResults, getConsistency, getDreams, getProfile } from "@/lib/data";
import { greeting, todayJakarta } from "@/lib/format";
import { getJourney, getStartChoice } from "@/lib/steps-server";
import { JourneyCard } from "@/components/journey-card";
import { getAffiliate } from "@/lib/affiliate";
import { PLACEMENT_KEY, type Placement } from "@/lib/placement";
import { myShare } from "@/lib/share";
import { getTeamState } from "@/lib/team";
import { WorkHome } from "@/components/team/work-home";
import { isLite } from "@/lib/lite";
import { getAvatarState } from "@/lib/avatar-server";
import { hourJakarta, moodLine, moodOf, skyOf, fedOf, waitLine } from "@/lib/avatar";
import { getSefProgress, listCourses } from "@/lib/lms";
import { AvatarStage } from "@/components/avatar/avatar-stage";
import { FeedCelebrate } from "@/components/avatar/feed-celebrate";
import { isDemoMode } from "@/lib/supabase/config";
import { Part } from "@/components/part";
import { StageCard } from "@/components/sef/stage-card";
import { DreamGarden } from "@/components/dreams/dream-garden";
import { TalkRecap } from "@/components/game/community-card";
import { MissionCard } from "@/components/game/mission-card";
import { RewardRow } from "@/components/game/reward-row";
import { getDreamDayList } from "@/lib/dream-daily-server";
import { getFaith } from "@/lib/ikhtiar-server";
import { BirthOverlay } from "@/components/avatar/birth-overlay";
import { GenderAsk } from "@/components/avatar/gender-ask";
import { RestPart } from "@/components/rest/rest-part";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";

export const metadata = { title: "Taman Tumbuh" };

/**
 * Taman Tumbuh = yang seru dan santai (pembagian tombol bawah, Ridha 1 Jan 2027). Urutannya: Teman Tumbuh, mimpi bergambar, Tahap saya, misi dan poin, obrolan member, lencana, musim.
 * Obrolannya ruang yang sama dengan Aktivitas › Diskusi (Ridha, 1 Jan 2027), di sini hanya rekap 2 yang terbaru.
 * JANGAN menaruh di sini: ibadah, tantangan, dan isian harian (Hari ini); teman dan acara (Aktivitas); ajak teman dan komisi (Profil).
 */
export default async function DashboardPage() {
  const today = todayJakarta();
  // Member dari undangan tim yang belum menulis mimpi: Home sederhana (rencana harian & pekerjaan saja).
  const team = await getTeamState();
  if (team.simple) return <><WorkHome /><Part quiet><RestPart /></Part></>;
  const courseList = listCourses();
  const shareInfo = myShare();
  // Semua data diambil bersamaan (bukan satu per satu) supaya Home cepat terbuka.
  const [profile, dreams, cons, placed, journey, av, lite, game, bday, disc, ewRes, wheelHist, discLimit, ewLimit, shop, growth, sources, food, season, challenge, startChoice, dreamDays, faith, prog, aff, jalur, jalurLimit, wheelLimit] = await Promise.all([
    getProfile(),
    getDreams(),
    getConsistency(),
    getAssessmentResults(PLACEMENT_KEY, 1),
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
    getChallenges(),
    // "Mau mulai dari mana?" ditanya SETELAH setup selesai, tepat setelah Teman Tumbuh lahir (Ridha, 22 Des 2026).
    getStartChoice(),
    // Yang bergantung pada data lain langsung menyusul begitu datanya ada, tidak menunggu semuanya.
    getDreamDayList().catch(() => []),
    getFaith().catch(() => null),
    courseList.then((c) => getSefProgress(c)),
    shareInfo.then((s) => (s.eligible && s.code ? getAffiliate() : null)),
    getJalur(),
    getLimit("jalur_test"),
    getLimit("wheel_test"),
  ]);

  const firstName = panggil(profile.full_name);
  const a = av.avatar;
  const feed = cons.feed ?? { rencana: false, kebiasaan: false, syukur: false, uang: false };
  const fed = cons.meals ? Math.min(4, cons.meals.today.length) : fedOf(feed, cons.snacks);
  const hour = hourJakarta();
  const mood = moodOf(fed, hour, cons.daysAway);
  const placement = ((placed[0]?.scores as unknown as { placement?: Placement } | undefined)?.placement ?? null) as Placement | null;
  const askGender = av.ready && !av.gender;

  const challengeOn = challenge.items.some((c) => c.status === "active" || c.status === "done");
  const dreamsView = <DreamGarden list={dreamDays} a={a} islam={faith === "islam"} lite={lite} />;
  const stage = <Part quiet><StageCard stepPct={prog.stepPct} full={av.full} face={<TemanTumbuh a={a} mood="ceria" size={48} still className="shrink-0" />} /></Part>;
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
  const character = <CharacterCard a={a} disc={disc} discLocked={discLimit === 0} jalur={jalur} jalurLocked={jalurLimit === 0} ew={ew} ewLocked={ewLimit === 0} wheel={wheel} wheelLocked={wheelLimit === 0} placement={placement} />;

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
                  <p className="mt-1 text-sm text-white/75">Cukup 3 langkah ringan di bawah (±7 menit) untuk membangunkannya dan membuka taman ini.</p>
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
                {!av.full && (
                  <Link href="/fitur-plus" className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm ring-1 ring-gold/40 hover:bg-white/15">
                    <span className="text-xl">🗺️</span>
                    <span className="flex-1">
                      <b className="text-gold">Buka semua tahap dengan Plus</b>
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
            <div inert className="space-y-6 opacity-50 blur-[3px]">{dreamsView}{stage}</div>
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
              {dreamsView}
              {stage}
              {/* Misi, poin, dan hadiah (pindahan dari Hari ini, Ridha 1 Jan 2027). Selama ada Tantangan cukup satu baris hadiah. */}
              {game.ready && (challengeOn ? <div id="misi" className="scroll-mt-24 empty:hidden"><RewardRow key={game.missions.map((m) => `${m.done}${m.claimed}`).join()} missions={game.missions} chestClaimed={game.chestClaimed} /></div> : <MissionCard missions={game.missions} chestClaimed={game.chestClaimed} points={game.points} level={game.level.level} title={game.level.title} pct={game.level.pct} shields={cons.shields} />)}

              <Part quiet><TalkRecap /></Part>

              {game.ready && <AdventureTabs
                tabs={[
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
                ]}
              />}
            </div>
          </div>
          {!a.born_at && !askGender && <BirthOverlay a={a} first={firstName} askStart={startChoice === null} />}
        </>
      )}
      <Part quiet><RestPart /></Part>
    </div>
  );
}
