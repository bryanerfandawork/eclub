"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { todayJakarta } from "@/lib/format";
import { claimAmalanPoints } from "@/lib/amalan-server";
import { getNotifOff } from "@/lib/notif-server";
import { IKHTIAR_KINDS } from "@/lib/notif-kinds";
import { getFaith, getIkhtiarLimits } from "@/lib/ikhtiar-server";
import { MAX_COUNT, chainOf, cleanSteps, inFaith, isDzikir, ownIn, isFaith, isFreeSet, setTitle, sum, type Faith, type OwnItem, type Step } from "@/lib/ikhtiar";
import type { PrayerKey } from "@/lib/prayer";
import { addDzikirToChallenge } from "./challenge";

export type IkhtiarResult = { ok: boolean; error?: string; points?: number; id?: string; /** Jam server saat tersimpan. */ at?: string; /** Pengingat sholat ikut dinyalakan. */ pray?: boolean; /** Agama tersimpan, tetapi pilihan notifikasinya belum. */ notifFailed?: boolean };
const DEMO: IkhtiarResult = { ok: true };
const OUT: IkhtiarResult = { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLOTS = ["", "subuh", "dzuhur", "ashar", "maghrib", "isya"];
const fail = (m: string): IkhtiarResult => ({ ok: false, error: /does not exist|schema cache/i.test(m) ? "Aktif setelah admin menjalankan SQL 141." : "Belum tersimpan. Coba lagi sebentar." });

async function ctx() {
  const { user } = await getMe();
  return user ? { uid: user.id, db: await createClient() } : null;
}

/**
 * Simpan agama. notif = jawaban "Mau diingatkan?" saat pertama kali memilih (Ridha, 27 Des 2026):
 * ya = pengingat sholat (Islam) dan ajakan menyala, tidak = semuanya mati.
 */
export async function saveFaith(faith: Faith, notif?: boolean): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  if (!isFaith(faith)) return { ok: false, error: "Pilihan tidak dikenal." };
  const c = await ctx();
  if (!c) return OUT;
  // Pengingat sholat hanya dikirim untuk Islam (disaring saat mengirim), jadi pilihannya tidak perlu dimatikan saat pindah.
  // Baru memilih Islam = langsung menyala, supaya tidak diam-diam mati (Ridha, 26 Des 2026). Bisa dimatikan kapan saja.
  // Yang sudah menjawab "tidak usah diingatkan" tidak dinyalakan lagi saat berganti agama.
  const off = await getNotifOff();
  const on = faith === "islam" && (notif ?? ((await getFaith()) !== "islam" && !off?.includes("ikhtiar_sapa")));
  const { error } = await c.db.from("ikhtiar_prefs").upsert({ user_id: c.uid, faith, ...(on ? { pray_on: true } : notif === false ? { pray_on: false } : {}), updated_at: new Date().toISOString() });
  if (error) return fail(error.message);
  let notifFailed = false;
  if (notif !== undefined) {
    const rest = (off ?? []).filter((k) => !IKHTIAR_KINDS.includes(k));
    const next = notif ? rest : [...rest, ...IKHTIAR_KINDS];
    // Belum ada yang dimatikan dan dijawab ya = sudah sesuai, tidak perlu menulis.
    if (!off) notifFailed = !notif;
    else if (next.length !== off.length) notifFailed = !!(await c.db.from("notif_prefs").upsert({ user_id: c.uid, off: next, updated_at: new Date().toISOString() })).error;
  }
  revalidatePath("/", "layout");
  return { ok: true, pray: on, notifFailed };
}

/**
 * Izin memasukkan agama ke data member EClub. Mengizinkan = sekaligus menyatakan pilihan yang sedang tampil,
 * jadi bacaan awal Islam tidak pernah dianggap pernyataan sebelum anggota menekannya sendiri.
 */
export async function saveFaithShare(share: boolean, faith: Faith): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  if (!isFaith(faith)) return { ok: false, error: "Pilihan tidak dikenal." };
  const c = await ctx();
  if (!c) return OUT;
  const now = new Date().toISOString();
  const { error } = await c.db.from("ikhtiar_prefs").upsert({ user_id: c.uid, faith_share: !!share, faith_share_at: now, ...(share ? { faith } : {}), updated_at: now });
  if (error) return { ok: false, error: /faith_share/.test(error.message) ? "Aktif setelah admin menjalankan SQL 142." : "Belum tersimpan. Coba lagi sebentar." };
  revalidatePath("/amalan");
  return { ok: true };
}

export async function savePrayOn(on: boolean): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  const c = await ctx();
  if (!c) return OUT;
  const { error } = await c.db.from("ikhtiar_prefs").upsert({ user_id: c.uid, pray_on: !!on, updated_at: new Date().toISOString() });
  if (error) return fail(error.message);
  revalidatePath("/amalan");
  return { ok: true };
}

