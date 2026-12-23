"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { moneyCats, readMoneyRows, type MoneyAsk, type MoneyRow, type WsMoney } from "@/lib/ws-money";
import { noRpc, pushMoney, reportMoney, type MoneyPush } from "@/lib/ws-money-server";
import { pushUsers } from "@/lib/team-notify";
import { setTaskStatus } from "./team";
import type { FormState } from "./auth";

/* Uang dari tugas (SQL 070): hubungkan buku keuangan ke beberapa aktivitas + catat uang saat tugas selesai. */

const DEMO = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Fitur ini aktif setelah SQL 070, 121, dan 122 dijalankan.";
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const ASKS: MoneyAsk[] = ["must", "ask", "off"];

function dbError(e: { message?: string; code?: string } | null, fallback: string) {
  if (!e) return fallback;
  if (e.code === "42883" || e.code === "42P01" || e.code === "PGRST202" || /does not exist|schema cache/i.test(e.message ?? "")) return NO_SQL;
  if (e.code === "P0001" && e.message) return e.message;
  return fallback;
}

function refresh(ws?: string, task?: string) {
  revalidatePath("/tim");
  revalidatePath("/today");
  revalidatePath("/keuangan");
  revalidatePath("/keuangan/buku");
  revalidatePath("/keuangan/kantong");
  revalidatePath("/keuangan/kekayaan");
  if (ws) revalidatePath(`/tim/${ws}`, "layout");
  if (ws && task) revalidatePath(`/tim/${ws}/tugas/${task}`);
}

/** Pengaturan aktivitas: pilih buku, wajib/ditanya/mati, kantong yang boleh dipakai. Buku kosong = lepas. */
export async function saveWsMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const book = str(f, "book");
  const ask = (ASKS as string[]).includes(str(f, "ask")) ? (str(f, "ask") as MoneyAsk) : "must";
  const pockets = f.getAll("pocket").map(String).filter(isId);
  const routes = f.getAll("route").map(String).filter(isId);
  if (!isId(ws)) return { error: "Aktivitas tidak ditemukan." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_fin_link_set", { p_ws: ws, p_book: isId(book) ? book : null, p_ask: ask, p_pockets: pockets.length ? pockets : null, ...(routes.length ? { p_routes: routes } : {}) });
  if (error) return { error: dbError(error, "Gagal menyimpan. Coba lagi.") };
  // ACC uang (SQL 122): hanya dikirim bila diubah.
  const acc = str(f, "need_acc") === "1";
  if (isId(book) && f.has("had_acc") && acc !== (str(f, "had_acc") === "1")) {
    const { error: e2 } = await supabase.rpc("ws_fin_acc_set", { p_ws: ws, p_on: acc });
    if (e2) return { error: noRpc(e2) ? "Pengaturan ACC aktif setelah SQL 122 dijalankan." : dbError(e2, "Gagal menyimpan pengaturan ACC.") };
  }
  refresh(ws);
  return { message: isId(book) ? "Tersimpan ✓" : "Buku keuangan dilepas dari aktivitas ini." };
}

/** Halaman buku: centang aktivitas mana saja yang memakai buku ini. Yang baru dicentang langsung "Wajib dijawab". */
export async function saveBookLinks(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const book = str(f, "book");
  if (!isId(book)) return { error: "Buku tidak ditemukan." };
  const want = new Set(f.getAll("ws").map(String).filter(isId));
  const had = new Set(f.getAll("had").map(String).filter(isId));
  const supabase = await createClient();
  for (const ws of want) {
    if (had.has(ws)) continue;
    const { error } = await supabase.rpc("ws_fin_link_set", { p_ws: ws, p_book: book, p_ask: "must", p_pockets: null });
    if (error) return { error: dbError(error, "Gagal menghubungkan. Coba lagi.") };
    revalidatePath(`/tim/${ws}`, "layout");
  }
  for (const ws of had) {
    if (want.has(ws)) continue;
    const { error } = await supabase.rpc("ws_fin_link_set", { p_ws: ws, p_book: null });
    if (error) return { error: dbError(error, "Gagal melepas. Coba lagi.") };
    revalidatePath(`/tim/${ws}`, "layout");
  }
  refresh();
  return { message: "Tersimpan ✓" };
}

/** Lanjutkan "Tandai selesai" setelah pertanyaan uang dijawab. */
async function finish(f: FormData) {
  if (str(f, "finish") !== "1") return;
  const fd = new FormData();
  fd.set("id", str(f, "task"));
  fd.set("to", "done");
  await setTaskStatus(fd);
}

type Db = Awaited<ReturnType<typeof createClient>>;
/** Jenis yang tidak dikenal buku ini diganti "lain". */
async function tidyCats(supabase: Db, ws: string, rows: MoneyRow[]) {
  const { data } = await supabase.rpc("ws_fin_info", { p_ws: ws });
  const m = data as WsMoney | null;
  return rows.map((r) => ({ ...r, category: m && moneyCats(m.book_kind, r.dir).some((c) => c.key === r.category) ? r.category : "lain" }));
}

/** Laporan uang banyak item: dari tugas (ada `task`) atau terpisah (tanpa `task`, boleh pilih tanggal). */
export async function recordTaskMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const date = str(f, "date", 10);
  if (!isId(ws) || (task && !isId(task))) return { error: "Aktivitas tidak ditemukan." };
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Tanggalnya belum benar." };
  const { rows, error: bad } = readMoneyRows(String(f.get("money_items") ?? ""));
  if (bad) return { error: bad };
  const supabase = await createClient();
  const { error, pending } = await reportMoney(supabase, { ws, task: task || null, items: await tidyCats(supabase, ws, rows), date });
  refresh(ws, task || undefined);
  if (error) return { error: dbError(error, "Gagal mengirim. Coba lagi.") };
  await finish(f);
  return { message: pending ? `Terkirim ✓ ${pending} item menunggu ACC.` : "Tercatat ✓" };
}

