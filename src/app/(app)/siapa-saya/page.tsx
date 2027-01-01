import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Crown, Lock } from "lucide-react";
import { AskAi } from "@/components/ai/ask-ai";
import { PageHeader } from "@/components/ui";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { combine, FINDER, isTestKey, MIXUPS, resultLine, STORIES, TEST_KEYS, TESTS, type Story, type TestKey } from "@/lib/siapa";
import { getSelf } from "@/lib/siapa-server";

export const metadata = { title: "Siapa Saya" };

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
  const [{ tes }, self, acc, discLimit, ewLimit] = await Promise.all([searchParams, getSelf(), getAccount(), getLimit("disc_test"), getLimit("assessment_attempts")]);
  const admin = isAdmin(acc.role);
  const full = admin || acc.plan === "plus";
  const locked = (k: TestKey) => !admin && ((k === "gaya" && discLimit === 0) || (k === "usaha" && ewLimit === 0));
  const open = isTestKey(tes) ? tes : null;
  const all = combine(self);
  const next = TEST_KEYS.find((k) => !resultLine(k, self) && !locked(k));

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Siapa Saya" title="5 tes, dijelaskan dengan mudah" />

      <nav aria-label="Isi halaman" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {[["Hasil saya", "#hasil"], ["Arti tiap tes", "#tes"], ["Bedanya", "#beda"], ["Contoh nyata", "#contoh"]].map(([t, h]) => (
          <a key={h} href={h} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-card px-4 text-sm font-semibold text-heading hover:border-gold">{t}</a>
        ))}
      </nav>

      <section className="rounded-3xl bg-gradient-to-br from-brand-deep to-brand p-6 text-white shadow-lift">
        <h2 className="text-xl font-bold">Bayangkan hidup Anda seperti naik mobil</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-white/90">Mimpi Anda adalah tujuannya. Supaya sampai, ada 5 hal yang perlu diketahui. Setiap tes menjawab satu hal.</p>
        <ul className="mt-4 space-y-2.5">
          {TEST_KEYS.map((k) => (
            <li key={k} className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden>{TESTS[k].emoji}</span>
              <span className="min-w-0 text-[15px] leading-snug"><b>{TESTS[k].car}.</b> <span className="text-white/90">{TESTS[k].question}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section id="hasil" className="card mt-5 scroll-mt-20 p-5 lg:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={H2}>Hasil saya</h2>
          <span className="shrink-0 text-sm text-muted">{all.count} dari 5 terisi</span>
        </div>
        {all.headline && <p className="mt-2 text-lg leading-relaxed font-semibold text-heading">{all.headline}</p>}
        {all.count === 0 && <p className="mt-2 text-[15px] leading-relaxed text-ink">Belum ada tes yang diisi. Mulai dari Cek Posisi, hanya 3 menit.</p>}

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
            <h3 className="mt-3 font-bold text-heading">{all.steps.length} langkah berikutnya</h3>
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
        {all.count > 0 && full && (
          <div className="mt-4">
            <AskAi mode="coach" q="Gabungkan hasil semua tes saya (Cek Posisi, Jalur Rezeki, Gaya Diri, 8 Wheel, Roda Hidup) dengan mimpi saya. Jelaskan dengan bahasa yang sangat mudah: saya ini orang yang seperti apa, apa yang didahulukan, dan rencana 30 hari yang ringan.">Bahas dengan Coach AI</AskAi>
          </div>
        )}
        {!full && (
          <div className="mt-4 rounded-2xl bg-heading p-5 text-white">
            <p className="flex items-center gap-2 font-bold"><Lock className="h-4 w-4 text-gold" /> Kesimpulan lengkap ada di Plus</p>
            <ul className="mt-2 space-y-1.5 text-sm text-white/90">
              {["Kelima hasil digabung menjadi satu cerita tentang Anda", "Mana yang perlu dilatih, mana yang sebaiknya dibantu orang lain", "3 langkah berikutnya, bukan hanya 1", "Tes Gaya Diri dan 8 Wheel Entrepreneur terbuka"].map((t) => (
                <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {t}</li>
              ))}
            </ul>
            <Link href="/paket" className="btn-gold mt-4 w-full"><Crown className="h-4 w-4" /> Buka dengan EClub Plus</Link>
          </div>
        )}
      </section>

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
                    <span className="block text-sm leading-snug text-ink">{t.question}</span>
                    <span className={`mt-0.5 block text-xs ${mine ? "font-semibold text-success" : "text-muted"}`}>{mine ? `✓ ${mine}` : locked(k) ? "Terbuka di Plus" : `Belum diisi, ${t.time}`}</span>
                  </span>
                  <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
                </summary>
                <div className="space-y-4 border-t border-line p-5 text-[15px] leading-relaxed text-ink">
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
                  <p className="text-sm text-muted">Waktu mengisi {t.time}. Ulangi: {t.again.charAt(0).toLowerCase() + t.again.slice(1)}.</p>
                  <Link href={t.href} className={mine ? "btn-ghost w-full" : "btn-primary w-full"}>{mine ? "Lihat hasil saya" : locked(k) ? "Lihat tes ini" : "Isi tes ini"} <ArrowRight className="h-4 w-4" /></Link>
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
                <span className="shrink-0 text-sm font-semibold text-brand">{TESTS[k].name.replace("Tes ", "").replace(" Entrepreneur", "")} ›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="beda" className="mt-8 scroll-mt-20">
        <h2 className={H2}>Yang sering tertukar</h2>
        <div className="mt-3 space-y-3">
          {MIXUPS.map((m) => (
            <div key={m.a + m.b} className="card p-5">
              <p className="text-sm text-muted">{TESTS[m.a].emoji} {TESTS[m.a].name.replace("Tes ", "")} dan {TESTS[m.b].emoji} {TESTS[m.b].name.replace("Tes ", "")}</p>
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
        <p className="mt-2 text-[15px] leading-relaxed text-ink">Itu biasa. Misalnya Anda suka berjualan, tetapi nilai Pemasaran masih rendah. Artinya Anda suka, hanya belum terlatih. Ikuti Cek Posisi untuk memilih yang didahulukan, lalu pakai tes lain untuk memilih caranya.</p>
      </section>

      <p className="mt-6 text-center text-xs leading-relaxed text-muted">Kelima tes ini alat untuk mengenal diri, belum diuji secara ilmiah. Hasilnya tidak menentukan masa depan dan tidak menjamin penghasilan.</p>
    </div>
  );
}
