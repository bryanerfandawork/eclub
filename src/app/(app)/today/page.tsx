import { QuranToday } from "@/components/quran/today";
import { AmalankuToday } from "@/components/ikhtiar/today";
import { IkhtiarCard } from "@/components/ikhtiar/recommend-card";
import { quranIcon } from "@/lib/quran-server";
import { productSummary } from "@/lib/variants";
import { heldBalance } from "@/lib/pockets";
import { getReminders } from "@/lib/reminder-server";
import { ReminderRow } from "@/components/reminder/row";
import { daysUntil } from "@/lib/reminder";
import { getFlashback, getTlInvites } from "@/lib/linimasa-server";
import { diaryFlashbackHint } from "@/lib/diary-server";
import { FlashbackCard } from "@/components/linimasa/flashback";
import { InviteCard } from "@/components/linimasa/invite-card";
import { getBirthday, getGame } from "@/lib/game-server";
import { BirthdayCard } from "@/components/game/birthday-card";
import { getAvatarState } from "@/lib/avatar-server";
import { MissionCard } from "@/components/game/mission-card";
import { GoldInvite, type Invite } from "@/components/game/gold-invite";
import { myShare, refUrl, SITE } from "@/lib/share";
import { weekdayMon } from "@/lib/game";
import { TargetBar } from "@/components/today/target-bar";
import { getTargetToday } from "@/lib/target-server";
import { ChallengeCard } from "@/components/challenge/today-card";
import { RewardRow } from "@/components/game/reward-row";
import { steadyHabits } from "@/lib/challenge";
import { getChallenges } from "@/lib/challenge-server";
import { StartDay } from "@/components/game/start-day";
import Link from "next/link";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { StatusBox } from "@/components/today/status-box";
import { ServiceGrid } from "@/components/today/service-grid";
import { ArrowRight, CalendarCheck2, Wallet as WalletIcon, CheckCircle2, Circle, Clock, Plus, Sparkles, X } from "lucide-react";
import { closeDaily, followupDaily, toggleDaily } from "@/app/actions/growth";
import { toggleHabit } from "@/app/actions/habits";
import { markNoTx } from "@/app/actions/finance";
import { CatatButton, QuickAdd } from "@/components/finance/quick-add";
import { getFinance, getFinToday, getCustomCats } from "@/lib/finance-server";
import { countNewOrders, getMyShop, hasShop, isBusinessOwner } from "@/lib/shop-server";
import { lowStock } from "@/lib/shop";
import { BOOK_EMOJI } from "@/lib/finance";
import { canUseWaAssistant, waInboxNumber, communityWaUrl, couponInfo, getAccount, getLimit, getSettings, isAdmin } from "@/lib/plans";
import { getTrial } from "@/lib/trial";
import { TrialCard } from "@/components/trial-card";
import { SubReminder } from "@/components/sub-card";
import { getSub } from "@/lib/sub-server";
import { assistantConfig } from "@/lib/assistant-config";
import { rupiah } from "@/lib/format";
import { PendingButton } from "@/components/pending-button";
import { AddPlanForm } from "@/components/plan-form";
import { ProgressBar } from "@/components/ui";
import { daysBetween, getHabitsToday, getSyukurToday, getWorks, originOf, statusOf } from "@/lib/assistant";
import { getConsistency, getDailyRange, getDreams, getProfile } from "@/lib/data";
import { COMEBACK_DAYS } from "@/lib/consistency";
import { WaInboxCard } from "@/components/wa-inbox-card";
import { demoDaily } from "@/lib/demo";
import { tanggalPanjang, tanggalPendek, todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import type { DailyAction } from "@/lib/types";
import { getAccQueue, getLateQueue, getManagedAlerts, getMyTeamItems, getMyTeamTasks, getTeamState, isLate, runRepeats } from "@/lib/team";
import { AccQueue } from "@/components/team/acc-queue";
import { FollowupList } from "@/components/team/followup";
import { NoticeToday } from "@/components/team/notice-board";
import { getMyNotices } from "@/lib/notice-server";
import { getMyFollowups } from "@/lib/followup-server";
import { UnfinishedQueue, UnfinishedTodoCard } from "@/components/team/unfinished";
import { getMyUnfinished, getUnfinishedQueue, tasksWithPoints } from "@/lib/unfinished-server";
import { UNFINISHED_HOUR, covered, kindText, wibHour } from "@/lib/unfinished";
import { LateQueue } from "@/components/team/late-queue";
import { DecisionTag } from "@/components/team/decision-tag";
import { toggleItem } from "@/app/actions/team";
import { PROOF_KINDS, plainTitle, proofKindOf } from "@/lib/proof";
import { getProjectDue } from "@/lib/project-money-server";
import { getPendingMoney } from "@/lib/ws-money-server";
import { MoneyApprovals } from "@/components/finance/money-approvals";
import { getDueSoon } from "@/lib/networth-server";
import { debtHref } from "@/lib/debts";
import { NeedsAction } from "@/components/team/needs-action";
import { TaskRow } from "@/components/team/task-row";
import { RunningBar } from "@/components/team/work-timer";
import { getMyRunning } from "@/lib/worktime-server";
import { getAccWaiting, getMyShift } from "@/lib/shift-server";
import { ShiftCard } from "@/components/shift/shift-card";
import { getJourney } from "@/lib/steps-server";
import { getLastReview, getNextLesson } from "@/lib/overview-server";
import { getEvents } from "@/lib/schedule";
import { dayOf, getMyAgenda } from "@/lib/agenda";
import { AgendaRow } from "@/components/agenda/agenda-row";
import { SmartNudge } from "@/components/ai/smart-nudge";
import { aiConfigured } from "@/lib/ai";
import { ProTeaser } from "@/components/ai/pro-teaser";
import { isLite } from "@/lib/lite";
import { Suspense } from "react";
import { FoodFocus } from "@/components/avatar/food-focus";
import { FeedCelebrate } from "@/components/avatar/feed-celebrate";

export const metadata = { title: "Hari ini" };

const jktDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : "");

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ selesai?: string; trial?: string; /** Tantangan yang baru dibuat. */ tantangan?: string }> }) {
  const sp = await searchParams;
  const justDone = sp.selesai === "1";
  const today = todayJakarta();
  const tomorrow = todayJakarta(1);
  // Kecepatan (13 Des): semua data diambil BERSAMAAN dalam satu gelombang, bukan 6 gelombang berurutan.
  // Hanya data tim yang menunggu "rapikan tugas rutin" (runRepeats, maks sekali per beberapa jam per orang).
  const ticked = runRepeats();
  const afterTick = <T,>(f: () => Promise<T>) => ticked.then(f);
  const [
    [items, works, allDreams, { habits: habitsAll, logs }, limit, syukur, challenge],
    [fin, finToday, acc, teamTasks, team],
    [teamItemsAll, projectDue, dueSoon, alertsAll, running],
    [accQueue, lateQueue, flash, tlInvites, diaryAgo],
    [journey, lesson, review, events, trial, settings, agenda],
    [cons, profile, newOrders, bizOwner, shopExists, myShop, lite, waAllowed, game, av, bday, target, share],
    reminders,
    followups,
    unfinished,
    unfinishedAll,
    pendingMoney,
    notices,
    myShift,
    accWait,
    withQuran,
    sub,
  ] = await Promise.all([
    Promise.all([
      isDemoMode ? Promise.resolve(demoDaily) : getDailyRange(todayJakarta(-29), tomorrow),
      getWorks(),
      getDreams(),
      getHabitsToday(),
      getLimit("daily_action"),
      getSyukurToday(),
      getChallenges(),
    ]),
    Promise.all([getFinance(today.slice(0, 7)), getFinToday(), getAccount(), getMyTeamTasks(today, tomorrow), getTeamState()]),
    Promise.all([afterTick(() => getMyTeamItems(today, todayJakarta(3))), getProjectDue(), getDueSoon(3), afterTick(() => getManagedAlerts(today)), getMyRunning()]),
    Promise.all([afterTick(() => getAccQueue()), afterTick(() => getLateQueue()), getFlashback(), getTlInvites(), diaryFlashbackHint()]),
    Promise.all([getJourney(), getNextLesson(), getLastReview(), getEvents(), getTrial(), getSettings(), getMyAgenda(new Date(`${today}T00:00:00+07:00`).toISOString(), new Date(`${todayJakarta(2)}T00:00:00+07:00`).toISOString())]),
    // Tampilan Sederhana (akun Gratis): hanya kartu dasar, ajakan Plus cukup satu kartu kecil.
    Promise.all([getConsistency(), getProfile(), countNewOrders(), isBusinessOwner(), hasShop(), getMyShop(), isLite(), canUseWaAssistant(), getGame(), getAvatarState(), getBirthday(), getTargetToday(), weekdayMon(today) === 4 ? myShare() : Promise.resolve(null)]),
    getReminders(),
    getMyFollowups(today),
    getMyUnfinished(),
    afterTick(() => getUnfinishedQueue()),
    getPendingMoney().then((l) => l.filter((p) => p.mine)),
    getMyNotices(),
    getMyShift(),
    getAccWaiting(),
    quranIcon(),
    getSub(),
  ]);
  // Satu tugas cukup muncul sekali di "butuh perhatian": yang sudah ada di Perlu ACC / Tugas rutin belum lengkap tidak diulang.
  const unQueue = unfinishedAll.filter((q) => !lateQueue.some((l) => l.id === q.task));
  const queued = new Set([...[...accQueue, ...lateQueue].map((q) => q.id), ...unQueue.map((q) => q.task)]);
  const alerts = alertsAll.filter((t) => !queued.has(t.id));
  const coupon = couponInfo(settings);
  // Jumat berkah (game tahap 3): kartu emas ajak teman. Plus = link afiliasi, Gratis = link biasa.
  const invite: Invite | null = share
    ? share.eligible && share.code
      ? { url: refUrl("/", share.code), text: `Aku pakai EClub buat menata mimpi, keuangan, dan usaha. Coba gratis ya. Pakai kode *${share.code}* biar hemat ${share.discount}% kalau upgrade:`, plus: true, rate: share.rate }
      : { url: SITE, text: "Aku pakai EClub buat menata mimpi, keuangan, dan usaha setiap hari. Gratis, yuk coba bareng:", plus: false, rate: share.rate }
    : null;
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
  // Lapor belum selesai (SQL 124): sore hari semua yang belum beres, pagi hari hanya sisa hari sebelumnya.
  const evening = wibHour() >= UNFINISHED_HOUR;
  const toReport = teamNow
    .filter((t) => t.status === "open" && unfinished.ws.has(t.workspace_id) && (evening || t.plan_date < today) && t.id !== running?.task_id && !covered(unfinished.last.get(t.id), t.plan_date, today))
    .map((t) => ({ id: t.id, workspace_id: t.workspace_id, title: t.title, ws_name: t.ws_name, routine: !!t.repeat_id, canTomorrow: !t.repeat_id || !t.late_until || t.late_until > today, late: t.plan_date < today }));
  const withPoints = await tasksWithPoints(toReport.map((t) => t.id));
  const reportOf = (t: { id: string; plan_date: string; status: string }) => {
    const r = t.status === "open" ? unfinished.last.get(t.id) : undefined;
    return r && covered(r, t.plan_date, today) ? kindText(r) : undefined;
  };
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
  // Kebiasaan milik Tantangan diisi dari Mode Fokus, tidak diulang di daftar Kebiasaan.
  const habits = steadyHabits(habitsAll, challenge.items);
  const challengeOn = challenge.items.some((c) => c.status === "active" || c.status === "done");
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
          <form action={toggleDaily} className="shrink-0" data-cheer={st === "done" ? undefined : "rencana"}>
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

  // Ikon layanan unggulan (7 + Semua). Sisanya (Evaluasi, Target, Rutinitas, Statistik, dll) ada di Semua.
  const services: [string, string, string][] = lite
    ? [
        ["✨", "Mimpi", "/goals"],
        ["💰", "Keuangan", "/keuangan"],
        ["🧭", "Cek Posisi", "/posisi"],
        ["🎓", "Belajar", "/learn"],
        ["🌱", "Langkah Awal", "/journey"],
        ["🎮", "Taman", "/dashboard"],
        ["⭐", "Fitur Plus", "/fitur-plus"],
      ]
    : simple
      ? [
          ["📁", "Aktivitas", "/tim"],
          ["🗓️", "Acara", "/tim/acara"],
          ["🌱", "Langkah Awal", "/journey"],
          ["🎮", "Taman", "/dashboard"],
          ["🎓", "Belajar", "/learn"],
          ["👤", "Profil", "/profile"],
        ]
      : [
          ["🏪", "Bisnis", "/bisnis"],
          ["💰", "Keuangan", "/keuangan"],
          ["📁", "Aktivitas", "/tim"],
          ["✨", "Mimpi", "/goals"],
          ["📄", "CV", "/profile/cv"],
          ["🗓️", "Acara", "/tim/acara"],
          ["🏆", "Evaluasi", "/evaluasi#mingguan"],
        ];

  // Al-Qur'an untuk yang memilih Islam. Tempatnya cukup 7, jadi satu ikon yang punya jalan lain pindah ke Semua:
  // Taman (ada di wajah avatar) untuk Gratis, Evaluasi (ada di kartu Rapor dan Semua) untuk tampilan lengkap.
  if (withQuran) {
    if (services.length >= 7) services.splice(services.findIndex(([, , href]) => href === (lite ? "/dashboard" : "/evaluasi#mingguan")), 1);
    services.splice(simple ? 1 : 3, 0, ["📖", "Al-Qur'an", "/amalan?tab=quran"]);
  }

  // Menu Pengingat: hanya yang sudah dekat (3 hari) atau terlewat.
  const remindSoon = reminders.list.filter((r) => r.status === "active" && !reminders.locked.has(r.id) && daysUntil(today, r.due_date) <= 3);

  // Hari ini (tata ulang 13 Des 2026, Ridha), urut seperti beranda aplikasi besar:
  // wajah + "Ada kabar apa?" → ikon layanan → "N hal butuh perhatian" (lipatan) → misi → daftar hari ini → laporan harian → lainnya.
  const attention = [
    ...accQueue.map(() => 1),
    ...lateQueue.map(() => 1),
    ...unQueue.map(() => 1),
    ...alerts.map(() => 1),
    ...pendingMoney.map(() => 1),
    reviewDue && !simple && !lite ? 1 : 0,
    newOrders > 0 ? 1 : 0,
    lowItems.length > 0 ? 1 : 0,
    dueSoon.list.length > 0 ? 1 : 0,
    remindSoon.length > 0 ? 1 : 0,
    toCollect.length > 0 ? 1 : 0,
    !journey.setupDone && !simple && journey.next ? 1 : 0,
  ].reduce<number>((n, x) => n + x, 0);
  const urgent = pendingMoney.length + accQueue.length + lateQueue.length + unQueue.length + alerts.length > 0 || toCollect.length > 0 || dueSoon.list.some((d) => d.due <= today) || remindSoon.some((r) => r.due_date <= today);
  const newChallenge = sp.tantangan ? challenge.items.find((c) => c.id === sp.tantangan && c.status === "active") : undefined;
  const challengeCard = challenge.ready && (challengeOn || !comeback);
  const habitDone = habits.filter((h) => doneHabit.has(h.id)).length;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Timer kerja yang sedang berjalan (SQL 076), supaya tidak lupa dijeda / diselesaikan. */}
      {running && <RunningBar r={running} back="/today" />}
      {/* Shift di bisnis (SQL 135): mulai / selesai kerja. */}
      <ShiftCard my={myShift} />
      {accWait && (
        <a href={`/api/bisnis/pilih?id=${accWait.shop}&ke=acc`} className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/60 p-4 text-sm">
          <span className="text-2xl">🧾</span>
          <span className="min-w-0 flex-1"><b className="block text-heading">{accWait.n} transaksi kasir menunggu ACC Anda</b><span className="text-xs text-muted">Kasir minta ubah atau batal. Lihat alasannya dulu.</span></span>
          <span className="shrink-0 text-xs font-bold text-brand">Buka</span>
        </a>
      )}

      {justDone && (
        <section className="rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">
          <b>🎉 Selamat, setup awal Anda selesai!</b> Mulai sekarang EClub langsung membuka halaman ini setiap kali dibuka. Teman Tumbuh dan Peta Perjalanan Anda ada di Taman Tumbuh. Isian lain boleh dilengkapi pelan-pelan lewat menu Langkah Awal.
        </section>
      )}

      {/* Wajah: avatar + sapaan + api semangat + level. */}
      <header className="flex items-center gap-3">
        <Link href="/dashboard" className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-gold-soft ring-2 ring-gold/50" aria-label="Buka Taman Tumbuh">
          <TemanTumbuh a={av.avatar} mood="ceria" size={52} still className="mt-3" hat={!!bday} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-extrabold text-heading">Halo{firstName ? `, ${firstName}` : ""} 👋</p>
          <p className="text-xs text-muted">{tanggalPanjang(today)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-[11px] font-bold text-heading">
          {cons.streak > 0 && <span className="rounded-full bg-gold-soft px-2 py-0.5">🔥 {cons.streak} hari</span>}
        </div>
      </header>

      {/* Langganan tinggal 7 hari atau baru berakhir: satu baris dengan tombolnya. */}
      <SubReminder sub={sub} />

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

      {/* Papan pengumuman aktivitas (SQL 123): hanya yang belum dibaca. */}
      <NoticeToday items={notices} />

      {!simple && <StatusBox first={firstName || "Sahabat"} habits={habits.map((h) => ({ id: h.id, name: h.name, emoji: h.emoji, done: doneHabit.has(h.id) }))} pockets={fin.pockets} books={fin.books} />}

      {/* Tantangan (SQL 116): yang berjalan, atau ajakan satu baris. Mode Fokus terbuka sendiri dari kerangka aplikasi. */}
      {challengeCard && <ChallengeCard items={challenge.items} day={today} />}

      {/* Al-Qur'an (SQL 145): satu baris untuk yang sudah mulai membaca. */}
      <Suspense>
        <QuranToday />
      </Suspense>

      {/* Tantangan yang baru dibuat: ditawari ikhtiar langitnya, boleh dilakukan atau tidak. */}
      {newChallenge && (
        <Suspense>
          <IkhtiarCard title={newChallenge.title} cat={newChallenge.category} what="tantangan" id={newChallenge.id} baru />
        </Suspense>
      )}

      {/* Amalanku (SQL 149): satu baris, atau satu ajakan dari mimpi. */}
      {!simple && (
        <Suspense>
          <AmalankuToday />
        </Suspense>
      )}

      {/* Kebiasaan tetap menempel di bawah Tantangan: satu tempat. Belum punya = ajakannya cukup dari kartu Tantangan. */}
      {!simple && (habits.length > 0 || !challengeCard) && (
        <section id="kebiasaan" className="card scroll-mt-24 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-heading">🔁 Kebiasaan tetap</h2>
            {habits.length > 0 ? (
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${habitDone >= habits.length ? "bg-success/10 text-success" : "bg-paper text-muted"}`}>
                  {habitDone}/{habits.length}
                </span>
                <Link href="/tantangan#kebiasaan" className="rounded-full border border-line px-2.5 py-0.5 text-[11px] font-semibold text-brand hover:border-gold">
                  ✏️ Ubah / Tambah
                </Link>
              </span>
            ) : (
              <Link href="/tantangan#kebiasaan" className="text-xs font-semibold text-brand">+ Tentukan kebiasaan</Link>
            )}
          </div>
          {habits.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {habits.map((h) => {
                const on = doneHabit.has(h.id);
                return (
                  <form key={h.id} action={toggleHabit} data-cheer={on ? undefined : "kebiasaan"}>
                    <input type="hidden" name="id" value={h.id} />
                    <input type="hidden" name="date" value={today} />
                    <input type="hidden" name="done" value={on ? "1" : "0"} />
                    <PendingButton className={`inline-flex max-w-[14rem] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${on ? "border-success/30 bg-success/10 text-success" : "border-line bg-card text-heading hover:border-gold"}`}>
                      <span>{on ? "✓" : h.emoji}</span>
                      <span className="truncate">{h.name}</span>
                    </PendingButton>
                  </form>
                );
              })}
            </div>
          )}
        </section>
      )}

      {game.ready && challengeOn && !simple && journey.setupDone && <RewardRow key={game.missions.map((m) => `${m.done}${m.claimed}`).join()} missions={game.missions} chestClaimed={game.chestClaimed} />}

      <ServiceGrid items={services} />

      {/* Hadiah ulang tahun (SQL 083): ucapan + kode diskon tambahan paket tahunan, beberapa hari sejak hari ulang tahun. */}
      {bday && <BirthdayCard g={bday} first={firstName || "Sahabat"} showPrices={acc.tier !== "pro" && !isAdmin(acc.role)} />}

      {/* Event EClub 3 hari ke depan selalu tampil (tidak dilipat) supaya tidak lupa (13 Des 2026, Ridha). */}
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

      {/* Semua yang butuh tindakan (ACC, tugas tim, tagihan, pesanan, pengumuman) jadi satu lipatan. */}
      {attention > 0 && (
        <details className={`group rounded-2xl border px-4 py-3 ${urgent ? "border-danger/30 bg-danger/5" : "border-gold/50 bg-gold-soft/40"}`}>
          <summary className="flex cursor-pointer list-none items-center gap-3 text-sm font-bold text-heading">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-white ${urgent ? "bg-danger" : "bg-brand"}`}>{attention}</span>
            <span className="min-w-0 flex-1">{attention} hal butuh perhatianmu sekarang</span>
            <span className="text-xs font-semibold text-brand group-open:hidden">Lihat ›</span>
            <span className="hidden text-xs font-semibold text-muted group-open:inline">Tutup</span>
          </summary>
          <div className="mt-3 space-y-3">
      {!journey.setupDone && !simple && journey.next && (
        <Link href={journey.next.href} className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft px-4 py-3 text-sm hover:brightness-95">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{journey.current}/{journey.steps.length}</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">Setup Anda belum selesai ({journey.pct}%)</b>
            <span className="block truncate text-xs text-muted">Berikutnya: {journey.next.label}</span>
            <span className="mt-1 block"><DecisionTag>Lanjutkan setup</DecisionTag></span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
        </Link>
      )}
      <MoneyApprovals items={pendingMoney} />
      <AccQueue items={accQueue} showWs />
      <LateQueue items={lateQueue} showWs today={today} />
      <UnfinishedQueue items={unQueue} showWs />
      {alerts.length > 0 && (
        <div id="tim-tindakan" className="scroll-mt-24">
          <NeedsAction items={alerts} today={today} tomorrow={tomorrow} showWs title="Tugas aktivitas yang perlu tindakan" />
        </div>
      )}
      {reviewDue && !simple && !lite && (
        <Link href="/evaluasi#mingguan" className="flex items-center gap-3 rounded-2xl bg-brand p-4 text-white shadow-soft hover:brightness-110">
          <span className="text-2xl">🏆</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block">Hari Minggu: waktunya Rapor Mingguan</b>
            <span className="text-white/75">2 menit: apa yang berhasil, apa yang diperbaiki, fokus minggu depan.</span>
            <span className="mt-1 block"><DecisionTag tone="light">Isi Rapor Mingguan</DecisionTag></span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-gold" />
        </Link>
      )}
      {weekdayMon(today) === 6 && journey.setupDone && !simple && (
        <Link href="/dashboard#pekan" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-card px-4 py-3 text-sm hover:shadow-soft">
          <span className="text-xl">📸</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">Kartu Pekan Ini sudah jadi</b>
            <span className="text-muted">Lihat ringkasan 7 hari Anda dan bagikan ke WhatsApp.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
        </Link>
      )}
      {newOrders > 0 && (
        <Link href="/bisnis/pesanan?s=new" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft p-4 shadow-soft hover:border-gold">
          <span className="text-2xl">🛍️</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">{newOrders} pesanan baru di etalase Anda</b>
            <span className="text-muted">Proses sekarang, lalu tandai selesai supaya uangnya langsung tercatat.</span>
            <span className="mt-1 block"><DecisionTag>Proses pesanan</DecisionTag></span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
        </Link>
      )}
      {lowItems.length > 0 && (
        <Link href="/bisnis/stok" className="flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4 shadow-soft hover:border-danger/50">
          <span className="text-2xl">📦</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">{lowItems.length} barang stoknya menipis</b>
            <span className="text-muted">{productSummary(lowItems, myShop.catalog)}. Belanja stok supaya tidak kehabisan saat ramai.</span>
            <span className="mt-1 block"><DecisionTag>Belanja stok</DecisionTag></span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
        </Link>
      )}
          {dueSoon.list.length > 0 && (
            <div className="mt-3 rounded-xl border border-gold bg-gold-soft/40 p-3 text-sm">
              <DecisionTag>Bayar atau catat pembayaran</DecisionTag>
              <b className="mt-1 block text-heading">⏰ Tagihan & piutang 3 hari ke depan</b>
              <ul className="mt-1 space-y-0.5 text-xs text-ink">
                {dueSoon.list.slice(0, 4).map((d) => (
                  <li key={d.id}>
                  {/* Tiap baris membuka tempatnya: pribadi, buku usaha, atau gaji. */}
                  <a href={debtHref(d)} className="flex justify-between gap-2 py-1 hover:text-brand">
                    <span className="truncate">{d.kind === "receivable" ? "🤲 " : "🧾 "}{d.name}{d.due < today ? " (terlewat)" : d.due === today ? " (hari ini)" : ""}</span>
                    <span className="shrink-0 font-semibold">{rupiah(Math.min(d.value, d.installment || d.value))}</span>
                  </a>
                  </li>
                ))}
              </ul>
              <a href={debtHref(dueSoon.list[0])} className="mt-1 block text-xs font-semibold text-brand">Bayar / catat pembayaran ›</a>
            </div>
          )}
          {remindSoon.length > 0 && (
            <div className="mt-3 rounded-xl border border-gold bg-gold-soft/40 px-3 pt-3">
              <DecisionTag>Urus lalu tekan Selesai</DecisionTag>
              <b className="mt-1 block text-sm text-heading">🔔 Pengingat</b>
              <div className="divide-y divide-line">
                {remindSoon.slice(0, 4).map((r) => (
                  <ReminderRow key={r.id} r={r} today={today} />
                ))}
              </div>
              <Link href="/pengingat" className="block py-2 text-xs font-semibold text-brand">Semua pengingat ›</Link>
            </div>
          )}
          {toCollect.length > 0 && (
            <Link href="/keuangan/project" className="mt-3 block rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm">
              <DecisionTag tone="danger">Tagih klien</DecisionTag>
              <b className="mt-1 block text-danger">💰 {toCollect.length} project sudah waktunya dibayar</b>
              <span className="block text-xs text-ink">
                {toCollect.slice(0, 2).map((p) => `${p.name} (sisa ${rupiah(p.left)})`).join(", ")}
                {toCollect.length > 2 ? ", …" : ""} · Ingatkan klien lewat WA ›
              </span>
            </Link>
          )}

          </div>
        </details>
      )}

      {/* Pengingat cerdas Pro AI: dibuat sekali sehari, dimuat belakangan supaya halaman tetap cepat. */}
      {aiConfigured() && (acc.tier === "pro" || isAdmin(acc.role)) && !simple && <SmartNudge />}

      {/* Misi harian + poin + level (game tahap 2, SQL 082). Tampil setelah setup selesai, dan diam selama ada Tantangan (hadiahnya lewat RewardRow). */}
      {game.ready && !simple && journey.setupDone && !challengeOn && (
        <MissionCard missions={game.missions} chestClaimed={game.chestClaimed} points={game.points} level={game.level.level} title={game.level.title} pct={game.level.pct} shields={cons.shields} />
      )}
      {game.ready && game.startScreen && !simple && journey.setupDone && !comeback && !challengeOn && (
        <StartDay a={av.avatar} first={firstName || "Sahabat"} day={today} streak={cons.streak} shields={cons.shields} missions={game.missions} gift={game.gift} giftClaimed={game.giftClaimed} hat={!!bday} invite={invite} />
      )}

      {/* Jumat: kartu emas ajak teman (semua akun). */}
      {invite && journey.setupDone && !simple && <GoldInvite inv={invite} />}

      {/* Ajakan berteman Linimasa: langsung Terima / Tolak (semua paket). */}
      <InviteCard invites={tlInvites} />

      {/* Kilas balik Linimasa (SQL 102): momen setahun/sebulan lalu. */}
      <FlashbackCard items={flash} />

      {/* Target Jualan dari mimpi (SQL 084): progres dari uang masuk usaha hari ini. */}
      {target && <TargetBar t={target} />}

      {/* 2. Rencana aksi + tugas aktivitas, satu daftar. */}
      <section id="rencana" data-open={todays.some((a) => statusOf(a) !== "done") ? "0" : "1"} className="card scroll-mt-24 p-5 lg:p-6">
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
                <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start running={running?.task_id} report={reportOf(t)} />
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
                <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start running={running?.task_id} report={reportOf(t)} />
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
              <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start running={running?.task_id} report={reportOf(t)} />
            ))}
            {todays.filter((a) => statusOf(a) === "done").map((a) => (
              <Row key={a.id} a={a} mode="today" />
            ))}
            {teamNow.filter((t) => t.status === "done").map((t) => (
              <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start running={running?.task_id} report={reportOf(t)} />
            ))}
          </ul>
        )}

        {!comeback && <UnfinishedTodoCard items={toReport.map((t) => ({ ...t, points: withPoints.has(t.id) }))} tomorrow={tomorrow} evening={evening} />}

        {/* Tindak lanjut dari laporan tugas (SQL 120): tetap di sini sampai dicentang. */}
        {followups.length > 0 && (
          <div id="tindak-lanjut" className="mt-3 scroll-mt-24 rounded-xl border border-gold/50 bg-gold-soft/50 p-3">
            <p className="mb-2 text-xs font-bold text-heading">📌 Tindak lanjut untuk Anda{followups.some((x) => !x.done) ? ` (${followups.filter((x) => !x.done).length})` : ""}</p>
            <FollowupList items={followups.slice(0, 5)} today={today} me={followups[0].assignee_id ?? ""} label="mine" />
            {followups.length > 5 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-semibold text-brand">Lihat {followups.length - 5} lagi</summary>
                <div className="mt-2">
                  <FollowupList items={followups.slice(5)} today={today} me={followups[0].assignee_id ?? ""} label="mine" />
                </div>
              </details>
            )}
          </div>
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
                <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start running={running?.task_id} report={reportOf(t)} />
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

      {/* Laporan harian = 4 makanan Teman Tumbuh: rencana & kebiasaan (di atas), syukur, keuangan. Dibuat ringkas. */}
      {!simple && (
        <Link id="syukur" href="/kebiasaan" className={`card flex scroll-mt-24 items-center gap-3 p-4 text-sm ${syukur ? "" : "hover:border-gold"}`}>
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg ${syukur ? "bg-success text-white" : "bg-paper"}`}>{syukur ? "✓" : "🙏"}</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">Syukur hari ini</b>
            <span className="block text-xs text-muted">{syukur ? "Sudah ditulis. Mau menambah? Tekan di sini." : "Tulis 3 hal kecil yang disyukuri hari ini."}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
        </Link>
      )}

      {!simple && (
        <Link href="/diary" className="card flex items-center gap-3 p-4 text-sm hover:border-gold">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper text-lg">📔</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">{diaryAgo ? `Kilas balik Diary · ${diaryAgo}` : "Diary"}</b>
            <span className="block text-xs text-muted">{diaryAgo ? `${diaryAgo} Anda menulis Diary. Baca lagi dan lihat sejauh apa Anda bertumbuh.` : "Ada yang mengganjal? Tulis bebas di sini. Rahasia, bisa dikunci PIN."}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
        </Link>
      )}

      {!simple && (
        <section id="keuangan" className={`card scroll-mt-24 p-4 ${finToday.reported ? "" : "border-gold/50"}`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-heading">
              <WalletIcon className="h-4 w-4 text-success" /> Keuangan hari ini
            </h2>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${finToday.reported ? "bg-success/10 text-success" : "bg-gold-soft text-brand"}`}>{finToday.reported ? "✓ Sudah lapor" : "Belum lapor"}</span>
          </div>
          <div className="mt-2 flex gap-2 text-xs">
            {(["personal", "business"] as const).map((w) => (
              <Link key={w} href={w === "business" ? "/keuangan?w=business" : "/keuangan"} className="min-w-0 flex-1 rounded-xl bg-paper px-3 py-2 hover:bg-gold-soft/50">
                <span className="block text-muted">{w === "personal" ? "🙂 Pribadi" : "🏪 Usaha"}</span>
                <b className={`block truncate text-sm ${fin.balances[w] < 0 ? "text-danger" : "text-heading"}`}>{rupiah(fin.balances[w])}</b>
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
                    {BOOK_EMOJI[b.kind]} {b.name}: {rupiah(heldBalance(fin.pockets.filter((p) => p.book_id === b.id)))}
                  </Link>
                ))}
              </div>
            );
          })()}
          <p className="mt-2 text-xs text-muted">
            {finToday.count > 0
              ? `Hari ini: ${finToday.count} catatan · masuk ${rupiah(finToday.in)} · keluar ${rupiah(finToday.out)}.`
              : finToday.noTx
                ? "Anda menandai hari ini tanpa transaksi."
                : "Catat setiap uang masuk dan keluar. Tidak ada transaksi? Tandai saja."}
          </p>
          <div className="mt-2 flex gap-2">
            <CatatButton className="btn-primary flex-1 py-2 text-sm">+ Catat</CatatButton>
            {finToday.count === 0 && (
              <form action={markNoTx} className="flex-1">
                {finToday.noTx && <input type="hidden" name="undo" value="1" />}
                <PendingButton className="btn-ghost w-full py-2 text-sm">{finToday.noTx ? "Batalkan tanda" : "Tidak ada transaksi"}</PendingButton>
              </form>
            )}
          </div>
        </section>
      )}

      {simple && (
        <Link href="/journey" className="block rounded-2xl border border-gold/50 bg-gold-soft p-5 text-sm hover:brightness-95">
          <b className="block text-heading">🌱 Di sini juga bisa bantu Anda menyusun masa depan lho</b>
          <span className="mt-1 block text-muted">Selain tugas kerja, EClub membantu Anda menulis mimpi, merapikan keuangan, dan membuat rencana harian menuju mimpi itu. Mulainya cukup 3 langkah ringan.</span>
          <span className="mt-2 inline-flex items-center gap-1 font-semibold text-brand">
            Lihat langkahnya <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      )}

      {/* Lainnya: tawaran, kelas, komunitas. Paling bawah supaya tidak mengganggu yang dikerjakan. */}
      <TrialCard trial={trial} welcome={sp.trial === "mulai"} coupon={coupon} />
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
      {!simple && !lite && <WaInboxCard number={waInboxNumber(settings)} allowed={waAllowed} compact />}
      {!simple && (
        <Link href="/dashboard#komunitas" className="block px-1 text-xs text-muted hover:underline">
          💬 Ruang diskusi member sekarang ada di <b className="text-heading">Taman Tumbuh</b> ›
        </Link>
      )}

      {/* Tombol makanan di Taman → isian yang tepat; pop-up terima kasih Teman Tumbuh setiap makanan baru (Ridha, 14 Des). */}
      <Suspense fallback={null}>
        <FoodFocus pockets={fin.pockets} books={fin.books} />
      </Suspense>
      {(av.avatar.born_at || isDemoMode) && cons.feed && <FeedCelebrate feed={cons.feed} snacks={cons.snacks} a={av.avatar} first={firstName || "Sahabat"} date={today} hat={!!bday} />}
      <QuickAdd defaultWallet="personal" custom={await getCustomCats()} pockets={fin.pockets} books={fin.books} plus={plus} teaser={assistantConfig(settings).teaser} fab={false} dreams={dreams.map((d) => ({ id: d.id, title: d.title }))} />
    </div>
  );
}
