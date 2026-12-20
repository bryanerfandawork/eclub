"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMe } from "@/lib/me";
import { getAccount, isAdmin } from "@/lib/plans";
import { verifyPlace } from "@/lib/overpass";
import { todayJakarta } from "@/lib/format";
import { allowRequest, RATE_MSG } from "@/lib/rate-limit";
import { cvAccess } from "@/lib/cv-server";
import { getAgendaAllowance } from "@/lib/agenda";
import { AUTO_KINDS, FEELINGS, REACTIONS, type MediaType, type MomentKind } from "@/lib/linimasa";

export type TlResult = { ok: boolean; error?: string; info?: string };

const DEMO = "Mode demo: tidak disimpan.";
const NOT_READY = "Linimasa sedang disiapkan (admin perlu menjalankan SQL 102).";
const PLUS = "Membagikan momen di Linimasa khusus member Plus.";

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const friendly = (m: string) => (/relation .* does not exist|tl_|schema cache|function .* does not exist/i.test(m) && !/khusus|teman|username|penuh|ditandai|Terlalu/i.test(m) ? NOT_READY : m);

async function full() {
  const a = await getAccount();
  return a.tier !== "free" || isAdmin(a.role);
}

function done() {
  revalidatePath("/tim/linimasa");
}

export type MomentInput = {
  kind: Exclude<MomentKind, "checkin" | "auto">;
  body?: string;
  feeling?: string | null;
  media_type?: MediaType | null;
  media_title?: string | null;
  with_ids?: string[];
  photo_path?: string | null;
  visibility?: "friends" | "private";
};

/** Momen biasa (pikiran, foto, sama siapa, dengar/baca/nonton, tidur, bangun). Plus saja (dicek lagi di database). */
export async function postMoment(input: MomentInput): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  if (!(await full())) return { ok: false, error: PLUS };
  const kind = input.kind;
  if (!["thought", "photo", "with", "media", "sleep", "wake"].includes(kind)) return { ok: false, error: "Jenis momen tidak dikenal." };
  const body = clean(input.body, 500) || null;
  const media_title = kind === "media" ? clean(input.media_title, 120) || null : null;
  const media_type = kind === "media" && input.media_type && ["dengar", "baca", "nonton"].includes(input.media_type) ? input.media_type : null;
  if (kind === "media" && (!media_title || !media_type)) return { ok: false, error: "Isi judulnya dulu." };
  if (kind === "thought" && !body) return { ok: false, error: "Tulis dulu yang sedang dipikirkan." };
  if (kind === "photo" && !input.photo_path) return { ok: false, error: "Pilih foto dulu." };
  if (kind === "with" && !input.with_ids?.length) return { ok: false, error: "Pilih teman yang sedang bersama Anda." };
  const photo_path = input.photo_path && input.photo_path.startsWith(`${user.id}/`) ? input.photo_path : null;
  const feeling = input.feeling && FEELINGS.some((f) => f.key === input.feeling) ? input.feeling : null;
  const supabase = await createClient();
  const { error } = await supabase.from("tl_moments").insert({
    kind,
    body,
    feeling,
    media_type,
    media_title,
    with_ids: (input.with_ids ?? []).slice(0, 10),
    photo_path,
    visibility: input.visibility === "private" ? "private" : "friends",
  });
  if (error) return { ok: false, error: friendly(error.message) };
  if (feeling === "bersyukur" && body) await addSyukur(body);
  done();
  return { ok: true };
}

/** Momen "bersyukur" ikut masuk Jurnal Syukur hari ini (capaian harian), tanpa menimpa yang sudah ada. */
async function addSyukur(text: string) {
  const supabase = await createClient();
  const today = todayJakarta();
  const { data } = await supabase.from("gratitude_entries").select("items, mood").eq("entry_date", today).maybeSingle();
  const items = [...((data?.items as string[] | null) ?? []), text.slice(0, 200)].filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 6);
  const { error } = await supabase.from("gratitude_entries").upsert({ entry_date: today, items, mood: (data?.mood as number | null) ?? null }, { onConflict: "user_id,entry_date" });
  if (!error) for (const p of ["/kebiasaan", "/today"]) revalidatePath(p);
}

/**
 * Check-in lokasi asli: titik GPS dari HP + tempat pilihan dari daftar sekitar. Server mengecek ulang tempat itu di
 * OpenStreetMap (harus dekat titik GPS), nama diambil dari OSM. Titik disimpan kasar (2 desimal, ~1 km).
 */
