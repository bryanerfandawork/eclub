import "server-only";
import { getMe } from "./me";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

export type PlanFeature = {
  key: string;
  label: string;
  description: string | null;
  free_limit: number | null;
  plus_limit: number | null;
  unit: string | null;
  enforced: boolean;
  sort: number;
};

export type Role = "member" | "mentor" | "admin" | "super_admin";
export type PlanKey = "free" | "plus";

/** Nilai bawaan bila tabel paket belum dibuat (dipakai juga di mode demo). */
export const DEFAULT_FEATURES: PlanFeature[] = [
  { key: "dreams", label: "Dream Planner", description: "Jumlah mimpi yang bisa direncanakan", free_limit: 1, plus_limit: null, unit: "mimpi", enforced: true, sort: 10 },
  { key: "daily_action", label: "Rencana aksi harian", description: "Jumlah rencana aksi baru per hari (kebiasaan tidak dihitung)", free_limit: 3, plus_limit: null, unit: "rencana/hari", enforced: true, sort: 20 },
  { key: "habits", label: "Kebiasaan harian", description: "Jumlah kebiasaan yang dipantau", free_limit: 2, plus_limit: null, unit: "kebiasaan", enforced: true, sort: 25 },
  { key: "my_life", label: "My Life", description: "Definisi sukses, nilai, visi, dan dokumen hidup", free_limit: null, plus_limit: null, unit: null, enforced: true, sort: 30 },
  { key: "disc_test", label: "Tes Gaya Diri", description: "Tes gaya perilaku: grafik diri alami & di lingkungan, kekuatan, dan cara berkomunikasi", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 44 },
  { key: "disc_report", label: "Laporan lengkap Gaya Diri", description: "Interpretasi mendalam, rekomendasi karier & bisnis", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 45 },
  { key: "assessment_attempts", label: "8 Wheel Entrepreneur", description: "Jumlah tes dalam 3 bulan", free_limit: 0, plus_limit: null, unit: "kali / 3 bulan", enforced: true, sort: 50 },
  { key: "ai_messages", label: "AI Companion", description: "Kuota pesan AI per hari", free_limit: 5, plus_limit: 50, unit: "pesan/hari", enforced: true, sort: 60 },
  { key: "finance", label: "Keuangan pribadi & usaha", description: "Dompet pribadi & usaha, laporan harian, ringkasan bulanan, kalkulator HPP", free_limit: null, plus_limit: null, unit: null, enforced: true, sort: 35 },
  { key: "finance_reports", label: "Laporan laba rugi & simpan produk", description: "Laba rugi otomatis, cetak PDF, daftar produk & HPP", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 36 },
  { key: "fin_pockets", label: "Kantong keuangan", description: "Dompet, rekening bank, dan e-wallet (pribadi & usaha). Plus: pindah antar kantong, grafik & ekspor", free_limit: 2, plus_limit: null, unit: "kantong", enforced: true, sort: 31 },
  { key: "fin_books", label: "Usaha tambahan & keuangan keluarga", description: "Gratis: 1 buku usaha. Plus: tambah usaha tanpa batas, keuangan keluarga bersama pasangan, dan ajak staf ikut mencatat (yang diajak boleh akun gratis).", free_limit: 1, plus_limit: null, unit: "buku", enforced: true, sort: 32 },
  { key: "fin_assets", label: "Kekayaan bersih: aset & investasi", description: "Catat emas, deposito, saham, reksa dana, kendaraan, dan aset lain, lengkap dengan harga emas, saham & kripto terkini otomatis.", free_limit: 0, plus_limit: null, unit: "catatan", enforced: true, sort: 34 },
  { key: "fin_debts", label: "Tagihan & piutang", description: "Catat cicilan, pinjaman, kartu kredit/paylater, dan uang yang Anda pinjamkan, lengkap dengan pengingat jatuh tempo.", free_limit: 2, plus_limit: null, unit: "catatan", enforced: true, sort: 35 },
  { key: "fin_fund", label: "Kas bersama / titipan", description: "Buku kas kantor, RT, arisan, iuran, atau infaq jamaah yang bisa dikelola bersama pengurus lain.", free_limit: 0, plus_limit: null, unit: "buku", enforced: true, sort: 33 },
  { key: "fin_smart", label: "Foto nota & AI catat pintar", description: "Foto nota/struk langsung jadi catatan, dan AI membaca kalimat yang rumit. Ketik transaksi biasa (bisa banyak sekaligus) gratis untuk semua.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 33 },
  { key: "income_reco", label: "Rekomendasi Peta Income", description: "Ide active, massive, dan passive income yang dipersonalisasi dari Gaya Diri, minat, dan mimpi", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 37 },
  { key: "team_workspace", label: "Aktivitas", description: "Buat aktivitas (perusahaan, project, kuliah, komunitas, pengajian, dll.), undang orang, bagi tugas & diskusi. Anggota yang diundang boleh akun gratis.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 38 },
  { key: "agenda", label: "Acara & pengingat", description: "Buat acara (rapat, kajian, janji temu) dengan tanggal, jam, pengingat HP, dan undang orang lain. Yang diundang boleh akun gratis: tetap bisa menjawab hadir, diingatkan, dan melihatnya di Hari ini.", free_limit: 0, plus_limit: null, unit: "acara mendatang", enforced: true, sort: 39 },
  { key: "calendar_sync", label: "Sambung Google Calendar", description: "Acara EClub tampil di Google/Apple Calendar, dan acara dari Google Calendar otomatis masuk ke EClub.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 40 },
  { key: "community", label: "Komunitas & event gratis", description: "Circle per fase SEF, event terbuka", free_limit: null, plus_limit: null, unit: null, enforced: true, sort: 85 },
  { key: "mentoring_price", label: "Harga khusus mentoring & event", description: "Potongan harga sesi 1-on-1 dan webinar berbayar", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 86 },
  { key: "affiliate", label: "Program affiliate", description: "Bagi hasil dari setiap teman yang membeli lewat link Anda", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 90 },
  { key: "priority_support", label: "Bantuan prioritas WhatsApp", description: "Tanya langsung ke tim EClub lewat WhatsApp, dijawab lebih dulu", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 92 },
  { key: "premium_articles", label: "Artikel premium", description: "Akses artikel premium", free_limit: 0, plus_limit: null, unit: null, enforced: false, sort: 70 },
  { key: "paid_courses", label: "Course berbayar", description: "Akses course khusus member", free_limit: 0, plus_limit: null, unit: null, enforced: false, sort: 80 },
];

export const getFeatures = cache(async (): Promise<PlanFeature[]> => {
  if (isDemoMode) return DEFAULT_FEATURES;
  const supabase = await createClient();
  const { data, error } = await supabase.from("plan_features").select("*").order("sort");
  return error || !data?.length ? DEFAULT_FEATURES : (data as PlanFeature[]);
});

export const getSettings = cache(async (): Promise<Record<string, unknown>> => {
  const defaults = { plus_price_monthly: 158000, plus_price_yearly: 1380000, upgrade_contact: "", bank_accounts: "", disc_report_price: 49000, payment_mode: "manual", admin_whatsapp: "", qris_image_url: "", coupon_discount: 50, coupon_discount_other: 10, general_coupon_code: "NEWECLUB", business_address: "Yogyakarta", affiliate_rate: 20, affiliate_hold_days: 7, affiliate_months: 12, renewal_days: "7,3,1", wa_daily_max: 40, wa_motivation: true, trial_enabled: true, trial_days: 7, trial_min_age: 7, trial_min_active: 5 };
  if (isDemoMode) return defaults;
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value");
  return { ...defaults, ...Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) };
});

/** Paket & peran pengguna yang sedang login. */
export const getAccount = cache(async (): Promise<{ role: Role; plan: PlanKey; expiresAt: string | null }> => {
  if (isDemoMode) return { role: "super_admin", plan: "free", expiresAt: null };
  const { user, row: data } = await getMe();
  if (!user) return { role: "member", plan: "free", expiresAt: null };
  const expired = data?.plan_expires_at ? new Date(data.plan_expires_at) < new Date() : false;
  return {
    role: (data?.role as Role) ?? "member",
    plan: data?.plan === "plus" && !expired ? "plus" : "free",
    expiresAt: data?.plan_expires_at ?? null,
  };
});

/** Batas fitur untuk pengguna ini. null = tanpa batas. */
export async function getLimit(key: string): Promise<number | null> {
  const [features, account] = await Promise.all([getFeatures(), getAccount()]);
  const f = features.find((x) => x.key === key);
  if (!f || !f.enforced) return null;
  return account.plan === "plus" ? f.plus_limit : f.free_limit;
}

export function isAdmin(role: Role) {
  return role === "admin" || role === "super_admin";
}

/** Fitur yang sedang disembunyikan (AI) tidak ditampilkan di tabel perbandingan. */
export function visibleFeatures(list: PlanFeature[], ai: boolean) {
  return list.filter((f) => ai || (f.key !== "ai_messages" && f.key !== "fin_smart"));
}

/** Info kupon untuk halaman harga: kode umum, potongan Plus & produk lain. */
export function couponInfo(s: Record<string, unknown>) {
  const pct = Math.min(90, Math.max(0, Number(s.coupon_discount ?? 50)));
  const other = Math.min(90, Math.max(0, Number(s.coupon_discount_other ?? 10)));
  const code = String(s.general_coupon_code ?? "NEWECLUB").trim().toUpperCase();
  return { pct, other, code, after: (price: number) => price - Math.floor((price * pct) / 100) };
}

export const UPGRADE_HINT = "Upgrade ke EClub Plus untuk membuka batas ini.";
