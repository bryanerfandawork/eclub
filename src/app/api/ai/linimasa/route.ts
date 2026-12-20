import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { MEDIA, type MediaType } from "@/lib/linimasa";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Rangkuman bulanan Linimasa (Pro AI, kuota ai_coach = 1 sesi coach): cerita hangat dari momen 30 hari terakhir milik sendiri.
 * Hanya momen sendiri yang dibaca; tidak disimpan.
 */
export async function POST() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("tl_moments")
    .select("kind, body, feeling, media_type, media_title, place_name, with_ids, created_at")
    .eq("user_id", user.id)
    .gte("created_at", since)
    .order("created_at")
    .limit(120);
  if (error) return NextResponse.json({ error: "Linimasa belum siap." }, { status: 503 });
  const rows = (data ?? []) as { kind: string; body: string | null; feeling: string | null; media_type: MediaType | null; media_title: string | null; place_name: string | null; with_ids: string[]; created_at: string }[];
  if (rows.length < 3) return NextResponse.json({ error: "Bagikan minimal 3 momen bulan ini dulu, lalu minta rangkumannya." }, { status: 400 });
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Rangkuman AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_MODEL, null, 1, q);
  const lines = rows.map((r) => {
    const d = new Date(r.created_at).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });
    const bits = [r.kind, r.media_type ? `${MEDIA[r.media_type].verb} ${r.media_title}` : "", r.place_name ? `di ${r.place_name}` : "", r.with_ids?.length ? `bersama ${r.with_ids.length} teman` : "", r.feeling ? `merasa ${r.feeling}` : "", r.body ?? ""];
    return `${d}: ${bits.filter(Boolean).join(" · ").slice(0, 220)}`;
  });
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 500,
      system: `${await systemPrompt()}\n\nTulis rangkuman bulan ini dari momen Linimasa pengguna: 1 paragraf hangat (maks 110 kata, bahasa sangat sederhana, sapa "kamu"), sebut 2-3 momen paling berkesan, lalu 1 kalimat semangat untuk bulan depan. Tanpa markdown, tanpa mengarang hal yang tidak ada di data.`,
      messages: [{ role: "user", content: lines.join("\n") }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    const text = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text?.trim() ?? "";
    if (!text || res.stop_reason === "refusal") throw new Error("empty");
    return NextResponse.json({ text: text.slice(0, 1200) });
  } catch (e) {
    console.error("linimasa ai", e);
    return NextResponse.json({ error: "Rangkuman AI belum berhasil. Coba lagi nanti." }, { status: 502 });
  }
}
