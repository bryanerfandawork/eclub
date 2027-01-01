import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_SMART, aiConfigured, aiQuota, buildTodayContext, buildUserContext, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { bizReport, periodOf, reportForAi } from "@/lib/biz-report";
import { getOwnBiz } from "@/lib/own-biz";
import { ARAHAN_KIND, combine, conclude, resultLine, STYLE, TEST_KEYS, TESTS, type Arahan } from "@/lib/siapa";
import { getLife, getSelf } from "@/lib/siapa-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Satu arahan per member. Membuat ulang menimpa yang lama. */
const PERIOD = "terakhir";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["siapa", "hubungan", "utama", "minggu", "jaga"],
  properties: {
    siapa: { type: "string" },
    hubungan: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["bagian", "isi"],
        properties: { bagian: { type: "string", enum: ["diri", "mimpi", "bisnis", "uang", "kegiatan"] }, isi: { type: "string" } },
      },
    },
    utama: { type: "string" },
    minggu: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["judul", "alasan", "rencana"],
        properties: { judul: { type: "string" }, alasan: { type: "string" }, rencana: { type: "string" } },
      },
    },
    jaga: { type: "string" },
  },
} as const;

/** Arahan terakhir yang tersimpan (bila ada) + kuota. */
export async function GET() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ configured: false });
  const supabase = await createClient();
  const [{ data }, q] = await Promise.all([
    supabase.from("ai_notes").select("content, created_at").eq("kind", ARAHAN_KIND).eq("period", PERIOD).maybeSingle(),
    aiQuota(supabase, "ai_coach"),
  ]);
  return NextResponse.json({ configured: true, arahan: data?.content ?? null, at: data?.created_at ?? null, cost: q.cost });
}

/** Arahan pribadi Pro AI: kelima tes + mimpi, bisnis, keuangan, dan kegiatan. Memakai kuota dan kredit Coach. */
export async function POST() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Arahan pribadi khusus member EClub Pro AI." }, { status: 403 });
  const self = await getSelf();
  const missing = TEST_KEYS.filter((k) => !resultLine(k, self));
  if (missing.length) return NextResponse.json({ error: `Isi dulu: ${missing.map((k) => TESTS[k].name).join(", ")}.` }, { status: 400 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, "sesi Coach"), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_SMART, null, 1, q);

  const own = await getOwnBiz().catch(() => null);
  const [profile, today, life, biz] = await Promise.all([
    buildUserContext().catch(() => ""),
    buildTodayContext().catch(() => ""),
    getLife(),
    // Hanya bisnis milik sendiri. Usaha orang lain yang dikelola bukan uang pengguna.
    own?.own.length ? bizReport(periodOf()).then((r) => (r.shop && own.own.includes(r.shop.id) ? reportForAi(r) : "")).catch(() => "") : Promise.resolve(""),
  ]);
  const rules = combine(self);
  const end = conclude(self, life);
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_SMART,
      max_tokens: 6000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Anda menyusun Arahan Pribadi dari EClub Growth Compass: lima tes digabung dengan mimpi, bisnis, uang, dan kegiatan pengguna.
Gambaran yang dipakai: mimpi = tujuan, SEF = arah dan tahap perjalanan, bisnis atau pekerjaan = kendaraan, pengguna dan timnya = orang di dalamnya.
Arti tes: Talent Type = bakat bawaan. People Style = cara menghadapi orang lain. Business Skills = keterampilan yang bisa dipelajari. Life Balance = bagian hidup yang terurus atau terabaikan. Growth Stage = tahap sekarang.
Bahasa: sangat sederhana, seperti berbicara kepada orang yang belum pernah belajar bisnis. Kalimat pendek. Sapa dengan "Anda". Istilah asing selain nama tes dijelaskan.
- siapa: 2 sampai 3 kalimat tentang siapa pengguna ini bila kelima hasilnya digabung.
- hubungan: tepat satu isi untuk setiap bagian (diri, mimpi, bisnis, uang, kegiatan), 1 sampai 2 kalimat, memakai angka dan nama dari data. Bila datanya kosong, katakan belum ada catatan dan sebut satu hal yang perlu dicatat.
- utama: satu hal yang paling perlu didahulukan bulan ini, dan alasannya, maksimal 2 kalimat.
- minggu: TEPAT 4 langkah untuk 4 minggu, berurutan dan ringan. rencana = satu tindakan yang bisa langsung dicatat (maksimal 80 karakter).
- jaga: satu kalimat tentang bagian hidup yang jangan dikorbankan.
Aturan: tugas yang cocok dengan bakatnya dikerjakan sendiri. Keterampilan yang lemah tetapi disukai dilatih. Yang lemah dan tidak disukai cukup dikuasai dasarnya, lalu dicarikan bantuan.
Jangan mengarang data. Jangan menjanjikan penghasilan, jangan menyebut hasil tes menentukan rezeki, dan jangan menyebut tes ini terbukti ilmiah. Usaha yang hanya dikelola pengguna bukan uangnya.

Data pengguna:
${profile}

Keadaan hari ini:
${today}${biz ? `\n\nLaporan bisnis bulan ini:\n${biz}` : ""}`,
      messages: [
        {
          role: "user",
          content: `Hasil kelima tes saya:\n${TEST_KEYS.map((k) => `${TESTS[k].name}: ${resultLine(k, self)}`).join("\n")}\nTempat duduk menurut People Style: ${self.gaya ? STYLE[self.gaya].seat : "-"}\n\nKesimpulan dari aturan EClub:\n${end?.story ?? rules.headline}\n${rules.parts.map((p) => `- ${p.title}: ${p.text}`).join("\n")}\n\nSusun arahan pribadi saya.`,
        },
      ],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const arahan = JSON.parse(res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "") as Arahan;
    arahan.minggu = (arahan.minggu ?? []).slice(0, 4);
    const at = new Date().toISOString();
    await supabase.from("ai_notes").upsert({ kind: ARAHAN_KIND, period: PERIOD, created_at: at, content: arahan }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ arahan, at });
  } catch (e) {
    console.error("arahan ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Arahan belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
