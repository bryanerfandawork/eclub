import { NextResponse } from "next/server";
import { getAssessmentResults, getDreams } from "@/lib/data";
import { PLACEMENT_KEY, type Placement } from "@/lib/placement";
import { isEmergency } from "@/lib/types";

/**
 * Kesiapan berinvestasi menurut SEF: investasi (Investation) dipelajari paling akhir.
 * strong = posisi masih Survive/Sustain awal, atau dana darurat belum ada.
 */
export async function GET() {
  const [placed, dreams] = await Promise.all([getAssessmentResults(PLACEMENT_KEY, 1).catch(() => []), getDreams().catch(() => [])]);
  const p = (placed[0]?.scores as unknown as { placement?: Placement } | undefined)?.placement;
  const early = !p || p === "spark" || p === "personal_mapping" || p === "acquisition";
  const fund = dreams.find((d) => isEmergency(d) && d.status === "active");
  const reasons: string[] = [];
  if (!p) reasons.push("Anda belum mengisi Cek Posisi SEF");
  else if (early) reasons.push("posisi SEF Anda masih di tahap awal (membangun penghasilan & arus kas)");
  if (!fund) reasons.push("dana darurat belum dibuat");
  else if (fund.target_amount && fund.saved_amount < fund.target_amount) reasons.push(`dana darurat baru terkumpul ${Math.round((fund.saved_amount / fund.target_amount) * 100)}%`);
  return NextResponse.json({ strong: reasons.length > 0, reasons });
}
