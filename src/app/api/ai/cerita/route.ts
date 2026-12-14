import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { storyContext } from "@/app/actions/story";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const FEELINGS = ["bangga", "senang", "capek_senang", "sedih", "lelah", "cemas", "marah", "netral"] as const;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["balasan", "perasaan", "syukur", "kebiasaan", "rencana_selesai", "rencana_baru", "uang"],
  properties: {
    balasan: { type: "string" },
    perasaan: { type: "string", enum: [...FEELINGS] },
    syukur: { type: "array", items: { type: "string" } },
    kebiasaan: { type: "array", items: { type: "string" } },
    rencana_selesai: { type: "array", items: { type: "string" } },
    rencana_baru: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["judul", "besok"], properties: { judul: { type: "string" }, besok: { type: "boolean" } } },
    },
    uang: { type: "string" },
  },
} as const;

/**
 * Cerita ke Tumbu, Pro AI (Ridha, 14 Des 2026): AI memahami cerita bebas, membalas lebih pribadi,
 * dan menyiapkan isian laporan (pratinjau di HP, member yang memutuskan simpan). 1 kredit per cerita (kuota ai_messages).
 */
export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { text?: string; name?: string; first?: string };
  const text = String(body.text ?? "").trim().slice(0, 1200);
  if (text.length < 3) return NextResponse.json({ error: "Ceritanya masih kosong." }, { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const q = await aiQuota(supabase, "ai_messages");
  if (q.limit === 0) return NextResponse.json({ error: "Balasan AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_messages"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_messages", AI_MODEL, null, 1, q);

  const ctx = await storyContext();
  const habits = ctx.habits.filter((h) => !h.done);
  const name = String(body.name ?? "Tumbu").slice(0, 30);
  const first = String(body.first ?? "").slice(0, 30);
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 1200,
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Sekarang Anda berbicara sebagai "${name}", avatar Teman Tumbuh milik ${first || "pengguna"} di aplikasi EClub. Pengguna bercerita tentang harinya.
- balasan: 1-3 kalimat hangat dalam bahasa Indonesia sehari-hari. Tunjukkan empati, simpati, atau sanjungan sesuai isi cerita. Sebut hal spesifik dari ceritanya. Jangan menggurui, jangan mengulang kalimat klise.
- perasaan: perasaan utama pengguna.
- syukur: hal baik dari cerita yang pantas disyukuri (maks 3, kalimat pendek). Kosongkan bila ceritanya sedih semua.
- kebiasaan: id kebiasaan yang jelas sudah dilakukan menurut cerita. Hanya dari daftar di bawah.
- rencana_selesai: id rencana yang jelas sudah dikerjakan menurut cerita. Hanya dari daftar di bawah.
- rencana_baru: niat yang disebut ("mau", "besok", "harus") dan belum ada di daftar rencana (maks 3). besok=true bila untuk besok.
- uang: bagian cerita yang menyebut uang masuk/keluar dengan nominal, ditulis singkat (contoh "bensin 30rb, jual kue 150rb"). Kosongkan bila tidak ada.
Jangan mengarang. Kosongkan bagian yang tidak disebut.

Kebiasaan yang belum dicentang hari ini:
${habits.map((h) => `- ${h.id}: ${h.name}`).join("\n") || "(tidak ada)"}

Rencana yang belum selesai:
${ctx.plans.map((p) => `- ${p.id}: ${p.title}`).join("\n") || "(tidak ada)"}`,
      messages: [{ role: "user", content: text }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const raw = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const out = JSON.parse(raw) as { balasan: string; perasaan: string; syukur: string[]; kebiasaan: string[]; rencana_selesai: string[]; rencana_baru: { judul: string; besok: boolean }[]; uang: string };
    const hIds = new Set(habits.map((h) => h.id));
    const pIds = new Set(ctx.plans.map((p) => p.id));
    return NextResponse.json({
      reply: String(out.balasan ?? "").slice(0, 400),
      feeling: (FEELINGS as readonly string[]).includes(out.perasaan) ? out.perasaan : "netral",
      syukur: (out.syukur ?? []).map((s) => String(s).slice(0, 200)).slice(0, 3),
      habits: (out.kebiasaan ?? []).filter((id) => hIds.has(id)).slice(0, 10),
      done: (out.rencana_selesai ?? []).filter((id) => pIds.has(id)).slice(0, 5),
      plans: (out.rencana_baru ?? []).map((p) => ({ text: String(p.judul ?? "").slice(0, 120), tomorrow: !!p.besok })).filter((p) => p.text).slice(0, 3),
      uang: String(out.uang ?? "").slice(0, 300),
    });
  } catch (e) {
    console.error("cerita ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Balasan AI belum berhasil. Coba lagi nanti." }, { status: 502 });
  }
}
