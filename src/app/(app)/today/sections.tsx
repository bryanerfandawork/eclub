/**
 * Bagian-bagian Hari ini (28 Des 2026, Ridha: yang atas aktif dulu, fitur di bawahnya muncul setelahnya).
 * Tiap bagian mengambil datanya sendiri dan tampil begitu siap (dipasang lewat <Part> di page.tsx).
 * - Data yang dipakai beberapa bagian ada di helper cache() di bawah: tetap satu kali baca per permintaan.
 * - Bagian di bawah layar menunggu topReady() dulu, supaya database mengerjakan bagian atas lebih dulu.
 * - Bagian baru: tulis fungsi async di sini, pasang dengan <Part> di page.tsx. JANGAN menambah await di page.tsx.
 */
import { EventBonusCard } from "@/components/event-bonus";
import { MentoringCreditCard } from "@/components/mentoring-credit";
import { getMyMentoringCredits } from "@/lib/schedule";
import { getMyEventBonuses } from "@/lib/event-bonus";
import { myUnverifiedWa } from "@/lib/wa-verify";
import { Info } from "@/components/info";
import { FocusStart } from "@/components/pomodoro/focus-start";
import { Popover } from "@/components/popover";
import { QuranToday } from "@/components/quran/today";
import { AmalankuToday } from "@/components/ikhtiar/today";
import { IkhtiarCard } from "@/components/ikhtiar/recommend-card";
import { quranIcon } from "@/lib/quran-server";
import { productSummary } from "@/lib/variants";
import { heldBalance } from "@/lib/pockets";
import { getReminders } from "@/lib/reminder-server";
import { ReminderRow } from "@/components/reminder/row";
import { daysUntil } from "@/lib/reminder";
import { diaryFlashbackHint } from "@/lib/diary-server";
import { getBirthday, getGame } from "@/lib/game-server";
import { BirthdayCard } from "@/components/game/birthday-card";
import { getAvatarLook } from "@/lib/avatar-server";
import { GoldInvite, type Invite } from "@/components/game/gold-invite";
import { myShare, refUrl, SITE } from "@/lib/share";
import { weekdayMon } from "@/lib/game";
import { GratitudeForm } from "../kebiasaan/client";
import { ChallengeCard } from "@/components/challenge/today-card";
import { steadyHabits } from "@/lib/challenge";
import { getChallenges } from "@/lib/challenge-server";
import { StartDay } from "@/components/game/start-day";
import Link from "next/link";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import type { DayState } from "@/components/today/day-tiles";
import { ServiceGrid } from "@/components/today/service-grid";
import { ArrowRight, CalendarCheck2, Wallet as WalletIcon, CheckCircle2, ChevronRight, Circle, MoreHorizontal, Plus, Sparkles, X } from "lucide-react";
import { closeDaily, followupDaily, toggleDaily } from "@/app/actions/growth";
import { toggleHabit } from "@/app/actions/habits";
import { markNoTx } from "@/app/actions/finance";
import { CatatButton, QuickAdd } from "@/components/finance/quick-add";
import { getFinNow, getFinToday, getCustomCats } from "@/lib/finance-server";
import { countNewOrders, getMyShop, hasShop, isBusinessOwner } from "@/lib/shop-server";
import { lowStock } from "@/lib/shop";
import { BOOK_EMOJI } from "@/lib/finance";
import { canUseWaAssistant, waInboxNumber, communityWaUrl, couponInfo, getAccount, getLimit, getSettings, isAdmin } from "@/lib/plans";
import { getTrial } from "@/lib/trial";
import { TrialCard } from "@/components/trial-card";
import { assistantConfig } from "@/lib/assistant-config";
import { rupiah } from "@/lib/format";
import { PendingButton } from "@/components/pending-button";
import { EditPlan, MovePlans, QuickTaskForm } from "@/components/today/quick-task";
import { taskWhen, dateWhen, whenText, type When } from "@/lib/task-when";
import { ProgressBar } from "@/components/ui";
import { daysBetween, getHabitsToday, getSyukurToday, getWorks, originOf, statusOf } from "@/lib/assistant";
import { getConsistency, getDailyRange, getDreams, getLaterPlans, getProfile } from "@/lib/data";
import { COMEBACK_DAYS } from "@/lib/consistency";
import { WaInboxCard } from "@/components/wa-inbox-card";
import { demoDaily } from "@/lib/demo";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import type { DailyAction } from "@/lib/types";
import { getAccQueue, getLateQueue, getManagedAlerts, getMyTeamItems, getMyTeamTasks, getMyUpcomingTasks, getMyWsList, getTeamState, canManage, runRepeats, type MyTeamItem, type MyTeamTask } from "@/lib/team";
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
import { geoTag } from "@/lib/work-geo";
import { PROOF_KINDS, plainTitle, proofKindOf } from "@/lib/proof";
import { getProjectDue } from "@/lib/project-money-server";
import { getPendingMoney } from "@/lib/ws-money-server";
import { MoneyApprovals } from "@/components/finance/money-approvals";
import { getDueSoon } from "@/lib/networth-server";
import { debtHref } from "@/lib/debts";
import { NeedsAction } from "@/components/team/needs-action";
import { TaskRow } from "@/components/team/task-row";
import { getMyRunning } from "@/lib/worktime-server";
import { getJourney, isSetupDone } from "@/lib/steps-server";
import { getNextLesson } from "@/lib/overview-server";
import { getEvents } from "@/lib/schedule";
import { dayOf, getMyAgenda } from "@/lib/agenda";
import { getJadwal } from "@/lib/jadwal-server";
import { JadwalRow } from "@/components/agenda/jadwal-row";
import { AgendaRow } from "@/components/agenda/agenda-row";
import { aiConfigured } from "@/lib/ai";
import { ProTeaser } from "@/components/ai/pro-teaser";
import { isLite } from "@/lib/lite";
import { getMe } from "@/lib/me";
import { menuFor } from "@/lib/today-menu";
import { cardsFor } from "@/lib/today-cards";
import { DayList } from "@/components/today/day-list";
import type { GuideItem } from "@/lib/day-guide";
import { REST_HREF } from "@/lib/rest";
import type { PlanItem } from "@/lib/feed-plan";
import { cache, Suspense } from "react";
import { Part } from "@/components/part";
import type { HabitLite } from "@/lib/status-suggest";
import { FoodFocus } from "@/components/avatar/food-focus";
import { FOODS } from "@/lib/avatar";
import { dreamOptions, getDreamDay } from "@/lib/dream-daily-server";
import { getFeedPlan, getMeals, readyFeed } from "@/lib/feed-plan-server";
import { FeedCelebrate } from "@/components/avatar/feed-celebrate";


const jktDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : "");

/** Tugas rutin dirapikan dulu (maks sekali per beberapa jam), baru data tim dibaca. */
const afterTick = <T,>(f: () => Promise<T>) => runRepeats().then(f);

