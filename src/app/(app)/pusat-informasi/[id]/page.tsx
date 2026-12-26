import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, MessageCircle } from "lucide-react";
import { GUIDE, GUIDE_SECTIONS, PLAN_LABEL, adminWa } from "@/lib/guide";
import { getAccount, getSettings, isAdmin, quranOn } from "@/lib/plans";
import { releaseNotesVisible } from "@/lib/version";

export function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return params.then(({ id }) => ({ title: GUIDE.find((a) => a.id === id)?.title ?? "Pusat Informasi" }));
}

export default async function GuideArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = GUIDE.find((x) => x.id === id);
  if (!a) notFound();
  const [settings, acc] = await Promise.all([getSettings(), getAccount()]);
  // Artikel "Apa yang baru" ikut tersembunyi bila catatan versi dimatikan untuk member (21 Des 2026).
  const hidden = releaseNotesVisible(settings, isAdmin(acc.role)) ? [] : ["pembaruan"];
  if (!quranOn(settings)) hidden.push("quran");
  if (hidden.includes(a.id)) notFound();
  const section = GUIDE_SECTIONS.find((s) => s.id === a.section);
  const others = GUIDE.filter((x) => x.section === a.section && x.id !== a.id && !hidden.includes(x.id));
  const wa = adminWa(settings);
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/pusat-informasi#${a.section}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-brand">
        <ArrowLeft className="h-4 w-4" /> Pusat Informasi
      </Link>
      <article className="card mt-4 p-5 lg:p-7">
        <p className="eyebrow">{section?.emoji} {section?.title}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-heading">{a.title}</h1>
        <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${a.plan === "free" ? "bg-paper text-muted" : a.plan === "pro" ? "bg-brand text-gold" : "bg-gold-soft text-brand"}`}>{PLAN_LABEL[a.plan]}</span>
        <p className="mt-3 text-[15px] leading-relaxed text-ink">{a.summary}</p>
        <h2 className="mt-5 text-sm font-bold text-heading">Langkahnya</h2>
        <ol className="mt-2 space-y-2.5">
          {a.steps.map((s, i) => (
            <li key={s} className="flex gap-3 text-[15px] leading-relaxed text-ink">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        {a.tip && <p className="mt-4 rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">💡 {a.tip}</p>}
        <div className="mt-6 flex flex-wrap gap-2">
          {a.href && <Link href={a.href} className="btn-primary">Buka fiturnya <ArrowRight className="h-4 w-4" /></Link>}
          <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Halo admin EClub, saya butuh bantuan soal "${a.title}".`)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">
            <MessageCircle className="h-4 w-4" /> Masih bingung? Chat admin
          </a>
        </div>
      </article>
      {others.length > 0 && (
        <div className="mt-6">
          <p className="eyebrow mb-2">Lainnya di bagian ini</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {others.map((o) => (
              <Link key={o.id} href={`/pusat-informasi/${o.id}`} className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-white px-4 py-3 text-sm font-semibold text-heading hover:border-brand">
                {o.title} <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
