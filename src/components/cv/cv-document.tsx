import { bullets, dateRange, SECTIONS, type CvEntry, type CvProfile } from "@/lib/cv";

/**
 * Tampilan CV satu kolom, hitam-putih, tanpa tabel/grafik: format yang paling mudah dibaca
 * perekrut dan sistem ATS. Dipakai untuk pratinjau dan cetak/PDF.
 */
export function CvDocument({ name, p, entries }: { name: string; p: CvProfile; entries: CvEntry[] }) {
  const contact = [p.phone, p.email, p.city, p.links].filter(Boolean);
  return (
    <article className="cv-doc mx-auto w-full max-w-[210mm] bg-white px-6 py-8 font-[Arial,Helvetica,sans-serif] text-[13px] leading-relaxed text-black shadow-soft sm:px-12 sm:py-12 print:max-w-none print:p-0 print:shadow-none">
      <header className="border-b-2 border-black pb-3">
        <h1 className="text-[26px] font-bold leading-tight tracking-tight">{name || "Nama Lengkap"}</h1>
        {p.headline && <p className="mt-0.5 text-[15px] font-semibold">{p.headline}</p>}
        {contact.length > 0 && <p className="mt-1.5 text-[12px] text-neutral-700">{contact.join("  |  ")}</p>}
      </header>
      {p.summary && (
        <section className="mt-4">
          <h2 className="cv-h">Ringkasan Profil</h2>
          <p className="mt-1.5 whitespace-pre-line">{p.summary}</p>
        </section>
      )}
      {SECTIONS.map((s) => {
        const list = entries.filter((e) => e.section === s.key);
        if (!list.length) return null;
        return (
          <section key={s.key} className="mt-4">
            <h2 className="cv-h">{s.label}</h2>
            <div className="mt-1.5 space-y-3">
              {list.map((e) => (
                <div key={e.id} className="break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p>
                      <b>{e.title}</b>
                      {e.org && <> · {e.org}</>}
                      {e.location && <span className="text-neutral-700">, {e.location}</span>}
                    </p>
                    <p className="text-[12px] text-neutral-700">{dateRange(e)}</p>
                  </div>
                  {bullets(e.description).length > 0 && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {bullets(e.description).map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {p.skills.length > 0 && (
        <section className="mt-4">
          <h2 className="cv-h">Keahlian</h2>
          <p className="mt-1.5">{p.skills.join(" • ")}</p>
        </section>
      )}
      {p.languages.length > 0 && (
        <section className="mt-4">
          <h2 className="cv-h">Bahasa</h2>
          <p className="mt-1.5">{p.languages.join(" • ")}</p>
        </section>
      )}
    </article>
  );
}
