import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";
import { isLive } from "@/lib/today-cards";
import { loadMini } from "@/lib/today-cards-server";

/** Isi satu kartu mini di Hari ini, diambil saat kartunya dibuka. Hanya membaca, memakai login member sendiri. */
export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get("k") ?? "";
  if (!isLive(k)) return NextResponse.json({ error: "Kartu tidak dikenal." }, { status: 400 });
  if (!isDemoMode && !(await getMe()).user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  try {
    return NextResponse.json(await loadMini(k), { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Belum berhasil dimuat." }, { status: 500 });
  }
}
