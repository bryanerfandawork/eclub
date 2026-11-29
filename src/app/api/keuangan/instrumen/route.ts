import { NextResponse } from "next/server";
import { CRYPTOS, IDX_STOCKS } from "@/lib/instruments";
import { getAccount, isAdmin } from "@/lib/plans";
import { cryptoPrice, goldPrice, stockPrice } from "@/lib/prices";

type Hit = { code: string; name: string };

/** Cari saham BEI / kripto (daftar populer + data pasar), dan harga terkini (khusus Plus). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "stock";
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 40);
  const code = (url.searchParams.get("code") ?? "").trim().slice(0, 40);
  if (code || type === "gold") {
    const acc = await getAccount();
    if (acc.plan !== "plus" && !isAdmin(acc.role)) return NextResponse.json({ price: null, plus: false });
    if (type === "gold") {
      const g = await goldPrice();
      return NextResponse.json({ price: g?.buyback ?? null, buy: g?.buy ?? null, source: g?.source ?? null, plus: true });
    }
    const price = type === "crypto" ? await cryptoPrice(code) : await stockPrice(code);
    return NextResponse.json({ price, plus: true });
  }
  const low = q.toLowerCase();
  const list = type === "crypto" ? CRYPTOS : IDX_STOCKS;
  const hits: Hit[] = list.filter(([c, n]) => !low || c.toLowerCase().includes(low) || n.toLowerCase().includes(low)).slice(0, 12).map(([c, n]) => ({ code: c, name: n }));
  if (low.length >= 2 && hits.length < 6) {
    try {
      if (type === "crypto") {
        const r = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) });
        const j = (await r.json()) as { coins?: { id: string; name: string; symbol: string }[] };
        for (const c of j.coins?.slice(0, 8) ?? []) if (!hits.some((h) => h.code === c.id)) hits.push({ code: c.id, name: `${c.name} (${c.symbol.toUpperCase()})` });
      } else {
        const r = await fetch(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=15&newsCount=0`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000), headers: { "user-agent": "Mozilla/5.0 (compatible; EClubPrice/1.0)" } });
        const j = (await r.json()) as { quotes?: { symbol: string; shortname?: string; longname?: string }[] };
        for (const x of j.quotes ?? []) {
          if (!x.symbol?.endsWith(".JK")) continue;
          const c = x.symbol.replace(/\.JK$/, "");
          if (!hits.some((h) => h.code === c)) hits.push({ code: c, name: x.longname ?? x.shortname ?? c });
        }
      }
    } catch {
      /* sumber pasar tidak tersedia: cukup daftar populer */
    }
  }
  return NextResponse.json({ hits: hits.slice(0, 12) });
}
