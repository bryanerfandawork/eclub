import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_SMART, aiConfigured, aiQuota, buildUserContext, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { bizReport, periodOf, reportForAi } from "@/lib/biz-report";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export type BizAi = {
  judul: string;
  ringkasan: string;
  kekuatan: string[];
  masalah: string[];
  strategi: { judul: string; alasan: string; rencana: string }[];
  target: string;
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["judul", "ringkasan", "kekuatan", "masalah", "strategi", "target"],
  properties: {
    judul: { type: "string" },
    ringkasan: { type: "string" },
    kekuatan: { type: "array", items: { type: "string" } },
    masalah: { type: "array", items: { type: "string" } },
    strategi: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["judul", "alasan", "rencana"],
        properties: { judul: { type: "string" }, alasan: { type: "string" }, rencana: { type: "string" } },
      },
    },
    target: { type: "string" },
  },
} as const;

export async function GET(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ configured: false });
  const p = periodOf(new URL(req.url).searchParams.get("p") ?? undefined);
  const supabase = await createClient();
  const [{ data }, q] = await Promise.all([
    supabase.from("ai_notes").select("content, created_at").eq("kind", "bisnis").eq("period", p.key).maybeSingle(),
    aiQuota(supabase, "ai_coach"),
  ]);
  return NextResponse.json({ configured: true, analysis: data?.content ?? null, at: data?.created_at ?? null, pro: q.limit !== 0, left: q.left });
}

export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { p?: string };
  const period = periodOf(body.p);
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Analisis Bisnis AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, "sesi analisis"), topup: true }, { status: 429 });
  const report = await bizReport(period);
  if (!report.shop) return NextResponse.json({ error: "Buat usaha di Bisnisku dulu." }, { status: 400 });
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_SMART, null, 1, q);
  const profile = await buildUserContext().catch(() => "");
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_SMART,
      max_tokens: 6000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Anda sekarang menjadi konsultan bisnis untuk UMKM Indonesia. Baca angka usaha pengguna lalu beri analisis yang jujur, hangat, dan sangat praktis, dengan bahasa sederhana.
- judul: satu kalimat yang menggambarkan kondisi usaha periode ini.
- ringkasan: 2-3 kalimat, sebut angka penting.
- kekuatan: 2-3 hal yang sudah bagus (pakai data).
- masalah: 1-3 hal yang paling menghambat laba (pakai data; mis. margin tipis, produk rugi, modal belum diisi, stok menipis, pelanggan tidak kembali, uang laci sering tidak pas, shift sepi atau kekurangan orang di jam ramai).
- strategi: TEPAT 3 strategi untuk periode berikutnya, urut dari dampak terbesar. alasan = kenapa (pakai angka). rencana = satu kalimat aksi yang bisa langsung dicatat (maks 80 karakter).
- target: satu target angka yang realistis untuk periode berikutnya (mis. omzet atau laba), dengan cara mencapainya dalam 1 kalimat.
Hubungkan dengan mimpi pengguna bila relevan. Jangan mengarang data. Bila data sedikit, sarankan mulai mencatat lewat Kasir dan mengisi modal produk.

Data pengguna:
${profile}`,
      messages: [{ role: "user", content: `Angka usaha saya:\n${reportForAi(report)}\n\nTolong analisis dan beri strategi berikutnya.` }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const analysis = JSON.parse(txt) as BizAi;
    analysis.strategi = (analysis.strategi ?? []).slice(0, 3);
    await supabase.from("ai_notes").upsert({ kind: "bisnis", period: period.key, content: analysis }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ analysis, at: new Date().toISOString() });
  } catch (e) {
    console.error("bisnis ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Analisis belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
