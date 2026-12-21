import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { notFound } from "next/navigation";
import { APP_VERSION, RELEASES, releaseNotesVisible } from "@/lib/version";
import { getAccount, getSettings, isAdmin } from "@/lib/plans";

export const metadata = { title: "Pembaruan" };

const fmt = (d: string) => new Date(`${d}T00:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

/** Catatan pembaruan (versi). Sumber: src/lib/version.ts. Dibuka dari Profil & Pusat Informasi. */
export default async function PembaruanPage() {
  const [settings, acc] = await Promise.all([getSettings(), getAccount()]);
  if (!releaseNotesVisible(settings, isAdmin(acc.role))) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Profil · Bantuan" title="Apa yang baru" desc={`EClub terus bertumbuh bersama Anda. Versi sekarang: ${APP_VERSION}.`} />
      <ol className="space-y-4">
        {RELEASES.map((r, i) => (
          <li key={r.version} className={`card p-5 ${i === 0 ? "border-gold" : ""}`}>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-bold text-heading">v{r.version}</span>
              <b className="text-heading">{r.title}</b>
              {i === 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">Terbaru</span>}
              <span className="ml-auto text-xs text-muted">{fmt(r.date)}</span>
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink/85">
              {r.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-center text-sm text-muted">
        Ada ide fitur? <Link href="/pusat-informasi" className="font-semibold text-brand">Sampaikan lewat Pusat Informasi</Link>.
      </p>
    </div>
  );
}
