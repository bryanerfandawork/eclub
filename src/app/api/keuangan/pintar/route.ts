import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, recordUsage } from "@/lib/ai";
import { BOOK_KIND_LABEL, CATEGORIES, FUND_CATS } from "@/lib/finance";
import { getBooks, getPockets } from "@/lib/finance-server";
import { parseMany, sanitize, type Draft } from "@/lib/fin-parse";
import { providerOf } from "@/lib/pockets";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MEDIA = ["image/jpeg", "image/png", "image/webp"] as const;

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/**
 * Foto nota & pembacaan AI khusus EClub Pro AI (kuota ai_receipt & ai_journal di Admin > Paket).
 * Ketik biasa (pembaca sederhana tanpa AI, termasuk banyak transaksi sekaligus) gratis untuk semua.
 */
async function smartLimits(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [scan, chat] = await Promise.all([aiQuota(supabase, "ai_receipt"), aiQuota(supabase, "ai_journal")]);
  return { scan, chat };
}

/** Status untuk tombol di lembar Catat: AI aktif? sisa kuota hari ini? */
export async function GET() {
  if (isDemoMode) return NextResponse.json({ ai: false, plus: true, used: 0, limit: null });
  const supabase = await createClient();
  const { scan } = await smartLimits(supabase);
  return NextResponse.json({ ai: aiConfigured(), plus: scan.limit !== 0, typing: true, used: scan.used, limit: scan.limit });
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["transactions"],
  properties: {
    transactions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "amount", "category", "book_id", "pocket_id", "pay_personal_pocket_id", "date", "note"],
        properties: {
          kind: { type: "string", enum: ["in", "out"] },
          amount: { type: "integer" },
          category: { type: "string" },
          book_id: { type: "string" },
          pocket_id: { type: "string" },
          pay_personal_pocket_id: { type: "string" },
          date: { type: "string" },
          note: { type: "string" },
        },
      },
    },
  },
} as const;

/** Foto nota: selalu daftar barang per baris (bukan satu total), plus total akhir di nota. */
const RECEIPT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["store", "receipt_total", "date", "book_id", "pocket_id", "pay_personal_pocket_id", "items"],
  properties: {
    store: { type: "string" },
    receipt_total: { type: "integer" },
    date: { type: "string" },
    book_id: { type: "string" },
    pocket_id: { type: "string" },
    pay_personal_pocket_id: { type: "string" },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "qty", "amount", "category"],
        properties: {
          name: { type: "string" },
          qty: { type: "integer" },
          amount: { type: "integer" },
          category: { type: "string" },
        },
      },
    },
  },
} as const;

/** Hasil pembaca sederhana tanpa penanda "yakin". */
const plain = (r: Draft & { sure: boolean }): Draft => ({ kind: r.kind, amount: r.amount, category: r.category, wallet: r.wallet, pocket_id: r.pocket_id, to_pocket_id: r.to_pocket_id ?? null, loan: r.loan, go: r.go, date: r.date, note: r.note, pay_personal: r.pay_personal ?? null, kind_sure: r.kind_sure, book_id: r.book_id ?? null, book_choices: r.book_choices });

/**
 * Rincian foto nota: pastikan jumlah semua baris = total akhir di nota.
 * Diskon seluruh nota dibagi rata (sebanding harga) ke tiap barang; kekurangan (pajak/biaya yang terlewat) jadi satu baris tambahan.
 */
function fitReceipt(items: Draft[], store: string, total: number): Draft[] {
  if (!items.length) return items;
  const sum = items.reduce((n, d) => n + d.amount, 0);
  const meta = { store, total: total > 0 ? total : sum };
  const tag = (list: Draft[]) => list.map((d) => ({ ...d, receipt: meta }));
  if (items.length < 2 || total <= 0 || items.some((d) => d.kind !== "out")) return tag(items);
  const diff = total - sum;
  // Selisih terlalu jauh: kemungkinan salah baca. Biarkan apa adanya, pengguna melihat tanda "belum cocok".
  if (diff === 0 || Math.abs(diff) > sum * 0.5) return tag(items);
  if (diff > 0) return tag([...items, { ...items[items.length - 1], amount: diff, note: "Pajak/biaya lain di nota", category: items[items.length - 1].wallet === "business" ? "operasional" : "lain" }]);
  // Diskon nota: potong sebanding, sisa pembulatan ke barang termahal.
  const out = items.map((d) => ({ ...d, amount: Math.max(1, Math.round((d.amount * total) / sum)) }));
  const rest = total - out.reduce((n, d) => n + d.amount, 0);
  const big = out.reduce((b, d, i) => (d.amount > out[b].amount ? i : b), 0);
  out[big] = { ...out[big], amount: Math.max(1, out[big].amount + rest) };
  return tag(out);
}

