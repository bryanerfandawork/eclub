"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAccount, isAdmin } from "@/lib/plans";
import { canShop, getMyShop } from "@/lib/shop-server";
import { pushUsers } from "@/lib/team-notify";
import { sendWa } from "@/lib/whatsapp";
import { cleanLines, periodLabel } from "@/lib/payroll";
import type { FormState } from "./auth";

const DEMO = "Mode demo: belum bisa disimpan.";
const NOT_READY = "Penggajian aktif setelah SQL 099 dijalankan.";
const missing = (m: string) => /does not exist|schema cache|Could not find/i.test(m);
const money = (v: FormDataEntryValue | null) => Math.max(0, Math.min(9_999_999_999, Number(String(v ?? "").replace(/[^\d]/g, "")) || 0));
const clean = (m: string) => (missing(m) ? NOT_READY : m.replace(/^.*?: /, ""));

/** Bisnis yang sedang dibuka + boleh urus gaji: pemilik Plus/admin atau operator berperan "gaji". */
async function payCtx() {
  const ctx = await getMyShop();
  if (!ctx.shop) return null;
  if (ctx.access.owner) {
    const a = await getAccount();
    return a.plan === "plus" || isAdmin(a.role) ? ctx : null;
  }
  return canShop(ctx.access, "gaji") ? ctx : null;
}
const refresh = () => {
  revalidatePath("/bisnis/gaji", "layout");
  for (const p of ["/keuangan", "/keuangan/tagihan", "/keuangan/ringkasan", "/keuangan/laporan", "/keuangan/kekayaan"]) revalidatePath(p);
};

export async function saveStaff(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await payCtx();
  if (!ctx?.shop) return { error: "Penggajian khusus pemilik Plus atau operator gaji." };
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { error: "Isi nama karyawan." };
  const row = { shop_id: ctx.shop.id, owner_id: ctx.shop.owner_id, name, position: String(f.get("position") ?? "").trim().slice(0, 60) || null, base: money(f.get("base")), allowance: money(f.get("allowance")) };
  const id = String(f.get("id") ?? "");
  const supabase = await createClient();
  const res = id ? await supabase.from("payroll_staff").update(row).eq("id", id).select("id").single() : await supabase.from("payroll_staff").insert(row).select("id").single();
  if (res.error) return { error: clean(res.error.message) };
  const username = String(f.get("username") ?? "").trim().replace(/^@/, "").slice(0, 30);
  if (username || id) {
    const { error } = await supabase.rpc("payroll_staff_link", { p_staff: res.data.id, p_username: username });
    if (error) { refresh(); return { error: `Tersimpan, tapi akun belum terhubung: ${clean(error.message)}` }; }
  }
  refresh();
  return { message: id ? "Data karyawan diperbarui ✓" : "Karyawan ditambahkan ✓" };
}

export async function toggleStaff(f: FormData) {
  if (isDemoMode) return;
  const ctx = await payCtx();
  if (!ctx?.shop) return;
  const supabase = await createClient();
  const { error } = await supabase.from("payroll_staff").update({ active: f.get("on") === "1" }).eq("id", String(f.get("id") ?? "")).eq("shop_id", ctx.shop.id);
  refresh();
  if (error) redirect("/bisnis/gaji?pesan=" + encodeURIComponent(clean(error.message)));
}

/** Mulai gaji satu bulan: slip dibuat dari gaji pokok + tunjangan setiap karyawan aktif (semua bisa diubah). */
export async function startRun(f: FormData) {
  if (isDemoMode) return;
  const ctx = await payCtx();
  if (!ctx?.shop) return;
  const period = String(f.get("period") ?? "");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return;
  const supabase = await createClient();
  const { data: ex } = await supabase.from("payroll_runs").select("id").eq("shop_id", ctx.shop.id).eq("period", period).maybeSingle();
  if (!ex) {
    const { data: run, error } = await supabase.from("payroll_runs").insert({ shop_id: ctx.shop.id, owner_id: ctx.shop.owner_id, period }).select("id").single();
    if (error) redirect("/bisnis/gaji?pesan=" + encodeURIComponent(clean(error.message)));
    const { data: staff } = await supabase.from("payroll_staff").select("*").eq("shop_id", ctx.shop.id).eq("active", true);
    const rows = (staff ?? []).map((s) => ({
      run_id: run.id,
      shop_id: ctx.shop!.id,
      owner_id: ctx.shop!.owner_id,
      staff_id: s.id,
      user_id: s.user_id,
      name: s.name,
      position: s.position,
      lines: [
        ...(Number(s.base) > 0 ? [{ kind: "earn", label: "Gaji pokok", amount: Number(s.base) }] : []),
        ...(Number(s.allowance) > 0 ? [{ kind: "earn", label: "Tunjangan", amount: Number(s.allowance) }] : []),
      ],
    }));
    if (rows.length) await supabase.from("payroll_slips").insert(rows);
  }
  refresh();
  redirect(`/bisnis/gaji/${period}`);
}