/** Akun, paket, dan jenis tampilan. Sama dengan yang dibaca kerangka aplikasi, jadi tanpa permintaan tambahan. */
export const getBase = cache(async () => {
  const [acc, team, lite, profile] = await Promise.all([getAccount(), getTeamState(), isLite(), getProfile()]);
  return { acc, team, lite, simple: team.simple, admin: isAdmin(acc.role), plus: acc.plan === "plus" || isAdmin(acc.role), firstName: (profile.full_name ?? "").trim().split(/\s+/)[0] || "" };
});

/** Sambutan kembali: lama tidak mengisi (3+ hari) dan hari ini belum mengisi apa pun. */
const isComeback = cache(async () => {
  const cons = await getConsistency();
  return cons.daysAway !== null && cons.daysAway >= COMEBACK_DAYS && !cons.filledToday;
});

/** Rencana pribadi + tugas aktivitas hari ini. */
const getWork = cache(async () => {
  const today = todayJakarta();
  const tomorrow = todayJakarta(1);
  const [items, teamTasks] = await Promise.all([isDemoMode ? demoDaily : getDailyRange(todayJakarta(-29), tomorrow), getMyTeamTasks(today, tomorrow)]);
  const todays = items.filter((a) => a.action_date === today && statusOf(a) !== "closed");
  const teamNow = teamTasks.filter((t) => t.plan_date <= today);
  // Rencana pribadi + tugas aktivitas jadi SATU daftar. Labelnya menunjukkan asalnya. Yang belum selesai di atas.
  const total = todays.length + teamNow.length;
  const doneAll = todays.filter((a) => statusOf(a) === "done").length + teamNow.filter((t) => t.status === "done" || t.status === "review").length;
  return { items, teamTasks, todays, teamNow, total, doneAll };
});

/** Kebiasaan milik Tantangan diisi dari Mode Fokus, tidak diulang di daftar Kebiasaan. */
const getHabitDay = cache(async () => {
  const today = todayJakarta();
  const [{ habits: all, logs }, challenge] = await Promise.all([getHabitsToday(), getChallenges()]);
  const habits = steadyHabits(all, challenge.items);
  const doneHabit = new Set(logs.filter((l) => l.log_date === today).map((l) => l.habit_id));
  return { habits, doneHabit, habitDone: habits.filter((h) => doneHabit.has(h.id)).length, challenge, challengeOn: challenge.items.some((c) => c.status === "active" || c.status === "done") };
});

/** Selesai saat data bagian atas sudah terbaca. Bagian di bawah layar menunggu ini sebelum bertanya ke database. */
export const topReady = cache(async () => {
  await Promise.allSettled([getWork(), getHabitDay(), getFinToday(), getSyukurToday(), getConsistency()]);
});

export async function Later({ children }: { children: React.ReactNode }) {
  await topReady();
  return children;
}

/* ---------- Bagian atas ---------- */

export async function Streak() {
  const { streak } = await getConsistency();
  return streak > 0 ? <span className="rounded-full bg-gold-soft px-2 py-0.5">🔥 {streak} hari</span> : null;
}

export async function Face() {
  const [look, bday] = await Promise.all([getAvatarLook(), getBirthday()]);
  return <TemanTumbuh a={look} mood="ceria" size={52} still className="mt-3" hat={!!bday} />;
}

export async function Comeback() {
  const [{ simple, firstName }, comeback, settings] = await Promise.all([getBase(), isComeback(), getSettings()]);
  if (!comeback || simple) return null;
  const waUrl = communityWaUrl(settings);
  return (
        <section className="rounded-2xl bg-brand p-5 text-white shadow-soft" aria-label="Selamat datang kembali">
          <p className="text-lg font-bold">Selamat datang lagi{firstName ? `, ${firstName}` : ""} 👋</p>
          <p className="mt-1 text-sm text-white/85">
            Senang Anda kembali. Tidak perlu mengejar yang tertinggal. Semua catatan Anda masih tersimpan rapi. Hari ini cukup mulai dari <b className="text-gold">1 hal kecil</b>:
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <a href="#kebiasaan" className="rounded-xl bg-white/10 px-3 py-2.5 text-sm font-semibold hover:bg-white/20">✅ Centang 1 kebiasaan</a>
            <a href="#isi-syukur" className="rounded-xl bg-white/10 px-3 py-2.5 text-sm font-semibold hover:bg-white/20">🙏 Tulis 1 syukur</a>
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
  );
}

/** Angka 4 tombol harian. Hitungannya sama dengan makanan di Taman, jadi kedua tempat tidak pernah berbeda. */
export async function getDayState(): Promise<DayState> {
  const [plan, comeback] = await Promise.all([getFeedPlan(), isComeback()]);
  const of = (k: keyof typeof plan) => ({ ready: plan[k].ready, done: plan[k].done, total: plan[k].total });
  return { uang: of("uang"), kebiasaan: of("kebiasaan"), syukur: of("syukur"), tugas: { ...of("rencana"), // Yang baru kembali tidak langsung disambut dengan angka terlambat.
    late: comeback ? 0 : plan.rencana.late.length } };
}

export async function getStatusHabits(): Promise<HabitLite[]> {
  const { habits, doneHabit } = await getHabitDay();
  return habits.map((h) => ({ id: h.id, name: h.name, emoji: h.emoji, done: doneHabit.has(h.id) }));
}

export async function Birthday() {
  const [bday, { acc, admin, firstName }] = await Promise.all([getBirthday(), getBase()]);
  // Hadiah ulang tahun (SQL 083): ucapan + kode diskon tambahan paket tahunan, beberapa hari sejak hari ulang tahun.
  return bday && <BirthdayCard g={bday} first={firstName} showPrices={acc.tier !== "pro" && !admin} />;
}

/** Papan pengumuman aktivitas (SQL 123): hanya yang belum dibaca. */
export async function Notices() {
  const today = todayJakarta();
  const [items, bonuses, credits] = await Promise.all([getMyNotices(), getMyEventBonuses(), getMyMentoringCredits()]);
  return (
    <>
      <NoticeToday items={items} />
      {credits.filter((c) => !c.from || c.from <= today).map((c, i) => <MentoringCreditCard key={i} c={c} today={today} />)}
      {bonuses.filter((b) => !b.claimed_at && b.from <= today).map((b) => <EventBonusCard key={b.id} b={b} today={today} />)}
    </>
  );
}

