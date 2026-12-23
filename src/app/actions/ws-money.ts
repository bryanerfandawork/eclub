"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { moneyCats, ROUTE_PREFIX, type MoneyAsk, type WsMoney } from "@/lib/ws-money";
import { saveTaskMoney } from "@/lib/ws-money-server";
import { pushUsers } from "@/lib/team-notify";
import { setTaskStatus } from "./team";
import type { FormState } from "./auth";

/* Uang dari tugas (SQL 070): hubungkan buku keuangan ke beberapa aktivitas + catat uang saat tugas selesai. */

const DEMO = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Fitur ini aktif setelah SQL 070 dan 121 dijalankan.";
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

/** Catat uang masuk/keluar dari tugas → langsung masuk buku keuangan yang terhubung. */
export async function recordTaskMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const dir = str(f, "dir") === "in" ? "in" : "out";
  const amount = Number(str(f, "amount").replace(/[^\d]/g, ""));
  const note = str(f, "note", 200);
  const pocket = str(f, "pocket");
  if (!amount || amount <= 0) return { error: "Isi jumlah uangnya." };
  if (!note) return { error: dir === "in" ? "Tulis uangnya dari apa, mis. penjualan 20 cup." : "Tulis uangnya untuk apa, mis. beli gelas plastik." };
  if (!isId(pocket.startsWith(ROUTE_PREFIX) ? pocket.slice(ROUTE_PREFIX.length) : pocket)) return { error: dir === "in" ? "Pilih uangnya masuk ke mana." : "Pilih kantong (dompet) yang dipakai." };
  const supabase = await createClient();
  const { data: info } = await supabase.rpc("ws_fin_info", { p_ws: ws });
  const m = info as WsMoney | null;
  const cats = m ? moneyCats(m.book_kind, dir) : [];
  const cat = cats.some((c) => c.key === str(f, "category")) ? str(f, "category") : "lain";
  const { error, pending } = await saveTaskMoney(supabase, { task, dir, amount, note, to: pocket, category: cat });
  if (error) return { error: dbError(error, "Gagal mencatat. Coba lagi.") };
  refresh(ws, task);
  await finish(f);
  return { message: pending ? "Terkirim ✓ Menunggu ACC pemegang rekening." : "Tercatat ✓ Pemilik buku sudah diberi kabar." };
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

/** Hapus catatan uang dari tugas (ikut terhapus dari buku). */
export async function deleteTaskMoney(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const task = str(f, "task");
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_task_fin_delete", { p_id: str(f, "id") });
  refresh(ws, task);
  if (error) redirect(`/tim/${ws}/tugas/${task}?pesan=${encodeURIComponent(dbError(error, "Gagal menghapus. Coba lagi."))}#uang`);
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

/** Pemegang rekening: ACC atau tolak satu laporan, atau ACC beberapa sekaligus (id lebih dari satu). */
export async function decideMoney(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ids = f.getAll("id").map(String).filter(isId).slice(0, 100);
  const ok = str(f, "ok") === "1";
  const reason = str(f, "reason");
  if (!ids.length) return { error: "Laporan tidak ditemukan." };
  if (!ok && !reason) return { error: "Tulis alasannya, supaya tim tahu apa yang perlu diperbaiki." };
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
    const r = data as { to: string | null; title: string; body: string; url: string; ws: string; task: string | null };
    if (r.to) pushUsers([r.to], r.title, r.body, r.url, `uang-${id}`);
  }
  refresh();
  if (fail) return { error: done ? `${done} berhasil, ${ids.length - done} gagal: ${fail}` : fail };
  return { message: ok ? "Diterima ✓ Sudah masuk keuangan pribadi dan usaha." : "Ditolak ✓ Tim sudah dikabari." };
}
