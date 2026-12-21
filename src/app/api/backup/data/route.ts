import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { collectBackup, collectNames } from "@/lib/backup-collect";
import { PART_KEYS, tableSpec, type BackupPartKey } from "@/lib/backup-spec";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Backup manual (SQL 108): HP meminta data satu tabel sekali panggil (respons tetap kecil),
 * dengan login member sendiri, jadi RLS ikut menjaga. Excel disusun di HP, bukan di server.
 * GET ?parts=mimpi,keuangan&table=dreams
 */
export async function GET(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const parts = (sp.get("parts") ?? "").split(",").filter((p): p is BackupPartKey => (PART_KEYS as string[]).includes(p));
  const table = sp.get("table") ?? "";
  if (!parts.length || !tableSpec(table)) return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  const db = await createClient();
  const r = await collectBackup(db, user.id, parts, table);
  return NextResponse.json({ rows: r.tables[table] ?? [], error: r.errors[table] ?? null }, { headers: { "Cache-Control": "no-store" } });
}

/** Nama orang yang disebut di data (untuk Excel). POST { ids: [...] } */
export async function POST(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string").slice(0, 5000) : [];
  // Profil orang lain hanya terbaca lewat server; yang diberikan hanya nama & username.
  const db = createAdminClient() ?? (await createClient());
  return NextResponse.json({ names: await collectNames(db, ids) });
}
