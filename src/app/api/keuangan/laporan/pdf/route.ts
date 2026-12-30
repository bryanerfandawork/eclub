import { NextResponse } from "next/server";
import { cashFlowRange, getScopes, pl, periodRange } from "@/lib/finance-report";
import { getBalance } from "@/lib/finance-balance";
import { comparePl, compareStory } from "@/lib/finance-compare";
import { onePage, storyWords } from "@/lib/finance-onepage";
import { buildStory } from "@/lib/finance-story";
import { buildStatements } from "@/lib/finance-statement";
import { getCustomCats } from "@/lib/finance-server";
import { financePdf } from "@/lib/finance-pdf";
import { todayJakarta } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";

export const runtime = "nodejs";
export const maxDuration = 30;

const ALL = ["satu", "labarugi", "arus", "neraca", "rekening"];
const D = /^\d{4}-\d{2}-\d{2}$/;
const nextDay = (d: string) => new Date(Date.parse(d + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
const day = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Unduh laporan keuangan PDF. Plus: semua jenis & periode bebas (bulan, tahun, rentang tanggal).
 * Gratis: laporan 1 halaman dan rekening koran Pribadi untuk bulan berjalan.
 */
export async function GET(request: Request) {
  const acc = await getAccount();
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const q = new URL(request.url).searchParams;
  const thisMonth = todayJakarta().slice(0, 7);
  // "ringkas" = nama lama untuk laporan 1 halaman.
  let kinds = (q.get("jenis") ?? ALL.join(",")).split(",").map((k) => (k === "ringkas" ? "satu" : k)).filter((k) => ALL.includes(k));
  if (!kinds.length) kinds = ALL;
  const scopes = await getScopes();
  let scope = scopes.find((s) => s.key === (q.get("b") ?? "")) ?? scopes[0];
  let from: string, to: string, label: string;
  // Periode pembanding: bulan/tahun sebelumnya, atau rentang sama panjang tepat sebelumnya.
  let before: { from: string; to: string; label: string };
  const dari = q.get("dari") ?? "", sampai = q.get("sampai") ?? "";
  const m = q.get("m") ?? thisMonth;
  if (D.test(dari) && D.test(sampai) && dari <= sampai) {
    from = dari;
    to = nextDay(sampai);
    label = `${fmt(dari)} – ${fmt(sampai)}`;
    const len = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    before = { from: day(from, -len), to: from, label: "Sebelumnya" };
  } else if (/^\d{4}(-\d{2})?$/.test(m)) {
    const r = periodRange(m);
    from = r.from; to = r.to; label = r.label;
    before = periodRange(m.length === 4 ? String(Number(m) - 1) : day(from, -1).slice(0, 7));
  } else return NextResponse.json({ error: "periode" }, { status: 400 });
  if (!plus) {
    if (from !== `${thisMonth}-01`) return NextResponse.json({ error: "Periode lain khusus member Plus" }, { status: 403 });
    kinds = kinds.filter((k) => k === "satu" || k === "rekening");
    if (!kinds.length) kinds = ["satu", "rekening"];
    scope = scopes[0];
  }
  if (to > nextDay(todayJakarta())) to = nextDay(todayJakarta());
  try {
    const set = new Set(scope.ids);
    const full = kinds.includes("arus") || kinds.includes("labarugi");
    const [cf, prev, balance, cats] = await Promise.all([cashFlowRange(scope, from, to), full ? cashFlowRange(scope, before.from, before.to) : null, kinds.includes("neraca") ? getBalance(scope) : null, getCustomCats()]);
    const one = await onePage(scope, cf, to);
    const mine = scope.business ? pl(cf.txs, set) : null;
    const rows = !prev ? [] : mine ? comparePl(mine, pl(prev.txs, set)) : compareStory(one.story, buildStory(prev.txs, scope.ids, prev.closing, cats));
    const statements = kinds.includes("rekening") ? await buildStatements(scope, from, to, q.get("k") || undefined) : [];
    const buf = await financePdf({ scopeLabel: scope.label, periodLabel: label, kinds, one, words: storyWords(scope), balance, compare: prev ? { rows, now: label.length > 16 ? "Periode ini" : label, before: before.label } : null, cf, pl: mine, statements, cats });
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
