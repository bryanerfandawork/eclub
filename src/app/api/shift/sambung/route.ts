import { NextResponse } from "next/server";
import { getBridge, getDueShift, type BridgeKind } from "@/lib/shift-bridge-server";

export const dynamic = "force-dynamic";

const KINDS = ["mulai", "selesai", "beres", "shift-mulai", "shift-selesai"];

/**
 * Isi pop-up sambungan Shift dan Aktivitas (components/shift/bridge.tsx).
 * Lewat alamat biasa, bukan server action: server action yang sedang menunggu dibuang Next.js
 * begitu alamat halaman dirapikan (history.replaceState), jadi pop-upnya tidak pernah muncul.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const kind = q.get("jenis") ?? "";
  const data = kind === "waktunya" ? await getDueShift() : KINDS.includes(kind) ? await getBridge(kind as BridgeKind, q.get("id") ?? "") : null;
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
