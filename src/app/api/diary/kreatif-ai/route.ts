import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage } from "@/lib/ai";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Halaman Kreatif Diary, khusus Pro AI (kuota ai_journal, 1 kredit):
 *  - mode "baca": gambar halaman → teks tulisan tangan (supaya bisa dicari & dijadikan rencana).
 *  - mode "kata": usul 6 kata/kalimat pendek untuk stiker, dari suasana hati & judul (tanpa isi Diary).
 * Gambar tidak disimpan di server, hanya dikirim sekali ke AI.
 */
export async function POST(req: Request) {
  if (isDemoMode) return NextResponse.json({ error: "Mode demo." }, { status: 400 });
  if (!aiConfigured()) return NextResponse.json({ error: "Fitur AI belum aktif." }, { status: 503 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { mode?: unknown; image?: unknown; mood?: unknown; title?: unknown };
  const mode = body.mode === "kata" ? "kata" : "baca";
  const image = typeof body.image === "string" ? body.image.replace(/^data:image\/jpeg;base64,/, "") : "";
  if (mode === "baca" && (!image || image.length > 5_000_000 || !/^[A-Za-z0-9+/=]+$/.test(image))) return NextResponse.json({ error: "Gambar halaman tidak terbaca." }, { status: 400 });

  const q = await aiQuota(supabase, "ai_journal");
  if (q.limit === 0) return NextResponse.json({ error: "Fitur ini khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok || !(await chargeAi(supabase, q, "ai_journal"))) return NextResponse.json({ error: outOfCredit(q, "kali"), topup: true }, { status: 429 });

  const mood = String(body.mood ?? "").slice(0, 30);
  const title = String(body.title ?? "").slice(0, 120);
  const content: Anthropic.ContentBlockParam[] =
    mode === "baca"
      ? [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
          { type: "text", text: "Salin semua tulisan (tangan maupun ketik) di halaman jurnal ini apa adanya, baris demi baris, dalam bahasa aslinya. Abaikan gambar, stiker tanpa tulisan, dan hiasan. Jika ada kata yang tidak terbaca, tulis [?]. Jika tidak ada tulisan, kembalikan teks kosong." },
        ]
      : [{ type: "text", text: `Buat 6 kata/kalimat sangat pendek (maks 18 huruf) dalam bahasa Indonesia yang hangat dan menyemangati, untuk stiker jurnal. Suasana hati penulis: ${mood || "tidak disebut"}. Judul halaman: ${title || "tidak ada"}. Jangan memakai tanda kutip atau emoji.` }];
  const schema =
    mode === "baca"
      ? { type: "object", additionalProperties: false, required: ["text"], properties: { text: { type: "string" } } }
      : { type: "object", additionalProperties: false, required: ["words"], properties: { words: { type: "array", items: { type: "string" } } } };
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: mode === "baca" ? 3000 : 400,
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      messages: [{ role: "user", content }],
    });
    await recordUsage(supabase, "ai_journal", AI_MODEL, res.usage, 1, q);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const parsed = JSON.parse(txt) as { text?: string; words?: string[] };
    if (mode === "baca") return NextResponse.json({ text: String(parsed.text ?? "").trim().slice(0, 20000) });
    const words = (parsed.words ?? []).map((w) => String(w).replace(/["“”]/g, "").trim().slice(0, 24)).filter(Boolean).slice(0, 6);
    return NextResponse.json({ words });
  } catch {
    return NextResponse.json({ error: "AI sedang sibuk. Coba lagi sebentar." }, { status: 502 });
  }
}
