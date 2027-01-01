import Link from "next/link";
import { getTaskProductions } from "@/lib/biz-connect-server";
import { getTaskOrders } from "@/lib/order-task-server";
import { ProductionCard } from "@/components/biz/production-card";
import { productionCards } from "@/lib/biz-connect";
import { getAgendaAllowance } from "@/lib/agenda";
import { ArrowLeft, CheckCircle2, ChevronDown, Pencil, ListChecks, MessageCircle, Play, Trash2 } from "lucide-react";
import { geoTag } from "@/lib/work-geo";
import { archiveTask, ccItem, decideDelete, deleteComment, deleteItem, rescheduleTask, setTaskStatus, toggleItem } from "@/app/actions/team";
import { getDreams } from "@/lib/data";
import { getPockets } from "@/lib/finance-server";
import { rupiah } from "@/lib/format";
import { Sparkles } from "lucide-react";
import { PendingButton } from "@/components/pending-button";
import { AccDecideForm, AccEditForm, LateDecideForm } from "@/components/team/acc";
import { createClient } from "@/lib/supabase/server";
import { DeleteTaskButton } from "@/components/team/delete-task";
import { CommentForm, EditTaskForm, ItemForm, ResultForm } from "@/components/team/forms";
import { ChecklistEditor, ChecklistTemplates } from "@/components/team/templates";
import { accPerTask, canManage, getTemplates, getTask, isLate, levelName, onTask, personName, waitingFix } from "@/lib/team";
import { repeatStats, ruleLabel } from "@/lib/repeat";
import { RunDots, runsOf } from "@/components/team/repeat-card";
import { tanggalPendek, tanggalWib, todayJakarta, waktuWib } from "@/lib/format";
import { checkable, groupItems, headText, isHead } from "@/lib/checklist";
import { PROOF_KINDS, plainTitle, proofKindOf } from "@/lib/proof";
import { ItemProofForm, ProofView } from "@/components/team/item-proof";
import { ProofKindSelect } from "@/components/team/forms";
import { Popover } from "@/components/popover";
import { TaskMoneyCard } from "@/components/team/task-money";
import { FinishTask } from "@/components/team/finish";
import { AddFollowupForm, FollowupList } from "@/components/team/followup";
import { followupMode, getTaskFollowups } from "@/lib/followup-server";
import { UnfinishedForm } from "@/components/team/unfinished-form";
import { UnfinishedHistory } from "@/components/team/unfinished";
import { PointsReport, type PointsSetup } from "@/components/team/points-form";
import { getTaskReports, getUnfinishedQueue, nextRoutine, pointsMode, unfinishedMode } from "@/lib/unfinished-server";
import { CARRY_ALERT, POINT, covered, pointResultText } from "@/lib/unfinished";
import { moneyCats, moneyOn } from "@/lib/ws-money";
import { getTaskMoney, getWsMoney, managesBook } from "@/lib/ws-money-server";
import { getTaskLogs } from "@/lib/worktime-server";
import { getPomodoros, pomodoroAllowed } from "@/lib/pomodoro-server";
import { PomodoroStarter } from "@/components/pomodoro/starter";
import { PomodoroList } from "@/components/pomodoro/list";
import { TaskTimerCard, TimerControls, earlyConfirm } from "@/components/team/work-timer";
import { safeHref } from "@/lib/safe-path";

export const metadata = { title: "Tugas" };

const STATUS = { open: "Berjalan", done: "Selesai", closed: "Dibatalkan", review: "Menunggu ACC" } as const;
const waktu = waktuWib;

