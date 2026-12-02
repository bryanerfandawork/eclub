import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getAccount, getLimit, isAdmin } from "./plans";
import type { Agenda, AgendaPerson, GuestStatus, MyAgenda } from "./agenda-shared";
export * from "./agenda-shared";

/** SQL 042 sudah dijalankan? */
export const agendaReady = cache(async () => {
  if (isDemoMode) return true;
  const supabase = await createClient();
  const { error } = await supabase.from("agenda").select("id").limit(1);
  return !error;
});

type Row = Agenda & { agenda_guests?: { user_id: string; status: GuestStatus }[] | null };

/** Acara yang saya lihat (milik saya + undangan) yang mulai di antara from..to (ISO). */
export const getMyAgenda = cache(async (from: string, to: string, opts?: { ws?: string }): Promise<MyAgenda[]> => {
  if (isDemoMode) return demoAgenda().filter((a) => a.starts_at >= from && a.starts_at < to);
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  let q = supabase.from("agenda").select("*, agenda_guests(user_id, status)").gte("starts_at", from).lt("starts_at", to).order("starts_at").limit(400);
  if (opts?.ws) q = q.eq("workspace_id", opts.ws);
  const { data, error } = await q;
  if (error || !data) return [];
  const rows = data as Row[];
  const wsIds = [...new Set(rows.map((r) => r.workspace_id).filter((x): x is string => !!x))];
  const names: Record<string, string> = {};
  if (wsIds.length) {
    const { data: ws } = await supabase.from("workspaces").select("id, name").in("id", wsIds);
    for (const w of (ws ?? []) as { id: string; name: string }[]) names[w.id] = w.name;
  }
  return rows.map(({ agenda_guests, ...a }) => ({
    ...a,
    mine: a.owner_id === user.id,
    my: a.owner_id === user.id ? null : (agenda_guests?.find((g) => g.user_id === user.id)?.status ?? "invited"),
    ws_name: a.workspace_id ? (names[a.workspace_id] ?? null) : null,
  }));
});

/** Undangan acara yang belum dijawab (acara belum lewat). */
export async function getAgendaInvites(): Promise<MyAgenda[]> {
  const now = new Date(Date.now() - 6 * 3600_000).toISOString();
  const far = new Date(Date.now() + 400 * 86_400_000).toISOString();
  return (await getMyAgenda(now, far)).filter((a) => !a.mine && a.my === "invited");
}

/** Satu acara lengkap dengan orang-orangnya. */
export async function getAgendaDetail(id: string) {
  if (isDemoMode || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const { user } = await getMe();
  if (!user) return null;
  const supabase = await createClient();
  const [{ data: a }, { data: ppl }] = await Promise.all([supabase.from("agenda").select("*").eq("id", id).maybeSingle(), supabase.rpc("agenda_people", { p_id: id })]);
  if (!a) return null;
  const ag = a as Agenda;
  const [ws, dream, task] = await Promise.all([
    ag.workspace_id ? supabase.from("workspaces").select("id, name").eq("id", ag.workspace_id).maybeSingle() : Promise.resolve({ data: null }),
    ag.dream_id ? supabase.from("dreams").select("id, title").eq("id", ag.dream_id).maybeSingle() : Promise.resolve({ data: null }),
    ag.task_id ? supabase.from("ws_tasks").select("id, title, workspace_id").eq("id", ag.task_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const people = (ppl ?? []) as AgendaPerson[];
  return {
    a: ag,
    me: user.id,
    mine: ag.owner_id === user.id,
    my: (people.find((p) => p.user_id === user.id && p.status !== "owner")?.status ?? null) as GuestStatus | null,
    people,
    ws: ws.data as { id: string; name: string } | null,
    dream: dream.data as { id: string; title: string } | null,
    task: task.data as { id: string; title: string; workspace_id: string } | null,
  };
}

/** Batas acara mendatang (paket gratis) + boleh sambung kalender (Plus). */
export const getAgendaAllowance = cache(async () => {
  const [acc, rawLimit, syncLimit] = await Promise.all([getAccount(), getLimit("agenda"), getLimit("calendar_sync")]);
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  // Staf (admin) diperlakukan seperti Plus.
  const limit = plus && acc.plan !== "plus" ? null : rawLimit;
  let used = 0;
  if (!isDemoMode && limit !== null) {
    const { user } = await getMe();
    const supabase = await createClient();
    const { count } = await supabase.from("agenda").select("id", { count: "exact", head: true }).eq("owner_id", user?.id ?? "").neq("source", "import").gte("starts_at", new Date().toISOString());
    used = count ?? 0;
  }
  return { plus, limit, used, left: limit === null ? null : Math.max(0, limit - used), sync: plus || syncLimit === null || syncLimit > 0 };
});

export type CalendarLink = { feed_token: string; import_url: string | null; last_import_at: string | null; last_error: string | null };

export async function getCalendarLink(): Promise<CalendarLink | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("calendar_links").select("feed_token, import_url, last_import_at, last_error").maybeSingle();
  return (data as CalendarLink | null) ?? null;
}

/** Aktivitas saya (belum diarsipkan) beserta anggotanya, untuk pilihan "bagian dari aktivitas" & undangan. */
export async function getAgendaWorkspaces(): Promise<{ id: string; name: string; people: { id: string; name: string }[] }[]> {
  if (isDemoMode) return [];
  const { getMyWorkspaces, personName } = await import("./team");
  const list = (await getMyWorkspaces()).filter((w) => !w.archived).slice(0, 15);
  const supabase = await createClient();
  return Promise.all(
    list.map(async (w) => {
      const { data } = await supabase.rpc("ws_people", { p_ws: w.id });
      const ppl = ((data ?? []) as { user_id: string; full_name: string | null; username: string | null; status: string }[]).filter((p) => p.status === "active");
      return { id: w.id, name: w.name, people: ppl.map((p) => ({ id: p.user_id, name: personName(p) })) };
    }),
  );
}

/** Contoh untuk mode demo (tampilan saja). */
function demoAgenda(): MyAgenda[] {
  const day = (n: number, t: string) => new Date(`${new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })}T${t}:00+07:00`).toISOString();
  const base = { owner_id: "demo", description: null, workspace_id: null, task_id: null, dream_id: null, remind: [60], source: "manual" as const, ext_uid: null, edited: false, created_at: day(0, "00:00"), updated_at: day(0, "00:00"), all_day: false, mine: true, my: null, ws_name: null };
  return [
    { ...base, id: "d1", title: "Rapat bulanan Toko Hijau", location: "Kantor, Jl. Nagan", starts_at: day(0, "19:30"), ends_at: day(0, "21:00"), ws_name: "Toko Hijau" },
    { ...base, id: "d2", title: "Kajian Ahad pagi", location: "Masjid Gedhe Kauman", starts_at: day(1, "05:30"), ends_at: day(1, "07:00"), mine: false, my: "invited" },
    { ...base, id: "d3", title: "Ketemu klien: desain kemasan", location: "https://meet.google.com/abc-defg-hij", starts_at: day(2, "10:00"), ends_at: null, source: "task", ws_name: "Project Kemasan" },
    { ...base, id: "d4", title: "Libur keluarga", location: null, starts_at: day(5, "00:00"), ends_at: null, all_day: true, source: "import" },
  ];
}
