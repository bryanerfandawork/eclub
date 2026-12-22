import { NextResponse } from "next/server";
import { getClaim } from "@/lib/claim-server";
import { claimPdf } from "@/lib/claim-pdf";
import { getBooks } from "@/lib/finance-server";
import { periodRange } from "@/lib/finance-report";
import { getNetView } from "@/lib/networth-server";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Rekap klaim PDF satu buku untuk satu bulan/tahun (paket fin_claim). */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const m = q.get("m") ?? "";
  if (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(m)) return NextResponse.json({ error: "periode" }, { status: 400 });
  const [me, acc, limit, books] = await Promise.all([isDemoMode ? null : getMe(), getAccount(), getLimit("fin_claim"), getBooks()]);
  if (!isDemoMode && !me?.user) return NextResponse.json({ error: "Silakan masuk" }, { status: 401 });
  if (limit === 0 && !isAdmin(acc.role)) return NextResponse.json({ error: "Rekap klaim khusus member Plus" }, { status: 403 });
  const book = books.find((b) => b.id === q.get("b") && b.status === "active" && b.role !== "recorder");
  if (!book) return NextResponse.json({ error: "Buku tidak ditemukan" }, { status: 404 });
  try {
    const r = periodRange(m);
    const claim = await getClaim(book.id, r.from, r.to, (await getNetView(book.id)).on);
    const buf = await claimPdf({ scopeLabel: book.name, periodLabel: r.label, name: (me?.row?.full_name as string | null) || "Anggota", claim });
    const slug = book.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "usaha";
    return new NextResponse(new Uint8Array(buf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="rekap-klaim-${slug}-${m}.pdf"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("rekap klaim pdf", e);
    return new NextResponse("Maaf, rekap gagal dibuat. Coba lagi sebentar lagi.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
