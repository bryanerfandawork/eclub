import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { getLimit } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PART_KEYS, freqDays, type BackupFreq } from "@/lib/backup-spec";

export const dynamic = "force-dynamic";

const FREQS: BackupFreq[] = ["off", "daily", "weekly", "monthly", "custom"];

/** Simpan pilihan backup & jadwal auto backup (SQL 108). Auto backup khusus Plus/Pro AI (Admin > Paket: backup_auto). */
export async function POST(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { parts?: unknown; freq?: unknown; customDays?: unknown; hour?: unknown; disconnect?: boolean };
  const db = await createClient();
  if (b.disconnect) {
    await createAdminClient()?.from("backup_tokens").delete().eq("user_id", user.id);
    await db.from("backup_settings").upsert({ user_id: user.id, freq: "off", next_at: null, updated_at: new Date().toISOString() });
    return NextResponse.json({ ok: true });
  }
  const parts = Array.isArray(b.parts) ? b.parts.filter((p): p is string => typeof p === "string" && (PART_KEYS as string[]).includes(p)) : null;
  let freq: BackupFreq = FREQS.includes(b.freq as BackupFreq) ? (b.freq as BackupFreq) : "off";
  if (freq !== "off" && (await getLimit("backup_auto")) === 0) freq = "off";
  const customDays = Math.min(90, Math.max(1, Math.round(Number(b.customDays) || 3)));
  const hour = Math.min(5, Math.max(1, Math.round(Number(b.hour) || 2)));
  const days = freqDays(freq, customDays);
  const { data: cur } = await db.from("backup_settings").select("last_at").eq("user_id", user.id).maybeSingle();
  const base = cur?.last_at ? new Date(cur.last_at as string).getTime() : Date.now() - (days ?? 0) * 86400_000;
  const next = days ? new Date(Math.max(Date.now(), base + days * 86400_000)) : null;
  const { error } = await db.from("backup_settings").upsert({ user_id: user.id, ...(parts?.length ? { parts } : {}), freq, custom_days: customDays, auto_hour: hour, next_at: next?.toISOString() ?? null, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: /backup_settings/.test(error.message) ? "Jalankan SQL 108 dulu." : "Gagal menyimpan." }, { status: 500 });
  return NextResponse.json({ ok: true, freq, next: next?.toISOString() ?? null });
}
