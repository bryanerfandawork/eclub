import { getAccount, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { lastWeekYmd, loadAcqReport, toCsv, weekRange } from "@/lib/acquisition-report";

export const runtime = "nodejs";

/** Unduh CSV sumber pendaftar & upgrade satu minggu (Senin–Minggu WIB). ?w=YYYY-MM-DD (hari mana saja di minggu itu). */
export async function GET(request: Request) {
  if (isDemoMode) return new Response("Mode demo", { status: 400 });
  if (!isAdmin((await getAccount()).role)) return new Response("Khusus admin", { status: 403 });
  const w = new URL(request.url).searchParams.get("w") ?? "";
  const r = weekRange(/^\d{4}-\d{2}-\d{2}$/.test(w) ? w : lastWeekYmd());
  const { rows, error } = await loadAcqReport(await createClient(), r.from, r.to);
  if (error) return new Response("Jalankan SQL 060 dulu di Supabase.", { status: 500 });
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="eclub-sumber-${r.start}_${r.end}.csv"`,
    },
  });
}