/**
 * Simpan hitungan (dipanggil otomatis beberapa detik setelah ketukan terakhir, saat jeda, dan saat selesai).
 * done = selesai: dicatat sekali di Amalan Baik, walau dikirim berkali-kali.
 */
export async function saveCount(i: { id: string; set_key: string; slot: PrayerKey | ""; day: string; steps: Step[]; done?: boolean }): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  const c = await ctx();
  if (!c) return OUT;
  const set_key = String(i.set_key);
  if (!UUID.test(i.id) || !SLOTS.includes(i.slot)) return { ok: false, error: "Hitungan tidak dikenal." };
  if (i.slot && !(set_key.startsWith("c:") && chainOf(set_key.slice(2))?.sholat)) return { ok: false, error: "Hitungan tidak dikenal." };
  const lim = await getIkhtiarLimits();
  if (!lim.full && !isFreeSet(set_key)) return { ok: false, error: "Penghitung bacaan ini khusus Plus." };
  let own: OwnItem[] = [];
  if (set_key.startsWith("i:")) {
    if (!UUID.test(set_key.slice(2))) return { ok: false, error: "Bacaan tidak dikenal." };
    const { data } = await c.db.from("ikhtiar_items").select("id, title, body, target").eq("id", set_key.slice(2)).eq("user_id", c.uid);
    own = (data ?? []) as OwnItem[];
  }
  const steps = cleanSteps(set_key, i.steps, own);
  if (!steps) return { ok: false, error: "Bacaan tidak dikenal." };
  const now = new Date().toISOString();
  const today = todayJakarta();
  const day = /^\d{4}-\d{2}-\d{2}$/.test(i.day) && i.day >= todayJakarta(-60) && i.day <= todayJakarta(1) ? i.day : today;

  const { data: up, error: e1 } = await c.db.from("ikhtiar_sessions").update({ steps, updated_at: now }).eq("id", i.id).eq("user_id", c.uid).eq("status", "open").select("id");
  if (e1) return fail(e1.message);
  if (!up?.length) {
    const { data: old } = await c.db.from("ikhtiar_sessions").select("status").eq("id", i.id).eq("user_id", c.uid).maybeSingle();
    // Sudah selesai / dihapus dari HP lain: tidak dibuka lagi.
    if (old) return { ok: true, id: i.id, at: now };
    // Satu set hanya punya satu hitungan terbuka. Yang lama (misalnya Ashar kemarin, atau diulang dari awal) ditutup.
    await c.db.from("ikhtiar_sessions").update({ status: "dropped", updated_at: now }).eq("user_id", c.uid).eq("set_key", set_key).eq("slot", i.slot).eq("status", "open");
    const { error } = await c.db.from("ikhtiar_sessions").insert({ id: i.id, user_id: c.uid, set_key, slot: i.slot, day, steps, updated_at: now });
    if (error) return fail(error.message);
  }
  if (!i.done || steps.some((s) => s.c < s.n)) return { ok: true, id: i.id, at: now };

  const { data: fin, error: e3 } = await c.db.from("ikhtiar_sessions").update({ status: "done", done_at: now, updated_at: now, day: i.slot ? day : today }).eq("id", i.id).eq("user_id", c.uid).eq("status", "open").select("id");
  if (e3) return fail(e3.message);
  if (!fin?.length) return { ok: true, id: i.id, at: now };
  const said = sum(steps, "c");
  const dz = isDzikir(set_key);
  const { error: e4 } = await c.db.from("amalan_logs").insert({
    kind: dz ? "dzikir" : "doa",
    item: set_key.startsWith("i:") ? "bacaan_sendiri" : set_key.slice(2),
    label: (setTitle(set_key, own) ?? "Bacaan").replace(/\s+/g, " ").slice(0, 120),
    target: sum(steps, "n"),
    said,
    game: "ikhtiar",
    level: 1,
    seconds: 0,
    day: today,
  });
  if (e4) console.error("ikhtiar amalan_logs", e4.message);
  if (dz) await addDzikirToChallenge(said);
  // Poin hanya untuk yang benar-benar diulang, bukan sekali tekan.
  const points = !e4 && said >= 30 ? await claimAmalanPoints() : 0;
  revalidatePath("/amalan");
  revalidatePath("/today");
  revalidatePath("/dashboard");
  return { ok: true, id: i.id, at: now, points };
}

