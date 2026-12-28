"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { notifyOrderCreated, notifyWelcome } from "@/lib/whatsapp";
import { checkWaCode, sendWaCode, unverifiedWa } from "@/lib/wa-verify";

type Result = { error?: string; message?: string };

async function mine() {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { supabase, uid: user.id } : null;
}

export async function resendWaCode(): Promise<Result> {
  const m = await mine();
  if (!m) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const wa = await unverifiedWa(m.supabase, m.uid);
  if (!wa) return { message: "Nomor Anda sudah dicek ✓" };
  const r = await sendWaCode(m.uid, wa);
  if (r === "sent") return { message: "Kode dikirim. Biasanya masuk dalam 1 menit." };
  if (r === "wait") return { error: "Tunggu 1 menit sebelum meminta kode lagi." };
  if (r === "limit") return { error: "Sudah 5 kode hari ini. Coba lagi besok atau hubungi admin." };
  return { error: "Kode belum terkirim. Pastikan nomornya aktif di WhatsApp, lalu coba lagi." };
}

export async function confirmWaCode(code: string, orderId?: string): Promise<Result> {
  const m = await mine();
  if (!m) return { error: "Sesi berakhir. Silakan masuk lagi." };
  if (!/^\d{4}$/.test(code)) return { error: "Isi 4 angka." };
  const wa = await unverifiedWa(m.supabase, m.uid);
  if (!wa) return { message: "ok" };
  const r = await checkWaCode(m.uid, code);
  if (r === "salah") return { error: "Kodenya belum cocok. Coba lagi." };
  if (r !== "ok") return { error: "Kode sudah tidak berlaku. Tekan Kirim ulang kode." };
  await notifyWelcome(m.uid, wa);
  if (orderId) {
    // Hanya pesanan miliknya sendiri (dibatasi RLS).
    const { data: o } = await m.supabase.from("orders").select("id").eq("id", orderId).eq("user_id", m.uid).eq("status", "pending").maybeSingle();
    if (o) await notifyOrderCreated(orderId, false);
  }
  revalidatePath("/profile");
  return { message: "ok" };
}
