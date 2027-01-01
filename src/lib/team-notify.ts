import "server-only";
import { after } from "next/server";
import { createAdminClient } from "./supabase/admin";
import { createClient } from "./supabase/server";
import { sendPushToSubs } from "./push";

/**
 * Kirim pemberitahuan ke anggota tim: masuk ke lonceng di aplikasi (lewat fungsi database yang
 * memastikan penerima satu tim) + notifikasi HP. Pengirim tidak ikut menerima.
 */
export async function notifyTeam(ws: string, users: (string | null | undefined)[], me: string, title: string, body: string, url: string, tag?: string) {
  const ids = [...new Set(users.filter((u): u is string => !!u && u !== me))];
  if (!ids.length) return;
  // Lonceng + notifikasi HP dikirim sesudah jawaban ke tombol terkirim (20 Des), supaya tombol tidak menunggu.
  after(async () => {
    const supabase = await createClient();
    const { data: n } = await supabase.rpc("ws_notify", { p_ws: ws, p_users: ids, p_title: title, p_body: body, p_url: url });
    if (!n) return;
    const admin = createAdminClient();
    if (!admin) return;
    // Notifikasi HP hanya untuk anggota aktivitas ini (sama seperti lonceng), bukan sembarang id yang dikirim.
    const { data: mem } = await admin.from("workspace_members").select("user_id").eq("workspace_id", ws).in("user_id", ids);
    const to = (mem ?? []).map((m) => m.user_id as string);
    if (!to.length) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", to);
    // Tag per tujuan: kabar dari tugas yang berbeda tidak saling menimpa di HP.
    if (subs?.length) await sendPushToSubs(admin, subs, { title, body, url, tag: tag ?? `tim-${url.split("#")[0]}` }).catch(() => 0);
  });
}

/** Notifikasi HP undangan acara: hanya ke orang yang benar-benar tercatat sebagai tamu acara itu. */
export function pushAgendaGuests(agenda: string, users: (string | null | undefined)[], title: string, body: string, url: string) {
  const ids = [...new Set(users.filter((u): u is string => !!u))];
  if (!ids.length) return;
  after(async () => {
    const admin = createAdminClient();
    if (!admin) return;
    const { data: g } = await admin.from("agenda_guests").select("user_id").eq("agenda_id", agenda).in("user_id", ids);
    const to = (g ?? []).map((x) => x.user_id as string);
    if (!to.length) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", to);
    if (subs?.length) await sendPushToSubs(admin, subs, { title, body, url, tag: url }).catch(() => 0);
  });
}

/** Notifikasi HP saja (lonceng sudah diisi oleh fungsi database), mis. untuk ACC atasan (SQL 066). */
export function pushUsers(users: (string | null | undefined)[], title: string, body: string, url: string, tag?: string) {
  const ids = [...new Set(users.filter((u): u is string => !!u))];
  if (!ids.length) return;
  after(async () => {
    const admin = createAdminClient();
    if (!admin) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", ids);
    if (subs?.length) await sendPushToSubs(admin, subs, { title, body, url, tag: tag ?? `acc-${Date.now()}` }).catch(() => 0);
  });
}

/** Setelah tugas ditandai selesai: kalau ternyata masuk "Menunggu ACC", kabari atasannya (lonceng + HP). */
export async function notifyAcc(task: string, actor?: string) {
  const supabase = actor ? createAdminClient() : await createClient();
  if (!supabase) return false;
  const { data: t } = await supabase.from("ws_tasks").select("title, status, workspace_id, workspaces(name)").eq("id", task).maybeSingle();
  if (!t || t.status !== "review") return false;
  const { data: to } = await supabase.rpc("ws_acc_notify", { p_task: task, p_actor: actor ?? null });
  const ws = (t.workspaces as unknown as { name: string } | null)?.name ?? "Aktivitas";
  if (Array.isArray(to) && to.length) {
    const { members, others } = await splitMembers(t.workspace_id as string, to as string[]);
    const title = `🟡 Perlu ACC · ${ws}`;
    const body = `${t.title}. Cek lalu setujui atau kembalikan.`;
    pushUsers(members, title, body, taskUrl(t.workspace_id as string, task), `acc-${task}`);
    pushUsers(others, title, body, "/today#acc", `acc-${task}`);
  }
  return true;
}

export const taskUrl = (ws: string, task: string) => `/tim/${ws}/tugas/${task}`;

/**
 * Anggota aktivitas bisa membuka kartu tugasnya; atasan dari Aktivitas Induk (bukan anggota) tidak,
 * jadi mereka tetap diarahkan ke daftar "Perlu ACC" di Hari ini. Sama seperti ws_notice_url (SQL 094).
 */
export async function splitMembers(ws: string, users: string[]) {
  const admin = createAdminClient();
  if (!admin || !users.length) return { members: [] as string[], others: users };
  const { data } = await admin.from("workspace_members").select("user_id").eq("workspace_id", ws).eq("status", "active").in("user_id", users);
  const set = new Set((data ?? []).map((r) => r.user_id as string));
  return { members: users.filter((u) => set.has(u)), others: users.filter((u) => !set.has(u)) };
}

/**
 * Notifikasi HP Linimasa (lonceng sudah diisi fungsi database tl_request / tl_respond).
 * Hanya terkirim bila hubungan pertemanan benar-benar tercatat: `from` mengajak `to`
 * (status pending/accepted sesuai `status`). `toUsername` = cari penerima dari username.
 */
export function pushTlFriend(opts: { from: string; to?: string; toUsername?: string; status: "pending" | "accepted"; title: string; body: string; url: string }) {
  after(async () => {
    const admin = createAdminClient();
    if (!admin) return;
    let to = opts.to;
    if (!to && opts.toUsername) {
      const { data: p } = await admin.from("profiles").select("id").ilike("username", opts.toUsername.replace(/^@/, "").replace(/[%_\\]/g, "\\$&")).maybeSingle();
      to = p?.id as string | undefined;
    }
    if (!to) return;
    // Arah ajakan: pending = from→to. Accepted bisa ke dua arah (yang menerima memberi kabar ke pengajak).
    const { data: rel } = await admin
      .from("tl_friends")
      .select("user_id")
      .eq("status", opts.status)
      .or(`and(user_id.eq.${opts.from},friend_id.eq.${to}),and(user_id.eq.${to},friend_id.eq.${opts.from})`)
      .limit(1);
    if (!rel?.length) return;
    if (opts.status === "pending" && rel[0].user_id !== opts.from) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", to);
    if (subs?.length) await sendPushToSubs(admin, subs, { title: opts.title, body: opts.body, url: opts.url, tag: `tl-friend-${opts.from}` }).catch(() => 0);
  });
}
