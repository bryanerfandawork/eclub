"use client";

import Link from "next/link";
import { deedOf } from "@/lib/deeds";
import { SOURCE_LABEL, chainOf, readingOf, rib, titleOf, type OwnItem, type Reading } from "@/lib/ikhtiar";

export const SOURCE_TONE: Record<Reading["kind"], string> = {
  quran: "bg-success/10 text-success",
  hadis: "bg-brand/10 text-brand",
  ulama: "bg-gold-soft text-[#8A6414]",
  kitab: "bg-success/10 text-success",
  tradisi: "bg-gold-soft text-[#8A6414]",
  eclub: "bg-paper text-muted",
};
const Sumber = ({ kind, src }: { kind: Reading["kind"]; src: string }) => (
  <p className="mt-2 text-xs text-muted">
    <span className={`mr-1.5 inline-block rounded-full px-2 py-0.5 font-semibold ${SOURCE_TONE[kind]}`}>{SOURCE_LABEL[kind]}</span>
    {src}
  </p>
);
export const Catatan = ({ children }: { children: React.ReactNode }) => <p className="mt-2 rounded-xl bg-gold-soft/60 px-3 py-2 text-xs text-[#8A6414]">{children}</p>;

/** Teks satu bacaan: Arab, latin, arti, waktu, sumber. */
export function TeksBacaan({ r }: { r: Reading }) {
  return (
    <>
      {r.ar && (
        <p dir="rtl" lang="ar" className={`font-serif leading-loose text-ink ${r.ar.length > 260 ? "text-xl" : "text-2xl"}`}>
          {r.ar}
        </p>
      )}
      <p className={`mt-2 text-sm whitespace-pre-line ${r.ar ? "text-ink italic" : "text-base leading-relaxed text-ink"}`}>{r.latin}</p>
      {r.arti && <p className="mt-1.5 text-sm text-muted">Artinya: {r.arti}.</p>}
      <p className="mt-3 text-sm text-heading">
        <b>Kapan:</b> {r.when}
      </p>
      <Sumber kind={r.kind} src={r.src} />
      {r.note && <Catatan>{r.note}</Catatan>}
    </>
  );
}

/** Rincian satu amalan, apa pun jenisnya: kapan, berapa kali, caranya, dan sumbernya. */
export function AmalanDetail({ k, own = [], links = true }: { k: string; own?: OwnItem[]; /** Tautan ke fitur lain dan Tantangan. */ links?: boolean }) {
  const id = k.slice(2);
  if (k.startsWith("a:")) {
    const d = deedOf(k);
    if (!d) return null;
    const doa = d.doa ? readingOf(d.doa) : undefined;
    return (
      <>
        <p className="text-sm text-heading">
          <b>Kapan:</b> {d.when}
        </p>
        <p className="mt-1 text-sm text-heading">
          <b>Berapa:</b> {d.short}
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink">
          {d.how.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ol>
        {doa && (
          <Link href={`/amalan?baca=${doa.key}`} className="mt-2 block rounded-xl bg-paper px-3 py-2.5 text-sm font-semibold text-brand">
            🤲 Bacaannya: {titleOf(doa)} ›
          </Link>
        )}
        <Sumber kind={d.kind} src={d.src} />
        {d.note && <Catatan>{d.note}</Catatan>}
        {links && (d.link || d.tpl) && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-brand">
            {d.link && <Link href={d.link.href}>{d.link.t} ›</Link>}
            {d.tpl && <Link href={`/tantangan/baru?t=${d.tpl}`}>Jadikan Tantangan ›</Link>}
          </div>
        )}
      </>
    );
  }
  if (k.startsWith("c:")) {
    const c = chainOf(id);
    if (!c) return null;
    return (
      <>
        <p className="text-sm text-heading">
          <b>Kapan:</b> {c.when}
        </p>
        <ul className="mt-2 space-y-1 text-sm text-ink">
          {c.steps.map(([s, n]) => (
            <li key={s} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{readingOf(s) ? titleOf(readingOf(s)!) : ""}</span>
              <b className="shrink-0 text-brand">{rib(n)}x</b>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Sumber: {c.src}</p>
      </>
    );
  }
  if (k.startsWith("i:")) {
    const i = own.find((x) => x.id === id);
    return i ? <p className="text-sm whitespace-pre-line text-ink">{i.body || i.title}</p> : null;
  }
  const r = readingOf(id);
  return r ? <TeksBacaan r={r} /> : null;
}
