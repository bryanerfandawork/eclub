import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Crown, HelpCircle, Sparkles, Trophy } from "lucide-react";
import { Logo } from "@/components/logo";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { Phone, Tag } from "@/components/landing/fitur-ui";
import { PainCheck } from "@/components/landing/pain-check";
import { defaultAvatar, type AvatarConfig } from "@/lib/avatar";
import { aiConfigured } from "@/lib/ai";
import { couponInfo, DEFAULT_FEATURES, getFeatures, getSettings } from "@/lib/plans";
import { PRO_PERKS } from "@/lib/pro-ai";
import { rupiah } from "@/lib/format";
import { PARKIR_MOTOR, perDayPrice } from "@/lib/all-in-one";
import { FITUR_SECTIONS, type FItem, type FTier } from "@/lib/fitur-lengkap";
import { BAB, PAIN, RAGU_UMUM, TOKOH, type Ragu } from "@/lib/cerita-pengguna";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cerita Rina: dari capek tanpa arah sampai mimpi tercapai · EClub",
  description: "Ikuti perjalanan Rina, ibu dua anak penjual keripik, memakai EClub dari hari pertama sampai umroh bersama Ibu. Semua fitur EClub dan jawaban atas keraguan yang biasa muncul ada di sini.",
  alternates: { canonical: "/cerita" },
  openGraph: { title: "Cerita Rina bersama EClub", description: "Dari capek tanpa arah sampai mimpi tercapai. Mungkin ini cerita Anda juga.", url: "/cerita" },
};

/**
 * Halaman cerita perjalanan pengguna (21 Des 2026, Ridha): tokoh fiktif dari masalah → "ini aku banget" → daftar → sukses.
 * Isi di lib/cerita-pengguna.ts. Semua fitur lib/fitur-lengkap.ts harus disebut di salah satu bab; sisanya tampil di akhir.
 */

const AV: AvatarConfig = { ...defaultAvatar("P"), style: "hijab", hair: "#D4A53A", outfit: "#F3EDE4", name: "Tumbu" };

function RaguCard({ r }: { r: Ragu }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <p className="flex items-start gap-2 bg-paper px-4 py-3 text-[15px] font-bold text-heading">
        <span className="text-lg leading-none">😟</span>
        <span>&ldquo;{r.q}&rdquo;</span>
      </p>
      <p className="flex items-start gap-2 px-4 py-3 text-sm leading-relaxed text-ink">
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success text-white">
          <Check className="h-3.5 w-3.5" />
        </span>
        <span>{r.a}</span>
      </p>
    </div>
  );
}

