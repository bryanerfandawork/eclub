"use server";

import { revalidatePath } from "next/cache";
import { AI_CREDIT_COST, CREDIT_PACKS } from "@/lib/ai-actions";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

const DEMO_MSG = "Mode demo: perubahan admin tidak disimpan.";

function limitValue(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  if (s === "" || s === "∞") return null;
  const n = Math.floor(Number(s));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function setUserPlan(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const choice = String(formData.get("plan"));
  if (!["free", "plus", "pro"].includes(choice)) return { error: "Paket tidak valid." };
  // Pro AI = Plus + masa aktif AI (SQL 046).
  const plan = choice === "free" ? "free" : "plus";
  const months = Number(formData.get("months") ?? 0);
  const expires = plan === "plus" && months > 0 ? new Date(Date.now() + months * 30.44 * 86_400_000).toISOString() : null;
  const supabase = await createClient();
  const target = String(formData.get("id"));
  const { error } = await supabase.rpc("admin_set_plan", { target, new_plan: plan, expires });
  if (error) return { error: "Gagal: " + error.message };
  const pro = await supabase.rpc("admin_set_pro", { target, until: choice === "pro" ? (expires ?? "2099-12-31T00:00:00Z") : null });
  if (pro.error && choice === "pro") return { error: "Plus diberikan, tapi Pro AI gagal: jalankan SQL 046 dulu." };
  revalidatePath("/admin", "layout");
  return { message: choice === "pro" ? "Paket Pro AI diberikan." : plan === "plus" ? "Paket Plus diberikan." : "Paket diubah ke Gratis." };
}

export async function setUserRole(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const role = String(formData.get("role"));
  if (!["member", "mentor", "admin", "super_admin"].includes(role)) return { error: "Peran tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_role", { target: String(formData.get("id")), new_role: role });
  if (error) return { error: "Gagal: " + error.message };
  revalidatePath("/admin", "layout");
  return { message: "Peran diperbarui." };
}

/** Hapus akun beserta seluruh datanya. Khusus super admin; tidak bisa menghapus diri sendiri atau super admin lain. */
export async function adminDeleteUser(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const { getAccount } = await import("@/lib/plans");
  const { createAdminClient } = await import("@/lib/supabase/admin");
  if ((await getAccount()).role !== "super_admin") return { error: "Khusus super admin." };
  const id = String(formData.get("id") ?? "");
  const confirm = String(formData.get("confirm") ?? "").trim().toLowerCase();
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!admin) return { error: "SUPABASE_SERVICE_ROLE_KEY belum diisi di Vercel." };
  const {
    data: { user: me },
  } = await supabase.auth.getUser();
  if (!me || me.id === id) return { error: "Tidak bisa menghapus akun Anda sendiri." };
  const { data: target } = await admin.auth.admin.getUserById(id);
  if (!target?.user) return { error: "Akun tidak ditemukan." };
  if (confirm !== (target.user.email ?? "").toLowerCase()) return { error: "Ketik email akun dengan benar untuk konfirmasi." };
  const { data: prof } = await admin.from("profiles").select("role").eq("id", id).maybeSingle();
  if (prof?.role === "super_admin") return { error: "Super admin lain tidak bisa dihapus. Ubah dulu perannya." };
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return { error: "Gagal menghapus: " + error.message };
  revalidatePath("/admin/pengguna");
  return { message: "Akun dihapus." };
}

