import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, AI_SMART, aiConfigured, aiQuota, buildTodayContext, buildUserContext, chargeAi, outOfCredit, recordUsage, systemPrompt } from "@/lib/ai";
import { DATA_SEP, MODES, cleanActions, type ChatMode } from "@/lib/ai-actions";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

async function authed() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Riwayat singkat + sisa kuota tiap mode hari ini. */
export async function GET() {
  if (isDemoMode) return NextResponse.json({ configured: false, history: [], quotas: {} });
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const [{ data }, ...q] = await Promise.all([
    supabase.from("ai_messages").select("role, content, mode, actions").order("created_at", { ascending: false }).limit(30),
    aiQuota(supabase, "ai_messages"),
    aiQuota(supabase, "ai_journal"),
    aiQuota(supabase, "ai_coach"),
  ]);
  return NextResponse.json({
    configured: aiConfigured(),
    history: (data ?? []).reverse(),
    quotas: { ai_messages: q[0], ai_journal: q[1], ai_coach: q[2] },
  });
}

/** Mulai percakapan baru (hapus riwayat). Kuota tidak ikut terhapus. */
export async function DELETE() {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  await supabase.from("ai_messages").delete().eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}

const MODE_PROMPT: Record<ChatMode, string> = {
  cerita: `Mode: Teman Cerita. Dengarkan dulu dengan hangat, validasi perasaan, lalu bantu berpikir jernih. Untuk pertanyaan keuangan ("boros di mana?"), pakai angka dari data hari ini. Untuk simulasi mimpi ("kalau nabung 500rb kapan tercapai?"), hitung dengan target & terkumpul dari data mimpi, tulis hasilnya jelas (berapa bulan, tanggal perkiraan). Usulkan aksi hanya bila benar-benar membantu.`,
  jurnal: `Mode: Jurnal jadi sistem. Pengguna menulis seperti diary. Tugas Anda: tangkap semua hal yang bisa dicatat lalu usulkan lewat alat usulkan_aksi:
- rencana: hal yang akan dikerjakan ("besok kirim proposal" → tanggal besok; tanpa waktu → hari ini). Kaitkan dream_id bila jelas berhubungan dengan mimpi.
- keuangan: setiap transaksi dengan nominal, satu item per transaksi, teks = kalimat pendek lengkap dengan nominal & kantong bila disebut (misal "makan siang 30rb pakai OVO").
- syukur: hal baik/yang disyukuri.
- kebiasaan: hanya bila pengguna ingin rutin melakukan sesuatu.
- langkah_mimpi: langkah besar untuk mimpi tertentu (wajib dream_id).
Balas singkat dan hangat (2-4 kalimat): rangkum harinya, beri satu apresiasi atau saran kecil, dan bilang usulannya tinggal disetujui.`,
  coach: `Mode: Coach bisnis & analisis mendalam. Berpikir seperti mentor bisnis berpengalaman untuk UMKM Indonesia dengan kerangka SEF. Untuk SWOT, harga jual/HPP, strategi naik level, rencana 90 hari, rencana pelunasan utang, atau analisis keuangan: gunakan data pengguna, beri langkah konkret bertahap dengan angka. Jawaban boleh lebih panjang (sampai 350 kata), rapi dengan poin. Usulkan 2-5 rencana konkret lewat alat usulkan_aksi bila cocok.`,
  tulis: `Mode: Bantu tulis. Tuliskan langsung teks yang diminta (caption jualan, pesan tagihan yang sopan, pesan ke klien, proposal singkat, bio usaha) dalam bahasa Indonesia yang luwes, siap disalin. Beri 1-2 variasi bila cocok. Jangan usulkan aksi kecuali diminta.`,
};

const TOOL: Anthropic.Tool = {
  name: "usulkan_aksi",
  description: "Usulkan hal yang bisa langsung dicatat di EClub. Tidak ada yang tersimpan sebelum pengguna menekan Simpan. Panggil paling banyak sekali, di akhir jawaban.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["actions"],
    properties: {
      actions: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "judul", "tanggal", "dream_id", "emoji", "teks"],
          properties: {
            type: { type: "string", enum: ["rencana", "kebiasaan", "keuangan", "syukur", "langkah_mimpi"] },
            judul: { type: "string", description: "Judul singkat. Untuk keuangan: ringkasan, misal 'Makan siang'." },
            tanggal: { type: "string", description: "YYYY-MM-DD untuk rencana, selain itu kosong." },
            dream_id: { type: "string", description: "ID mimpi dari data, atau kosong." },
            emoji: { type: "string", description: "Satu emoji untuk kebiasaan, selain itu kosong." },
            teks: { type: "string", description: "Untuk keuangan: kalimat transaksi lengkap dengan nominal. Selain itu kosong." },
          },
        },
      },
    },
  },
};