export default async function CeritaPage() {
  const [features, settings] = await Promise.all([getFeatures(), getSettings()]);
  const ai = aiConfigured();
  const freeLimit = (key: string) => (features.find((f) => f.key === key) ?? DEFAULT_FEATURES.find((f) => f.key === key))?.free_limit ?? null;
  // Label paket sama dengan /fitur: mengikuti Admin > Paket.
  const tierOf = (it: FItem): FTier => (it.feature ? (freeLimit(it.feature) === 0 ? "Plus" : it.tier === "Plus" ? "Gratis + Plus" : it.tier) : it.tier);
  const all = new Map<string, FItem>();
  for (const s of FITUR_SECTIONS) for (const it of s.items) if (ai || !it.ai) all.set(it.t, { ...it, tier: tierOf(it), d: it.d.replace("{teamY}", String(Number(settings.team_max_yearly) || 15)) });
  const chapters = BAB.filter((b) => ai || !b.ai);
  const used = new Set(chapters.flatMap((b) => b.features));
  const sisa = [...all.values()].filter((it) => !used.has(it.t));
  const raguCount = chapters.reduce((n, b) => n + b.ragu.length, 0) + RAGU_UMUM.length;

  const coupon = couponInfo(settings);
  const promo = !!coupon.code && coupon.pct > 0;
  const listYearly = Number(settings.plus_price_yearly) || 0;
  const yearly = promo ? coupon.after(listYearly) : listYearly;
  const dayPrice = perDayPrice(yearly);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-paper pb-20 lg:pb-0">
      <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-10">
          <Link href="/" aria-label="Beranda EClub">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/fitur" className="btn hidden text-heading hover:bg-white sm:inline-flex">Semua fitur</Link>
            <Link href="/masuk" className="btn text-heading hover:bg-white">Masuk</Link>
            <Link href="/daftar" className="btn-primary">Daftar gratis</Link>
          </div>
        </div>
      </header>

      {/* Hero: kenalkan tokoh */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-deep via-brand to-brand-deep text-white">
        <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pt-12 pb-16 lg:grid-cols-[1.15fr_0.85fr] lg:px-10 lg:pt-20 lg:pb-24">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5 text-gold" /> Sebuah cerita, mungkin cerita Anda
            </span>
            <h1 className="mt-6 text-[36px] leading-[1.1] font-bold tracking-tight sm:text-[52px]">
              Kenalkan {TOKOH.name}.
              <br />
              <span className="text-gold">Capek setiap hari, tapi mimpinya diam di tempat.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-white/85 lg:mx-0">
              {TOKOH.age} tahun, {TOKOH.city}. {TOKOH.role}. Mimpinya: <b className="text-white">{TOKOH.dream}</b>. Ikuti 12 bulan perjalanannya bersama EClub, dari hari yang melelahkan sampai mimpinya tercapai.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <a href="#ini-aku" className="btn-gold px-7 py-3.5 text-[15px]">
                Mulai baca ceritanya <ArrowRight className="h-4 w-4" />
              </a>
              <Link href="/daftar" className="btn px-7 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">
                Langsung daftar gratis
              </Link>
            </div>
          </div>
          <div className="relative mx-auto flex flex-col items-center">
            <div className="relative max-w-[300px] rounded-3xl rounded-bl-md bg-white px-5 py-4 text-[15px] text-heading shadow-lift">
              💭 &ldquo;{BAB[0].thought}&rdquo;
            </div>
            <div className="mt-4 flex items-end gap-6">
              <TemanTumbuh a={AV} mood="lesu" size={110} stage={0} />
              <ArrowRight className="mb-10 h-6 w-6 text-gold" />
              <TemanTumbuh a={{ ...AV, wear: { head: "mahkota", item: "piala" } }} mood="girang" size={150} stage={9} />
            </div>
            <p className="mt-2 text-xs font-semibold text-white/70">Hari 1 → Bulan 12</p>
          </div>
        </div>
      </section>

      {/* Ini aku banget */}
      <section id="ini-aku" className="scroll-mt-20 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-5 lg:px-10">
          <div className="text-center">
            <p className="eyebrow">Sebelum mulai</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Mana yang <span className="text-brand">Anda banget?</span>
            </h2>
            <p className="mt-3 text-[15px] text-muted">Ini yang dirasakan Rina sebelum mengenal EClub.</p>
          </div>
          <div className="mt-8">
            <PainCheck items={PAIN} />
          </div>
        </div>
      </section>

      {/* Linimasa perjalanan */}
      <section className="py-16 lg:py-24">
        <div className="mx-auto max-w-5xl px-5 lg:px-10">
          <div className="text-center">
            <p className="eyebrow">12 bulan bersama EClub</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Perjalanan Rina, <span className="text-brand">langkah demi langkah.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[15px] text-muted">
              Di setiap langkah ada fitur yang menolong, dan ada keraguan yang mungkin juga muncul di kepala Anda. Semuanya kami jawab di sini ({raguCount} pertanyaan).
            </p>
            <div className="no-scrollbar mt-6 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center">
              {chapters.map((b) => (
                <a key={b.id} href={`#bab-${b.id}`} className="shrink-0 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-heading hover:border-brand/40 hover:text-brand">
                  {b.when}
                </a>
              ))}
            </div>
          </div>

          <ol className="relative mt-12 border-l-2 border-dashed border-gold/60 pl-6 sm:ml-10 sm:pl-12">
            {chapters.map((b) => {
              const feats = b.features.map((t) => all.get(t)).filter(Boolean) as FItem[];
              return (
                <li key={b.id} id={`bab-${b.id}`} className="relative scroll-mt-24 pb-16 last:pb-0">
                  <span className="absolute top-0 -left-[47px] grid h-[42px] w-[42px] place-items-center overflow-hidden rounded-full bg-gold-soft ring-4 ring-paper sm:-left-[75px] sm:h-[54px] sm:w-[54px]">
                    <TemanTumbuh a={AV} mood={b.mood} size={52} stage={b.stage} still />
                  </span>
                  <p className="inline-flex rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">{b.when}</p>
                  <h3 className="mt-3 text-2xl leading-tight font-bold tracking-tight text-heading sm:text-3xl">{b.title}</h3>
                  <p className="mt-4 text-[16px] leading-relaxed text-ink">{b.story}</p>
                  <p className="mt-4 rounded-2xl rounded-tl-md bg-gold-soft/70 px-4 py-3 text-[15px] text-heading italic">
                    💭 {TOKOH.name}: &ldquo;{b.thought}&rdquo;
                  </p>

                  {feats.length > 0 && (
                    <div className="mt-5">
                      <p className="text-xs font-bold tracking-widest text-brand uppercase">Fitur yang menolong</p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {feats.map((it) => (
                          <span key={it.t} title={it.d} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink">
                            {it.t}
                            <Tag tier={it.tier} />
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {b.id === "bulan5" && (
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {PRO_PERKS.slice(0, 6).map((p) => (
                        <p key={p.title} className="rounded-xl bg-white px-3 py-2 text-xs text-muted ring-1 ring-line">
                          <b className="text-heading">
                            {p.emoji} {p.title}
                          </b>{" "}
                          · {p.desc}
                        </p>
                      ))}
                    </div>
                  )}

                  {b.shots.length > 0 && (
                    <div className="no-scrollbar -mr-5 mt-6 flex snap-x gap-4 overflow-x-auto pr-5 pb-2">
                      {b.shots.map((sh) => (
                        <Phone key={sh.src} src={sh.src} cap={sh.cap} w="w-[170px] sm:w-[190px]" />
                      ))}
                    </div>
                  )}

                  {b.ragu.length > 0 && (
                    <div className="mt-6 space-y-3">
                      <p className="flex items-center gap-1.5 text-xs font-bold tracking-widest text-brand uppercase">
                        <HelpCircle className="h-3.5 w-3.5" /> Keraguan yang muncul
                      </p>
                      {b.ragu.map((r) => (
                        <RaguCard key={r.q} r={r} />
                      ))}
                    </div>
                  )}

                  {b.win && (
                    <p className="mt-6 flex items-start gap-2 rounded-2xl bg-success/10 px-4 py-3 text-[15px] font-semibold text-success">
                      <Trophy className="mt-0.5 h-4 w-4 shrink-0" /> {b.win}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>

          {sisa.length > 0 && (
            <div className="mt-12 rounded-2xl border border-line bg-white p-5">
              <p className="font-bold text-heading">Dan masih ada lagi</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {sisa.map((it) => (
                  <span key={it.t} title={it.d} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-ink">
                    {it.t}
                    <Tag tier={it.tier} />
                  </span>
                ))}
              </div>
            </div>
          )}

          <p className="mt-10 text-center text-xs text-muted">Rina adalah tokoh ilustrasi untuk menggambarkan cara memakai EClub. Hasil setiap orang berbeda, tergantung usaha dan keadaannya masing-masing.</p>
        </div>
      </section>

      {/* Pertanyaan lain */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-3xl px-5 lg:px-10">
          <h2 className="text-center text-3xl font-bold tracking-tight text-heading">Masih ada yang mengganjal?</h2>
          <div className="mt-8 space-y-3">
            {RAGU_UMUM.map((r) => (
              <RaguCard key={r.q} r={r} />
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-muted">
            Ingin melihat semua fitur dengan gambar layarnya?{" "}
            <Link href="/fitur" className="font-semibold text-brand underline">
              Buka halaman Semua Fitur
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Giliran Anda */}
      <section className="px-5 py-16">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-brand px-6 py-14 text-center text-white shadow-lift sm:px-12">
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative flex justify-center">
            <TemanTumbuh a={{ ...defaultAvatar("L"), outfit: "#D4A53A", name: "Tumbu" }} mood="kangen" size={96} stage={1} />
          </div>
          <h2 className="relative mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Cerita berikutnya milik Anda.</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-white/80">
            Hari 1 Rina dimulai dari satu link. Hari 1 Anda bisa dimulai sekarang: daftar gratis, tulis satu mimpi, dan biarkan Tumbu menemani setiap langkahnya.
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/daftar" className="btn-gold px-8 py-3.5 text-[15px]">
              Daftar gratis sekarang <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/#paket" className="btn px-8 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">
              <Crown className="h-4 w-4 text-gold" /> Lihat harga
            </Link>
          </div>
          {dayPrice > 0 && (
            <p className="relative mt-5 text-sm text-white/75">
              Gratis selamanya untuk dasarnya. Semua fitur Plus cukup <b className="text-gold">{rupiah(dayPrice)}/hari</b>
              {promo ? ` dengan kupon ${coupon.code}` : ""}
              {dayPrice < PARKIR_MOTOR ? ", lebih murah dari sekali bayar parkir motor" : ""}.
            </p>
          )}
        </div>
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row lg:px-10">
          <Logo />
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/" className="hover:text-brand">Beranda</Link>
            <Link href="/fitur" className="hover:text-brand">Semua fitur</Link>
            <Link href="/etalase" className="hover:text-brand">Etalase Member</Link>
            <Link href="/kelas" className="hover:text-brand">Kelas</Link>
            <Link href="/kontak" className="hover:text-brand">Kontak</Link>
          </div>
          <p>© {new Date().getFullYear()} EClub Indonesia</p>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 p-3 backdrop-blur lg:hidden">
        <Link href="/daftar" className="btn-primary w-full py-3.5 text-[15px]">
          Mulai cerita saya, gratis <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
