import { checkFeedToken } from "@/lib/acquisition-feed";
import { lastWeekYmd, loadAcqReport, toCsv, weekRange } from "@/lib/acquisition-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Awal data kampanye di link Google Sheets (semua minggu). */
const FEED_START = "2026-12-01T00:00:00+07:00";

/**
 * CSV untuk Google Sheets: =IMPORTDATA("https://www.eclub.co.id/api/sumber-feed/<token>").
 * Default: semua minggu sejak 1 Des 2026 (kolom "minggu" untuk memfilter). ?minggu=lalu = minggu lalu saja.
 * Tanpa nama/email/HP. Link rahasia, bisa diganti di Admin > Sumber.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = await checkFeedToken(token);
  if (!admin) return new Response("Link tidak valid", { status: 404 });
  const lastOnly = new URL(request.url).searchParams.get("minggu") === "lalu";
  const r = lastOnly ? weekRange(lastWeekYmd()) : { from: new Date(FEED_START).toISOString(), to: new Date(Date.now() + 60_000).toISOString() };
  const { rows, error } = await loadAcqReport(admin, r.from, r.to);
  if (error) return new Response("Data belum siap", { status: 500 });
  return new Response(toCsv(rows, false), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
