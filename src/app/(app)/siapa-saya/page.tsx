import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ChevronRight, Crown, Lock } from "lucide-react";
import { ProTeaser } from "@/components/ai/pro-teaser";
import { ArahanCard } from "@/components/siapa/arahan-card";
import { RekapSection } from "@/components/siapa/rekap-section";
import { PageHeader } from "@/components/ui";
import { INSIGHTS } from "@/lib/disc/insights";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { aiConfigured } from "@/lib/ai";
import { AI_CREDIT_COST } from "@/lib/ai-actions";
import { COMPASS } from "@/lib/compass";
import { combine, conclude, FINDER, isTestKey, MIXUPS, resultLine, STORIES, STYLE, TEST_KEYS, TESTS, TRIO, TRIP, type Story, type TestKey } from "@/lib/siapa";
import { getLife, getSelf } from "@/lib/siapa-server";
import { isDemoMode } from "@/lib/supabase/config";

export const metadata = { title: COMPASS };

const H2 = "text-xl font-bold text-heading";
const SUM = "flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden";

function StoryCard({ s, open }: { s: Story; open: boolean }) {
  return (
    <details open={open} className="group card overflow-hidden">
      <summary className={`${SUM} p-5`}>
        <span className="min-w-0 flex-1">
          <b className="block text-lg text-heading">{s.who}</b>
          <span className="block text-sm text-muted">{s.job}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-line p-5">
        <p className="text-[15px] leading-relaxed text-ink"><b className="text-heading">🏁 Mimpinya:</b> {s.dream}</p>
        <ol className="mt-4 space-y-4">
          {s.steps.map((x) => (
            <li key={x.test} className="flex gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-soft text-xl" aria-hidden>{TESTS[x.test].emoji}</span>
              <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-ink">
                <p className="text-xs text-muted">{TESTS[x.test].name}</p>
                <b className="block text-heading">{x.result}</b>
                <p>{x.means}</p>
                <p className="mt-1 font-medium text-brand">Jadi: {x.does}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 rounded-2xl bg-gold-soft p-4 text-[15px] leading-relaxed text-ink"><b className="text-heading">Kalau digabung:</b> {s.end}</p>
      </div>
    </details>
  );
}

/** Kelima tes dijelaskan semudah mungkin + hasil member digabung (Ridha, 1 Jan 2027). Isi dan aturannya di lib/siapa.ts. */
export default async function SiapaPage({ searchParams }: { searchParams: Promise<{ tes?: string }> }) {
  const [{ tes }, self, acc, discLimit, ewLimit, coachLimit, jalurLimit, wheelLimit] = await Promise.all([searchParams, getSelf(), getAccount(), getLimit("disc_test"), getLimit("assessment_attempts"), getLimit("ai_coach"), getLimit("jalur_test"), getLimit("wheel_test")]);
  const admin = isAdmin(acc.role);
  const full = admin || acc.plan === "plus";
  const pro = admin || coachLimit !== 0;
  const limits: Record<TestKey, number | null> = { posisi: null, jalur: jalurLimit, gaya: discLimit, usaha: ewLimit, hidup: wheelLimit };
  const locked = (k: TestKey) => !admin && limits[k] === 0;
  const open = isTestKey(tes) ? tes : null;
  const filled = TEST_KEYS.filter((k) => resultLine(k, self)).length;
  // Gratis: kesimpulan hanya dari Growth Stage. Hasil tes lain yang sudah ada tetap terlihat di Arti tiap tes.
  const all = combine(full ? self : { placement: self.placement, jalur: null, gaya: null, usaha: null, hidup: null });
  const shut = TEST_KEYS.filter(locked);
  const done = filled === TEST_KEYS.length;
  const end = done && full ? conclude(self, await getLife()) : null;
  const ai = isDemoMode || aiConfigured();
  const next = TEST_KEYS.find((k) => !resultLine(k, self) && !locked(k));

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Kenali diri dan arah Anda" title={COMPASS} />

      <nav aria-label="Isi halaman" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {[["Hasil saya", "#hasil"], ["Rekap & saran", "#rekap"], ["Arti tiap tes", "#tes"], ["Bedanya", "#beda"], ["Contoh nyata", "#contoh"]].map(([t, h]) => (
          <a key={h} href={h} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-card px-4 text-sm font-semibold text-heading hover:border-gold">{t}</a>
        ))}
      </nav>

      <section className="rounded-3xl bg-gradient-to-br from-brand-deep to-brand p-6 text-white shadow-lift">
        <h2 className="text-xl font-bold">Hidup Anda adalah sebuah perjalanan</h2>
        <ul className="mt-4 grid grid-cols-2 gap-2.5">
          {TRIP.map(([e, what, is]) => (
            <li key={what} className="rounded-2xl bg-white/10 p-3">
              <span className="text-2xl" aria-hidden>{e}</span>
              <b className="mt-1 block text-[15px] leading-snug">{what}</b>
              <span className="block text-sm leading-snug text-white/85">{is}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-[15px] leading-relaxed text-white/90">Supaya sampai, kenali dulu orangnya. Ada 5 tes, dan setiap tes menjawab satu hal:</p>
        <ul className="mt-3 space-y-3">
          {TEST_KEYS.map((k) => (
            <li key={k} className="flex items-start gap-3">
              <span className="text-2xl" aria-hidden>{TESTS[k].emoji}</span>
              <span className="min-w-0 text-[15px] leading-snug"><b className="block">{TESTS[k].name}</b><span className="text-white/90">{TESTS[k].trip}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section id="hasil" className="card mt-5 scroll-mt-20 p-5 lg:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={H2}>{done && full ? "Kesimpulan saya" : "Hasil saya"}</h2>
          <span className="shrink-0 text-sm text-muted">{filled} dari 5 terisi</span>
        </div>
        {(end?.story || all.headline) && <p className="mt-2 text-lg leading-relaxed font-semibold text-heading">{end?.story ?? all.headline}</p>}
        {full && all.count > 0 && !done && <p className="mt-2 text-sm leading-relaxed text-muted">Setelah kelima tes terisi, hasilnya dihubungkan dengan mimpi, bisnis, keuangan, dan kegiatan Anda.</p>}
        {all.count === 0 && <p className="mt-2 text-[15px] leading-relaxed text-ink">{filled ? "Isi Growth Stage dulu untuk melihat langkah pertama Anda." : "Belum ada tes yang diisi. Mulai dari Growth Stage, hanya 3 menit."}</p>}

        {all.count > 0 && full && (
          <>
            <dl className="mt-4 divide-y divide-line border-t border-line">
              {all.parts.map((p) => (
                <div key={p.test} className="flex gap-3 py-3">
                  <span className="text-xl" aria-hidden>{TESTS[p.test].emoji}</span>
                  <div className="min-w-0">
                    <dt className="font-bold text-heading">{p.title}</dt>
                    <dd className="text-[15px] leading-relaxed text-ink">{p.text}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {end && (
              <div className="mt-2 rounded-2xl bg-gold-soft p-4">
                <h3 className="font-bold text-heading">Hubungannya dengan hidup Anda sekarang</h3>
                <ul className="mt-1 divide-y divide-gold/30">
                  {end.links.map((l) => (
                    <li key={l.emoji}>
                      <Link href={l.href} className="flex items-start gap-3 py-3">
                        <span className="text-xl" aria-hidden>{l.emoji}</span>
                        <span className="min-w-0 flex-1">
                          <b className="block text-heading">{l.title}</b>
                          <span className="block text-[15px] leading-relaxed text-ink">{l.text}</span>
                        </span>
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-brand" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <h3 className="mt-4 font-bold text-heading">{all.steps.length} langkah berikutnya</h3>
          </>
        )}
        {all.count > 0 && !full && all.steps.length > 0 && <h3 className="mt-4 font-bold text-heading">Langkah pertama</h3>}
        {all.steps.length > 0 && (
          <ol className="mt-2 space-y-2">
            {(full ? all.steps : all.steps.slice(0, 1)).map((x, i) => (
              <li key={i}>
                <Link href={x.href} className="flex items-center gap-3 rounded-2xl bg-paper p-4 transition hover:bg-gold-soft">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] leading-relaxed text-ink">{x.text}</span>
                    <span className="mt-0.5 block text-sm font-semibold text-brand">{x.cta} ›</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}

        {next && (
          <Link href={TESTS[next].href} className="btn-primary mt-4 w-full">
            {all.count ? "Lanjut" : "Mulai"} {TESTS[next].name}, {TESTS[next].time} <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        {!full && (
          <div className="mt-4 rounded-2xl bg-heading p-5 text-white">
            <p className="flex items-center gap-2 font-bold"><Lock className="h-4 w-4 text-gold" /> {shut.length ? `${shut.length} tes lagi dan kesimpulan lengkap ada di Plus` : "Kesimpulan lengkap ada di Plus"}</p>
            {shut.length > 0 && (
              <ul className="mt-3 space-y-2">
                {shut.map((k) => (
                  <li key={k}>
                    <Link href={TESTS[k].href} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 transition hover:bg-white/15">
                      <span className="text-2xl" aria-hidden>{TESTS[k].emoji}</span>
                      <span className="min-w-0 flex-1"><b className="block text-[15px]">{TESTS[k].name}</b><span className="block text-sm leading-snug text-white/85">{TESTS[k].question}</span></span>
                      <span className="shrink-0 text-xs font-semibold text-gold">{resultLine(k, self) ? "Lihat hasil" : "Lihat contoh"} ›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-2 space-y-1.5 text-sm text-white/90">
              {["Kelima hasil digabung menjadi satu cerita tentang Anda", "Dihubungkan dengan mimpi, bisnis, keuangan, dan kegiatan Anda", "Mana yang perlu dilatih, mana yang sebaiknya dibantu orang lain", "3 langkah berikutnya, bukan hanya 1"].map((t) => (
                <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {t}</li>
              ))}
            </ul>
            <Link href="/paket" className="btn-gold mt-4 w-full"><Crown className="h-4 w-4" /> Buka dengan EClub Plus</Link>
          </div>
        )}
      </section>

      {ai && pro && <ArahanCard ready={done} cost={AI_CREDIT_COST.ai_coach} />}
      {ai && !pro && full && (
        <div className="mt-4">
          <ProTeaser title="Arahan pribadi dari AI" desc="Kelima tes, mimpi, bisnis, dan keuangan Anda disusun menjadi langkah 4 minggu." href="/beli/pro" cta="Lihat Pro AI" />
        </div>
      )}

      <Suspense fallback={<div className="card mt-4 h-24 animate-pulse" />}>
        <RekapSection />
      </Suspense>

      <section id="tes" className="mt-8 scroll-mt-20">
        <h2 className={H2}>Arti tiap tes</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-ink">Ketuk untuk membaca penjelasannya. Kerjakan berurutan, tidak perlu selesai dalam satu hari.</p>
        <div className="mt-3 space-y-3">
          {TEST_KEYS.map((k, i) => {
            const t = TESTS[k];
            const mine = resultLine(k, self);
            return (
              <details key={k} id={k} open={open === k} className="group card scroll-mt-20 overflow-hidden">
                <summary className={`${SUM} p-4`}>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl" aria-hidden>{t.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-heading">{i + 1}. {t.name}</b>
                    <span className="block text-sm leading-snug text-ink">{t.tag.charAt(0).toUpperCase() + t.tag.slice(1)}</span>
                    <span className={`mt-0.5 block text-xs ${mine ? "font-semibold text-success" : "text-muted"}`}>{mine ? `✓ ${mine}` : locked(k) ? "Terbuka di Plus" : `Belum diisi, ${t.time}`}</span>
                  </span>
                  <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
                </summary>
                <div className="space-y-4 border-t border-line p-5 text-[15px] leading-relaxed text-ink">
                  <p className="text-lg leading-snug font-bold text-brand">“{t.question}”</p>
                  <div><h3 className="font-bold text-heading">Untuk apa?</h3><p>{t.use}</p></div>
                  <div>
                    <h3 className="font-bold text-heading">Kapan dipakai?</h3>
                    <ul className="mt-1 space-y-1">
                      {t.when.map((w) => <li key={w} className="flex gap-2"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" /> {w}</li>)}
                    </ul>
                  </div>
                  <div><h3 className="font-bold text-heading">Cara mengisinya</h3><p>{t.how}</p></div>
                  <div className="rounded-2xl bg-paper p-4">
                    <h3 className="font-bold text-heading">Contoh hasil</h3>
                    <p>{t.sample}</p>
                    <p className="mt-2 font-medium text-brand">Jadi: {t.then}</p>
                  </div>
                  <div><h3 className="font-bold text-heading">Jangan salah paham</h3><p>{t.not}</p></div>
                  <div><h3 className="font-bold text-heading">Hasilnya dipakai di mana?</h3><p>{t.feeds}</p></div>
                  {k === "gaya" && (
                    <div>
                      <h3 className="font-bold text-heading">Tempat duduk di perjalanan</h3>
                      <ul className="mt-1 space-y-1">
                        {(["D", "I", "S", "C"] as const).map((f) => <li key={f} className="flex gap-2"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" /> <span><b className="text-heading">{INSIGHTS[f].name}:</b> {STYLE[f].seat}.</span></li>)}
                      </ul>
                      <p className="mt-2">Ini hanya kecenderungan. Siapa pun bisa belajar menyetir.</p>
                    </div>
                  )}
                  <p className="text-sm text-muted">Waktu mengisi {t.time}. Ulangi: {t.again.charAt(0).toLowerCase() + t.again.slice(1)}.</p>
                  <Link href={t.href} className={mine ? "btn-ghost w-full" : "btn-primary w-full"}>{mine ? "Lihat hasil saya" : locked(k) ? "Lihat contoh, terbuka di Plus" : "Isi tes ini"} <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <section className="card mt-8 p-5 lg:p-6">
        <h2 className={H2}>Saya sedang merasa…</h2>
        <ul className="mt-2 divide-y divide-line">
          {FINDER.map(([f, k]) => (
            <li key={f}>
              <Link href={TESTS[k].href} className="flex min-h-[56px] items-center gap-3 py-2.5 hover:text-brand">
                <span className="min-w-0 flex-1 text-[15px] leading-snug text-ink">{f}</span>
                <span className="shrink-0 text-sm font-semibold text-brand">{TESTS[k].name} ›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="beda" className="mt-8 scroll-mt-20">
        <h2 className={H2}>Yang sering tertukar</h2>
        <div className="card mt-3 p-5">
          <p className="font-bold text-heading">Contoh: Sari, penjual kue</p>
          <dl className="mt-1 divide-y divide-line">
            {TRIO.map((x) => (
              <div key={x.test} className="flex gap-3 py-3">
                <span className="text-xl" aria-hidden>{TESTS[x.test].emoji}</span>
                <div className="min-w-0 text-[15px] leading-relaxed">
                  <dt><b className="text-heading">{TESTS[x.test].name}</b> <span className="text-muted">· {x.is}</span></dt>
                  <dd className="text-ink">{x.sari}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-3 space-y-3">
          {MIXUPS.map((m) => (
            <div key={m.a + m.b} className="card p-5">
              <p className="text-sm text-muted">{TESTS[m.a].emoji} {TESTS[m.a].name} dan {TESTS[m.b].emoji} {TESTS[m.b].name}</p>
              <p className="mt-1 font-bold text-heading">{m.text}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-ink">{m.example}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="contoh" className="mt-8 scroll-mt-20">
        <h2 className={H2}>Contoh nyata: kelimanya saling menyambung</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-ink">Dua orang ini hanya contoh, tetapi ceritanya dekat dengan kita sehari-hari.</p>
        <div className="mt-3 space-y-3">
          {STORIES.map((s, i) => <StoryCard key={s.who} s={s} open={i === 0} />)}
        </div>
      </section>

      <section className="card mt-8 p-5 lg:p-6">
        <h2 className={H2}>Kalau hasilnya terasa berlawanan?</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink">Itu biasa. Misalnya Anda suka berjualan, tetapi nilai Pemasaran masih rendah. Artinya Anda suka, hanya belum terlatih. Ikuti Growth Stage untuk memilih yang didahulukan, lalu pakai tes lain untuk memilih caranya.</p>
      </section>

      <p className="mt-6 text-center text-xs leading-relaxed text-muted">Kelima tes ini alat untuk mengenal diri, belum diuji secara ilmiah. Hasilnya tidak menentukan masa depan dan tidak menjamin penghasilan.</p>
    </div>
  );
}
