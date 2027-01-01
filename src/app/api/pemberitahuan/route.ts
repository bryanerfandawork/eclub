import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { noticeKey } from "@/lib/team";

export const dynamic = "force-dynamic";

/**
 * Cocokkan lonceng dengan keadaan pekerjaannya (SQL 171, notif_refresh) lalu kirim angka terbarunya.
 * Dipanggil components/notice-sync.tsx. Route biasa, bukan server action, supaya tidak menahan perpindahan halaman.
 */
export async function POST(req: Request) {
  if (isDemoMode) return NextResponse.json({ unread: null });
  const body = (await req.json().catch(() => null)) as { path?: unknown } | null;
  const path = typeof body?.path === "string" ? body.path.slice(0, 200) : null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("notif_refresh", { p_path: path });
  // SQL 171 belum dijalankan atau sesi habis: biarkan angka yang ada.
  if (error) return NextResponse.json({ unread: null });
  const { data, error: e2 } = await supabase.from("notifications").select("title, url").is("read_at", null).limit(1000);
  return NextResponse.json({ unread: e2 ? null : new Set((data ?? []).map(noticeKey)).size }, { headers: { "Cache-Control": "no-store" } });
}
