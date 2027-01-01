import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { getPomodoros } from "@/lib/pomodoro-server";
import { fmtDurShort } from "@/lib/worktime";
import { AI_SMART, aiConfigured, aiQuota, buildTodayContext, buildUserContext, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { todayJakarta } from "@/lib/format";
import { isFlow } from "@/lib/finance";
import { getChallengeWeek } from "@/lib/challenge-server";
import { getTargetsNow } from "@/lib/target-server";
import { getReviews } from "@/lib/week-server";
import type { RaporAi } from "@/lib/ai-actions";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;


/** Minggu berjalan (Senin, WIB) sebagai kunci simpanan. */
function weekKey() {
  const today = todayJakarta();
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  return new Date(Date.parse(`${today}T00:00:00Z`) - dow * 86_400_000).toISOString().slice(0, 10);
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["judul", "ringkasan", "menang", "perhatian", "saran"],
  properties: {
    judul: { type: "string" },
    ringkasan: { type: "string" },
    menang: { type: "array", items: { type: "string" } },
    perhatian: { type: "array", items: { type: "string" } },
    saran: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["judul", "alasan", "rencana"],
        properties: { judul: { type: "string" }, alasan: { type: "string" }, rencana: { type: "string" } },
      },
    },
  },
} as const;

async function weekData(supabase: Awaited<ReturnType<typeof createClient>>) {
  const from = todayJakarta(-6);
  const [daily, habits, gr, tx, week, targets, reviews, pomos] = await Promise.all([
    supabase.from("daily_actions").select("title, action_date, done, status, followups").gte("action_date", from).lte("action_date", todayJakarta()).limit(200),
    supabase.from("habit_logs").select("log_date").gte("log_date", from),
    supabase.from("gratitude_entries").select("entry_date, items, mood").gte("entry_date", from),
    supabase.from("fin_transactions").select("kind, amount, category, wallet").gte("tx_date", from).is("book_id", null).limit(500),
    getChallengeWeek(),
    getTargetsNow().catch(() => []),
    getReviews(),
    supabase.auth.getClaims().then(({ data }) => (data?.claims.sub ? getPomodoros({ userId: data.claims.sub, from, to: todayJakarta() }) : null)).catch(() => null),
  ]);
  const d = (daily.data ?? []) as { title: string; done: boolean; status?: string; followups?: number }[];
  const done = d.filter((x) => x.done).map((x) => x.title);
  const open = d.filter((x) => !x.done && x.status !== "closed").map((x) => x.title);
  // Pinjaman, investasi, dan saldo awal bukan pemasukan/pengeluaran.
  const t = ((tx.data ?? []) as { kind: string; amount: number; category: string }[]).filter((x) => isFlow(x.category));
  const out = t.filter((x) => x.kind === "out");
  const byCat = new Map<string, number>();
  for (const x of out) byCat.set(x.category, (byCat.get(x.category) ?? 0) + Number(x.amount));
  return [
    `Minggu ${from} s/d ${todayJakarta()}.`,
    `Rencana selesai (${done.length}): ${done.slice(0, 20).join("; ") || "-"}`,
    `Rencana belum selesai (${open.length}): ${open.slice(0, 15).join("; ") || "-"}`,
    `Centang kebiasaan: ${(habits.data ?? []).length}x dalam 7 hari.`,
    `Tantangan (usaha harian): ${week.map((w) => `${w.title} ${w.done}/${w.days} hari terjadwal minggu ini, total ${w.total}/${w.goal}`).join("; ") || "-"}`,
    `Target: ${targets.map((n) => `${n.t.product} ${n.pct}% (${n.t.kind === "sell" ? "hari ini" : "bulan ini"}, ${n.got} dari ${n.goal}${n.managed ? "; usaha ini hanya dikelola, hasilnya BUKAN uang pengguna" : ""})`).join("; ") || "-"}`,
    `Fokus mingguan yang dipilih: ${reviews.slice(0, 2).map((r) => `${r.focus} (mulai ${r.week})`).join("; ") || "-"}`,
    ...(pomos?.length ? [`Waktu fokus (pomodoro): ${fmtDurShort(pomos.reduce((n, p) => n + p.seconds, 0))} dalam ${pomos.length} siklus. Yang dikerjakan: ${[...new Set(pomos.map((p) => p.label))].slice(0, 8).join("; ")}`] : []),
    `Jurnal syukur: ${(gr.data ?? []).length} hari. ${((gr.data ?? []) as { items: string[] }[]).flatMap((g) => g.items).slice(0, 8).join("; ")}`,
    `Uang pribadi minggu ini: masuk Rp${t.filter((x) => x.kind === "in").reduce((n, x) => n + Number(x.amount), 0)}, keluar Rp${out.reduce((n, x) => n + Number(x.amount), 0)}. Per kategori: ${[...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} Rp${v}`).join(", ") || "-"}`,
  ].join("\n");
}

/** Rapor AI minggu ini yang sudah dibuat (bila ada) + sisa kuota. */
export async function GET() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ configured: false });
  const supabase = await createClient();
  const [{ data }, q] = await Promise.all([
    supabase.from("ai_notes").select("content, created_at").eq("kind", "rapor").eq("period", weekKey()).maybeSingle(),
    aiQuota(supabase, "ai_rapor"),
  ]);
  return NextResponse.json({ configured: true, rapor: data?.content ?? null, at: data?.created_at ?? null, ...q });
}

export async function POST() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const q = await aiQuota(supabase, "ai_rapor");
  if (q.limit === 0) return NextResponse.json({ error: "Rapor AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: q.left === 0 ? "Rapor AI minggu ini sudah dibuat. Minggu depan bisa dibuat lagi, atau tambah Kredit AI untuk membuat ulang." : outOfCredit(q), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_rapor"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_rapor", AI_SMART, null, 1, q);

  const [profile, today, week] = await Promise.all([buildUserContext().catch(() => ""), buildTodayContext().catch(() => ""), weekData(supabase)]);
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_SMART,
      max_tokens: 6000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Anda menulis Rapor Mingguan AI: membaca seminggu hidup pengguna lalu memberi umpan balik yang jujur, hangat, dan konkret.
- judul: satu kalimat pendek yang menggambarkan minggunya.
- ringkasan: 2-3 kalimat.
- menang: 2-4 hal yang patut dirayakan (spesifik, pakai data).
- perhatian: 1-3 hal yang perlu diperbaiki (tanpa menghakimi).
- saran: TEPAT 3 saran untuk minggu depan. judul = kalimat ajakan singkat yang bisa jadi satu fokus minggu (maks 80 karakter). rencana = satu kalimat rencana aksi yang bisa langsung dicatat (maks 80 karakter).
Jangan mengarang data. Bila data sedikit, sarankan kebiasaan mencatat yang sederhana.

Data pengguna:
${profile}

Keadaan hari ini:
${today}`,
      messages: [{ role: "user", content: `Data minggu ini:\n${week}\n\nBuatkan Rapor Mingguan AI saya.` }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const rapor = JSON.parse(txt) as RaporAi;
    rapor.saran = (rapor.saran ?? []).slice(0, 3);
    await supabase.from("ai_notes").upsert({ kind: "rapor", period: weekKey(), content: rapor }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ rapor, at: new Date().toISOString() });
  } catch (e) {
    console.error("rapor ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Rapor belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
