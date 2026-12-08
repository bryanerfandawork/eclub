import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Unduh gambar QRIS pesanan sebagai file. Gambar aslinya ada di server Mutasiku (domain lain),
 * jadi tombol "unduh" biasa hanya membukanya. Di sini gambar diambil lalu dikirim sebagai lampiran.
 * Hanya pemilik pesanan (atau staf) yang bisa, karena pesanan dibaca lewat RLS.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: o } = await supabase.from("orders").select("id, pay_qr").eq("id", id).maybeSingle();
  const url = String(o?.pay_qr ?? "");
  if (!o || !/^https:\/\//.test(url)) return NextResponse.json({ error: "QR tidak ditemukan" }, { status: 404 });
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return NextResponse.redirect(url);
    const buf = await res.arrayBuffer();
    const ext = type.includes("png") ? "png" : type.includes("svg") ? "svg" : "jpg";
    return new NextResponse(buf, {
      headers: {
        "content-type": type,
        "content-disposition": `attachment; filename="QRIS-EClub-${String(o.id).slice(0, 8).toUpperCase()}.${ext}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.redirect(url);
  }
}
