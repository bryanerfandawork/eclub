import { getBirthday, getGame } from "@/lib/game-server";
import { BirthdayCard } from "@/components/game/birthday-card";
import { getAvatarState } from "@/lib/avatar-server";
import { MissionCard } from "@/components/game/mission-card";
import { StartDay } from "@/components/game/start-day";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, Wallet as WalletIcon, CheckCircle2, Circle, Clock, Gem, Plus, Repeat, Sparkles, X } from "lucide-react";
import { closeDaily, followupDaily, toggleDaily } from "@/app/actions/growth";
import { toggleHabit } from "@/app/actions/habits";
import { markNoTx } from "@/app/actions/finance";
import { CatatButton, QuickAdd } from "@/components/finance/quick-add";
import { getFinance, getFinToday } from "@/lib/finance-server";
import { countNewOrders, getMyShop, hasShop, isBusinessOwner } from "@/lib/shop-server";
import { lowStock } from "@/lib/shop";
import { BOOK_EMOJI } from "@/lib/finance";
import { canUseWaAssistant, waInboxNumber, communityWaUrl, couponInfo, getAccount, getLimit, getSettings, isAdmin } from "@/lib/plans";
import { getTrial } from "@/lib/trial";
import { TrialCard } from "@/components/trial-card";
import { assistantConfig } from "@/lib/assistant-config";
import { compactRupiah, dreamProgress, rupiah } from "@/lib/format";
import { PendingButton } from "@/components/pending-button";
import { AddPlanForm } from "@/components/plan-form";
import { ProgressBar } from "@/components/ui";
import { daysBetween, getHabitsToday, getSyukurToday, getWorks, originOf, statusOf } from "@/lib/assistant";
import { getConsistency, getDailyRange, getDreams, getProfile } from "@/lib/data";
import { COMEBACK_DAYS, weekLine } from "@/lib/consistency";
import { WaInboxCard } from "@/components/wa-inbox-card";
import { demoDaily } from "@/lib/demo";
import { tanggalPanjang, tanggalPendek, todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import type { DailyAction } from "@/lib/types";
import { getAccQueue, getLateQueue, getManagedAlerts, getMyTeamItems, getMyTeamTasks, getTeamState, isLate, runRepeats } from "@/lib/team";
import { AccQueue } from "@/components/team/acc-queue";
import { LateQueue } from "@/components/team/late-queue";
import { toggleItem } from "@/app/actions/team";
import { PROOF_KINDS, plainTitle, proofKindOf } from "@/lib/proof";
import { getProjectDue } from "@/lib/project-money-server";
import { getDueSoon } from "@/lib/networth-server";
import { NeedsAction } from "@/components/team/needs-action";
import { TaskRow } from "@/components/team/task-row";
import { RunningBar } from "@/components/team/work-timer";
import { getMyRunning } from "@/lib/worktime-server";
import { getJourney } from "@/lib/steps-server";
import { getLastReview, getNextLesson } from "@/lib/overview-server";
import { getEvents } from "@/lib/schedule";
import { dayOf, getMyAgenda } from "@/lib/agenda";
import { AgendaRow } from "@/components/agenda/agenda-row";
import { SmartNudge } from "@/components/ai/smart-nudge";
import { aiConfigured } from "@/lib/ai";
import { ProTeaser } from "@/components/ai/pro-teaser";
import { isLite } from "@/lib/lite";

export const metadata = { title: "Hari ini" };

const jktDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : "");

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ selesai?: string; trial?: string }> }) {
  const sp = await searchParams;
  const justDone = sp.selesai === "1";
  const today = todayJakarta();
  const tomorrow = todayJakarta(1);
  // Kecepatan (13 Des): semua data diambil BERSAMAAN dalam satu gelombang, bukan 6 gelombang berurutan.
  // Hanya data tim yang menunggu "rapikan tugas rutin" (runRepeats, maks sekali per beberapa jam per orang).
  const ticked = runRepeats();
  const afterTick = <T,>(f: () => Promise<T>) => ticked.then(f);
  const [
    [items, works, allDreams, { habits, logs }, limit, syukur],
    [fin, finToday, acc, teamTasks, team],
    [teamItemsAll, projectDue, dueSoon, alerts, running],
    [accQueue, lateQueue],
    [journey, lesson, review, events, trial, settings, agenda],
    [cons, profile, newOrders, bizOwner, shopExists, myShop, lite, waAllowed, game, av, bday],
  ] = await Promise.all([
    Promise.all([
      isDemoMode ? Promise.resolve(demoDaily) : getDailyRange(todayJakarta(-29), tomorrow),
      getWorks(),
      getDreams(),
      getHabitsToday(),
      getLimit("daily_action"),
      getSyukurToday(),
    ]),
    Promise.all([getFinance(today.slice(0, 7)), getFinToday(), getAccount(), getMyTeamTasks(today, tomorrow), getTeamState()]),
    Promise.all([afterTick(() => getMyTeamItems(today, todayJakarta(3))), getProjectDue(), getDueSoon(3), afterTick(() => getManagedAlerts(today)), getMyRunning()]),
    Promise.all([afterTick(() => getAccQueue()), afterTick(() => getLateQueue())]),
    Promise.all([getJourney(), getNextLesson(), getLastReview(), getEvents(), getTrial(), getSettings(), getMyAgenda(new Date(`${today}T00:00:00+07:00`).toISOString(), new Date(`${todayJakarta(2)}T00:00:00+07:00`).toISOString())]),
    // Tampilan Sederhana (akun Gratis): hanya kartu dasar, ajakan Plus cukup satu kartu kecil.
    Promise.all([getConsistency(), getProfile(), countNewOrders(), isBusinessOwner(), hasShop(), getMyShop(), isLite(), canUseWaAssistant(), getGame(), getAvatarState(), getBirthday()]),
  ]);
  const coupon = couponInfo(settings);
  const lowItems = myShop.products.filter(lowStock);
  const waUrl = communityWaUrl(settings);
  // Sambutan kembali: lama tidak mengisi (3+ hari) dan hari ini belum mengisi apa pun.
  // Tugas lama yang terlambat disimpan dulu (tidak ditampilkan merah) supaya tidak terasa seperti tagihan.
  const comeback = cons.daysAway !== null && cons.daysAway >= COMEBACK_DAYS && !cons.filledToday;
  const firstName = (profile.full_name ?? "").trim().split(/\s+/)[0] || "";
  // Acara (Aktivitas → Acara): hari ini + jumlah besok. Undangan yang ditolak tidak ditampilkan.
  const agToday = agenda.filter((a) => dayOf(a.starts_at) === today && a.my !== "declined");
  const agTomorrow = agenda.filter((a) => dayOf(a.starts_at) === tomorrow && a.my !== "declined").length;
  // Minggu (WIB): saatnya Rapor Mingguan bila belum diisi 6 hari terakhir.
  const sunday = new Date(`${today}T00:00:00Z`).getUTCDay() === 0;
  const reviewDue = sunday && (!review || Date.now() - new Date(review.created_at).getTime() > 6 * 86_400_000);
  // Event yang tinggal kurang dari 3 hari.
  const soonEvents = (events ?? []).filter((e) => {
    const d = new Date(e.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    return d >= today && daysBetween(today, d) < 3 && new Date(e.starts_at).getTime() + e.duration_min * 60_000 > Date.now();
  });
  // Poin checklist untuk saya: deadline ≤ 3 hari lagi (atau tanpa deadline), yang terlambat di atas.
  const teamItems = [...teamItemsAll].sort((a, b) => Number(a.done) - Number(b.done) || (a.plan_date ?? today).localeCompare(b.plan_date ?? today));
  // Project yang sudah waktunya dibayar (perkiraan tanggal bayar / tanggal selesai lewat) tapi belum lunas.
  const toCollect = projectDue.list.filter((p) => (p.pay_due ?? p.end_date ?? "9999") <= today);
  const simple = team.simple;
  const teamNow = teamTasks.filter((t) => t.plan_date <= today);
  const teamLate = teamNow.filter((t) => isLate(t, today));
  const teamOnTime = teamNow.filter((t) => !isLate(t, today));
  const teamTomorrow = teamTasks.filter((t) => t.plan_date > today && t.status === "open");
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const dreams = allDreams.filter((d) => d.status === "active");
  const dreamTitle = (id?: string | null) => allDreams.find((d) => d.id === id)?.title;
  const workOf = (id?: string | null) => works.find((w) => w.id === id);
  const dreamOf = (a: DailyAction) => dreamTitle(a.dream_id) ?? dreamTitle(workOf(a.workspace_id)?.dream_id);

  const todays = items.filter((a) => a.action_date === today && statusOf(a) !== "closed");
  const overdue = items.filter((a) => a.action_date < today && statusOf(a) === "open");
  const later = items.filter((a) => a.action_date === tomorrow && statusOf(a) === "open");
  const createdToday = items.filter((a) => jktDate(a.created_at) === today).length;
  const left = limit === null ? null : Math.max(0, limit - createdToday);
  const doneHabit = new Set(logs.filter((l) => l.log_date === today).map((l) => l.habit_id));

  // Rencana pribadi + tugas aktivitas jadi SATU daftar. Labelnya menunjukkan asalnya. Yang belum selesai di atas.
  const total = todays.length + teamNow.length;
  const doneAll = todays.filter((a) => statusOf(a) === "done").length + teamNow.filter((t) => t.status === "done" || t.status === "review").length;
  const pct = total ? Math.round((doneAll / total) * 100) : 0;

  const Row = ({ a, mode }: { a: DailyAction; mode: "today" | "overdue" | "later" }) => {
    const st = statusOf(a);
    const age = daysBetween(originOf(a), today);
    const work = workOf(a.workspace_id)?.name;
    const meta = [dreamOf(a) && `✨ ${dreamOf(a)}`, (a.followups ?? 0) > 0 && `dilanjutkan ${a.followups}x`, age > 0 && st === "open" && `${age} hari berjalan`].filter(Boolean);
    return (
      <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 py-3 ${mode === "overdue" ? "-mx-2 rounded-xl bg-danger/5 px-2" : ""}`}>
        {mode !== "later" ? (
          <form action={toggleDaily} className="shrink-0">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="done" value={String(st === "done")} />
            <PendingButton className="grid h-9 w-9 place-items-center rounded-full" aria-label={st === "done" ? "Tandai belum" : "Tandai selesai"}>
              {st === "done" ? <CheckCircle2 className="h-6 w-6 text-success" /> : <Circle className="h-6 w-6 text-line" strokeWidth={2.2} />}
            </PendingButton>
          </form>
        ) : (
          <Clock className="ml-2 h-5 w-5 shrink-0 text-muted" />
        )}
        <span className="min-w-0 flex-1">
          <span className={`block text-[15px] ${st === "done" ? "text-muted line-through" : "text-ink"}`}>{a.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-heading">🎯 {work ?? "Rencana pribadi"}</span>
            {meta.length > 0 && <span className={mode === "overdue" ? "font-medium text-danger" : ""}>{meta.join(" · ")}</span>}
          </span>
        </span>
        {st === "open" && mode !== "later" && (
          <span className="flex w-full justify-end gap-1.5 sm:w-auto">
            <form action={followupDaily}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="to" value={mode === "overdue" ? "today" : "tomorrow"} />
              <PendingButton className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading hover:border-gold">
                {mode === "overdue" ? "Jadwal ulang ke hari ini" : "Lanjut besok"}
              </PendingButton>
            </form>
            <form action={closeDaily}>
              <input type="hidden" name="id" value={a.id} />
              <PendingButton className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-danger hover:text-danger" title="Tutup: tidak dilanjutkan">
                <X className="h-3.5 w-3.5" /> {mode === "overdue" ? "Batal" : "Tutup"}
              </PendingButton>
            </form>
          </span>
        )}
      </li>
    );
  };

  const shortcuts: [string, string, string][] = lite
    ? [
        ["✨", "Mimpi", "/goals"],
        ["💰", "Keuangan", "/keuangan"],
        ["🧭", "Cek Posisi", "/posisi"],
        ["🎓", "Belajar", "/learn"],
      ]
    : simple
    ? [
        ["📁", "Aktivitas", "/tim"],
        ["🌱", "5 langkah", "/journey"],
        ["🏠", "Playground", "/dashboard"],
        ["🎓", "Belajar", "/learn"],
      ]
    : [
        ["✨", "Mimpi", "/goals"],
        ["💰", "Keuangan", "/keuangan"],
        ["📁", "Aktivitas", "/tim"],
        ["🎓", "Belajar", "/learn"],
        ["🏆", "Evaluasi", "/evaluasi#mingguan"],
        ["⚙️", "Atur rutinitas", "/rutinitas"],
        ["🎯", "Target harian", "/target"],
        ["📊", "Statistik", "/progress"],
      ];

  const extraCount =
    soonEvents.length +
    (!simple && !lite ? 1 : 0) +
    (lesson && !simple ? 1 : 0) +
    (lite && trial.state !== "eligible" ? 1 : 0) +
    (aiConfigured() && acc.tier !== "pro" && !isAdmin(acc.role) && !simple && !lite ? 1 : 0);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <p className="eyebrow">Hari ini</p>
        <h1 className="text-2xl font-bold tracking-tight text-heading">{tanggalPanjang(today)}</h1>
      </header>

      {/* Timer kerja yang sedang berjalan (SQL 076), supaya tidak lupa dijeda / diselesaikan. */}
      {running && <RunningBar r={running} back="/today" />}

      {justDone && (
        <section className="rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">
          <b>🎉 Selamat, perjalanan 5 langkah Anda selesai!</b> Mulai sekarang EClub langsung membuka halaman ini setiap kali dibuka. Teman Tumbuh dan Peta Perjalanan Anda ada di Playground. Memperbarui langkah-langkah: Profil › Perbarui perjalanan.
        </section>
      )}

      {comeback && !simple && (
        <section className="rounded-2xl bg-brand p-5 text-white shadow-soft" aria-label="Selamat datang kembali">
          <p className="text-lg font-bold">Selamat datang lagi{firstName ? `, ${firstName}` : ""} 👋</p>
          <p className="mt-1 text-sm text-white/85">
            Senang Anda kembali. Tidak perlu mengejar yang tertinggal. Semua catatan Anda masih tersimpan rapi. Hari ini cukup mulai dari <b className="text-gold">1 hal kecil</b>:
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <a href="#kebiasaan" className="rounded-xl bg-white/10 px-3 py-2.5 text-sm font-semibold hover:bg-white/20">✅ Centang 1 kebiasaan</a>
            <Link href="/kebiasaan" className="rounded-xl bg-white/10 px-3 py-2.5 text-sm font-semibold hover:bg-white/20">🙏 Tulis 1 syukur</Link>
            <CatatButton className="rounded-xl bg-white/10 px-3 py-2.5 text-left text-sm font-semibold hover:bg-white/20">💸 Catat 1 transaksi</CatatButton>
          </div>
          {waUrl && (
            <p className="mt-3 text-xs text-white/75">
              Butuh teman supaya lebih semangat?{" "}
              <a href={waUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold underline">
                Gabung grup WhatsApp EClub
              </a>
            </p>
          )}
        </section>
      )}

      {!simple && (cons.daysAway !== null || cons.filledToday) && (
        <section className="card px-4 py-3" aria-label="Konsisten minggu ini">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1" aria-hidden>
              {cons.week.map((d, i) => (
                <span key={d.date} className="flex flex-col items-center gap-0.5">
                  <span className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${d.filled ? "bg-success text-white" : d.today ? "border-2 border-gold text-heading" : d.future ? "bg-paper text-muted" : "border border-line text-muted"}`}>
                    {d.filled ? "✓" : "SSRKJSM"[i]}
                  </span>
                </span>
              ))}
            </div>
            {cons.streak > 0 && <span className="shrink-0 rounded-full bg-gold-soft px-2.5 py-1 text-xs font-semibold text-heading">🔥 {cons.streak} hari konsisten</span>}
          </div>
          <p className="mt-2 text-xs text-muted">
            {weekLine(cons)} {cons.weekFilled < cons.weekTarget && cons.liburLeft > 0 && `Masih ada ${cons.liburLeft} jatah libur minggu ini, jadi bolos sehari tidak apa-apa.`}
          </p>
        </section>
      )}

      {/* Hadiah ulang tahun (SQL 083): ucapan + kode diskon tambahan paket tahunan, beberapa hari sejak hari ulang tahun. */}
      {bday && <BirthdayCard g={bday} first={firstName || "Sahabat"} showPrices={acc.tier !== "pro" && !isAdmin(acc.role)} />}

      {/* Misi harian + poin + level (game tahap 2, SQL 082). Tampil setelah setup selesai. */}
      {game.ready && !simple && journey.setupDone && (
        <MissionCard missions={game.missions} chestClaimed={game.chestClaimed} points={game.points} level={game.level.level} title={game.level.title} pct={game.level.pct} shields={cons.shields} />
      )}
      {game.ready && game.startScreen && !simple && journey.setupDone && !comeback && (
        <StartDay a={av.avatar} first={firstName || "Sahabat"} day={today} streak={cons.streak} shields={cons.shields} missions={game.missions} gift={game.gift} giftClaimed={game.giftClaimed} hat={!!bday} />
      )}

      <TrialCard trial={trial} welcome={sp.trial === "mulai"} coupon={coupon} />

      {/* Pengingat cerdas Pro AI: dibuat sekali sehari, dimuat belakangan supaya halaman tetap cepat. */}
      {aiConfigured() && (acc.tier === "pro" || isAdmin(acc.role)) && !simple && <SmartNudge />}

      {!journey.setupDone && !simple && journey.next && (
        <Link href={journey.next.href} className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft px-4 py-3 text-sm hover:brightness-95">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{journey.current}/5</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">Setup Anda belum selesai ({journey.pct}%)</b>
            <span className="block truncate text-xs text-muted">Berikutnya: {journey.next.label}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
        </Link>
      )}

      {(agToday.length > 0 || agTomorrow > 0) && (
        <section className="card p-4" aria-label="Acara hari ini">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-heading">🗓️ Acara hari ini {agToday.length > 0 && <span className="font-normal text-muted">({agToday.length})</span>}</h2>
            <Link href="/tim/acara" className="text-xs font-semibold text-brand">
              {agTomorrow > 0 ? `Besok ${agTomorrow} acara ›` : "Semua acara ›"}
            </Link>
          </div>
          {agToday.length === 0 ? (
            <p className="mt-1 text-xs text-muted">Tidak ada acara hari ini.</p>
          ) : (
            <ul className="mt-1 divide-y divide-line">
              {agToday.map((a) => (
                <AgendaRow key={a.id} a={a} />
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 1. Mimpi yang sedang diupayakan: geser ke samping, hemat tempat. */}
      {!simple && (
        <section aria-label="Mimpi yang sedang diupayakan">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-heading">
              <Gem className="h-4 w-4 text-gold" /> Mimpi yang sedang diupayakan
            </h2>
            {dreams.length > 1 && <span className="text-[11px] text-muted">geser ›</span>}
          </div>
          {dreams.length === 0 ? (
            <Link href="/goals/baru" className="block rounded-2xl border border-dashed border-line p-4 text-center text-sm font-semibold text-muted hover:border-gold">
              + Tulis mimpi pertama Anda
            </Link>
          ) : (
            <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
              {dreams.map((d) => {
                const p = dreamProgress(d.target_amount, d.saved_amount);
                return (
                  <Link key={d.id} href={`/goals/${d.id}`} className={`shrink-0 snap-start rounded-2xl bg-brand p-4 text-white shadow-soft ${dreams.length > 1 ? "w-[82%] sm:w-[70%]" : "w-full"}`}>
                    <span className="text-[11px] font-semibold tracking-wide text-gold uppercase">{d.category}</span>
                    <p className="mt-0.5 truncate font-bold">{d.title}</p>
                    {d.target_amount ? (
                      <>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                          <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(p, 2)}%` }} />
                        </div>
                        <p className="mt-1 flex justify-between text-[11px] text-white/75">
                          <span>
                            {compactRupiah(d.saved_amount)} dari {compactRupiah(d.target_amount)}
                          </span>
                          <b className="text-white">{p}%</b>
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-[11px] text-white/75">Belum ada angka kebutuhan dana</p>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. Rencana aksi + tugas aktivitas, satu daftar. */}
      <section id="rencana" className="card scroll-mt-24 p-5 lg:p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold text-heading">
            <CalendarCheck2 className="h-5 w-5 text-brand" /> Yang dikerjakan hari ini
          </h2>
          <span className="text-xs font-medium text-muted">
            {doneAll}/{total} selesai
          </span>
        </div>
        {total > 0 && (
          <div className="mt-3">
            <ProgressBar value={pct} tone="brand" />
          </div>
        )}
        {comeback && (overdue.length > 0 || teamLate.length > 0) && (
          <details className="mt-3 rounded-xl bg-paper px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-muted">📦 {overdue.length + teamLate.length} rencana lama disimpan dulu. Buka kapan saja kalau sudah siap.</summary>
            <ul className="mt-1 divide-y divide-line">
              {overdue.map((a) => (
                <Row key={a.id} a={a} mode="overdue" />
              ))}
              {teamLate.map((t) => (
                <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start />
              ))}
            </ul>
          </details>
        )}
        {!comeback && (overdue.length > 0 || teamLate.length > 0) && (
          <div className="mt-3 rounded-xl border border-danger/30 p-3">
            <p className="text-sm font-bold text-danger">⚠️ Terlambat ({overdue.length + teamLate.length})</p>
            <p className="text-xs text-muted">Sudah selesai? Centang. Masih perlu? Jadwal ulang ke hari ini. Sudah tidak perlu? Batalkan. Membatalkan bukan gagal.</p>
            <ul className="mt-1 divide-y divide-line">
              {overdue.map((a) => (
                <Row key={a.id} a={a} mode="overdue" />
              ))}
              {teamLate.map((t) => (
                <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start />
              ))}
            </ul>
          </div>
        )}
        {total === 0 && <p className="mt-3 text-sm text-muted">{simple ? "Belum ada tugas untuk hari ini." : "Belum ada rencana untuk hari ini. Tulis 1 sampai 3 hal terpenting dulu."}</p>}
        {total > 0 && (
          <ul className="mt-1 divide-y divide-line">
            {todays.filter((a) => statusOf(a) !== "done").map((a) => (
              <Row key={a.id} a={a} mode="today" />
            ))}
            {teamOnTime.filter((t) => t.status !== "done").map((t) => (
              <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start />
            ))}
            {todays.filter((a) => statusOf(a) === "done").map((a) => (
              <Row key={a.id} a={a} mode="today" />
            ))}
            {teamNow.filter((t) => t.status === "done").map((t) => (
              <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start />
            ))}
          </ul>
        )}

        {teamItems.length > 0 && (
          <div className="mt-3 rounded-xl bg-paper p-3">
            <p className="text-xs font-bold text-heading">📋 Poin checklist untuk Anda</p>
            <ul className="mt-1.5 space-y-1.5">
              {teamItems.map((i) => (
                <li key={i.id} className="flex items-center gap-2">
                  {/* Wajib bukti (SQL 068): isi bukti di halaman tugas, lalu otomatis tercentang. */}
                  {!i.done && proofKindOf(i) ? (
                    <Link href={`/tim/${i.workspace_id}/tugas/${i.task_id}?bukti=${i.id}#poin-${i.id}`} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-gold bg-gold-soft text-[11px]" aria-label="Isi bukti">
                      {PROOF_KINDS[proofKindOf(i)!].icon}
                    </Link>
                  ) : (
                  <form action={toggleItem}>
                    <input type="hidden" name="ws" value={i.workspace_id} />
                    <input type="hidden" name="task" value={i.task_id} />
                    <input type="hidden" name="id" value={i.id} />
                    {i.done && <input type="hidden" name="done" value="1" />}
                    <PendingButton className={`flex h-6 w-6 items-center justify-center rounded-md border-2 text-xs ${i.done ? "border-success bg-success text-white" : "border-line bg-white"}`} aria-label={i.done ? "Batal centang" : "Centang"}>
                      {i.done ? "✓" : ""}
                    </PendingButton>
                  </form>
                  )}
                  <Link href={`/tim/${i.workspace_id}/tugas/${i.task_id}`} className="min-w-0 flex-1 text-sm">
                    <span className={`block truncate ${i.done ? "text-muted line-through" : "text-ink"}`}>{plainTitle(i.title)}</span>
                    <span className={`block truncate text-[11px] ${i.plan_date && i.plan_date < today && !i.done ? "font-semibold text-danger" : "text-muted"}`}>
                      {i.plan_date && !i.done ? (i.plan_date < today ? "⚠️ terlambat · " : i.plan_date === today ? "⏰ deadline hari ini · " : `⏰ deadline ${tanggalPendek(i.plan_date)} · `) : ""}
                      🏢 {i.ws_name} · {i.task_title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}


        {(later.length > 0 || teamTomorrow.length > 0) && (
          <details className="mt-3 rounded-xl bg-paper px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-muted">
              Besok: {[later.length > 0 && `${later.length} rencana`, teamTomorrow.length > 0 && `${teamTomorrow.length} tugas aktivitas`].filter(Boolean).join(" · ")}
            </summary>
            <ul className="divide-y divide-line">
              {later.map((a) => (
                <Row key={a.id} a={a} mode="later" />
              ))}
              {teamTomorrow.map((t) => (
                <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start />
              ))}
            </ul>
          </details>
        )}

        {!simple && (
          <details className="group mt-4">
            <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-sm font-semibold text-brand hover:border-gold [&::-webkit-details-marker]:hidden">
              <Plus className="h-4 w-4" /> <span className="group-open:hidden">Tambah rencana</span>
              <span className="hidden group-open:inline">Tutup form</span>
            </summary>
            <AddPlanForm date={today} works={works.map((w) => ({ id: w.id, title: w.name }))} dreams={dreams.map((d) => ({ id: d.id, title: d.title }))} left={left} />
          </details>
        )}
      </section>

      <AccQueue items={accQueue} showWs />
      <LateQueue items={lateQueue} showWs today={today} />

      {alerts.length > 0 && (
        <div id="tim-tindakan" className="scroll-mt-24">
          <NeedsAction items={alerts} today={today} tomorrow={tomorrow} showWs title="Tugas aktivitas yang perlu tindakan" />
        </div>
      )}

      {/* 3. Kebiasaan (+ syukur). */}
      {!simple && (
        <section id="kebiasaan" className="card scroll-mt-24 p-5 lg:p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <Repeat className="h-5 w-5 text-gold" /> Kebiasaan hari ini
            </h2>
            {habits.length > 0 && (
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${doneHabit.size >= habits.length ? "bg-success/10 text-success" : "bg-paper text-muted"}`}>
                {habits.filter((h) => doneHabit.has(h.id)).length}/{habits.length}
              </span>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {habits.map((h) => {
              const on = doneHabit.has(h.id);
              return (
                <form key={h.id} action={toggleHabit}>
                  <input type="hidden" name="id" value={h.id} />
                  <input type="hidden" name="date" value={today} />
                  <input type="hidden" name="done" value={on ? "1" : "0"} />
                  <PendingButton className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition active:scale-[.98] ${on ? "border-success/30 bg-success/5" : "border-line hover:border-gold"}`}>
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg ${on ? "bg-success text-white" : "bg-paper"}`}>{on ? "✓" : h.emoji}</span>
                    <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${on ? "text-success" : "text-heading"}`}>{h.name}</span>
                  </PendingButton>
                </form>
              );
            })}
            <Link href="/kebiasaan" className={`flex items-center gap-3 rounded-xl border p-2.5 text-sm font-semibold ${syukur ? "border-success/30 bg-success/5 text-success" : "border-line text-heading hover:border-gold"}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg ${syukur ? "bg-success text-white" : "bg-paper"}`}>{syukur ? "✓" : "🙏"}</span>
              <span className="min-w-0 flex-1 truncate">{syukur ? "Syukur hari ini sudah ditulis" : "Tulis 3 hal yang disyukuri"}</span>
            </Link>
          </div>
          {habits.length === 0 && (
            <Link href="/rutinitas" className="mt-2 block rounded-xl border border-dashed border-line py-2.5 text-center text-sm font-semibold text-muted hover:border-gold">
              + Tentukan kebiasaan harian
            </Link>
          )}
        </section>
      )}

      {/* 4. Status keuangan + pengingat lapor harian. */}
      {!simple && (
        <section id="keuangan" className={`card scroll-mt-24 p-5 lg:p-6 ${finToday.reported ? "" : "border-gold/50"}`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <WalletIcon className="h-5 w-5 text-success" /> Keuangan hari ini
            </h2>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${finToday.reported ? "bg-success/10 text-success" : "bg-gold-soft text-brand"}`}>{finToday.reported ? "✓ Sudah lapor" : "Belum lapor"}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["personal", "business"] as const).map((w) => (
              <Link key={w} href={w === "business" ? "/keuangan?w=business" : "/keuangan"} className="rounded-xl bg-paper p-3 hover:bg-gold-soft/50">
                <p className="text-xs text-muted">{w === "personal" ? "🙂 Saldo pribadi" : "🏪 Saldo usaha"}</p>
                <p className={`mt-0.5 font-bold ${fin.balances[w] < 0 ? "text-danger" : "text-heading"}`}>{rupiah(fin.balances[w])}</p>
              </Link>
            ))}
          </div>
          {(() => {
            // Buku bersama (keluarga, kas bersama, atau usaha orang lain tempat saya ikut mencatat).
            const shared = fin.books.filter((b) => b.status === "active" && (b.kind !== "business" || !b.mine || b.managed));
            if (!shared.length) return null;
            return (
              <div className="mt-2 flex flex-wrap gap-2">
                {shared.map((b) => (
                  <Link key={b.id} href={`/keuangan?b=${b.id}`} className="rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-heading hover:bg-gold-soft/50">
                    {BOOK_EMOJI[b.kind]} {b.name}: {rupiah(fin.pockets.filter((p) => p.book_id === b.id).reduce((n, p) => n + p.balance, 0))}
                  </Link>
                ))}
              </div>
            );
          })()}
          {dueSoon.list.length > 0 && (
            <Link href="/keuangan/tagihan" className="mt-3 block rounded-xl border border-gold bg-gold-soft/40 p-3 text-sm hover:bg-gold-soft/70">
              <b className="text-heading">⏰ Tagihan & piutang 3 hari ke depan</b>
              <ul className="mt-1 space-y-0.5 text-xs text-ink">
                {dueSoon.list.slice(0, 4).map((d) => (
                  <li key={d.id} className="flex justify-between gap-2">
                    <span className="truncate">{d.kind === "receivable" ? "🤲 " : "🧾 "}{d.name}{d.due < today ? " (terlewat)" : d.due === today ? " (hari ini)" : ""}</span>
                    <span className="shrink-0 font-semibold">{rupiah(Math.min(d.value, d.installment || d.value))}</span>
                  </li>
                ))}
              </ul>
              <span className="mt-1 block text-xs font-semibold text-brand">Bayar / catat pembayaran ›</span>
            </Link>
          )}
          {toCollect.length > 0 && (
            <Link href="/keuangan/project" className="mt-3 block rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm">
              <b className="text-danger">💰 {toCollect.length} project sudah waktunya dibayar</b>
              <span className="block text-xs text-ink">
                {toCollect.slice(0, 2).map((p) => `${p.name} (sisa ${rupiah(p.left)})`).join(", ")}
                {toCollect.length > 2 ? ", …" : ""} · Ingatkan klien lewat WA ›
              </span>
            </Link>
          )}
          <p className="mt-3 text-sm text-muted">
            {finToday.count > 0
              ? `Hari ini: ${finToday.count} catatan · masuk ${rupiah(finToday.in)} · keluar ${rupiah(finToday.out)}.`
              : finToday.noTx
                ? "Anda menandai hari ini tanpa transaksi."
                : "Jangan lupa lapor keuangan hari ini: catat setiap uang masuk dan keluar. Tidak ada transaksi? Tandai saja."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <CatatButton className="btn-primary flex-1 py-2.5">+ Catat transaksi</CatatButton>
            {finToday.count === 0 && (
              <form action={markNoTx} className="flex-1">
                {finToday.noTx && <input type="hidden" name="undo" value="1" />}
                <PendingButton className="btn-ghost w-full py-2.5">{finToday.noTx ? "Batalkan tanda" : "Tidak ada transaksi"}</PendingButton>
              </form>
            )}
          </div>
        </section>
      )}

      {simple && (
        <Link href="/journey" className="block rounded-2xl border border-gold/50 bg-gold-soft p-5 text-sm hover:brightness-95">
          <b className="block text-heading">🌱 Di sini juga bisa bantu Anda menyusun masa depan lho</b>
          <span className="mt-1 block text-muted">Selain tugas kerja, EClub membantu Anda menulis mimpi, merapikan keuangan, dan membuat rencana harian menuju mimpi itu. Pelan-pelan saja, 5 langkah.</span>
          <span className="mt-2 inline-flex items-center gap-1 font-semibold text-brand">
            Lihat 5 langkahnya <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      )}

      {newOrders > 0 && (
        <Link href="/bisnis/pesanan?s=new" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft p-4 shadow-soft hover:border-gold">
          <span className="text-2xl">🛍️</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">{newOrders} pesanan baru di etalase Anda</b>
            <span className="text-muted">Proses sekarang, lalu tandai selesai supaya uangnya langsung tercatat.</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
        </Link>
      )}

      {lowItems.length > 0 && (
        <Link href="/bisnis/stok" className="flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4 shadow-soft hover:border-danger/50">
          <span className="text-2xl">📦</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">{lowItems.length} produk stoknya menipis</b>
            <span className="text-muted">{lowItems.slice(0, 3).map((p) => p.name).join(", ")}. Belanja stok supaya tidak kehabisan saat ramai.</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
        </Link>
      )}

      {bizOwner && !shopExists && !simple && !lite && (
        <Link href="/bisnis" className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-soft hover:border-gold">
          <span className="text-2xl">🏪</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">Usaha Anda sudah jalan. Saatnya buka Bisnisku</b>
            <span className="text-muted">Kasir di HP, stok, pelanggan, laporan laba, dan etalase online. Semua otomatis masuk Keuangan.</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
        </Link>
      )}

      {reviewDue && !simple && !lite && (
        <Link href="/evaluasi#mingguan" className="flex items-center gap-3 rounded-2xl bg-brand p-4 text-white shadow-soft hover:brightness-110">
          <span className="text-2xl">🏆</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block">Hari Minggu: waktunya Rapor Mingguan</b>
            <span className="text-white/75">2 menit: apa yang berhasil, apa yang diperbaiki, fokus minggu depan.</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-gold" />
        </Link>
      )}

      {/* Info tambahan (pengumuman acara EClub, WA, kelas, tawaran) dilipat supaya Hari ini fokus ke yang dikerjakan.
          Ditekan baru terbuka (13 Des 2026, Ridha). Acara EClub yang hari ini tetap tampil di luar lipatan. */}
      {extraCount > 0 && (
        <details className="group rounded-2xl border border-line bg-card px-4 py-3" open={soonEvents.some((e) => daysBetween(today, new Date(e.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })) === 0) || undefined}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-heading">
            <span>📣 Pengumuman & info lainnya <span className="font-normal text-muted">({extraCount})</span></span>
            <span className="text-xs text-brand group-open:hidden">Buka ›</span>
            <span className="hidden text-xs text-muted group-open:inline">Tutup</span>
          </summary>
          <div className="mt-3 space-y-3">
      {soonEvents.map((e) => {
        const d = daysBetween(today, new Date(e.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }));
        return (
          <Link key={e.id} href="/event" className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm hover:border-gold">
            <span className="text-xl">📅</span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-heading">{e.title}</b>
              <span className="text-xs text-muted">
                {d === 0 ? "Hari ini" : d === 1 ? "Besok" : "Lusa"}, {new Date(e.starts_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB · {e.registered ? "Anda terdaftar ✓" : "belum daftar"}
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
          </Link>
        );
      })}

      {!simple && !lite && <WaInboxCard number={waInboxNumber(settings)} allowed={waAllowed} compact />}

      {lesson && !simple && (
        <Link href={`/learn/${lesson.slug}/${lesson.lessonId}`} className="flex items-center gap-2 rounded-xl px-1 text-sm hover:underline">
          <span>🎓</span>
          <span className="min-w-0 flex-1 truncate text-muted">
            Lanjut belajar: <b className="text-heading">{lesson.title}</b>
          </span>
          <span className="shrink-0 text-xs text-muted">
            {lesson.done}/{lesson.total}
          </span>
        </Link>
      )}

      {/* Ajakan Pro AI untuk member Gratis & Plus: cerita sekali, rencana/uang/syukur tersusun sendiri. */}
      {/* Akun Gratis: satu ajakan kecil saja (bila kartu Trial tidak sedang tampil). */}
      {lite && trial.state !== "eligible" && (
        <Link href="/fitur-plus" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/50 px-4 py-3 text-sm hover:bg-gold-soft">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-gold">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">Mau lebih lengkap?</b>
            <span className="block text-xs text-muted">Lihat apa saja yang terbuka di EClub Plus.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
        </Link>
      )}

      {aiConfigured() && acc.tier !== "pro" && !isAdmin(acc.role) && !simple && !lite && (
        <ProTeaser
          title="Malas mengisi satu per satu? Cukup cerita."
          desc="Asisten Pro AI menyusun rencana, catatan uang, kebiasaan & syukur dari cerita Anda."
          cta="Coba Pro AI"
        />
      )}

          </div>
        </details>
      )}

      {/* 5. Tombol kecil ke fitur lain. */}
      <nav aria-label="Fitur lain" className="grid grid-cols-4 gap-2">
        {shortcuts.map(([icon, label, href]) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-1 rounded-xl border border-line bg-card px-1 py-2.5 text-center text-[11px] font-semibold text-heading hover:border-gold">
            <span className="text-lg leading-none">{icon}</span>
            {label}
          </Link>
        ))}
      </nav>

      <QuickAdd defaultWallet="personal" pockets={fin.pockets} books={fin.books} plus={plus} teaser={assistantConfig(settings).teaser} fab={false} dreams={dreams.map((d) => ({ id: d.id, title: d.title }))} />
    </div>
  );
}
