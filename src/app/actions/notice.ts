"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/format";
import { NOTICE_BODY_MAX, NOTICE_TITLE_MAX, type NoticeReader } from "@/lib/notice";
import { cleanLink } from "@/lib/safe-path";
import { pushUsers } from "@/lib/team-notify";
import type { FormState } from "./auth";

const DEMO = "Mode demo: data belum bisa disimpan.";
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

/** Pesan dari fungsi database sudah ramah dibaca; selain itu pakai pesan umum. */
function friendly(e: { code?: string; message?: string }, fallback: string) {
  if (e.code === "P0001" && e.message) return e.message;
  if (e.code === "PGRST202" || e.code === "42883") return "Papan pengumuman aktif setelah SQL 123 dijalankan.";
  return fallback;
}

type Ring = { title?: string; body?: string; to?: { user: string; url: string }[] };

/** Notifikasi HP ke penerima yang ditentukan database. Alamatnya bisa beda: anggota tim di bawah membuka papan timnya sendiri. */
function pushRing(id: string, r: Ring) {
  const byUrl = new Map<string, string[]>();
  for (const t of r.to ?? []) byUrl.set(t.url, [...(byUrl.get(t.url) ?? []), t.user]);
  for (const [url, users] of byUrl) pushUsers(users, r.title ?? "📣 Pengumuman", r.body ?? "", url, `pengumuman-${id}`);
}

/** Tulis atau ubah pengumuman. Lonceng selalu berbunyi; notifikasi HP hanya untuk yang ditandai Penting. */
export async function saveNotice(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  if (!isId(ws) || (id && !isId(id))) return { error: "Aktivitas tidak ditemukan." };
  const title = str(f, "title", NOTICE_TITLE_MAX);
  if (!title) return { error: "Tulis dulu judul pengumumannya." };
  const rawLink = str(f, "link", 500);
  const link = cleanLink(rawLink);
  if (rawLink && !link) return { error: "Link-nya belum benar. Contoh: drive.google.com/…" };
  const ends = str(f, "ends");
  if (ends && !isDate(ends)) return { error: "Periksa lagi tanggal berakhirnya." };
  if (ends && ends < todayJakarta()) return { error: "Tanggal berakhir sudah lewat." };
  const to = str(f, "to");
  const users = f.getAll("users").map(String).filter(isId).slice(0, 500);
  if (to === "some" && !users.length) return { error: "Pilih dulu anggota yang dituju." };
  const important = f.get("important") === "1";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_notice_save", {
    p_ws: ws,
    p_id: id || null,
    p_title: title,
    p_body: str(f, "body", NOTICE_BODY_MAX),
    p_link: link || null,
    p_photo: str(f, "photo") || null,
    p_important: important,
    p_ends: ends || null,
    p_users: to === "some" ? users : null,
    p_children: to === "down",
    p_reread: f.get("reread") === "1",
  });
  if (error) return { error: friendly(error, "Pengumuman gagal disimpan. Coba lagi.") };
  const r = data as Ring & { id: string; old_photo: string | null };
  if (r.old_photo) await supabase.storage.from("pengumuman").remove([r.old_photo]);
  if (important) pushRing(r.id, r);
  const n = r.to?.length ?? 0;
  return { message: n ? `Pengumuman terkirim ke ${n} orang ✓` : id ? "Pengumuman diperbarui ✓" : "Pengumuman tersimpan ✓ Belum ada anggota lain yang bisa membacanya.", refresh: true };
}

export async function uploadNoticePhoto(f: FormData): Promise<{ path?: string; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const file = f.get("file");
  if (!isId(ws) || !(file instanceof File) || file.size === 0) return { error: "Pilih foto dulu." };
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return { error: "Format foto harus JPG, PNG, atau WEBP." };
  if (file.size > 3_000_000) return { error: "Foto terlalu besar (maks 3 MB)." };
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${ws}/${crypto.randomUUID()}.${ext}`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from("pengumuman").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  return error ? { error: /bucket|not found/i.test(error.message) ? "Foto aktif setelah SQL 123 dijalankan." : "Foto gagal diunggah. Coba lagi." } : { path };
}

/** "Sudah baca": hilang dari Hari ini, loncengnya ikut terbaca. */
export async function readNotice(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const ws = str(f, "ws");
  if (!isId(id) || !isId(ws)) return;
  const supabase = await createClient();
  await supabase.rpc("ws_notice_read", { p_id: id });
  revalidatePath(`/tim/${ws}`);
  revalidatePath("/today");
  revalidatePath("/tim");
}

/** Ingatkan semua yang belum baca: lonceng + HP, walaupun bukan pengumuman Penting. */
export async function remindNotice(id: string): Promise<{ message?: string; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  if (!isId(id)) return { error: "Pengumuman tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_notice_remind", { p_id: id });
  if (error) return { error: friendly(error, "Belum terkirim. Coba lagi.") };
  const r = data as Ring;
  pushRing(id, r);
  const n = r.to?.length ?? 0;
  return { message: n ? `Pengingat terkirim ke ${n} orang ✓` : "Semua sudah membaca 🎉" };
}

export async function noticeReaders(id: string): Promise<NoticeReader[] | null> {
  if (isDemoMode || !isId(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_notice_readers", { p_id: id });
  return error ? null : ((data ?? []) as NoticeReader[]);
}

export async function deleteNotice(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const ws = str(f, "ws");
  if (!isId(id) || !isId(ws)) return;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_notice_delete", { p_id: id });
  if (error) return;
  if (data) await supabase.storage.from("pengumuman").remove([data as string]);
  revalidatePath(`/tim/${ws}`);
  revalidatePath("/today");
}
