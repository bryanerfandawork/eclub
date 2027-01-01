import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase/server";
import { isDemoMode } from "./supabase/config";
import { getAccount, getFeatures, isAdmin } from "./plans";
import { getAssessmentResults, getDreams, getProfile } from "./data";
import { getDiscResult } from "./disc/server";
import { INSIGHTS } from "./disc/insights";
import { eightWheel } from "./assessments/eight-wheel";
import { getIncomeProfile } from "./income-server";
import { listCourses } from "./lms";
import { SEF_STEPS } from "./sef";
import { presetOf, wsKindLabel } from "./activity";
import { regencyName } from "./regions";
import { todayJakarta } from "./format";
import { warm } from "./warm";
import { DISC_SKILLS, WHEEL_SKILLS, sortEntries, type CvEntry, type CvProfile, type CvSection, type CvSuggestion } from "./cv";

type Supa = SupabaseClient;
const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : null);
const listText = (xs: string[], n = 3) => xs.slice(0, n).map((x) => `"${x}"`).join(", ");

/** CV khusus Plus & Pro AI (fitur 'cv' di Admin > Paket). Sebelum SQL 048: Gratis tetap terkunci. */
export async function cvAccess(): Promise<boolean> {
  const [account, features] = await Promise.all([getAccount(), getFeatures()]);
  if (isAdmin(account.role) || account.plan === "plus") return true;
  const f = features.find((x) => x.key === "cv");
  return !!f && f.free_limit !== 0;
}

/** Jabatan bawaan dari peran di Aktivitas. */
function roleTitle(section: CvSection, role: string) {
  if (section === "experience") return role === "owner" ? "Pemilik & Pengelola" : role === "admin" ? "Koordinator" : "Anggota Tim";
  if (section === "project") return role === "owner" ? "Pemimpin Project" : role === "admin" ? "Koordinator Project" : "Anggota Tim Project";
  return role === "owner" ? "Penggagas & Ketua" : role === "admin" ? "Pengurus" : "Anggota";
}

/**
 * Semua bahan CV dari data EClub milik pengguna: Aktivitas, Acara, usaha, kelas, sertifikat, event, mimpi tercapai.
 * Narasi disusun dari angka nyata (tanpa AI), satu poin per baris.
 */
