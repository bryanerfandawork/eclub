"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToSubs } from "@/lib/push";
import { getAgendaAllowance } from "@/lib/agenda";
import { REMIND_OPTS, dayLabel, timeRange, wib } from "@/lib/agenda-shared";
import { safeCalendarUrl, syncCalendar } from "@/lib/calendar";
import type { FormState } from "./auth";

const DEMO = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Fitur Acara belum aktif. Admin perlu menjalankan SQL 042 dulu.";
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

function dbError(e: { message?: string; code?: string } | null, fallback: string) {
  if (!e) return fallback;
  if (e.code === "42883" || e.code === "42P01" || e.code === "PGRST202" || e.code === "PGRST205" || /does not exist|schema cache/i.test(e.message ?? "")) return NO_SQL;
  if (e.code === "P0001" && e.message) return e.message;
  return fallback;
}

async function me() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, uid: user?.id ?? "" };
}

function refresh(id?: string, ws?: string | null) {
  revalidatePath("/tim/acara");
  if (id) revalidatePath(`/tim/acara/${id}`);
  if (ws) revalidatePath(`/tim/${ws}`);
  revalidatePath("/tim");
  revalidatePath("/today");
}

/** Notifikasi HP ke orang-orang tertentu, dikirim setelah halaman selesai. */
function pushTo(ids: string[], title: string, body: string, url: string) {
  if (!ids.length) return;
  after(async () => {
    const admin = createAdminClient();
    if (!admin) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", ids);
    if (subs?.length) await sendPushToSubs(admin, subs, { title, body, url, tag: url }).catch(() => 0);
  });
}

/** Undang tamu: dari anggota Aktivitas (id) dan/atau username. Mengembalikan id yang baru diundang + pesan gagal. */
async function invite(supabase: Awaited<ReturnType<typeof createClient>>, id: string, ids: string[], usernames: string[]) {
  const before = new Set(((await supabase.from("agenda_guests").select("user_id").eq("agenda_id", id)).data ?? []).map((g) => g.user_id as string));
  const errors: string[] = [];
  if (ids.length) {
    const { error } = await supabase.rpc("agenda_add_guests", { p_id: id, p_users: ids });
    if (error) errors.push(dbError(error, "Sebagian tamu gagal diundang."));
  }
  for (const u of usernames) {
    const { error } = await supabase.rpc("agenda_invite", { p_id: id, p_username: u });
    if (error) errors.push(`@${u}: ${dbError(error, "gagal diundang")}`);
  }
  const after_ = ((await supabase.from("agenda_guests").select("user_id").eq("agenda_id", id)).data ?? []).map((g) => g.user_id as string);
  return { added: after_.filter((u) => !before.has(u)), errors };
}

const usernamesOf = (f: FormData) =>
  str(f, "usernames", 400)
    .split(/[\s,;]+/)
    .map((u) => u.replace(/^@/, "").toLowerCase())
    .filter((u) => /^[a-z0-9_.]{3,20}$/.test(u))
    .slice(0, 20);

