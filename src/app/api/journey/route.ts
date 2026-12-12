import { NextResponse } from "next/server";
import { getDoneMap, getJourney } from "@/lib/steps-server";

export const dynamic = "force-dynamic";

/** Status isian perjalanan untuk penunjuk langkah & tombol Lanjut (khusus pengguna yang login). setupDone = 5 Langkah awal selesai. */
export async function GET() {
  try {
    const [done, j] = await Promise.all([getDoneMap(), getJourney()]);
    return NextResponse.json({ done, setupDone: j.setupDone }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ done: null }, { status: 401 });
  }
}
