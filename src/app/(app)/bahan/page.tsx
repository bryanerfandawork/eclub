import Link from "next/link";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { getMyDigital } from "@/lib/digital-server";
import { eventPage } from "@/lib/event-offer";
import { rupiah } from "@/lib/format";
import { BuyDigital } from "./buy";

export const metadata = { title: "Bahan siap pakai" };

export default async function BahanPage() {
  const items = await getMyDigital();
  const mine = items.filter((x) => x.has !== "no");
  const sale = items.filter((x) => x.has === "no");
  const total = sale.reduce((a, x) => a + x.price, 0);
  const page = eventPage(sale.find((x) => x.event_slug)?.event_slug);

  return (
    <>
      <PageHeader eyebrow="Belajar" title="Bahan siap pakai" desc="Beli satu kali, unduh kapan saja. Isinya tinggal disesuaikan dengan usaha Anda." />
      {!items.length && <div className="card p-6 text-sm text-muted">Bahannya sedang disiapkan.</div>}
      {mine.length > 0 && (
        <section className="card mb-6 p-5">
          <h2 className="font-bold text-heading">Milik Anda</h2>
          <ul className="mt-2 divide-y divide-line">
            {mine.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-3">
                <b className="flex-1 text-heading">{x.title}</b>
                {x.has === "yes" ? (
                  <a href={`/api/bahan/${x.id}`} target="_blank" rel="noopener" className="btn-ghost shrink-0"><Download className="h-4 w-4" /> Unduh</a>
                ) : (
                  <span className="shrink-0 text-right text-sm text-muted">Terbuka pada hari pelatihan</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sale.length > 1 && page && (
        <section className="mb-6 rounded-3xl bg-brand p-6 text-white sm:flex sm:items-center sm:justify-between sm:gap-8">
          <div>
            <h2 className="text-xl font-bold text-balance">Ikut Nyala Lagi, semua bahan ini jadi bonus</h2>
            <p className="mt-1 text-white/85">Kalau dibeli satu per satu, totalnya {rupiah(total)}.</p>
          </div>
          <Link href={page} className="btn-gold mt-4 shrink-0 px-5 py-3 sm:mt-0">Lihat pelatihannya</Link>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sale.map((x) => (
          <section key={x.id} className="card flex flex-col p-5">
            <h2 className="text-lg leading-snug font-bold text-heading">{x.title}</h2>
            <p className="mt-2 flex-1 leading-relaxed text-muted">{x.description}</p>
            <p className="mt-4 mb-3 text-2xl font-bold text-heading">{rupiah(x.price)}</p>
            <BuyDigital id={x.id} label="Beli bahan ini" />
          </section>
        ))}
      </div>
    </>
  );
}