export async function checkIn(input: { lat: number; lng: number; acc: number; ref: string; body?: string; feeling?: string | null; with_ids?: string[]; visibility?: "friends" | "private" }): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  if (!(await full())) return { ok: false, error: PLUS };
  if (!(await allowRequest("tl-checkin", 12, 10 * 60_000))) return { ok: false, error: RATE_MSG };
  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { ok: false, error: "Lokasi tidak terbaca. Nyalakan GPS lalu coba lagi." };
  if (!(Number(input.acc) > 0) || Number(input.acc) > 500) return { ok: false, error: "Sinyal GPS belum akurat. Coba di tempat terbuka lalu ulangi." };
  const place = await verifyPlace(String(input.ref), lat, lng);
  if (!place) return { ok: false, error: "Tempat ini tidak terdeteksi di dekat Anda. Pilih tempat dari daftar sekitar." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Check-in belum aktif di server." };
  // Teman yang ditandai dicek oleh penjaga database (harus teman).
  const feeling = input.feeling && FEELINGS.some((f) => f.key === input.feeling) ? input.feeling : null;
  const { error } = await admin.from("tl_moments").insert({
    user_id: user.id,
    kind: "checkin",
    body: clean(input.body, 500) || null,
    feeling,
    place_name: place.name,
    place_area: place.area,
    place_ref: String(input.ref),
    lat: Math.round(lat * 100) / 100,
    lng: Math.round(lng * 100) / 100,
    with_ids: (input.with_ids ?? []).filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 10),
    visibility: input.visibility === "private" ? "private" : "friends",
  });
  if (error) return { ok: false, error: friendly(error.message) };
  const body = clean(input.body, 500);
  if (feeling === "bersyukur" && body) await addSyukur(body);
  done();
  return { ok: true };
}

/** Unggah foto momen / sampul ke folder privat milik sendiri. */
export async function uploadTlPhoto(f: FormData): Promise<{ path?: string; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const { user } = await getMe();
  if (!user) return { error: "Silakan masuk dulu." };
  if (!(await full())) return { error: PLUS };
  const file = f.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih foto dulu." };
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return { error: "Format foto harus JPG, PNG, atau WEBP." };
  if (file.size > 3_000_000) return { error: "Foto terlalu besar (maks 3 MB)." };
  const kind = f.get("kind") === "cover" ? "cover" : f.get("kind") === "avatar" ? "avatar" : null;
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${user.id}/${kind ? `${kind}-` : ""}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from("linimasa").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) return { error: /bucket|not found/i.test(error.message) ? NOT_READY : "Gagal mengunggah: " + error.message };
  if (kind) {
    const col = kind === "cover" ? "cover_path" : "avatar_path";
    const { data: old } = await supabase.from("tl_settings").select(col).eq("user_id", user.id).maybeSingle();
    const { error: e2 } = await supabase.from("tl_settings").upsert({ user_id: user.id, [col]: path, updated_at: new Date().toISOString() });
    if (e2) {
      await supabase.storage.from("linimasa").remove([path]);
      return { error: kind === "avatar" && /avatar_path/.test(e2.message) ? "Foto profil aktif setelah admin menjalankan SQL 103." : friendly(e2.message) };
    }
    const prev = (old as Record<string, string | null> | null)?.[col];
    if (prev) await supabase.storage.from("linimasa").remove([prev]);
    done();
  }
  return { path };
}

export async function deleteMoment(id: string): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const supabase = await createClient();
  const { data } = await supabase.from("tl_moments").select("photo_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("tl_moments").delete().eq("id", id);
  if (error) return { ok: false, error: friendly(error.message) };
  const p = (data as { photo_path: string | null } | null)?.photo_path;
  if (p) await supabase.storage.from("linimasa").remove([p]);
  done();
  return { ok: true };
}

/** Reaksi: semua paket (termasuk Gratis). Tekan reaksi yang sama lagi = batal. */
export async function react(momentId: string, emoji: string | null): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  const supabase = await createClient();
  if (!emoji) {
    const { error } = await supabase.from("tl_reactions").delete().eq("moment_id", momentId).eq("user_id", user.id);
    return error ? { ok: false, error: friendly(error.message) } : { ok: true };
  }
  if (!REACTIONS.some((r) => r.key === emoji)) return { ok: false, error: "Reaksi tidak dikenal." };
  const { error } = await supabase.from("tl_reactions").upsert({ moment_id: momentId, user_id: user.id, emoji });
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}

export async function addComment(momentId: string, body: string): Promise<TlResult & { id?: string }> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const text = clean(body, 500);
  if (!text) return { ok: false, error: "Tulis komentarnya dulu." };
  if (!(await full())) return { ok: false, error: "Berkomentar khusus member Plus. Akun Gratis bisa memberi reaksi." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("tl_comments").insert({ moment_id: momentId, body: text }).select("id").single();
  if (error) return { ok: false, error: friendly(error.message) };
  return { ok: true, id: (data as { id: string }).id };
}

export async function deleteComment(id: string): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const supabase = await createClient();
  const { error } = await supabase.from("tl_comments").delete().eq("id", id);
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}

export async function markSeen(ids: string[]): Promise<void> {
  if (isDemoMode || !ids.length) return;
  const supabase = await createClient();
  await supabase.rpc("tl_mark_seen", { p_ids: ids.slice(0, 60) });
}

