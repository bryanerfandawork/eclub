import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, buildUserContext, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { bullets, dateRange, sectionOf, type CvEntry, type CvProfile } from "@/lib/cv";
import { collectSources, cvAccess, keyOf } from "@/lib/cv-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type Task = "summary" | "entry" | "analysis";

const SCHEMAS = {
  summary: { type: "object", additionalProperties: false, required: ["headline", "summary"], properties: { headline: { type: "string" }, summary: { type: "string" } } },
  entry: { type: "object", additionalProperties: false, required: ["poin"], properties: { poin: { type: "array", items: { type: "string" } } } },
  analysis: {
    type: "object",
    additionalProperties: false,
    required: ["kekuatan", "kembangkan", "saran_cv", "posisi_cocok"],
    properties: { kekuatan: { type: "array", items: { type: "string" } }, kembangkan: { type: "array", items: { type: "string" } }, saran_cv: { type: "array", items: { type: "string" } }, posisi_cocok: { type: "array", items: { type: "string" } } },
  },
} as const;

const RULES = `Anda membantu menyusun CV berbahasa Indonesia yang memenuhi standar perusahaan dan ramah ATS (sistem penyaring lamaran):
- Kalimat aktif diawali kata kerja (Memimpin, Menyusun, Meningkatkan, Mengelola, Menyelesaikan).
- Pakai angka nyata dari data bila ada. JANGAN mengarang angka, nama perusahaan, gelar, atau capaian yang tidak ada di data.
- Tanpa kata "saya", tanpa emoji, tanpa format markdown.
- Jangan pernah menyebut istilah DISC; gunakan nama People Style (Daya Dorong, Daya Pikat, Daya Tahan, Daya Cermat) bila perlu.`;

function cvText(name: string, p: CvProfile | null, entries: CvEntry[]) {
  const lines = [`Nama: ${name || "-"}`, `Judul profesi: ${p?.headline || "-"}`, `Ringkasan: ${p?.summary || "-"}`, `Keahlian: ${(p?.skills ?? []).join(", ") || "-"}`];
  for (const e of entries) lines.push(`[${sectionOf(e.section).label}] ${e.title}${e.org ? ` · ${e.org}` : ""} (${dateRange(e) || "tanpa tanggal"}): ${bullets(e.description).join(" | ") || "-"}`);
  return lines.join("\n");
}

export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  if (!(await cvAccess())) return NextResponse.json({ error: "CV khusus member EClub Plus & Pro AI." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { task?: Task; id?: string; draft?: string };
  const task: Task = body.task === "entry" || body.task === "analysis" ? body.task : "summary";
  const q = await aiQuota(supabase, "ai_journal");
  if (q.limit === 0) return NextResponse.json({ error: "Tulis CV dengan AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, "bantu tulis"), topup: true }, { status: 429 });

  const [{ data: prof }, { data: rows }, { data: me }] = await Promise.all([
    supabase.from("cv_profiles").select("*").maybeSingle(),
    supabase.from("cv_entries").select("*").eq("included", true),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
  ]);
  const p = prof as CvProfile | null;
  const entries = (rows ?? []) as CvEntry[];
  const name = (me?.full_name as string | null) ?? "";

  let ask = "";
  if (task === "entry") {
    const e = entries.find((x) => x.id === body.id);
    if (!e) return NextResponse.json({ error: "Baris CV tidak ditemukan." }, { status: 404 });
    const src = e.source_id ? (await collectSources(supabase, user.id)).find((s) => keyOf(s) === keyOf(e)) : null;
    const draft = typeof body.draft === "string" && body.draft.trim() ? body.draft.slice(0, 2000) : (e.description ?? "");
    ask = `Poles poin capaian untuk satu baris CV.
Bagian: ${sectionOf(e.section).label}
Peran/judul: ${e.title}${e.org ? `\nTempat/organisasi: ${e.org}` : ""}
Periode: ${dateRange(e) || "-"}
Poin sekarang:\n${draft || "-"}
${src ? `Fakta dari aplikasi EClub:\n${src.facts.join("\n")}` : ""}

Tulis 2-5 poin (masing-masing maks 160 karakter), fokus pada dampak dan capaian. Isi field "poin".`;
  } else if (task === "summary") {
    ask = `Isi CV saat ini:\n${cvText(name, p, entries)}\n\nTulis "headline" (judul profesi singkat maks 80 karakter, boleh 2 peran dipisah " | ") dan "summary" (ringkasan profil 50-90 kata, 3-4 kalimat: siapa dia, keahlian utama dengan bukti, dan arah karier/usaha yang selaras dengan mimpinya).`;
  } else {
    ask = `Isi CV saat ini:\n${cvText(name, p, entries)}\n\nBuat analisis CV yang jujur dan membangun:
- kekuatan: 3-4 kelebihan yang terbukti dari data (sebut buktinya).
- kembangkan: 2-3 kekurangan/area yang perlu dikembangkan, dengan saran singkat cara mengembangkannya (boleh menyarankan fitur EClub seperti kelas SEF, Aktivitas, atau People Style).
- saran_cv: 3-4 perbaikan konkret untuk CV ini supaya lolos seleksi perusahaan.
- posisi_cocok: 3-5 posisi kerja atau jalur usaha yang cocok.`;
  }

  if (!(await chargeAi(supabase, q, "ai_journal"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }, "bantu tulis"), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_journal", AI_MODEL, null, 1, q);
  const ctx = await buildUserContext().catch(() => "");
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 2000,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMAS[task] } },
      system: `${await systemPrompt()}\n\n${RULES}\n\nData pengguna:\n${ctx}`,
      messages: [{ role: "user", content: ask }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const out = JSON.parse(res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}") as Record<string, unknown>;
    if (task === "entry") return NextResponse.json({ description: ((out.poin as string[]) ?? []).slice(0, 6).join("\n") });
    if (task === "analysis") {
      const at = new Date().toISOString();
      await supabase.from("cv_profiles").upsert({ user_id: user.id, ai_analysis: out, ai_analysis_at: at }, { onConflict: "user_id" });
      return NextResponse.json({ analysis: out, at });
    }
    return NextResponse.json({ headline: String(out.headline ?? "").slice(0, 120), summary: String(out.summary ?? "").slice(0, 1500) });
  } catch (e) {
    console.error("cv ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "AI belum berhasil menulis. Coba lagi nanti." }, { status: 502 });
  }
}
