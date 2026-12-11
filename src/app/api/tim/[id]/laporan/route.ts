import { NextResponse } from "next/server";
import { buildActivityReport, reportPeriod } from "@/lib/team-report";
import { reportPdf } from "@/lib/report-pdf";
import { reportPptx } from "@/lib/report-pptx";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Unduh laporan Aktivitas: ?f=pdf|pptx&p=minggu-lalu|…&dari=YYYY-MM-DD&sampai=YYYY-MM-DD&tanpa=keuangan,bukti */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const q = url.searchParams;
  const period = reportPeriod(q.get("p"), q.get("dari"), q.get("sampai"));
  const skip = new Set((q.get("tanpa") ?? "").split(",").filter(Boolean));
  const r = await buildActivityReport(id, period, skip);
  if (!r) return NextResponse.json({ error: "Aktivitas tidak ditemukan atau Anda bukan anggotanya." }, { status: 404 });
  if (!r.allowed) return NextResponse.redirect(new URL("/paket?dari=laporan-aktivitas", url), 303);
  const pptx = q.get("f") === "pptx";
  let buf: Buffer;
  try {
    buf = pptx ? await reportPptx(r) : await reportPdf(r);
  } catch (e) {
    console.error("laporan aktivitas", e);
    return new NextResponse("Maaf, laporan gagal dibuat. Coba lagi sebentar lagi, atau hubungi admin EClub.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const slug = r.ws.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "aktivitas";
  const file = `Laporan-${slug}-${period.from}_${period.to}.${pptx ? "pptx" : "pdf"}`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": pptx ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : "application/pdf",
      "Content-Disposition": `${q.get("lihat") === "1" && !pptx ? "inline" : "attachment"}; filename="${file}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
