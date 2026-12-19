import { NextResponse } from "next/server";
import { getSlip } from "@/lib/payroll-server";
import { slipPdf } from "@/lib/slip-pdf";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Unduh slip gaji PDF. Akses dicek database: pemilik/operator gaji, atau karyawan pemilik slip yang sudah dibayar. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await getSlip(id);
  if (!r) return NextResponse.json({ error: "Slip tidak ditemukan." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  let buf: Buffer;
  try {
    buf = await slipPdf(r);
  } catch {
    return new NextResponse("Maaf, slip gagal dibuat. Coba lagi sebentar lagi.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const name = r.slip.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "karyawan";
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${new URL(request.url).searchParams.get("lihat") === "1" ? "inline" : "attachment"}; filename="Slip-gaji-${name}-${r.period}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