export async function collectSources(supabase: Supa, uid: string): Promise<CvSuggestion[]> {
  const today = todayJakarta();

  // ---------- 1. Aktivitas (perusahaan, project, kuliah, komunitas, organisasi, …)
  const fromWork = async () => {
    const out: CvSuggestion[] = [];
    const { data: mem } = await supabase
      .from("workspace_members")
      .select("role, joined_at, created_at, workspaces(id, name, kind, act_type, kind_label, icon, description, end_date, archived, created_at)")
      .eq("user_id", uid)
      .eq("status", "active");
    type Ws = { id: string; name: string; kind: string; act_type: string | null; kind_label: string | null; icon: string | null; description: string | null; end_date: string | null; archived: boolean; created_at: string };
    const rows = ((mem ?? []) as unknown as { role: string; joined_at: string | null; created_at: string; workspaces: Ws | null }[]).filter((r) => r.workspaces && r.workspaces.act_type !== "keluarga");
    const wsIds = rows.map((r) => r.workspaces!.id);
    if (wsIds.length) {
      const [tasks, members, goals, sections, agendas] = await Promise.all([
        supabase.from("ws_tasks").select("workspace_id, title, assignee_id, helpers, important, done_at").in("workspace_id", wsIds).eq("status", "done").order("done_at", { ascending: false }).limit(3000),
        supabase.from("workspace_members").select("workspace_id").in("workspace_id", wsIds).eq("status", "active"),
        supabase.from("ws_goals").select("workspace_id, title, target_value, current_value, unit, status").in("workspace_id", wsIds).eq("status", "achieved"),
        supabase.from("ws_sections").select("workspace_id, name").in("workspace_id", wsIds).limit(500),
        supabase.from("agenda").select("workspace_id, starts_at").in("workspace_id", wsIds).lte("starts_at", new Date().toISOString()).limit(1000),
      ]);
      type T = { workspace_id: string; title: string; assignee_id: string | null; helpers?: string[] | null; important?: boolean; done_at: string | null };
      const allTasks = (tasks.data ?? []) as T[];
      for (const r of rows) {
        const w = r.workspaces!;
        const section: CvSection = w.kind === "company" ? "experience" : w.kind === "project" ? "project" : w.act_type === "kuliah" ? "education" : "organization";
        const wt = allTasks.filter((t) => t.workspace_id === w.id);
        const mine = wt.filter((t) => t.assignee_id === uid || (t.helpers ?? []).includes(uid));
        const best = [...mine].sort((a, b) => Number(!!b.important) - Number(!!a.important)).map((t) => t.title);
        const nMembers = (members.data ?? []).filter((m) => m.workspace_id === w.id).length;
        const won = ((goals.data ?? []) as { workspace_id: string; title: string; target_value: number | null; current_value: number; unit: string | null }[]).filter((g) => g.workspace_id === w.id);
        const secs = ((sections.data ?? []) as { workspace_id: string; name: string }[]).filter((s) => s.workspace_id === w.id).map((s) => s.name);
        const nAgenda = ((agendas.data ?? []) as { workspace_id: string }[]).filter((a) => a.workspace_id === w.id).length;
        const lastDone = day(wt[0]?.done_at);
        const start = day(r.role === "owner" ? w.created_at : r.joined_at ?? r.created_at);
        const ended = w.archived || (!!w.end_date && w.end_date < today);
        const end = ended ? (w.end_date && w.end_date <= today ? w.end_date : lastDone ?? w.end_date) : null;
        const lead = r.role === "owner";
        const lines: string[] = [];
        if (w.description?.trim()) lines.push(w.description.trim().replace(/\s+/g, " ").slice(0, 200));
        if (section === "education") {
          if (mine.length) lines.push(`Menuntaskan ${mine.length} tugas & ujian${best.length ? `, di antaranya ${listText(best)}` : ""}.`);
          if (nMembers > 1) lines.push(`Berkolaborasi dalam kerja kelompok bersama ${nMembers - 1} rekan.`);
        } else {
          if (nMembers > 1) lines.push(lead ? `Memimpin dan mengoordinasikan tim beranggotakan ${nMembers} orang.` : `Bekerja sama dalam tim beranggotakan ${nMembers} orang.`);
          if (mine.length) lines.push(`Menyelesaikan ${mine.length} tugas${best.length ? `, di antaranya ${listText(best)}` : ""}.`);
          else if (lead && wt.length) lines.push(`Mengawal penyelesaian ${wt.length} tugas tim.`);
          if (lead && wt.length > mine.length && mine.length) lines.push(`Mengawal penyelesaian total ${wt.length} tugas tim.`);
        }
        for (const g of won.slice(0, 3)) lines.push(`Mencapai target "${g.title}"${g.target_value ? ` (${Number(g.current_value).toLocaleString("id-ID")}/${Number(g.target_value).toLocaleString("id-ID")}${g.unit ? ` ${g.unit}` : ""})` : ""}.`);
        if (secs.length >= 2) lines.push(`${lead ? "Menyusun dan mengelola" : "Terlibat di"} ${secs.length} bidang kerja: ${secs.slice(0, 4).join(", ")}.`);
        if (nAgenda) lines.push(`${lead ? "Menyelenggarakan" : "Mengikuti"} ${nAgenda} rapat/acara terjadwal.`);
        out.push({
          source: "workspace",
          source_id: w.id,
          section,
          icon: w.icon || (w.kind === "company" ? "🏢" : w.kind === "project" ? "🎯" : presetOf(w).icon),
          origin: `Aktivitas · ${wsKindLabel(w)}`,
          title: section === "education" ? w.name : roleTitle(section, r.role),
          org: section === "education" ? null : w.name,
          start_date: start,
          end_date: end,
          is_current: !ended,
          description: lines.join("\n"),
          facts: [`Jenis: ${wsKindLabel(w)}`, `Peran: ${roleTitle(section, r.role)}`, `Anggota tim: ${nMembers}`, `Tugas saya selesai: ${mine.length} (${best.slice(0, 8).join("; ")})`, `Tugas tim selesai: ${wt.length}`, ...won.map((g) => `Target tercapai: ${g.title}`), secs.length ? `Bidang: ${secs.join(", ")}` : "", nAgenda ? `Rapat/acara: ${nAgenda}` : "", w.description ? `Deskripsi: ${w.description}` : ""].filter(Boolean),
        });
      }
    }
    return out;
  };

  // ---------- 2. Acara mandiri yang saya selenggarakan (bukan bagian Aktivitas, minimal 2 tamu)
  const fromAgenda = async () => {
    const out: CvSuggestion[] = [];
    const { data: ag } = await supabase
      .from("agenda")
      .select("id, title, description, location, starts_at, ends_at")
      .eq("owner_id", uid)
      .is("workspace_id", null)
      .neq("source", "import")
      .lte("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: false })
      .limit(200);
    const agList = (ag ?? []) as { id: string; title: string; description: string | null; location: string | null; starts_at: string; ends_at: string | null }[];
    if (agList.length) {
      const { data: guests } = await supabase.from("agenda_guests").select("agenda_id, status").in("agenda_id", agList.map((a) => a.id));
      for (const a of agList) {
        const g = ((guests ?? []) as { agenda_id: string; status: string }[]).filter((x) => x.agenda_id === a.id && x.status !== "declined");
        if (g.length < 2) continue;
        const going = g.filter((x) => x.status === "going").length;
        const lines = [a.description?.trim() ? a.description.trim().replace(/\s+/g, " ").slice(0, 200) : "", `Menyelenggarakan acara dengan ${g.length} undangan${going ? `, ${going} orang hadir` : ""}${a.location ? ` di ${a.location}` : ""}.`].filter(Boolean);
        out.push({ source: "agenda", source_id: a.id, section: "organization", icon: "📅", origin: "Acara", title: "Penyelenggara", org: a.title, start_date: day(a.starts_at), end_date: day(a.ends_at ?? a.starts_at), is_current: false, description: lines.join("\n"), facts: [`Acara: ${a.title}`, `Undangan: ${g.length}`, `Hadir: ${going}`, a.location ? `Lokasi: ${a.location}` : ""].filter(Boolean) });
      }
    }
    return out;
  };

  // ---------- 3. Usaha yang saya catat di Keuangan (yang belum terhubung ke Aktivitas Perusahaan)
  const fromBooks = async () => {
    const out: CvSuggestion[] = [];
    const { data: books } = await supabase.from("fin_books").select("id, name, archived, created_at").eq("owner_id", uid).eq("kind", "business").is("workspace_id", null);
    for (const b of (books ?? []) as { id: string; name: string; archived: boolean; created_at: string }[]) {
      const { count } = await supabase.from("fin_transactions").select("id", { count: "exact", head: true }).eq("book_id", b.id);
      const lines = [`Mendirikan dan mengelola usaha ${b.name}.`, count ? `Menjalankan pembukuan usaha secara rutin (${count} transaksi tercatat).` : ""].filter(Boolean);
      out.push({ source: "book", source_id: b.id, section: "experience", icon: "🏪", origin: "Keuangan · Buku usaha", title: "Pemilik Usaha", org: b.name, start_date: day(b.created_at), end_date: null, is_current: !b.archived, description: lines.join("\n"), facts: [`Usaha: ${b.name}`, `Transaksi tercatat: ${count ?? 0}`] });
    }
    return out;
  };

  // ---------- 4. Kelas EClub yang sudah tuntas
  const fromCourses = async () => {
    const out: CvSuggestion[] = [];
    const courses = await listCourses().catch(() => []);
    if (courses.length) {
      const [{ data: lessons }, { data: prog }] = await Promise.all([
        supabase.from("lessons").select("id, course_id").in("course_id", courses.map((c) => c.id)),
        supabase.from("lesson_progress").select("lesson_id, completed_at").eq("user_id", uid),
      ]);
      const done = new Map(((prog ?? []) as { lesson_id: string; completed_at: string }[]).map((p) => [p.lesson_id, p.completed_at]));
      for (const c of courses) {
        const ls = ((lessons ?? []) as { id: string; course_id: string }[]).filter((l) => l.course_id === c.id);
        if (!ls.length || !ls.every((l) => done.has(l.id))) continue;
        const dates = ls.map((l) => done.get(l.id)!).sort();
        const step = SEF_STEPS.find((s) => s.key === c.sef_step);
        out.push({
          source: "course",
          source_id: c.id,
          section: "training",
          icon: "📘",
          origin: "Learning Center",
          title: c.title,
          org: `EClub${step ? ` · Sustainable Entrepreneur Framework (${step.name})` : ""}`,
          start_date: day(dates[0]),
          end_date: day(dates[dates.length - 1]),
          is_current: false,
          description: [`Menuntaskan ${ls.length} materi.`, c.summary?.trim() ?? ""].filter(Boolean).join("\n"),
          facts: [`Kelas: ${c.title}`, `Materi: ${ls.length}`, c.summary ? `Isi: ${c.summary}` : ""].filter(Boolean),
        });
      }
    }
    return out;
  };

  // ---------- 5. Sertifikat SEF
  const fromCertificates = async () => {
    const out: CvSuggestion[] = [];
    const { data: certs } = await supabase.from("certificates").select("id, step, code, issued_at").eq("user_id", uid);
    for (const c of (certs ?? []) as { id: string; step: string; code: string; issued_at: string }[]) {
      const step = SEF_STEPS.find((s) => s.key === c.step);
      out.push({ source: "certificate", source_id: c.id, section: "certification", icon: "🏅", origin: "Sertifikat SEF", title: `Sertifikat ${step?.name ?? c.step}`, org: "EClub · Sustainable Entrepreneur Framework", start_date: null, end_date: day(c.issued_at), is_current: false, description: `${step?.desc ?? ""}\nNomor sertifikat ${c.code} (cek keaslian di eclub.co.id/cek-sertifikat).`.trim(), facts: [`Sertifikat ${step?.name}`, `Kode ${c.code}`] });
    }
    return out;
  };

  // ---------- 6. Event & webinar EClub yang diikuti
  const fromEvents = async () => {
    const out: CvSuggestion[] = [];
    const { data: regs } = await supabase.from("event_registrations").select("event_id, status, events(title, speaker, starts_at)").eq("user_id", uid).eq("status", "confirmed");
    for (const r of (regs ?? []) as unknown as { event_id: string; events: { title: string; speaker: string | null; starts_at: string } | null }[]) {
      if (!r.events || r.events.starts_at > new Date().toISOString()) continue;
      out.push({ source: "event", source_id: r.event_id, section: "training", icon: "🎤", origin: "Event EClub", title: r.events.title, org: `EClub${r.events.speaker ? ` · bersama ${r.events.speaker}` : ""}`, start_date: null, end_date: day(r.events.starts_at), is_current: false, description: "Peserta event pengembangan diri & kewirausahaan.", facts: [`Event: ${r.events.title}`] });
    }
    return out;
  };

  // ---------- 7. Mimpi karier/bisnis/pendidikan yang tercapai
  const fromDreams = async () => {
    const out: CvSuggestion[] = [];
    const dreams = await getDreams().catch(() => []);
    for (const d of dreams.filter((x) => x.status === "achieved" && ["Karier", "Bisnis", "Pendidikan", "Sosial"].includes(x.category))) {
      out.push({ source: "dream", source_id: d.id, section: "award", icon: "💎", origin: `Mimpi tercapai · ${d.category}`, title: d.title, org: null, start_date: null, end_date: d.target_date, is_current: false, description: d.why?.trim() ? `Diwujudkan dengan perencanaan bertahap. Alasan: ${d.why.trim().slice(0, 160)}` : "Diwujudkan dengan perencanaan dan langkah aksi bertahap.", facts: [`Mimpi: ${d.title}`, d.why ? `Alasan: ${d.why}` : ""].filter(Boolean) });
    }
    return out;
  };

  // Tujuh sumber dibaca bersamaan (31 Des 2026), urutannya tetap seperti di atas.
  return (await Promise.all([fromWork(), fromAgenda(), fromBooks(), fromCourses(), fromCertificates(), fromEvents(), fromDreams()])).flat();
}

export const keyOf = (s: { source: string; source_id: string | null }) => `${s.source}:${s.source_id}`;

/** Ide keahlian dari People Style, Business Skills, Peta Income, dan aktivitas. */
async function skillIdeas(sources: CvSuggestion[]): Promise<{ skills: string[]; from: string[] }> {
  const [disc, ew, inc] = await Promise.all([getDiscResult().catch(() => null), getAssessmentResults("8-wheel-entrepreneur", 1).catch(() => []), getIncomeProfile().catch(() => null)]);
  const ideas: string[] = [];
  const from: string[] = [];
  if (disc) {
    ideas.push(...DISC_SKILLS[disc.result.natural.primary as "D" | "I" | "S" | "C"]);
    from.push("People Style");
  }
  if (ew[0]) {
    const top = Object.entries(ew[0].scores).filter(([, v]) => Number(v) >= 7).sort((a, b) => Number(b[1]) - Number(a[1]));
    ideas.push(...top.map(([k]) => WHEEL_SKILLS[k]).filter(Boolean));
    if (top.length) from.push("Business Skills");
  }
  if (inc?.talents.length) {
    ideas.push(...inc.talents.slice(0, 5));
    from.push("Peta Income");
  }
  if (sources.some((s) => s.source === "workspace" && (s.section === "project" || s.section === "experience"))) ideas.push("Manajemen project", "Koordinasi tim");
  if (sources.some((s) => s.source === "book")) ideas.push("Pembukuan usaha", "Pengelolaan keuangan");
  if (sources.some((s) => s.source === "agenda")) ideas.push("Penyelenggaraan acara");
  return { skills: [...new Set(ideas)], from };
}

export type CvAnalysis = { strengths: string[]; grow: string[]; links: { label: string; href: string }[] };

/** Analisis kelebihan & kekurangan tanpa AI: dari People Style, Business Skills, dan konsistensi di EClub. */
async function analysis(supabase: Supa, sources: CvSuggestion[]): Promise<CvAnalysis> {
  const [disc, ew] = await Promise.all([getDiscResult().catch(() => null), getAssessmentResults("8-wheel-entrepreneur", 1).catch(() => [])]);
  const strengths: string[] = [];
  const grow: string[] = [];
  const links: CvAnalysis["links"] = [];
  if (disc) {
    const ins = INSIGHTS[disc.result.natural.primary];
    strengths.push(`${ins.name} (${ins.tagline}): ${ins.summary}`);
    grow.push(...ins.blindspots.slice(0, 2));
  } else links.push({ label: "Ikuti People Style untuk analisis kekuatan", href: "/gaya-diri" });
  if (ew[0]) {
    const dims = eightWheel.dimensions;
    const sorted = Object.entries(ew[0].scores).sort((a, b) => Number(b[1]) - Number(a[1]));
    const label = (k: string) => dims.find((d) => d.key === k)?.label ?? k;
    const hi = sorted.filter(([, v]) => Number(v) >= 7).slice(0, 2);
    const lo = sorted.filter(([, v]) => Number(v) < 5.5).slice(-2);
    if (hi.length) strengths.push(`Kompetensi menonjol (Business Skills): ${hi.map(([k, v]) => `${label(k)} ${Number(v).toFixed(1)}`).join(", ")}.`);
    if (lo.length) grow.push(`Kompetensi yang masih bisa diasah (Business Skills): ${lo.map(([k, v]) => `${label(k)} ${Number(v).toFixed(1)}`).join(", ")}.`);
  } else links.push({ label: "Ikuti Business Skills untuk peta kompetensi", href: "/assessment/8-wheel-entrepreneur" });
  const from = todayJakarta(-29);
  const { data: daily } = await supabase.from("daily_actions").select("done").gte("action_date", from).lte("action_date", todayJakarta()).limit(1000);
  const d = (daily ?? []) as { done: boolean }[];
  if (d.length >= 10) {
    const rate = Math.round((d.filter((x) => x.done).length / d.length) * 100);
    if (rate >= 70) strengths.push(`Disiplin eksekusi: ${rate}% rencana harian 30 hari terakhir tuntas.`);
    else if (rate < 50) grow.push(`Konsistensi menuntaskan rencana harian baru ${rate}% dalam 30 hari terakhir.`);
  }
  const led = sources.filter((s) => s.source === "workspace" && /Pemimpin|Pemilik|Ketua/.test(s.title)).length;
  if (led) strengths.push(`Inisiatif & kepemimpinan: memimpin ${led} aktivitas/project di EClub.`);
  if (!sources.some((s) => ["experience", "project", "organization"].includes(s.section))) {
    grow.push("Belum ada pengalaman tim yang tercatat di EClub.");
    links.push({ label: "Buat Aktivitas atau Project supaya pengalaman tercatat otomatis", href: "/tim" });
  }
  if (!sources.some((s) => s.source === "course" || s.source === "certificate")) links.push({ label: "Tuntaskan kelas SEF untuk menambah pelatihan & sertifikat", href: "/learn" });
  return { strengths, grow, links };
}

export type CvState = {
  name: string;
  profile: CvProfile;
  saved: boolean;
  entries: CvEntry[];
  suggestions: CvSuggestion[];
  skipped: CvEntry[];
  linked: Record<string, CvSuggestion>;
  skills: { skills: string[]; from: string[] };
  analysis: CvAnalysis;
  ready: boolean;
};

const EMPTY: CvProfile = { headline: null, summary: null, phone: null, email: null, city: null, links: null, skills: [], languages: [] };

/** Contoh isi untuk mode demo (tanpa database). */
function DEMO_STATE(name: string): CvState {
  const e = (x: Partial<CvEntry> & Pick<CvEntry, "id" | "section" | "title">): CvEntry => ({ org: null, location: null, start_date: null, end_date: null, is_current: false, description: null, source: "manual", source_id: null, auto_dates: true, included: true, sort: 0, ...x });
  return {
    name,
    profile: { headline: "Pemilik Usaha Kuliner | Koordinator Komunitas UMKM", summary: "Pemilik usaha kuliner rumahan yang terbiasa memimpin tim kecil dan menyelenggarakan acara komunitas. Menuntaskan kelas Sustainable Entrepreneur Framework dan menjalankan pembukuan usaha secara rutin. Ingin berkembang di bidang operasional dan pemasaran UMKM.", phone: "+62 812 3456 7890", email: "nisa@contoh.id", city: "Kota Yogyakarta", links: null, skills: ["Kepemimpinan", "Komunikasi", "Pembukuan usaha", "Manajemen project"], languages: ["Bahasa Indonesia", "Bahasa Inggris (dasar)"] },
    saved: true,
    entries: [
      e({ id: "d1", section: "experience", title: "Pemilik Usaha", org: "Dapur Nisa", start_date: "2024-03-01", is_current: true, source: "book", source_id: "b1", description: "Mendirikan dan mengelola usaha Dapur Nisa.\nMenjalankan pembukuan usaha secara rutin (412 transaksi tercatat)." }),
      e({ id: "d2", section: "project", title: "Pemimpin Project", org: "Bazar UMKM Ramadan", start_date: "2025-02-01", end_date: "2025-04-01", source: "workspace", source_id: "w1", description: "Memimpin dan mengoordinasikan tim beranggotakan 6 orang.\nMenyelesaikan 18 tugas, di antaranya \"Booking tempat\", \"Kurasi 20 tenant\".\nMencapai target \"Tenant terisi\" (20/20 tenant)." }),
      e({ id: "d3", section: "education", title: "SMK Tata Boga", org: "SMKN 6 Yogyakarta", start_date: "2015-07-01", end_date: "2018-06-01" }),
      e({ id: "d4", section: "training", title: "Spark: Menyalakan Kembali Gairah", org: "EClub · Sustainable Entrepreneur Framework", start_date: "2025-01-01", end_date: "2025-01-01", source: "course", source_id: "c1", description: "Menuntaskan 5 materi." }),
    ],
    suggestions: [
      { source: "workspace", source_id: "w2", section: "organization", icon: "🤝", origin: "Aktivitas · Komunitas", title: "Pengurus", org: "Komunitas UMKM Jogja", start_date: "2025-06-01", end_date: null, is_current: true, description: "Bekerja sama dalam tim beranggotakan 14 orang.\nMenyelesaikan 9 tugas, di antaranya \"Kopdar bulanan\".\nMengikuti 5 rapat/acara terjadwal.", facts: [] },
      { source: "certificate", source_id: "s1", section: "certification", icon: "🏅", origin: "Sertifikat SEF", title: "Sertifikat Personal Mapping", org: "EClub · Sustainable Entrepreneur Framework", start_date: null, end_date: "2025-03-01", is_current: false, description: "Nomor sertifikat EC-2025-0001.", facts: [] },
    ],
    skipped: [],
    linked: {},
    skills: { skills: ["Orientasi hasil", "Negosiasi", "Penyelenggaraan acara"], from: ["People Style", "Business Skills"] },
    analysis: { strengths: ["Daya Dorong (Si Penggerak Hasil): berorientasi pada hasil dan cepat mengambil keputusan.", "Inisiatif & kepemimpinan: memimpin 2 aktivitas/project di EClub."], grow: ["Terlalu cepat memutuskan tanpa mendengar"], links: [{ label: "Ikuti Business Skills untuk peta kompetensi", href: "/assessment/8-wheel-entrepreneur" }] },
    ready: true,
  };
}

/** Semua isi halaman CV. Tanggal baris yang tersambung ke EClub ikut diperbarui otomatis. */
export async function getCvState(): Promise<CvState> {
  const profile = await getProfile();
  if (isDemoMode) return DEMO_STATE(profile.full_name ?? "Nisa Rahmawati");
  const supabase = await createClient();
  warm(getDiscResult, () => getAssessmentResults("8-wheel-entrepreneur", 1), getIncomeProfile);
  const [sources, cvp, ent, me] = await Promise.all([
    collectSources(supabase, profile.id),
    supabase.from("cv_profiles").select("*").maybeSingle(),
    supabase.from("cv_entries").select("*"),
    supabase.from("profiles").select("whatsapp, regency").eq("id", profile.id).maybeSingle(),
  ]);
  const ready = !ent.error;
  const linked = Object.fromEntries(sources.map((s) => [keyOf(s), s]));
  let entries = sortEntries((ent.data ?? []) as CvEntry[]);
  // Tanggal otomatis mengikuti sumbernya (mis. project sudah selesai → tanggal selesai terisi).
  const stale = entries.filter((e) => e.source !== "manual" && e.auto_dates && linked[keyOf(e)] && (linked[keyOf(e)].start_date !== e.start_date || linked[keyOf(e)].end_date !== e.end_date || linked[keyOf(e)].is_current !== e.is_current));
  for (const e of stale) {
    const s = linked[keyOf(e)];
    await supabase.from("cv_entries").update({ start_date: s.start_date, end_date: s.end_date, is_current: s.is_current }).eq("id", e.id);
  }
  if (stale.length) entries = entries.map((e) => (stale.includes(e) ? { ...e, start_date: linked[keyOf(e)].start_date, end_date: linked[keyOf(e)].end_date, is_current: linked[keyOf(e)].is_current } : e));
  const taken = new Set(entries.map(keyOf));
  const row = cvp.data as (CvProfile & { user_id: string }) | null;
  const wa = (me.data?.whatsapp as string | null) ?? null;
  const base: CvProfile = row
    ? { ...EMPTY, ...row, skills: row.skills ?? [], languages: row.languages ?? [] }
    : { ...EMPTY, email: profile.email || null, phone: wa ? `+${wa.replace(/^\+/, "")}` : null, city: regencyName(me.data?.regency as string | null) ?? null, languages: ["Bahasa Indonesia"] };
  const [skills, ana] = await Promise.all([skillIdeas(sources), analysis(supabase, sources)]);
  return {
    name: profile.full_name ?? "",
    profile: base,
    saved: !!row,
    entries: entries.filter((e) => e.included),
    suggestions: sources.filter((s) => !taken.has(keyOf(s))),
    skipped: entries.filter((e) => !e.included),
    linked,
    skills: { skills: skills.skills.filter((s) => !base.skills.includes(s)), from: skills.from },
    analysis: ana,
    ready,
  };
}

/** Jumlah bahan CV yang sudah ditemukan (untuk ajakan di Profil & halaman terkunci). */
export async function countCvSources(): Promise<number> {
  if (isDemoMode) return 0;
  const profile = await getProfile();
  const supabase = await createClient();
  return (await collectSources(supabase, profile.id).catch(() => [])).length;
}
