import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODEL, aiConfigured, aiQuota, chargeAi, outOfCredit, recordUsage } from "@/lib/ai";
import { getMeeting, lines, type Proposal } from "@/lib/meeting";
import { levelName, personName } from "@/lib/team";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { newKey } from "@/lib/meeting-parse";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Action plan AI dari catatan rapat (Pro AI). Hasilnya usulan, bukan langsung disimpan. */

const REF = { type: "string" } as const;
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ringkasan", "usulan"],
  properties: {
    ringkasan: { type: "string" },
    usulan: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["jenis", "judul", "catatan", "pic", "bantu", "mulai", "tenggat", "penting", "perlu_acc", "tahapan", "target", "rutin", "hari", "checklist", "tugas", "tanggal", "jam_mulai", "jam_selesai", "tempat", "tamu", "alasan"],
        properties: {
          jenis: { type: "string", enum: ["tugas", "tambah_ke_tugas", "tahapan_baru", "acara"] },
          judul: { type: "string" },
          catatan: { type: "string" },
          pic: REF,
          bantu: { type: "array", items: REF },
          mulai: { type: "string" },
          tenggat: { type: "string" },
          penting: { type: "boolean" },
          perlu_acc: { type: "boolean" },
          tahapan: { type: "string" },
          target: { type: "string" },
          rutin: { type: "string", enum: ["", "daily", "days", "monthly"] },
          hari: { type: "array", items: { type: "integer" } },
          checklist: { type: "array", items: { type: "string" } },
          tugas: REF,
          tanggal: { type: "string" },
          jam_mulai: { type: "string" },
          jam_selesai: { type: "string" },
          tempat: { type: "string" },
          tamu: { type: "array", items: REF },
          alasan: { type: "string" },
        },
      },
    },
  },
} as const;

