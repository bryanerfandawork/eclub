"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/format";
import { normalizeWa } from "@/lib/project-money";
import type { FormState } from "./auth";

const DEMO = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Keuangan project aktif setelah SQL 033 dijalankan.";
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const money = (f: FormData, k: string) => Number(String(f.get(k) ?? "").replace(/[^\d]/g, "")) || 0;
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

async function me() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, uid: user?.id ?? "" };
}

function err(e: { code?: string; message?: string } | null, fallback: string) {
  if (!e) return fallback;
  if (e.code === "42P01" || /does not exist|schema cache/i.test(e.message ?? "")) return NO_SQL;
  if (e.code === "42501") return "Hanya pemilik ruang kerja yang bisa mengatur keuangan project.";
  if (e.code === "P0001" && e.message) return e.message;
  return fallback;
}

function refresh(ws: string) {
  revalidatePath(`/tim/${ws}`);
  revalidatePath("/tim");
  revalidatePath("/keuangan", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/today");
}

async function wsName(supabase: Awaited<ReturnType<typeof createClient>>, ws: string) {
  const { data } = await supabase.from("workspaces").select("name").eq("id", ws).maybeSingle();
  return data?.name ?? "Project";
}

/** Klien, PIC, nilai project, jatuh tempo, template pengingat. */
export async function saveDeal(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const waRaw = str(f, "pic_wa", 30);
  const wa = waRaw ? normalizeWa(waRaw) : null;
  if (waRaw && !wa) return { error: "Nomor WA belum benar. Contoh: 0812 3456 7890." };
  const type = str(f, "client_type");
  const due = str(f, "pay_due");
  const row: Record<string, unknown> = {
    workspace_id: ws,
    client_type: ["instansi", "client", "kolaborator"].includes(type) ? type : "client",
    client_name: str(f, "client_name", 120) || null,
    pic_name: str(f, "pic_name", 80) || null,
    pic_wa: wa,
    value: money(f, "value"),
    pay_due: isDate(due) ? due : null,
  };
  if (f.has("reminder_template")) row.reminder_template = str(f, "reminder_template", 1500) || null;
  const { supabase } = await me();
  const { error } = await supabase.from("ws_deals").upsert(row, { onConflict: "workspace_id" });
  if (error) return { error: err(error, "Gagal menyimpan.") };
  refresh(ws);
  return { message: "Tersimpan ✓" };
}

/** Simpan template pengingat saja. */
export async function saveReminder(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const { supabase } = await me();
  const { error } = await supabase.from("ws_deals").upsert({ workspace_id: ws, reminder_template: str(f, "reminder_template", 1500) || null }, { onConflict: "workspace_id" });
  if (error) return { error: err(error, "Gagal menyimpan.") };
  refresh(ws);
  return { message: "Template disimpan ✓" };
}

/** Biaya project. Bila dipilih kantong, sekalian dicatat sebagai uang keluar di keuangan. */
export async function addCost(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const label = str(f, "label", 80);
  const amount = money(f, "amount");
  const pocketId = str(f, "pocket_id");
  if (!label) return { error: "Tulis biayanya, mis. Transport." };
  if (amount <= 0) return { error: "Isi nominal biaya." };
  const { supabase } = await me();
  await supabase.from("ws_deals").upsert({ workspace_id: ws }, { onConflict: "workspace_id", ignoreDuplicates: true });
  let txId: string | null = null;
  const category = str(f, "category", 30) || "operasional";
  if (isId(pocketId)) {
    const { data: pocket } = await supabase.from("fin_pockets").select("id, wallet").eq("id", pocketId).maybeSingle();
    if (!pocket) return { error: "Kantong tidak ditemukan." };
    const { data: tx, error } = await supabase
      .from("fin_transactions")
      .insert({ kind: "out", wallet: pocket.wallet, pocket_id: pocket.id, category: pocket.wallet === "business" ? category : "lain", amount, note: `${await wsName(supabase, ws)}: ${label}`.slice(0, 200), tx_date: todayJakarta() })
      .select("id")
      .single();
    if (error) return { error: "Gagal mencatat ke keuangan." };
    txId = tx?.id ?? null;
  }
  const { error } = await supabase.from("ws_deal_costs").insert({ workspace_id: ws, label, amount, category, tx_id: txId });
  if (error) return { error: err(error, "Gagal menyimpan biaya.") };
  refresh(ws);
  return { message: txId ? "Biaya dicatat & masuk ke laporan keuangan ✓" : "Biaya dicatat ✓" };
}

export async function deleteCost(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  const { data } = await supabase.from("ws_deal_costs").delete().eq("id", str(f, "id")).select("tx_id").maybeSingle();
  if (data?.tx_id) await supabase.from("fin_transactions").delete().eq("id", data.tx_id);
  refresh(ws);
}

/** Pembayaran dari klien: masuk ke kantong yang dipilih sebagai uang masuk. */
export async function addPayment(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const amount = money(f, "amount");
  const pocketId = str(f, "pocket_id");
  const date = str(f, "paid_on");
  if (amount <= 0) return { error: "Isi nominal yang diterima." };
  if (!isId(pocketId)) return { error: "Pilih kantong tempat uangnya masuk." };
  const { supabase } = await me();
  const { data: pocket } = await supabase.from("fin_pockets").select("id, wallet").eq("id", pocketId).maybeSingle();
  if (!pocket) return { error: "Kantong tidak ditemukan." };
  await supabase.from("ws_deals").upsert({ workspace_id: ws }, { onConflict: "workspace_id", ignoreDuplicates: true });
  const day = isDate(date) ? date : todayJakarta();
  const name = await wsName(supabase, ws);
  const { data: tx, error: te } = await supabase
    .from("fin_transactions")
    .insert({ kind: "in", wallet: pocket.wallet, pocket_id: pocket.id, category: pocket.wallet === "business" ? "jasa" : "sampingan", amount, note: `Pembayaran project: ${name}`.slice(0, 200), tx_date: day })
    .select("id")
    .single();
  if (te) return { error: "Gagal mencatat uang masuk ke keuangan." };
  const { error } = await supabase.from("ws_deal_payments").insert({ workspace_id: ws, amount, paid_on: day, pocket_id: pocket.id, tx_id: tx?.id ?? null, note: str(f, "note", 200) || null });
  if (error) {
    if (tx?.id) await supabase.from("fin_transactions").delete().eq("id", tx.id);
    return { error: err(error, "Gagal menyimpan pembayaran.") };
  }
  refresh(ws);
  return { message: "Pembayaran dicatat & masuk ke kantong ✓" };
}

export async function deletePayment(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  const { data } = await supabase.from("ws_deal_payments").delete().eq("id", str(f, "id")).select("tx_id").maybeSingle();
  if (data?.tx_id) await supabase.from("fin_transactions").delete().eq("id", data.tx_id);
  refresh(ws);
}

/** Rencana pembagian laba ke mimpi (boleh lebih dari 1; total harus sama dengan laba bersih). */
export async function saveDreamSplit(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const net = Number(str(f, "net")) || 0;
  const rows = f
    .getAll("dream_id")
    .map(String)
    .map((id, i) => ({ dream_id: id, amount: Number(String(f.getAll("amount")[i] ?? "").replace(/[^\d]/g, "")) || 0 }))
    .filter((r) => isId(r.dream_id) && r.amount > 0);
  const ids = new Set(rows.map((r) => r.dream_id));
  if (ids.size !== rows.length) return { error: "Satu mimpi cukup dipilih sekali." };
  const total = rows.reduce((n, r) => n + r.amount, 0);
  if (rows.length && net > 0 && total !== net) return { error: `Total pembagian Rp${total.toLocaleString("id-ID")}, harus sama dengan laba bersih Rp${net.toLocaleString("id-ID")}.` };
  const { supabase } = await me();
  await supabase.from("ws_deals").upsert({ workspace_id: ws }, { onConflict: "workspace_id", ignoreDuplicates: true });
  const { error: de } = await supabase.from("ws_deal_dreams").delete().eq("workspace_id", ws);
  if (de) return { error: err(de, "Gagal menyimpan.") };
  if (rows.length) {
    const { error } = await supabase.from("ws_deal_dreams").insert(rows.map((r) => ({ ...r, workspace_id: ws })));
    if (error) return { error: err(error, "Gagal menyimpan.") };
  }
  refresh(ws);
  return { message: rows.length ? "Pembagian untuk mimpi disimpan ✓" : "Pembagian dikosongkan." };
}

/** Setelah lunas: sisihkan laba ke tabungan mimpi sesuai pembagian, dari kantong yang dipilih. */
export async function saveToDreams(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const pocketId = str(f, "pocket_id");
  if (!isId(pocketId)) return { error: "Pilih kantong tempat uangnya disimpan." };
  const { supabase } = await me();
  const [{ data: split }, { data: deal }] = await Promise.all([
    supabase.from("ws_deal_dreams").select("dream_id, amount").eq("workspace_id", ws),
    supabase.from("ws_deals").select("dreams_saved_at").eq("workspace_id", ws).maybeSingle(),
  ]);
  if (deal?.dreams_saved_at) return { error: "Laba project ini sudah disisihkan ke mimpi." };
  if (!split?.length) return { error: "Atur dulu pembagian untuk mimpi." };
  for (const s of split as { dream_id: string; amount: number }[]) {
    const { data: dream } = await supabase.from("dreams").select("id, saved_amount").eq("id", s.dream_id).maybeSingle();
    if (!dream) continue;
    const { error } = await supabase.from("fin_dream_funds").insert({ dream_id: dream.id, pocket_id: pocketId, amount: Number(s.amount), kind: "save" });
    if (error) return { error: "Gagal menyimpan tabungan mimpi. Pastikan SQL 023 sudah dijalankan." };
    await supabase.from("dreams").update({ saved_amount: Number(dream.saved_amount) + Number(s.amount) }).eq("id", dream.id);
    revalidatePath(`/goals/${dream.id}`);
  }
  await supabase.from("ws_deals").update({ dreams_saved_at: new Date().toISOString() }).eq("workspace_id", ws);
  for (const p of ["/goals", "/keuangan/kantong"]) revalidatePath(p);
  refresh(ws);
  return { message: "Tersimpan ✓ Tabungan mimpi Anda bertambah." };
}

/** Pekerjaan selesai / konfirmasi project selesai & lunas (atau buka lagi). */
export async function setDealState(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const what = str(f, "what");
  const on = f.get("off") !== "1";
  const col = what === "closed" ? "closed_at" : "work_done_at";
  const { supabase } = await me();
  await supabase.from("ws_deals").upsert({ workspace_id: ws, [col]: on ? new Date().toISOString() : null }, { onConflict: "workspace_id" });
  refresh(ws);
}

/** Dicatat saat tombol "Ingatkan pembayaran" ditekan. */
export async function markReminded(ws: string) {
  if (isDemoMode || !isId(ws)) return;
  const { supabase } = await me();
  await supabase.from("ws_deals").upsert({ workspace_id: ws, reminded_at: new Date().toISOString() }, { onConflict: "workspace_id" });
  revalidatePath(`/tim/${ws}`);
}

/** Buat project langsung dari menu Keuangan: ruang kerja jenis Project + data klien & nilai sekaligus. */
export async function createProject(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const name = str(f, "name", 60);
  const end = str(f, "end_date");
  if (!name) return { error: "Tulis nama project-nya." };
  const waRaw = str(f, "pic_wa", 30);
  const wa = waRaw ? normalizeWa(waRaw) : null;
  if (waRaw && !wa) return { error: "Nomor WA belum benar. Contoh: 0812 3456 7890." };
  const { supabase } = await me();
  const { data: id, error } = await supabase.rpc("ws_create", { p_name: name, p_kind: "project", p_end: isDate(end) ? end : null, p_desc: null, p_dream: null });
  if (error || !id) return { error: error?.code === "P0001" && error.message ? error.message : "Gagal membuat project. Membuat project/ruang kerja khusus member Plus." };
  const type = str(f, "client_type");
  await supabase.from("ws_deals").upsert(
    {
      workspace_id: id,
      client_type: ["instansi", "client", "kolaborator"].includes(type) ? type : "client",
      client_name: str(f, "client_name", 120) || null,
      pic_name: str(f, "pic_name", 80) || null,
      pic_wa: wa,
      value: money(f, "value"),
    },
    { onConflict: "workspace_id" },
  );
  refresh(id as string);
  revalidatePath("/keuangan/project");
  redirect(`/tim/${id}?tab=keuangan`);
}
