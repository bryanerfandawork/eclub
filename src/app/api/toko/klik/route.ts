import { NextResponse } from "next/server";
import { STAT_KINDS } from "@/lib/shop-profile";
import { allowRequest } from "@/lib/rate-limit";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Hitung klik di etalase (WhatsApp, rute, telepon, link, bagikan). Hanya jumlah per hari, tanpa data pengunjung (SQL 133). */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { shop?: unknown; kind?: unknown };
  const shop = String(b.shop ?? "");
  const kind = String(b.kind ?? "");
  if (!isDemoMode && /^[0-9a-f-]{36}$/i.test(shop) && (STAT_KINDS as readonly string[]).includes(kind) && (await allowRequest("toko-klik", 60, 10 * 60_000))) {
    const supabase = await createClient();
    await supabase.rpc("shop_track", { p_shop: shop, p_kind: kind });
  }
  return new NextResponse(null, { status: 204 });
}
