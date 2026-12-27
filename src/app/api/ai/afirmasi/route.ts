import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { getAmalanState } from "@/lib/amalan-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["afirmasi"],
  properties: { afirmasi: { type: "array", items: { type: "string" } } },
} as const;

/**
 * Afirmasi pribadi Pro AI untuk Game Doa & Afirmasi (Ridha, 19 Des 2026): disusun dari mimpi & tugas hari ini.
 * 1 kredit (kuota ai_messages). Hasil tidak disimpan, langsung dimainkan.
 */
export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { gender?: string };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const q = await aiQuota(supabase, "ai_messages");
  if (q.limit === 0) return NextResponse.json({ error: "Afirmasi AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_messages"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_messages", AI_MODEL, null, 1, q);
  const st = await getAmalanState();
  const g = body.gender === "P" ? "Pengguna perempuan." : body.gender === "L" ? "Pengguna laki-laki." : "Jenis kelamin pengguna tidak diketahui, jadi jangan menyebutnya.";
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 600,
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Susun 5 afirmasi pribadi untuk diucapkan keras-keras berulang kali di mini game. ${g}
- Bahasa Indonesia sehari-hari, diawali "Aku" atau "Saya", 3-8 kata, kalimat positif masa kini (bukan "akan"), mudah diucapkan.
- Netral untuk semua agama: jangan memakai istilah atau doa agama tertentu.
- Pakai hal spesifik dari mimpi & tugas di bawah bila ada. Tanpa emoji, tanpa tanda kutip.

Mimpi: ${st.dreams.slice(0, 5).join("; ") || "(belum ada)"}
Tugas & rencana hari ini: ${st.tasks.slice(0, 6).join("; ") || "(belum ada)"}`,
      messages: [{ role: "user", content: "Buatkan afirmasi saya hari ini." }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const raw = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const out = JSON.parse(raw) as { afirmasi?: string[] };
    const list = (out.afirmasi ?? []).map((s) => String(s).replace(/["“”]/g, "").replace(/\s+/g, " ").trim().slice(0, 80)).filter((s) => s.length >= 4).slice(0, 5);
    return NextResponse.json({ list });
  } catch (e) {
    console.error("afirmasi ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Afirmasi AI belum berhasil. Coba lagi nanti." }, { status: 502 });
  }
}
