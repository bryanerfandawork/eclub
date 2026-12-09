import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured, esc, layout, sendEmail } from "@/lib/email";
import { lastWeekYmd, loadAcqReport, summarize, toCsv, weekRange } from "@/lib/acquisition-report";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Vercel Cron, Senin ±04.00 WIB (Minggu 21.00 UTC): kirim CSV sumber pendaftar & upgrade minggu lalu
 * ke email semua Super Admin. Tanpa nama/email/HP pendaftar. Butuh SQL 060 + RESEND_API_KEY.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin || !emailConfigured()) return NextResponse.json({ ok: false, error: "not configured" }, { status: 500 });
  const r = weekRange(lastWeekYmd());
  const { rows, error } = await loadAcqReport(admin, r.from, r.to);
  if (error) return NextResponse.json({ ok: false, error }, { status: 500 });

  const { data: supers } = await admin.from("profiles").select("id").eq("role", "super_admin");
  const emails: string[] = [];
  for (const s of supers ?? []) {
    const { data } = await admin.auth.admin.getUserById(s.id as string);
    if (data.user?.email) emails.push(data.user.email);
  }
  const signups = rows.filter((x) => x.row_type === "daftar").length;
  const upgrades = rows.filter((x) => x.paid_at && x.paid_at >= r.from && x.paid_at < r.to).length;
  const top = summarize(rows)
    .slice(0, 8)
    .map(([k, v]) => `<li>${esc(k)}: ${v.signups} daftar, ${v.upgrades} upgrade</li>`)
    .join("");
  const html = layout(
    `Sumber pendaftar ${r.start} s.d. ${r.end}`,
    `${signups} pendaftar, ${upgrades} upgrade minggu lalu`,
    `<p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#4a3a35;">Minggu lalu: <b>${signups}</b> pendaftar baru dan <b>${upgrades}</b> upgrade lunas. File CSV lengkap terlampir (tanpa nama, email, atau nomor HP). Bisa dibuka di Google Sheets: File → Impor → Upload.</p><ul style="font-size:14px;line-height:1.7;color:#4a3a35;">${top || "<li>Belum ada data.</li>"}</ul>`,
    { href: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id"}/admin/sumber?w=${r.start}`, label: "Buka Admin > Sumber" },
  );
  const content = Buffer.from(toCsv(rows), "utf8").toString("base64");
  let sent = 0;
  for (const to of emails) {
    if (await sendEmail(to, `EClub · Sumber pendaftar ${r.start} s.d. ${r.end}`, html, [{ filename: `eclub-sumber-${r.start}_${r.end}.csv`, content }])) sent++;
  }
  return NextResponse.json({ ok: true, rows: rows.length, sent });
}