export async function saveSlip(input: { id: string; lines: unknown; note?: string }): Promise<{ error?: string; ok?: boolean }> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await payCtx();
  if (!ctx?.shop) return { error: "Tidak punya akses." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("payroll_slips")
    .update({ lines: cleanLines(input.lines), note: String(input.note ?? "").trim().slice(0, 300) || null })
    .eq("id", input.id)
    .eq("shop_id", ctx.shop.id);
  if (error) return { error: clean(error.message) };
  refresh();
  return { ok: true };
}

/** Tanggal gajian: dipakai pengingat bertahap (SQL 132). */
export async function setRunDue(f: FormData) {
  if (isDemoMode) return;
  const ctx = await payCtx();
  if (!ctx?.shop) return;
  const due = String(f.get("due") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.from("payroll_runs").update({ due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null }).eq("id", String(f.get("id") ?? "")).eq("shop_id", ctx.shop.id).eq("status", "draft").select("period").maybeSingle();
  refresh();
  if (data?.period) redirect(`/bisnis/gaji/${data.period}?pesan=` + encodeURIComponent("Tanggal gajian tersimpan"));
  if (error) redirect("/bisnis/gaji?pesan=" + encodeURIComponent(clean(error.message)));
}

export async function deleteRun(f: FormData) {
  if (isDemoMode) return;
  const ctx = await payCtx();
  if (!ctx?.shop) return;
  const supabase = await createClient();
  await supabase.from("payroll_runs").delete().eq("id", String(f.get("id") ?? "")).eq("shop_id", ctx.shop.id).eq("status", "draft");
  refresh();
  redirect("/bisnis/gaji?pesan=" + encodeURIComponent("Draf gaji dihapus"));
}

/** Bayar: hanya pemilik. Uang keluar tercatat, slip terbit, karyawan diberi tahu (lonceng + HP + WA tanpa nominal). */
export async function payRun(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await getMyShop();
  if (!ctx.shop || !ctx.access.owner) return { error: "Hanya pemilik bisnis yang bisa membayar gaji." };
  const runId = String(f.get("id") ?? "");
  const pocket = String(f.get("pocket_id") ?? "");
  const date = String(f.get("tx_date") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("payroll_pay", { p_run: runId, p_pocket: /^[0-9a-f-]{36}$/.test(pocket) ? pocket : null, p_date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null });
  if (error) return { error: clean(error.message) };
  const users = ((data ?? []) as string[]).filter(Boolean);
  const { data: run } = await supabase.from("payroll_runs").select("period").eq("id", runId).maybeSingle();
  const title = `Slip gaji ${periodLabel(String(run?.period ?? ""))} sudah terbit`;
  const body = `Dari ${ctx.shop.name}. Terima kasih atas kerja kerasnya!`;
  pushUsers(users, title, body, "/profile/slip-gaji", `gaji-${runId}`);
  const shopName = ctx.shop.name;
  after(async () => {
    const admin = createAdminClient();
    if (!admin || !users.length) return;
    const { data: p } = await admin.from("profiles").select("whatsapp").in("id", users);
    for (const r of p ?? []) if (r.whatsapp) await sendWa(String(r.whatsapp), `${title} dari ${shopName}. Lihat & unduh slipnya di https://www.eclub.co.id/profile/slip-gaji`).catch(() => false);
  });
  for (const p of ["/keuangan", "/keuangan/kantong", "/dashboard"]) revalidatePath(p);
  refresh();
  return { message: users.length ? `Gaji dibayar ✓ ${users.length} karyawan sudah diberi tahu.` : "Gaji dibayar ✓" };
}
