import "server-only";

/**
 * Harga investasi terkini dari sumber gratis (tanpa kunci API). Disimpan sementara 1 jam.
 * - Saham BEI: Yahoo Finance (kode + ".JK"), harga per lembar dalam rupiah.
 * - Emas: harga emas dunia (Yahoo GC=F, USD per troy ounce) x kurs USD/IDR, dibagi 31,1035 = rupiah per gram.
 *   Ini perkiraan harga pasar, bisa beda dengan harga buyback Antam/Pegadaian.
 * - Kripto: CoinGecko (id koin, misal "bitcoin"), harga dalam rupiah.
 * Kalau sumber gagal / lambat, kembalikan null dan aplikasi memakai nilai yang diisi pengguna.
 */
const HOUR = 3600;

async function getJson(url: string): Promise<unknown> {
  try {
    const r = await fetch(url, { next: { revalidate: HOUR }, signal: AbortSignal.timeout(4000), headers: { "user-agent": "Mozilla/5.0 (compatible; EClubPrice/1.0)" } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function yahoo(symbol: string): Promise<number | null> {
  const j = (await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`)) as {
    chart?: { result?: { meta?: { regularMarketPrice?: number } }[] };
  } | null;
  const p = j?.chart?.result?.[0]?.meta?.regularMarketPrice;
  return typeof p === "number" && p > 0 ? p : null;
}

export async function stockPrice(code: string): Promise<number | null> {
  const c = code.trim().toUpperCase().replace(/\.JK$/, "");
  if (!/^[A-Z]{4}$/.test(c)) return null;
  return yahoo(`${c}.JK`);
}

export async function goldPerGram(): Promise<number | null> {
  const [oz, idr] = await Promise.all([yahoo("GC=F"), yahoo("IDR=X")]);
  if (!oz || !idr) return null;
  return Math.round((oz * idr) / 31.1035);
}

export async function cryptoPrice(id: string): Promise<number | null> {
  const c = id.trim().toLowerCase();
  if (!/^[a-z0-9-]{2,40}$/.test(c)) return null;
  const j = (await getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${c}&vs_currencies=idr`)) as Record<string, { idr?: number }> | null;
  const p = j?.[c]?.idr;
  return typeof p === "number" && p > 0 ? p : null;
}

export const SOURCE_LABEL = { stock: "Harga BEI (Yahoo Finance)", gold: "Harga emas dunia", crypto: "CoinGecko" } as const;
