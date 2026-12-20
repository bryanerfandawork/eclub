import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { getAccount, isAdmin } from "@/lib/plans";
import { nearby } from "@/lib/overpass";
import { allowRequest, RATE_MSG } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Daftar tempat di sekitar titik GPS untuk check-in Linimasa (Plus). Titik tidak disimpan di sini. */
export async function GET(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk dulu." }, { status: 401 });
  const a = await getAccount();
  if (a.tier === "free" && !isAdmin(a.role)) return NextResponse.json({ error: "Check-in khusus member Plus." }, { status: 403 });
  if (!(await allowRequest("tl-tempat", 60, 10 * 60_000))) return NextResponse.json({ error: RATE_MSG }, { status: 429 });
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get("lat"));
  const lng = Number(u.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return NextResponse.json({ error: "Lokasi tidak terbaca." }, { status: 400 });
  const r = await nearby(lat, lng, (u.searchParams.get("q") ?? "").slice(0, 40));
  if (!r) return NextResponse.json({ error: "Daftar tempat sedang tidak bisa dimuat. Coba lagi sebentar." }, { status: 502 });
  return NextResponse.json(r, { headers: { "cache-control": "no-store" } });
}