/** Semua yang butuh tindakan (ACC, tugas tim, tagihan, pesanan, pengumuman) jadi satu lipatan, di bagian bawah kartu "Sekarang ngapain?". */
export async function Attention() {
  const today = todayJakarta();
  const tomorrow = todayJakarta(1);
  // Daftar kerja dibaca lebih dulu, tempat lipatan ini sudah disiapkan (Wait).
  await getWork();
  const [{ simple }, setupDone, accQueue, lateQueue, unfinishedAll, alertsAll, pendingMoney, newOrders, myShop, dueSoon, reminders, projectDue, checkWa] = await Promise.all([
    getBase(),
    isSetupDone(),
    afterTick(() => getAccQueue()),
    afterTick(() => getLateQueue()),
    afterTick(() => getUnfinishedQueue()),
    afterTick(() => getManagedAlerts(today)),
    getPendingMoney().then((l) => l.filter((p) => p.mine)),
    countNewOrders(),
    getMyShop(),
    getDueSoon(3),
    getReminders(),
    getProjectDue(),
    myUnverifiedWa(),
  ]);
  // Langkah setup hanya dihitung (20-an permintaan) bila setupnya memang belum selesai.
  const journey = setupDone || simple ? null : await getJourney();
  // Satu tugas cukup muncul sekali: yang sudah ada di Perlu ACC / Tugas rutin belum lengkap tidak diulang.
  const unQueue = unfinishedAll.filter((q) => !lateQueue.some((l) => l.id === q.task));
  const queued = new Set([...[...accQueue, ...lateQueue].map((q) => q.id), ...unQueue.map((q) => q.task)]);
  const alerts = alertsAll.filter((t) => !queued.has(t.id));
  const lowItems = myShop.products.filter(lowStock);
  // Project yang sudah waktunya dibayar (perkiraan tanggal bayar / tanggal selesai lewat) tapi belum lunas.
  const toCollect = projectDue.list.filter((p) => (p.pay_due ?? p.end_date ?? "9999") <= today);
  // Menu Pengingat: hanya yang sudah dekat (3 hari) atau terlewat.
  const remindSoon = reminders.list.filter((r) => r.status === "active" && !reminders.locked.has(r.id) && daysUntil(today, r.due_date) <= 3);
  const attention = [
    ...accQueue.map(() => 1),
    ...lateQueue.map(() => 1),
    ...unQueue.map(() => 1),
    ...alerts.map(() => 1),
    ...pendingMoney.map(() => 1),
    newOrders > 0 ? 1 : 0,
    lowItems.length > 0 ? 1 : 0,
    dueSoon.list.length > 0 ? 1 : 0,
    remindSoon.length > 0 ? 1 : 0,
    toCollect.length > 0 ? 1 : 0,
    !setupDone && !simple && journey?.next ? 1 : 0,
    checkWa ? 1 : 0,
  ].reduce<number>((n, x) => n + x, 0);
  const urgent = pendingMoney.length + accQueue.length + lateQueue.length + unQueue.length + alerts.length > 0 || toCollect.length > 0 || dueSoon.list.some((d) => d.due <= today) || remindSoon.some((r) => r.due_date <= today);
  if (!attention) return null;
  return (
        <div className="rounded-b-2xl bg-card text-ink">
        <details className={`group rounded-b-2xl px-4 py-3 ${urgent ? "bg-danger/5" : "bg-gold-soft/40"}`}>
          <summary className="flex cursor-pointer list-none items-center gap-3 text-sm font-bold text-heading">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-white ${urgent ? "bg-danger" : "bg-brand"}`}>{attention}</span>
            <span className="min-w-0 flex-1">{attention} hal butuh perhatianmu</span>
            <span className="text-xs font-semibold text-brand group-open:hidden">Lihat ›</span>
            <span className="hidden text-xs font-semibold text-muted group-open:inline">Tutup</span>
          </summary>
          <div className="mt-3 space-y-3">
      {!setupDone && !simple && journey?.next && (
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
      {checkWa && (
        <Link href="/profile#whatsapp" className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm hover:shadow-soft">
          <span className="text-xl">💬</span>
          <span className="min-w-0 flex-1">
            <b className="block text-heading">Nomor WhatsApp belum dicek</b>
            <span className="block text-xs text-muted">Isi 4 angka supaya info pesanan dan jadwal bisa masuk.</span>
            <span className="mt-1 block"><DecisionTag>Cek sekarang</DecisionTag></span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
        </Link>
      )}
      <AccQueue items={accQueue} showWs />
      <LateQueue items={lateQueue} showWs today={today} />
      <UnfinishedQueue items={unQueue} showWs />
      {alerts.length > 0 && (
        <div id="tim-tindakan" className="scroll-mt-24">
          <NeedsAction items={alerts} today={today} tomorrow={tomorrow} showWs title="Tugas aktivitas yang perlu tindakan" />
        </div>
      )}
      {weekdayMon(today) === 6 && setupDone && !simple && (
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
        </div>
  );
}

/** Lapor belum selesai: perlu tahu dulu tugas mana yang masih punya poin. */
async function Report({ items, ...rest }: { items: Omit<Parameters<typeof UnfinishedTodoCard>[0]["items"][number], "points">[]; tomorrow: string; evening: boolean }) {
  const withPoints = await tasksWithPoints(items.map((t) => t.id));
  return <UnfinishedTodoCard items={items.map((t) => ({ ...t, points: withPoints.has(t.id) }))} {...rest} />;
}

/** Beberapa baris pertama, sisanya dilipat. */
function ShortList({ rows, n }: { rows: React.ReactNode[]; n: number }) {
  if (!rows.length) return null;
  return (
    <>
      <ul className="mt-1 divide-y divide-line">{rows.slice(0, n)}</ul>
      {rows.length > n && (
        <details className="border-t border-line">
          <summary className="cursor-pointer py-3 text-center text-sm font-semibold text-brand">Lihat {rows.length - n} lagi</summary>
          <ul className="divide-y divide-line border-t border-line">{rows.slice(n)}</ul>
        </details>
      )}
    </>
  );
}

/** Poin checklist untuk saya. `under` = tepat di bawah tugasnya. */
function PointRow({ i, today, under = false }: { i: MyTeamItem; today: string; under?: boolean }) {
  const late = !!i.plan_date && i.plan_date < today && !i.done;
  const kind = proofKindOf(i);
  return (
    <li className={`flex items-center gap-x-3 py-3 ${under ? "pl-6" : ""} ${late ? "-mx-2 rounded-xl bg-danger/5 px-2" : ""}`}>
      {/* Wajib bukti (SQL 068): isi bukti di halaman tugas, lalu otomatis tercentang. */}
      {!i.done && kind ? (
        <Link href={`/tim/${i.workspace_id}/tugas/${i.task_id}?bukti=${i.id}#poin-${i.id}`} className="grid h-9 w-9 shrink-0 place-items-center" aria-label="Isi bukti">
          <span className="grid h-6 w-6 place-items-center rounded-md border-2 border-dashed border-gold bg-gold-soft text-[11px]">{PROOF_KINDS[kind].icon}</span>
        </Link>
      ) : (
        <form action={toggleItem} className="shrink-0" data-cheer={i.done ? undefined : "poin"} {...geoTag("ws", i.workspace_id, !i.task_started && !i.done)}>
          <input type="hidden" name="ws" value={i.workspace_id} />
          <input type="hidden" name="task" value={i.task_id} />
          <input type="hidden" name="id" value={i.id} />
          {i.done && <input type="hidden" name="done" value="1" />}
          <PendingButton className="grid h-9 w-9 place-items-center" aria-label={i.done ? "Batal centang" : "Centang"}>
            <span className={`grid h-6 w-6 place-items-center rounded-md border-2 text-xs ${i.done ? "border-success bg-success text-white" : "border-line bg-white"}`}>{i.done ? "✓" : ""}</span>
          </PendingButton>
        </form>
      )}
      <Link href={`/tim/${i.workspace_id}/tugas/${i.task_id}#poin-${i.id}`} className="min-w-0 flex-1">
        <span className={`block text-[15px] ${i.done ? "text-muted line-through" : "text-ink"}`}>{plainTitle(i.title)}</span>
        <span className={`block text-xs ${late ? "font-medium text-danger" : "text-muted"}`}>{[i.plan_date && !i.done && `⏰ ${whenText(i.plan_date, today)}`, under ? "☑ poin tugas di atas" : `☑ poin "${i.task_title}"`, !under && `🏢 ${i.ws_name}`].filter(Boolean).join(" · ")}</span>
      </Link>
    </li>
  );
}

