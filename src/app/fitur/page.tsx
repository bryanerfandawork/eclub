import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Crown, Link2, MessageCircle, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { DevicesMockup } from "@/components/landing/devices";
import { Phone, Tag } from "@/components/landing/fitur-ui";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { defaultAvatar, type AvatarConfig } from "@/lib/avatar";
import { aiConfigured } from "@/lib/ai";
import { couponInfo, DEFAULT_FEATURES, getFeatures, getSettings, quranOn } from "@/lib/plans";
import { PRO_PERKS } from "@/lib/pro-ai";
import { rupiah } from "@/lib/format";
import { AIO_KEYS, allInOne, PARKIR_MOTOR, perDayPrice } from "@/lib/all-in-one";
import { FITUR_ALUR, FITUR_GANTI, FITUR_SECTIONS, FITUR_SEHARI, type FItem, type FSection, type FTier } from "@/lib/fitur-lengkap";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Semua Fitur EClub, Selengkap-lengkapnya",
  description: "Mimpi, Hari ini, Tantangan, Teman Tumbuh, Keuangan, Aktivitas & tim, Acara, Linimasa, Bisnisku, CV, kelas, Pro AI, dan backup. Semua fitur EClub dalam satu halaman, lengkap dengan gambar dan keterkaitannya.",
  alternates: { canonical: "/fitur" },
  openGraph: { title: "Semua Fitur EClub", description: "Satu aplikasi untuk bertumbuh: mimpi, uang, tim, usaha, dan diri Anda. Lihat semua fiturnya di sini.", url: "/fitur" },
};

/**
 * Halaman "Semua fitur lengkap" (21 Des 2026, Ridha): link terpisah dari halaman depan, boleh panjang.
 * Isi di lib/fitur-lengkap.ts, gambar layar asli (data contoh) di public/fitur/. Label paket mengikuti Admin > Paket.
 */

const AV: AvatarConfig = { ...defaultAvatar("P"), style: "hijab", hair: "#D4A53A", outfit: "#F3EDE4", name: "Tumbu", wear: { item: "piala" } };
const AV_L: AvatarConfig = { ...defaultAvatar("L"), outfit: "#D4A53A", name: "Tumbu", wear: { head: "peci" } };