/** Buat atau ubah acara. */
export async function saveAgenda(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  const title = str(f, "title", 120);
  const date = str(f, "date");
  const allDay = f.get("all_day") === "1";
  const start = str(f, "start");
  const end = str(f, "end");
  if (!title) return { error: "Tulis nama acaranya, mis. Rapat bulanan / Kelas Minggu pagi." };
  if (!isDate(date)) return { error: "Pilih tanggal acara." };
  if (!allDay && !isTime(start)) return { error: "Isi jam mulai, atau centang \"Sepanjang hari\"." };
  if (!allDay && end && !isTime(end)) return { error: "Jam selesai tidak valid." };
  const startsAt = wib(date, allDay ? "00:00" : start);
  let endsAt: string | null = !allDay && end ? wib(date, end) : null;
  // Selesai lewat tengah malam (mis. 22.00–01.00): jam selesai = besoknya.
  if (endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) endsAt = new Date(Date.parse(endsAt) + 86_400_000).toISOString();
  const remind = [...new Set(f.getAll("remind").map(Number).filter((m) => REMIND_OPTS.some(([v]) => v === m)))].sort((a, b) => b - a);
  const ws = isId(str(f, "workspace_id")) ? str(f, "workspace_id") : null;
  const row = {
    title,
    description: str(f, "description", 1000) || null,
    location: str(f, "location", 200) || null,
    starts_at: startsAt,
    ends_at: endsAt,
    all_day: allDay,
    workspace_id: ws,
    dream_id: isId(str(f, "dream_id")) ? str(f, "dream_id") : null,
    remind,
  };
  const { supabase, uid } = await me();
  if (!uid) return { error: "Silakan masuk dulu." };

  let agendaId = id;
  if (id) {
    if (!isId(id)) return { error: "Acara tidak ditemukan." };
    const { data: old } = await supabase.from("agenda").select("source, workspace_id, starts_at").eq("id", id).eq("owner_id", uid).maybeSingle();
    if (!old) return { error: "Hanya pembuat acara yang bisa mengubahnya." };
    const { error } = await supabase
      .from("agenda")
      .update({ ...row, ...(old.source === "import" ? { edited: true } : {}) })
      .eq("id", id);
    if (error) return { error: dbError(error, "Gagal menyimpan. Coba lagi.") };
    // Jadwal berubah: kabari tamu.
    if (old.starts_at !== startsAt) {
      const { data: g } = await supabase.from("agenda_guests").select("user_id, status").eq("agenda_id", id);
      const ids = (g ?? []).filter((x) => x.status !== "declined").map((x) => x.user_id as string);
      pushTo(ids, `🔁 Jadwal berubah: ${title}`, `${dayLabel(startsAt)}, ${timeRange(row)}`, `/tim/acara/${id}`);
    }
    if (old.workspace_id && old.workspace_id !== ws) revalidatePath(`/tim/${old.workspace_id}`);
  } else {
    const allow = await getAgendaAllowance();
    if (allow.left !== null && allow.left <= 0 && Date.parse(startsAt) > Date.now())
      return { error: allow.limit === 0 ? "Membuat acara adalah fitur Plus. Undangan acara dari orang lain tetap bisa Anda terima dengan akun gratis." : `Akun gratis bisa punya ${allow.limit} acara mendatang, dan jatahnya sudah terpakai. Hapus acara yang tidak jadi, atau upgrade ke Plus untuk acara tanpa batas.` };
    const task = isId(str(f, "task_id")) ? str(f, "task_id") : null;
    const { data, error } = await supabase
      .from("agenda")
      .insert({ ...row, owner_id: uid, task_id: task, source: task ? "task" : "manual" })
      .select("id")
      .single();
    if (error || !data) return { error: dbError(error, "Gagal membuat acara. Coba lagi.") };
    agendaId = data.id as string;
  }

  const guestIds = f.getAll("guest").map(String).filter(isId).slice(0, 100);
  const { added, errors } = await invite(supabase, agendaId, guestIds, usernamesOf(f));
  pushTo(added, "📅 Undangan acara", `${title} · ${dayLabel(startsAt)}, ${timeRange(row)}`, `/tim/acara/${agendaId}`);
  refresh(agendaId, ws);
  if (!id) redirect(`/tim/acara/${agendaId}?baru=1${errors.length ? `&gagal=${encodeURIComponent(errors.join(" · ").slice(0, 300))}` : ""}`);
  return errors.length ? { error: `Tersimpan, tapi: ${errors.join(" · ")}` } : { message: "Tersimpan ✓" };
}

/** Tambah tamu dari halaman detail. */
export async function inviteAgenda(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  if (!isId(id)) return { error: "Acara tidak ditemukan." };
  const { supabase } = await me();
  const ids = f.getAll("guest").map(String).filter(isId);
  const names = usernamesOf(f);
  if (!ids.length && !names.length) return { error: "Pilih orang atau tulis username-nya." };
  const { data: a } = await supabase.from("agenda").select("title, starts_at, ends_at, all_day").eq("id", id).maybeSingle();
  const { added, errors } = await invite(supabase, id, ids, names);
  if (a) pushTo(added, "📅 Undangan acara", `${a.title} · ${dayLabel(a.starts_at)}, ${timeRange(a)}`, `/tim/acara/${id}`);
  refresh(id);
  if (errors.length) return { error: errors.join(" · ") };
  return { message: added.length ? `${added.length} orang diundang ✓` : "Mereka sudah diundang sebelumnya." };
}

export async function deleteAgenda(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  if (!isId(id)) return;
  const { supabase, uid } = await me();
  const { data: a } = await supabase.from("agenda").select("title, workspace_id").eq("id", id).eq("owner_id", uid).maybeSingle();
  if (!a) return;
  const { data: g } = await supabase.from("agenda_guests").select("user_id, status").eq("agenda_id", id);
  await supabase.from("agenda").delete().eq("id", id);
  pushTo((g ?? []).filter((x) => x.status !== "declined").map((x) => x.user_id as string), `❌ Acara dibatalkan`, a.title, "/tim/acara");
  refresh(undefined, a.workspace_id);
  redirect("/tim/acara");
}