export async function saveFeatures(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const supabase = await createClient();
  const keys = formData.getAll("key").map(String);
  for (const key of keys) {
    const { error } = await supabase.rpc("admin_update_feature", {
      fkey: key,
      new_free: limitValue(formData.get(`free_${key}`)),
      new_plus: limitValue(formData.get(`plus_${key}`)),
      new_label: String(formData.get(`label_${key}`) ?? ""),
      new_description: String(formData.get(`desc_${key}`) ?? "") || null,
    });
    if (error) return { error: "Gagal menyimpan " + key + ": " + error.message };
    // Kolom Pro AI (SQL 046). Sebelum SQL dijalankan, abaikan.
    if (formData.has(`pro_${key}`)) await supabase.rpc("admin_update_feature_pro", { fkey: key, new_pro: limitValue(formData.get(`pro_${key}`)) });
  }
  const settings: [string, unknown][] = [
    ["plus_price_monthly", Number(String(formData.get("plus_price_monthly") ?? "").replace(/[^\d]/g, "")) || 0],
    ["plus_price_yearly", Number(String(formData.get("plus_price_yearly") ?? "").replace(/[^\d]/g, "")) || 0],
    ["pro_price_monthly", Number(String(formData.get("pro_price_monthly") ?? "").replace(/[^\d]/g, "")) || 298000],
    ["pro_price_yearly", Number(String(formData.get("pro_price_yearly") ?? "").replace(/[^\d]/g, "")) || 2780000],
    ...aiCreditSettings(formData),
    ["upgrade_contact", String(formData.get("upgrade_contact") ?? "").trim().slice(0, 200)],
    ["disc_report_price", Number(String(formData.get("disc_report_price") ?? "").replace(/[^\d]/g, "")) || 49000],
    ["affiliate_rate", Math.min(50, Math.max(0, Number(String(formData.get("affiliate_rate") ?? "").replace(/[^\d]/g, "")) || 20))],
    ["coupon_discount", Math.min(90, Math.max(0, Number(String(formData.get("coupon_discount") ?? "").replace(/[^\d]/g, "")) || 0))],
    ["coupon_discount_other", Math.min(90, Math.max(0, Number(String(formData.get("coupon_discount_other") ?? "").replace(/[^\d]/g, "")) || 0))],
    ["general_coupon_code", String(formData.get("general_coupon_code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16)],
    ["affiliate_hold_days", Math.min(60, Math.max(0, Number(String(formData.get("affiliate_hold_days") ?? "").replace(/[^\d]/g, "")) || 7))],
    ["affiliate_months", Math.min(120, Math.max(1, Number(String(formData.get("affiliate_months") ?? "").replace(/[^\d]/g, "")) || 12))],
    ["affiliate_rate_l2", Math.min(20, Math.max(0, Number(String(formData.get("affiliate_rate_l2") ?? "5").replace(/[^\d]/g, "")) || 0))],
    ["affiliate_rate_l3", Math.min(20, Math.max(0, Number(String(formData.get("affiliate_rate_l3") ?? "2").replace(/[^\d]/g, "")) || 0))],
    ["affiliate_lock_days", Math.min(365, Math.max(1, Number(String(formData.get("affiliate_lock_days") ?? "").replace(/[^\d]/g, "")) || 60))],
    ["renewal_days", String(formData.get("renewal_days") ?? "7,3,1").replace(/[^\d,]/g, "").slice(0, 30) || "7,3,1"],
    ["team_max_monthly", Math.min(500, Math.max(1, Number(String(formData.get("team_max_monthly") ?? "").replace(/[^\d]/g, "")) || 5))],
    ["team_max_free", Math.min(500, Math.max(1, Number(String(formData.get("team_max_free") ?? "").replace(/[^\d]/g, "")) || 1))],
    ["team_max_yearly", Math.min(500, Math.max(1, Number(String(formData.get("team_max_yearly") ?? "").replace(/[^\d]/g, "")) || 15))],
    ["wa_daily_max", Math.min(70, Math.max(1, Number(String(formData.get("wa_daily_max") ?? "").replace(/[^\d]/g, "")) || 40))],
    ["birthday_promo", String(formData.get("birthday_promo") ?? "").trim().slice(0, 300)],
    ["birthday_discount", Math.min(90, Math.max(0, Number(String(formData.get("birthday_discount") ?? "").replace(/[^\d]/g, "")) || 0))],
    ["birthday_days", Math.min(14, Math.max(1, Number(String(formData.get("birthday_days") ?? "").replace(/[^\d]/g, "")) || 3))],
    ["payment_mode", ["auto", "mutasiku"].includes(String(formData.get("payment_mode"))) ? String(formData.get("payment_mode")) : "manual"],
    ["pay_manual_fallback", formData.get("pay_manual_fallback") === "true"],
    ["wa_inbox", formData.get("wa_inbox") === "true"],
    ["release_notes_public", formData.get("release_notes_public") === "true"],
    ["wa_morning", formData.get("wa_morning") !== "false"],
    ["wa_morning_hour", Math.min(10, Math.max(4, Number(String(formData.get("wa_morning_hour") ?? "").replace(/[^\d]/g, "")) || 6))],
    ["community_wa_url", (() => { const v = String(formData.get("community_wa_url") ?? "").trim(); return /^https:\/\//.test(v) ? v.slice(0, 300) : ""; })()],
    ["google_drive_client_id", (() => { const v = String(formData.get("google_drive_client_id") ?? "").trim(); return /^[\w.-]+\.apps\.googleusercontent\.com$/.test(v) ? v.slice(0, 200) : ""; })()],
    ["google_api_key", (() => { const v = String(formData.get("google_api_key") ?? "").trim(); return /^AIza[\w-]{30,}$/.test(v) ? v.slice(0, 80) : ""; })()],
    ["admin_whatsapp", String(formData.get("admin_whatsapp") ?? "").replace(/[^\d+]/g, "").slice(0, 20)],
    ["qris_image_url", (() => { const v = String(formData.get("qris_image_url") ?? "").trim(); return /^(https:\/\/|\/)/.test(v) ? v.slice(0, 500) : ""; })()],
    ["bank_accounts", String(formData.get("bank_accounts") ?? "").trim().slice(0, 1000)],
    ["trial_enabled", formData.get("trial_enabled") !== "false"],
    ["trial_days", Math.min(60, Math.max(1, Number(String(formData.get("trial_days") ?? "").replace(/[^\d]/g, "")) || 7))],
    ["trial_min_age", Math.min(365, Math.max(0, Number(String(formData.get("trial_min_age") ?? "").replace(/[^\d]/g, "") || 7)))],
    ["trial_min_active", Math.min(365, Math.max(0, Number(String(formData.get("trial_min_active") ?? "").replace(/[^\d]/g, "") || 5)))],
    ["retention_enabled", formData.get("retention_enabled") === "true"],
    ["retention_months", Math.min(36, Math.max(3, Number(String(formData.get("retention_months") ?? "").replace(/[^\d]/g, "")) || 6))],
    ["retention_grace_days", Math.min(90, Math.max(30, Number(String(formData.get("retention_grace_days") ?? "").replace(/[^\d]/g, "")) || 30))],
    ["account_delete_enabled", formData.get("account_delete_enabled") === "true"],
    ["account_inactive_months", Math.min(60, Math.max(6, Number(String(formData.get("account_inactive_months") ?? "").replace(/[^\d]/g, "")) || 12))],
    ["notify_days", String(formData.get("notify_days") ?? "30,7,1").replace(/[^\d,]/g, "").slice(0, 30) || "30,7,1"],
    ["notify_email", formData.get("notify_email") !== "false"],
    ["notify_wa", formData.get("notify_wa") !== "false"],
    ["notify_push", formData.get("notify_push") !== "false"],
    ...promoSettings(formData),
  ];
  for (const [skey, svalue] of settings) {
    const { error } = await supabase.rpc("admin_set_setting", { skey, svalue });
    if (error) return { error: "Gagal menyimpan pengaturan: " + error.message };
  }
  revalidatePath("/", "layout");
  return { message: "Pengaturan tersimpan." };
}

function promoSettings(fd: FormData): [string, unknown][] {
  const mode = ["date", "quota"].includes(String(fd.get("promo_mode"))) ? String(fd.get("promo_mode")) : "none";
  const day = (v: FormDataEntryValue | null) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : "");
  const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const out: [string, unknown][] = [
    ["promo_mode", mode],
    ["promo_note", String(fd.get("promo_note") ?? "").trim().slice(0, 200)],
  ];
  if (mode !== "none") out.push(["promo_label", String(fd.get("promo_label") ?? "").trim().slice(0, 40)]);
  if (mode === "date") out.push(["promo_end", day(fd.get("promo_end"))]);
  if (mode === "quota") {
    out.push(["promo_quota", Math.min(100000, Math.max(0, Number(String(fd.get("promo_quota") ?? "").replace(/[^\d]/g, "")) || 0))]);
    out.push(["promo_start", day(fd.get("promo_start")) || today]);
  }
  return out;
}

/** Unggah gambar QRIS ke Supabase Storage (bucket "assets") lalu simpan tautannya di pengaturan. */
export async function uploadQris(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const file = formData.get("qris");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file gambar QRIS dulu." };
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return { error: "Format harus PNG, JPG, atau WEBP." };
  if (file.size > 2_000_000) return { error: "Ukuran gambar maksimal 2 MB." };
  const supabase = await createClient();
  const path = `qris-${Date.now()}.${file.type.split("/")[1].replace("jpeg", "jpg")}`;
  const { error } = await supabase.storage.from("assets").upload(path, file, { contentType: file.type, upsert: true });
  if (error) return { error: "Gagal mengunggah: " + error.message + ". Pastikan SQL tahap 11 sudah dijalankan." };
  const { data } = supabase.storage.from("assets").getPublicUrl(path);
  const { error: e2 } = await supabase.rpc("admin_set_setting", { skey: "qris_image_url", svalue: data.publicUrl });
  if (e2) return { error: "Gagal menyimpan: " + e2.message };
  revalidatePath("/", "layout");
  return { message: "QRIS tersimpan dan tampil di halaman pembayaran." };
}

/** Kirim pesan uji WhatsApp ke nomor admin untuk memastikan Fonnte tersambung. */
export async function testWhatsapp(): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const { sendWa, normalizeWa, waConfigured } = await import("@/lib/whatsapp");
  if (!waConfigured()) return { error: "FONNTE_TOKEN belum diisi di Vercel (lalu Redeploy)." };
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("value").eq("key", "admin_whatsapp").maybeSingle();
  const wa = normalizeWa(String((data?.value as string) ?? ""));
  if (!wa) return { error: "Isi dulu No. WhatsApp admin di bawah, lalu simpan." };
  const ok = await sendWa(wa, "✅ Tes dari EClub: WhatsApp (Fonnte) sudah tersambung dengan benar.");
  return ok ? { message: "Pesan uji terkirim. Cek WhatsApp admin." } : { error: "Gagal mengirim. Periksa token Fonnte dan pastikan perangkat WA di Fonnte berstatus Connected." };
}

export async function adminSavePushSettings(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: perubahan belum bisa disimpan." };
  const supabase = await createClient();
  const pairs: [string, unknown][] = [
    ["push_morning", formData.get("push_morning") === "on"],
    ["push_morning_title", String(formData.get("push_morning_title") ?? "").trim().slice(0, 60) || "Selamat pagi dari EClub ☀️"],
  ];
  for (const [skey, svalue] of pairs) {
    const { error } = await supabase.rpc("admin_set_setting", { skey, svalue });
    if (error) return { error: "Gagal menyimpan: " + error.message };
  }
  revalidatePath("/admin/notifikasi");
  return { message: "Pengaturan notifikasi pagi tersimpan." };
}

const BRAND_KEYS = { light: "logo_url", dark: "logo_dark_url", icon: "icon_url" } as const;

/** Unggah logo: "light" (untuk latar terang), "dark" (untuk latar marun/gelap), "icon" (persegi, untuk ikon HP & favicon). */
export async function uploadBrandAsset(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const kind = String(formData.get("kind")) as keyof typeof BRAND_KEYS;
  const key = BRAND_KEYS[kind];
  if (!key) return { error: "Jenis logo tidak dikenal." };
  if (formData.get("reset") === "1") {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_set_setting", { skey: key, svalue: "" });
    if (error) return { error: "Gagal: " + error.message };
    revalidatePath("/", "layout");
    return { message: "Kembali ke logo bawaan." };
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file gambar dulu." };
  const types: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };
  if (!types[file.type] || (kind === "icon" && file.type === "image/svg+xml")) return { error: kind === "icon" ? "Ikon harus PNG/JPG/WEBP persegi (disarankan 512×512 px)." : "Format harus PNG, JPG, WEBP, atau SVG." };
  if (file.size > 1_000_000) return { error: "Ukuran maksimal 1 MB." };
  const supabase = await createClient();
  const path = `brand/${kind}-${Date.now()}.${types[file.type]}`;
  const { error } = await supabase.storage.from("assets").upload(path, file, { contentType: file.type, upsert: true, cacheControl: "31536000" });
  if (error) return { error: "Gagal mengunggah: " + error.message };
  const { data } = supabase.storage.from("assets").getPublicUrl(path);
  const { error: e2 } = await supabase.rpc("admin_set_setting", { skey: key, svalue: data.publicUrl });
  if (e2) return { error: "Gagal menyimpan: " + e2.message };
  revalidatePath("/", "layout");
  return { message: "Logo tersimpan dan langsung dipakai di seluruh aplikasi." };
}

export async function adminSaveNudgeSettings(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const supabase = await createClient();
  for (const skey of ["push_evening", "push_winback"]) {
    const { error } = await supabase.rpc("admin_set_setting", { skey, svalue: formData.get(skey) === "on" });
    if (error) return { error: "Gagal menyimpan: " + error.message };
  }
  revalidatePath("/admin/notifikasi");
  return { message: "Pengaturan notifikasi malam tersimpan." };
}

/** Admin > Pengaturan: isi asisten harian & keuangan (kantong contoh, ide pekerjaan/kebiasaan, sorotan landing page). */
export async function adminSaveAssistant(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const supabase = await createClient();
  const text = (k: string, max: number) => String(formData.get(k) ?? "").replace(/\r/g, "").trim().slice(0, max);
  const settings: [string, unknown][] = [
    ["pocket_teaser", formData.getAll("pocket_teaser").map(String).filter((k) => /^[a-z0-9]{2,20}$/.test(k)).join(",")],
    ["work_ideas", text("work_ideas", 1500)],
    ["habit_ideas", text("habit_ideas", 1500)],
    ["landing_highlights", text("landing_highlights", 3000)],
    // Cadangan harga emas Antam bila situs Logam Mulia tidak bisa dibaca otomatis.
    ["gold_antam_buy", Number(String(formData.get("gold_antam_buy") ?? "").replace(/[^\d]/g, "")) || 0],
    ["gold_antam_buyback", Number(String(formData.get("gold_antam_buyback") ?? "").replace(/[^\d]/g, "")) || 0],
    ["gold_antam_date", new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })],
  ];
  for (const [skey, svalue] of settings) {
    const { error } = await supabase.rpc("admin_set_setting", { skey, svalue });
    if (error) return { error: "Gagal menyimpan: " + error.message };
  }
  revalidatePath("/", "layout");
  return { message: "Tersimpan. Perubahan langsung tampil di aplikasi dan halaman depan." };
}

/** Admin > Pengaturan: kepribadian Asisten Pro AI. Kosong / "reset" = kembali ke teks bawaan. */
export async function adminSaveAiPersona(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const supabase = await createClient();
  const reset = formData.get("reset") === "1";
  const svalue = reset ? "" : String(formData.get("ai_persona") ?? "").replace(/\r/g, "").trim().slice(0, 4000);
  const { error } = await supabase.rpc("admin_set_setting", { skey: "ai_persona", svalue });
  if (error) return { error: "Gagal menyimpan: " + error.message };
  revalidatePath("/admin/paket");
  return { message: reset ? "Kembali ke kepribadian bawaan. Muat ulang halaman untuk melihatnya." : "Tersimpan. Percakapan berikutnya langsung memakai kepribadian ini." };
}

/** Admin > Paket: kuota kredit bulanan Pro AI & paket Kredit AI tambahan. */
function aiCreditSettings(fd: FormData): [string, unknown][] {
  if (!fd.has("ai_monthly_credits")) return [];
  const n = (k: string) => {
    const raw = String(fd.get(k) ?? "").replace(/[^\d]/g, "");
    return raw === "" ? null : Math.min(100_000_000, Number(raw));
  };
  const out: [string, unknown][] = [["ai_monthly_credits", n("ai_monthly_credits") ?? ""]];
  if (fd.has("wa_credit_cost")) out.push(["wa_credit_cost", n("wa_credit_cost") ?? 0]);
  if (fd.has("ai_rapat_credits")) out.push(["ai_rapat_credits", n("ai_rapat_credits") ?? AI_CREDIT_COST.ai_rapat]);
  for (const p of CREDIT_PACKS) {
    out.push([`ai_credit_${p.key}_qty`, n(`ai_credit_${p.key}_qty`) ?? 0]);
    out.push([`ai_credit_${p.key}_list`, n(`ai_credit_${p.key}_list`) ?? 0]);
    out.push([`ai_credit_${p.key}_price`, n(`ai_credit_${p.key}_price`) ?? 0]);
  }
  return out;
}

/** Cek sambungan Mutasiku: API key benar? akun ShopeePay/merchant terbaca? Bisa juga buat QR uji Rp1.000. */
export async function testMutasiku(_: FormState, formData: FormData): Promise<FormState & { qr?: string; url?: string }> {
  if (isDemoMode) return { error: DEMO_MSG };
  const { getAccount } = await import("@/lib/plans");
  if ((await getAccount()).role !== "super_admin") return { error: "Hanya super admin." };
  const m = await import("@/lib/payments/mutasiku");
  if (!m.mutasikuReady()) return { error: "MUTASIKU_API_KEY belum diisi di Vercel (lalu Redeploy)." };
  const acc = await m.targetAccount();
  if (!acc.ok) return { error: acc.error };
  if (formData.get("mode") !== "qr") return { message: `Tersambung ✓ Uang masuk ke: ${acc.data.label}.` };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
  const r = await m.createPayment({ amount: 1000, orderId: `uji-${Date.now().toString(36)}`, description: "Uji sambungan EClub", redirectUrl: `${site}/admin/paket`, metadata: { eclub_test: "1" } });
  if (!r.ok) return { error: r.error };
  return { message: `QR uji Rp${(r.data.totalAmount ?? 1000).toLocaleString("id-ID")} siap. Bayar, lalu muat ulang halaman ini: "Webhook terakhir" harus berubah.`, qr: r.data.qrisImage ?? undefined, url: r.data.paymentUrl ?? undefined };
}
