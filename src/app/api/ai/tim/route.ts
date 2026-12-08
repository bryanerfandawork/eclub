import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { getChildren } from "@/lib/team-induk";
import { childrenText, weekMonday } from "@/lib/team-summary";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Saran AI untuk pimpinan Aktivitas Induk (Pro AI): tim mana yang perlu dibantu dan langkahnya. */
export type TeamAi = {
  ringkasan: string;
  bantu: { tim: string; alasan: string; langkah: string }[];
  apresiasi: string;
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ringkasan", "bantu", "apresiasi"],
  properties: {
    ringkasan: { type: "string" },
    bantu: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["tim", "alasan", "langkah"], properties: { tim: { type: "string" }, alasan: { type: "string" }, langkah: { type: "string" } } },
    },
    apresiasi: { type: "string" },
  },
} as const;

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const period = (ws: string) => `${ws}:${weekMonday(todayJakarta())}`;

export async function GET(req: Request) {
  const ws = new URL(req.url).searchParams.get("ws") ?? "";
  if (isDemoMode || !aiConfigured() || !isId(ws)) return NextResponse.json({ configured: false });
  const supabase = await createClient();
  const [{ data }, q] = await Promise.all([supabase.from("ai_notes").select("content, created_at").eq("kind", "tim").eq("period", period(ws)).maybeSingle(), aiQuota(supabase, "ai_coach")]);
  return NextResponse.json({ configured: true, analysis: data?.content ?? null, at: data?.created_at ?? null, pro: q.limit !== 0 });
}

export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const { ws = "" } = (await req.json().catch(() => ({}))) as { ws?: string };
  if (!isId(ws)) return NextResponse.json({ error: "Aktivitas tidak dikenal." }, { status: 400 });
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Saran AI untuk pimpinan khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, "sesi saran"), topup: true }, { status: 429 });
  const data = await getChildren(ws);
  const teams = (data?.children ?? []).filter((c) => c.status === "active" && !c.archived && c.stats);
  if (!data?.allowed || !teams.length) return NextResponse.json({ error: "Belum ada tim di bawah aktivitas ini." }, { status: 400 });
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_MODEL, null, 1, q);
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 2000,
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Anda sekarang membantu seorang pimpinan yang memantau beberapa tim. Baca angka tiap tim lalu beri saran yang jujur, hangat, dan sangat praktis, dalam bahasa Indonesia yang sederhana.
- ringkasan: 2 kalimat tentang keadaan semua tim minggu ini (sebut angka penting).
- bantu: 1-3 tim yang paling perlu dibantu, urut dari yang paling mendesak. alasan = kenapa (pakai angka). langkah = satu aksi konkret untuk pimpinan minggu ini (maks 100 karakter), mis. ajak ngobrol, bagi ulang tugas orang yang paling sibuk, kurangi tugas.
- apresiasi: satu kalimat pujian untuk tim yang paling baik (sebut namanya), supaya pimpinan bisa menyampaikannya.
Jangan mengarang data. Bila semua tim baik, katakan begitu dan bantu boleh kosong.`,
      messages: [{ role: "user", content: `Keadaan tim di bawah saya:\n${childrenText(teams)}` }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const analysis = JSON.parse(txt) as TeamAi;
    analysis.bantu = (analysis.bantu ?? []).slice(0, 3);
    await supabase.from("ai_notes").upsert({ kind: "tim", period: period(ws), content: analysis }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ analysis, at: new Date().toISOString() });
  } catch (e) {
    console.error("tim ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Saran belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
