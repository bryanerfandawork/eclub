import { NextResponse } from "next/server";
import { evaluate } from "@/lib/challenge-review";
import { challengePdf } from "@/lib/challenge-pdf";
import { getChallenge, getReviewAccess, getReviewAi } from "@/lib/challenge-server";
import { todayJakarta } from "@/lib/format";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Laporan PDF satu tantangan milik sendiri (Plus & Pro AI). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = isDemoMode ? null : await getMe();
  if (!isDemoMode && !me?.user) return NextResponse.json({ error: "Silakan masuk" }, { status: 401 });
  const [access, d, ai] = await Promise.all([getReviewAccess(), getChallenge(id), getReviewAi(id)]);
  if (!access.pdf) return NextResponse.json({ error: "Laporan PDF tantangan terbuka di Plus" }, { status: 403 });
  if (!d) return NextResponse.json({ error: "Tantangan tidak ditemukan" }, { status: 404 });
  try {
    const buf = await challengePdf({ c: d.c, e: evaluate(d.c, d.logs, d.review, todayJakarta()), review: d.review, logs: d.logs, ai, name: (me?.row?.full_name as string | null) || "Anggota EClub" });
    const slug = d.c.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "tantangan";
    return new NextResponse(new Uint8Array(buf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="tantangan-${slug}.pdf"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("tantangan pdf", e);
    return new NextResponse("Maaf, laporan belum berhasil dibuat. Coba lagi sebentar.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