function ItemCard({ it, dark = false }: { it: FItem; dark?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${dark ? "bg-white/[0.07] ring-1 ring-white/10" : "border border-line bg-white shadow-soft"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`flex items-start gap-2 text-[15px] font-bold ${dark ? "text-white" : "text-heading"}`}>
          <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? "text-gold" : "text-success"}`} />
          <span>
            {it.t}
            {it.baru && <span className="ml-1.5 inline-block rounded-full bg-gold px-1.5 py-0.5 align-middle text-[10px] leading-none font-bold text-brand-deep">Baru</span>}
          </span>
        </p>
        <Tag tier={it.tier} dark={dark} />
      </div>
      <p className={`mt-1.5 pl-6 text-sm leading-relaxed ${dark ? "text-white/70" : "text-muted"}`}>{it.d}</p>
    </div>
  );
}

function SectionBlock({ s, idx, items, navOf }: { s: FSection; idx: number; items: FItem[]; navOf: (id: string) => { emoji: string; nav: string } | undefined }) {
  const alt = idx % 2 === 1;
  return (
    <section id={s.id} className={`scroll-mt-28 py-16 lg:py-24 ${alt ? "bg-white" : ""}`}>
      <div className="mx-auto max-w-6xl px-5 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div>
            <p className="eyebrow">
              {s.emoji} {s.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-heading sm:text-4xl">
              {s.title} <span className="text-brand">{s.accent}</span>
            </h2>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">{s.desc}</p>
          </div>
          {s.ease.length > 0 && (
            <ul className="space-y-2 rounded-2xl bg-gold-soft/60 p-4 text-sm text-heading">
              <li className="text-[11px] font-bold tracking-widest text-brand uppercase">Kenapa mudah</li>
              {s.ease.map((e) => (
                <li key={e} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {e}
                </li>
              ))}
            </ul>
          )}
        </div>

        {s.shots.length > 0 && (
          <div className="no-scrollbar -mx-5 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-2 lg:mx-0 lg:justify-center lg:gap-4 lg:overflow-visible lg:px-0">
            {s.shots.map((sh) => (
              <Phone key={sh.src} src={sh.src} cap={sh.cap} w={s.shots.length >= 5 ? "w-[200px] lg:w-[164px]" : "w-[210px] sm:w-[230px]"} />
            ))}
          </div>
        )}

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <ItemCard key={it.t} it={it} />
          ))}
        </div>

        {s.links.length > 0 && (
          <div className="mt-8 rounded-2xl border border-dashed border-brand/30 bg-paper/70 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-heading">
              <Link2 className="h-4 w-4 text-brand" /> Tersambung otomatis dengan
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {s.links.map((l) => {
                const n = navOf(l.to);
                if (!n) return null;
                return (
                  <a key={l.to + l.t} href={`#${l.to}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink transition hover:border-brand/40 hover:text-brand">
                    <b>
                      {n.emoji} {n.nav}
                    </b>
                    <span className="text-muted">· {l.t}</span>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default async function FiturLengkap() {
  const [features, settings] = await Promise.all([getFeatures(), getSettings()]);
  const ai = aiConfigured();
  const quran = quranOn(settings);
  const freeLimit = (key: string) => (features.find((f) => f.key === key) ?? DEFAULT_FEATURES.find((f) => f.key === key))?.free_limit ?? null;
  const keys = [...new Set(FITUR_SECTIONS.flatMap((s) => s.items.map((i) => i.feature).filter(Boolean) as string[]))];
  const plusOnly = keys.filter((k) => freeLimit(k) === 0);
  const teamY = Number(settings.team_max_yearly) || 15;
  const waHour = `${String(Math.min(10, Math.max(4, Number(settings.wa_morning_hour) || 6))).padStart(2, "0")}.00`;
  // Label paket mengikuti Admin > Paket: Gratis 0 = Plus; bila Gratis dibuka, fitur "Plus" tampil "Gratis + Plus".
  const tierOf = (it: FItem): FTier => (it.feature ? (plusOnly.includes(it.feature) ? "Plus" : it.tier === "Plus" ? "Gratis + Plus" : it.tier) : it.tier);
  const itemsOf = (s: FSection) => s.items.filter((i) => (ai || !i.ai) && (quran || !i.quran)).map((i) => ({ ...i, tier: tierOf(i), d: i.d.replace("{teamY}", String(teamY)) }));
  const sections = FITUR_SECTIONS.filter((s) => ai || !s.ai).map((s) => (quran ? s : { ...s, shots: s.shots.filter((x) => !x.quran) }));
  const navOf = (id: string) => sections.find((s) => s.id === id);
  const total = sections.reduce((n, s) => n + itemsOf(s).length, 0) + (ai ? PRO_PERKS.length : 0);
  const totalRound = Math.floor(total / 10) * 10;
  const aio = allInOne(ai, [...new Set([...plusOnly, ...AIO_KEYS.filter((k) => freeLimit(k) === 0)])], quran);
  const baru = sections.map((s) => ({ s, items: itemsOf(s).filter((i) => i.baru) })).filter((g) => g.items.length > 0);
  const proSection = sections.find((s) => s.id === "pro-ai");
  const amanSection = sections.find((s) => s.id === "aman");
  const mainSections = sections.filter((s) => s.id !== "pro-ai" && s.id !== "aman");

  // Harga (sama dengan halaman depan): harga normal lalu harga setelah kupon umum bila aktif.
  const coupon = couponInfo(settings);
  const promo = !!coupon.code && coupon.pct > 0;
  const listMonthly = Number(settings.plus_price_monthly) || 0;
  const listYearly = Number(settings.plus_price_yearly) || 0;
  const monthly = promo ? coupon.after(listMonthly) : listMonthly;
  const yearly = promo ? coupon.after(listYearly) : listYearly;
  const proListM = Number(settings.pro_price_monthly) || 0;
  const proM = promo ? coupon.after(proListM) : proListM;
  const dayPrice = perDayPrice(yearly);
  const dayNote = promo ? ` dengan kupon ${coupon.code}` : "";

  // Peta keterkaitan: Mimpi di tengah, fitur lain mengelilingi.
  const hub = [
    ["hari-ini", "☀️", "Hari ini"],
    ["tantangan", "🔥", "Tantangan"],
    ["keuangan", "💰", "Keuangan"],
    ["aktivitas", "🗂️", "Aktivitas"],
    ["bisnisku", "🏪", "Bisnisku"],
    ["acara-linimasa", "📅", "Acara"],
    ["karier", "🎓", "Karier"],
    ["teman-tumbuh", "🌱", "Teman Tumbuh"],
    ...(ai ? [["pro-ai", "✨", "Pro AI"]] : []),
  ];
  const R = 41;
  const pos = hub.map((_, i) => {
    const a = (i / hub.length) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) };
  });

  return (
    <div className="min-h-dvh overflow-x-hidden bg-paper pb-20 lg:pb-0">
      <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-10">
          <Link href="/" aria-label="Beranda EClub">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <a href="#paket" className="btn hidden text-heading hover:bg-white sm:inline-flex">Harga</a>
            <Link href="/masuk" className="btn text-heading hover:bg-white">Masuk</Link>
            <Link href="/daftar" className="btn-primary">Daftar gratis</Link>
          </div>
        </div>
        <nav aria-label="Bagian fitur" className="no-scrollbar mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-5 pb-2.5 lg:justify-center lg:px-10">
          {[...sections.map((s) => [s.id, s.emoji, s.nav]), ["sehari", "🕘", "Sehari"], ["paket", "👑", "Harga"]].map(([id, e, n]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-heading transition hover:border-brand/40 hover:text-brand">
              {e} {n}
            </a>
          ))}
        </nav>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-deep via-brand to-brand-deep text-white">
        <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 pb-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pt-20 lg:pb-24">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5 text-gold" /> Semua fitur, tanpa ada yang disembunyikan
            </span>
            <h1 className="mt-6 text-[36px] leading-[1.08] font-bold tracking-tight sm:text-[54px]">
              {totalRound}+ fitur.
              <br />
              <span className="text-gold">Satu aplikasi. Saling tersambung.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-white/85 lg:mx-0">
              Ini daftar lengkap isi EClub: mimpi, rutinitas harian, tantangan, keuangan, tim, usaha, karier, sampai game yang membuat Anda rajin. Lengkap dengan gambar layar asli dan cara setiap fitur saling membantu.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-2 text-center sm:max-w-md lg:mx-0">
              {[
                [`${totalRound}+`, "fitur"],
                [String(sections.length), "bagian besar"],
                ["1", "akun saja"],
              ].map(([n, t]) => (
                <div key={t} className="rounded-2xl bg-white/10 px-2 py-3 ring-1 ring-white/15">
                  <p className="text-2xl font-bold text-gold">{n}</p>
                  <p className="text-xs text-white/75">{t}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link href="/daftar" className="btn-gold px-7 py-3.5 text-[15px]">
                Daftar gratis sekarang <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/cerita" className="btn px-7 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">
                📖 Baca cerita pemakainya
              </Link>
            </div>
            {dayPrice > 0 && (
              <p className="mt-4 text-sm text-white/75">
                <b className="text-white">Gratis selamanya</b> untuk dasarnya. Semua fitur Plus cukup <b className="text-gold">{rupiah(dayPrice)}/hari</b>
                {dayNote}.
              </p>
            )}
          </div>
          <div className="relative mx-auto flex h-[430px] w-full max-w-[460px] items-center justify-center sm:h-[500px]">
            <div className="absolute left-0 top-10 hidden sm:block">
              <Phone src="keuangan" w="w-[170px]" tilt="-rotate-6" />
            </div>
            <div className="absolute right-0 top-10 hidden sm:block">
              <Phone src="task" w="w-[170px]" tilt="rotate-6" />
            </div>
            <div className="relative z-10">
              <Phone src="taman" w="w-[200px] sm:w-[215px]" />
            </div>
            <span className="absolute bottom-6 left-1 z-20 rounded-2xl bg-white px-3 py-2 text-xs font-bold text-heading shadow-lift sm:left-6">
              💰 Catat cukup diketik
            </span>
            <span className="absolute top-4 right-1 z-20 rounded-2xl bg-white px-3 py-2 text-xs font-bold text-heading shadow-lift sm:right-6">
              🎉 Misi selesai · <span className="text-brand">+5 poin</span>
            </span>
          </div>
        </div>
      </section>

      {/* Ganti banyak aplikasi */}
      <section className="border-b border-line bg-white py-14">
        <div className="mx-auto max-w-5xl px-5 text-center lg:px-10">
          <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Biasanya butuh {FITUR_GANTI.length}+ aplikasi berbeda. Di EClub cukup satu.</h2>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] text-muted">Tidak perlu pindah-pindah aplikasi, tidak perlu mencatat dua kali, dan tidak perlu banyak langganan.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {FITUR_GANTI.map((t) => (
              <span key={t} className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm text-muted line-through decoration-brand/60">
                {t}
              </span>
            ))}
          </div>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white shadow-lift">
            <Sparkles className="h-4 w-4 text-gold" /> Semuanya di EClub{ai ? ", plus asisten AI pribadi" : ""}
          </p>
        </div>
      </section>

      {/* Yang baru: otomatis dari item bertanda `baru` di lib/fitur-lengkap.ts */}
      {baru.length > 0 && (
        <section id="baru" className="scroll-mt-28 bg-gold-soft/50 py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-[1.1fr_0.9fr] lg:px-10">
            <div>
              <p className="eyebrow">✨ Yang baru di EClub</p>
              <h2 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-heading sm:text-4xl">
                EClub terus tumbuh, <span className="text-brand">supaya Anda makin mudah konsisten.</span>
              </h2>
              <div className="mt-6 space-y-4">
                {baru.map((g) => (
                  <div key={g.s.id}>
                    <p className="text-xs font-bold text-muted">
                      {g.s.emoji} {g.s.nav}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {g.items.map((it) => (
                        <a key={it.t} href={`#${g.s.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-heading transition hover:border-brand/40 hover:text-brand">
                          {it.t} <Tag tier={it.tier} />
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-center gap-4">
              <Phone src="ikhtiar" cap="Ikhtiar Langit" w="w-[150px] sm:w-[210px]" />
              <Phone src="ringkasan" cap="Ringkasan buku usaha" w="w-[150px] sm:w-[210px]" />
            </div>
          </div>
        </section>
      )}

      {/* Peta keterkaitan + alur nyata */}
      <section id="terhubung" className="scroll-mt-28 py-16 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Kenapa terasa ringan</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Satu catatan, <span className="text-brand">semua fitur ikut bergerak.</span>
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">Semua fitur EClub berpusat pada mimpi Anda dan saling mengisi. Catat sekali di satu tempat, fitur lain ikut diperbarui sendiri.</p>
          </div>

          <div className="mt-10 grid items-center gap-10 lg:grid-cols-2">
            <div className="relative mx-auto aspect-square w-full max-w-[440px]">
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
                <circle cx="50" cy="50" r={R} fill="none" stroke="#c6a15b" strokeOpacity="0.35" strokeWidth="0.4" strokeDasharray="1.2 1.2" />
                {pos.map((p, i) => (
                  <line key={i} x1="50" y1="50" x2={p.x} y2={p.y} stroke="#8b2220" strokeOpacity="0.25" strokeWidth="0.5" strokeDasharray="1 1.2" />
                ))}
              </svg>
              <div className="absolute top-1/2 left-1/2 flex h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full bg-gradient-to-b from-brand to-brand-deep text-center text-white shadow-lift ring-8 ring-gold/20">
                <TemanTumbuh a={AV} mood="girang" size={64} />
                <p className="-mt-1 text-xs font-bold sm:text-sm">💎 Mimpi Anda</p>
              </div>
              {hub.map(([id, e, n], i) => (
                <a
                  key={id}
                  href={`#${id}`}
                  style={{ left: `${pos[i].x}%`, top: `${pos[i].y}%` }}
                  className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl border border-line bg-white px-2.5 py-2 text-center shadow-soft transition hover:-translate-y-[55%] hover:border-brand/40"
                >
                  <span className="text-xl sm:text-2xl">{e}</span>
                  <span className="text-[10px] font-bold whitespace-nowrap text-heading sm:text-xs">{n}</span>
                </a>
              ))}
            </div>

            <div className="space-y-4">
              {FITUR_ALUR.map((a) => (
                <div key={a.title} className="card p-4 sm:p-5">
                  <p className="text-sm font-bold text-heading">{a.title}</p>
                  <ol className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                    {a.steps.map((st, i) => (
                      <li key={st.t} className="flex items-center gap-1.5">
                        <span className="rounded-xl bg-paper px-2.5 py-1.5 font-semibold text-ink ring-1 ring-line">
                          {st.e} {st.t}
                        </span>
                        {i < a.steps.length - 1 && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-gold" />}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bagian fitur satu per satu */}
      {mainSections.map((s, i) => (
        <SectionBlock key={s.id} s={s} idx={i + 1} items={itemsOf(s)} navOf={navOf} />
      ))}

      {/* Pro AI */}
      {proSection && (
        <section id="pro-ai" className="relative scroll-mt-28 overflow-hidden bg-gradient-to-br from-brand-deep via-brand-deep to-brand py-16 text-white lg:py-24">
          <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
            <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-gold ring-1 ring-white/15">
                  <Sparkles className="h-3.5 w-3.5" /> {proSection.eyebrow}
                </p>
                <h2 className="mt-5 text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
                  {proSection.title}
                  <br />
                  <span className="text-gold">{proSection.accent}</span>
                </h2>
                <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/80">{proSection.desc}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {proSection.ease.map((e) => (
                    <span key={e} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 ring-1 ring-white/15">
                      ✓ {e}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-end justify-center gap-4">
                <div className="hidden sm:block">
                  <Phone src="asisten" w="w-[190px]" />
                </div>
                <div className="w-full max-w-[300px] overflow-hidden rounded-3xl bg-[#ECE5DD] text-[13px] text-ink shadow-lift">
                  <div className="flex items-center gap-2 bg-[#075E54] px-4 py-3 text-white">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-xs font-bold text-brand">EC</span>
                    <span>
                      <span className="block text-sm font-bold">EClub</span>
                      <span className="block text-[11px] text-white/70">online</span>
                    </span>
                    <MessageCircle className="ml-auto h-4 w-4 text-white/70" />
                  </div>
                  <div className="space-y-2 p-3">
                    <div className="max-w-[90%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">
                      <p>Selamat pagi, Rina ☀️</p>
                      <p className="mt-1.5 font-bold">📝 Hari ini</p>
                      <p>1. Posting promo keripik</p>
                      <p>2. Kirim proposal ke klien</p>
                      <p className="mt-1 text-right text-[10px] text-muted">{waHour}</p>
                    </div>
                    <div className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#DCF8C6] px-3 py-2 shadow-sm">selesai 1, catat jualan 350rb</div>
                    <div className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">✅ Promo keripik selesai. ✍️ Pemasukan Rp350.000 tersimpan. Tumbu senang!</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PRO_PERKS.map((p) => (
                <div key={p.title} className="rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
                  <p className="font-bold">
                    {p.emoji} {p.title}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/70">{p.desc}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-2">
              {proSection.links.map((l) => {
                const n = navOf(l.to);
                return n ? (
                  <a key={l.to} href={`#${l.to}`} className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/85 ring-1 ring-white/15 hover:bg-white/15">
                    <b className="text-white">
                      {n.emoji} {n.nav}
                    </b>{" "}
                    · {l.t}
                  </a>
                ) : null;
              })}
            </div>
            <p className="mt-8 rounded-2xl bg-white/10 px-4 py-3 text-sm text-white/90 ring-1 ring-white/15">
              <b className="text-gold">Sudah termasuk semua fitur Plus.</b>
              {proM > 0 && (
                <>
                  {" "}Mulai <b className="text-lg text-white">{rupiah(proM)}</b>/bulan{promo ? <> <s className="text-white/50">{rupiah(proListM)}</s> dengan kupon</> : ""}.
                </>
              )}
            </p>
          </div>
        </section>
      )}

      {/* Aman & mudah */}
      {amanSection && (
        <section id="aman" className="scroll-mt-28 py-16 lg:py-24">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <div className="mx-auto max-w-2xl text-center">
              <p className="eyebrow">
                {amanSection.emoji} {amanSection.eyebrow}
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
                {amanSection.title} <span className="text-brand">{amanSection.accent}</span>
              </h2>
              <p className="mt-4 text-[17px] leading-relaxed text-muted">{amanSection.desc}</p>
            </div>
            <div className="mt-10">
              <DevicesMockup />
            </div>
            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {itemsOf(amanSection).map((it) => (
                <ItemCard key={it.t} it={it} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Sehari bersama EClub */}
      <section id="sehari" className="scroll-mt-28 bg-white py-16 lg:py-24">
        <div className="mx-auto max-w-4xl px-5 lg:px-10">
          <div className="text-center">
            <p className="eyebrow">Sehari bersama EClub</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Dari bangun tidur sampai tidur lagi, <span className="text-brand">semua sudah diurus.</span>
            </h2>
          </div>
          <ol className="relative mt-10 space-y-4 border-l-2 border-dashed border-gold/50 pl-6 sm:ml-20">
            {FITUR_SEHARI.filter((r) => ai || !r.ai).map((r) => (
              <li key={r.jam + r.t} className="relative">
                <span className="absolute top-3 -left-[33px] h-4 w-4 rounded-full bg-brand ring-4 ring-gold-soft" />
                <span className="absolute top-2.5 -left-[110px] hidden w-16 text-right text-sm font-bold text-brand sm:block">{r.t.startsWith("Ringkasan pagi") ? waHour : r.jam}</span>
                <div className="card flex items-start justify-between gap-3 p-4">
                  <div>
                    <p className="text-xs font-bold text-brand sm:hidden">{r.t.startsWith("Ringkasan pagi") ? waHour : r.jam}</p>
                    <p className="font-bold text-heading">{r.t}</p>
                    <p className="mt-0.5 text-sm text-muted">{r.d}</p>
                  </div>
                  {r.tier && <Tag tier={r.tier} />}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Daftar ringkas semua fitur (sumber sama dengan halaman depan) */}
      <section id="daftar" className="scroll-mt-28 py-16 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Ringkasan</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Semua dalam satu genggaman</h2>
            <p className="mt-3 text-[15px] text-muted">Tanpa label = bisa dipakai gratis (dengan batas wajar).</p>
          </div>
          <div className="mt-10 gap-4 sm:columns-2 lg:columns-3">
            {aio.map((g) => (
              <div key={g.title} className="card mb-4 break-inside-avoid p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-xl">{g.emoji}</span>
                  <div>
                    <h3 className="font-bold text-heading">{g.title}</h3>
                    <p className="text-xs text-muted">Pengganti: {g.replaces}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {g.items.map((it) => (
                    <span key={it.name} className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-1 text-xs text-ink">
                      {it.name}
                      {it.tier && it.tier !== "Gratis" && <Tag tier={it.tier} />}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Harga ringkas */}
      <section id="paket" className="scroll-mt-28 bg-white py-16 lg:py-24">
        <div className="mx-auto max-w-5xl px-5 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Worth it?</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Semua fitur di atas, <span className="text-brand">mulai gratis.</span>
            </h2>
            {dayPrice > 0 && (
              <p className="mt-4 text-[17px] text-muted">
                Plus tahunan hanya <b className="text-heading">{rupiah(dayPrice)} per hari</b>
                {dayNote}
                {dayPrice < PARKIR_MOTOR ? ", lebih murah dari sekali bayar parkir motor" : ""}. Anggota tim, pasangan, dan karyawan cukup akun gratis.
              </p>
            )}
          </div>
          <div className={`mt-10 grid gap-4 ${ai && proM ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
            <div className="card p-6">
              <p className="text-sm font-bold text-heading">EClub Gratis</p>
              <p className="mt-2 text-3xl font-bold text-heading">Rp0</p>
              <p className="mt-1 text-sm text-muted">Selamanya, tanpa kartu kredit.</p>
              <ul className="mt-5 space-y-2 text-sm text-ink">
                {["Teman Tumbuh, misi & poin", "1 mimpi bergambar, Growth Stage & tahap SEF", "Hari ini, kartu geser, Sekarang ngapain?, syukur & diary", ...(freeLimit("challenge") === 0 ? ["Kebiasaan baik"] : ["Tantangan dengan Mode Fokus + pengingat waktu sholat"]), "Catat keuangan cukup diketik", "Aktivitas sendiri & ikut tim yang mengundang", "Backup manual ke Google Drive"].map((t) => (
                  <li key={t} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t}
                  </li>
                ))}
              </ul>
              <Link href="/daftar" className="btn-ghost mt-6 w-full py-3">
                Daftar gratis
              </Link>
            </div>
            <div className="relative rounded-2xl bg-brand p-6 text-white shadow-lift ring-4 ring-gold/40">
              <span className="absolute -top-3 left-6 rounded-full bg-gold px-3 py-1 text-[11px] font-bold text-brand-deep">Paling banyak dipilih</span>
              <p className="flex items-center gap-1.5 text-sm font-bold">
                <Crown className="h-4 w-4 text-gold" /> EClub Plus
              </p>
              {yearly > 0 ? (
                <>
                  <p className="mt-2 text-3xl font-bold">
                    {rupiah(yearly)}
                    <span className="text-base font-medium text-white/70">/tahun</span>
                  </p>
                  <p className="mt-1 text-sm text-white/75">
                    {promo && listYearly > yearly ? (
                      <>
                        <s>{rupiah(listYearly)}</s> dengan kupon ·{" "}
                      </>
                    ) : null}
                    atau {rupiah(monthly)}/bulan
                  </p>
                </>
              ) : (
                <p className="mt-2 text-3xl font-bold">Plus</p>
              )}
              <ul className="mt-5 space-y-2 text-sm">
                {["Semua fitur Gratis tanpa batas", "Beberapa tantangan sekaligus, lama bebas + laporan PDF", `Aktivitas bersama tim hingga ${teamY} anggota`, "Checklist + bukti, ACC atasan, laporan PDF/PPT", "Bisnisku: kasir, stok, produksi, gaji, pajak", "Keuangan lengkap + laporan PDF/Excel", "Teman Tumbuh penuh, Ikhtiar Langit lengkap dengan amalan harian tanpa batas + Game Doa & Afirmasi", "Acara, Google Calendar, Linimasa, CV", "Backup otomatis ke Google Drive"].map((t) => (
                  <li key={t} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {t}
                  </li>
                ))}
              </ul>
              <Link href="/daftar?next=/beli/plus" className="btn-gold mt-6 w-full py-3">
                Pilih Plus <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {ai && proM > 0 && (
              <div className="card p-6 ring-1 ring-gold/40">
                <p className="flex items-center gap-1.5 text-sm font-bold text-heading">
                  <Sparkles className="h-4 w-4 text-gold" /> EClub Pro AI
                </p>
                <p className="mt-2 text-3xl font-bold text-heading">
                  {rupiah(proM)}
                  <span className="text-base font-medium text-muted">/bulan</span>
                </p>
                <p className="mt-1 text-sm text-muted">{promo && proListM > proM ? <><s>{rupiah(proListM)}</s> dengan kupon</> : "Semua isi Plus + asisten AI"}</p>
                <ul className="mt-5 space-y-2 text-sm text-ink">
                  {["Semua fitur Plus", ...PRO_PERKS.slice(0, 5).map((p) => p.title)].map((t) => (
                    <li key={t} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t}
                    </li>
                  ))}
                </ul>
                <Link href="/daftar?next=/beli/pro" className="btn-primary mt-6 w-full py-3">
                  Pilih Pro AI
                </Link>
              </div>
            )}
          </div>
          <p className="mt-6 text-center text-sm text-muted">
            Perbandingan lengkap Gratis, Plus & Pro AI ada di{" "}
            <Link href="/#paket" className="font-semibold text-brand underline">
              halaman harga
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Ajakan akhir */}
      <section className="px-5 py-16">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-brand px-6 py-14 text-center text-white shadow-lift sm:px-12">
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative flex justify-center">
            <TemanTumbuh a={AV_L} mood="girang" size={96} />
          </div>
          <h2 className="relative mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Semua ini menunggu Anda.</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-white/80">Daftar gratis dalam 1 menit, tulis mimpi pertama, dan rasakan sendiri betapa ringannya bertumbuh dengan satu aplikasi.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/daftar" className="btn-gold px-8 py-3.5 text-[15px]">
              Daftar gratis sekarang <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/" className="btn px-8 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">
              Kembali ke beranda
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row lg:px-10">
          <Logo />
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/" className="hover:text-brand">Beranda</Link>
            <Link href="/cerita" className="hover:text-brand">Cerita Rina</Link>
            <Link href="/etalase" className="hover:text-brand">Etalase Member</Link>
            <Link href="/kelas" className="hover:text-brand">Kelas</Link>
            <Link href="/artikel" className="hover:text-brand">Artikel</Link>
            <Link href="/kolaborasi" className="hover:text-brand">Kolaborasi</Link>
            <Link href="/kontak" className="hover:text-brand">Kontak</Link>
          </div>
          <p>© {new Date().getFullYear()} EClub Indonesia</p>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 p-3 backdrop-blur lg:hidden">
        <div className="flex gap-2">
          <Link href="/daftar" className="btn-primary flex-1 py-3.5 text-[15px]">
            Daftar gratis <ArrowRight className="h-4 w-4" />
          </Link>
          <a href="#paket" className="btn-gold px-4 py-3.5 text-[15px]">
            <Crown className="h-4 w-4" /> Harga
          </a>
        </div>
      </div>
    </div>
  );
}
