import ExcelJS from "exceljs";
import { getAccount, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { FAITHS } from "@/lib/ikhtiar";
import { faithCell, memberFaiths } from "@/lib/member-faith";
import { provinceName, regencyName } from "@/lib/regions";

export const runtime = "nodejs";
export const maxDuration = 60;

type Extra = { id: string; username: string | null; gender: string | null; pro_until: string | null; wa_opt_in: boolean | null; email_opt_out: boolean | null };
type U = { id: string; email: string; full_name: string | null; segment: string | null; role: string; plan: string; plan_expires_at: string | null; created_at: string; last_active: string | null; whatsapp: string | null; province: string | null; regency: string | null; birth_date: string | null; dreams_count: number };

/**
 * Unduh data member (mengikuti pencarian & urutan di halaman) sebagai file Excel: data diri yang diisi member.
 * Isi pribadi (mimpi, diary, keuangan, jawaban tes) sengaja tidak ikut, sesuai Kebijakan Privasi.
 * Kolom Agama hanya untuk Super Admin dan hanya terisi bila membernya mengizinkan (SQL 142).
 */
export async function GET(request: Request) {
  if (isDemoMode) return new Response("Mode demo", { status: 400 });
  const { role } = await getAccount();
  if (!isAdmin(role)) return new Response("Khusus admin", { status: 403 });
  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? "";
  const [sort = "created", dir = "desc"] = (url.searchParams.get("s") ?? "created:desc").split(":");
  const supabase = await createClient();
  const rows: U[] = [];
  for (let off = 0; ; off += 5000) {
    const { data, error } = await supabase.rpc("admin_users", { search: q.trim(), sort, dir, lim: 5000, off });
    if (error) return new Response("Jalankan SQL 018 dulu di Supabase.", { status: 500 });
    rows.push(...((data ?? []) as U[]));
    if (!data || data.length < 5000) break;
  }

  const admin = createAdminClient();
  const extra = new Map<string, Extra>();
  const heard = new Map<string, string>();
  for (let i = 0; admin && i < rows.length; i += 200) {
    const ids = rows.slice(i, i + 200).map((r) => r.id);
    const [p, a] = await Promise.all([
      admin.from("profiles").select("id, username, gender, pro_until, wa_opt_in, email_opt_out").in("id", ids),
      admin.from("user_acquisition").select("user_id, heard_from, first_utm_source").in("user_id", ids),
    ]);
    for (const x of (p.data ?? []) as Extra[]) extra.set(x.id, x);
    for (const x of a.data ?? []) heard.set(x.user_id as string, ((x.heard_from ?? x.first_utm_source) as string | null) ?? "");
  }
  const faiths = role === "super_admin" && admin ? await memberFaiths(admin) : null;
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const age = (b: string) => Number(today.slice(0, 4)) - Number(b.slice(0, 4)) - (today.slice(5) < b.slice(5, 10) ? 1 : 0);

  const wb = new ExcelJS.Workbook();
  wb.creator = "EClub";
  const ws = wb.addWorksheet("Data member", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Nama", key: "name", width: 26 },
    { header: "Email", key: "email", width: 30 },
    { header: "WhatsApp", key: "wa", width: 16 },
    { header: "Paket", key: "plan", width: 9 },
    { header: "Paket sampai", key: "until", width: 13, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Peran", key: "role", width: 12 },
    { header: "Username", key: "username", width: 16 },
    { header: "Jenis kelamin", key: "gender", width: 14 },
    ...(faiths ? [{ header: "Agama", key: "faith", width: 20 }] : []),
    { header: "Tanggal lahir", key: "birth", width: 13, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Usia", key: "age", width: 7 },
    { header: "Provinsi", key: "prov", width: 22 },
    { header: "Kota/Kab.", key: "reg", width: 24 },
    { header: "Daftar", key: "created", width: 17, style: { numFmt: "dd/mm/yyyy hh:mm" } },
    { header: "Terakhir aktif", key: "active", width: 17, style: { numFmt: "dd/mm/yyyy hh:mm" } },
    { header: "Hari tidak aktif", key: "idle", width: 14 },
    { header: "Jumlah impian", key: "dreams", width: 13 },
    { header: "Segmen", key: "segment", width: 16 },
    { header: "Tahu EClub dari", key: "heard", width: 18 },
    { header: "Izin kirim WA", key: "wa_ok", width: 14 },
    { header: "Izin kirim email", key: "mail_ok", width: 15 },
  ];
  // Waktu ditulis dalam WIB (UTC+7) agar sesuai jam Indonesia.
  const wib = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600e3) : null);
  const now = Date.now();
  for (const u of rows) {
    const plus = u.plan === "plus" && (!u.plan_expires_at || new Date(u.plan_expires_at).getTime() > now);
    const x = extra.get(u.id);
    const pro = plus && !!x?.pro_until && new Date(x.pro_until).getTime() > now;
    ws.addRow({
      name: u.full_name ?? "",
      email: u.email,
      wa: u.whatsapp ?? "",
      plan: pro ? "Pro AI" : plus ? "Plus" : "Gratis",
      until: plus && u.plan_expires_at ? wib(u.plan_expires_at) : null,
      role: u.role,
      username: x?.username ?? "",
      gender: x?.gender === "L" ? "Laki-laki" : x?.gender === "P" ? "Perempuan" : "Belum diisi",
      ...(faiths ? { faith: faithCell(faiths.get(u.id), FAITHS) } : {}),
      age: u.birth_date ? age(u.birth_date) : null,
      heard: heard.get(u.id) ?? "",
      wa_ok: x?.wa_opt_in ? "Ya" : "Tidak",
      mail_ok: x ? (x.email_opt_out ? "Tidak" : "Ya") : "",
      birth: u.birth_date ? new Date(u.birth_date + "T00:00:00Z") : null,
      prov: provinceName(u.province) ?? "",
      reg: regencyName(u.regency) ?? "",
      created: wib(u.created_at),
      active: wib(u.last_active),
      idle: u.last_active ? Math.floor((now - new Date(u.last_active).getTime()) / 864e5) : null,
      dreams: Number(u.dreams_count) || 0,
      segment: u.segment ?? "",
    });
  }
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8B2220" } };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };

  const buf = await wb.xlsx.writeBuffer();
  const date = new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="data-member-eclub-${date}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
