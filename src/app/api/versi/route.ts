import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Tanda versi yang sedang tayang. Dibandingkan dengan versi di HP (components/app-update.tsx). */
export function GET() {
  return NextResponse.json({ v: process.env.NEXT_PUBLIC_BUILD ?? "" }, { headers: { "Cache-Control": "no-store" } });
}
