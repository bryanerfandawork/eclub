import { Info } from "@/components/info";
import Link from "next/link";
import { moneyOn } from "@/lib/ws-money";
import { countMyMoneyTodo, getWsMoney } from "@/lib/ws-money-server";
import { notFound } from "next/navigation";
import { Archive, ArrowLeft, FileDown, CheckCircle2, Circle, Link2, LogOut, Settings2, Sparkles, Target, Trash2, UserMinus } from "lucide-react";
import { archiveFinished, archiveTask, archiveWorkspace, decideDelete, deleteSection, moveSection, removeMember, renameSection, resetInviteLink, setAutoArchive, setTimerAlert, setWorkMode, setMemberRole, updateGoal } from "@/app/actions/team";
import { getMyRunning, getWsLogs } from "@/lib/worktime-server";
import { warm } from "@/lib/warm";
import { RunningBar } from "@/components/team/work-timer";
import { WsShiftStrip } from "@/components/shift/shift-card";
import { getWsShifts } from "@/lib/shift-server";
import { attendance, clock, fmtDur, fmtDurShort, secondsByUser } from "@/lib/worktime";
import { ProgressBar } from "@/components/ui";
import { PendingButton } from "@/components/pending-button";
import { ShareRef } from "@/components/share-ref";
import { TaskRow } from "@/components/team/task-row";
import { NeedsAction } from "@/components/team/needs-action";
import { TeamCalendar } from "@/components/team/calendar";
import { AddTaskForm, GoalForm, InviteForm, SectionForm, WorkspaceSettingsForm } from "@/components/team/forms";
import { getMessages, levelName, boardCol, onTask, usesTaskTimer, waitingFix, whoLabel } from "@/lib/team";
import { hasDream, levelEx, presetOf, taskEx } from "@/lib/activity";
import { MessageForm } from "@/components/team/forms";
import { ActivityTemplates } from "@/components/team/templates";
import { RepeatCard } from "@/components/team/repeat-card";
import { getTemplates } from "@/lib/team";
import { deleteMessage, setTaskStatus } from "@/app/actions/team";
import { ROLE_LABEL, accPerTask, getCreateAllowance, wsIcon, wsKindLabel, byPriority, canManage, getWorkspace, isLate, jktDay, personName, type TeamTask } from "@/lib/team";
import { getDreams } from "@/lib/data";
import { SITE } from "@/lib/share";
import { rupiah, tanggalPendek, todayJakarta, waktuWib } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { WsFinanceLink } from "@/components/finance/ws-finance-link";
import { WsManagedCard } from "@/components/finance/ws-managed-card";
import { WsMoneyCard } from "@/components/finance/ws-money-card";
import { WsProductionCard } from "@/components/biz/ws-production-card";
import { getWsProductions } from "@/lib/biz-connect-server";
import { ProjectMoney } from "@/components/team/project-money";
import { DealChip } from "@/components/team/deal-chip";
import { getChildren, getParentChoices, getParentInfo } from "@/lib/team-induk";
import { ChildrenPanel, ParentBadge, ParentCard } from "@/components/team/induk";
import { attachGoal } from "@/app/actions/team-induk";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getMyWorkspaces } from "@/lib/team";
import { accReady, getAccQueue, getLateQueue } from "@/lib/team";
import { getFeatures } from "@/lib/plans";
import { AccSettingsForm } from "@/components/team/acc";
import { AccQueue } from "@/components/team/acc-queue";
import { FollowupList } from "@/components/team/followup";
import { NoticeBoard } from "@/components/team/notice-board";
import { getNoticeBoard } from "@/lib/notice-server";
import { aiConfigured } from "@/lib/ai";
import { getWsFollowups } from "@/lib/followup-server";
import { followupLate } from "@/lib/followup";
import { UnfinishedQueue } from "@/components/team/unfinished";
import { getUnfinishedQueue } from "@/lib/unfinished-server";
import { LateQueue } from "@/components/team/late-queue";
import { agendaReady, dayLabel, getAgendaAllowance, getMyAgenda, isPast, timeRange } from "@/lib/agenda";
import { canWriteMeeting, getChildMeetStats, listMeetings, meetingPlanOk, meetingsReady } from "@/lib/meeting";
import { MeetingList } from "@/components/meeting/meeting-list";
import { setMeetWriter } from "@/app/actions/meeting";
import { SoloActivity } from "@/components/team/solo-activity";

import { GeoSettings } from "@/components/geo/settings";
import { geoTag } from "@/lib/work-geo";
import { getGeoRule } from "@/lib/work-geo-server";

export const metadata = { title: "Aktivitas" };

const TABS = [
  ["anggota", "Anggota"],
  ["tugas", "Tugas"],
  ["rapat", "Rapat"],
  ["diskusi", "Diskusi"],
  ["progres", "Progres"],
  ["bawah", "Tim di bawah"],
  ["keuangan", "Keuangan"],
  ["pengaturan", "Pengaturan"],
] as const;
type Tab = (typeof TABS)[number][0];

/** Senin minggu ini & tanggal 1 bulan ini (WIB). */
function periodStart(today: string, p: string) {
  if (p === "bulan") return today.slice(0, 8) + "01";
  if (p === "semua") return "0000-01-01";
  const d = new Date(today + "T00:00:00Z");
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86_400_000).toISOString().slice(0, 10);
}

