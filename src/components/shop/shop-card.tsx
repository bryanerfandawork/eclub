import Link from "next/link";
import { MapPin, Store } from "lucide-react";
import { fromPrice } from "@/lib/variants";
import { Stars } from "./stars";
import { normProfile, openState, stars1, type Rating } from "@/lib/shop-profile";
import { regencyName } from "@/lib/regions";
import { categoryInfo, maxDisc, pctLabel, themeOf, type Shop, type ShopProduct } from "@/lib/shop";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const shortCity = (c: string | null) => c?.replace(/^Kab\. |^Kota (Administrasi )?/, "") ?? null;

/** Kartu usaha member (dipakai di halaman depan & Etalase EClub). */
export function ShopCard({ shop, products = [], rating, className = "" }: { shop: Shop; products?: ShopProduct[]; rating?: Rating; className?: string }) {
  const t = themeOf(shop.theme);
  const cat = categoryInfo(shop.category);
  const best = maxDisc(shop);
  const hours = normProfile(shop.profile).hours;
  const st = hours ? openState(hours, shop.province) : null;
  const pics = products.filter((p) => p.photos[0]).slice(0, 3);
  return (
    <Link href={`/toko/${shop.slug}`} className={`group card block overflow-hidden transition hover:-translate-y-1 hover:shadow-lift ${className}`}>
      <div className="relative aspect-[5/2] overflow-hidden" style={{ background: `radial-gradient(130% 140% at 0% 0%, ${t.a}, ${t.b})` }}>
        {shop.cover_url ? (
          <img src={shop.cover_url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : pics.length ? (
          <div className="grid h-full grid-cols-3 gap-0.5 opacity-90">{pics.map((p) => <img key={p.id} src={p.photos[0]} alt="" loading="lazy" className="h-full w-full object-cover" />)}</div>
        ) : null}
        {best > 0 && <span className="absolute right-2 top-2 rounded-full bg-success px-2 py-0.5 text-[11px] font-bold text-white shadow">Member hemat s.d. {pctLabel(best)}</span>}
      </div>
      <div className="relative px-4 pb-4">
        <div className="-mt-7 grid h-14 w-14 place-items-center overflow-hidden rounded-2xl border-4 border-white bg-white shadow-soft">
          {shop.logo_url ? <img src={shop.logo_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Store className="h-6 w-6" style={{ color: t.a }} />}
        </div>
        <p className="mt-2 truncate font-bold text-heading">{shop.name}</p>
        <p className="line-clamp-1 text-sm text-muted">{shop.tagline || cat.label}</p>
        {(rating || st) && (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs">
            {rating && <span className="flex items-center gap-1 font-bold text-heading">{stars1(rating.avg)} <Stars n={rating.avg} className="h-3 w-3" /> <span className="font-normal text-muted">({rating.n})</span></span>}
            {st && <span className={`font-semibold ${st.open === false ? "text-muted" : "text-success"}`}>{st.label}</span>}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold text-muted">
          <span className="rounded-full bg-paper px-2 py-0.5">{cat.emoji} {cat.label}</span>
          {shortCity(regencyName(shop.regency)) && <span className="flex items-center gap-0.5 rounded-full bg-paper px-2 py-0.5"><MapPin className="h-3 w-3" />{shortCity(regencyName(shop.regency))}</span>}
        </div>
      </div>
    </Link>
  );
}

/** Kartu produk kecil yang menautkan ke etalase pemiliknya. */
export function ProductTile({ p, shop }: { p: ShopProduct; shop?: Shop }) {
  const best = shop ? maxDisc(shop) : 0;
  return (
    <Link href={shop ? `/toko/${shop.slug}` : "#"} className="group card block overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="relative aspect-square overflow-hidden bg-paper">
        {p.photos[0] ? <img src={p.photos[0]} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <Store className="absolute inset-0 m-auto h-8 w-8 text-line" />}
        {best > 0 && <span className="absolute left-2 top-2 rounded-full bg-success px-2 py-0.5 text-[10px] font-bold text-white">Member -{pctLabel(best)}</span>}
      </div>
      <div className="p-3">
        <p className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold text-heading">{p.name}</p>
        <p className="mt-1 font-extrabold text-brand">{fromPrice(p)}{rp(p.price)}{Number(p.compare_price ?? 0) > p.price && <s className="ml-1.5 text-xs font-normal text-muted">{rp(Number(p.compare_price))}</s>}</p>
        {shop && (
          <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] text-muted">
            <span className="grid h-4 w-4 shrink-0 place-items-center overflow-hidden rounded bg-paper">{shop.logo_url ? <img src={shop.logo_url} alt="" className="h-full w-full object-cover" /> : <Store className="h-2.5 w-2.5" />}</span>
            <span className="truncate">{shop.name}</span>
          </p>
        )}
      </div>
    </Link>
  );
}
