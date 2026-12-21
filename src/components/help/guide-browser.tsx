"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, MessageCircle, Search } from "lucide-react";
import { GUIDE, GUIDE_SECTIONS, PLAN_LABEL, searchGuide } from "@/lib/guide";

/** Daftar artikel Pusat Informasi per bagian + kolom cari + tempat video per bagian. */
export function GuideBrowser({ videos, wa, hide = [] }: { videos: Record<string, string>; wa: string; hide?: string[] }) {
  const [q, setQ] = useState("");
  const found = useMemo(() => (q.trim().length >= 2 ? searchGuide(q, 12, hide).hits.map((h) => h.article) : null), [q, hide]);

  return (
    <div className="mt-8">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari artikel: catat, tagihan, undang tim…" className="input pl-10" aria-label="Cari artikel" />
      </div>

      {found ? (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-muted">{found.length ? `${found.length} artikel cocok` : "Belum ada artikel yang cocok."}</p>
          {found.map((a) => <Row key={a.id} id={a.id} title={a.title} summary={a.summary} plan={PLAN_LABEL[a.plan]} />)}
          {!found.length && (
            <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Halo admin EClub, saya butuh bantuan: ${q}`)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">
              <MessageCircle className="h-4 w-4" /> Tanyakan ke admin lewat WhatsApp
            </a>
          )}
        </div>
      ) : (
        <>
          <nav className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
            {GUIDE_SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-heading hover:border-brand">
                {s.emoji} {s.title}
              </a>
            ))}
          </nav>
          {GUIDE_SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="mt-8 scroll-mt-24">
              <h2 className="text-lg font-bold text-heading">{s.emoji} {s.title}</h2>
              <p className="text-sm text-muted">{s.blurb}</p>
              {/* Tempat video per bagian (app_settings.guide_videos). Ridha (11 Des): kosong = tidak tampil apa-apa. */}
              {videos[s.id] && (
                <div className="mt-3 aspect-video overflow-hidden rounded-2xl border border-line bg-black">
                  <iframe src={`https://www.youtube-nocookie.com/embed/${videos[s.id]}?rel=0`} title={`Video panduan ${s.title}`} className="h-full w-full" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                </div>
              )}
              <div className="mt-3 space-y-2">
                {GUIDE.filter((a) => a.section === s.id && !hide.includes(a.id)).map((a) => (
                  <Row key={a.id} id={a.id} title={a.title} summary={a.summary} plan={PLAN_LABEL[a.plan]} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      <div className="mt-10 rounded-3xl bg-brand-deep p-5 text-white">
        <b>Masih bingung?</b>
        <p className="mt-1 text-sm text-white/75">Tim EClub siap membantu lewat WhatsApp.</p>
        <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Halo admin EClub, saya butuh bantuan.")}`} target="_blank" rel="noopener noreferrer" className="btn-gold mt-3">
          <MessageCircle className="h-4 w-4" /> Chat admin di WhatsApp
        </a>
      </div>
    </div>
  );
}

function Row({ id, title, summary, plan }: { id: string; title: string; summary: string; plan: string }) {
  return (
    <Link href={`/pusat-informasi/${id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 transition hover:border-brand">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-heading">
          {title}
          <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-bold text-muted">{plan}</span>
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{summary}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
    </Link>
  );
}
