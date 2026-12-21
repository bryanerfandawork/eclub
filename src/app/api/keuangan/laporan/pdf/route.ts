import { NextResponse } from "next/server";
import { cashFlowRange, getScopes, pl, periodRange } from "@/lib/finance-report";
import { buildStatements } from "@/lib/finance-statement";
import { getCustomCats } from "@/lib/finance-server";
import { financePdf } from "@/lib/finance-pdf";
import { todayJakarta } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";

export const runtime = "nodejs";
export const maxDuration = 30;

const KINDS = ["ringkas", "arus", "labarugi", "rekening"];
const D = /^\d{4}-\d{2}-\d{2}$/;
const nextDay = (d: string) => new Date(Date.parse(d + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Unduh laporan keuangan PDF. Plus: semua jenis & periode bebas (bulan, tahun, rentang tanggal).
 * Gratis: hanya rekening koran Pribadi untuk bulan berjalan.
 */
export async function GET(request: Request) {
  const acc = await getAccount();
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const q = new URL(request.url).searchParams;
  const thisMonth = todayJakarta().slice(0, 7);
  let kinds = (q.get("jenis") ?? "ringkas,arus,labarugi,rekening").split(",").filter((k) => KINDS.includes(k));
  if (!kinds.length) kinds = ["ringkas", "arus", "labarugi", "rekening"];
  const scopes = await getScopes();
  let scope = scopes.find((s) => s.key === (q.get("b") ?? "")) ?? scopes[0];
  let from: string, to: string, label: string;
  const dari = q.get("dari") ?? "", sampai = q.get("sampai") ?? "";
  const m = q.get("m") ?? thisMonth;
  if (D.test(dari) && D.test(sampai) && dari <= sampai) {
    from = dari;
    to = nextDay(sampai);
    label = `${fmt(dari)} – ${fmt(sampai)}`;
  } else if (/^\d{4}(-\d{2})?$/.test(m)) {
    const r = periodRange(m);
    from = r.from; to = r.to; label = r.label;
  } else return NextResponse.json({ error: "periode" }, { status: 400 });
  if (!plus) {
    if (from !== `${thisMonth}-01`) return NextResponse.json({ error: "Periode lain khusus member Plus" }, { status: 403 });
    kinds = ["rekening"];
    scope = scopes[0];
  }
  if (to > nextDay(todayJakarta())) to = nextDay(todayJakarta());
  try {
    const cf = await cashFlowRange(scope, from, to);
    const statements = kinds.includes("rekening") ? await buildStatements(scope, from, to, q.get("k") || undefined) : [];
    const buf = await financePdf({ scopeLabel: scope.label, periodLabel: label, kinds, cf, pl: scope.business ? pl(cf.txs, new Set(scope.ids)) : null, statements, cats: await getCustomCats() });
    const slug = (scope.label || "pribadi").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${q.get("lihat") === "1" ? "inline" : "attachment"}; filename="laporan-keuangan-${slug}-${from}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("laporan keuangan pdf", e);
    return new NextResponse("Maaf, laporan gagal dibuat. Coba lagi sebentar lagi.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
