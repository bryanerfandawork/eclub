import "server-only";
import { PROOF_KINDS, plainTitle, proofHref, proofKindOf, proofText } from "./proof";
import { start } from "./warm";
import { createClient } from "./supabase/server";
import { getAccount, getLimit, isAdmin } from "./plans";
import { canManage, getWorkspace, isLate, jktDay, levelName, onTask, personName, wsIcon, wsKindLabel, type TeamTask } from "./team";
import { isHead } from "./checklist";
import { byFollowup, type Followup } from "./followup";
import { decisionText, kindText, pointsText, type UnfinishedReport } from "./unfinished";
import { getMyAgenda } from "./agenda";
import { getChildren, getChildTasks } from "./team-induk";
import { cashFlowRange, getScopes, pl } from "./finance-report";
import { catInfo } from "./finance";
import { getDeal } from "./project-money-server";
import { todayJakarta } from "./format";
import { getWsLogs } from "./worktime-server";
import { attendance, clock, fmtDur, fmtDurShort, secondsByUser } from "./worktime";
import { getPomodoros } from "./pomodoro-server";

/**
 * Laporan Aktivitas siap unduh (PDF / PowerPoint): rangkuman satu Aktivitas untuk satu periode.
 * Semua data dibaca dengan sesi pengguna, jadi hanya yang memang boleh dia lihat yang masuk laporan.
 */

export const REPORT_PARTS = [
  ["orang", "Per orang"],
  ["jam", "Jam kerja & presensi"],
  ["bagian", "Per bagian / tahapan"],
  ["selesai", "Daftar tugas selesai"],
  ["telat", "Tugas terlambat & belum selesai"],
  ["belum", "Laporan belum selesai & alasannya"],
  ["checklist", "Checklist"],
  ["rutin", "Tugas Rutin (konsistensi)"],
  ["lanjut", "Tindak lanjut"],
  ["target", "Target bersama"],
  ["bukti", "Bukti (link Drive)"],
  ["acara", "Acara"],
  ["rapat", "Catatan rapat"],
  ["keuangan", "Keuangan terhubung"],
  ["bawah", "Tim di bawah"],
] as const;
export type ReportPart = (typeof REPORT_PARTS)[number][0];

export { reportPeriod, type PeriodKey } from "./team-report-period";
import { reportPeriod } from "./team-report-period";
const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

/** Teks tanpa ikon di depannya (huruf PDF tidak punya emoji). */
const plainEmoji = (s: string) => s.replace(/^[^\p{L}\p{N}]+/u, "");

export type ReportTask = { title: string; who: string; area: string | null; date: string | null; due: string | null; proof: string | null; lateDays: number; acc: string | null; items: string | null; important: boolean; /** Lama pengerjaan dari timer (SQL 076). */ time: string | null };
export type ActivityReport = NonNullable<Awaited<ReturnType<typeof buildActivityReport>>>;

/**
 * Boleh unduh laporan? Hanya akun yang paketnya membuka "ws_report" (bawaan: Plus / Pro AI / Trial).
 * Ridha 15 Des: akun Gratis fokus sebagai pekerja, jadi tetap tidak bisa unduh walaupun pemilik aktivitasnya Plus.
 */
export async function reportAllowed() {
  const acc = await getAccount();
  if (isAdmin(acc.role)) return true;
  const lim = await getLimit("ws_report");
  return lim === null || lim > 0;
}

