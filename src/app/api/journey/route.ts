import { NextResponse } from "next/server";
import { getDoneMap, journeyFrom } from "@/lib/steps-server";

export const dynamic = "force-dynamic";

/** Status isian perjalanan untuk penunjuk langkah & tombol Lanjut (khusus pengguna yang login). setupDone = 5 Langkah awal selesai. */
export async function GET() {
  try {
    const done = await getDoneMap();
    const j = await journeyFrom(done);
    return NextResponse.json({ done, setupDone: j.setupDone }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ done: null }, { status: 401 });
  }
}