/** Semua tugas saya: rencana pribadi, tugas aktivitas, dan poin checklist, urut deadline. */
export async function Tasks() {
  const today = todayJakarta();
  const tomorrow = todayJakarta(1);
  const [{ simple, acc, admin }, { items, teamTasks, todays, teamNow, total, doneAll }, works, allDreams, limit, unfinished, followups, teamItems, running, comeback, plan, laterPlans, laterTasks, wsList] = await Promise.all([
    getBase(),
    getWork(),
    getWorks(),
    getDreams(),
    getLimit("daily_action"),
    getMyUnfinished(),
    getMyFollowups(today),
    afterTick(() => getMyTeamItems(today, "9999-12-31")),
    getMyRunning(),
    isComeback(),
    getFeedPlan().catch(() => null),
    getLaterPlans(tomorrow),
    getMyUpcomingTasks(tomorrow),
    getMyWsList(),
  ]);
  // Lapor belum selesai (SQL 124): sore hari semua yang belum beres, pagi hari hanya sisa hari sebelumnya.
  const evening = wibHour() >= UNFINISHED_HOUR;
  const toReport = teamNow
    .filter((t) => t.status === "open" && unfinished.ws.has(t.workspace_id) && (taskWhen(t, today) === "late" || (evening && taskWhen(t, today) === "today")) && t.id !== running?.task_id && !covered(unfinished.last.get(t.id), t.plan_date, today))
    .map((t) => ({ id: t.id, workspace_id: t.workspace_id, title: t.title, ws_name: t.ws_name, routine: !!t.repeat_id, canTomorrow: !t.repeat_id || !t.late_until || t.late_until > today, late: taskWhen(t, today) === "late" }));
  const reportOf = (t: { id: string; plan_date: string; status: string }) => {
    const r = t.status === "open" ? unfinished.last.get(t.id) : undefined;
    return r && covered(r, t.plan_date, today) ? kindText(r) : undefined;
  };
  const dreams = allDreams.filter((d) => d.status === "active");
  const dreamTitle = (id?: string | null) => allDreams.find((d) => d.id === id)?.title;
  const workOf = (id?: string | null) => works.find((w) => w.id === id);
  const dreamOf = (a: DailyAction) => dreamTitle(a.dream_id) ?? dreamTitle(workOf(a.workspace_id)?.dream_id);

  // Satu langkah mimpi per hari tidak memakan batas rencana paket Gratis (sama dengan addDaily).
  const newToday = [...items, ...laterPlans].filter((a) => jktDate(a.created_at) === today);
  const createdToday = newToday.length - (newToday.some((a) => a.dream_action_id) ? 1 : 0);
  const left = limit === null ? null : Math.max(0, limit - createdToday);
  // Angkanya sama dengan tombol Tugas dan makanan di Taman. Kerja nyata di luar daftar (ACC, jualan, stok) ikut terhitung selesai.
  const extra = plan?.rencana.items.filter((i) => i.id.startsWith("src-")) ?? [];
  const nDone = plan?.rencana.done ?? doneAll;
  const nAll = plan?.rencana.total ?? total;
  const pct = nAll ? Math.round((nDone / nAll) * 100) : 0;

  const opts = { works: works.map((w) => ({ id: w.id, title: w.name, team: !w.solo })), dreams: dreams.map((d) => ({ id: d.id, title: d.title })) };
  const Row = ({ a, mode }: { a: DailyAction; mode: When }) => {
    const st = statusOf(a);
    const age = mode === "next" ? 0 : daysBetween(originOf(a), a.action_date < today ? a.action_date : today);
    const work = workOf(a.workspace_id)?.name;
    const meta = [st === "open" && mode !== "today" && whenText(a.action_date, today), !work && dreamOf(a) && `✨ ${dreamOf(a)}`, age > 0 && st === "open" && `${age} hari berjalan`].filter(Boolean);
    return (
      <li id={`rencana-${a.id}`} className={`flex scroll-mt-24 flex-wrap items-center gap-x-3 gap-y-2 py-3 ${mode === "late" ? "-mx-2 rounded-xl bg-danger/5 px-2" : ""}`}>
        <form action={toggleDaily} className="shrink-0" data-cheer={st === "done" ? undefined : "rencana"}>
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="done" value={String(st === "done")} />
          <PendingButton id={`cek-${a.id}`} className="grid h-9 w-9 place-items-center rounded-full" aria-label={st === "done" ? "Tandai belum" : "Tandai selesai"}>
            {st === "done" ? <CheckCircle2 className="h-6 w-6 text-success" /> : <Circle className="h-6 w-6 text-line" strokeWidth={2.2} />}
          </PendingButton>
        </form>
        <span className="min-w-0 flex-1">
          {/* Ketuk tulisannya = tercentang, sama seperti di Taman (Ridha, 1 Jan 2027). */}
          <label htmlFor={`cek-${a.id}`} className={`block cursor-pointer text-[15px] ${st === "done" ? "text-muted line-through" : "text-ink"}`}>{a.title}</label>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-heading">{work ?? "Rencana pribadi"}</span>
            {meta.length > 0 && <span className={mode === "late" ? "font-medium text-danger" : ""}>{meta.join(" · ")}</span>}
          </span>
        </span>
        {st === "open" && (() => {
          const btn = "flex items-center justify-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold";
          const edit = <EditPlan row={{ id: a.id, title: a.title, date: a.action_date, ws: a.workspace_id ?? "", dream: a.dream_id ?? "", step: !!a.dream_action_id }} {...opts} className={`${btn} ${mode === "late" ? "" : "w-full"} text-heading hover:border-gold`} />;
          const acts = (
            <>
              <form action={followupDaily}>
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="to" value={mode === "today" ? "tomorrow" : "today"} />
                <PendingButton className={`${btn} w-full text-heading hover:border-gold`}>{mode === "late" ? "Jadwalkan hari ini" : mode === "next" ? "Kerjakan hari ini" : "Lanjut besok"}</PendingButton>
              </form>
              <form action={closeDaily}>
                <input type="hidden" name="id" value={a.id} />
                <PendingButton className={`${btn} w-full text-muted hover:border-danger hover:text-danger`}>
                  <X className="h-3.5 w-3.5" /> {mode === "late" ? "Batal" : "Tidak jadi"}
                </PendingButton>
              </form>
            </>
          );
          // Terlambat = harus diputuskan, jadi tombolnya langsung terlihat. Yang biasa cukup ⋯.
          return mode === "late" ? (
            <span className="flex w-full flex-wrap justify-end gap-1.5 sm:w-auto">{acts}{edit}</span>
          ) : (
            <Popover label={<MoreHorizontal className="h-5 w-5 text-muted" aria-label="Pilihan lain" />} title="Belum dikerjakan?" hint="Pilihan lain">
              <div className="grid gap-2">
                <FocusStart kind="plan" id={a.id} title={a.title} className={`${btn} w-full text-heading hover:border-gold`}>🍅 Mulai fokus</FocusStart>
                {edit}
                {acts}
              </div>
            </Popover>
          );
        })()}
      </li>
    );
  };

  const taskRow = (t: MyTeamTask) => <TaskRow key={t.id} t={t} today={today} canAct label={t.ws_name} comments={t.comments} start running={running?.task_id} report={reportOf(t)} when={t.due_date ? whenText(t.due_date, today) : undefined} />;
  // Satu daftar urut waktu: Terlewat, Hari ini, Akan datang (Ridha, 2 Jan 2027). Poin checklist ikut, tepat di bawah tugasnya bila satu bagian.
  type Entry = { key: string; when: When; date: string; order: number; node: React.ReactNode };
  const openTasks = [...teamTasks.filter((t) => t.status === "open" || (t.status === "review" && t.plan_date <= today)), ...laterTasks.filter((t) => !teamTasks.some((x) => x.id === t.id))];
  const plans = [...items.filter((a) => statusOf(a) === "open"), ...laterPlans];
  const entries: Entry[] = [
    ...plans.map((a) => { const when = dateWhen(a.action_date, today); return { key: a.id, when, date: a.action_date, order: 0, node: <Row key={a.id} a={a} mode={when} /> }; }),
    ...openTasks.map((t) => ({ key: t.id, when: t.status === "review" ? ("today" as const) : taskWhen(t, today), date: t.due_date ?? t.repeat_date ?? t.plan_date, order: t.status === "review" ? 2 : 1, node: taskRow(t) })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  for (const i of teamItems.filter((x) => !x.done && x.plan_date)) {
    const when = dateWhen(i.plan_date!, today);
    const at = entries.findIndex((e) => e.key === i.task_id && e.when === when);
    const row = { key: i.id, when, date: i.plan_date!, order: 3, node: <PointRow key={i.id} i={i} today={today} under={at >= 0} /> };
    if (at >= 0) entries.splice(at + 1, 0, row);
    else entries.splice(entries.findIndex((e) => e.date > row.date) < 0 ? entries.length : entries.findIndex((e) => e.date > row.date), 0, row);
  }
  const of = (when: When) => entries.filter((e) => e.when === when).map((e) => e.node);
  const [lateRows, openRows, nextRows] = [of("late"), of("today"), of("next")];
  const undated = teamItems.filter((i) => !i.done && !i.plan_date);
  // Catatan lama yang hanya berlabel aktivitas tim, padahal belum ada di Aktivitas itu. Hanya untuk yang boleh menambah tugas di sana.
  const strays = wsList
    .filter((w) => !w.solo && !w.archived && canManage(w.role))
    .map((w) => ({ id: w.id, name: w.name, rows: plans.filter((a) => a.workspace_id === w.id && !a.dream_action_id).map((a) => ({ id: a.id, title: a.title })) }))
    .filter((w) => w.rows.length > 0);
  const ai = !aiConfigured() ? "off" : acc.tier === "pro" || admin ? "on" : "locked";
  const doneRows = [...todays.filter((a) => statusOf(a) === "done").map((a) => <Row key={a.id} a={a} mode="today" />), ...teamNow.filter((t) => t.status === "done").map(taskRow), ...teamItems.filter((i) => i.done).map((i) => <PointRow key={i.id} i={i} today={today} />),
    ...extra.map((i) => (
      <li key={i.id}>
        <Link href={i.href} className="flex min-h-12 items-center gap-3 py-2 text-[15px] text-muted"><CheckCircle2 className="h-6 w-6 shrink-0 text-success" /> <span className="min-w-0 flex-1 break-words">{i.title}</span><ChevronRight className="h-4 w-4 shrink-0" /></Link>
      </li>
    )),
  ];

  return (
      <section id="rencana" data-open={todays.some((a) => statusOf(a) !== "done") ? "0" : "1"} className="card scroll-mt-24 p-5 lg:p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold text-heading">
            <CalendarCheck2 className="h-5 w-5 text-brand" /> Tugas saya
            <Info title="Tugas saya">Semua tugas Anda, dari rencana pribadi sampai tugas dan poin di Aktivitas, urut dari deadline terdekat. Catat di sini, pilih tempatnya, lalu tugasnya tersusun sendiri di Aktivitas. Angka di kanan hanya menghitung yang untuk hari ini.</Info>
          </h2>
          <span className="text-xs font-medium text-muted">
            Hari ini {nDone}/{nAll}
          </span>
        </div>
        {nAll > 0 && (
          <div className="mt-3">
            <ProgressBar value={pct} tone="brand" />
          </div>
        )}
        {!simple && (
          <details data-add className="group mt-3">
            <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-sm font-semibold text-brand hover:border-gold [&::-webkit-details-marker]:hidden">
              <Plus className="h-4 w-4 group-open:hidden" /> <span className="group-open:hidden">Catat tugas</span>
              <span className="hidden group-open:inline">Tutup isian</span>
            </summary>
            <QuickTaskForm {...opts} left={left} ai={ai} />
          </details>
        )}
        {!comeback && strays.map((w) => <MovePlans key={w.id} ws={w.id} name={w.name} rows={w.rows} />)}

        {comeback && lateRows.length > 0 && (
          <details className="mt-3 rounded-xl bg-paper px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-muted">📦 {lateRows.length} rencana lama disimpan dulu. Buka kapan saja kalau sudah siap.</summary>
            <ul className="mt-1 divide-y divide-line">{lateRows}</ul>
          </details>
        )}
        {!comeback && lateRows.length > 0 && (
          <div className="mt-3 rounded-xl border border-danger/30 p-1.5 sm:p-3">
            <p className="px-1.5 pt-1.5 text-sm font-bold text-danger sm:p-0">
              Terlewat ({lateRows.length})
              <Info title="Tugas yang terlewat">Sudah selesai? Centang. Masih perlu? Jadwalkan hari ini atau ubah deadline-nya. Sudah tidak perlu? Batalkan. Membatalkan bukan gagal.</Info>
            </p>
            <ShortList rows={lateRows} n={5} />
          </div>
        )}
        {(openRows.length > 0 || lateRows.length + nextRows.length > 0) && <h3 className="mt-4 text-sm font-bold text-heading">Hari ini{openRows.length > 0 ? ` (${openRows.length})` : ""}</h3>}
        {openRows.length === 0 && <p className="mt-2 text-sm text-muted">{simple ? "Belum ada tugas untuk hari ini." : nDone > 0 ? "Semua tugas hari ini sudah beres." : "Belum ada tugas untuk hari ini. Catat 1 sampai 3 hal terpenting."}</p>}
        <ShortList rows={openRows} n={5} />
        {nextRows.length > 0 && (
          <div id="akan-datang" className="scroll-mt-24">
            <h3 className="mt-4 text-sm font-bold text-heading">Akan datang ({nextRows.length})</h3>
            <ShortList rows={nextRows} n={4} />
          </div>
        )}
        {undated.length > 0 && (
          <div>
            <h3 className="mt-4 text-sm font-bold text-heading">Belum ada deadline ({undated.length})</h3>
            <ShortList rows={undated.map((i) => <PointRow key={i.id} i={i} today={today} />)} n={3} />
          </div>
        )}
        {doneRows.length > 0 && (
          <details className="mt-1 rounded-xl bg-paper px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-success">✓ {doneRows.length} selesai</summary>
            <ul className="divide-y divide-line">{doneRows}</ul>
          </details>
        )}

        {!comeback && toReport.length > 0 && (
          <Part>
            <Report items={toReport} tomorrow={tomorrow} evening={evening} />
          </Part>
        )}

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
      </section>
  );
}

/* ---------- Bagian bawah: menunggu topReady() ---------- */

/** Malam hari: ke layar istirahat di Taman (components/rest). Di sini hanya penunjuknya (Ridha, 1 Jan 2027). */
export async function DayEnd() {
  const [{ meals, plan, close }, dream] = await Promise.all([getMeals(), getDreamDay().catch(() => null)]);
  if (!meals || !plan || !close || !(close.closed || close.can)) return null;
  const clear = FOODS.every((f) => plan[f.key].ready || meals.today.includes(f.key));
  return (
    <Link href={REST_HREF} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm hover:border-gold">
      <span className="text-xl" aria-hidden>🌙</span>
      <span className="min-w-0 flex-1">
        <b className="block text-heading">{close.closed ? "Hari ini sudah ditutup" : "Tutup hari ini, lalu istirahat"}</b>
        <span className="block text-xs text-muted">{close.closed ? (dream?.closer ? `Hari ini lebih dekat ke ${dream.dream.title}: ${dream.closer}. Selamat istirahat.` : "Selamat istirahat. Besok mulai lagi.") : clear ? "Semua sudah beres. Lihat agenda besok, lalu tidur dengan tenang." : "Ada yang tidak sempat? Pindahkan ke besok, lalu istirahat."}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
    </Link>
  );
}

export async function Dates() {
  await topReady();
  const today = todayJakarta();
  const tomorrow = todayJakarta(1);
  const span = [new Date(`${today}T00:00:00+07:00`).toISOString(), new Date(`${todayJakarta(2)}T00:00:00+07:00`).toISOString()] as const;
  const [events, agenda, jadwalAll] = await Promise.all([getEvents(), getMyAgenda(...span), getJadwal(...span)]);
  // Event yang diikuti dan mentoring ikut di sini. Shift sudah punya kartunya sendiri di atas.
  const jadwal = jadwalAll.filter((j) => j.kind !== "shift");
  // Acara (Aktivitas → Acara): hari ini + jumlah besok. Undangan yang ditolak tidak ditampilkan.
  const agToday = [...agenda.filter((a) => a.my !== "declined"), ...jadwal].filter((a) => dayOf(a.starts_at) === today).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const agTomorrow = [...agenda.filter((a) => a.my !== "declined"), ...jadwal].filter((a) => dayOf(a.starts_at) === tomorrow).length;
  // Event yang tinggal kurang dari 3 hari. Yang diikuti dan mulai hari ini sudah ada di daftar acara di bawahnya.
  const soonEvents = (events ?? []).filter((e) => {
    const d = new Date(e.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    return d >= today && !(e.registered && d === today) && daysBetween(today, d) < 3 && new Date(e.starts_at).getTime() + e.duration_min * 60_000 > Date.now();
  });
  return (
    <>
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
              {agToday.map((a) => ("kind" in a ? <JadwalRow key={a.id} j={a} /> : <AgendaRow key={a.id} a={a} />))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

/** Tantangan yang berjalan (SQL 116), di dalam tombol Kebiasaan. Belum ada = cukup satu baris ajakan di kartu Kebiasaan. */
export async function Challenges() {
  const { challenge, challengeOn } = await getHabitDay();
  return challenge.ready && challengeOn ? <ChallengeCard items={challenge.items} day={todayJakarta()} /> : null;
}

/** Tantangan yang baru dibuat: ditawari ikhtiar langitnya, boleh dilakukan atau tidak. */
export async function FreshChallenge({ id }: { id: string }) {
  const { challenge } = await getHabitDay();
  const c = challenge.items.find((x) => x.id === id && x.status === "active");
  return c ? <IkhtiarCard title={c.title} cat={c.category} what="tantangan" id={c.id} baru /> : null;
}

const DiaryRow = ({ ago }: { ago: string | null }) => (
  <Link href="/diary" className="flex items-center gap-3 px-4 py-3">
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-soft text-lg">📔</span>
    <b className="min-w-0 flex-1 truncate text-sm text-heading">{ago ? `Diary ${ago}: baca lagi` : "Tulis Diary"}</b>
    <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
  </Link>
);

async function DiaryAgo() {
  await topReady();
  return <DiaryRow ago={await diaryFlashbackHint()} />;
}

/** Isi tombol Kebiasaan: kebiasaan tetap, ajakan Tantangan, dan penunjuk ke Amalanku yang juga dihitung di tombolnya. */
export async function Routine() {
  const today = todayJakarta();
  const [{ habits, doneHabit, habitDone, challenge, challengeOn }, comeback, plan] = await Promise.all([getHabitDay(), isComeback(), getFeedPlan().catch(() => null)]);
  const amal = plan?.kebiasaan.items.filter((i) => i.note?.startsWith("Amalanku")) ?? [];
  const challengeCard = challenge.ready && (challengeOn || !comeback);
  return (
        <section id="kebiasaan" className="card scroll-mt-24 divide-y divide-line overflow-hidden">
          <div className="p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-heading">🔁 Kebiasaan</h2>
            {habits.length > 0 ? (
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${habitDone >= habits.length ? "bg-success/10 text-success" : "bg-paper text-muted"}`}>
                  {habitDone}/{habits.length}
                </span>
                <Link href="/tantangan#kebiasaan" className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-brand hover:border-gold">
                  Atur
                </Link>
              </span>
            ) : (
              <Link href="/tantangan#kebiasaan" className="text-xs font-semibold text-brand">+ Kebiasaan</Link>
            )}
          </div>
          {habits.length === 0 && <p className="mt-2 text-sm text-muted">Belum ada kebiasaan tetap. Mulai dari satu yang ringan, misalnya minum air putih saat bangun.</p>}
          {habits.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {habits.map((h) => {
                const on = doneHabit.has(h.id);
                return (
                  <form key={h.id} id={`kebiasaan-${h.id}`} className="scroll-mt-24" action={toggleHabit} data-cheer={on ? undefined : "kebiasaan"}>
                    <input type="hidden" name="id" value={h.id} />
                    <input type="hidden" name="date" value={today} />
                    <input type="hidden" name="done" value={on ? "1" : "0"} />
                    <PendingButton className={`inline-flex max-w-[14rem] items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${on ? "border-success/30 bg-success/10 text-success" : "border-line bg-card text-heading hover:border-gold"}`}>
                      <span>{on ? "✓" : h.emoji}</span>
                      <span className="truncate">{h.name}</span>
                    </PendingButton>
                  </form>
                );
              })}
            </div>
          )}
          </div>
          {challengeCard && !challengeOn && <ChallengeCard items={challenge.items} day={today} row />}
          {amal.length > 0 && (
            <a href="#ikhtiar" className="flex min-h-12 items-center gap-3 px-4 py-2.5 text-sm">
              <span className="text-lg" aria-hidden>🤲</span>
              <span className="min-w-0 flex-1 text-heading">Amalanku <b>{amal.filter((i) => i.done).length} dari {amal.length}</b></span>
              <span className="shrink-0 text-xs font-bold text-brand">Lihat ›</span>
            </a>
          )}
        </section>
  );
}

/** Isi tombol Syukur: 3 hal yang disyukuri, lalu Diary untuk cerita yang lebih panjang. */
export async function Gratitude() {
  const entry = await getSyukurToday();
  return (
    <section id="isi-syukur" className="card scroll-mt-24 divide-y divide-line overflow-hidden">
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold text-heading">🙏 Syukur<Info title="Syukur">Riset psikologi positif: menulis 3 hal yang disyukuri secara rutin membantu suasana hati dan optimisme.</Info></h2>
          <Link href="/kebiasaan" className="text-xs font-semibold text-brand">Catatan sebelumnya ›</Link>
        </div>
        <GratitudeForm items={entry?.items ?? []} mood={entry?.mood ?? null} />
      </div>
      <Part wait={<DiaryRow ago={null} />}>
        <DiaryAgo />
      </Part>
    </section>
  );
}

/** Ikhtiar Langit, Amalanku, dan Al-Qur'an dalam satu kartu. Pindah penuh dari Taman (Ridha, 1 Jan 2027). */
export async function Ikhtiar() {
  return (
    <section id="ikhtiar" className="card scroll-mt-24 divide-y divide-line overflow-hidden" aria-label="Ikhtiar Langit">
      <Link href="/amalan" className="flex min-h-14 items-center gap-3 bg-gradient-to-r from-gold to-[#E8B954] px-4 py-2.5 text-brand-deep">
        <span className="text-2xl" aria-hidden>🤲</span>
        <b className="min-w-0 flex-1">Ikhtiar Langit</b>
        <ArrowRight className="h-5 w-5 shrink-0" />
      </Link>
      <Part quiet>
        <Later><AmalankuToday /></Later>
      </Part>
      <Part quiet>
        <Later><QuranToday /></Later>
      </Part>
    </section>
  );
}

/** Kartu geser: daftar, susunan, dan boleh diatur atau tidak. Daftarnya di lib/today-cards.ts. */
export const getCards = cache(async () => {
  const [{ lite, simple, team, plus }, me] = await Promise.all([getBase(), isDemoMode ? null : getMe()]);
  const edit = plus && !lite;
  return { edit, ...cardsFor({ lite, simple, quran: false, ai: aiConfigured(), member: team.workspaces + team.invites > 0, edit }, me?.user?.today_cards) };
});

/** Daftar kebiasaan, tugas, dan syukur hari ini, dengan centang yang sama dengan 4 tombol. */
export async function TodayList() {
  const [plan, comeback, entry] = await Promise.all([getFeedPlan(), isComeback(), getSyukurToday()]);
  const row = (kind: "kebiasaan" | "tugas", late = false) => (i: PlanItem): GuideItem => ({ id: i.id, kind, part: "pagi", title: i.title, note: i.note, href: i.href, done: i.done, tick: i.tick, geo: i.geo, late });
  const { kebiasaan: k, rencana: r } = plan;
  return (
    <DayList
      groups={[
        { key: "kebiasaan", items: k.items.map(row("kebiasaan")), done: k.done, total: k.total },
        { key: "tugas", items: [...(comeback ? [] : r.late.map(row("tugas", true))), ...r.items.map(row("tugas"))], done: r.done, total: r.total },
        { key: "syukur", items: (entry?.items ?? []).filter((x) => x?.trim()).map((title, i) => ({ id: `syukur-${i}`, kind: "syukur", part: "malam", title, href: "#isi-syukur", done: true })), done: plan.syukur.done, total: plan.syukur.total },
      ]}
    />
  );
}

/** Tombol fitur: 7 pilihan member + Menu. Daftarnya di lib/today-menu.ts. */
export async function Services() {
  const [{ lite, simple, team }, withQuran, me] = await Promise.all([getBase(), quranIcon(), isDemoMode ? null : getMe()]);
  return <ServiceGrid {...menuFor({ lite, simple, quran: !!withQuran, ai: aiConfigured(), member: team.workspaces + team.invites > 0 }, me?.user?.today_menu)} />;
}

/** Kartu geser Keuangan: saldo dan jalan pintas. Laporan uang hari ini ada di tombol Uang, jadi tidak diulang di sini. */
export async function MoneyCard() {
  const fin = await topReady().then(() => getFinNow());
  return (
        <section className="card p-4" aria-label="Keuangan">
          <Link href="/keuangan" className="flex min-h-9 items-center gap-2">
            <span className="text-xl" aria-hidden>💰</span>
            <b className="min-w-0 flex-1 text-heading">Keuangan</b>
            <span className="text-xs font-bold text-brand">Buka ›</span>
          </Link>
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
          <div className="mt-3 flex gap-2">
            <CatatButton className="btn-primary flex-1 py-2 text-sm">+ Catat</CatatButton>
            <Link href="/keuangan/tagihan" className="btn-ghost flex-1 py-2 text-sm">Tagihan</Link>
          </div>
        </section>
  );
}

/** Isi tombol Uang: sudah dicatat atau belum, dan tagihan yang jatuh tempo hari ini. */
export async function Money() {
  const [finToday, plan] = await Promise.all([getFinToday(), getFeedPlan().catch(() => null)]);
  // Tagihan yang jatuh tempo hari ini ikut dihitung di tombolnya, jadi harus terlihat di sini juga.
  const bills = plan?.uang.items.filter((i) => i.id !== "catat") ?? [];
  return (
        <section id="keuangan" className={`card scroll-mt-24 p-4 ${finToday.reported ? "" : "border-gold/50"}`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-heading">
              <WalletIcon className="h-4 w-4 text-success" /> Uang hari ini
            </h2>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${finToday.reported ? "bg-success/10 text-success" : "bg-gold-soft text-brand"}`}>{finToday.reported ? "✓ Sudah lapor" : "Belum lapor"}</span>
          </div>
          {finToday.count > 0 && (
            <p className="mt-2 text-xs text-muted">
              Hari ini masuk <b className="text-success">{rupiah(finToday.in)}</b> · keluar <b className="text-heading">{rupiah(finToday.out)}</b>
            </p>
          )}
          {bills.map((i) => (
            <Link key={i.id} href={i.href} className="mt-2 flex min-h-11 items-center gap-2 rounded-xl border border-gold/50 px-3 py-2 text-sm">
              <span aria-hidden>🧾</span>
              <span className="min-w-0 flex-1 text-heading"><b className="block break-words">{i.title}</b><span className="text-xs text-muted">{i.note}</span></span>
              <span className="shrink-0 text-xs font-bold text-brand">Bayar ›</span>
            </Link>
          ))}
          <div className="mt-3 flex gap-2">
            <CatatButton className="btn-primary flex-1 py-2 text-sm">+ Catat</CatatButton>
            {(finToday.noTx || !finToday.reported) && (
              <form action={markNoTx} className="flex-1">
                {finToday.noTx && <input type="hidden" name="undo" value="1" />}
                <PendingButton className="btn-ghost w-full py-2 text-sm">{finToday.noTx ? "Batalkan tanda" : finToday.count ? "Tidak ada uang lain" : "Tidak ada uang hari ini"}</PendingButton>
              </form>
            )}
          </div>
        </section>
  );
}

/** Layar Mulai Hari dan kartu emas Jumat. Misi dan poin ada di Taman. */
export async function Game() {
  await topReady();
  const today = todayJakarta();
  const [{ simple, firstName }, { challengeOn }, comeback, cons, game, look, bday, setupDone, share] = await Promise.all([
    getBase(),
    getHabitDay(),
    isComeback(),
    getConsistency(),
    getGame(),
    getAvatarLook(),
    getBirthday(),
    isSetupDone(),
    weekdayMon(today) === 4 ? myShare() : null,
  ]);
  // Jumat berkah (game tahap 3): kartu emas ajak teman. Plus = link afiliasi, Gratis = link biasa.
  const invite: Invite | null = share
    ? share.eligible && share.code
      ? { url: refUrl("/", share.code), text: `Aku pakai EClub buat menata mimpi, keuangan, dan usaha. Coba gratis ya. Pakai kode *${share.code}* biar hemat ${share.discount}% kalau upgrade:`, plus: true, rate: share.rate }
      : { url: SITE, text: "Aku pakai EClub buat menata mimpi, keuangan, dan usaha setiap hari. Gratis, yuk coba bareng:", plus: false, rate: share.rate }
    : null;
  return (
    <>
      {game.ready && game.startScreen && !simple && setupDone && !comeback && !challengeOn && (
        <StartDay a={look} first={firstName} day={today} streak={cons.streak} shields={cons.shields} missions={game.missions} gift={game.gift} giftClaimed={game.giftClaimed} hat={!!bday} invite={invite} />
      )}

      {/* Jumat: kartu emas ajak teman (semua akun). */}
      {invite && setupDone && !simple && <GoldInvite inv={invite} />}
    </>
  );
}

/** Tawaran, kelas, komunitas. Paling bawah supaya tidak mengganggu yang dikerjakan. */
export async function Offers({ welcome }: { welcome: boolean }) {
  await topReady();
  const [{ acc, lite, simple, admin }, trial, settings, lesson, bizOwner, shopExists, waAllowed, cards] = await Promise.all([getBase(), getTrial(), getSettings(), getNextLesson(), isBusinessOwner(), hasShop(), canUseWaAssistant(), getCards()]);
  const coupon = couponInfo(settings);
  // Paling banyak satu ajakan di bagian bawah, supaya tidak seperti papan iklan.
  const offer = trial.state === "eligible" || trial.state === "active" || trial.state === "used" ? "trial" : lite ? "plus" : simple ? null : bizOwner && !shopExists ? "bisnis" : aiConfigured() && acc.tier !== "pro" && !admin ? "pro" : "wa";
  return (
    <>
      {/* Lainnya: tawaran, kelas, komunitas. Paling bawah supaya tidak mengganggu yang dikerjakan. */}
      {offer === "trial" && <TrialCard trial={trial} welcome={welcome} coupon={coupon} />}
      {offer === "bisnis" && (
        <Link href="/bisnis" className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-soft hover:border-gold">
          <span className="text-2xl">🏪</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">Buka Bisnisku untuk usaha Anda</b>
            <span className="text-muted">Kasir, stok, dan laporan laba di HP.</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
        </Link>
      )}
      {/* Sudah ada di kartu geser Belajar = tidak diulang. */}
      {lesson && !simple && !cards.picked.includes("/learn") && (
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
      {offer === "plus" && (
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
      {offer === "pro" && (
        <ProTeaser
          title="Malas mengisi satu per satu? Cukup cerita."
          desc="Asisten Pro AI menyusun rencana, catatan uang, kebiasaan & syukur dari cerita Anda."
          cta="Coba Pro AI"
        />
      )}
      {offer === "wa" && <WaInboxCard number={waInboxNumber(settings)} allowed={waAllowed} compact />}
    </>
  );
}

/** Lembar Catat, tujuan tombol makanan di Taman, dan ucapan terima kasih Teman Tumbuh. Tidak terlihat sampai dipakai. */
export async function Tools() {
  const [{ plus, firstName }, fin, custom, settings, dreams, finToday] = await Promise.all([getBase(), getFinNow(), getCustomCats(), getSettings(), dreamOptions(), getFinToday()]);
  return (
    <>
      {/* Tombol makanan di Taman → isian yang tepat; pop-up terima kasih Teman Tumbuh setiap makanan baru (Ridha, 14 Des). */}
      <Suspense fallback={null}>
        <FoodFocus pockets={fin.pockets} books={fin.books} />
      </Suspense>
      <QuickAdd defaultWallet="personal" custom={custom} pockets={fin.pockets} books={fin.books} plus={plus} teaser={assistantConfig(settings).teaser} fab={false} dreams={dreams} askNone={finToday.reported ? null : finToday.count ? "lain" : "kosong"} />
      <Part quiet>
        <Thanks first={firstName} />
      </Part>
    </>
  );
}

async function Thanks({ first }: { first: string }) {
  const [cons, food, look, bday] = await Promise.all([getConsistency(), getMeals(), getAvatarLook(), getBirthday()]);
  if (!(look.born_at || isDemoMode) || !cons.feed) return null;
  return <FeedCelebrate feed={readyFeed(food, cons.feed)} snacks={cons.snacks} meals={food.meals} a={look} first={first} date={todayJakarta()} hat={!!bday} />;
}
