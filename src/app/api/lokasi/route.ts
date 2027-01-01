import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Lokasi kerja (SQL 182). GET = mana saja yang meminta lokasi dari saya. POST = cek posisi saya sekarang. */
const NO = { "Cache-Control": "private, no-store" };
const UUID = /^[0-9a-f-]{36}$/;

export async function GET() {
  if (isDemoMode) return NextResponse.json([], { headers: NO });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("work_geo_mine");
  // SQL 182 belum dijalankan: tidak ada aturan lokasi.
  return NextResponse.json(error ? [] : (data ?? []), { headers: NO });
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { kind?: string; id?: string; lat?: number; lng?: number; acc?: number } | null;
  if (!b || !UUID.test(b.id ?? "") || !["ws", "shop"].includes(b.kind ?? "") || ![b.lat, b.lng, b.acc].every((n) => Number.isFinite(n))) return NextResponse.json({ ok: false, error: "Lokasi belum terbaca." }, { status: 400, headers: NO });
  if (isDemoMode) return NextResponse.json({ ok: true }, { headers: NO });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("work_geo_check", { p_ws: b.kind === "ws" ? b.id : null, p_shop: b.kind === "shop" ? b.id : null, p_lat: b.lat, p_lng: b.lng, p_acc: b.acc });
  if (error) return NextResponse.json({ ok: false, error: error.code === "P0001" ? error.message : "Lokasi belum bisa dicek. Coba lagi." }, { headers: NO });
  return NextResponse.json(data, { headers: NO });
}