type Raw = {
  jenis: "tugas" | "tambah_ke_tugas" | "tahapan_baru" | "acara";
  judul: string;
  catatan: string;
  pic: string;
  bantu: string[];
  mulai: string;
  tenggat: string;
  penting: boolean;
  perlu_acc: boolean;
  tahapan: string;
  target: string;
  rutin: "" | "daily" | "days" | "monthly";
  hari: number[];
  checklist: string[];
  tugas: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  tempat: string;
  tamu: string[];
  alasan: string;
};

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export async function POST(req: Request) {
  if (isDemoMode || !aiConfigured()) return NextResponse.json({ error: "Asisten AI belum diaktifkan." }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const { ws = "", mid = "" } = (await req.json().catch(() => ({}))) as { ws?: string; mid?: string };
  if (!isId(ws) || !isId(mid)) return NextResponse.json({ error: "Rapat tidak dikenal." }, { status: 400 });
  const d = await getMeeting(ws, mid);
  if (!d) return NextResponse.json({ error: "Rapat tidak ditemukan." }, { status: 404 });
  if (!d.canEdit) return NextResponse.json({ error: "Hanya penulis catatan rapat yang bisa membuat action plan." }, { status: 403 });
  const m = d.meeting;
  if (![m.agenda, m.discussed, m.decided, m.followup].some((x) => (x ?? "").trim().length > 3)) return NextResponse.json({ error: "Isi dulu catatan rapatnya (Dibahas, Diputuskan, atau Tindak lanjut)." }, { status: 400 });

  const q = await aiQuota(supabase, "ai_rapat");
  if (q.limit === 0) return NextResponse.json({ error: "Action plan AI khusus member EClub Pro AI. Di Plus, pakai tombol \"Buat dari Tindak lanjut\".", pro: false }, { status: 403 });
  if (!q.ok) return NextResponse.json({ error: outOfCredit(q, "action plan"), topup: true }, { status: 429 });

  // Referensi singkat supaya AI tidak perlu tahu id asli.
  const today = todayJakarta();
  const active = d.people.filter((p) => p.status === "active");
  const pRef = new Map(active.map((p, i) => [`o${i + 1}`, p]));
  const live = d.tasks.filter((t) => !t.archived && (t.status === "open" || t.status === "review")).slice(0, 80);
  const tRef = new Map(live.map((t, i) => [`t${i + 1}`, t]));
  const sRef = new Map((d.sections ?? []).map((s, i) => [`s${i + 1}`, s]));
  const gRef = new Map(d.goals.filter((g) => g.status === "active").map((g, i) => [`g${i + 1}`, g]));
  const refOf = (uid: string | null) => [...pRef].find(([, p]) => p.user_id === uid)?.[0] ?? "-";
  const peserta = active
    .map((p) => `${refOf(p.user_id)} = ${personName(p)}${p.username ? ` (@${p.username})` : ""}, ${p.role === "owner" ? "pemilik" : p.role === "admin" ? "Pengelola" : "anggota"}`)
    .join("\n");
  const hadirText = d.attendees.map((h) => `${h.user_id ? refOf(h.user_id) : h.guest_name} (${h.status})`).join(", ");
  const L = levelName(d.ws);
  const ctx = `Hari ini: ${today} (${new Date(`${today}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", timeZone: "UTC" })}).
Aktivitas: ${d.ws.name}. Nama tingkat tahapan: "${L}". ACC atasan per tugas tersedia: ${d.ws.approval === "some" ? "ya" : "tidak"}.

ANGGOTA (pakai kodenya untuk pic/bantu/tamu/cc):
${peserta || "-"}

${L.toUpperCase()} YANG ADA:
${[...sRef].map(([k, s]) => `${k} = ${s.name}`).join("\n") || "-"}

TUGAS AKTIF YANG ADA:
${[...tRef].map(([k, t]) => `${k} = ${t.title} · ${personName(d.people.find((p) => p.user_id === t.assignee_id))}${t.section_id ? ` · ${(d.sections ?? []).find((s) => s.id === t.section_id)?.name ?? ""}` : ""} · tenggat ${t.due_date ?? t.plan_date}`).join("\n") || "-"}

TARGET:
${[...gRef].map(([k, g]) => `${k} = ${g.title}`).join("\n") || "-"}

CATATAN RAPAT "${m.title}" (${m.meet_date})
Peserta: ${hadirText || "-"}
Agenda:
${m.agenda ?? "-"}
Dibahas:
${m.discussed ?? "-"}
Diputuskan:
${m.decided ?? "-"}
Tindak lanjut:
${m.followup ?? "-"}`;

  if (!(await chargeAi(supabase, q, "ai_rapat"))) return NextResponse.json({ error: outOfCredit({ ...q, left: null }), topup: true }, { status: 429 });
  const usageId = await recordUsage(supabase, "ai_rapat", AI_MODEL, null, 1, q);
  try {
    const res = await new Anthropic().messages.create({
      model: AI_MODEL,
      max_tokens: 6000,
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
      system: `Anda notulis & manajer proyek yang rapi untuk tim di Indonesia. Dari catatan rapat, susun ACTION PLAN yang lengkap tapi tidak berlebihan, dalam bahasa Indonesia sederhana.

Aturan:
- Ambil dari Diputuskan & Tindak lanjut (dan Dibahas bila jelas ada pekerjaan). Jangan mengarang pekerjaan yang tidak dibahas. Gabungkan yang mirip.
- jenis "tugas": pekerjaan baru. judul singkat diawali kata kerja (maks 80 huruf). pic = kode anggota yang paling cocok (yang disebut namanya, atau yang perannya cocok); bantu = anggota lain yang ikut. mulai & tenggat format YYYY-MM-DD (tebak wajar bila tidak disebut, mulai biasanya hari ini). penting = true bila mendesak. perlu_acc = true hanya bila ACC tersedia dan hasilnya perlu dicek atasan. tahapan = kode ${L.toLowerCase()} yang ada (mis. s1), atau "baru:Nama" bila perlu ${L.toLowerCase()} baru, atau "". target = kode target bila terkait, atau "". rutin = "" (sekali), "daily", "days" (isi hari: 1=Senin..7=Minggu), atau "monthly" untuk pekerjaan berulang. checklist = langkah-langkah (maks 8) bila tugasnya punya beberapa langkah; boleh judul grup "# Nama grup"; di akhir poin boleh tambahkan "(bukti: foto|video|dokumen|link|catatan|angka|lokasi)" bila hasilnya perlu dibuktikan, "(cc: o2)" bila poin itu dikerjakan orang lain, "(deadline: +N hari)" dihitung dari tanggal mulai.
- jenis "tambah_ke_tugas": bila pekerjaan itu bagian dari TUGAS AKTIF yang sudah ada. tugas = kodenya (mis. t3), checklist = poin baru yang ditambahkan, judul = ringkasannya.
- jenis "tahapan_baru": bila perlu ${L.toLowerCase()} / area kerja baru yang belum ada. judul = namanya (maks 40 huruf). Tugas di dalamnya pakai tahapan "baru:Nama" yang sama persis.
- jenis "acara": rapat lanjutan, kunjungan, presentasi, atau kegiatan berjadwal. tanggal YYYY-MM-DD, jam_mulai & jam_selesai HH:MM (24 jam, jam_selesai boleh ""), tempat, tamu = kode anggota yang diundang.
- Isi kolom yang tidak dipakai dengan "" / [] / false.
- alasan = 1 kalimat pendek kenapa usulan ini perlu (diambil dari catatan).
- ringkasan = 2-3 kalimat ringkasan hasil rapat untuk dikirim ke peserta.`,
      messages: [{ role: "user", content: ctx }],
    });
    if (usageId) await supabase.from("ai_usage").update({ input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens }).eq("id", usageId);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const txt = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
    const out = JSON.parse(txt) as { ringkasan: string; usulan: Raw[] };
    const pid = (r: string) => pRef.get(r.trim())?.user_id ?? null;
    const cc = (line: string) =>
      line.replace(/\(cc:\s*([a-z]\d+)\s*\)/gi, (_, r: string) => {
        const p = pRef.get(r.toLowerCase());
        return p ? `(cc: ${p.username ? `@${p.username}` : p.user_id})` : "";
      });
    const proposals: Proposal[] = [];
    for (const r of (out.usulan ?? []).slice(0, 40)) {
      const why = (r.alasan ?? "").slice(0, 200);
      if (r.jenis === "tahapan_baru") {
        if (r.judul.trim()) proposals.push({ key: newKey(), on: true, kind: "section", title: r.judul.trim().slice(0, 40), why });
      } else if (r.jenis === "acara") {
        proposals.push({
          key: newKey(),
          on: true,
          kind: "agenda",
          title: r.judul.slice(0, 120),
          note: r.catatan?.slice(0, 500),
          date: isDate(r.tanggal) ? r.tanggal : today,
          start: isTime(r.jam_mulai) ? r.jam_mulai : "09:00",
          end: isTime(r.jam_selesai) ? r.jam_selesai : "",
          place: r.tempat?.slice(0, 200) ?? "",
          guests: (r.tamu ?? []).map(pid).filter((x): x is string => !!x),
          why,
        });
      } else if (r.jenis === "tambah_ke_tugas" && tRef.get(r.tugas?.trim())) {
        proposals.push({ key: newKey(), on: true, kind: "item", title: r.judul.slice(0, 160), task_id: tRef.get(r.tugas.trim())?.id, items: (r.checklist ?? []).map(cc).join("\n") || r.judul, why });
      } else {
        const sec = r.tahapan?.startsWith("baru:") ? `new:${r.tahapan.slice(5).trim().slice(0, 40)}` : (sRef.get(r.tahapan?.trim())?.id ?? "");
        const plan = isDate(r.mulai) ? r.mulai : today;
        proposals.push({
          key: newKey(),
          on: true,
          kind: "task",
          title: r.judul.slice(0, 160),
          note: r.catatan?.slice(0, 1000),
          assignee: pid(r.pic) ?? user.id,
          helpers: (r.bantu ?? []).map(pid).filter((x): x is string => !!x),
          plan_date: plan,
          due_date: isDate(r.tenggat) && r.tenggat >= plan ? r.tenggat : plan,
          important: !!r.penting,
          need_approval: d.ws.approval === "some" && !!r.perlu_acc,
          section: sec,
          goal: gRef.get(r.target?.trim())?.id ?? "",
          repeat: r.rutin ?? "",
          days: r.rutin === "days" ? (r.hari ?? []).filter((x) => x >= 1 && x <= 7) : [],
          items: (r.checklist ?? []).map(cc).join("\n"),
          why,
        });
      }
    }
    // Tahapan "baru:" yang dipakai tugas tapi belum diusulkan: tambahkan supaya terlihat.
    for (const p of proposals) {
      if (p.kind === "task" && p.section?.startsWith("new:") && !proposals.some((x) => x.kind === "section" && x.title.toLowerCase() === p.section!.slice(4).toLowerCase())) {
        proposals.unshift({ key: newKey(), on: true, kind: "section", title: p.section.slice(4) });
      }
    }
    return NextResponse.json({ summary: out.ringkasan ?? "", proposals, decisions: lines(m.decided).length });
  } catch (e) {
    console.error("rapat ai", e);
    return NextResponse.json({ error: e instanceof Anthropic.RateLimitError ? "AI sedang ramai. Coba lagi sebentar." : "Action plan belum berhasil dibuat. Coba lagi nanti." }, { status: 502 });
  }
}