export async function POST(req: Request) {
  if (isDemoMode) {
    // Mode demo: pembaca sederhana saja (tanpa AI).
    const text = String(((await req.json().catch(() => ({}))) as { text?: unknown }).text ?? "").slice(0, 1000);
    const [pockets, books] = await Promise.all([getPockets(), getBooks()]);
    const drafts = parseMany(text, pockets, books.filter((b) => b.status === "active")).map(plain);
    return drafts.length ? NextResponse.json({ drafts, ai: false }) : NextResponse.json({ error: "Mode demo: tulis nominalnya, misal \"beli makan 25rb\"." }, { status: 422 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const lim = await smartLimits(supabase);

  const body = (await req.json().catch(() => ({}))) as { text?: unknown; image?: unknown; media?: unknown };
  const text = String(body.text ?? "").trim().slice(0, 1000);
  const image = typeof body.image === "string" ? body.image.replace(/^data:[^,]+,/, "") : "";
  const media = MEDIA.find((m) => m === body.media) ?? "image/jpeg";
  if (!text && !image) return NextResponse.json({ error: "Tulis transaksinya atau foto notanya dulu." }, { status: 400 });
  const q = image ? lim.scan : lim.chat;
  const plus = q.limit !== 0;
  if (image && !plus) return NextResponse.json({ error: "Foto nota khusus member EClub Pro AI. Ketik saja transaksinya ya.", plus: false }, { status: 403 });
  if (image.length > 7_000_000) return NextResponse.json({ error: "Foto terlalu besar. Coba foto ulang lebih dekat." }, { status: 413 });

  const [pockets, books] = await Promise.all([getPockets(), getBooks()]);
  const active = books.filter((b) => b.status === "active");
  const usable = pockets.filter((p) => !p.book_id || active.some((b) => b.id === p.book_id));

  // 1. Ketik: coba pembaca sederhana dulu (gratis untuk semua, tanpa batas). Bisa beberapa transaksi sekaligus.
  const rules = text && !image ? parseMany(text, usable, active) : [];
  const rule = rules.length ? rules : null;
  const ruleReply = () => NextResponse.json({ drafts: rules.map(plain), ai: false });
  // Beberapa usaha sama cocoknya: pengguna yang memilih, bukan ditebak AI. Pindah dana & utang-piutang: hanya dikenal pembaca sederhana.
  if (rule && (rules.every((r) => r.sure) || rules.some((r) => r.book_choices?.length || r.go || r.kind === "transfer") || !aiConfigured() || !plus)) return ruleReply();
  if (!plus) return NextResponse.json({ error: "Hmm, nominalnya belum kebaca. Coba tulis begini: \"beli bawang 5rb, cabe 10rb pakai cash\"." }, { status: 422 });
  if (!aiConfigured()) {
    return NextResponse.json(
      { error: image ? "Foto nota belum tersedia. Ceritakan saja transaksinya lewat chat ya." : "Hmm, nominalnya belum kebaca. Coba tulis begini: \"beli makan 25rb pakai cash\"." },
      { status: image ? 503 : 422 },
    );
  }

  // 2. AI (foto nota, atau kalimat yang belum terbaca).
  const { used, limit } = q;
  if (!q.ok || !(await chargeAi(supabase, q, image ? "ai_receipt" : "ai_journal"))) {
    if (rule) return ruleReply();
    const why = q.left === 0 ? `Batas wajar ${image ? "foto nota" : "AI"} hari ini (${limit}x) sudah tercapai.` : "Kredit AI bulan ini sudah terpakai semua.";
    return NextResponse.json({ error: `${why} Ketik saja transaksinya ya, tetap bisa. Atau tambah Kredit AI di menu Paket.`, limited: true, topup: true }, { status: 429 });
  }

  const books_txt = [
    `- book_id "pribadi": Keuangan Pribadi (kategori pribadi)`,
    ...active.map((b) => `- book_id "${b.id}": ${BOOK_KIND_LABEL[b.kind]} "${b.name}" (kategori ${b.kind === "business" ? "usaha" : b.kind === "fund" ? "kas bersama" : "pribadi"})`),
  ].join("\n");
  const pockets_txt = usable
    .map((p) => `- pocket_id "${p.id}": ${p.name}${p.provider ? ` (${providerOf(p.provider)?.label ?? p.provider})` : ""}, jenis ${p.type}, milik book_id "${p.book_id ?? "pribadi"}"`)
    .join("\n");
  const cat = (w: "personal" | "business", k: "in" | "out") => CATEGORIES[w][k].map((c) => `${c.key} (${c.label})`).join(", ");
  const system = `Anda membaca catatan keuangan pengguna aplikasi EClub (Indonesia) dan mengubahnya menjadi transaksi terstruktur. Hari ini ${today()} (WIB).

Buku keuangan:
${books_txt}

Kantong:
${pockets_txt}

Kategori pengeluaran pribadi (kind out): ${cat("personal", "out")}
Kategori pemasukan pribadi (kind in): ${cat("personal", "in")}
Kategori pengeluaran usaha (kind out): ${cat("business", "out")}
Kategori pemasukan usaha (kind in): ${cat("business", "in")}
Kategori pengeluaran kas bersama (kind out): ${FUND_CATS.out.map((c) => `${c.key} (${c.label})`).join(", ")}
Kategori pemasukan kas bersama (kind in): ${FUND_CATS.in.map((c) => `${c.key} (${c.label})`).join(", ")}

Aturan:
- amount dalam rupiah, bilangan bulat (5rb = 5000, 1,5jt = 1500000).
- Pilih book_id dari daftar. Kata "kantor", "usaha", "toko", "bisnis", pelanggan, atau nama usaha = buku usaha. "keluarga" = buku keluarga. Kas RT/kantor/kelas, arisan, iuran, infaq jamaah = buku kas bersama. Selain itu "pribadi". Untuk nota tanpa petunjuk, pakai "pribadi" kecuali isinya jelas kebutuhan usaha (bahan baku, kemasan, ATK kantor).
- Kata masuk/terima/dapat/cair/gaji/jual/terjual/dibayar/transferan dari/refund/cashback = kind "in". Kata beli/bayar/belanja/habis/keluar/kirim ke/transfer ke/biaya/ongkos/sewa/cicil/kebutuhan/keperluan = kind "out".
- Nama buku boleh disebut sebagian. Toko/store/shop/usaha/bisnis artinya sama; yang membedakan adalah kata unik di nama buku (misal "pengeluaran storeku hijau" = buku "Toko Hijau"). Bila hanya ada 1 buku usaha, kata toko/store/usaha langsung berarti buku itu.
- pocket_id harus kantong milik buku tersebut. "cash/tunai" = kantong jenis cash, nama bank/e-wallet = kantong tersebut. Kosongkan ("") bila tidak disebut.
- Talangan: bila biaya buku usaha/keluarga/kas bersama dibayar pakai uang PRIBADI (misal "kebutuhan toko pakai uang BCA pribadi"), tetap pilih book_id buku tersebut, kosongkan pocket_id, dan isi pay_personal_pocket_id dengan kantong pribadi yang disebut (milik book_id "pribadi"). Sama untuk PEMASUKAN buku yang uangnya diterima di rekening/dompet PRIBADI (misal "omzet toko 500rb masuk rekening BCA pribadi"): kind "in", book_id buku tersebut, pocket_id "", pay_personal_pocket_id = kantong pribadi penerima. Selain itu pay_personal_pocket_id = "".
- Uang pinjaman yang diterima usaha dari bank/orang lain = kind "in", category pinjaman_masuk. Usaha membayar pokoknya = kind "out", category bayar_pinjaman. Keduanya bukan penjualan atau biaya.
- Category lewat (Uang lewat) = uang orang lain yang hanya numpang di rekening pengguna lalu diteruskan (misal "bos transfer 5jt untuk gaji tim" = kind "in", "teruskan gaji Dicky dari uang bos" = kind "out"). Pakai hanya bila jelas milik orang lain; gaji pengguna sendiri tetap gaji.
- category harus salah satu key dari daftar yang sesuai buku & kind.
- date format YYYY-MM-DD ("kemarin" = sehari sebelum hari ini). Untuk nota, pakai tanggal di nota bila terbaca, selain itu hari ini.
- Bila beberapa barang/transaksi dengan nominal masing-masing disebut sekaligus (misal "beli bawang 5rb, cabe 10rb, bensin 50rb"), buat SATU item per nominal, masing-masing dengan kategorinya sendiri dan note = nama barangnya. Keterangan bersama di kalimat (misal "pakai uang pribadi untuk kebutuhan bisnis", "kemarin") berlaku untuk semua item, kecuali item itu menyebut kantongnya sendiri (misal "bensin 50rb pakai OVO" = hanya bensin yang pakai OVO). Nota/struk tetap satu item total.
- Bila tidak ada transaksi yang bisa dibaca, kembalikan transactions kosong.`;

  // Foto nota: aturan khusus. Selalu rinci per barang; server yang menyamakan dengan total nota.
  const receiptRules = `

FOTO NOTA (abaikan aturan "satu item total" di atas, pakai format JSON nota):
- items = SETIAP baris barang yang tercetak di nota, berurutan, walau namanya disingkat atau sebagian terpotong. Jangan pernah meringkas beberapa barang jadi satu.
- name = nama barang yang dirapikan supaya mudah dipahami (misal "TA DOUB.CH ROL" = "Double choco roll", "BLCKPPR" = "Blackpepper"), tanpa jumlah. qty = jumlah barang. amount = harga total baris itu (qty x harga satuan). Bila tepat di bawah sebuah barang ada potongan khusus barang itu, kurangkan ke amount barang itu.
- Pajak yang DITAMBAHKAN ke total (PB1, service charge), ongkir, biaya admin = item tersendiri. PPN/DPP yang hanya keterangan (sudah termasuk harga) JANGAN dijadikan item.
- JANGAN jadikan item: subtotal, total, tunai/non tunai, kembalian, "anda hemat", metode bayar, diskon/voucher seluruh nota.
- receipt_total = TOTAL AKHIR yang dibayar (setelah semua diskon). store = nama toko singkat (misal "Indomaret Sewon").
- category = key kategori yang paling cocok untuk barang itu, sesuai buku. book_id, pocket_id, pay_personal_pocket_id, date berlaku untuk seluruh nota (date dari nota bila terbaca, selain itu hari ini).
- Hanya bila tidak ada satu pun barang yang terbaca, items = [] dan isi receipt_total saja.`;

  const content: Anthropic.ContentBlockParam[] = [];
  if (image) content.push({ type: "image", source: { type: "base64", media_type: media, data: image } });
  content.push({ type: "text", text: image ? `Baca nota ini.${text ? ` Keterangan dari pengguna: ${text}` : ""}` : `Catatan pengguna: ${text}` });

  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: image ? 8000 : 4000,
      output_config: { effort: "low", format: { type: "json_schema", schema: image ? RECEIPT_SCHEMA : SCHEMA } },
      system: image ? system + receiptRules : system,
      messages: [{ role: "user", content }],
    });
    await recordUsage(supabase, image ? "ai_receipt" : "ai_journal", AI_MODEL, res.usage, 1, q);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    type Raw = Partial<Draft> & { book_id?: string; pay_personal_pocket_id?: string };
    const parsed = JSON.parse(txt) as {
      transactions?: Raw[];
      store?: string; receipt_total?: number; date?: string; book_id?: string; pocket_id?: string; pay_personal_pocket_id?: string;
      items?: { name?: string; qty?: number; amount?: number; category?: string }[];
    };
    let raws: Raw[] = parsed.transactions ?? [];
    if (image) {
      const store = String(parsed.store ?? "").trim().slice(0, 80);
      const total = Math.round(Number(parsed.receipt_total) || 0);
      const base = { kind: "out" as const, date: parsed.date, book_id: parsed.book_id, pocket_id: parsed.pocket_id, pay_personal_pocket_id: parsed.pay_personal_pocket_id };
      const items = (parsed.items ?? []).filter((it) => Number(it.amount) > 0);
      raws = items.length
        ? items.map((it) => {
            const qty = Math.round(Number(it.qty) || 1);
            return { ...base, amount: it.amount, category: it.category, note: `${String(it.name ?? "").trim() || "Barang"}${qty > 1 ? ` (${qty}x)` : ""}` };
          })
        : total > 0
          ? [{ ...base, amount: total, category: "", note: store || "Belanja" }]
          : [];
      parsed.store = store;
      parsed.receipt_total = total;
    }
    let drafts = raws
      .slice(0, image ? 60 : 12)
      .map((d) => sanitize({ ...d, book_id: d.book_id === "pribadi" ? null : d.book_id, pocket_id: d.pocket_id || null, pay_personal: d.pay_personal_pocket_id || null }, usable, active))
      .filter((d): d is Draft => !!d);
    if (image) drafts = fitReceipt(drafts, parsed.store ?? "", parsed.receipt_total ?? 0);
    // Pembaca sederhana sudah menemukan talangan untuk buku yang sama: pakai itu bila AI melewatkannya.
    // Jumlahnya sama dengan hasil pembaca sederhana: pasangkan per baris.
    if (rule && drafts.length === rules.length) {
      drafts.forEach((d, i) => {
        const r = rules[i];
        if (!r.pay_personal || d.pay_personal || d.kind !== r.kind) return;
        const same = usable.find((p) => p.id === d.pocket_id)?.book_id === usable.find((p) => p.id === r.pocket_id)?.book_id;
        if (same) d.pay_personal = r.pay_personal;
      });
    }
    if (!drafts.length) {
      if (rule) return ruleReply();
      return NextResponse.json({ error: image ? "Nota belum terbaca. Pastikan fotonya terang dan total belanja terlihat jelas." : "Belum ada transaksi yang terbaca. Coba sebutkan nominal dan untuk apa." }, { status: 422 });
    }
    return NextResponse.json({ drafts, ai: true, used: used + 1, limit });
  } catch (e) {
    console.error("fin pintar", e);
    if (rule) return ruleReply();
    const msg = e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar lagi." : e instanceof Anthropic.AuthenticationError ? "Kunci AI tidak valid. Hubungi admin." : "Belum berhasil membaca. Coba lagi, atau isi manual.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
