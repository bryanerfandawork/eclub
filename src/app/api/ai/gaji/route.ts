import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_SMART, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { getMyShop, getShopsSummary } from "@/lib/shop-server";
import { getRuns } from "@/lib/payroll-server";
import { periodLabel } from "@/lib/payroll";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Insight AI tren biaya gaji (Pro AI, 1 sesi coach). Hanya angka total per bulan yang dikirim ke AI, tanpa nama karyawan. */
export async function POST() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return NextResponse.json({ error: "Khusus pemilik bisnis." }, { status: 403 });
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Insight AI penggajian khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, "sesi analisis"), topup: true }, { status: 429 });
  const runs = (await getRuns(shop.id, 12)).filter((r) => r.status === "paid").reverse();
  if (runs.length < 2) return NextResponse.json({ error: "Butuh minimal 2 bulan gaji yang sudah dibayar." }, { status: 400 });
  const { data: slips } = await supabase.from("payroll_slips").select("run_id").in("run_id", runs.map((r) => r.id));
  const sales = await Promise.all(runs.map((r) => getShopsSummary([shop.id], r.period).then((s) => s[shop.id]?.sales ?? 0)));
  const rows = runs.map((r, i) => `${periodLabel(r.period)}: gaji ${r.total}, ${(slips ?? []).filter((s) => s.run_id === r.id).length} orang, omzet tercatat ${sales[i]}`).join("\n");
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_SMART, null, 1, q);
  try {
    const res = await new Anthropic().messages.create({
      model: AI_SMART,
      max_tokens: 1200,
      system: `${await systemPrompt()}\n\nAnda konsultan keuangan UMKM. Baca tren biaya gaji per bulan dan omzet, lalu tulis insight singkat (maks 120 kata, bahasa sangat sederhana, tanpa markdown tebal): 1) tren biaya gaji, 2) rasio gaji terhadap omzet dan apakah sehat, 3) dua saran praktis. Jangan mengarang data.`,
      messages: [{ role: "user", content: `Bisnis: ${shop.name}\n${rows}` }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    const text = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "";
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: "Insight belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