export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan oleh admin." }, { status: 503 });
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { message?: unknown; mode?: unknown };
  const message = String(body.message ?? "").trim().slice(0, 4000);
  const mode = (MODES.find((m) => m.key === body.mode) ?? MODES[0]).key;
  const feature = MODES.find((m) => m.key === mode)!.feature;
  if (!message) return NextResponse.json({ error: "Pesan kosong." }, { status: 400 });

  const q = await aiQuota(supabase, feature);
  if (q.limit === 0) return NextResponse.json({ error: "Asisten AI khusus member EClub Pro AI.", pro: false }, { status: 403 });
  const what = mode === "coach" ? "sesi coach" : "pesan";
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, what), topup: true }, { status: 429 });
  if (!(await chargeAi(supabase, q, feature))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }, what), topup: true }, { status: 429 });

  const { data: past } = await supabase.from("ai_messages").select("role, content").order("created_at", { ascending: false }).limit(12);
  const history = (past ?? []).reverse() as { role: "user" | "assistant"; content: string }[];
  while (history.length && history[0].role !== "user") history.shift();

  // Catat lebih dulu agar kuota tidak bisa diakali dengan kirim bersamaan.
  const model = mode === "coach" ? AI_SMART : AI_MODEL;
  const [{ error: insErr }, usageId] = await Promise.all([supabase.from("ai_messages").insert({ role: "user", content: message, mode }), recordUsage(supabase, feature, model, null, 1, q)]);
  if (insErr) return NextResponse.json({ error: "Gagal menyimpan pesan. Pastikan SQL 046 sudah dijalankan." }, { status: 500 });

  const [profile, today] = await Promise.all([buildUserContext().catch(() => ""), buildTodayContext().catch(() => "")]);
  const system = `${await systemPrompt()}

Anda adalah Asisten Pro AI. Anda sudah kenal pengguna lewat data EClub di bawah, jadi jangan menanyakan ulang hal yang sudah ada. Jangan pernah menampilkan ID mentah kepada pengguna.
Bila ada yang bisa dicatat (rencana, kebiasaan, transaksi, syukur, langkah mimpi), tulis jawaban Anda dulu, lalu panggil alat usulkan_aksi di akhir. Jangan bilang sudah menyimpan: pengguna yang menekan Simpan.

${MODE_PROMPT[mode]}

Data pengguna:
${profile || "(belum banyak data)"}

Keadaan hari ini:
${today}`;

  const messages: Anthropic.MessageParam[] = [];
  for (const m of history) {
    const last = messages[messages.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + m.content;
    else messages.push({ role: m.role, content: m.content });
  }
  if (messages.length && messages[messages.length - 1].role === "user") messages[messages.length - 1].content += "\n\n" + message;
  else messages.push({ role: "user", content: message });

  const client = new Anthropic();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = "";
      let actions: ReturnType<typeof cleanActions> = [];
      try {
        const s = client.messages.stream({
          model,
          max_tokens: mode === "coach" ? 6000 : 3000,
          output_config: { effort: mode === "coach" ? "medium" : "low" },
          system,
          messages,
          tools: mode === "tulis" ? undefined : [TOOL],
        });
        for await (const event of s) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            text += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await s.finalMessage();
        if (final.stop_reason === "refusal" && !text) {
          text = "Maaf, saya tidak bisa membantu untuk permintaan itu. Coba ceritakan dengan cara lain ya.";
          controller.enqueue(encoder.encode(text));
        }
        const call = final.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === TOOL.name);
        if (call) actions = cleanActions((call.input as { actions?: unknown })?.actions);
        if (!text && actions.length) {
          text = "Ini yang bisa saya catatkan untuk Anda. Tinggal pilih yang mau disimpan ya.";
          controller.enqueue(encoder.encode(text));
        }
        await Promise.all([
          supabase.from("ai_messages").insert({ role: "assistant", content: text || "(kosong)", mode, actions: actions.length ? actions : null, input_tokens: final.usage.input_tokens, output_tokens: final.usage.output_tokens }),
          usageId ? supabase.from("ai_usage").update({ input_tokens: final.usage.input_tokens, output_tokens: final.usage.output_tokens }).eq("id", usageId) : null,
        ]);
      } catch (e) {
        const msg =
          e instanceof Anthropic.RateLimitError
            ? "AI sedang ramai. Coba lagi sebentar lagi."
            : e instanceof Anthropic.AuthenticationError
              ? "Kunci AI tidak valid. Hubungi admin."
              : e instanceof Anthropic.APIError
                ? "AI sedang tidak tersedia. Coba lagi nanti."
                : "Terjadi kesalahan.";
        console.error("AI error", e);
        controller.enqueue(encoder.encode((text ? "\n\n" : "") + "⚠️ " + msg));
      } finally {
        controller.enqueue(encoder.encode(DATA_SEP + JSON.stringify({ actions, feature, quota: await aiQuota(supabase, feature).catch(() => null) })));
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
