import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AI_MODEL, aiConfigured } from "./ai";
import { sendPushToSubs } from "./push";
import { sendWa, waConfigured } from "./whatsapp";
import { tierOf, waAllowedTiers, waCan } from "./wa-inbox";
import { childrenText, needsHelp } from "./team-summary";
import type { ChildStats } from "./team-induk";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
type Prof = { id: string; full_name: string | null; whatsapp: string | null; plan: string | null; plan_expires_at: string | null; pro_until: string | null; role: string | null; wa_opt_in: boolean | null };
type Team = { id: string; name: string; members: number; stats: ChildStats; /** Rapat tercatat minggu lalu (SQL 072). */ meetings?: number };

/** Saran singkat AI untuk pimpinan Pro AI (2-3 kalimat). Termasuk paket Pro AI, tidak memotong kredit. */
async function aiAdvice(parent: string, teams: Team[]): Promise<string> {
  if (!aiConfigured()) return "";
  try {
    const res = await new Anthropic().messages.create({
      model: AI_MODEL,
      max_tokens: 400,
      system:
        "Anda penasihat yang hangat untuk seorang pimpinan di Indonesia. Dari angka tim berikut, tulis 2-3 kalimat pendek dalam bahasa Indonesia sederhana: tim mana yang paling perlu dibantu minggu ini dan satu langkah konkret, lalu satu pujian untuk tim terbaik. Tanpa markdown, tanpa daftar. Jangan mengarang data.",
      messages: [{ role: "user", content: `Aktivitas induk: ${parent}\n${childrenText(teams)}` }],
    });
    return res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text.trim().slice(0, 600) ?? "";
  } catch (e) {
    console.error("tim weekly ai", e);
    return "";
  }
}

/**
 * Ringkasan mingguan Aktivitas Induk (SQL 059), dikirim Senin pagi lewat cron harian:
 * lonceng + notifikasi HP untuk pemilik & Pengelola induk; pimpinan Pro AI yang mengaktifkan Asisten WA
 * juga mendapat WA lengkap dengan saran AI. Tidak dikirim dua kali (notification_log).
 */
