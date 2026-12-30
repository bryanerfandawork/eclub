import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { getBalance } from "@/lib/finance-balance";
import { onePage, storyWords } from "@/lib/finance-onepage";
import { buildReport, periodRange } from "@/lib/finance-report";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Penjelasan laporan dengan bahasa sehari-hari (Pro AI, 1 kredit). Yang dikirim hanya jumlah per kategori, bukan isi catatan. */
export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { b?: string; m?: string };
  if (!/^\d{4}(-\d{2})?$/.test(body.m ?? "")) return NextResponse.json({ error: "Periode belum benar." }, { status: 400 });
  const q = await aiQuota(supabase, "ai_messages");
  if (q.limit === 0) return NextResponse.json({ error: "Penjelasan laporan khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q), topup: true }, { status: 429 });
  const { report: r } = await buildReport(String(body.b ?? ""), body.m!);
  const [one, bal] = await Promise.all([onePage(r.scope, r.cf, periodRange(body.m!).to), getBalance(r.scope)]);
  const w = storyWords(r.scope), s = one.story;
  const list = (l: { label: string; amount: number }[]) => l.map((x) => `${x.label} ${Math.round(x.amount)}`).join("; ") || "tidak ada";
  const facts = [
    `Buku: ${r.scope.label}. Periode: ${r.label}.`,
    `Uang di awal ${s.opening}. ${w.in} ${s.income.total} (${list(s.income.lines)}). ${w.out} ${s.expense.total} (${list(s.expense.lines)}). ${w.other} ${s.other.total} (${list(s.other.lines)}). Uang di akhir ${s.closing}.`,
    r.pl ? `Laba rugi: pendapatan ${r.pl.rev}, bahan ${r.pl.cogs}, laba kotor ${r.pl.gross}, operasional ${r.pl.op}, laba bersih ${r.pl.net}.` : "",
    `Posisi hari ini: aset ${bal.totalAssets}, kewajiban ${bal.totalDebts}, bersih ${bal.net}.`,
    `Perlu diperhatikan: ${one.attention.join(" ") || "tidak ada"}`,
  ].filter(Boolean).join("\n");
  if (!(await chargeAi(supabase, q, "ai_messages"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_messages", AI_MODEL, null, 1, q);
  try {
    const res = await new Anthropic().messages.create({
      model: AI_MODEL,
      max_tokens: 900,
      system: `${await systemPrompt()}\n\nJelaskan laporan keuangan ini kepada orang yang belum pernah belajar akuntansi. Maksimal 120 kata, bahasa sehari-hari, tanpa markdown. Urutan: keadaan uangnya, apa penyebab terbesarnya, lalu dua saran yang bisa dilakukan minggu ini. "Uang lewat" adalah uang milik orang lain yang hanya singgah: bukan penghasilan dan bukan belanja. Pakai hanya angka yang diberikan, jangan mengarang.`,
      messages: [{ role: "user", content: facts }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    const text = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "";
    if (!text) throw new Error("kosong");
    return NextResponse.json({ text });
  } catch (e) {
    console.error("laporan ai", e);
    return NextResponse.json({ error: "Penjelasan belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
