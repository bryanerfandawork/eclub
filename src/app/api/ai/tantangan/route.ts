import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_SMART, aiConfigured, aiQuota, buildTodayContext, buildUserContext, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { getYearChallenge, yearAiKey } from "@/lib/game-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ringkasan", "langkah"],
  properties: {
    ringkasan: { type: "string" },
    langkah: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["judul", "kapan", "alasan"],
        properties: { judul: { type: "string" }, kapan: { type: "string" }, alasan: { type: "string" } },
      },
    },
  },
} as const;

/**
 * Saran Pro AI untuk Tantangan Tahunan (Ridha, 14 Des 2026): langkah konkret berdasarkan data diri & kondisi saat ini.
 * Memakai kuota Coach (Pro AI, kredit sama dengan Coach). Hasil disimpan di ai_notes (kind "tantangan").
 */
export async function POST() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const y = await getYearChallenge();
  if (!y.c || !y.view) return NextResponse.json({ error: "Mulai tantangan Wujudkan mimpi dulu." }, { status: 400 });
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Saran AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_SMART, null, 1, q);

  const [profile, today] = await Promise.all([buildUserContext().catch(() => ""), buildTodayContext().catch(() => "")]);
  const challenge = [
    `Tantangan: wujudkan mimpi "${y.dream?.title ?? "-"}" dalam ${y.view.years} tahun (mulai ${y.view.start}, selesai ${y.view.end}).`,
    `Sekarang tahun ke-${y.view.yearNo}, waktu berjalan ${y.view.timePct}%, sisa ${y.view.daysLeft} hari. Kemajuan mimpi ${y.dream?.pct ?? 0}%.`,
    `Rencana dasar dari aplikasi: ${y.plan.map((p) => `${p.title} (${p.why})`).join("; ")}`,
  ].join("\n");
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_SMART,
      max_tokens: 4000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Anda menyusun rencana tantangan Wujudkan mimpi: langkah konkret supaya pengguna mewujudkan satu mimpi dalam batas waktunya.
- ringkasan: 1-2 kalimat hangat tentang kondisi saat ini dan fokus utama.
- langkah: 5-8 langkah, diurutkan dari yang paling dulu dikerjakan. judul maks 70 karakter, bisa langsung dikerjakan.
  kapan = "Pekan ini", "Bulan ini", "Tiap hari", "Tiap pekan", atau nama bulan/tahun. alasan = 1 kalimat, pakai data pengguna.
Sesuaikan dengan karakter, kondisi keuangan, usaha, dan waktu pengguna. Jangan mengarang data.

Data pengguna:
${profile}

Keadaan hari ini:
${today}`,
      messages: [{ role: "user", content: `${challenge}\n\nSusun langkah tantangan saya.` }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const out = JSON.parse(txt) as { ringkasan: string; langkah: { judul: string; kapan: string; alasan: string }[] };
    out.langkah = (out.langkah ?? []).slice(0, 8);
    await supabase.from("ai_notes").upsert({ kind: "tantangan", period: yearAiKey(y.c), content: out }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ ai: { ...out, at: new Date().toISOString() } });
  } catch (e) {
    console.error("tantangan ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Saran AI belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