export default async function TaskPage({ params, searchParams }: { params: Promise<{ id: string; taskId: string }>; searchParams: Promise<{ selesai?: string; belum?: string; bukti?: string; uang?: string; rangkuman?: string; lapor?: string }> }) {
  const [{ id, taskId }, sp] = await Promise.all([params, searchParams]);
  const data = await getTask(id, taskId);
  // Tugas yang sudah dihapus (atau tidak bisa dibuka lagi): pesan ramah, bukan "halaman tidak ditemukan".
  if (!data)
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-4xl">🗑️</p>
        <h1 className="mt-3 text-xl font-bold text-ink">Tugas ini sudah tidak ada</h1>
        <p className="mt-2 text-sm text-muted">Kemungkinan sudah dihapus, atau Anda tidak lagi menjadi anggota aktivitas ini.</p>
        <Link href={`/tim/${id}`} className="btn-primary mt-6 inline-flex">
          <ArrowLeft className="h-4 w-4" /> Kembali ke aktivitas
        </Link>
      </div>
    );
  const { ws, task: t, people, role, me, list, sections, goals, taskItems, collab, repeats, tasks } = data;
  const L = levelName(ws);
  const today = todayJakarta();
  const owner = role === "owner";
  // Uang dari tugas (SQL 070): buku keuangan yang terhubung ke aktivitas ini.
  // Kecepatan (14 Des): semua data tambahan diambil bersamaan, bukan satu per satu.
  const manage0 = canManage(role);
  const canAct0 = manage0 || onTask(t, me);
  const [money, moneyAll, tplsRaw, canAccRaw, accTask, logs, agendaLeft, prods, fromOrders, fuMode, followups, unMode, reports, unQueue, ptMode, nextRun] = await Promise.all([
    getWsMoney(id),
    getTaskMoney(t.id),
    canAct0 && taskItems ? getTemplates(id, "checklist") : Promise.resolve(null),
    t.status === "review" ? createClient().then((c) => c.rpc("ws_can_acc", { p_task: t.id, p_user: me })).then((r) => !!r.data) : Promise.resolve(false),
    manage0 ? accPerTask(ws, role) : Promise.resolve(false),
    getTaskLogs(t.id),
    t.status === "open" && !t.archived ? getAgendaAllowance().then((a) => a.left) : Promise.resolve(0),
    getTaskProductions(t.id),
    getTaskOrders(t.id),
    followupMode(ws),
    getTaskFollowups(t.id),
    unfinishedMode(ws),
    getTaskReports(t.id),
    getUnfinishedQueue(),
    pointsMode(ws),
    nextRoutine(t.status === "open" ? t.repeat_id : null, today),
  ]);
  const moneyActive = moneyOn(money);
  const [pomos, pomoPlus] = t.status === "open" || logs?.length ? await Promise.all([getPomodoros({ taskId: t.id }), pomodoroAllowed(t.id)]) : [[], false];
  const moneyRecords = money ? moneyAll : [];
  const moneyBoss = moneyRecords.length > 0 && (await managesBook(money?.book_id));
  // Tabungan mimpi pemilik tidak ditanyakan lagi kalau pertanyaan uang aktivitas sudah aktif (tidak dobel).
  const askResult = owner && ws.kind === "company" && t.status === "done" && !t.result_state && !moneyActive;
  const [dreams, pockets] = askResult ? await Promise.all([getDreams(), getPockets().then((l) => l.filter((p) => p.own !== false && !p.tracked_only))]) : [[], []];
  const section = sections?.find((x) => x.id === t.section_id)?.name;
  const goal = goals.find((g) => g.id === t.goal_id)?.title;
  const late = isLate(t, today);
  const manage = canManage(role);
  const mine = onTask(t, me);
  const helpers = (t.helpers ?? []).filter((h) => h !== t.assignee_id);
  const mentions = people.filter((p) => p.user_id !== me && p.status === "active").map((p) => ({ id: p.user_id, u: p.username, name: personName(p) }));
  const activePeople = people.filter((p) => p.status === "active");
  const canAct = manage || mine;
  const person = (uid: string | null) => people.find((p) => p.user_id === uid);
  // Tugas Rutin (SQL 054): aturan asal + riwayat konsisten.
  const rule = t.repeat_id ? repeats?.find((r) => r.id === t.repeat_id) : undefined;
  const rStats = rule ? repeatStats(runsOf(tasks, rule.id), today) : null;
  /** Tugas rutin lewat tenggat (SQL 077; data lama: semua rutin yang ditutup). */
  const missed = t.status === "closed" && !!t.repeat_id && (t.late_state === undefined || t.late_state === "missed");
  /** Tugas rutin yang lewat harinya tapi masih dalam tenggat (SQL 077). */
  const rutinLate = t.status === "open" && !!t.repeat_id && (t.repeat_date ?? t.plan_date) < today && t.plan_date < today; // dijadwal ulang ke depan = belum telat
  const lateReady = "late_state" in t;
  /** Sudah dikembalikan atasan & masih dalam waktu perbaikan: tidak perlu diputuskan lagi. */
  const waiting = waitingFix(t, today);
  /** Atasan boleh memutuskan Terima saja / Minta lengkapi. */
  const lateDecider = lateReady && (rutinLate || missed) && !mine && !(rutinLate && waiting) && (owner || manage || (ws.approvers ?? []).includes(me));
  const tpls = canAct && taskItems ? (tplsRaw ?? null) : null;
  // Checklist bergrup (SQL 065): judul grup tidak dihitung; tugas selesai saat semua poin dicentang.
  const points = taskItems ? checkable(taskItems) : [];
  const pointsDone = points.filter((i) => i.done).length;
  // Poin yang sudah diberi status (dilanjut, tidak dikerjakan, dst; SQL 125) tidak menahan tugasnya selesai.
  const settled = points.filter((i) => !i.done && !!i.outcome).length;
  const left = points.length - pointsDone - settled;
  const groups = taskItems ? groupItems(taskItems) : [];
  // ACC atasan (SQL 066).
  const review = t.status === "review";
  const needsAcc = ws.approval === "all" || (ws.approval === "some" && (!!t.need_approval || !!rule?.need_approval));
  const canAcc = review ? canAccRaw : false;
  const returned = t.status === "open" && (t.review_count ?? 0) > 0 && !!t.review_note;
  const accBy = (uid?: string | null) => (uid ? personName(person(uid)) : "Atasan");
  // "Sedang dikerjakan": sudah ditekan Mulai, atau ada poin checklist yang dicentang (SQL 073).
  // Jam kerja shift / tanpa jam kerja (SQL 137): tugas tidak perlu Mulai kerjakan, langsung bisa diselesaikan.
  const workMode = ws.work_mode ?? "task";
  const noTimer = !ws.solo && workMode !== "task";
  const started = t.status === "open" && (!!t.started_at || pointsDone > 0 || noTimer);
  const starter = t.started_by ? personName(person(t.started_by)) : null;
  // Tombol Mulai hanya untuk yang mengerjakan (atau bila belum ada penanggung jawab), bukan untuk pemberi tugas.
  const canStart = !started && (mine || !t.assignee_id);
  // Aktivitas sendiri (SQL 074): tetap satu ketukan, tanpa isian Pekerjaan Selesai.
  const solo = !!ws.solo;
  // Timer kerja (SQL 076): null = SQL belum dijalankan (pakai tombol Mulai lama).
  const canTime = logs !== null && (mine || !t.assignee_id) && !noTimer;
  // Timer saya sedang berjalan di tugas ini: hanya Jeda / Stop kerja, tanpa Lanjut besok.
  const myRunning = !!logs?.some((l) => l.user_id === me && !l.ended_at);

  // Lapor belum selesai (SQL 124): untuk yang mengerjakan, selama tugasnya berjalan dan belum dilaporkan.
  const lateDays = rule?.late_days ?? ws.late_days ?? 1;
  const myReport = reports.find((r) => r.user_id === me);
  const canReport = t.status === "open" && !t.archived && (!solo || left > 0) && (mine || !t.assignee_id) && t.plan_date <= today && (points.length === 0 || left > 0);
  const reported = canReport && covered(myReport, t.plan_date, today);
  // Status per poin (SQL 125): dipakai saat Pekerjaan Selesai dan saat waktu kerja habis.
  const perPoint = ptMode === "on" && left > 0 && t.status === "open" && !t.archived && t.plan_date <= today;
  // Tugas rutin yang sudah dikerjakan sebagian langsung ditutup lewat Pekerjaan Selesai: sisanya masuk jadwal berikutnya.
  const viaFinish = perPoint && !!t.repeat_id && pointsDone > 0;
  const showReport = canReport && !viaFinish && (perPoint || unMode === "on");
  const reportWaiting = unQueue.find((q) => q.task === t.id)?.id;

  const Btn = ({ to, children, tone = "ghost" }: { to: string; children: React.ReactNode; tone?: "ghost" | "primary" }) => (
    <form action={setTaskStatus}>
      <input type="hidden" name="id" value={t.id} />
      <input type="hidden" name="to" value={to} />
      <PendingButton className={tone === "primary" ? "btn-primary px-4 py-2 text-sm" : "btn-ghost px-4 py-2 text-sm"}>{children}</PendingButton>
    </form>
  );

  // Tindak lanjut (SQL 120): orang yang bisa dituju, saya paling atas.
  const fuPeople = [...activePeople].sort((a, b) => Number(b.user_id === me) - Number(a.user_id === me)).map((p) => ({ id: p.user_id, name: personName(p) }));
  const fuOpen = followups.filter((x) => !x.done).length;
  const fuWrite = fuMode === "on" && (canAct || canAcc);

  // Jadwal rutin berikutnya sudah terbuka (yang ini sisa kemarin) → sisanya masuk ke jadwal hari ini.
  const nextOpen = t.repeat_id ? tasks.some((x) => x.repeat_id === t.repeat_id && x.id !== t.id && x.status === "open" && (x.repeat_date ?? "") > (t.repeat_date ?? t.plan_date) && (x.repeat_date ?? "") <= today) : false;
  const rest: PointsSetup | null = perPoint
    ? {
        href: `/tim/${id}/tugas/${t.id}`,
        items: points
          .filter((i) => !i.done && !i.outcome)
          .map((i) => {
            const pk = proofKindOf(i);
            return { id: i.id, title: plainTitle(i.title), who: i.assignee_id && i.assignee_id !== me ? personName(person(i.assignee_id)) : null, proof: pk && !i.proof_value ? PROOF_KINDS[pk].label.toLowerCase() : null, count: i.carry_count ?? 0 };
          }),
        people: activePeople.filter((p) => p.user_id !== me).map((p) => ({ id: p.user_id, name: personName(p) })),
        today,
        tomorrow: todayJakarta(1),
        next: nextOpen ? today : nextRun,
        solo,
      }
    : null;

  // Pekerjaan Selesai (SQL 075): satu isian lengkap (catatan, bukti, uang) sebelum selesai / ACC.
  const finishBox = (label?: string) => (
    <FinishTask
      task={t.id}
      wsName={ws.name}
      title={t.title}
      open={sp.selesai === "1" || (viaFinish && sp.lapor === "1") || (solo && !!sp.belum)}
      rest={rest}
      simple={solo}
      settled={settled}
      toAcc={needsAcc && !owner}
      proofRequired={!!ws.require_proof && !points.some((p) => !!p.proof_value)}
      points={points.length}
      itemProofs={points.filter((p) => !!p.proof_value).length}
      link={t.proof_link}
      note={t.proof_note}
      money={moneyActive && money && !t.fin_state ? { ask: money.ask, bookName: money.book_name, pockets: money.pockets, routes: money.routes, cats: { in: moneyCats(money.book_kind, "in"), out: moneyCats(money.book_kind, "out") } } : null}
      followup={fuMode === "on" ? { people: fuPeople, me, today, open: fuOpen } : fuMode === "locked" ? "locked" : null}
      label={label}
    />
  );

  return (
    <>
      <Link href={`/tim/${id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> {ws.name}
      </Link>
      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
          {(canAct0 || manage0 || prods.every((p) => p.status === "done")) && productionCards(prods).map((c) => <ProductionCard key={c.key} title={c.title} items={c.items} wsId={id} link={false} />)}
          {owner && t.delete_requested_by && (
            <section className="rounded-2xl border border-danger/40 bg-danger/5 p-4">
              <p className="text-sm text-heading">
                🗑️ <b>{person(t.delete_requested_by) ? personName(person(t.delete_requested_by)!) : "Pengelola"}</b> minta izin menghapus tugas ini.
              </p>
              <div className="mt-3 flex gap-2">
                {(["1", "0"] as const).map((ok) => (
                  <form key={ok} action={decideDelete}>
                    <input type="hidden" name="ws" value={id} />
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="ok" value={ok} />
                    <PendingButton className={ok === "1" ? "btn-primary px-4 py-2 text-sm" : "btn-ghost px-4 py-2 text-sm"}>{ok === "1" ? "Setujui, hapus" : "Tolak, biarkan"}</PendingButton>
                  </form>
                ))}
              </div>
            </section>
          )}
          {review && (
            <section className="rounded-2xl border border-gold/60 bg-gold-soft/60 p-4">
              <p className="text-sm text-heading">
                🟡 <b>Menunggu ACC atasan</b>
                {t.review_at ? ` sejak ${waktu(t.review_at)}` : ""}. Belum dihitung selesai sampai disetujui.
              </p>
              {canAcc && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-muted">Cek checklist, bukti, catatan pengerjaan & uang di bawah. Perlu dibetulkan sedikit? Ubah dulu, lalu setujui.</p>
                  <AccEditForm task={t.id} note={t.proof_note} link={t.proof_link} />
                  <AccDecideForm task={t.id} />
                </div>
              )}
            </section>
          )}
          {returned && (
            <section className="rounded-2xl border border-danger/40 bg-danger/5 p-4 text-sm text-heading">
              ↩️ <b>Dikembalikan oleh {accBy(t.reviewed_by)}</b>
              {t.reviewed_at ? ` · ${waktu(t.reviewed_at)}` : ""}
              <span className="mt-1 block whitespace-pre-line">Catatan: {t.review_note}</span>
              <span className="mt-1 block text-xs text-muted">Perbaiki dulu, lalu tekan Pekerjaan Selesai lagi supaya dicek ulang.</span>
            </section>
          )}
          {t.status === "done" && t.reviewed_by && (
            <p className="rounded-2xl bg-success/10 px-4 py-3 text-sm text-success">
              ✅ Di-ACC oleh <b>{accBy(t.reviewed_by)}</b>
              {t.reviewed_at ? ` · ${waktu(t.reviewed_at)}` : ""}
              {t.review_note ? ` · ${t.review_note}` : ""}
            </p>
          )}
          <section className="card p-5 lg:p-6">
            <div className="flex flex-wrap gap-1.5">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${late ? "bg-danger/10 text-danger" : t.status === "done" ? "bg-success/10 text-success" : t.status === "closed" ? "bg-paper text-muted" : review ? "bg-gold text-heading" : started ? "bg-brand/10 text-brand" : "bg-paper text-muted"}`}>{rutinLate ? "Belum lengkap" : late ? "Terlambat" : missed ? "Terlewat" : t.status === "done" && t.late_state === "late" ? "Selesai terlambat" : t.status === "done" && t.late_state === "accepted" ? "Diterima atasan" : t.status === "done" && settled > 0 ? "Selesai sebagian" : t.status === "open" ? (started ? "▶ Sedang dikerjakan" : "Belum mulai") : STATUS[t.status]}</span>
              {t.important && <span className="rounded-full bg-danger/10 px-2.5 py-1 text-xs font-bold text-danger">Penting</span>}
              {needsAcc && !review && t.status !== "done" && <span className="rounded-full bg-gold-soft px-2.5 py-1 text-xs font-semibold text-heading">🟡 Perlu ACC atasan</span>}
              {section && <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-heading">📌 {L}: {section}</span>}
              {rule && <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-heading">🔁 {ruleLabel(rule)}</span>}
              {goal && <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-heading">🎯 {goal}</span>}
              {t.archived && <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-muted">Diarsipkan</span>}
            </div>
            <h1 className={`mt-3 text-xl font-bold text-heading lg:text-2xl ${t.status === "done" || t.status === "closed" ? "line-through decoration-2 opacity-70" : ""}`}>{t.title}</h1>
            {t.description && <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-ink">{t.description}</p>}
            {fromOrders.length > 0 && (
              <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-muted">🧾 Dari pesanan</span>
                {fromOrders.map((o) => {
                  const text = `#${o.code} ${o.buyer_name}${o.status === "cancel" ? " · dibatalkan" : ""}`;
                  const cls = `rounded-full px-2.5 py-1 font-semibold ${o.status === "cancel" ? "bg-danger/10 text-danger" : "bg-paper text-heading"}`;
                  return o.can_open ? <a key={o.order_id} href={`/api/bisnis/pilih?id=${o.shop_id}&ke=pesanan-${o.order_id}`} className={cls}>{text} ›</a> : <span key={o.order_id} className={cls}>{text}</span>;
                })}
              </p>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted">Dikerjakan oleh</dt>
                <dd className="font-semibold text-heading">
                  {t.assignee_id ? personName(person(t.assignee_id)) : "Belum ditentukan"}
                  {helpers.length > 0 && <span className="block text-xs font-normal text-muted">bersama {helpers.map((h) => personName(person(h))).join(", ")}</span>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Diberikan oleh</dt>
                <dd className="font-semibold text-heading">
                  {personName(person(t.created_by))}
                  {t.created_at && <span className="block text-xs font-normal text-muted">dibuat {tanggalWib(t.created_at)}</span>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Mulai dikerjakan</dt>
                <dd className="font-semibold text-heading">{t.plan_date === today ? `Hari ini, ${tanggalPendek(t.plan_date)}` : tanggalPendek(t.plan_date)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Tenggat</dt>
                <dd className={`font-semibold ${t.status === "open" && t.due_date && t.due_date < today ? "text-danger" : "text-heading"}`}>{t.due_date ? tanggalPendek(t.due_date) : "–"}</dd>
              </div>
            </dl>
            {t.continues_id && (
              <Link href={`/tim/${id}/tugas/${t.continues_id}`} className="mt-3 inline-block text-xs font-semibold text-brand">
                ↩ Lanjutan dari pekerjaan sebelumnya ›
              </Link>
            )}
            {t.followups > 0 && <p className="mt-3 text-xs text-muted">Sudah dilanjutkan {t.followups}x.</p>}
            {t.status === "open" && !t.archived && agendaLeft !== 0 && (
              <Link href={`/tim/acara?ws=${id}&task=${t.id}#baru`} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-heading hover:border-gold">
                📅 Jadikan acara (rapat/kunjungan + pengingat HP)
              </Link>
            )}
            {started && (
              <p className="mt-4 rounded-xl bg-brand/5 px-3 py-2 text-sm text-heading">
                ▶ <b>Sedang dikerjakan</b>
                {starter ? ` · dimulai oleh ${starter}` : ""}
                {t.started_at ? ` · ${waktu(t.started_at)}` : ""}
                {points.length > 0 ? ` · checklist ${pointsDone}/${points.length}` : ""}
              </p>
            )}
            {canAct && t.status === "open" && left > 0 && !solo && (
              <p className="mt-3 text-xs text-muted">✨ Setelah semua poin dicentang, tekan <b>Pekerjaan Selesai</b> lalu isi catatan, bukti & uang{needsAcc && !owner ? ". Baru dikirim ke atasan untuk ACC" : ""}.{perPoint ? " Ada poin yang tidak selesai? Tetap bisa ditutup: pilih kelanjutan tiap poinnya." : ""}</p>
            )}
            {canAct && t.status === "open" && t.repeat_id && !rutinLate && t.plan_date <= today && (
              <p className="mt-2 text-xs text-muted">
                🔁 Tugas rutin tidak bisa dilanjut besok, karena besok sudah ada jadwalnya sendiri.{" "}
                {lateReady
                  ? `Kalau hari ini belum beres, masih bisa diselesaikan ${(rule?.late_days ?? ws.late_days ?? 1) === -1 ? "kapan saja" : (rule?.late_days ?? ws.late_days ?? 1) === 0 ? "hari ini saja" : `sampai ${rule?.late_days ?? ws.late_days ?? 1} hari setelahnya`} (tercatat "Selesai terlambat"). Lewat dari itu tercatat "Terlewat".`
                  : `Kalau hari ini tidak selesai, tercatat "Terlewat".`}
              </p>
            )}
            {rutinLate && (
              <div className="mt-3 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2.5 text-sm text-heading">
                ⚠️ <b>Jadwal {tanggalPendek(t.repeat_date ?? t.plan_date)} belum lengkap{left > 0 ? `, kurang ${left} poin` : ""}.</b>{" "}
                {t.late_until ? `Masih bisa diselesaikan sampai ${t.late_until === today ? "hari ini" : tanggalPendek(t.late_until)}. ` : "Masih bisa diselesaikan. "}
                Selesai sekarang = tercatat &quot;Selesai terlambat&quot;.
                {lateDecider && (
                  <div className="mt-2.5">
                    <p className="mb-1.5 text-xs text-muted">Sebagai atasan, Anda juga bisa langsung memutuskan:</p>
                    <LateDecideForm task={t.id} />
                  </div>
                )}
                {waiting && !mine && (
                  <span className="mt-1.5 block text-xs text-muted">Sudah dikembalikan ke petugasnya. Tidak perlu diputuskan lagi, tunggu diperbaiki lalu dicek ulang.</span>
                )}
              </div>
            )}
            {missed && lateReady && (
              <div className="mt-3 rounded-xl bg-paper px-3 py-2.5 text-sm text-heading">
                ⛔ <b>Terlewat.</b> Jadwal {tanggalPendek(t.repeat_date ?? t.plan_date)} tidak selesai sampai batas waktunya{left > 0 ? `, kurang ${left} poin` : ""}.
                {lateDecider ? (
                  <div className="mt-2.5">
                    <LateDecideForm task={t.id} />
                  </div>
                ) : (
                  <span className="mt-1 block text-xs text-muted">Sudah dikerjakan? Minta atasan memilih &quot;Minta lengkapi&quot; supaya bisa diselesaikan.</span>
                )}
              </div>
            )}
            {t.status === "open" && !started && !canStart && (
              <p className="mt-4 rounded-xl bg-paper px-3 py-2 text-sm text-muted">⏳ Belum mulai dikerjakan oleh {t.assignee_id ? personName(person(t.assignee_id)) : "tim"}.</p>
            )}
            {canAct && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                {t.status === "open" ? (
                  <>
                    {noTimer && workMode === "shift" && (mine || !t.assignee_id) && (
                      <p className="w-full text-xs text-muted">🕘 Jam kerja dihitung dari shift Anda, jadi tidak perlu Mulai kerjakan. Belum mulai shift? <Link href="/shift" className="font-semibold text-brand">Buka Shift saya</Link></p>
                    )}
                    {canTime ? (
                      <>
                        <TimerControls ws={id} task={t.id} logs={logs ?? []} me={me} started={started} planDate={t.plan_date} today={today} />
                        {pomos && <PomodoroStarter taskId={t.id} workspaceId={id} label={t.title} plus={pomoPlus} later={t.plan_date > today ? tanggalPendek(t.plan_date) : ""} />}
                      </>
                    ) : (
                      canStart && (
                        <form action={setTaskStatus} {...earlyConfirm(t.plan_date, today)} {...geoTag("ws", id)}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="to" value="start" />
                          <PendingButton className="btn-start px-4 py-2 text-sm">
                            <Play className="h-4 w-4" /> Mulai kerjakan
                          </PendingButton>
                        </form>
                      )
                    )}
                    {/* Pekerjaan Selesai baru muncul setelah tugas dimulai (timer kerja, SQL 076). */}
                    {left === 0 &&
                      (started || solo) &&
                      (solo ? (
                        <Btn to="done" tone="primary">
                          <CheckCircle2 className="h-4 w-4" /> Tandai selesai
                        </Btn>
                      ) : points.length > 0 && pointsDone === 0 ? (
                        <p className="w-full rounded-xl bg-paper px-3 py-2 text-sm text-muted">Semua poin sudah diberi status, dan belum ada yang dikerjakan. Tinggal menunggu keputusan atasan.</p>
                      ) : (
                        finishBox()
                      ))}
                    {perPoint && pointsDone > 0 && (started || solo) && (
                      <div id={viaFinish ? "lapor" : undefined} className="contents scroll-mt-24">
                        {finishBox(solo ? "Selesai, atur sisanya" : undefined)}
                      </div>
                    )}
                    {left > 0 && !(perPoint && pointsDone > 0) && (started || solo) && (
                      <a href="#checklist" className="btn-primary px-4 py-2 text-sm">
                        <ListChecks className="h-4 w-4" /> Centang {left} poin lagi untuk selesai
                      </a>
                    )}
                    {!myRunning && (t.plan_date > today ? <Btn to="today">Pindah ke hari ini</Btn> : !t.repeat_id && !showReport && <Btn to="tomorrow">Lanjut besok</Btn>)}
                    {manage && <Btn to="closed">Batalkan</Btn>}
                  </>
                ) : missed ? (
                  lateReady && !manage ? null : solo ? (
                    <Btn to="done" tone="primary">
                      <CheckCircle2 className="h-4 w-4" /> Ternyata sudah dikerjakan
                    </Btn>
                  ) : (
                    finishBox("Ternyata sudah dikerjakan")
                  )
                ) : review ? (
                  mine && <Btn to="open">Batalkan pengajuan</Btn>
                ) : (
                  <Btn to="open">Buka lagi</Btn>
                )}
              </div>
            )}
            {showReport && (
              <details id="lapor" open={sp.lapor === "1" && !reported} className="mt-3 scroll-mt-24 rounded-2xl border border-line bg-paper/60">
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-heading">
                  🕔 {reported ? "Sudah dilaporkan. Ganti laporannya?" : "Waktu kerja habis, belum selesai?"}
                  {!reported && <span className="block text-xs font-normal text-muted">{perPoint ? "Pilih kelanjutan tiap poin yang belum dicentang." : "Lanjut besok, tidak dikerjakan, ada kendala, atau lainnya."}</span>}
                </summary>
                <div className="px-4 pb-4">
                  {rest ? (
                    <PointsReport key={myReport?.id ?? "baru"} task={t.id} {...rest} />
                  ) : (
                    <UnfinishedForm
                      key={myReport?.id ?? "baru"}
                      task={t.id}
                      tomorrow={todayJakarta(1)}
                      routine={!!t.repeat_id}
                      canTomorrow={!t.repeat_id || lateDays === -1 || (t.late_until ? t.late_until > today : lateDays > 0)}
                    />
                  )}
                </div>
              </details>
            )}
            {(unMode === "locked" || (solo && ptMode === "locked")) && canReport && (
              <p className="mt-3 text-xs text-muted">
                🕔 {points.length > 0 ? "Mau menutup pekerjaan walau ada poin yang belum selesai, dan sisanya otomatis masuk ke pekerjaan berikutnya?" : "Mau memberi alasan ke atasan saat tugas belum selesai?"}{" "}
                <Link href="/fitur-plus" className="font-semibold text-brand">
                  🔒 Lihat fitur Plus ›
                </Link>
              </p>
            )}
            {(t.status === "done" || review) && (t.proof_link || t.proof_note) && (
              <div className="mt-4 rounded-2xl border border-success/30 bg-success/5 p-3.5 text-sm">
                <p className="font-bold text-heading">📝 Catatan pengerjaan & bukti</p>
                {t.acc_edited_at && <p className="text-[11px] text-muted">Diperbarui atasan {waktu(t.acc_edited_at)}</p>}
                {t.proof_note && <p className="mt-1 whitespace-pre-line text-ink">{t.proof_note}</p>}
                {safeHref(t.proof_link) && (
                  <a href={safeHref(t.proof_link) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-semibold text-brand ring-1 ring-line">
                    📎 {/drive\.google\.com/.test(t.proof_link ?? "") ? "Buka bukti di Google Drive" : "Buka link bukti"}
                  </a>
                )}
                {manage && (
                  <Link href={`/bukti?task=${t.id}`} className="mt-2 block text-xs font-semibold text-brand">
                    Backup bukti tugas ini ke Drive saya ›
                  </Link>
                )}
              </div>
            )}
            {manage && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <form action={rescheduleTask} className="flex items-center gap-1.5">
                  <input type="hidden" name="id" value={t.id} />
                  <input type="date" name="date" defaultValue={todayJakarta(1)} min={today} required className="h-9 rounded-lg border border-line bg-white px-2 text-sm" aria-label="Tanggal baru" />
                  <PendingButton className="btn-ghost px-3 py-2 text-sm">Jadwal ulang</PendingButton>
                </form>
                {t.status !== "open" && t.status !== "review" && (
                  <form action={archiveTask}>
                    <input type="hidden" name="ws" value={id} />
                    <input type="hidden" name="id" value={t.id} />
                    {t.archived && <input type="hidden" name="restore" value="1" />}
                    <PendingButton className="btn-ghost px-3 py-2 text-sm">{t.archived ? "Kembalikan dari arsip" : "Arsipkan"}</PendingButton>
                  </form>
                )}
              </div>
            )}
          </section>
          <UnfinishedHistory items={reports.filter((r) => r.decision !== "replaced")} nameOf={(u) => (u === me ? "Saya" : personName(person(u)))} routine={!!t.repeat_id} waiting={lateDecider ? undefined : reportWaiting} />
          {(followups.length > 0 || (fuWrite && (t.status === "done" || review))) && (
            <section id="tindak-lanjut" className="card scroll-mt-24 p-5 lg:p-6">
              <h2 className="font-bold text-heading">
                📌 Tindak lanjut {followups.length > 0 && <span className="text-sm font-semibold text-muted">{followups.length - fuOpen}/{followups.length} beres</span>}
              </h2>
              {followups.length > 0 ? (
                <div className="mt-3">
                  <FollowupList items={followups} today={today} me={me} people={fuPeople} names={Object.fromEntries(people.map((p) => [p.user_id, personName(p)]))} manage={manage} />
                </div>
              ) : (
                <p className="mt-1 text-sm text-muted">Ada langkah berikutnya dari tugas ini? Tulis untuk anggota lain atau diri sendiri.</p>
              )}
              {fuWrite && <AddFollowupForm ws={id} task={t.id} people={fuPeople} me={me} today={today} />}
            </section>
          )}
          {logs !== null && (!noTimer || logs.length > 0) && (
            <TaskTimerCard title={t.title} logs={logs} me={me} nameOf={(u) => personName(person(u))} open={t.status === "open"} justFinished={sp.rangkuman === "1"} />
          )}
          {!!pomos?.length && (
            <section className="card p-5">
              <PomodoroList list={pomos} />
            </section>
          )}
          {rule && rStats && (
            <section className="rounded-2xl border border-gold/50 bg-gold-soft/50 p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm text-heading">
                  🔁 <b>Tugas rutin</b> · {rule.active ? ruleLabel(rule) : "dijeda"}
                  <span className="block text-xs text-muted">
                    {rStats.streak > 0 ? `🔥 ${rStats.streak}x berturut-turut · ` : ""}
                    {rStats.total > 0 ? `${rStats.done}/${rStats.total} jadwal selesai` : "Jadwal pertama hari ini · riwayat mulai dihitung besok"}
                  </span>
                </p>
                <Link href={`/tim/${id}/rutin/${rule.id}`} className="shrink-0 text-xs font-semibold text-brand">
                  {manage ? "Atur & riwayat ›" : "Riwayat ›"}
                </Link>
              </div>
              {rStats.last.length > 0 && (
                <div className="mt-2">
                  <RunDots runs={rStats.last} today={today} />
                </div>
              )}
            </section>
          )}

          {taskItems && (
            <section id="checklist" className="card scroll-mt-24 p-5 lg:p-6">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <ListChecks className="h-5 w-5 text-brand" /> Checklist
                {points.length > 0 && (
                  <span className="text-sm font-semibold text-muted">
                    {pointsDone}/{points.length}
                  </span>
                )}
              </h2>
              {points.length > 0 && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper">
                  <div className="h-full bg-success" style={{ width: `${Math.round((pointsDone / points.length) * 100)}%` }} />
                </div>
              )}
              {sp.belum && left > 0 && <p className="mt-3 rounded-lg bg-gold-soft px-3 py-2 text-sm font-semibold text-heading">Masih ada {left} poin yang belum dicentang. {perPoint ? "Centang, atau pilih kelanjutannya di atas." : `Centang semua dulu, lalu tekan ${solo ? "Tandai selesai" : "Pekerjaan Selesai"}.`}</p>}
              {!sp.belum && t.status === "open" && left > 0 && <p className="mt-2 text-xs text-muted">✨ Centang semua poin, lalu tekan {solo ? "Tandai selesai" : "Pekerjaan Selesai (isi catatan, bukti & uang)"}.{points.some((p) => proofKindOf(p) && !p.done) ? " Poin bertanda 📷/🔗/📝 baru bisa dicentang setelah buktinya diisi: ketuk kotaknya." : ""}</p>}
              <ChecklistEditor ws={id} task={t.id} items={canAct ? taskItems.map((i) => ({ id: i.id, title: i.title, head: isHead(i) })) : []}>
              <div className="mt-3 space-y-3">
                {groups.map((g, gi) => {
                  const gDone = g.items.filter((i) => i.done).length;
                  return (
                    <div key={g.head?.id ?? `g${gi}`}>
                      {g.head && (
                        <div className="flex items-center gap-2 border-b border-line pb-1">
                          <span className="flex-1 text-sm font-bold text-brand">{headText(g.head.title)}</span>
                          {g.items.length > 0 && <span className={`text-xs font-semibold ${gDone === g.items.length ? "text-success" : "text-muted"}`}>{gDone === g.items.length ? "✓ beres" : `${gDone}/${g.items.length}`}</span>}
                          {canAct && (
                            <form action={deleteItem} data-confirm="Yakin hapus judul grup ini? Poin di bawahnya tetap ada.">
                              <input type="hidden" name="ws" value={id} />
                              <input type="hidden" name="task" value={t.id} />
                              <input type="hidden" name="id" value={g.head.id} />
                              <PendingButton className="text-xs text-muted hover:text-danger" aria-label="Hapus judul grup (poinnya tetap ada)" title="Hapus judul grup (poinnya tetap ada)">
                                <Trash2 className="h-3.5 w-3.5" />
                              </PendingButton>
                            </form>
                          )}
                        </div>
                      )}
                      <ul className="mt-1.5 space-y-1.5">
                        {g.items.map((i) => {
                          const iLate = !i.done && !i.outcome && !!i.plan_date && i.plan_date < today;
                          // Wajib bukti per poin (SQL 068): belum ada bukti → kotak centang diganti tombol isi bukti.
                          const pk = proofKindOf(i);
                          const canTick = (canAct || i.assignee_id === me) && i.outcome !== "later" && i.outcome !== "handed";
                          // Sudah pindah ke kartu / jadwal berikutnya: dicentang di sana, bukan di sini.
                          const moved = i.outcome === "later" || i.outcome === "handed";
                          const askProof = canTick && !!pk && sp.bukti === i.id;
                          return (
                            <li key={i.id} id={`poin-${i.id}`} className="flex scroll-mt-24 flex-wrap items-start gap-2">
                              {canTick && pk && !i.done ? (
                                <Link href={`/tim/${id}/tugas/${t.id}?bukti=${i.id}#poin-${i.id}`} scroll={false} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-gold bg-gold-soft text-[11px]" aria-label={`Isi bukti ${PROOF_KINDS[pk].label}`} title={`Isi bukti ${PROOF_KINDS[pk].label} untuk mencentang`}>
                                  {PROOF_KINDS[pk].icon}
                                </Link>
                              ) : canTick ? (
                                <form action={toggleItem} data-cheer={i.done ? undefined : "poin"} {...geoTag("ws", id, !t.started_at && !i.done)}>
                                  <input type="hidden" name="ws" value={id} />
                                  <input type="hidden" name="task" value={t.id} />
                                  <input type="hidden" name="id" value={i.id} />
                                  {i.done && <input type="hidden" name="done" value="1" />}
                                  <PendingButton className={`flex h-6 w-6 items-center justify-center rounded-md border-2 text-xs ${i.done ? "border-success bg-success text-white" : "border-line bg-white"}`} aria-label={i.done ? "Batal centang" : "Centang"}>
                                    {i.done ? "✓" : ""}
                                  </PendingButton>
                                </form>
                              ) : (
                                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-xs ${i.done ? "border-success bg-success text-white" : "border-line"}`}>{i.done ? "✓" : ""}</span>
                              )}
                              <span className={`min-w-0 flex-1 text-sm ${i.done ? "text-muted" : "text-ink"}`}>
                                <span className={i.done ? "line-through" : ""}>{plainTitle(i.title)}</span>
                                {i.outcome && (
                                  <span className={`mt-0.5 block text-xs font-semibold ${i.outcome === "blocked" ? "text-danger" : "text-heading"}`}>
                                    {POINT[i.outcome].icon} {pointResultText({ do: i.outcome, note: i.outcome_note ?? undefined, date: i.outcome_date ?? undefined })}
                                    {moved && i.outcome_task && (
                                      <Link href={`/tim/${id}/tugas/${i.outcome_task}`} className="ml-1 text-brand">
                                        Buka ›
                                      </Link>
                                    )}
                                  </span>
                                )}
                                {!i.done && !i.outcome && i.carried_from && (
                                  <span className={`mt-0.5 block text-[11px] font-semibold ${(i.carry_count ?? 0) >= CARRY_ALERT ? "text-danger" : "text-muted"}`}>
                                    ↩ sisa dari {tanggalPendek(i.carried_from)}
                                    {(i.carry_count ?? 0) > 1 ? ` · sudah ${i.carry_count}x ditunda` : ""}
                                  </span>
                                )}
                                {(i.assignee_id || i.plan_date || pk) && (
                                  <span className="mt-0.5 flex flex-wrap gap-1 no-underline">
                                    {pk && !i.proof_value && (
                                      <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
                                        {PROOF_KINDS[pk].icon} wajib bukti {PROOF_KINDS[pk].label.toLowerCase()}
                                      </span>
                                    )}
                                    {i.assignee_id && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-heading">👤 {i.assignee_id === me ? "saya" : personName(person(i.assignee_id))}</span>}
                                    {i.plan_date && (
                                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${iLate ? "bg-danger/10 text-danger" : "bg-paper text-heading"}`}>
                                        ⏰ {iLate ? "terlambat · " : ""}
                                        {i.plan_date === today ? "hari ini" : tanggalPendek(i.plan_date)}
                                      </span>
                                    )}
                                  </span>
                                )}
                                {i.proof_value && <ProofView kind={pk} value={i.proof_value} at={i.proof_at} />}
                                {canTick && pk && i.proof_value && sp.bukti !== i.id && (
                                  <Link href={`/tim/${id}/tugas/${t.id}?bukti=${i.id}#poin-${i.id}`} scroll={false} className="mt-0.5 inline-block text-[11px] font-semibold text-brand/80 hover:text-brand">
                                    Ganti bukti
                                  </Link>
                                )}
                              </span>
                              {canAct && collab && !moved && (!i.done || !!pk) && (
                                <Popover label="Atur" title="Atur poin" hint="CC ke orang, deadline & wajib bukti">
                                  <form action={ccItem} className="space-y-2">
                                    <input type="hidden" name="ws" value={id} />
                                    <input type="hidden" name="task" value={t.id} />
                                    <input type="hidden" name="id" value={i.id} />
                                    <label className="block text-xs font-semibold text-heading">
                                      CC ke
                                      <select name="user" defaultValue={i.assignee_id ?? ""} className="input mt-1 h-9 text-sm font-normal">
                                        <option value="">Tanpa CC</option>
                                        {activePeople.map((p) => (
                                          <option key={p.user_id} value={p.user_id}>
                                            {personName(p)}
                                            {p.user_id === me ? " (saya)" : ""}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                    <label className="block text-xs font-semibold text-heading">
                                      Deadline
                                      <input type="date" name="date" defaultValue={i.plan_date ?? ""} className="input mt-1 h-9 text-sm font-normal" />
                                    </label>
                                    <ProofKindSelect defaultValue={i.proof_kind ?? pk} compact />
                                    <p className="text-[11px] text-muted">Orang yang di-CC dapat notifikasi, dan poin ini muncul di halaman Hari ini-nya sampai dicentang. Wajib bukti = poin baru bisa dicentang setelah buktinya diisi.</p>
                                    <PendingButton className="btn-primary w-full py-2 text-sm">Simpan</PendingButton>
                                  </form>
                                </Popover>
                              )}
                              {canAct && (
                                <form action={deleteItem} data-confirm="Yakin hapus poin checklist ini?">
                                  <input type="hidden" name="ws" value={id} />
                                  <input type="hidden" name="task" value={t.id} />
                                  <input type="hidden" name="id" value={i.id} />
                                  <PendingButton className="pt-0.5 text-xs text-muted hover:text-danger" aria-label="Hapus poin">
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </PendingButton>
                                </form>
                              )}
                              {askProof && pk && (
                                <div className="w-full pl-8">
                                  <ItemProofForm starts={!t.started_at && !i.done} ws={id} task={t.id} id={i.id} kind={pk} value={i.proof_value} wsName={ws.name} taskTitle={t.title} label={`${t.title} - ${plainTitle(i.title)}`} />
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                      {canAct && g.head && <ItemForm ws={id} task={t.id} group={g.head.id} label={headText(g.head.title)} />}
                    </div>
                  );
                })}
                {taskItems.length === 0 && <p className="text-sm text-muted">Pecah tugas ini jadi poin-poin kecil. Bisa dikelompokkan dengan judul, mis. Konten (Upload Instagram, Upload TikTok) dan Kebersihan (Menyapu toko).</p>}
              </div>
              {canAct && <ItemForm ws={id} task={t.id} />}
              </ChecklistEditor>
              {canAct && tpls !== null && (
                <ChecklistTemplates
                  ws={id}
                  task={t.id}
                  canSave={taskItems.length > 0}
                  templates={tpls.map((x) => ({ id: x.id, name: x.name, count: checkable((x.data.items ?? []).map((title) => ({ title }))).length, mine: x.owner_id === me }))}
                />
              )}
            </section>
          )}

          {money && (moneyRecords.length > 0 || (moneyActive && (canAct || canAcc) && (t.status === "done" || review))) && (
            <TaskMoneyCard
              ws={id}
              task={t.id}
              bookName={money.book_name}
              ask={money.ask}
              pockets={money.pockets}
              routes={money.routes}
              cats={{ in: moneyCats(money.book_kind, "in"), out: moneyCats(money.book_kind, "out") }}
              records={moneyRecords}
              answered={t.fin_state ?? null}
              canRecord={(canAct || canAcc) && moneyActive && !t.archived}
              finish={false}
              highlight={false}
              names={Object.fromEntries(people.map((p) => [p.user_id, personName(p)]))}
              me={me}
              manage={manage || canAcc}
              boss={moneyBoss}
            />
          )}
          {owner && ws.kind === "company" && t.status === "done" && (!moneyActive || !!t.result_state) && (
            <section id="hasil" className="scroll-mt-24 rounded-2xl border border-gold/50 bg-gold-soft p-5 lg:p-6">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <Sparkles className="h-5 w-5 text-gold" /> Hasil pekerjaan ini menambah tabungan mimpi?
              </h2>
              {t.result_state === "saved" ? (
                <p className="mt-1 text-sm text-ink">✓ {rupiah(Number(t.result_amount ?? 0))} sudah ditabung untuk mimpi Anda.</p>
              ) : t.result_state === "skipped" ? (
                <p className="mt-1 text-sm text-muted">Dicatat tanpa tabungan.</p>
              ) : (
                <>
                  <p className="mt-1 mb-3 text-sm text-ink">Misalnya hasil penjualan atau bonus dari pekerjaan ini. Opsional, dan hanya Anda yang melihat.</p>
                  <ResultForm ws={id} task={t.id} dreamId={ws.dream_id ?? null} pockets={pockets.map((p) => ({ id: p.id, name: p.name, wallet: p.wallet }))} dreams={dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, name: d.title }))} />
                </>
              )}
            </section>
          )}

          <section className="card p-5 lg:p-6">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <MessageCircle className="h-5 w-5 text-brand" /> Komentar ({list.length})
            </h2>
            <ul className="mt-3 space-y-3">
              {list.map((c) => {
                const own = c.user_id === me;
                return (
                  <li key={c.id} className={`flex ${own ? "justify-end" : ""}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${own ? "bg-brand text-white" : "bg-paper text-ink"}`}>
                      <p className={`text-[11px] font-semibold ${own ? "text-gold" : "text-muted"}`}>
                        {own ? "Saya" : personName(person(c.user_id))} · {waktu(c.created_at)}
                      </p>
                      <p className="mt-0.5 whitespace-pre-line">
                        {c.body.split(/(@[\p{L}0-9_.]+)/u).map((part, k) => (part.startsWith("@") ? <b key={k}>{part}</b> : part))}
                      </p>
                      {(own || manage) && (
                        <form action={deleteComment} data-confirm="Yakin hapus komentar ini?" className="mt-1 text-right">
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="ws" value={id} />
                          <input type="hidden" name="task" value={t.id} />
                          <PendingButton className={`text-[11px] ${own ? "text-white/70" : "text-muted"} hover:underline`}>Hapus</PendingButton>
                        </form>
                      )}
                    </div>
                  </li>
                );
              })}
              {list.length === 0 && <li className="text-sm text-muted">Belum ada komentar. Tanyakan hal yang belum jelas, atau kabarkan progres di sini.</li>}
            </ul>
            <div className="mt-4">
              <CommentForm ws={id} task={t.id} mentions={mentions} />
            </div>
          </section>
        </div>

        {manage && (
          <aside className="space-y-5 lg:col-span-2">
            <details className="card group p-0">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
                <Pencil className="h-4 w-4 shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-heading">Ubah tugas</span>
                  <span className="block text-xs text-muted">Judul, petugas, jadwal & deadline. Ketuk untuk membuka.</span>
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <div className="border-t border-line px-5 pb-5 pt-4">
              <EditTaskForm
                ws={id}
                task={t}
                people={people.map((p) => ({ id: p.user_id, name: p.user_id === me ? `${personName(p)} (saya)` : personName(p), pending: p.status === "invited" }))}
                sections={sections?.map((x) => ({ id: x.id, name: x.name })) ?? null}
                goals={goals.filter((g) => g.status === "active").map((g) => ({ id: g.id, name: g.title }))}
                level={L}
                collab={collab}
                repeatReady={repeats !== null}
                acc={accTask}
              />
              {owner || !t.delete_requested_by ? (
                <div className="mt-5 border-t border-line pt-4">
                  <DeleteTaskButton ws={id} id={t.id} owner={owner} />
                </div>
              ) : (
                <div className="mt-5 rounded-2xl bg-paper p-3 text-sm">
                  <p className="text-muted">⏳ Menunggu izin pemilik untuk menghapus tugas ini.</p>
                  {t.delete_requested_by === me && (
                    <form action={decideDelete} className="mt-2">
                      <input type="hidden" name="ws" value={id} />
                      <input type="hidden" name="id" value={t.id} />
                      <PendingButton className="text-xs font-semibold text-brand">Batalkan permintaan</PendingButton>
                    </form>
                  )}
                </div>
              )}
              </div>
            </details>
          </aside>
        )}
      </div>
    </>
  );
}
