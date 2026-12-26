import Link from "next/link";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/**
 * Kartu produk ala marketplace, dipakai di /toko/[slug] dan /etalase.
 * Tiap baris tingginya tetap (nama 2 baris, harga, harga coret, info 1 baris) supaya kartu selalu sejajar,
 * sepanjang apa pun nama produknya. Foto selalu kotak, apa pun ukuran foto aslinya.
 */
export function ProductCard({ name, photo, icon, price, strike, from, unit, color, info, badge, soldOut, href, onOpen, footer }: {
  name: string; photo?: string; icon: React.ReactNode; price: number; strike?: number | null; from?: boolean; unit?: string | null; color?: string;
  info?: React.ReactNode; badge?: React.ReactNode; soldOut?: boolean; href?: string; onOpen?: () => void; footer?: React.ReactNode;
}) {
  const off = strike && strike > price ? Math.round((1 - price / strike) * 100) : 0;
  const body = (
    <>
      <span className="relative block aspect-square overflow-hidden bg-paper">
        {photo ? <img src={photo} alt={name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <span className="absolute inset-0 grid place-items-center text-line">{icon}</span>}
        {badge}
        {soldOut && <span className="absolute inset-0 grid place-items-center bg-black/45 text-sm font-bold text-white">Habis</span>}
      </span>
      <span className="block px-2.5 pt-2 sm:px-3">
        <span className="line-clamp-2 h-10 break-words text-[13px] leading-5 text-ink sm:text-sm">{name}</span>
        <span className="mt-1 block truncate text-base font-extrabold leading-6 text-brand" style={color ? { color } : undefined}>
          {from && <span className="mr-1 text-[11px] font-semibold text-muted">Mulai</span>}
          {rp(price)}
          {unit && <span className={`text-[11px] font-normal text-muted ${price >= 1_000_000 ? "hidden sm:inline" : ""}`}> /{unit}</span>}
        </span>
        <span className="flex h-4 items-center gap-1.5 text-[11px] leading-4">
          {off > 0 && (
            <>
              <span className="rounded bg-danger/10 px-1 font-bold text-danger">{off}%</span>
              <s className="truncate text-muted">{rp(strike!)}</s>
            </>
          )}
        </span>
        <span className="mt-1 block h-4 truncate text-[11px] leading-4 text-muted">{info}</span>
      </span>
    </>
  );
  const area = "flex w-full flex-1 flex-col justify-start pb-2 text-left";
  return (
    <div className="group card flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
      {href ? <Link href={href} className={area}>{body}</Link> : <button type="button" onClick={onOpen} className={area}>{body}</button>}
      {footer && <div className="px-2.5 pb-2.5 sm:px-3 sm:pb-3">{footer}</div>}
    </div>
  );
}
