import { NextResponse, type NextRequest } from "next/server";
import { SHOP_COOKIE } from "@/lib/shop-server";

/** Pindah bisnis yang sedang dibuka. Hak akses tetap dicek setiap halaman (cookie hanya pilihan). */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const to = req.nextUrl.searchParams.get("ke") === "kasir" ? "/bisnis/kasir" : "/bisnis";
  const res = NextResponse.redirect(new URL(to, req.url));
  if (/^[0-9a-f-]{36}$/.test(id)) res.cookies.set(SHOP_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: true });
  return res;
}
