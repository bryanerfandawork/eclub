import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, buildTodayContext, buildUserContext, recordUsage } from "@/lib/ai";
import type { Nudge } from "@/lib/ai-actions";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sapaan", "poin"],
  properties: {
    sapaan: { type: "string" },
    poin: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["teks", "rencana"], properties: { teks: { type: "string" }, rencana: { type: "string" } } },
    },
  },
} as const;

/**
 * Pengingat cerdas Pro AI di Hari ini: dibuat sekali per hari (disimpan), lalu dipakai ulang.
 * Menagih rencana yang tertunda, tugas tim yang terlambat, tagihan dekat, dan memberi satu saran perbaikan.
 */
export async function GET() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ nudge: null });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ nudge: null }, { status: 401 });
  const today = todayJakarta();
  const { data: saved } = await supabase.from("ai_notes").select("content").eq("kind", "nudge").eq("period", today).maybeSingle();
  if (saved?.content) return NextResponse.json({ nudge: saved.content });
  const q = await aiQuota(supabase, "ai_reminder");
  if (q.limit === 0) return NextResponse.json({ nudge: null, pro: false });

  const [profile, ctx] = await Promise.all([buildUserContext().catch(() => ""), buildTodayContext().catch(() => "")]);
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 1500,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: `Anda asisten pribadi di aplikasi EClub. Tulis pengingat harian yang personal dalam bahasa Indonesia yang hangat dan singkat, sapa dengan "Anda".
- sapaan: 1-2 kalimat, buka dengan "Selamat pagi" lalu nama depan bila ada (aplikasi menggantinya sesuai jam dibaca), kaitkan dengan mimpinya agar bersemangat.
- poin: 1-3 poin paling penting hari ini, urut dari yang paling mendesak: rencana yang tertunda lama (beri saran memecahnya jadi langkah kecil), tugas tim yang terlambat, tagihan yang dekat jatuh tempo, atau satu saran perbaikan dari pola keuangan/kebiasaan. teks maks 140 karakter.
- rencana: bila poin itu bisa dijadikan rencana baru hari ini, tulis rencananya (maks 70 karakter), misal langkah kecil pertama. Selain itu kosong.
Pengingat ini dibaca dari pagi sampai malam: selain sapaan pembuka, jangan menyebut waktu seperti "pagi ini" atau "malam ini".
Jangan mengulang kata yang sudah ada di nama data (nama "Tagihan Listrik" ditulis "Tagihan Listrik", bukan "Tagihan Tagihan Listrik"). Uang yang kurang ditulis "kurang Rp50.000", jangan memakai angka minus.
Jangan mengarang data. Bila belum ada data, beri satu ajakan kecil untuk memulai.

Data pengguna:
${profile}

Keadaan hari ini:
${ctx}`,
      messages: [{ role: "user", content: "Buatkan pengingat saya untuk hari ini." }],
    });
    await recordUsage(supabase, "ai_reminder", AI_MODEL, res.usage, 1, { cost: 0, source: "plan" });
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const nudge = JSON.parse(txt) as Nudge;
    nudge.poin = (nudge.poin ?? []).slice(0, 3);
    await supabase.from("ai_notes").upsert({ kind: "nudge", period: today, content: nudge }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ nudge });
  } catch (e) {
    console.error("nudge ai", e);
    return NextResponse.json({ nudge: null });
  }
}
