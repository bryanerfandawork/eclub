import "server-only";

/**
 * Harga investasi terkini dari sumber gratis (tanpa kunci API). Disimpan sementara 1 jam.
 * - Saham BEI: Yahoo Finance (kode + ".JK"), harga per lembar dalam rupiah.
 * - Emas: harga Antam hari itu dari logammulia.com (harga beli 1 gram & harga buyback). Bila situs tidak bisa
 *   dibaca, pakai harga yang diisi admin (Admin > Paket), lalu terakhir perkiraan dari harga emas dunia.
 *   Nilai emas pengguna dihitung dengan harga buyback (uang yang benar-benar didapat bila dijual).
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

async function getText(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { next: { revalidate: HOUR }, signal: AbortSignal.timeout(5000), headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "accept-language": "id-ID,id;q=0.9" } });
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}
const rupiahIn = (t: string) => Number(t.replace(/[^\d]/g, "")) || 0;
const sane = (n: number) => (n > 300_000 && n < 20_000_000 ? n : null); // rupiah per gram yang masuk akal

export type GoldPrice = { buy: number; buyback: number; source: string };

/** Harga Antam hari ini dari situs resmi Logam Mulia. */
async function antamSite(): Promise<GoldPrice | null> {
  const [list, sell] = await Promise.all([getText("https://www.logammulia.com/id/harga-emas-hari-ini"), getText("https://www.logammulia.com/id/sell/gold")]);
  const plain = (h: string | null) => (h ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  const a = plain(list);
  const b = plain(sell);
  // Baris "1 gr Rp 2.xxx.000" pada tabel harga emas batangan.
  const buy = sane(rupiahIn(a.match(/(?:^|\s)1(?:[.,]0)?\s*gr(?:am)?\b[^R]{0,40}Rp\.?\s*([\d.,]+)/i)?.[1] ?? ""));
  const buyback = sane(rupiahIn(b.match(/buyback[^R]{0,80}Rp\.?\s*([\d.,]+)/i)?.[1] ?? a.match(/buyback[^R]{0,80}Rp\.?\s*([\d.,]+)/i)?.[1] ?? ""));
  if (!buy && !buyback) return null;
  return { buy: buy ?? Math.round((buyback as number) / 0.9), buyback: buyback ?? Math.round((buy as number) * 0.9), source: "Harga Antam hari ini (logammulia.com)" };
}

/** Harga emas per gram: Antam (situs) → harga Antam isian admin → perkiraan harga emas dunia. */
export async function goldPrice(): Promise<GoldPrice | null> {
  const site = await antamSite();
  if (site) return site;
  try {
    const { getSettings } = await import("./plans");
    const s = await getSettings();
    const buy = sane(Number(s.gold_antam_buy) || 0);
    const buyback = sane(Number(s.gold_antam_buyback) || 0);
    if (buy || buyback) return { buy: buy ?? Math.round((buyback as number) / 0.9), buyback: buyback ?? Math.round((buy as number) * 0.9), source: `Harga Antam${s.gold_antam_date ? ` ${String(s.gold_antam_date)}` : ""}` };
  } catch {
    /* lanjut ke cadangan berikutnya */
  }
  const [oz, idr] = await Promise.all([yahoo("GC=F"), yahoo("IDR=X")]);
  if (!oz || !idr) return null;
  const spot = Math.round((oz * idr) / 31.1035);
  return { buy: spot, buyback: spot, source: "Perkiraan harga emas dunia" };
}

/** Dipakai untuk menilai emas yang dimiliki: harga buyback. */
export async function goldPerGram(): Promise<number | null> {
  return (await goldPrice())?.buyback ?? null;
}

export async function cryptoPrice(id: string): Promise<number | null> {
  const c = id.trim().toLowerCase();
  if (!/^[a-z0-9-]{2,40}$/.test(c)) return null;
  const j = (await getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${c}&vs_currencies=idr`)) as Record<string, { idr?: number }> | null;
  const p = j?.[c]?.idr;
  return typeof p === "number" && p > 0 ? p : null;
}

export const SOURCE_LABEL = { stock: "Harga BEI (Yahoo Finance)", gold: "Harga buyback Antam", crypto: "CoinGecko" } as const;
