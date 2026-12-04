"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { collectSources, cvAccess, keyOf } from "@/lib/cv-server";
import { SECTIONS, sortEntries, type CvSection } from "@/lib/cv";
import type { FormState } from "./auth";

const PATH = "/profile/cv";
const txt = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const list = (raw: string, max: number) => [...new Set(raw.split(/[,\n]/).map((s) => s.trim().slice(0, 40)).filter(Boolean))].slice(0, max);
/** <input type="month"> → tanggal 1 bulan itu. */
const month = (v: FormDataEntryValue | null) => (/^\d{4}-\d{2}$/.test(String(v ?? "")) ? `${v}-01` : /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : null);

async function ctx() {
  if (isDemoMode) return { error: "Mode demo: perubahan belum bisa disimpan." } as const;
  if (!(await cvAccess())) return { error: "CV khusus member EClub Plus & Pro AI." } as const;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." } as const;
  return { supabase, uid: user.id } as const;
}
const sqlHint = (msg?: string) => (msg && /cv_/.test(msg) ? "Fitur CV belum disiapkan (SQL 048 belum dijalankan)." : "Gagal menyimpan. Coba lagi.");

export async function saveCvProfile(_: FormState, f: FormData): Promise<FormState> {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const { error } = await c.supabase.from("cv_profiles").upsert({
    user_id: c.uid,
    headline: txt(f, "headline", 120),
    summary: txt(f, "summary", 1500),
    phone: txt(f, "phone", 30),
    email: txt(f, "email", 120),
    city: txt(f, "city", 80),
    links: txt(f, "links", 300),
    skills: list(String(f.get("skills") ?? ""), 25),
    languages: list(String(f.get("languages") ?? ""), 8),
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: sqlHint(error.message) };
  revalidatePath(PATH);
  return { message: "Data CV tersimpan." };
}

/** Tambah satu keahlian (dari ide keahlian). */
export async function addSkill(skill: string) {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const { data } = await c.supabase.from("cv_profiles").select("skills").maybeSingle();
  const skills = [...new Set([...((data?.skills as string[] | null) ?? []), skill.trim().slice(0, 40)])].slice(0, 25);
  const { error } = data ? await c.supabase.from("cv_profiles").update({ skills, updated_at: new Date().toISOString() }).eq("user_id", c.uid) : await c.supabase.from("cv_profiles").insert({ user_id: c.uid, skills });
  if (error) return { error: sqlHint(error.message) };
  revalidatePath(PATH);
  return {};
}

/** Pilih bahan dari EClub: masukkan ke CV (include) atau lewati (tidak ditawarkan lagi). */
export async function pickSource(source: string, sourceId: string, include: boolean) {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const s = (await collectSources(c.supabase, c.uid)).find((x) => keyOf(x) === `${source}:${sourceId}`);
  if (!s) return { error: "Data ini sudah tidak ditemukan." };
  const { error } = await c.supabase.from("cv_entries").upsert(
    { user_id: c.uid, section: s.section, title: s.title.slice(0, 120), org: s.org?.slice(0, 120) ?? null, start_date: s.start_date, end_date: s.end_date, is_current: s.is_current, description: s.description.slice(0, 2000) || null, source: s.source, source_id: s.source_id, included: include },
    { onConflict: "user_id,source,source_id" },
  );
  if (error) return { error: sqlHint(error.message) };
  revalidatePath(PATH);
  return {};
}

/** Tampilkan lagi / sembunyikan dari CV. Baris manual yang dihapus benar-benar dihapus. */
export async function setIncluded(id: string, include: boolean) {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const { data } = await c.supabase.from("cv_entries").select("source").eq("id", id).maybeSingle();
  const { error } = !include && data?.source === "manual" ? await c.supabase.from("cv_entries").delete().eq("id", id) : await c.supabase.from("cv_entries").update({ included: include, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  revalidatePath(PATH);
  return {};
}

/** Susun ulang narasi & tanggal dari data EClub terbaru. */
export async function refreshEntry(id: string) {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const { data: e } = await c.supabase.from("cv_entries").select("source, source_id").eq("id", id).maybeSingle();
  if (!e?.source_id) return { error: "Baris ini diisi manual." };
  const s = (await collectSources(c.supabase, c.uid)).find((x) => keyOf(x) === `${e.source}:${e.source_id}`);
  if (!s) return { error: "Data asalnya sudah tidak ditemukan di EClub." };
  await c.supabase.from("cv_entries").update({ description: s.description.slice(0, 2000) || null, start_date: s.start_date, end_date: s.end_date, is_current: s.is_current, auto_dates: true, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath(PATH);
  return {};
}

export async function saveEntry(_: FormState, f: FormData): Promise<FormState> {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const id = String(f.get("id") ?? "");
  const section = String(f.get("section") ?? "") as CvSection;
  if (!SECTIONS.some((s) => s.key === section)) return { error: "Bagian CV tidak dikenal." };
  const title = txt(f, "title", 120);
  if (!title) return { error: `Isi ${SECTIONS.find((s) => s.key === section)!.titleLabel.toLowerCase()} dulu.` };
  const current = f.get("is_current") === "on";
  const start = month(f.get("start"));
  const end = current ? null : month(f.get("end"));
  if (start && end && end < start) return { error: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  const row = { section, title, org: txt(f, "org", 120), location: txt(f, "location", 80), start_date: start, end_date: end, is_current: current, description: txt(f, "description", 2000), updated_at: new Date().toISOString() };
  if (id) {
    const { data: old } = await c.supabase.from("cv_entries").select("start_date, end_date, is_current").eq("id", id).maybeSingle();
    // Tanggal diubah manual → berhenti mengikuti data EClub.
    const touched = !!old && (old.start_date?.slice(0, 7) !== start?.slice(0, 7) || old.end_date?.slice(0, 7) !== end?.slice(0, 7) || old.is_current !== current);
    const { error } = await c.supabase.from("cv_entries").update({ ...row, ...(touched ? { auto_dates: false } : {}) }).eq("id", id);
    if (error) return { error: sqlHint(error.message) };
  } else {
    const { error } = await c.supabase.from("cv_entries").insert({ ...row, user_id: c.uid, source: "manual" });
    if (error) return { error: sqlHint(error.message) };
  }
  revalidatePath(PATH);
  return { message: "Tersimpan." };
}

/** Geser urutan satu baris di bagiannya. */
export async function moveEntry(id: string, dir: -1 | 1) {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const { data: e } = await c.supabase.from("cv_entries").select("section").eq("id", id).maybeSingle();
  if (!e) return {};
  const { data: rows } = await c.supabase.from("cv_entries").select("id, sort, is_current, start_date, end_date").eq("section", e.section).eq("included", true);
  const ids = sortEntries((rows ?? []) as Parameters<typeof sortEntries>[0]).map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return {};
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(ids.map((x, k) => c.supabase.from("cv_entries").update({ sort: k }).eq("id", x)));
  revalidatePath(PATH);
  return {};
}