export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; lihat?: string; baru?: string; gabung?: string; p?: string; v?: string; cal?: string; d?: string; q?: string; n?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = await getWorkspace(id);
  if (!data) notFound();
  const { ws, people, role, me, tasks, comments, sections, goals, items, collab, repeats } = data;
  // Aktivitas sendiri (SQL 074): halaman ringan, tanpa tab tim.
  if (ws.solo) return <SoloActivity ws={ws} owner={role === "owner"} />;
  const today = todayJakarta();
  const agendaTo = new Date(Date.parse(`${today}T00:00:00+07:00`) + 61 * 86_400_000).toISOString();
  // Kecepatan (28 Des): semua data di bawah mulai diambil bersamaan di sini, dulu 15 kali bergantian.
  // Data baru yang selalu dipakai halaman ini: tambahkan juga di daftar ini (fungsinya harus dibungkus cache()).
  warm(
    () => getParentInfo(id),
    () => meetingsReady(),
    () => canWriteMeeting(id),
    () => getMyRunning(),
    () => getAccQueue(),
    () => getLateQueue(),
    () => getUnfinishedQueue(),
    () => agendaReady(),
    () => getAgendaAllowance(),
    () => getMyAgenda(new Date(`${today}T00:00:00+07:00`).toISOString(), agendaTo, id),
    () => getWsProductions(id),
  );
  if (role === "owner") warm(() => getDreams(), () => getCreateAllowance());
  if (!ws.archived) warm(() => getWsMoney(id), () => countMyMoneyTodo(id, me));
  if (!sp.tab || sp.tab === "tugas") {
    warm(() => getWsShifts(id), () => getWsFollowups(id));
    if (canManage(role) && !ws.archived) warm(() => getTemplates(id, "activity"), () => getTemplates(id, "checklist"));
  }
  const L = levelName(ws);
  const board = sp.v === "papan";
  const calendar = sp.v === "kalender";
  const tomorrow = todayJakarta(1);
  const manage = canManage(role);
  const owner = role === "owner";
  // Jam kerja (SQL 137): hanya mode "per tugas" memakai Mulai kerjakan + timer.
  const workMode = ws.work_mode ?? "task";
  const timerOn = usesTaskTimer(ws);
  const others = people.filter((p) => p.user_id !== me);
  // Aktivitas Induk (SQL 059): induk dari aktivitas ini & tim di bawahnya (undefined/null = belum aktif).
  // Papan pengumuman (SQL 123) dimuat bersamaan.
  const [parentInfo, kids, papan] = await Promise.all([getParentInfo(id), manage ? getChildren(id) : Promise.resolve(null), getNoticeBoard(id, manage)]);
  const kidsPending = owner ? (kids?.children.filter((c) => c.status === "pending").length ?? 0) : 0;
  const showBawah = !!kids && (owner || kids.children.length > 0);
  // Catatan rapat (SQL 072): tab Rapat muncul setelah SQL dijalankan.
  const [meetOn, meetWrite] = await Promise.all([meetingsReady(), canWriteMeeting(id)]);
  const writers = new Set((ws as { meet_writers?: string[] }).meet_writers ?? []);
  const allowed = TABS.filter(([k]) => (k !== "pengaturan" || owner) && (k !== "keuangan" || (owner && ws.kind === "project")) && (k !== "bawah" || showBawah) && (k !== "rapat" || meetOn)).map(([k]) => k as Tab);
  const tab: Tab = allowed.includes(sp.tab as Tab) ? (sp.tab as Tab) : manage && others.length === 0 ? "anggota" : "tugas";
  const view = sp.lihat === "saya" ? "saya" : sp.lihat === "arsip" ? "arsip" : "semua";
  const active = people.filter((p) => p.status === "active");
  const invited = people.filter((p) => p.status === "invited");
  const nameOf = (uid: string | null) => (uid ? personName(people.find((p) => p.user_id === uid)) : "Belum ditentukan");
  const secName = (sid?: string | null) => sections?.find((s) => s.id === sid)?.name;
  const live = tasks.filter((t) => !t.archived);
  // Arsip (SQL 076): terbaru di atas, 100 dulu supaya ringan.
  const archived = tasks.filter((t) => t.archived).sort((a, b) => (b.archived_at ?? b.done_at ?? b.updated_at).localeCompare(a.archived_at ?? a.done_at ?? a.updated_at));
  const canSort = manage && !ws.archived && view !== "saya" && (sections?.length ?? 0) > 1;
  const archShow = Math.min(2000, Math.max(100, Number(sp.n) || 100));
  // Timer kerja (SQL 076): timer saya yang sedang berjalan.
  const [running, wsShifts] = await Promise.all([getMyRunning(), tab === "tugas" ? getWsShifts(id) : Promise.resolve([])]);
  const late = live.filter((t) => isLate(t, today)).sort(byPriority);
  // Permintaan izin hapus dari Pengelola (SQL 052).
  const delReq = owner
    ? [
        ...tasks.filter((t) => t.delete_requested_by).map((t) => ({ kind: "task", id: t.id, label: `Tugas: ${t.title}`, by: t.delete_requested_by ?? null })),
        ...(sections ?? []).filter((x) => x.delete_requested_by).map((x) => ({ kind: "section", id: x.id, label: `${L}: ${x.name}`, by: x.delete_requested_by ?? null })),
        ...goals.filter((g) => g.delete_requested_by).map((g) => ({ kind: "goal", id: g.id, label: `Target: ${g.title}`, by: g.delete_requested_by ?? null })),
      ]
    : [];
  const ownerDreams = owner ? (await getDreams()).filter((d) => d.status === "active") : [];
  // Lokasi kerja (SQL 182): hanya untuk layar pengaturan pemilik. null = SQL belum dijalankan.
  const [geo, geoLimit, geoAcc] = owner && tab === "pengaturan" && !ws.archived ? await Promise.all([getGeoRule("ws", id), getLimit("work_geo"), getAccount()]) : [null, 0, null];
  const geoPaid = geoLimit !== 0 || (!!geoAcc && isAdmin(geoAcc.role));
  const ownerPlus = owner ? (await getCreateAllowance()).plus : true;
  // ACC atasan (SQL 066): antrean milik saya di aktivitas ini + pengaturan untuk pemilik.
  // Laporan uang (SQL 122): tautan muncul bila buku keuangan terhubung.
  const [moneyLink, moneyTodo] = ws.archived ? [false, 0] : await Promise.all([getWsMoney(id).then(moneyOn), countMyMoneyTodo(id, me)]);
  const accQ = (await getAccQueue()).filter((q) => q.ws === id);
  const lateQ = (await getLateQueue()).filter((q) => q.ws === id);
  // Laporan belum selesai (SQL 124); yang sudah diputuskan lewat kartu rutin tidak diulang.
  const unQ = (await getUnfinishedQueue()).filter((q) => q.ws === id && !lateQ.some((l) => l.id === q.task));
  // Satu tugas cukup muncul sekali: yang sudah ada di Perlu ACC / rutin belum lengkap tidak diulang di daftar terlambat.
  const queued = new Set([...[...accQ, ...lateQ].map((q) => q.id), ...unQ.map((q) => q.task)]);
  const accOn = tab === "pengaturan" && owner ? await accReady() : false;
  const accTask = await accPerTask(ws, role);
  const accAllowed = ownerPlus || ((await getFeatures()).find((x) => x.key === "ws_approval")?.free_limit ?? 0) !== 0;
  const [agReady, agAllow, wsAgenda, wsProd] = await Promise.all([agendaReady(), getAgendaAllowance(), getMyAgenda(new Date(`${today}T00:00:00+07:00`).toISOString(), agendaTo, id), getWsProductions(id)]);
  const agNext = wsAgenda.filter((a) => !isPast(a));
  const dreamTitle = ws.dream_id ? ownerDreams.find((d) => d.id === ws.dream_id)?.title : undefined;

  // Langkah awal untuk pemilik: undang anggota → buat poin → isi pekerjaan.
  const setup = [
    { done: others.length > 0, label: "Undang anggota", href: `/tim/${id}?tab=anggota` },
    { done: (sections?.length ?? 0) > 0, label: ws.kind === "project" ? "Buat tahapan (milestone)" : `Buat ${L.toLowerCase()}`, href: `/tim/${id}?tab=tugas#tahapan`, hide: sections === null },
    { done: tasks.length > 0, label: "Isi tugas + deadline", href: `/tim/${id}?tab=tugas` },
  ].filter((s) => !s.hide);
  const setupLeft = manage && setup.some((s) => !s.done);

  let cap = 0;
  if (tab === "anggota") {
    const supabase = await createClient();
    const { data: c } = await supabase.rpc("ws_member_cap", { p_ws: id });
    cap = Number(c ?? 0);
  }
  const inviteUrl = `${SITE}/gabung/${ws.invite_code}`;
  const pickPeople = people.map((p) => ({ id: p.user_id, u: p.username, name: personName(p), pending: p.status === "invited" }));
  const sectionOpts = sections?.map((s) => ({ id: s.id, name: s.name })) ?? null;
  const goalOpts = goals.filter((g) => g.status === "active").map((g) => ({ id: g.id, name: g.title }));
  // Tindak lanjut (SQL 120): yang belum beres di aktivitas ini, punya saya paling atas.
  const fus = tab === "tugas" ? (await getWsFollowups(id)).sort((a, b) => Number(b.assignee_id === me) - Number(a.assignee_id === me)) : [];
  const fuMine = fus.filter((x) => x.assignee_id === me).length;
  const fuLate = fus.filter((x) => followupLate(x, today)).length;
  const actTpls = tab === "tugas" && manage && !ws.archived ? await getTemplates(id, "activity") : null;
  // Tugas Rutin (SQL 054): template checklist untuk diisi otomatis tiap kali.
  const checkTpls =
    tab === "tugas" && manage && !ws.archived && repeats !== null
      ? ((await getTemplates(id, "checklist")) ?? []).map((x) => ({ id: x.id, name: x.name, items: x.data.items ?? [] }))
      : undefined;
  const row = (t: TeamTask, withSection = false) => (
    <TaskRow key={t.id} t={t} today={today} canAct={manage || onTask(t, me)} who={whoLabel(t, nameOf)} comments={comments[t.id] ?? 0} section={withSection ? secName(t.section_id) : undefined} items={items[t.id]} start={timerOn && !t.archived && onTask(t, me)} running={running?.task_id} />
  );

  return (
    <>
      <Link href="/tim" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Semua aktivitas
      </Link>
      <div className="mb-5">
        <p className="eyebrow">
          {wsIcon(ws)} {wsKindLabel(ws)} · {ROLE_LABEL[role]}
          {ws.kind !== "company" && ws.end_date ? ` · selesai ${tanggalPendek(ws.end_date)}` : ""}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-heading lg:text-3xl">{ws.name}</h1>
        {ws.description && <p className="mt-1 max-w-2xl text-sm text-muted">{ws.description}</p>}
        {owner && hasDream(ws.kind) && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-heading">
            <Sparkles className="h-3.5 w-3.5 text-gold" />
            {dreamTitle ? `Mendukung mimpi: ${dreamTitle}` : <Link href={`/tim/${id}?tab=pengaturan`}>Kaitkan ke mimpi Anda (opsional) ›</Link>}
          </p>
        )}
        <ParentBadge info={parentInfo} />
        <WsFinanceLink ws={id} kind={ws.kind} owner={owner} />
        {owner && ws.kind === "project" && <DealChip ws={id} />}
        {ws.archived && <p className="mt-2 ml-2 inline-block rounded-full bg-paper px-3 py-1 text-xs font-semibold text-muted">Diarsipkan</p>}
      </div>

      {!ws.archived && (
        <NoticeBoard
          ws={id}
          mode={papan.mode}
          list={papan.list}
          manage={manage}
          owner={owner}
          people={active.filter((p) => p.user_id !== me).map((p) => ({ id: p.user_id, name: personName(p) }))}
          below={!!kids?.allowed && kids.children.some((c) => c.status === "active" && !c.archived)}
          ai={aiConfigured()}
          today={today}
        />
      )}

      {agReady && !ws.archived && (agNext.length > 0 || agAllow.left !== 0) && (
        <section className="mb-5 flex items-center gap-3 overflow-x-auto rounded-2xl border border-line bg-card px-4 py-3 text-sm">
          <span className="shrink-0 font-bold text-heading">🗓️ Acara</span>
          {agNext.length === 0 ? (
            <span className="min-w-0 flex-1 truncate text-muted">Belum ada acara (rapat, kunjungan, pelatihan)</span>
          ) : (
            <span className="flex min-w-0 flex-1 gap-2">
              {agNext.slice(0, 3).map((a) => (
                <Link key={a.id} href={`/tim/acara/${a.id}`} className="shrink-0 rounded-xl bg-paper px-3 py-1.5 hover:bg-gold-soft">
                  <b className="block max-w-[11rem] truncate text-heading">{a.title}</b>
                  <span className="text-[11px] text-muted">
                    {dayLabel(a.starts_at)} · {timeRange(a).replace(" WIB", "")}
                  </span>
                </Link>
              ))}
            </span>
          )}
          {agAllow.left !== 0 && (
            <Link href={`/tim/acara?ws=${id}#baru`} className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-brand hover:border-gold">
              + Acara
            </Link>
          )}
        </section>
      )}

      {!ws.archived && <WsProductionCard wsId={id} list={wsProd.list} shops={wsProd.shops} manage={manage} people={active.map((p) => ({ user_id: p.user_id, name: nameOf(p.user_id) }))} />}

      {sp.gabung === "1" && (
        <p className="mb-5 rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">
          🎉 Anda sudah bergabung. Tugas untuk Anda akan muncul otomatis di <Link href="/today" className="font-semibold text-brand">halaman Hari ini</Link>.
        </p>
      )}

      {delReq.length > 0 && (
        <section className="mb-5 rounded-2xl border border-danger/40 bg-danger/5 p-4">
          <p className="text-sm font-bold text-heading">🗑️ {delReq.length} permintaan izin hapus</p>
          <ul className="mt-2 divide-y divide-danger/10 text-sm">
            {delReq.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  {r.kind === "task" ? (
                    <Link href={`/tim/${id}/tugas/${r.id}`} className="font-semibold text-brand">
                      {r.label} ›
                    </Link>
                  ) : (
                    <b className="text-heading">{r.label}</b>
                  )}
                  <span className="block text-xs text-muted">diminta {nameOf(r.by)}</span>
                </span>
                {(["1", "0"] as const).map((ok) => (
                  <form key={ok} action={decideDelete}>
                    <input type="hidden" name="kind" value={r.kind} />
                    <input type="hidden" name="ws" value={id} />
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="ok" value={ok} />
                    <PendingButton className={ok === "1" ? "rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white" : "rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-heading"}>{ok === "1" ? "Setujui, hapus" : "Tolak"}</PendingButton>
                  </form>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
      {accQ.length > 0 && (
        <div className="mb-5">
          <AccQueue items={accQ} />
        </div>
      )}
      {lateQ.length > 0 && (
        <div className="mb-5">
          <LateQueue items={lateQ} today={todayJakarta()} />
        </div>
      )}
      {unQ.length > 0 && (
        <div className="mb-5">
          <UnfinishedQueue items={unQ} />
        </div>
      )}
      {moneyLink && (
        <Link href={`/tim/${id}/uang`} className={`mb-5 flex items-center gap-3 rounded-2xl border p-4 ${moneyTodo > 0 ? "border-gold bg-gold-soft/60" : "border-line bg-white"}`}>
          <span className="text-2xl">💰</span>
          <span className="min-w-0 flex-1">
            <b className="block text-sm text-heading">Laporan uang</b>
            <span className="block text-xs text-muted">{moneyTodo > 0 ? `${moneyTodo} item perlu Anda cek: ada revisi atau permintaan pembatalan` : "Lapor uang masuk dan keluar hari ini"}</span>
          </span>
          <span className="text-sm font-semibold text-brand">Buka ›</span>
        </Link>
      )}
      {setupLeft && (
        <section className="mb-5 rounded-2xl border border-gold/50 bg-gold-soft/60 p-4">
          <p className="text-sm font-bold text-heading">{sp.baru === "1" ? "🎉 Aktivitas dibuat. Siapkan dalam 3 langkah:" : "Langkah awal aktivitas"}</p>
          <ol className="mt-2 grid gap-1.5 sm:grid-cols-3">
            {setup.map((s, i) => (
              <li key={s.label}>
                <Link href={s.href} className={`flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm ${s.done ? "text-muted line-through" : "font-semibold text-heading hover:text-brand"}`}>
                  {s.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <Circle className="h-4 w-4 shrink-0 text-line" />}
                  {i + 1}. {s.label}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <nav className="mb-5 flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-soft">
        {allowed.map((k) => (
          <Link key={k} href={`/tim/${id}?tab=${k}`} className={`flex-1 rounded-xl px-3 py-2 text-center text-sm font-semibold whitespace-nowrap ${tab === k ? "bg-brand text-white" : "text-muted hover:text-heading"}`}>
            {TABS.find(([x]) => x === k)?.[1]}
            {k === "anggota" ? ` (${people.length})` : ""}
            {k === "bawah" && kidsPending > 0 ? <span className={`ml-1 rounded-full px-1.5 text-[11px] ${tab === k ? "bg-white text-brand" : "bg-gold text-heading"}`}>{kidsPending}</span> : null}
            {k === "progres" && manage && late.length > 0 ? <span className={`ml-1 rounded-full px-1.5 text-[11px] ${tab === k ? "bg-white text-danger" : "bg-danger text-white"}`}>{late.length}</span> : null}
          </Link>
        ))}
      </nav>

      {tab === "anggota" && (
        <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
          <section className="card p-5 lg:col-span-3 lg:p-6">
            <h2 className="font-bold text-heading">
              Anggota ({active.length}
              {invited.length ? ` + ${invited.length} menunggu` : ""})
            </h2>
            <ul className="mt-2 divide-y divide-line">
              {[...active, ...invited].map((p) => {
                const canRole = owner && p.role !== "owner" && p.status === "active" && (p.role === "admin" || p.plus !== false);
                const canRemove = p.role !== "owner" && p.user_id !== me && (owner || (role === "admin" && p.role === "member"));
                // Penulis catatan rapat (SQL 072): anggota Plus yang ditunjuk pemilik/Pengelola.
                const canWriter = meetOn && manage && !ws.archived && p.role === "member" && p.status === "active" && (p.plus !== false || writers.has(p.user_id));
                const initials = (personName(p).replace(/[^\p{L}\p{N}]/gu, "") || "?").slice(0, 2).toUpperCase();
                return (
                <li key={p.user_id} className="flex items-start gap-3 py-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${p.status === "invited" ? "border border-dashed border-line text-muted" : "bg-gold-soft text-heading"}`}>{initials}</span>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-bold break-words text-heading">
                      {personName(p)} {p.user_id === me && <span className="font-normal text-muted">(saya)</span>}
                    </p>
                    <p className="text-xs break-words text-muted">
                      {p.username ? `@${p.username} · ` : ""}
                      {p.status === "invited" ? (
                        <span className="text-gold">Menunggu diterima · sudah bisa diberi tugas</span>
                      ) : p.role === "admin" && p.plus === false ? (
                        <span className="text-gold">Pengelola · butuh Plus pemilik, sementara seperti anggota</span>
                      ) : (
                        ROLE_LABEL[p.role]
                      )}
                    </p>
                    {owner && p.role === "member" && p.status === "active" && p.plus === false && <p className="mt-0.5 text-[11px] text-muted">Bisa dijadikan Pengelola bila Anda berlangganan Plus.</p>}
                    {meetOn && p.role === "member" && writers.has(p.user_id) && <p className="mt-0.5 text-[11px] font-semibold text-brand">📝 Penulis catatan rapat</p>}
                    {(canRole || canRemove || canWriter) && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {canWriter && (
                          <form action={setMeetWriter}>
                            <input type="hidden" name="ws" value={id} />
                            <input type="hidden" name="user" value={p.user_id} />
                            <input type="hidden" name="on" value={writers.has(p.user_id) ? "0" : "1"} />
                            <PendingButton className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading hover:border-gold" title="Anggota Plus yang ditunjuk boleh menulis catatan rapat">
                              {writers.has(p.user_id) ? "Cabut izin tulis rapat" : "📝 Izinkan tulis catatan rapat"}
                            </PendingButton>
                          </form>
                        )}
                        {canRole && (
                          <form action={setMemberRole}>
                            <input type="hidden" name="ws" value={id} />
                            <input type="hidden" name="user" value={p.user_id} />
                            <input type="hidden" name="role" value={p.role === "admin" ? "member" : "admin"} />
                            <PendingButton className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading hover:border-gold">{p.role === "admin" ? "Jadikan anggota" : "Jadikan Pengelola"}</PendingButton>
                          </form>
                        )}
                        {canRemove && (
                          <form action={removeMember} data-confirm={p.status === "invited" ? "Batalkan undangan ini?" : "Yakin keluarkan anggota ini dari aktivitas?"} data-confirm-ok={p.status === "invited" ? "Ya, batalkan" : "Ya, keluarkan"}>
                            <input type="hidden" name="ws" value={id} />
                            <input type="hidden" name="user" value={p.user_id} />
                            <PendingButton className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-danger hover:text-danger" title={p.status === "invited" ? "Batalkan undangan" : "Keluarkan"}>
                              <UserMinus className="h-3.5 w-3.5" /> {p.status === "invited" ? "Batalkan undangan" : "Keluarkan"}
                            </PendingButton>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                </li>
                );
              })}
            </ul>
            <details className="mt-3 text-xs text-muted">
              <summary className="cursor-pointer text-sm font-semibold text-brand">Apa beda Pemilik, Pengelola, dan Anggota?</summary>
              <p className="mt-2">
              <b>Pemilik</b> mengatur semuanya. <b>Pengelola</b> (diangkat pemilik, boleh akun gratis, misal asisten Anda) boleh menambah & mengubah tugas, tahapan, target, dan mengundang. Menghapus tugas, tahapan, atau target perlu persetujuan pemilik. <b>Anggota</b> mengerjakan tugas, berkomentar, dan membaca catatan rapat. Anggota Plus bisa diberi izin <b>menulis catatan rapat</b>.
              </p>
            </details>
            {manage && others.length > 0 && (
              <Link href={`/tim/${id}?tab=tugas`} className="btn-primary mt-4">
                Lanjut bagi tugas ›
              </Link>
            )}
            {!owner && (
              <form action={removeMember} data-confirm="Yakin keluar dari aktivitas ini?" data-confirm-ok="Ya, keluar" className="mt-4">
                <input type="hidden" name="ws" value={id} />
                <input type="hidden" name="user" value={me} />
                <PendingButton className="btn-ghost text-sm text-danger">
                  <LogOut className="h-4 w-4" /> Keluar dari aktivitas ini
                </PendingButton>
              </form>
            )}
          </section>
          {manage && !ws.archived && (
            <aside className="space-y-5 lg:col-span-2">
              <section className="card p-5">
                <h2 className="font-bold text-heading">Undang lewat username<Info>Untuk yang sudah punya akun EClub (username ada di menu Profile). Namanya langsung muncul di daftar dan sudah bisa diberi tugas sambil menunggu ia menerima.</Info></h2>
                <InviteForm ws={id} />
                <p className="mt-3 text-xs text-muted">
                  Terpakai {people.filter((p) => p.role !== "owner").length} dari {cap} anggota.{" "}
                  {cap < 15 && (
                    <Link href="/paket" className="font-semibold text-brand">
                      Plus tahunan: sampai 15 ›
                    </Link>
                  )}
                </p>
              </section>
              <section className="card p-5">
                <h2 className="flex items-center gap-2 font-bold text-heading">
                  <Link2 className="h-5 w-5 text-brand" /> Link undangan<Info>Kirim lewat WhatsApp. Yang belum punya akun bisa daftar gratis lalu langsung bergabung.</Info></h2>
                <p className="mt-2 truncate rounded-xl bg-paper px-3 py-2 font-mono text-xs text-heading">{inviteUrl}</p>
                <ShareRef url={inviteUrl} text={`Halo! Yuk gabung ke *${ws.name}* di EClub. Tugas kita nanti muncul langsung di HP masing-masing. Klik link ini:`} />
                {owner && (
                  <form action={resetInviteLink} className="mt-3">
                    <input type="hidden" name="id" value={id} />
                    <PendingButton className="text-xs font-semibold text-muted hover:text-danger">Buat link baru (link lama tidak berlaku)</PendingButton>
                  </form>
                )}
              </section>
            </aside>
          )}
        </div>
      )}

      {fus.length > 0 && (
        <details id="tindak-lanjut" open={fuMine > 0 || fuLate > 0} className="card mb-4 scroll-mt-24 p-4">
          <summary className="cursor-pointer text-sm font-bold text-heading">
            📌 Tindak lanjut belum beres ({fus.length})
            <span className={`ml-1 text-xs font-semibold ${fuLate ? "text-danger" : "text-muted"}`}>{[fuMine > 0 && `${fuMine} untuk Anda`, fuLate > 0 && `${fuLate} terlambat`].filter(Boolean).join(" · ")}</span>
          </summary>
          <div className="mt-3">
            <FollowupList items={fus} today={today} me={me} people={active.map((p) => ({ id: p.user_id, name: personName(p) }))} names={Object.fromEntries(people.map((p) => [p.user_id, personName(p)]))} manage={manage} from />
          </div>
        </details>
      )}

      {tab === "tugas" && sections !== null && (
        <div className="mb-4 inline-flex rounded-xl bg-white p-1 text-sm shadow-soft">
          <Link href={`/tim/${id}?tab=tugas`} className={`rounded-lg px-3 py-1.5 font-semibold ${!board && !calendar ? "bg-heading text-white" : "text-muted"}`}>
            ☰ Daftar per {L.toLowerCase()}
          </Link>
          <Link href={`/tim/${id}?tab=tugas&v=papan`} className={`rounded-lg px-3 py-1.5 font-semibold ${board ? "bg-heading text-white" : "text-muted"}`}>
            ▦ Papan
          </Link>
          <Link href={`/tim/${id}?tab=tugas&v=kalender`} className={`rounded-lg px-3 py-1.5 font-semibold ${calendar ? "bg-heading text-white" : "text-muted"}`}>
            📅 Kalender
          </Link>
        </div>
      )}

      {tab === "tugas" && <WsShiftStrip list={wsShifts} />}
      {tab === "tugas" && running && <RunningBar r={running} back={`/tim/${id}?tab=tugas`} />}
      {tab === "tugas" && board && sections !== null && <Board />}
      {tab === "tugas" && calendar && sections !== null && (
        <TeamCalendar ws={id} tasks={tasks} today={today} me={me} mode={sp.cal} at={sp.d} mineOnly={view === "saya"} nameOf={(t) => whoLabel(t, nameOf)} />
      )}

      {tab === "diskusi" && <Discussion />}
      {tab === "rapat" && <Meetings />}
      {tab === "keuangan" && (
        <ProjectMoney
          ws={id}
          name={ws.name}
          ownerName={personName(people.find((p) => p.user_id === me))}
          allDone={live.length > 0 && live.every((t) => t.status !== "open")}
          openTasks={live.filter((t) => t.status === "open").length}
        />
      )}

      {tab === "tugas" && !((board || calendar) && sections !== null) && (
        <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
          <div className="space-y-5 lg:col-span-3">
            <div className="flex flex-wrap gap-2 text-sm">
              {(
                [
                  ["semua", "Semua"],
                  ["saya", "Tugas saya"],
                  ["arsip", "Arsip"],
                ] as const
              ).map(([k, l]) => (
                <Link key={k} href={`/tim/${id}?tab=tugas${k === "semua" ? "" : `&lihat=${k}`}`} className={`rounded-full px-3 py-1.5 font-semibold ${view === k ? "bg-heading text-white" : "border border-line bg-white text-muted"}`}>
                  {l}
                </Link>
              ))}
            </div>

            {manage && !ws.archived && view !== "arsip" && sections === null && (
              <section className="card p-5 lg:p-6">
                <h2 className="mb-1 font-bold text-heading">Bagi tugas</h2>
                <AddTaskForm ws={id} me={me} today={today} people={pickPeople} sections={null} goals={goalOpts} collab={collab} templates={checkTpls} acc={accTask} />
              </section>
            )}

            {view === "arsip" ? (
              <section className="card p-5 lg:p-6">
                <h2 className="font-bold text-heading">Arsip ({archived.length}{archived.length >= 600 ? "+" : ""})<Info>{ws.auto_archive === "off"
                    ? "Arsip otomatis dimatikan. Arsipkan manual tugas yang sudah selesai."
                    : ws.auto_archive === "now"
                      ? "Tugas yang selesai (dan sudah di-ACC bila perlu ACC) langsung pindah ke sini."
                      : "Tugas yang selesai (dan sudah di-ACC bila perlu ACC), dibatalkan, atau terlewat pindah ke sini sendiri keesokan harinya."}{" "}
                  Tidak terhapus: tetap dihitung di Progres dan ikut di <Link href={`/tim/${id}/laporan`} className="font-semibold text-brand">Laporan siap unduh ›</Link>{" "}
                  File bukti (foto, video, dokumen) dihapus 30 hari setelah diarsip:{" "}
                  <Link href={`/bukti?ws=${id}`} className="font-semibold text-brand">Backup bukti ke Drive saya ›</Link>
                  {owner && (
                    <>
                      {" "}
                      <Link href={`/tim/${id}?tab=pengaturan#arsip`} className="font-semibold text-brand">Atur arsip otomatis ›</Link>
                    </>
                  )}</Info></h2>
                {archived.length === 0 && <p className="mt-3 text-sm text-muted">Belum ada tugas di arsip.</p>}
                <div className="mt-1 divide-y divide-line">
                  {archived.slice(0, archShow).map((t) => (
                    <div key={t.id} className="flex items-center gap-2">
                      <ul className="min-w-0 flex-1">{row(t, true)}</ul>
                      {manage && (
                        <form action={archiveTask}>
                          <input type="hidden" name="ws" value={id} />
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="restore" value="1" />
                          <PendingButton className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-brand hover:border-gold" title="Kembalikan ke daftar tugas aktif">
                            ↩ Ke aktif
                          </PendingButton>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
                {archived.length > archShow && (
                  <Link href={`/tim/${id}?tab=tugas&lihat=arsip&n=${archShow + 100}`} className="mt-3 inline-block text-sm font-semibold text-brand">
                    Tampilkan lebih banyak ({archived.length - archShow} lagi) ›
                  </Link>
                )}
              </section>
            ) : (
              <>
                {sections !== null && sections.length === 0 && (
                  <section className="rounded-2xl border border-dashed border-gold/60 bg-gold-soft/40 p-5 text-sm text-heading">
                    <b className="block">Mulai dari {L.toLowerCase()}</b>
                    <span className="mt-1 block text-muted">
                      Susunannya: <b>{ws.name}</b> → {L.toLowerCase()} (mis. {levelEx(ws)}) → tugas (mis. {taskEx(ws)}) lengkap dengan siapa yang mengerjakan dan deadline-nya.
                    </span>
                  </section>
                )}
                {[...(sections ?? []), { id: "", name: sections === null ? "Semua tugas" : `Tanpa ${L.toLowerCase()}`, sort: 999 }].map((sec) => {
                  const inSec = live.filter((t) => (t.section_id && secName(t.section_id) ? t.section_id : "") === sec.id && (view !== "saya" || onTask(t, me)));
                  if (!inSec.length && (sec.id === "" ? sections !== null : view === "saya")) return null;
                  const open = inSec.filter((t) => t.status === "open").sort(byPriority);
                  const fin = inSec.filter((t) => t.status !== "open").sort((a, b) => (b.done_at ?? b.updated_at).localeCompare(a.done_at ?? a.updated_at));
                  const doneN = inSec.filter((t) => t.status === "done").length;
                  const countable = inSec.filter((t) => t.status !== "closed").length;
                  return (
                    <section key={sec.id || "umum"} className="card p-5 lg:p-6">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-bold text-heading">
                          {sec.id ? "📌 " : ""}
                          {sec.name}
                        </h2>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted">
                          {doneN}/{countable} selesai
                          {canSort && sec.id && (
                            <>
                              {(["up", "down"] as const).map((dir) => {
                                const idx = sections!.findIndex((x) => x.id === sec.id);
                                const off = dir === "up" ? idx === 0 : idx === sections!.length - 1;
                                return (
                                  <form key={dir} action={moveSection}>
                                    <input type="hidden" name="ws" value={id} />
                                    <input type="hidden" name="id" value={sec.id} />
                                    <input type="hidden" name="dir" value={dir} />
                                    <PendingButton disabled={off} className="ml-0.5 grid h-7 w-7 place-items-center rounded-lg border border-line bg-white text-sm text-heading hover:border-gold disabled:opacity-30" title={dir === "up" ? `Naikkan ${L.toLowerCase()} ini` : `Turunkan ${L.toLowerCase()} ini`} aria-label={dir === "up" ? "Naikkan" : "Turunkan"}>
                                      {dir === "up" ? "▲" : "▼"}
                                    </PendingButton>
                                  </form>
                                );
                              })}
                            </>
                          )}
                        </span>
                      </div>
                      {countable > 0 && (
                        <div className="mt-2">
                          <ProgressBar value={Math.round((doneN / countable) * 100)} tone="brand" />
                        </div>
                      )}
                      {inSec.length === 0 ? (
                        <p className="mt-2 text-sm text-muted">Belum ada tugas di sini.</p>
                      ) : (
                        <ul className="mt-1 divide-y divide-line">
                          {open.map((t) => row(t))}
                          {fin.slice(0, 10).map((t) => row(t))}
                        </ul>
                      )}
                      {fin.length > 10 && <p className="mt-2 text-xs text-muted">+{fin.length - 10} tugas selesai lainnya. Arsipkan supaya daftar rapi.</p>}
                      {manage && !ws.archived && sec.id && view !== "saya" && (
                        <>
                          <AddTaskForm ws={id} me={me} today={today} people={pickPeople} sections={sectionOpts} goals={goalOpts} section={sec.id} collapsed level={L} collab={collab} templates={checkTpls} acc={accTask} />
                          <details className="mt-2 text-xs">
                            <summary className="cursor-pointer text-muted hover:text-heading">Ubah / urutkan / hapus {L.toLowerCase()}</summary>
                            {sections!.findIndex((x) => x.id === sec.id) > 0 && (
                              <form action={moveSection} className="mt-2">
                                <input type="hidden" name="ws" value={id} />
                                <input type="hidden" name="id" value={sec.id} />
                                <input type="hidden" name="dir" value="top" />
                                <PendingButton className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading hover:border-gold">⏫ Jadikan paling atas (prioritas)</PendingButton>
                              </form>
                            )}
                            <div className="mt-2 flex items-center gap-1.5">
                              <form action={renameSection} className="flex flex-1 gap-1.5">
                                <input type="hidden" name="ws" value={id} />
                                <input type="hidden" name="id" value={sec.id} />
                                <input name="name" defaultValue={sec.name} maxLength={40} className="input h-9 py-1 text-sm" aria-label="Nama" />
                                <PendingButton className="rounded-lg border border-line px-2 text-xs font-semibold text-muted hover:text-heading">Simpan</PendingButton>
                              </form>
                              {!owner && sec.delete_requested_by ? (
                                <span className="text-[11px] text-muted" title="Menunggu izin pemilik">⏳ izin hapus</span>
                              ) : (
                                <form action={deleteSection} data-confirm={owner ? "Yakin hapus tahapan ini? Tugasnya tetap ada." : "Kirim permintaan hapus tahapan ini ke pemilik?"} data-confirm-ok={owner ? "Ya, hapus" : "Ya, kirim"}>
                                  <input type="hidden" name="ws" value={id} />
                                  <input type="hidden" name="id" value={sec.id} />
                                  <PendingButton className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:text-danger" title={owner ? "Hapus (tugasnya tetap ada)" : "Minta izin hapus ke pemilik"}>
                                    <Trash2 className="h-4 w-4" />
                                  </PendingButton>
                                </form>
                              )}
                            </div>
                          </details>
                        </>
                      )}
                    </section>
                  );
                })}
                {manage && !ws.archived && sections !== null && view !== "saya" && (
                  <section id="tahapan" className="card scroll-mt-24 border-dashed p-5">
                    <h2 className="font-bold text-heading">
                      + {L} {sections.length ? "baru" : "pertama"}<Info>{ws.kind === "project"
                        ? "Tahapan = langkah besar (milestone) project ini. Di dalam setiap tahapan, isi tugas: siapa yang mengerjakan dan deadline-nya."
                        : ws.kind === "company"
                          ? "Area kerja = jenis pekerjaan yang terus berjalan di perusahaan, mis. pengerjaan orderan atau promosi. Di dalamnya isi tugas, termasuk tugas rutin yang berulang."
                          : `${L} = kelompok kegiatan di ${ws.name}, mis. ${levelEx(ws)}. Di dalamnya isi tugas: siapa yang mengerjakan dan tenggatnya. Kegiatan rutin bisa dibuat berulang.`}</Info></h2>
                    <SectionForm ws={id} existing={sections.map((x) => x.name)} w={ws} />
                  </section>
                )}
                {manage && live.some((t) => t.status !== "open") && (
                  <form action={archiveFinished}>
                    <input type="hidden" name="ws" value={id} />
                    <PendingButton className="btn-ghost text-sm">
                      <Archive className="h-4 w-4" /> Arsipkan semua yang selesai & batal ({live.filter((t) => t.status !== "open").length})
                    </PendingButton>
                  </form>
                )}
              </>
            )}
          </div>

          <aside className="space-y-5 lg:col-span-2">
            {manage && late.length > 0 && (
              <Link href={`/tim/${id}?tab=progres`} className="flex items-center justify-between rounded-2xl border border-danger/40 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
                ⚠️ {late.length} tugas terlambat perlu tindakan <span>›</span>
              </Link>
            )}
            {repeats !== null && (repeats.length > 0 || (manage && !ws.archived)) && (
              <RepeatCard ws={id} rules={repeats} tasks={tasks} today={today} nameOf={nameOf} manage={manage} lateDays={!ws.archived && "late_days" in ws ? (ws.late_days ?? 1) : undefined} />
            )}
            {actTpls !== null && (
              <ActivityTemplates
                ws={id}
                me={me}
                today={today}
                level={L}
                people={active.map((p) => ({ id: p.user_id, name: p.user_id === me ? `${personName(p)} (saya)` : personName(p) }))}
                templates={actTpls.map((x) => ({
                  id: x.id,
                  name: x.name,
                  mine: x.owner_id === me,
                  count: (x.data.sections ?? []).reduce((a, sct) => a + (sct.tasks?.length ?? 0), 0),
                  note: x.workspace_id && x.workspace_id !== id ? "dari aktivitas lain" : undefined,
                }))}
              />
            )}
            {ws.kind === "activity" && (
              <section className="rounded-2xl border border-gold/50 bg-gold-soft/60 p-5 text-sm text-ink">
                <b className="text-heading">💡 Saran untuk {wsKindLabel(ws).toLowerCase()}:</b> {presetOf(ws).tip}
              </section>
            )}
            <details className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">
              <summary className="cursor-pointer font-bold text-heading">Cara kerjanya</summary>
              <p className="mt-2">
                {wsKindLabel(ws)} → {L.toLowerCase()} → tugas → checklist. Tugas muncul di halaman Hari ini orang yang mengerjakan mulai tanggal yang dipilih. Ia menandai selesai atau &quot;lanjut besok&quot;, dan pemberi tugas langsung dapat notifikasi. Yang terlambat ditandai merah. Klik tugas untuk berdiskusi.
              </p>
            </details>
          </aside>
        </div>
      )}

      {tab === "progres" && <Progress />}

      {tab === "bawah" && kids && <ChildrenPanel ws={id} data={kids} owner={owner} goals={goals} inviteUrl={inviteUrl} pro={(await getAccount()).tier === "pro"} meet={meetOn ? await getChildMeetStats(id) : null} />}

      {tab === "pengaturan" && owner && (
        <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
          <section className="card p-5 lg:col-span-3 lg:p-6">
            <h2 className="mb-3 flex items-center gap-2 font-bold text-heading">
              <Settings2 className="h-5 w-5 text-brand" /> Pengaturan aktivitas
            </h2>
            <WorkspaceSettingsForm id={id} name={ws.name} kind={ws.kind} end={ws.end_date} description={ws.description} dreams={ownerDreams.map((d) => ({ id: d.id, name: d.title }))} dreamId={ws.dream_id ?? null} requireProof={collab ? !!ws.require_proof : undefined} plus={ownerPlus} act={"icon" in ws ? { icon: wsIcon(ws), kind_label: ws.kind_label ?? null, level_label: ws.level_label ?? null, act_type: ws.act_type ?? null } : undefined} />
          </section>
          <div className="space-y-5 lg:col-span-2">
          {accOn && (
            <section className="card h-fit p-5" id="acc">
              <h2 className="font-bold text-heading">🟡 ACC atasan<Info>Tugas yang selesai dicek atasan dulu. Atasan bisa menyetujui, atau mengembalikan dengan catatan perbaikan.</Info></h2>
              <AccSettingsForm
                ws={id}
                mode={ws.approval ?? "off"}
                approvers={ws.approvers ?? []}
                parent={!!ws.approval_parent}
                hasParent={parentInfo?.status === "active"}
                people={active.filter((p) => p.user_id !== me).map((p) => ({ id: p.user_id, name: personName(p) }))}
                sections={(sections ?? []).map((x) => ({ id: x.id, name: x.name, approver_id: x.approver_id ?? null }))}
                level={L}
                plus={accAllowed}
              />
            </section>
          )}
          {!ws.archived && <WsMoneyCard ws={id} kind={ws.kind} plus={ownerPlus} />}
          {!ws.archived && <WsManagedCard ws={id} />}
          {"auto_archive" in ws && (
            <section className="card h-fit scroll-mt-24 p-5" id="arsip">
              <h2 className="font-bold text-heading">🗄️ Arsip otomatis<Info>Tugas yang sudah selesai (dan sudah di-ACC bila perlu ACC), dibatalkan, atau terlewat pindah sendiri ke tab Arsip supaya daftar tidak menumpuk. Bisa dikembalikan ke aktif kapan saja.</Info></h2>
              <form action={setAutoArchive} className="mt-3 space-y-2">
                <input type="hidden" name="ws" value={id} />
                {(
                  [
                    ["next", "Besoknya (disarankan)", "Hari ini tim masih melihat yang sudah beres. Tengah malam pindah ke Arsip."],
                    ["now", "Langsung setelah selesai", "Daftar paling bersih."],
                    ["off", "Manual", "Saya arsipkan sendiri."],
                  ] as const
                ).map(([v, l, d]) => (
                  <label key={v} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/5">
                    <input type="radio" name="mode" value={v} defaultChecked={(ws.auto_archive ?? "next") === v} className="mt-0.5 accent-[var(--color-brand)]" />
                    <span>
                      <b className="block text-heading">{l}</b>
                      <span className="text-xs text-muted">{d}</span>
                    </span>
                  </label>
                ))}
                <PendingButton className="btn-primary px-4 py-2 text-sm">Simpan</PendingButton>
              </form>
            </section>
          )}
          {"work_mode" in ws && owner && !ws.archived && !ws.solo && (
            <section className="card h-fit scroll-mt-24 p-5" id="mode-jam">
              <h2 className="font-bold text-heading">🕘 Timer & jam kerja<Info>Timer tidak wajib. Pilih satu cara supaya tim tidak menekan dua tombol. Jam kerja tidak terhitung dobel.</Info></h2>
              <form action={setWorkMode} className="mt-3 space-y-2">
                <input type="hidden" name="ws" value={id} />
                {[
                  { v: "task", t: "Per tugas (bawaan)", d: "Tekan Mulai kerjakan di setiap tugas. Jam kerja dihitung dari timer tugas." },
                  { v: "shift", t: "Pakai shift", d: "Cukup Mulai shift sekali (Bisnisku › Shift). Jam kerja dihitung dari shift, tugas tinggal diselesaikan." },
                  { v: "none", t: "Matikan timer", d: "Tanpa jam kerja, tugas langsung bisa diselesaikan. Cocok untuk komunitas, keluarga, atau relawan." },
                ].map((o) => (
                  <label key={o.v} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-brand has-[:checked]:bg-brand/5">
                    <input type="radio" name="mode" value={o.v} defaultChecked={workMode === o.v} className="mt-1 h-4 w-4 accent-brand" />
                    <span><b className="block text-sm text-heading">{o.t}</b><span className="text-xs text-muted">{o.d}</span></span>
                  </label>
                ))}
                <PendingButton className="btn-primary px-4 py-2 text-sm">Simpan</PendingButton>
              </form>
            </section>
          )}
          {geo && (
            <GeoSettings
              kind="ws"
              id={id}
              rule={geo.rule}
              known={geo.known}
              paid={geoPaid}
              people={active.filter((p) => p.user_id !== me).map((p) => ({ id: p.user_id, name: personName(p) }))}
              note={workMode === "shift" ? <>Aktivitas ini memakai jam kerja dari shift, jadi lokasinya diatur di <Link href="/bisnis/shift#lokasi-kerja" className="font-semibold text-brand">Bisnisku › Shift</Link>.</> : workMode === "none" ? "Timer di aktivitas ini sedang mati, jadi tidak ada tombol mulai dan lokasi tidak dicek." : undefined}
            />
          )}
          {"timer_alert_hours" in ws && owner && !ws.archived && timerOn && (
            <section className="card h-fit scroll-mt-24 p-5" id="pengingat-timer">
              <h2 className="font-bold text-heading">⏱️ Pengingat timer lupa dimatikan<Info>Kalau timer kerja seseorang berjalan terus tanpa dijeda, EClub mengirim notifikasi HP ke orang itu: &quot;Timer masih berjalan, sudah selesai kerja?&quot;. Diulang tiap kelipatan jamnya. Timer tetap berhenti sendiri di 12 jam.</Info></h2>
              <form action={setTimerAlert} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="ws" value={id} />
                <select name="hours" defaultValue={String(ws.timer_alert_hours ?? 4)} className="input h-10 w-auto text-sm" aria-label="Batas jam">
                  {[2, 3, 4, 5, 6, 8, 10].map((h) => (
                    <option key={h} value={h}>
                      Setelah {h} jam{h === 4 ? " (disarankan)" : ""}
                    </option>
                  ))}
                  <option value="0">Matikan pengingat</option>
                </select>
                <PendingButton className="btn-primary px-4 py-2 text-sm">Simpan</PendingButton>
              </form>
            </section>
          )}
          {parentInfo !== undefined && !ws.archived && <ParentCard ws={id} info={parentInfo} choices={parentInfo ? [] : await getParentChoices(id, await getMyWorkspaces())} plus={ownerPlus} />}
          <section className="card h-fit p-5">
            <h2 className="font-bold text-heading">{ws.archived ? "Aktifkan lagi" : "Arsipkan"}</h2>
            <p className="mt-1 text-sm text-muted">
              {ws.archived ? "Aktivitas kembali berjalan dan tugasnya muncul lagi di halaman Hari ini anggota." : "Untuk yang sudah selesai. Tugas tidak lagi muncul di halaman Hari ini anggota, tapi riwayat dan statusnya tetap tersimpan."}
            </p>
            <form action={archiveWorkspace} className="mt-3">
              <input type="hidden" name="id" value={id} />
              {ws.archived && <input type="hidden" name="restore" value="1" />}
              <PendingButton className="btn-ghost">{ws.archived ? "Aktifkan lagi" : "Arsipkan aktivitas ini"}</PendingButton>
            </form>
          </section>
          </div>
        </div>
      )}
    </>
  );

  /** Papan: Belum mulai → Dikerjakan → Selesai. Pindah kolom lewat tombol (nyaman di HP). */
  function Board() {
    const mineOnly = view === "saya";
    const list = live.filter((t) => t.status !== "closed" && (!mineOnly || onTask(t, me)));
    const cols = [
      { k: "todo", title: "Belum mulai", tone: "border-line" },
      { k: "doing", title: "Dikerjakan", tone: "border-gold/60" },
      { k: "done", title: "Selesai", tone: "border-success/40" },
    ] as const;
    return (
      <>
        <div className="mb-3 flex gap-2 text-sm">
          <Link href={`/tim/${id}?tab=tugas&v=papan`} className={`rounded-full px-3 py-1.5 font-semibold ${!mineOnly ? "bg-heading text-white" : "border border-line bg-white text-muted"}`}>
            Semua
          </Link>
          <Link href={`/tim/${id}?tab=tugas&v=papan&lihat=saya`} className={`rounded-full px-3 py-1.5 font-semibold ${mineOnly ? "bg-heading text-white" : "border border-line bg-white text-muted"}`}>
            Tugas saya
          </Link>
        </div>
        <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-3 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
          {cols.map((c) => {
            const inCol = list
              .filter((t) => boardCol(t) === c.k)
              .sort(c.k === "done" ? (a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? "") : byPriority)
              .slice(0, c.k === "done" ? 15 : 200);
            return (
              <section key={c.k} className={`w-[82%] shrink-0 snap-start rounded-2xl border-2 bg-paper p-3 lg:w-auto ${c.tone}`}>
                <h2 className="mb-2 flex items-center justify-between px-1 text-sm font-bold text-heading">
                  {c.title} <span className="rounded-full bg-white px-2 text-xs text-muted">{list.filter((t) => boardCol(t) === c.k).length}</span>
                </h2>
                <div className="space-y-2">
                  {inCol.map((t) => {
                    const it = items[t.id];
                    const act = manage || onTask(t, me);
                    return (
                      <div key={t.id} className={`rounded-xl border bg-white p-3 shadow-soft ${isLate(t, today) ? "border-danger/50" : "border-line"}`}>
                        <Link href={`/tim/${id}/tugas/${t.id}`} className="block">
                          {secName(t.section_id) && <span className="mb-1 inline-block rounded bg-paper px-1.5 py-0.5 text-[10px] font-semibold text-muted">📌 {secName(t.section_id)}</span>}
                          <span className={`block text-sm font-semibold ${t.status === "done" ? "text-muted line-through" : "text-heading"}`}>
                            {t.important && t.status !== "done" && <span className="mr-1 text-danger">●</span>}
                            {t.title}
                          </span>
                          <span className={`mt-1 block text-[11px] ${isLate(t, today) ? "font-semibold text-danger" : "text-muted"}`}>
                            {[`👤 ${whoLabel(t, nameOf)}`, t.due_date && `⏰ ${tanggalPendek(t.due_date)}`, t.repeat_id && "🔁", it?.total ? `☑ ${it.done}/${it.total}` : null, comments[t.id] ? `💬 ${comments[t.id]}` : null].filter(Boolean).join(" · ")}
                          </span>
                        </Link>
                        {act && c.k !== "done" && (c.k !== "todo" || onTask(t, me) || !t.assignee_id) && (
                          <form action={setTaskStatus} {...geoTag("ws", id, c.k === "todo" && timerOn)} className="mt-2">
                            <input type="hidden" name="id" value={t.id} />
                            <input type="hidden" name="to" value={c.k === "todo" && timerOn ? "start" : "done"} />
                            {c.k === "todo" && timerOn && <input type="hidden" name="go" value="1" />}
                            <PendingButton className={`w-full rounded-lg py-1.5 text-xs font-semibold ${c.k === "todo" && timerOn ? "bg-success font-bold text-white shadow-sm ring-2 ring-success/25 hover:brightness-110" : "border border-success/40 bg-white text-success hover:bg-success/10"}`}>
                              {c.k === "todo" && timerOn ? "▶ Mulai kerjakan" : "✓ Selesai"}
                            </PendingButton>
                          </form>
                        )}
                      </div>
                    );
                  })}
                  {inCol.length === 0 && <p className="px-1 py-3 text-center text-xs text-muted">Kosong</p>}
                </div>
              </section>
            );
          })}
        </div>
        {manage && <p className="mt-2 text-xs text-muted">Tambah tugas baru lewat tampilan Daftar, di dalam {L.toLowerCase()}-nya.</p>}
      </>
    );
  }

  /** Tab Rapat: catatan rapat + Riwayat rapat (SQL 072). */
  async function Meetings() {
    const list = await listMeetings(id, tasks, today, sp.q);
    if (list === null) return <p className="card p-5 text-sm text-muted">Catatan rapat aktif setelah SQL 072 dijalankan.</p>;
    const planOk = meetWrite || (await meetingPlanOk());
    const hint = meetWrite
      ? null
      : !planOk
        ? "Catatan rapat adalah fitur Plus. Anda tetap bisa membaca catatan rapat dan ikut berdiskusi."
        : manage
          ? "Pengelola bisa menulis catatan rapat bila pemilik aktivitas berlangganan Plus."
          : "Anda bisa membaca & berdiskusi. Untuk menulis catatan rapat, minta pemilik atau Pengelola menunjuk Anda (tab Anggota).";
    return <MeetingList ws={id} list={list} canWrite={meetWrite && !ws.archived} hint={hint} q={sp.q ?? ""} today={today} />;
  }

  /** Diskusi tim: obrolan satu ruang kerja (selain komentar per tugas). */
  async function Discussion() {
    const msgs = await getMessages(id);
    if (msgs === null) return <p className="card p-5 text-sm text-muted">Diskusi tim aktif setelah SQL 026 dijalankan.</p>;
    const waktu = waktuWib;
    return (
      <section className="card mx-auto max-w-3xl p-5 lg:p-6">
        <h2 className="font-bold text-heading">Diskusi<Info>Untuk kabar dan koordinasi umum. Bahas tugas tertentu di kolom komentar tugasnya, supaya mudah dicari.</Info></h2>
        <ul className="mt-4 space-y-3">
          {msgs.map((m) => {
            const own = m.user_id === me;
            return (
              <li key={m.id} className={`flex ${own ? "justify-end" : ""}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${own ? "bg-brand text-white" : "bg-paper text-ink"}`}>
                  <p className={`text-[11px] font-semibold ${own ? "text-gold" : "text-muted"}`}>
                    {own ? "Saya" : nameOf(m.user_id)} · {waktu(m.created_at)}
                  </p>
                  <p className="mt-0.5 whitespace-pre-line">{m.body}</p>
                  {(own || manage) && (
                    <form action={deleteMessage} data-confirm="Yakin hapus pesan ini?" className="mt-1 text-right">
                      <input type="hidden" name="ws" value={id} />
                      <input type="hidden" name="id" value={m.id} />
                      <PendingButton className={`text-[11px] ${own ? "text-white/70" : "text-muted"} hover:underline`}>Hapus</PendingButton>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
          {msgs.length === 0 && <li className="text-sm text-muted">Belum ada pesan. Sapa anggota lain di sini 👋</li>}
        </ul>
        <div className="mt-4">
          <MessageForm ws={id} mentions={people.filter((p) => p.user_id !== me && p.status === "active").map((p) => ({ id: p.user_id, u: p.username, name: personName(p) }))} />
        </div>
      </section>
    );
  }

  /** Tab Progres: rapor periode (minggu/bulan/semua), perlu tindakan, per tahapan, per orang, target tim, hasil untuk mimpi. */
  async function Progress() {
    const p = ["bulan", "semua"].includes(sp.p ?? "") ? sp.p! : "minggu";
    const from = periodStart(today, p);
    // Timer kerja (SQL 076): jam kerja & presensi per orang. Anggota biasa hanya melihat miliknya sendiri.
    const [logsAll, acc, repLim] = await Promise.all([getWsLogs(id, from < "2000-01-01" ? todayJakarta(-365) : from, today), getAccount(), getLimit("ws_report")]);
    // Unduh laporan: hanya akun yang paketnya membuka laporan (Gratis = pekerja, lihat ringkasan saja).
    const canReport = isAdmin(acc.role) || repLim === null || repLim > 0;
    const logs = logsAll ? (manage ? logsAll : logsAll.filter((l) => l.user_id === me)) : null;
    const workBy = logs ? [...secondsByUser(logs)].sort((a, b) => b[1] - a[1]) : [];
    const att = logs ? attendance(logs) : [];
    const dayOf = (t: TeamTask) => (t.status === "done" ? jktDay(t.done_at) : t.status === "closed" ? jktDay(t.updated_at) : (t.due_date ?? t.plan_date));
    const inPeriod = tasks.filter((t) => {
      const d = dayOf(t);
      return (d >= from && d <= (p === "semua" ? "9999" : today)) || (t.status === "open" && t.plan_date <= today);
    });
    const done = inPeriod.filter((t) => t.status === "done").length;
    const closed = inPeriod.filter((t) => t.status === "closed").length;
    const open = inPeriod.filter((t) => t.status === "open").length;
    const lateN = inPeriod.filter((t) => isLate(t, today)).length;
    const base = done + open;
    const pct = base ? Math.round((done / base) * 100) : 0;
    const groups = [...(sections ?? []).map((s) => ({ id: s.id, name: s.name })), { id: "", name: `Tanpa ${L.toLowerCase()}` }]
      .map((g) => {
        const list = inPeriod.filter((t) => (t.section_id && secName(t.section_id) ? t.section_id : "") === g.id && t.status !== "closed");
        return { ...g, total: list.length, done: list.filter((t) => t.status === "done").length, late: list.filter((t) => isLate(t, today)).length };
      })
      .filter((g) => g.total);
    const results = owner ? tasks.filter((t) => t.status === "done" && !t.result_state).slice(0, 5) : [];
    const savedSum = tasks.reduce((n, t) => n + (t.result_state === "saved" ? Number(t.result_amount ?? 0) : 0), 0);
    return (
      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
          <div className="flex flex-wrap gap-2 text-sm">
            {(
              [
                ["minggu", "Minggu ini"],
                ["bulan", "Bulan ini"],
                ["semua", "Semua"],
              ] as const
            ).map(([k, l]) => (
              <Link key={k} href={`/tim/${id}?tab=progres${k === "minggu" ? "" : `&p=${k}`}`} className={`rounded-full px-3 py-1.5 font-semibold ${p === k ? "bg-heading text-white" : "border border-line bg-white text-muted"}`}>
                {l}
              </Link>
            ))}
            <Link href={`/tim/${id}/laporan?p=${p === "bulan" ? "bulan-ini" : "minggu-ini"}`} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 font-semibold text-heading">
              <FileDown className="h-4 w-4" /> Unduh laporan
              {!canReport && <span className="rounded-full bg-heading px-1.5 py-0.5 text-[10px] font-bold text-gold">🔒 Plus</span>}
            </Link>
          </div>
          <section className="card p-5 lg:p-6">
            <div className="flex items-end justify-between">
              <div>
                <p className="eyebrow">Rapor {p === "minggu" ? "minggu ini" : p === "bulan" ? "bulan ini" : "keseluruhan"}</p>
                <p className="mt-1 text-3xl font-bold text-heading">{pct}%</p>
                <p className="text-xs text-muted">tugas selesai (yang dibatalkan tidak dihitung)</p>
              </div>
              <span className="text-4xl">{pct >= 80 ? "🏆" : pct >= 50 ? "💪" : "🌱"}</span>
            </div>
            <div className="mt-3">
              <ProgressBar value={pct} tone="brand" />
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              {[
                ["Selesai", done, "text-success"],
                ["Berjalan", open, "text-heading"],
                ["Terlambat", lateN, "text-danger"],
                ["Batal", closed, "text-muted"],
              ].map(([l, n, c]) => (
                <div key={String(l)} className="rounded-xl bg-paper p-2.5">
                  <p className={`text-xl font-bold ${c}`}>{n}</p>
                  <p className="text-[11px] text-muted">{l}</p>
                </div>
              ))}
            </div>
          </section>

          {manage && <NeedsAction items={late.filter((t) => !waitingFix(t, today) && !queued.has(t.id)).map((t) => ({ ...t, who: whoLabel(t, nameOf) }))} today={today} tomorrow={tomorrow} />}

          {groups.length > 0 && (
            <section className="card p-5 lg:p-6">
              <h2 className="font-bold text-heading">Per {L.toLowerCase()}</h2>
              <ul className="mt-3 space-y-3">
                {groups.map((g) => (
                  <li key={g.id || "umum"}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-semibold text-heading">{g.name}</span>
                      <span className="text-xs text-muted">
                        {g.done}/{g.total}
                        {g.late ? <b className="text-danger"> · {g.late} terlambat</b> : null}
                      </span>
                    </div>
                    <ProgressBar value={Math.round((g.done / g.total) * 100)} tone="brand" />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {logs && (
            <section className="card p-5 lg:p-6" id="jam-kerja">
              <h2 className="font-bold text-heading">⏱️ Jam kerja & presensi<Info>Dari timer &quot;Mulai kerjakan&quot; sampai &quot;Pekerjaan Selesai&quot; (jeda tidak dihitung).{manage ? "" : " Anda hanya melihat jam kerja Anda sendiri."}</Info></h2>
              {workMode === "shift" && <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-sm text-muted">Aktivitas ini memakai <b>shift</b>: jam kerja dihitung dari Mulai/Selesai shift. Lihat <Link href="/bisnis/shift" className="font-semibold text-brand">Bisnisku › Shift</Link>. Angka di bawah hanya dari timer sebelum pindah ke shift.</p>}
              {workMode === "none" && <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-sm text-muted">Aktivitas ini memakai <b>tanpa jam kerja</b>. Angka di bawah hanya dari timer sebelumnya.</p>}
              {workBy.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Belum ada jam kerja tercatat di periode ini. Minta tim menekan tombol hijau <b>Mulai kerjakan</b> saat mulai mengerjakan tugas.</p>
              ) : (
                <>
                  <ul className="mt-2 divide-y divide-line">
                    {workBy.map(([uid, sec]) => {
                      const days = new Set(att.filter((a) => a.user_id === uid).map((a) => a.day)).size;
                      const run = att.some((a) => a.user_id === uid && a.running);
                      return (
                        <li key={uid} className="flex items-center gap-3 py-2.5 text-sm">
                          <span className="min-w-0 flex-1 truncate text-heading">
                            {run && <span className="mr-1 inline-block h-2 w-2 animate-pulse rounded-full bg-success align-middle" aria-label="sedang bekerja" />}
                            {uid === me ? "Saya" : nameOf(uid)}
                          </span>
                          <span className="shrink-0 text-right text-xs text-muted">
                            <b className="text-sm text-heading">{fmtDur(sec, false)}</b>
                            <span className="block">
                              {days} hari kerja · rata-rata {fmtDurShort(days ? sec / days : 0)}/hari
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer font-semibold text-brand">Lihat presensi harian ({att.length})</summary>
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full min-w-[420px] text-left text-xs">
                        <thead className="text-muted">
                          <tr>
                            <th className="py-1.5 pr-2 font-semibold">Tanggal</th>
                            <th className="py-1.5 pr-2 font-semibold">Nama</th>
                            <th className="py-1.5 pr-2 font-semibold">Mulai</th>
                            <th className="py-1.5 pr-2 font-semibold">Selesai</th>
                            <th className="py-1.5 pr-2 font-semibold">Total kerja</th>
                            <th className="py-1.5 font-semibold">Tugas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {att.slice(0, 300).map((a) => (
                            <tr key={`${a.user_id}-${a.day}`}>
                              <td className="py-1.5 pr-2 whitespace-nowrap">{tanggalPendek(a.day)}</td>
                              <td className="py-1.5 pr-2 text-heading">{a.user_id === me ? "Saya" : nameOf(a.user_id)}</td>
                              <td className="py-1.5 pr-2">{clock(a.first)}</td>
                              <td className="py-1.5 pr-2">{a.running ? <span className="font-semibold text-success">masih bekerja</span> : clock(a.last)}</td>
                              <td className="py-1.5 pr-2 font-semibold text-heading">
                                {fmtDurShort(a.seconds)}
                                {a.auto && <span className="ml-1 font-normal text-danger" title="Timer lupa dihentikan, dihitung maksimal 12 jam">⚠</span>}
                              </td>
                              <td className="py-1.5">{a.tasks}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-2 text-[11px] text-muted">⚠ = timer lupa dihentikan, dihitung maksimal 12 jam. Rinciannya ikut di Laporan siap unduh (PDF/PowerPoint).</p>
                  </details>
                </>
              )}
            </section>
          )}

          <section className="card p-5 lg:p-6">
            <h2 className="font-bold text-heading">Per orang</h2>
            <ul className="mt-2 divide-y divide-line">
              {people.map((pp) => {
                const mine = inPeriod.filter((t) => onTask(t, pp.user_id) && t.status !== "closed");
                const d = mine.filter((t) => t.status === "done").length;
                const l = mine.filter((t) => isLate(t, today)).length;
                return (
                  <li key={pp.user_id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1 truncate text-heading">
                      {personName(pp)}
                      {pp.status === "invited" && <span className="text-xs text-muted"> (menunggu)</span>}
                    </span>
                    <span className="w-24 shrink-0">
                      <ProgressBar value={mine.length ? Math.round((d / mine.length) * 100) : 0} tone="brand" />
                    </span>
                    <span className="w-28 shrink-0 text-right text-xs text-muted">
                      <b className="text-success">{d}</b>/{mine.length}
                      {l ? <b className="text-danger"> · {l} telat</b> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <Target className="h-5 w-5 text-brand" /> Target bersama<Info>Target besar yang dikejar. Kaitkan tugas ke target saat membuat tugas.</Info></h2>
            <ul className="mt-3 space-y-4">
              {goals.map((g) => {
                const linked = tasks.filter((t) => t.goal_id === g.id && t.status !== "closed");
                const ld = linked.filter((t) => t.status === "done").length;
                const pctG = g.target_value ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : linked.length ? Math.round((ld / linked.length) * 100) : 0;
                const money = /^rp$/i.test(g.unit ?? "");
                // Aktivitas Induk: capaian dijumlah otomatis dari target tim di bawah / bagian dari target induk.
                const parts = kids?.goals.filter((x) => x.parent_goal_id === g.id) ?? [];
                const upGoal = g.parent_goal_id ? parentInfo?.goals.find((x) => x.id === g.parent_goal_id) : undefined;
                const fmt = (n: number) => (money ? rupiah(n) : `${n.toLocaleString("id-ID")}${g.unit ? ` ${g.unit}` : ""}`);
                return (
                  <li key={g.id} className={g.status === "achieved" ? "opacity-70" : ""}>
                    <div className="flex items-start justify-between gap-2">
                      <b className="text-sm text-heading">
                        {g.status === "achieved" ? "🏆 " : "🎯 "}
                        {g.title}
                      </b>
                      <span className="shrink-0 text-sm font-bold text-heading">{pctG}%</span>
                    </div>
                    <p className="mb-1 text-xs text-muted">
                      {g.target_value ? `${fmt(g.current_value)} dari ${fmt(g.target_value)}` : `${ld}/${linked.length} tugas terkait selesai`}
                      {g.due_date ? ` · sampai ${tanggalPendek(g.due_date)}` : ""}
                    </p>
                    <ProgressBar value={pctG} />
                    {parts.length > 0 && <p className="mt-1 text-[11px] text-muted">🔗 Dihitung otomatis dari {parts.length} tim di bawah. <Link href={`/tim/${id}?tab=bawah`} className="font-semibold text-brand">Rincian ›</Link></p>}
                    {upGoal && <p className="mt-1 text-[11px] text-muted">⬆️ Bagian dari target induk &quot;{upGoal.title}&quot;. Capaian di sini ikut dijumlah ke sana.</p>}
                    {manage && g.status === "active" && parentInfo?.status === "active" && parentInfo.goals.length > 0 && (
                      <form action={attachGoal} className="mt-2 flex items-center gap-1.5">
                        <input type="hidden" name="ws" value={id} />
                        <input type="hidden" name="id" value={g.id} />
                        <select name="parent_goal" defaultValue={g.parent_goal_id ?? ""} className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-white px-2 text-xs" aria-label="Bagian dari target induk">
                          <option value="">Tidak terkait target induk</option>
                          {parentInfo.goals.map((pg) => (
                            <option key={pg.id} value={pg.id}>
                              ⬆️ {pg.title}
                            </option>
                          ))}
                        </select>
                        <PendingButton className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading hover:border-gold">Simpan</PendingButton>
                      </form>
                    )}
                    {manage && g.status === "active" && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {g.target_value !== null && parts.length === 0 && (
                          <form action={updateGoal} className="flex items-center gap-1.5">
                            <input type="hidden" name="ws" value={id} />
                            <input type="hidden" name="id" value={g.id} />
                            <input name="current" inputMode="decimal" defaultValue={String(g.current_value)} className="h-8 w-28 rounded-lg border border-line px-2 text-xs" aria-label="Capaian sekarang" />
                            <PendingButton className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading hover:border-gold">Perbarui</PendingButton>
                          </form>
                        )}
                        <form action={updateGoal}>
                          <input type="hidden" name="ws" value={id} />
                          <input type="hidden" name="id" value={g.id} />
                          <input type="hidden" name="status" value="achieved" />
                          <PendingButton className="rounded-lg px-2 py-1.5 text-xs font-semibold text-success">Tercapai ✓</PendingButton>
                        </form>
                        {!owner && g.delete_requested_by ? (
                          <span className="px-2 text-xs text-muted">⏳ Menunggu izin pemilik untuk dihapus</span>
                        ) : (
                          <form action={updateGoal}>
                            <input type="hidden" name="ws" value={id} />
                            <input type="hidden" name="id" value={g.id} />
                            <input type="hidden" name="status" value="dropped" />
                            <PendingButton className="rounded-lg px-2 py-1.5 text-xs text-muted hover:text-danger">{owner ? "Hapus" : "Minta izin hapus"}</PendingButton>
                          </form>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
              {goals.length === 0 && <li className="text-sm text-muted">Belum ada target.</li>}
            </ul>
            {manage && !ws.archived && (
              <div className="mt-4">
                <GoalForm ws={id} />
              </div>
            )}
          </section>

          {owner && ws.kind === "project" && (
            <section className="rounded-2xl border border-gold/50 bg-gold-soft p-5">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <Sparkles className="h-5 w-5 text-gold" /> Uang project & mimpi
              </h2>
              <p className="mt-1 text-sm text-ink">Nilai, biaya, laba bersih, pembayaran klien, dan pembagian laba ke mimpi Anda ada di tab Keuangan.</p>
              <Link href={`/tim/${id}?tab=keuangan`} className="mt-2 inline-block text-sm font-semibold text-brand">
                Buka Keuangan project ›
              </Link>
            </section>
          )}
          {owner && ws.kind === "company" && (
            <section className="rounded-2xl border border-gold/50 bg-gold-soft p-5">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <Sparkles className="h-5 w-5 text-gold" /> Hasil kerja untuk mimpi
              </h2>
              <p className="mt-1 text-sm text-ink">
                {savedSum > 0 ? (
                  <>
                    Sudah <b>{rupiah(savedSum)}</b> dari hasil pekerjaan tim ini ditabung untuk mimpi Anda.
                  </>
                ) : (
                  "Setiap tugas selesai bisa Anda catat: apakah hasilnya menambah tabungan mimpi? (Opsional, hanya Anda yang melihat.)"
                )}
              </p>
              {results.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {results.map((t) => (
                    <li key={t.id}>
                      <Link href={`/tim/${id}/tugas/${t.id}#hasil`} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm hover:text-brand">
                        <span className="truncate">✅ {t.title}</span>
                        <span className="shrink-0 text-xs font-semibold text-brand">Catat hasil ›</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </aside>
      </div>
    );
  }
}