export async function requestFriend(username: string): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const u = clean(username, 40);
  if (!u) return { ok: false, error: "Tulis username teman." };
  if (!(await allowRequest("tl-friend", 30, 10 * 60_000))) return { ok: false, error: RATE_MSG };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("tl_request", { p_username: u });
  if (error) return { ok: false, error: friendly(error.message) };
  done();
  const r = data as string;
  if (r === "sent" || r === "accepted") {
    const { user } = await getMe();
    if (user) {
      const name = await myName(user.id);
      const { pushTlFriend } = await import("@/lib/team-notify");
      pushTlFriend(
        r === "sent"
          ? { from: user.id, toUsername: u, status: "pending", title: "Ajakan berteman", body: `${name} ingin berteman di Linimasa. Terima atau tolak?`, url: "/tim/linimasa?tab=teman" }
          : { from: user.id, toUsername: u, status: "accepted", title: "Ajakan berteman diterima", body: `${name} sekarang berteman dengan Anda di Linimasa.`, url: "/tim/linimasa" },
      );
    }
  }
  return { ok: true, info: r === "accepted" ? "Sekarang kalian berteman." : r === "exists" ? "Sudah berteman atau ajakan sudah terkirim." : "Ajakan terkirim. Menunggu diterima." };
}

export async function respondFriend(from: string, accept: boolean): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const supabase = await createClient();
  const { error } = await supabase.rpc("tl_respond", { p_from: from, p_accept: accept });
  if (error) return { ok: false, error: friendly(error.message) };
  done();
  if (accept) {
    const { user } = await getMe();
    if (user) {
      const name = await myName(user.id);
      const { pushTlFriend } = await import("@/lib/team-notify");
      pushTlFriend({ from: user.id, to: from, status: "accepted", title: "Ajakan berteman diterima", body: `${name} sekarang berteman dengan Anda di Linimasa.`, url: "/tim/linimasa" });
    }
  }
  return { ok: true };
}

async function myName(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("full_name, username").eq("id", id).maybeSingle();
  return ((data?.full_name as string) || (data?.username as string) || "Teman").split(" ").slice(0, 2).join(" ");
}

export async function unfriend(other: string): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const supabase = await createClient();
  const { error } = await supabase.rpc("tl_unfriend", { p_other: other });
  if (error) return { ok: false, error: friendly(error.message) };
  done();
  return { ok: true };
}

/** Momen otomatis yang dibagikan (pemilik memilih sendiri; bawaan: tidak ada). */
export async function saveAutoKinds(kinds: string[]): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  const valid = kinds.filter((k) => AUTO_KINDS.some((a) => a.key === k));
  const supabase = await createClient();
  const { error } = await supabase.from("tl_settings").upsert({ user_id: user.id, auto_kinds: valid, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: friendly(error.message) };
  done();
  return { ok: true };
}

const CV_KINDS = ["experience", "project", "training", "organization", "award"];

/** Saran dari momen → CV Saya. Hanya jalan setelah pengguna menekan tombolnya (konfirmasi). Tanggal = hari momen. */
export async function momentToCv(input: { section: string; title: string; org?: string; place?: string }): Promise<TlResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  if (!(await cvAccess())) return { ok: false, error: "CV Saya khusus member Plus dan Pro AI." };
  if (!CV_KINDS.includes(input.section)) return { ok: false, error: "Bagian CV tidak dikenal." };
  const title = clean(input.title, 120);
  if (!title) return { ok: false, error: "Judul kosong." };
  const supabase = await createClient();
  const day = todayJakarta();
  const { error } = await supabase.from("cv_entries").insert({
    user_id: user.id, section: input.section, title, org: clean(input.org, 120) || null,
    start_date: day, end_date: day, is_current: false,
    description: input.place ? `Lokasi: ${clean(input.place, 100)}. Dicatat dari Linimasa.` : "Dicatat dari Linimasa.",
    source: "manual", included: true,
  });
  if (error) return { ok: false, error: "Gagal menyimpan ke CV. Coba lagi." };
  revalidatePath("/profile/cv");
  return { ok: true };
}

/** Saran dari momen → Acara hari ini (sepanjang hari). Plus (aturan Acara tetap berlaku). */
export async function momentToAcara(input: { title: string; place?: string }): Promise<TlResult & { id?: string }> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  const allow = await getAgendaAllowance();
  if (allow.left !== null && allow.left <= 0) return { ok: false, error: "Membuat acara adalah fitur Plus." };
  const title = clean(input.title, 120);
  if (!title) return { ok: false, error: "Judul kosong." };
  const day = todayJakarta();
  const supabase = await createClient();
  const { data, error } = await supabase.from("agenda").insert({
    title, location: clean(input.place, 200) || null,
    starts_at: new Date(`${day}T00:00:00+07:00`).toISOString(), ends_at: null, all_day: true, remind: [],
    owner_id: user.id, source: "manual",
  }).select("id").single();
  if (error || !data) return { ok: false, error: "Gagal membuat acara. Coba lagi." };
  revalidatePath("/tim/acara");
  return { ok: true, id: data.id as string };
}