/** Pelapor memperbaiki satu item yang menunggu ACC / perlu revisi, lalu diajukan lagi. */
export async function reviseMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const { rows, error: bad } = readMoneyRows(String(f.get("money_items") ?? ""));
  if (bad) return { error: bad };
  const supabase = await createClient();
  const [item] = await tidyCats(supabase, ws, rows.slice(0, 1));
  const { data, error } = await supabase.rpc("ws_fin_revise", { p_id: str(f, "id"), p_item: item });
  if (error) return { error: dbError(error, "Gagal menyimpan. Coba lagi.") };
  const r = data as { pending: number; to: MoneyPush[] };
  pushMoney(r.to);
  refresh(ws);
  return { message: r.pending ? "Diajukan lagi ✓ Menunggu ACC." : "Tercatat ✓" };
}

type Told = { to: string | null; title: string; body: string; url: string; ws: string; asked?: boolean };
const tell = (id: string, r: Told) => {
  if (r.to) pushUsers([r.to], r.title, r.body, r.url, `uang-${id}`);
};

/** Batalkan satu item. Alasan wajib. ask=1 (untuk yang berhak ACC) = minta persetujuan pembuat laporan dulu. */
export async function cancelMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  const reason = str(f, "reason");
  if (!reason) return { error: "Tulis alasannya dengan jelas." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_fin_cancel", { p_id: id, p_reason: reason, p_ask: str(f, "ask") === "1" });
  if (error) return { error: noRpc(error) ? "Pembatalan aktif setelah SQL 122 dijalankan." : dbError(error, "Gagal membatalkan. Coba lagi.") };
  const r = data as Told;
  tell(id, r);
  refresh(r.ws);
  return { message: r.asked ? "Terkirim ✓ Menunggu jawaban pembuat laporan." : "Dibatalkan ✓" };
}

/** Pembuat laporan menjawab permintaan pembatalan: setuju, atau tidak setuju dengan alasan. */
export async function replyCancelMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  const ok = str(f, "ok") === "1";
  const note = str(f, "note");
  if (!ok && !note) return { error: "Tulis kenapa tidak setuju." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_fin_cancel_reply", { p_id: id, p_ok: ok, p_note: ok ? null : note });
  if (error) return { error: dbError(error, "Gagal mengirim. Coba lagi.") };
  const r = data as Told;
  tell(id, r);
  refresh(r.ws);
  return { message: ok ? "Dibatalkan ✓" : "Jawaban terkirim ✓" };
}

/** Jawab "Tidak ada uang masuk/keluar". */
export async function taskMoneyNone(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_task_fin_none", { p_task: task });
  if (error) return { error: dbError(error, "Gagal menyimpan. Coba lagi.") };
  refresh(ws, task);
  await finish(f);
  return { message: "Oke, tidak ada uang dari tugas ini." };
}

/* ---------------- QRIS / rekening penerima + ACC uang masuk (SQL 121) ---------------- */

/** Hubungkan QRIS usaha ke kantong pribadi saya (atau ubah). */
export async function saveRoute(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  const personal = str(f, "personal");
  const pocket = str(f, "pocket");
  if (!str(f, "name", 40)) return { error: "Beri nama, misal: QRIS Toko." };
  if (!isId(personal)) return { error: "Pilih kantong pribadi tempat uangnya masuk." };
  if (!isId(pocket)) return { error: "Pilih kantong usaha." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_route_save", { p_id: isId(id) ? id : null, p_book: str(f, "book"), p_name: str(f, "name", 40), p_personal: personal, p_pocket: pocket });
  if (error) return { error: dbError(error, "Gagal menyimpan. Coba lagi.") };
  refresh();
  revalidatePath("/tim", "layout");
  return { message: isId(id) ? "Tersimpan ✓" : "Terhubung ✓ Tim sekarang bisa memilihnya saat melaporkan uang masuk." };
}

export async function removeRoute(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_route_remove", { p_id: str(f, "id") });
  if (error) return { error: dbError(error, "Gagal melepas. Coba lagi.") };
  refresh();
  revalidatePath("/tim", "layout");
  return { message: "Dilepas ✓" };
}

/** Yang berhak ACC: ACC atau minta revisi satu item, atau ACC beberapa sekaligus (id lebih dari satu). */
export async function decideMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ids = f.getAll("id").map(String).filter(isId).slice(0, 100);
  const ok = str(f, "ok") === "1";
  const reason = str(f, "reason");
  if (!ids.length) return { error: "Laporan tidak ditemukan." };
  if (!ok && !reason) return { error: "Tulis apa yang perlu diperbaiki." };
  const supabase = await createClient();
  let done = 0;
  let fail: string | null = null;
  for (const id of ids) {
    const { data, error } = await supabase.rpc("ws_fin_decide", { p_id: id, p_ok: ok, p_reason: ok ? null : reason });
    if (error) {
      fail = dbError(error, "Gagal menyimpan. Coba lagi.");
      continue;
    }
    done++;
    tell(id, data as Told);
  }
  refresh();
  if (fail) return { error: done ? `${done} berhasil, ${ids.length - done} gagal: ${fail}` : fail };
  return { message: ok ? "Di-ACC ✓ Sudah tercatat di keuangan." : "Terkirim ✓ Tim diminta memperbaiki." };
}
