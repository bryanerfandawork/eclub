import { NextResponse, type NextRequest } from "next/server";
import { SHOP_COOKIE } from "@/lib/shop-server";

const PAGES: Record<string, string> = { stok: "/bisnis/stok", produksi: "/bisnis/produksi", ulasan: "/bisnis/toko?t=ulasan", laporan: "/bisnis/laporan", produk: "/bisnis/produk" };

/** Pindah bisnis yang sedang dibuka. Hak akses tetap dicek setiap halaman (cookie hanya pilihan). */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const ke = req.nextUrl.searchParams.get("ke") ?? "";
  // ke=gaji-2026-12 → langsung ke gaji periode itu (dari Tagihan & Piutang dan pengingat gajian).
  const pay = /^gaji-(\d{4}-(?:0[1-9]|1[0-2]))$/.exec(ke);
  // ke=shift atau ke=shift-<id> → jadwal / rincian shift (pemberitahuan shift, SQL 135).
  const shift = /^shift(?:-([0-9a-f-]{36}))?$/.exec(ke);
  // ke=pesanan-<id>, ke=acc, ke=bayar → pemberitahuan Kasir (SQL 136).
  const order = /^pesanan-([0-9a-f-]{36})$/.exec(ke);
  // ke=stok, ke=produksi, ke=ulasan, … → halaman Bisnisku yang sama, di bisnis yang benar (pemberitahuan stok & produksi, SQL 167).
  const page = PAGES[ke];
  const to = page ? page : order ? `/bisnis/pesanan/${order[1]}` : ke === "pesanan" ? "/bisnis/pesanan" : ke === "acc" ? "/bisnis/pesanan#acc" : ke === "bayar" ? "/bisnis/kasir/pengaturan" : pay ? `/bisnis/gaji/${pay[1]}` : shift ? `/bisnis/shift${shift[1] ? `/${shift[1]}` : ""}` : ke === "kasir" ? "/bisnis/kasir" : "/bisnis";
  const res = NextResponse.redirect(new URL(to, req.url));
  if (/^[0-9a-f-]{36}$/.test(id)) res.cookies.set(SHOP_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: true });
  return res;
}