/** Hentikan hitungan yang belum selesai (tidak ditagih lagi). */
export async function dropCount(id: string): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  const c = await ctx();
  if (!c) return OUT;
  if (!UUID.test(id)) return { ok: false, error: "Hitungan tidak dikenal." };
  const { error } = await c.db.from("ikhtiar_sessions").update({ status: "dropped", updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", c.uid).eq("status", "open");
  if (error) return fail(error.message);
  revalidatePath("/amalan");
  return { ok: true };
}

export async function saveOwnItem(i: { id?: string; faith?: Faith; title: string; body: string; target: number }): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  const c = await ctx();
  if (!c) return OUT;
  const title = String(i.title ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const target = Math.round(Number(i.target));
  if (!title) return { ok: false, error: "Tulis dulu nama bacaannya." };
  if (!(target >= 1 && target <= MAX_COUNT)) return { ok: false, error: "Jumlahnya antara 1 dan 100.000." };
  const row = { title, body: String(i.body ?? "").trim().slice(0, 1500) || null, target };
  if (i.id) {
    if (!UUID.test(i.id)) return { ok: false, error: "Bacaan tidak dikenal." };
    const { error } = await c.db.from("ikhtiar_items").update(row).eq("id", i.id).eq("user_id", c.uid);
    if (error) return fail(error.message);
  } else {
    const { custom } = await getIkhtiarLimits();
    const faith = isFaith(i.faith) ? i.faith : "islam";
    // Dihitung per agama, supaya bacaan yang sedang tersembunyi tidak menghabiskan jatah.
    let { count, error: e } = await c.db.from("ikhtiar_items").select("id", { count: "exact", head: true }).eq("user_id", c.uid).eq("faith", faith);
    const old = !!e; // SQL 142 belum dijalankan: kolom faith belum ada.
    if (old) ({ count, error: e } = await c.db.from("ikhtiar_items").select("id", { count: "exact", head: true }).eq("user_id", c.uid));
    if (e) return fail(e.message);
    if (custom !== null && (count ?? 0) >= custom) return { ok: false, error: `Paketmu memuat ${custom} bacaan sendiri. Di Plus tanpa batas.` };
    if ((count ?? 0) >= 100) return { ok: false, error: "Sudah 100 bacaan. Hapus yang tidak dipakai dulu, ya." };
    const { error } = await c.db.from("ikhtiar_items").insert({ ...row, user_id: c.uid, ...(old ? {} : { faith }) });
    if (error) return fail(error.message);
  }
  revalidatePath("/amalan");
  return { ok: true };
}

export async function deleteOwnItem(id: string): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  const c = await ctx();
  if (!c) return OUT;
  if (!UUID.test(id)) return { ok: false, error: "Bacaan tidak dikenal." };
  const { error } = await c.db.from("ikhtiar_items").delete().eq("id", id).eq("user_id", c.uid);
  if (error) return fail(error.message);
  await Promise.all([
    c.db.from("ikhtiar_reminders").delete().eq("user_id", c.uid).eq("set_key", `i:${id}`),
    c.db.from("ikhtiar_sessions").update({ status: "dropped" }).eq("user_id", c.uid).eq("set_key", `i:${id}`).eq("status", "open"),
  ]);
  revalidatePath("/amalan");
  return { ok: true };
}

/** Tambah / ubah pengingat satu bacaan. Satu bacaan = satu pengingat dengan beberapa jam. */
export async function saveIkhtiarReminder(i: { set_key: string; times: string[]; enabled: boolean }): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  const c = await ctx();
  if (!c) return OUT;
  const { remind, times: maxTimes } = await getIkhtiarLimits();
  const times = [...new Set((Array.isArray(i.times) ? i.times : []).map(String).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort().slice(0, maxTimes);
  if (!times.length) return { ok: false, error: "Pilih jamnya dulu." };
  const [faith, { data: rows, error: e }, { data: items }] = await Promise.all([
    getFaith(),
    c.db.from("ikhtiar_reminders").select("set_key, enabled").eq("user_id", c.uid),
    c.db.from("ikhtiar_items").select("*").eq("user_id", c.uid),
  ]);
  if (e) return fail(e.message);
  const title = setTitle(String(i.set_key), (items ?? []) as OwnItem[]);
  if (!title) return { ok: false, error: "Bacaan tidak dikenal." };
  // Pengingat dari agama lain sedang diam, jadi tidak menghabiskan jatah.
  const own = ownIn(faith, (items ?? []) as OwnItem[]);
  const others = (rows ?? []).filter((r) => r.set_key !== i.set_key && r.enabled && inFaith(faith, r.set_key) && setTitle(r.set_key, own)).length;
  if (i.enabled && remind !== null && others >= remind) return { ok: false, error: `Paketmu memuat ${remind} pengingat bacaan. Di Plus tanpa batas.` };
  const { error } = await c.db.from("ikhtiar_reminders").upsert({ user_id: c.uid, set_key: i.set_key, title: title.slice(0, 80), times, enabled: !!i.enabled }, { onConflict: "user_id,set_key" });
  if (error) return fail(error.message);
  revalidatePath("/amalan");
  return { ok: true };
}

export async function deleteIkhtiarReminder(id: string): Promise<IkhtiarResult> {
  if (isDemoMode) return DEMO;
  const c = await ctx();
  if (!c) return OUT;
  if (!UUID.test(id)) return { ok: false, error: "Pengingat tidak dikenal." };
  const { error } = await c.db.from("ikhtiar_reminders").delete().eq("id", id).eq("user_id", c.uid);
  if (error) return fail(error.message);
  revalidatePath("/amalan");
  return { ok: true };
}