export async function buildActivityReport(wsId: string, period: ReturnType<typeof reportPeriod>, skip: Set<string> = new Set()) {
  const supabase = await createClient();
  const { from, to } = period;
  const agendaArgs = [new Date(`${from}T00:00:00+07:00`).toISOString(), new Date(`${addDays(to, 1)}T00:00:00+07:00`).toISOString(), wsId] as const;
  // Semua bahan berangkat bersamaan (31 Des 2026), dibaca di bagiannya masing-masing. Haknya tetap dijaga aturan database.
  const itemsQ = start(supabase.from("ws_task_items").select("*").eq("workspace_id", wsId).order("sort").limit(8000));
  const followupsQ = start(supabase.from("ws_followups").select("*").eq("workspace_id", wsId).order("created_at").limit(2000));
  const reportsQ = start(supabase.from("ws_task_reports").select("*").eq("workspace_id", wsId).gte("report_date", from).lte("report_date", to).order("created_at", { ascending: false }).limit(500));
  const logsQ = start(getWsLogs(wsId, from, to));
  const finLinkQ = skip.has("keuangan") ? null : start(supabase.from("ws_fin_links").select("book_id").eq("workspace_id", wsId).maybeSingle());
  const agendaQ = skip.has("acara") ? null : start(getMyAgenda(...agendaArgs));
  const meetingsQ = skip.has("rapat")
    ? null
    : start(
        supabase
          .from("ws_meetings")
          .select("id, title, meet_date, started_at, ended_at, decided, secret, ws_meeting_people(status), ws_meeting_actions(status, ref_task)")
          .eq("workspace_id", wsId)
          .eq("status", "closed")
          .gte("meet_date", from)
          .lte("meet_date", to)
          .order("meet_date")
          .limit(100),
      );
  const data = await getWorkspace(wsId);
  if (!data) return null;
  const { ws, people, role, me, tasks, sections, goals, repeats } = data;
  const today = todayJakarta();
  const asOf = to < today ? addDays(to, 1) : today; // "terlambat" dinilai per akhir periode
  const manage = canManage(role);
  const ownerP = people.find((p) => p.role === "owner");
  const allowed = await reportAllowed();
  const nameOf = (uid: string | null | undefined) => (uid ? personName(people.find((p) => p.user_id === uid)) : "Belum ditentukan");
  const secName = (sid?: string | null) => sections?.find((s) => s.id === sid)?.name ?? null;
  const who = (t: TeamTask) => {
    const n = (t.helpers ?? []).filter((h) => h !== t.assignee_id).length;
    return n ? `${nameOf(t.assignee_id)} +${n}` : nameOf(t.assignee_id);
  };
  type AccTask = TeamTask & { reviewed_by?: string | null; reviewed_at?: string | null; review_count?: number | null; need_approval?: boolean | null };
  const T = tasks as AccTask[];
  const inRange = (d: string | null | undefined) => !!d && d >= from && d <= to;
  const st = (t: TeamTask) => t.status as string;

  // Poin checklist (judul grup tidak dihitung).
  const { data: itemRows } = await itemsQ;
  type It = { task_id: string; title: string; done: boolean; done_at: string | null; is_heading?: boolean | null; assignee_id?: string | null; proof_kind?: string | null; proof_value?: string | null; proof_at?: string | null; proof_by?: string | null };
  const allItems = (itemRows ?? []) as It[];
  const items = allItems.filter((i) => !isHead(i));
  const itemsOf = (tid: string) => items.filter((i) => i.task_id === tid);
  const itemLine = (tid: string) => {
    const l = itemsOf(tid);
    return l.length ? `${l.filter((i) => i.done).length}/${l.length} poin` : null;
  };

  const doneIn = T.filter((t) => st(t) === "done" && inRange(jktDay(t.done_at)));
  const review = T.filter((t) => st(t) === "review" && !t.archived);
  const openAll = T.filter((t) => st(t) === "open" && !t.archived && t.plan_date <= to);
  const late = openAll.filter((t) => isLate(t, asOf));
  const notLate = openAll.filter((t) => !isLate(t, asOf));
  const closedIn = T.filter((t) => st(t) === "closed" && inRange(jktDay(t.updated_at)));
  const createdIn = T.filter((t) => inRange(jktDay(t.created_at))).length;
  const daysBetween = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000));
  const lateDone = doneIn.filter((t) => (t.due_date ?? t.plan_date) < jktDay(t.done_at));
  const base = doneIn.length + openAll.length + review.length;
  const pct = base ? Math.round((doneIn.length / base) * 100) : 0;
  const onTime = doneIn.length ? Math.round(((doneIn.length - lateDone.length) / doneIn.length) * 100) : null;

  const toRow = (t: AccTask, kind: "done" | "late" | "open"): ReportTask => {
    const due = t.due_date ?? t.plan_date;
    return {
      title: t.title,
      who: who(t),
      area: secName(t.section_id),
      date: kind === "done" ? jktDay(t.done_at) : t.plan_date,
      due,
      proof: t.proof_link ?? null,
      lateDays: kind === "late" ? daysBetween(due, asOf) : kind === "done" ? daysBetween(due, jktDay(t.done_at)) : 0,
      acc: t.reviewed_by ? `ACC ${nameOf(t.reviewed_by)}${t.review_count ? ` · ${t.review_count}x dikembalikan` : ""}` : null,
      items: itemLine(t.id),
      important: !!t.important,
      time: (t.work_seconds ?? 0) > 0 ? fmtDurShort(t.work_seconds ?? 0) : null,
    };
  };

  const active = people.filter((p) => p.status === "active");
  const perPerson = active
    .map((p) => {
      const mine = (l: TeamTask[]) => l.filter((t) => onTask(t, p.user_id)).length;
      const d = mine(doneIn), o = mine(notLate), l = mine(late), r = mine(review);
      const pts = items.filter((i) => i.assignee_id === p.user_id && i.done && inRange(jktDay(i.done_at))).length;
      const total = d + o + l + r;
      return { name: personName(p), role: p.role, done: d, open: o, late: l, review: r, points: pts, pct: total ? Math.round((d / total) * 100) : 0 };
    })
    .filter((p) => p.done + p.open + p.late + p.review + p.points > 0)
    .sort((a, b) => b.done - a.done || a.late - b.late);

  const areas = [...(sections ?? []).map((s) => ({ id: s.id, name: s.name })), { id: "", name: `Tanpa ${levelName(ws).toLowerCase()}` }]
    .map((g) => {
      const of = (l: TeamTask[]) => l.filter((t) => (t.section_id && secName(t.section_id) ? t.section_id : "") === g.id).length;
      const d = of(doneIn), o = of(notLate) + of(review), l = of(late);
      return { name: g.name, done: d, open: o, late: l, pct: d + o + l ? Math.round((d / (d + o + l)) * 100) : 0 };
    })
    .filter((g) => g.done + g.open + g.late > 0);

  // Checklist: poin yang dicentang dalam periode + tugas yang masih punya poin terbuka.
  const pointsDone = items.filter((i) => i.done && inRange(jktDay(i.done_at))).length;
  const checklist = [...openAll, ...review, ...doneIn]
    .map((t) => ({ title: t.title, who: who(t), done: itemsOf(t.id).filter((i) => i.done).length, total: itemsOf(t.id).length, status: st(t) }))
    .filter((c) => c.total > 0)
    .slice(0, 30);

  // Rekap checklist mendalam: tiap tugas, tiap poin (siapa, kapan, bukti), dikelompokkan per judul grup.
  const dayLabel = (d: string | null) => (d ? d.split("-").reverse().slice(0, 2).join("/") : null);
  const checklistDetail = [...doneIn, ...review, ...openAll]
    .map((t) => {
      const raw = allItems.filter((i) => i.task_id === t.id);
      const real = raw.filter((i) => !isHead(i));
      let group: string | null = null;
      const rows = raw.map((i) => {
        if (isHead(i)) {
          group = plainTitle(i.title);
          return { head: true as const, title: group, done: false, who: "", at: null as string | null, proof: false, group: null as string | null };
        }
        return { head: false as const, title: plainTitle(i.title), done: i.done, who: i.done ? nameOf(i.assignee_id ?? i.proof_by) : i.assignee_id ? nameOf(i.assignee_id) : "", at: i.done ? dayLabel(jktDay(i.done_at)) : null, proof: !!i.proof_value, group };
      });
      const d = real.filter((i) => i.done).length;
      return { title: t.title, who: who(t), status: st(t), done: d, total: real.length, pct: real.length ? Math.round((d / real.length) * 100) : 0, withProof: real.filter((i) => i.proof_value).length, rows };
    })
    .filter((c) => c.total > 0)
    .slice(0, 40);
  const cl = {
    tasks: checklistDetail.length,
    points: checklistDetail.reduce((n, c) => n + c.total, 0),
    done: checklistDetail.reduce((n, c) => n + c.done, 0),
    proofs: checklistDetail.reduce((n, c) => n + c.withProof, 0),
  };

  // Tugas Rutin (SQL 054 + 077): tiap jadwal dalam periode = tepat waktu / selesai terlambat / terlewat.
  // Yang masih berjalan, menunggu ACC, atau dibatalkan pemilik belum/tidak dihitung.
  const runState = (t: AccTask): "ontime" | "late" | "missed" | null => {
    if (st(t) === "done") {
      if (t.late_state === "late" || t.late_state === "accepted") return "late";
      if (t.late_state === "ontime") return "ontime";
      return jktDay(t.done_at) > (t.repeat_date ?? t.plan_date) ? "late" : "ontime";
    }
    if (st(t) === "closed") return t.late_state === undefined || t.late_state === "missed" ? "missed" : null;
    return null;
  };
  const runs = T.filter((t) => t.repeat_id && inRange(t.repeat_date ?? t.plan_date)).map((t) => ({ t, s: runState(t) })).filter((x) => x.s !== null);
  const tally = (l: typeof runs) => {
    const ontime = l.filter((x) => x.s === "ontime").length;
    const lateN = l.filter((x) => x.s === "late").length;
    const missed = l.filter((x) => x.s === "missed").length;
    const total = l.length;
    return { total, done: ontime + lateN, ontime, late: lateN, missed, pct: total ? Math.round(((ontime + lateN) / total) * 100) : 0 };
  };
  const routines = (repeats ?? [])
    .map((r) => ({ title: r.title, who: nameOf(r.assignee_id), ...tally(runs.filter((x) => x.t.repeat_id === r.id)) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => a.pct - b.pct);
  // Per orang: tepat waktu, terlambat, terlewat.
  const routinePeople = [...new Set(runs.map((x) => x.t.assignee_id ?? ""))]
    .map((uid) => ({ name: nameOf(uid || null), ...tally(runs.filter((x) => (x.t.assignee_id ?? "") === uid)) }))
    .sort((a, b) => b.ontime - a.ontime || a.missed - b.missed);

  // Tindak lanjut (SQL 120): yang ditulis atau beres dalam periode, plus yang masih terbuka sampai akhir periode.
  const { data: fuRows } = await followupsQ;
  const followups = ((fuRows ?? []) as Followup[])
    .filter((x) => jktDay(x.created_at) <= to && (!x.done || jktDay(x.done_at) >= from))
    .sort(byFollowup)
    .slice(0, 200)
    .map((x) => {
      const done = x.done && jktDay(x.done_at) <= to;
      return { title: x.title, who: nameOf(x.assignee_id), from: x.task_title, due: x.due_date, done, late: !done && !!x.due_date && x.due_date < asOf, at: done ? jktDay(x.done_at) : null };
    });

  // Lapor belum selesai (SQL 124): yang dilaporkan dalam periode ini, tanpa yang sudah diganti laporan baru.
  const { data: unRows } = await reportsQ;
  const unfinished = ((unRows ?? []) as UnfinishedReport[])
    .filter((x) => x.decision !== "replaced")
    .slice(0, 200)
    .map((x) => ({ title: x.task_title, who: nameOf(x.user_id), date: x.report_date, kind: x.kind, text: plainEmoji(kindText(x)), note: x.kind === "points" ? pointsText(x.points) : x.note, blocked: x.kind === "blocked" || !!x.points?.some((p) => p.do === "blocked"), items: x.items_total ? `${x.items_total - x.items_left}/${x.items_total}` : null, decision: plainEmoji(decisionText(x) ?? "") || null }));

  const goalRows = goals
    .filter((g) => g.status !== "dropped")
    .map((g) => ({
      title: g.title,
      current: g.current_value,
      target: g.target_value,
      unit: g.unit,
      due: g.due_date,
      achieved: g.status === "achieved",
      pct: g.target_value ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : g.status === "achieved" ? 100 : 0,
    }));

  const taskProofs = doneIn.filter((t) => t.proof_link || t.proof_note).map((t) => ({ title: t.title, who: who(t), date: jktDay(t.done_at), link: t.proof_link ?? null, note: t.proof_note ?? null }));
  // Bukti per poin checklist (SQL 068): foto/video/dokumen/link → link; lokasi → Google Maps; angka/catatan → teks.
  const taskTitle = new Map(T.map((t) => [t.id, t.title]));
  const itemProofs = items
    .filter((i) => i.proof_value && taskTitle.has(i.task_id) && inRange(jktDay(i.proof_at ?? i.done_at)))
    .map((i) => {
      const k = proofKindOf(i);
      const link = proofHref(k, i.proof_value);
      const label = k ? `${PROOF_KINDS[k].icon} ${PROOF_KINDS[k].label}: ` : "";
      return {
        title: `${taskTitle.get(i.task_id)} › ${plainTitle(i.title)}`,
        who: nameOf(i.proof_by ?? i.assignee_id),
        date: jktDay(i.proof_at ?? i.done_at),
        link: k === "lokasi" ? null : link,
        note: k === "lokasi" || !link ? `${label}${proofText(k, i.proof_value)}${k === "lokasi" && link ? ` ${link}` : ""}` : null,
      };
    });
  const proofs = [...taskProofs, ...itemProofs].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

  const agenda = !agendaQ
    ? []
    : (await agendaQ).map((a) => ({
        title: a.title,
        when: a.starts_at,
        allDay: a.all_day,
        place: a.location,
      }));

  // Catatan rapat (SQL 072): rapat yang selesai di periode ini + progres tindak lanjutnya.
  let meetings: { title: string; date: string; minutes: number | null; present: number; decisions: string[]; actions: number; actionsDone: number; secret: boolean }[] = [];
  if (meetingsQ) {
    const { data: mt } = await meetingsQ;
    type M = { title: string; meet_date: string; started_at: string | null; ended_at: string | null; decided: string | null; secret: boolean; ws_meeting_people: { status: string }[]; ws_meeting_actions: { status: string; ref_task: string | null }[] };
    meetings = ((mt ?? []) as M[]).map((m) => {
      const acts = (m.ws_meeting_actions ?? []).filter((a) => a.status === "done" && a.ref_task);
      return {
        title: m.title,
        date: m.meet_date,
        minutes: m.started_at && m.ended_at ? Math.round((Date.parse(m.ended_at) - Date.parse(m.started_at)) / 60000) : null,
        present: (m.ws_meeting_people ?? []).filter((p) => p.status === "hadir").length,
        decisions: (m.decided ?? "").split(/\n+/).map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter(Boolean),
        actions: acts.length,
        actionsDone: acts.filter((a) => T.find((t) => t.id === a.ref_task)?.status === "done").length,
        secret: !!m.secret,
      };
    });
  }

  // Keuangan dari buku yang terhubung (hanya bila saya boleh melihat laporannya).
  let finance: null | {
    book: string;
    kind: string;
    opening: number;
    closing: number;
    income: number;
    expense: number;
    pl: { rev: number; cogs: number; gross: number; op: number; net: number } | null;
    topIn: { label: string; amount: number }[];
    topOut: { label: string; amount: number }[];
    count: number;
  } = null;
  let project: null | { value: number; paid: number; costs: number; due: number; profit: number } = null;
  if (manage && finLinkQ) {
    const scopesQ = start(getScopes());
    try {
      // Buku yang terhubung (SQL 070: satu buku bisa dipakai beberapa aktivitas), atau tautan lama.
      const { data: lk } = await finLinkQ;
      const { data: bk } = lk?.book_id
        ? await supabase.from("fin_books").select("id, kind").eq("id", lk.book_id).eq("archived", false).maybeSingle()
        : await supabase.from("fin_books").select("id, kind").eq("workspace_id", wsId).eq("archived", false).limit(1).maybeSingle();
      const book = bk as { id: string; kind: string } | null;
      const scope = book ? (await scopesQ).find((s) => s.key === book.id) : undefined;
      if (scope) {
        const cf = await cashFlowRange(scope, from, addDays(to, 1));
        const set = new Set(scope.ids);
        const flowTx = cf.txs.filter((t) => t.kind !== "transfer");
        const sumBy = (kind: "in" | "out") => {
          const m = new Map<string, number>();
          for (const t of flowTx.filter((x) => x.kind === kind && x.pocket_id && set.has(x.pocket_id))) {
            const label = catInfo(t).label;
            m.set(label, (m.get(label) ?? 0) + t.amount);
          }
          return [...m.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);
        };
        const ins = sumBy("in"), outs = sumBy("out");
        const p = scope.business ? pl(cf.txs, set) : null;
        finance = {
          book: scope.label,
          kind: scope.business ? "Buku usaha" : scope.fund ? "Kas bersama" : "Buku",
          opening: cf.opening,
          closing: cf.closing,
          income: ins.reduce((n, x) => n + x.amount, 0),
          expense: outs.reduce((n, x) => n + x.amount, 0),
          pl: p ? { rev: p.rev, cogs: p.cogs, gross: p.gross, op: p.op, net: p.net } : null,
          topIn: ins.slice(0, 6),
          topOut: outs.slice(0, 8),
          count: cf.txs.length,
        };
      }
    } catch (e) {
      console.error("laporan keuangan", e);
    }
    if (ws.kind === "project" && role === "owner") {
      const d = await getDeal(wsId).catch(() => null);
      if (d?.deal) {
        project = { value: d.sum.value, paid: d.sum.paid, costs: d.sum.cost, due: d.sum.left, profit: d.sum.net };
      }
    }
  }

  // Tim di bawah (Aktivitas Induk).
  let children: { name: string; members: number; done: number; open: number; late: number; pct: number }[] = [];
  if (manage && !skip.has("bawah")) {
    const kids = await getChildren(wsId).catch(() => null);
    const act = (kids?.children ?? []).filter((c) => c.status === "active" && !c.archived).slice(0, 20);
    children = (
      await Promise.all(
        act.map(async (c) => {
          const list = (await getChildTasks(wsId, c.id)) ?? [];
          const d = list.filter((t) => t.status === "done" && inRange(jktDay(t.done_at))).length;
          const open = list.filter((t) => t.status === "open" && t.plan_date <= to);
          const l = open.filter((t) => t.plan_date < asOf || (!!t.due_date && t.due_date < asOf)).length;
          return { name: c.name, members: c.members, done: d, open: open.length - l, late: l, pct: d + open.length ? Math.round((d / (d + open.length)) * 100) : 0 };
        }),
      )
    ).sort((a, b) => b.late - a.late);
  }

  // Jam kerja & presensi dari timer "Mulai kerjakan" (SQL 076). Data dibaca sesuai hak pengguna.
  const logs = (await logsQ) ?? [];
  const att = attendance(logs);
  const pomos = (await getPomodoros({ wsId, from, to, limit: 5000 })) ?? [];
  const work = {
    total: logs.length ? fmtDur([...secondsByUser(logs).values()].reduce((a, b) => a + b, 0), false) : null,
    people: [...secondsByUser(logs)]
      .sort((a, b) => b[1] - a[1])
      .map(([uid, sec]) => {
        const days = new Set(att.filter((a) => a.user_id === uid).map((a) => a.day)).size;
        return { name: nameOf(uid), hours: fmtDur(sec, false), days, avg: fmtDurShort(days ? sec / days : 0), tasks: new Set(logs.filter((l) => l.user_id === uid).map((l) => l.task_id)).size, cycles: pomos.filter((p) => p.user_id === uid).length };
      }),
    days: att
      .slice(0, 400)
      .map((a) => ({ day: a.day, name: nameOf(a.user_id), first: clock(a.first), last: a.running ? "masih bekerja" : clock(a.last), total: fmtDurShort(a.seconds), tasks: a.tasks, auto: a.auto })),
  };

  // Sorotan otomatis (kalimat pendek, tanpa AI).
  const highlights: string[] = [];
  if (doneIn.length) highlights.push(`${doneIn.length} tugas selesai${onTime !== null ? `, ${onTime}% tepat waktu` : ""}.`);
  const star = perPerson[0];
  if (star && star.done > 0) highlights.push(`Paling banyak menyelesaikan: ${star.name} (${star.done} tugas).`);
  if (late.length) highlights.push(`${late.length} tugas terlambat perlu perhatian.`);
  else if (openAll.length) highlights.push("Tidak ada tugas yang terlambat. Pertahankan!");
  if (review.length) highlights.push(`${review.length} tugas menunggu ACC.`);
  const unBlocked = unfinished.filter((x) => x.blocked).length;
  if (unfinished.length) highlights.push(`${unfinished.length} laporan pekerjaan belum selesai${unBlocked ? `, ${unBlocked} karena ada kendala` : ""}.`);
  const fuLate = followups.filter((x) => x.late).length;
  if (followups.length) highlights.push(`${followups.filter((x) => x.done).length} dari ${followups.length} tindak lanjut sudah beres${fuLate ? `, ${fuLate} terlambat` : ""}.`);
  if (work.total) highlights.push(`Total jam kerja tercatat: ${work.total}${work.people[0] ? ` (terbanyak ${work.people[0].name}, ${work.people[0].hours})` : ""}.`);
  const missedRuns = runs.filter((x) => x.s === "missed").length;
  if (missedRuns) highlights.push(`${missedRuns} jadwal tugas rutin terlewat${runs.some((x) => x.s === "late") ? `, ${runs.filter((x) => x.s === "late").length} selesai terlambat` : ""}.`);
  const weakRoutine = routines.find((r) => r.pct < 70);
  if (weakRoutine) highlights.push(`Tugas rutin "${weakRoutine.title}" baru ${weakRoutine.pct}% konsisten.`);
  if (finance) highlights.push(`Keuangan: masuk ${finance.income.toLocaleString("id-ID")}, keluar ${finance.expense.toLocaleString("id-ID")}.`);

  // Analisa otomatis (tanpa AI): perbandingan dengan periode sebelumnya + temuan + saran.
  const spanDays = daysBetween(from, to) + 1;
  const pTo = addDays(from, -1), pFrom = addDays(from, -spanDays);
  const prevDone = T.filter((t) => st(t) === "done" && !!jktDay(t.done_at) && jktDay(t.done_at) >= pFrom && jktDay(t.done_at) <= pTo).length;
  const trend = prevDone ? Math.round(((doneIn.length - prevDone) / prevDone) * 100) : null;
  type Insight = { tone: "good" | "warn" | "bad"; title: string; text: string };
  const insights: Insight[] = [];
  if (trend !== null) insights.push(trend >= 0 ? { tone: "good", title: `Produktivitas naik ${trend}%`, text: `${doneIn.length} tugas selesai, periode sebelumnya ${prevDone}.` } : { tone: trend <= -30 ? "bad" : "warn", title: `Produktivitas turun ${Math.abs(trend)}%`, text: `${doneIn.length} tugas selesai, periode sebelumnya ${prevDone}. Cek hambatan tim.` });
  if (onTime !== null) insights.push(onTime >= 85 ? { tone: "good", title: `Disiplin tenggat ${onTime}%`, text: "Hampir semua tugas selesai sebelum tenggat." } : { tone: onTime >= 60 ? "warn" : "bad", title: `Hanya ${onTime}% tepat waktu`, text: `${lateDone.length} tugas selesai setelah tenggat. Pertimbangkan tenggat yang lebih realistis.` });
  if (late.length) {
    const worst = [...perPerson].sort((a, b) => b.late - a.late)[0];
    insights.push({ tone: late.length >= 5 ? "bad" : "warn", title: `${late.length} tugas masih terlambat`, text: worst?.late ? `Terbanyak pada ${worst.name} (${worst.late}). Perlu dibantu atau dibagi ulang.` : "Segera tentukan tindak lanjutnya." });
  }
  const weakArea = [...areas].filter((a) => a.done + a.open + a.late >= 2).sort((a, b) => a.pct - b.pct)[0];
  if (weakArea && weakArea.pct < 50) insights.push({ tone: "warn", title: `${weakArea.name} paling tertinggal`, text: `Baru ${weakArea.pct}% selesai (${weakArea.done} selesai, ${weakArea.late + weakArea.open} belum).` });
  if (cl.points) {
    const cp = Math.round((cl.done / cl.points) * 100);
    insights.push({ tone: cp >= 70 ? "good" : "warn", title: `Checklist ${cp}% tercentang`, text: `${cl.done} dari ${cl.points} poin di ${cl.tasks} tugas${cl.proofs ? `, ${cl.proofs} poin sudah ber-bukti` : ""}.` });
    const stuck = checklistDetail.filter((c) => c.status === "open" && c.total >= 3 && c.pct < 30).length;
    if (stuck) insights.push({ tone: "warn", title: `${stuck} tugas checklist belum bergerak`, text: "Poin checklist baru sedikit tercentang. Cek apakah tugasnya terlalu besar." });
  }
  if (routines.length) {
    const avg = Math.round(routines.reduce((n, x) => n + x.pct, 0) / routines.length);
    insights.push({ tone: avg >= 80 ? "good" : avg >= 50 ? "warn" : "bad", title: `Konsistensi rutin ${avg}%`, text: missedRuns ? `${missedRuns} jadwal terlewat.` : "Semua jadwal berjalan." });
  }
  if (review.length >= 3) insights.push({ tone: "warn", title: `${review.length} tugas menunggu ACC`, text: "Segera ACC supaya tim tidak tertahan." });
  const loadMax = perPerson.length > 1 ? [...perPerson].sort((a, b) => b.done + b.open + b.late - (a.done + a.open + a.late))[0] : null;
  const loadTotal = perPerson.reduce((n, x) => n + x.done + x.open + x.late, 0);
  if (loadMax && loadTotal >= 8 && (loadMax.done + loadMax.open + loadMax.late) / loadTotal > 0.6) insights.push({ tone: "warn", title: "Beban kerja timpang", text: `${loadMax.name} memegang ${Math.round(((loadMax.done + loadMax.open + loadMax.late) / loadTotal) * 100)}% tugas. Pertimbangkan membagi ulang.` });
  const heroes: { label: string; value: string; note: string; tone: "good" | "warn" | "bad" | "brand" }[] = [
    { label: "Progres", value: `${pct}%`, note: `${doneIn.length} dari ${base} tugas`, tone: "brand" },
    { label: "Tepat waktu", value: onTime === null ? "-" : `${onTime}%`, note: onTime === null ? "belum ada yang selesai" : `${lateDone.length} selesai telat`, tone: onTime === null ? "warn" : onTime >= 80 ? "good" : onTime >= 60 ? "warn" : "bad" },
    { label: "Poin checklist", value: String(pointsDone), note: "dicentang periode ini", tone: "good" },
    { label: "Terlambat", value: String(late.length), note: late.length ? "perlu tindakan" : "aman", tone: late.length ? "bad" : "good" },
  ];

  const { data: meProf } = await supabase.from("profiles").select("full_name").eq("id", me).maybeSingle();

  return {
    allowed,
    manage,
    ws: { id: ws.id, name: ws.name, icon: wsIcon(ws), kind: wsKindLabel(ws), level: levelName(ws), description: ws.description, owner: personName(ownerP), members: active.length },
    period,
    by: (meProf as { full_name?: string | null } | null)?.full_name || "Anggota",
    made: new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    skip: [...skip],
    summary: { done: doneIn.length, open: notLate.length, late: late.length, review: review.length, closed: closedIn.length, created: createdIn, pct, onTime, lateDone: lateDone.length, pointsDone },
    highlights,
    people: perPerson,
    work,
    areas,
    done: doneIn.sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? "")).map((t) => toRow(t, "done")),
    late: late.sort((a, b) => (a.due_date ?? a.plan_date).localeCompare(b.due_date ?? b.plan_date)).map((t) => toRow(t, "late")),
    open: [...review.map((t) => ({ ...toRow(t, "open"), acc: "Menunggu ACC" })), ...notLate.sort((a, b) => a.plan_date.localeCompare(b.plan_date)).map((t) => toRow(t, "open"))],
    checklist,
    checklistDetail,
    checklistSum: cl,
    insights,
    heroes,
    trend,
    prevDone,
    routines,
    routinePeople,
    followups,
    unfinished,
    goals: goalRows,
    proofs,
    agenda,
    meetings,
    finance,
    project,
    children,
  };
}
