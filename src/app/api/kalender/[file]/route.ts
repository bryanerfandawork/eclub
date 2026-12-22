import { createAdminClient } from "@/lib/supabase/admin";
import { buildIcs } from "@/lib/calendar";
import { SITE } from "@/lib/share";
import type { Agenda } from "@/lib/agenda-shared";
import { addDays } from "@/lib/reminder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tautan langganan kalender pribadi: /api/kalender/<kunci>.ics
 * Google/Apple Calendar membuka tautan ini berkala dan menampilkan acara EClub (milik sendiri + undangan yang tidak ditolak).
 * Fitur Plus: bila Plus berakhir, kalender tetap terbaca tapi kosong.
 */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const token = (await params).file.replace(/\.ics$/i, "");
  const empty = new Response("Not found", { status: 404 });
  if (!/^[0-9a-f]{20,80}$/.test(token)) return empty;
  const admin = createAdminClient();
  if (!admin) return empty;
  const { data: link } = await admin.from("calendar_links").select("user_id").eq("feed_token", token).maybeSingle();
  if (!link) return empty;
  const uid = link.user_id as string;
  // Penanda "sudah tersambung": catat saat aplikasi kalender (bukan browser biasa) mengambil tautan ini. Butuh SQL 055.
  if (/google|calendar|dataaccessd|ical|outlook|caldav/i.test(req.headers.get("user-agent") ?? "")) {
    await admin.from("calendar_links").update({ feed_seen_at: new Date().toISOString() }).eq("user_id", uid);
  }

  const [{ data: prof }, { data: feat }] = await Promise.all([
    admin.from("profiles").select("plan, plan_expires_at, role").eq("id", uid).maybeSingle(),
    admin.from("plan_features").select("free_limit").eq("key", "calendar_sync").maybeSingle(),
  ]);
  const plus = (prof?.plan === "plus" && (!prof.plan_expires_at || Date.parse(prof.plan_expires_at) > Date.now())) || prof?.role === "admin" || prof?.role === "super_admin";
  const allowed = plus || (feat?.free_limit ?? 0) !== 0;

  let list: (Agenda & { note?: string })[] = [];
  if (allowed) {
    const from = new Date(Date.now() - 60 * 86_400_000).toISOString();
    const to = new Date(Date.now() + 400 * 86_400_000).toISOString();
    const { data: guestOf } = await admin.from("agenda_guests").select("agenda_id, status").eq("user_id", uid).neq("status", "declined").limit(500);
    const ids = (guestOf ?? []).map((g) => g.agenda_id as string);
    const [{ data: own }, { data: inv }] = await Promise.all([
      // Acara hasil impor dari kalender itu sendiri tidak dikirim balik (supaya tidak dobel).
      admin.from("agenda").select("*").eq("owner_id", uid).neq("source", "import").gte("starts_at", from).lt("starts_at", to).limit(1000),
      ids.length ? admin.from("agenda").select("*").in("id", ids).gte("starts_at", from).lt("starts_at", to) : Promise.resolve({ data: [] }),
    ]);
    list = [...((own ?? []) as Agenda[]), ...((inv ?? []) as Agenda[]).map((a) => ({ ...a, note: "Undangan acara di EClub" }))];
  }
  // Jatuh tempo dari menu Pengingat (SQL 118) sebagai acara seharian.
  if (allowed) {
    const { data: rem } = await admin.from("reminders").select("id, title, emoji, due_date").eq("user_id", uid).eq("status", "active").limit(300);
    for (const r of (rem ?? []) as { id: string; title: string; emoji: string; due_date: string }[]) {
      list.push({ id: r.id, title: `${r.emoji} ${r.title}`, starts_at: `${r.due_date}T00:00:00+07:00`, ends_at: `${addDays(r.due_date, 1)}T00:00:00+07:00`, all_day: true, note: "Pengingat EClub", link: `/pengingat/${r.id}`, updated_at: new Date().toISOString() } as unknown as Agenda);
    }
  }
  return new Response(buildIcs(list, SITE), {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=300", "content-disposition": 'inline; filename="eclub.ics"' },
  });
}