/** Tamu menjawab: hadir / mungkin / tidak. */
export async function respondAgenda(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const status = str(f, "status");
  if (!isId(id) || !["going", "maybe", "declined"].includes(status)) return;
  const { supabase, uid } = await me();
  await supabase.from("agenda_guests").update({ status }).eq("agenda_id", id).eq("user_id", uid);
  refresh(id);
}

/** Pembuat mengeluarkan tamu, atau tamu keluar sendiri. */
export async function removeGuest(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const user = str(f, "user");
  if (!isId(id) || !isId(user)) return;
  const { supabase, uid } = await me();
  await supabase.from("agenda_guests").delete().eq("agenda_id", id).eq("user_id", user);
  refresh(id);
  if (user === uid) redirect("/tim/acara");
}

/* ---------------- Sambung kalender ---------------- */

async function ensureLink(supabase: Awaited<ReturnType<typeof createClient>>, uid: string) {
  const { data, error } = await supabase.from("calendar_links").select("user_id").maybeSingle();
  if (error) return error;
  if (data) return null;
  const { error: e2 } = await supabase.from("calendar_links").insert({ user_id: uid });
  return e2;
}

/** Buat (atau buat ulang) tautan langganan .ics. */
export async function makeFeed(f: FormData) {
  if (isDemoMode) return;
  const { supabase, uid } = await me();
  const allow = await getAgendaAllowance();
  if (!uid || !allow.sync) return;
  await ensureLink(supabase, uid);
  if (f.get("reset") === "1") await supabase.from("calendar_links").update({ feed_token: crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8) }).eq("user_id", uid);
  revalidatePath("/tim/acara");
}

/** Simpan alamat iCal rahasia (Google Calendar, dll.) lalu langsung ambil acaranya. */
export async function saveImport(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const { supabase, uid } = await me();
  if (!uid) return { error: "Silakan masuk dulu." };
  const allow = await getAgendaAllowance();
  if (!allow.sync) return { error: "Sambung Google Calendar adalah fitur Plus." };
  const url = safeCalendarUrl(str(f, "url", 600));
  if (!url) return { error: "Alamat belum benar. Tempel alamat yang diawali https:// (Google: \"Alamat rahasia dalam format iCal\")." };
  const e1 = await ensureLink(supabase, uid);
  if (e1) return { error: dbError(e1, "Gagal menyimpan alamat kalender. Coba lagi.") };
  const { data, error } = await supabase.from("calendar_links").update({ import_url: url, last_error: null }).eq("user_id", uid).select("user_id");
  if (error || !data?.length) return { error: dbError(error, "Gagal menyimpan alamat kalender. Coba lagi, atau hubungi admin.") };
  refresh();
  const admin = createAdminClient();
  if (!admin) return { message: "Tersambung ✓ Acara akan diambil otomatis." };
  const res = await syncCalendar(admin, uid, url);
  refresh();
  return res.ok ? { message: `Tersambung ✓ ${res.count} acara (90 hari ke depan) masuk ke EClub.` } : { error: `Alamat tersimpan, tapi acaranya belum bisa diambil: ${res.error}` };
}

/** Ambil ulang acara dari Google Calendar sekarang juga. */
export async function syncNow(_: FormState, _f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const { supabase, uid } = await me();
  const allow = await getAgendaAllowance();
  if (!uid || !allow.sync) return { error: "Sambung Google Calendar adalah fitur Plus." };
  const { data } = await supabase.from("calendar_links").select("import_url").maybeSingle();
  const admin = createAdminClient();
  if (!data?.import_url) return { error: "Belum ada kalender yang tersambung." };
  if (!admin) return { error: "Server belum siap. Coba lagi nanti." };
  const res = await syncCalendar(admin, uid, data.import_url);
  refresh();
  return res.ok ? { message: `Selesai ✓ ${res.count} acara (90 hari ke depan) sudah sama dengan Google Calendar.` } : { error: res.error };
}

/** Putuskan impor: alamat dihapus, acara hasil impor yang belum diubah ikut dihapus. */
export async function stopImport() {
  if (isDemoMode) return;
  const { supabase, uid } = await me();
  await supabase.from("calendar_links").update({ import_url: null, last_error: null }).eq("user_id", uid);
  await supabase.from("agenda").delete().eq("owner_id", uid).eq("source", "import").eq("edited", false);
  refresh();
}
