"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { normalizeWa, notifyOrderCancelled, notifyOrderCreated } from "@/lib/whatsapp";
import { emailOrder } from "@/lib/email";
import { afterPaid } from "@/lib/payments/mutasiku-order";
import type { FormState } from "./auth";

export async function startOrder(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: pembayaran belum aktif." };
  const product = String(formData.get("product"));
  const slug = String(formData.get("slug") ?? "") || null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_order", { p_product: product, p_course_slug: slug });
  if (error || !data) return { error: error?.message ?? "Gagal membuat pesanan." };
  const order = data as { id: string; created_at: string };
  // Pembeli selalu dikirimi info bayar (juga saat pesanan lama yang belum dibayar dipakai ulang).
  // Admin hanya dikabari untuk pesanan yang benar-benar baru.
  const isNew = Date.now() - new Date(order.created_at).getTime() < 120_000;
  await Promise.all([notifyOrderCreated(order.id, isNew), emailOrder(order.id, "created")]);
  redirect(`/pesanan/${(data as { id: string }).id}`);
}

export async function adminMarkPaid(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const { error } = await supabase.rpc("admin_mark_paid", { p_order: id });
  if (!error) await afterPaid(id);
  revalidatePath("/admin/pesanan");
}

export async function adminCancelOrder(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const { error } = await supabase.rpc("admin_cancel_order", { p_order: id });
  if (!error) await Promise.all([notifyOrderCancelled(id), emailOrder(id, "cancelled")]);
  revalidatePath("/admin/pesanan");
}

/** Simpan nomor WhatsApp untuk notifikasi transaksi (dari halaman pesanan). */
export async function saveOrderWa(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo." };
  const wa = normalizeWa(String(formData.get("whatsapp") ?? ""));
  if (!wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir." };
  const { error } = await supabase.from("profiles").update({ whatsapp: wa }).eq("id", user.id);
  if (error) return { error: "Gagal menyimpan. Pastikan SQL tahap 9 sudah dijalankan." };
  const orderId = String(formData.get("order_id") ?? "");
  const { sendWaCode, unverifiedWa } = await import("@/lib/wa-verify");
  if ((await unverifiedWa(supabase, user.id)) && (await sendWaCode(user.id, wa)) !== "off") {
    revalidatePath(`/pesanan/${orderId}`);
    return { message: "Nomor tersimpan. Isi 4 angka yang kami kirim ke WhatsApp Anda." };
  }
  if (orderId) await notifyOrderCreated(orderId, false);
  revalidatePath(`/pesanan/${orderId}`);
  return { message: "Nomor tersimpan. Info pembayaran sudah dikirim ke WhatsApp Anda." };
}

/** Pakai kode kupon member Plus di pesanan yang belum dibayar. */
export async function applyCoupon(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: kupon belum bisa dipakai." };
  const order = String(formData.get("order"));
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return { error: "Masukkan kode kupon." };
  const supabase = await createClient();
  // Link affiliate yang dibawa pembeli: dipakai bila ia memasukkan kode umum (NEWECLUB).
  const ref = (await cookies()).get("eclub_ref")?.value ?? null;
  let { error } = await supabase.rpc("apply_coupon", { p_order: order, p_code: code, p_ref: ref });
  // Sebelum SQL 030: fungsi lama hanya punya 2 parameter.
  if (error && /p_ref|function/i.test(error.message)) ({ error } = await supabase.rpc("apply_coupon", { p_order: order, p_code: code }));
  if (error) return { error: error.message.includes("function") ? "Fitur kupon belum aktif." : error.message };
  revalidatePath(`/pesanan/${order}`);
  return { message: "Kupon dipakai ✓ Total bayar sudah dipotong." };
}

/** Buat QRIS Mutasiku baru untuk pesanan yang QR-nya sudah lewat waktu. */
export async function newMutasikuQr(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo." };
  const id = String(formData.get("order") ?? "");
  const supabase = await createClient();
  // Dibaca dengan akun pembeli (RLS): hanya pesanan miliknya sendiri.
  const { data: o } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
  if (!o || o.status !== "pending" || new Date(o.expires_at) <= new Date()) return { error: "Pesanan sudah tidak bisa dibayar. Buat pesanan baru." };
  const { createMutasikuQr, syncMutasikuOrder } = await import("@/lib/payments/mutasiku-order");
  if (await syncMutasikuOrder(o)) {
    revalidatePath(`/pesanan/${id}`);
    return { message: "Pembayaran sudah diterima." };
  }
  const r = await createMutasikuQr(o);
  if (!r.ok) return { error: r.error };
  revalidatePath(`/pesanan/${id}`);
  return { message: "QR baru siap." };
}
