import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { runDueBackups, runRetention } from "@/lib/backup-auto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Dipanggil jadwal database (SQL 108, pg_cron) setiap 20 menit pukul 01.00-05.40 WIB, saat aplikasi sepi.
 * 1. Auto backup member Plus/Pro AI yang sudah waktunya (beberapa orang per panggilan).
 * 2. Pengingat langganan, pengingat & pembersihan data lama, akun tidak aktif (sisa waktu).
 */
export async function GET(request: Request) {
  const started = Date.now();
  const until = started + 55_000;
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ok: false }, { status: 500 });
  const secret = process.env.CRON_SECRET;
  const bearer = !!secret && request.headers.get("authorization") === `Bearer ${secret}`;
  if (!bearer) {
    const token = request.headers.get("x-cron-token") ?? "";
    const { data } = await admin.from("push_secrets").select("value").eq("key", "cron_token").maybeSingle();
    if (!data?.value || token !== data.value) return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { data: rows } = await admin.from("app_settings").select("key, value");
  const settings = Object.fromEntries((rows ?? []).map((r) => [r.key as string, r.value as unknown]));
  const backups = await runDueBackups(admin, settings, until).catch((e) => {
    console.error("[cron backup]", e);
    return { done: 0, failed: 0 };
  });
  const retention = await runRetention(admin, settings, until).catch((e) => {
    console.error("[cron retensi]", e);
    return null;
  });
  return NextResponse.json({ ok: true, backups, retention, ms: Date.now() - started });
}
