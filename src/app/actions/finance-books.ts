"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToSubs } from "@/lib/push";
import { getAccount, isAdmin } from "@/lib/plans";
import type { FormState } from "./auth";

const DEMO = { error: "Mode demo: belum bisa disimpan." };
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const clean = (m: string) => m.replace(/^.*?ERROR:\s*/i, "");

function refresh() {
  for (const p of ["/keuangan", "/keuangan/buku", "/keuangan/kantong", "/dashboard", "/today"]) revalidatePath(p);
}

/** Buat buku usaha / keluarga / kas bersama (titipan). */
export async function createBook(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const name = str(f, "name").slice(0, 40);
  const k = str(f, "kind");
  const kind = k === "family" || k === "fund" ? k : "business";
  if (!name) return { error: kind === "family" ? "Beri nama, misal: Keluarga Santoso." : kind === "fund" ? "Beri nama, misal: Kas RT 05 atau Arisan Ibu-ibu." : "Tulis nama usahanya, misal: Toko Kue Bunda." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_book_create", { p_kind: kind, p_name: name });
  if (error) {
    if (kind === "fund" && /tidak valid|check constraint/i.test(error.message)) return { error: "Buku kas bersama aktif setelah SQL 035 dijalankan." };
    return { error: error.message.includes("function") ? "Fitur ini aktif setelah SQL 029 dijalankan." : clean(error.message) };
  }
  refresh();
  if (kind === "fund") return { message: "Buku kas bersama dibuat ✓ Catat saldo awalnya, lalu ajak pengurus lain bila perlu." };
  return { message: kind === "family" ? "Buku keluarga dibuat ✓ Sekarang ajak pasangan Anda." : "Usaha ditambahkan ✓" };
}

/** Ganti nama buku / hubungkan ke Ruang Kerja / tandai "hanya dikelola" (pemilik). */
export async function updateBook(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const id = str(f, "id");
  const name = str(f, "name").slice(0, 40);
  if (!name) return { error: "Nama wajib diisi." };
  const ws = str(f, "workspace_id") || null;
  const supabase = await createClient();
  if (ws) {
    // Hanya ruang kerja yang saya miliki.
    const { data } = await supabase.from("workspaces").select("id").eq("id", ws).maybeSingle();
    if (!data) return { error: "Aktivitas tidak ditemukan." };
  }
  const { data: cur } = await supabase.from("fin_books").select("kind").eq("id", id).maybeSingle();
  // Aktivitas sekarang diatur lewat "Aktivitas yang memakai buku ini" (SQL 070); kolom lama hanya diubah bila dikirim.
  const { error } = await supabase.from("fin_books").update(f.has("workspace_id") ? { name, workspace_id: ws } : { name }).eq("id", id);
  if (error) return { error: "Gagal menyimpan. Hanya pemilik yang bisa mengubah." };
  if (cur?.kind === "business") {
    // Usaha yang hanya dikelola (SQL 036).
    const { error: me } = await supabase.from("fin_books").update({ managed_only: f.get("managed_only") === "on" }).eq("id", id);
    if (me && f.get("managed_only") === "on") return { error: "Nama tersimpan. Pilihan \"hanya mengelola\" aktif setelah SQL 036 dijalankan." };
    for (const p of ["/keuangan/kekayaan", "/keuangan/laporan"]) revalidatePath(p);
  }
  refresh();
  if (ws) revalidatePath(`/tim/${ws}`);
  return { message: "Tersimpan ✓" };
}

/** Arsipkan buku (pemilik). Catatannya tetap tersimpan. */
export async function archiveBook(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("fin_books").update({ archived: true }).eq("id", str(f, "id"));
  refresh();
}

/** Pulihkan buku yang diarsipkan (pemilik). Paket gratis tetap dibatasi 1 usaha & 1 kas bersama aktif. */
export async function restoreBook(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const supabase = await createClient();
  const { data: b } = await supabase.from("fin_books").select("id, kind, owner_id").eq("id", id).eq("archived", true).maybeSingle();
  if (!b) return;
  const acc = await getAccount();
  if (acc.plan !== "plus" && !isAdmin(acc.role)) {
    if (b.kind === "family") return;
    const { count } = await supabase.from("fin_books").select("id", { count: "exact", head: true }).eq("owner_id", b.owner_id).eq("kind", b.kind).eq("archived", false);
    if ((count ?? 0) >= 1) return;
  }
  await supabase.from("fin_books").update({ archived: false }).eq("id", id);
  refresh();
}

function pocketList(f: FormData) {
  if (str(f, "scope") !== "some") return null;
  const ids = f.getAll("pockets").map(String).filter(Boolean);
  return ids.length ? ids : null;
}

/** Undang lewat username. Peran: manager (pengelola) atau recorder (pencatat, bisa dibatasi kantong). */
export async function inviteToBook(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const book = str(f, "book_id");
  const username = str(f, "username").replace(/^@/, "");
  const role = str(f, "role") === "manager" ? "manager" : "recorder";
  if (!username) return { error: "Tulis username EClub orang yang diajak." };
  const pockets = role === "recorder" ? pocketList(f) : null;
  if (role === "recorder" && str(f, "scope") === "some" && !pockets) return { error: "Pilih minimal 1 kantong yang boleh dipakai." };
  const supabase = await createClient();
  const { data: target, error } = await supabase.rpc("fin_book_invite", { p_book: book, p_username: username, p_role: role, p_pockets: pockets });
  if (error) return { error: clean(error.message) };
  // Notifikasi HP untuk yang diundang.
  after(async () => {
    const admin = createAdminClient();
    if (!admin || !target) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", String(target));
    if (subs?.length) await sendPushToSubs(admin, subs, { title: "Ajakan kelola keuangan bersama", body: "Buka EClub untuk menerima ajakan ini.", url: "/keuangan/buku", tag: `buku-${book}` }).catch(() => 0);
  });
  refresh();
  return { message: `Undangan terkirim ke @${username} ✓ Tinggal menunggu diterima.` };
}

export async function respondBook(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.rpc("fin_book_respond", { p_book: str(f, "book_id"), p_accept: str(f, "accept") === "1" });
  refresh();
}

export async function setBookMember(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const role = str(f, "role") === "manager" ? "manager" : "recorder";
  const pockets = role === "recorder" ? pocketList(f) : null;
  if (role === "recorder" && str(f, "scope") === "some" && !pockets) return { error: "Pilih minimal 1 kantong." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_book_set_member", { p_book: str(f, "book_id"), p_user: str(f, "user_id"), p_role: role, p_pockets: pockets });
  if (error) return { error: clean(error.message) };
  refresh();
  return { message: "Akses diperbarui ✓" };
}

export async function removeBookMember(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.rpc("fin_book_remove", { p_book: str(f, "book_id"), p_user: str(f, "user_id") });
  refresh();
}

/** Ubah "Saya hanya mengelola" dari halaman Aktivitas (pengaturan yang sama dengan Keuangan › Kelola buku). Hanya pemilik buku usaha. */
export async function setBookManaged(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const supabase = await createClient();
  const { data: me } = await supabase.auth.getUser();
  const { data: b } = await supabase.from("fin_books").select("kind, owner_id, workspace_id").eq("id", id).maybeSingle();
  if (!b || b.kind !== "business" || b.owner_id !== me.user?.id) return;
  await supabase.from("fin_books").update({ managed_only: f.get("managed_only") === "1" }).eq("id", id);
  refresh();
  for (const p of ["/keuangan/kekayaan", "/keuangan/laporan"]) revalidatePath(p);
  if (b.workspace_id) revalidatePath(`/tim/${b.workspace_id}`);
}
