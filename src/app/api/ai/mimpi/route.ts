import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_SMART, aiConfigured, aiQuota, buildTodayContext, buildUserContext, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { getDream } from "@/lib/data";
import { dreamPace } from "@/lib/dream-pace";
import { DREAM_AI_KIND, dreamAiKey, getOldYear } from "@/lib/dream-pace-server";
import { todayJakarta } from "@/lib/format";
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
 * Saran Pro AI untuk satu mimpi (dulu bagian Tantangan Tahunan): langkah konkret berdasarkan data diri & kondisi saat ini.
 * Memakai kuota Coach (Pro AI, kredit sama dengan Coach). Hasil disimpan di ai_notes per mimpi.
 */
export async function POST(request: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = String(body?.id ?? "");
  const found = /^[0-9a-f-]{36}$/i.test(id) ? await getDream(id) : null;
  if (!found) return NextResponse.json({ error: "Mimpi tidak ditemukan." }, { status: 404 });
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Saran AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_SMART, null, 1, q);

  const [profile, today, old] = await Promise.all([buildUserContext().catch(() => ""), buildTodayContext().catch(() => ""), getOldYear()]);
  const { dream: d, actions } = found;
  const pace = dreamPace({ target: d.target_amount, saved: d.saved_amount, targetDate: d.target_date, created: d.created_at }, old?.dream_id === d.id ? old : null, todayJakarta());
  const text = [
    `Mimpi: "${d.title}" (${d.category}).${d.why ? ` Alasan: ${d.why}` : ""}`,
    d.target_amount ? `Dana terkumpul Rp${d.saved_amount.toLocaleString("id-ID")} dari Rp${d.target_amount.toLocaleString("id-ID")}.` : "Belum ada target dana.",
    pace ? `Target ${pace.end}, sisa ${pace.daysLeft} hari. Waktu berjalan ${pace.timePct}%, dana ${pace.fundPct}%.` : "Belum ada tanggal target.",
    `Langkah belum selesai: ${actions.filter((a) => !a.done).map((a) => a.title).join("; ") || "belum ada"}. Langkah selesai: ${actions.filter((a) => a.done).length}.`,
  ].join("\n");
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_SMART,
      max_tokens: 4000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Anda menyusun langkah konkret supaya pengguna mewujudkan satu mimpi tepat waktu.
- ringkasan: 1-2 kalimat hangat tentang kondisi saat ini dan fokus utama.
- langkah: 5-8 langkah, diurutkan dari yang paling dulu dikerjakan. judul maks 70 karakter, bisa langsung dikerjakan.
  kapan = "Pekan ini", "Bulan ini", "Tiap hari", "Tiap pekan", atau nama bulan/tahun. alasan = 1 kalimat, pakai data pengguna.
Sesuaikan dengan karakter, kondisi keuangan, usaha, dan waktu pengguna. Jangan mengarang data.

Data pengguna:
${profile}

Keadaan hari ini:
${today}`,
      messages: [{ role: "user", content: `${text}\n\nSusun langkah untuk mimpi saya.` }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const out = JSON.parse(txt) as { ringkasan: string; langkah: { judul: string; kapan: string; alasan: string }[] };
    out.langkah = (out.langkah ?? []).slice(0, 8);
    await supabase.from("ai_notes").upsert({ kind: DREAM_AI_KIND, period: dreamAiKey(d.id), created_at: new Date().toISOString(), content: out }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ ai: out });
  } catch (e) {
    console.error("mimpi ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Saran AI belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