export async function sendLeaderWeekly(admin: SupabaseClient, monday: string): Promise<{ pushed: number; wa: number }> {
  const out = { pushed: 0, wa: 0 };
  const { data: links, error } = await admin.from("ws_links").select("child_id, parent_id").eq("status", "active").limit(5000);
  if (error || !links?.length) return out;
  const parentIds = [...new Set(links.map((l) => l.parent_id as string))];
  const childIds = [...new Set(links.map((l) => l.child_id as string))];
  const since = new Date(Date.parse(`${monday}T00:00:00+07:00`) - 7 * 86_400_000).toISOString();
  const today = monday;
  const [{ data: wss }, { data: mems }, { data: tasks }] = await Promise.all([
    admin.from("workspaces").select("id, name, owner_id, archived").in("id", [...parentIds, ...childIds]),
    admin.from("workspace_members").select("workspace_id, user_id, role").in("workspace_id", [...parentIds, ...childIds]).eq("status", "active"),
    admin.from("ws_tasks").select("workspace_id, assignee_id, status, plan_date, due_date, done_at, archived").in("workspace_id", childIds).neq("status", "closed").limit(20000),
  ]);
  // Catatan rapat minggu lalu (SQL 072). Error = SQL belum dijalankan, abaikan.
  const { data: meets } = await admin.from("ws_meetings").select("workspace_id").in("workspace_id", childIds).eq("status", "closed").gte("meet_date", new Date(Date.parse(`${monday}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10)).lt("meet_date", monday).limit(5000);
  const meetN = (ws: string) => (meets ?? []).filter((m) => m.workspace_id === ws).length;
  const wsOf = new Map((wss ?? []).map((w) => [w.id as string, w as { id: string; name: string; owner_id: string; archived: boolean }]));
  const userIds = [...new Set([...(mems ?? []).map((m) => m.user_id as string)])];
  const profs = new Map<string, Prof>();
  for (let i = 0; i < userIds.length; i += 200) {
    const { data } = await admin.from("profiles").select("id, full_name, whatsapp, plan, plan_expires_at, pro_until, role, wa_opt_in").in("id", userIds.slice(i, i + 200));
    for (const p of (data ?? []) as Prof[]) profs.set(p.id, p);
  }
  const tiers = await waAllowedTiers(admin);
  const kind = `tim_mingguan_${monday}`;

  for (const pid of parentIds) {
    const parent = wsOf.get(pid);
    if (!parent || parent.archived) continue;
    const owner = profs.get(parent.owner_id);
    // Ringkasan tim di bawah = fitur Plus pemilik induk.
    if (!owner || (tierOf(owner) === "free" && owner.role !== "admin" && owner.role !== "super_admin")) continue;
    const teams: Team[] = links
      .filter((l) => l.parent_id === pid)
      .map((l) => wsOf.get(l.child_id as string))
      .filter((w): w is NonNullable<typeof w> => !!w && !w.archived)
      .map((w) => {
        const ts = (tasks ?? []).filter((t) => t.workspace_id === w.id && !t.archived);
        const open = ts.filter((t) => t.status === "open");
        const late = open.filter((t) => t.plan_date < today || (t.due_date && t.due_date < today));
        const per: Record<string, number> = {};
        for (const t of open) if (t.assignee_id) per[t.assignee_id] = (per[t.assignee_id] ?? 0) + 1;
        const top = Object.entries(per).sort((a, b) => b[1] - a[1])[0];
        return {
          id: w.id,
          name: w.name,
          members: (mems ?? []).filter((m) => m.workspace_id === w.id).length,
          meetings: meets ? meetN(w.id) : undefined,
          stats: {
            total: ts.length,
            done: ts.filter((t) => t.status === "done").length,
            open: open.length,
            late: late.length,
            done_week: ts.filter((t) => t.status === "done" && t.done_at && t.done_at >= since).length,
            busiest: top ? { name: (profs.get(top[0])?.full_name ?? "Anggota").split(" ")[0], open: top[1] } : null,
          },
        };
      });
    if (!teams.length) continue;
    const doneWeek = teams.reduce((n, t) => n + t.stats.done_week, 0);
    const lateAll = teams.reduce((n, t) => n + t.stats.late, 0);
    const help = needsHelp(teams);
    const title = `Ringkasan tim minggu lalu · ${parent.name}`.slice(0, 120);
    const meetAll = teams.reduce((n, t) => n + (t.meetings ?? 0), 0);
    const body = `${doneWeek} tugas selesai, ${lateAll} terlambat di ${teams.length} tim.${meets ? ` ${meetAll} rapat tercatat.` : ""}${help ? ` Perlu dibantu: ${help.name} (${help.stats.late} terlambat).` : " Semua tim on track 👏"}`;
    const url = `/tim/${pid}?tab=bawah`;
    const leaders = (mems ?? []).filter((m) => m.workspace_id === pid && (m.role === "owner" || m.role === "admin")).map((m) => m.user_id as string);
    const { data: logged } = await admin.from("notification_log").select("user_id").eq("kind", kind).in("user_id", leaders);
    const skip = new Set((logged ?? []).map((r) => r.user_id as string));
    const to = leaders.filter((u) => !skip.has(u));
    if (!to.length) continue;
    await admin.from("notifications").insert(to.map((u) => ({ user_id: u, title, body, url })));
    const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", to);
    if (subs?.length) out.pushed += await sendPushToSubs(admin, subs, { title: "📊 Ringkasan tim minggu lalu", body, url, tag: `tim-mingguan-${pid}` }).catch(() => 0);
    // WA + saran AI untuk pimpinan Pro AI yang mengaktifkan Asisten WA.
    const waTo = waConfigured() ? to.map((u) => profs.get(u)).filter((p): p is Prof => !!p?.whatsapp && !!p.wa_opt_in && tierOf(p) === "pro" && waCan(p, tiers)) : [];
    const advice = waTo.length ? await aiAdvice(parent.name, teams) : "";
    for (const p of waTo) {
      const name = (p.full_name || "Pimpinan").split(" ")[0];
      const lines = teams
        .sort((a, b) => b.stats.late - a.stats.late)
        .map((t) => `${t.stats.late ? "🔴" : "🟢"} *${t.name}*: ${t.stats.total ? Math.round((t.stats.done / t.stats.total) * 100) : 0}% · ${t.stats.done_week} selesai · ${t.stats.late} terlambat${t.meetings !== undefined ? ` · ${t.meetings} rapat` : ""}`)
        .join("\n");
      const ok = await sendWa(p.whatsapp as string, `Selamat pagi, ${name} 👋\nRingkasan tim minggu lalu di *${parent.name}*:\n\n${lines}${advice ? `\n\n✨ Saran AI:\n${advice}` : ""}\n\nRincian: ${SITE}${url}`);
      if (ok) out.wa++;
      await new Promise((r) => setTimeout(r, 700));
    }
    await admin.from("notification_log").insert(to.map((u) => ({ user_id: u, kind, status: "sent" })));
  }
  return out;
}
