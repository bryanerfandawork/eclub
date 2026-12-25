import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_SMART, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { bizReport, periodOf, reportForAi } from "@/lib/biz-report";
import { categoryInfo } from "@/lib/shop";
import { legalLabel, permitsFor } from "@/lib/biz-connect";
import { getMyShop } from "@/lib/shop-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export type LegalAi = {
  kesimpulan: string;
  skor: number;
  kekuatan: string[];
  risiko: string[];
  izin: { nama: string; kenapa: string; langkah: string; perkiraan_biaya: string }[];
  langkah: string[];
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kesimpulan", "skor", "kekuatan", "risiko", "izin", "langkah"],
  properties: {
    kesimpulan: { type: "string" },
    skor: { type: "integer" },
    kekuatan: { type: "array", items: { type: "string" } },
    risiko: { type: "array", items: { type: "string" } },
    izin: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["nama", "kenapa", "langkah", "perkiraan_biaya"],
        properties: { nama: { type: "string" }, kenapa: { type: "string" }, langkah: { type: "string" }, perkiraan_biaya: { type: "string" } },
      },
    },
    langkah: { type: "array", items: { type: "string" } },
  },
} as const;

const key = (id: string) => `shop:${id}`;

export async function GET() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ configured: false });
  const { shop } = await getMyShop();
  if (!shop) return NextResponse.json({ configured: true, analysis: null });
  const supabase = await createClient();
  const [{ data }, q] = await Promise.all([supabase.from("ai_notes").select("content, created_at").eq("kind", "legal").eq("period", key(shop.id)).maybeSingle(), aiQuota(supabase, "ai_coach")]);
  return NextResponse.json({ configured: true, analysis: data?.content ?? null, at: data?.created_at ?? null, pro: q.limit !== 0 });
}

/** Analisa kelayakan pasar & perizinan bisnis (Pro AI, 1 sesi kredit analisis). Usulan, bukan nasihat hukum resmi. */
export async function POST() {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const { shop, catalog: products, access } = await getMyShop();
  if (!shop || !access.owner) return NextResponse.json({ error: "Khusus pemilik bisnis." }, { status: 400 });
  const q = await aiQuota(supabase, "ai_coach");
  if (q.limit === 0) return NextResponse.json({ error: "Analisa kelayakan & izin dengan AI khusus member Pro AI.", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, "sesi analisis"), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, "ai_coach"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_coach", AI_SMART, null, 1, q);
  const report = await bizReport(periodOf("90")).catch(() => null);
  const permits = permitsFor(shop.category, shop.legal_form ?? "perorangan");
  const done = Object.entries(shop.permits ?? {}).filter(([, v]) => v?.done).map(([k]) => permits.find((p) => p.key === k)?.name ?? k);
  const facts = [
    `Nama usaha: ${shop.name}. Kategori: ${categoryInfo(shop.category).label}. Bentuk usaha: ${legalLabel(shop.legal_form ?? "perorangan")}${shop.legal_year ? ` sejak ${shop.legal_year}` : ""}.`,
    `Deskripsi: ${(shop.tagline ?? "").slice(0, 120)} ${(shop.about ?? "").slice(0, 600)}`,
    `Produk (maks 15): ${products.slice(0, 15).map((p) => `${p.name} harga Rp${p.price.toLocaleString("id-ID")}${Number(p.cost ?? 0) ? ` modal Rp${Number(p.cost).toLocaleString("id-ID")}` : ""}`).join("; ") || "-"}.`,
    `Izin yang sudah dimiliki: ${done.join(", ") || "belum ada yang dicentang"}.`,
    report ? reportForAi(report) : "",
  ].join("\n");
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_SMART,
      max_tokens: 6000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: `${await systemPrompt()}

Anda sekarang membantu pemilik UMKM Indonesia menilai apakah usahanya layak dipasarkan lebih luas dan perizinan apa saja yang perlu diurus, dengan bahasa sangat sederhana.
- kesimpulan: 2-3 kalimat tentang kelayakan pasar & kesiapan legal.
- skor: 1-10 kesiapan usaha untuk dipasarkan luas (legal + angka usaha).
- kekuatan: 2-4 hal yang sudah mendukung.
- risiko: 2-4 risiko terbesar (legal, margin, pasar).
- izin: daftar izin yang BELUM dimiliki dan relevan untuk produk ini di Indonesia (NIB/OSS RBA + KBLI, NPWP, sertifikat halal BPJPH/SEHATI bila pangan/kosmetik, SPP-IRT, BPOM, SNI, merek DJKI, hak cipta, desain industri, PSE, dll), urut dari paling penting. langkah = cara mengurus singkat. perkiraan_biaya = kisaran umum atau "gratis" bila memang gratis, tulis "cek tarif terbaru" bila tidak yakin.
- langkah: 3-5 langkah berikutnya yang konkret.
Jangan mengarang nomor peraturan atau tarif yang tidak Anda yakini. Selalu ingat ini usulan, bukan nasihat hukum resmi.`,
      messages: [{ role: "user", content: `Data usaha saya:\n${facts}\n\nTolong analisa kelayakan dan perizinannya.` }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const analysis = JSON.parse(txt) as LegalAi;
    analysis.skor = Math.max(1, Math.min(10, Math.round(Number(analysis.skor) || 5)));
    await supabase.from("ai_notes").upsert({ kind: "legal", period: key(shop.id), content: analysis }, { onConflict: "user_id,kind,period" });
    return NextResponse.json({ analysis, at: new Date().toISOString() });
  } catch (e) {
    console.error("legal ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Analisa belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
