import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Gift, Infinity as Forever, Lock, MessageCircle, Ticket, Trophy } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { KomisiCalc, type CalcPlan } from "@/components/landing/komisi-calc";
import { aiConfigured } from "@/lib/ai";
import { type AvatarConfig, defaultAvatar } from "@/lib/avatar";
import { rupiah } from "@/lib/format";
import { getMe } from "@/lib/me";
import { couponInfo, getSettings } from "@/lib/plans";
import { SEBUTAN_AFFILIATE } from "@/lib/sebutan";
import { isDemoMode } from "@/lib/supabase/config";
import { waGroupsOn } from "@/lib/wa-group";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bagikan kebaikan, dapatkan keuntungan · Program Affiliate EClub",
  description: "Merasa terbantu EClub? Ceritakan ke teman. Teman Anda hemat, Anda mendapat komisi dari pembeliannya. Aturannya terbuka dan mudah dipahami.",
  alternates: { canonical: "/ajak-tumbuh" },
  openGraph: { title: "Bagikan kebaikan, dapatkan keuntungan", description: "Teman Anda hemat dan terbantu, Anda mendapat komisi dari pembeliannya.", url: "/ajak-tumbuh" },
};

const L = defaultAvatar("L");
const P = defaultAvatar("P");
/** Karakter di halaman ini. Namanya hanya tokoh contoh. */
const RINA: AvatarConfig = { ...P, name: "Rina", style: "hijab", hair: "#D4A53A", outfit: "#F3EDE4" };
const JOKO: AvatarConfig = { ...L, name: "Joko", skin: "#D69C6E", outfit: "#2F4A3A", wear: { head: "topi_pet" } };
const DINI: AvatarConfig = { ...P, name: "Dini", style: "kuncir", outfit: "#E07A3F" };
const ARI: AvatarConfig = { ...L, name: "Ari", style: "jambul", outfit: "#4A5D8A", wear: { item: "tas" } };
const PENJUAL: AvatarConfig = { ...P, name: "Penjual", style: "hijab", hair: "#8B2220", outfit: "#F3EDE4", wear: { item: "celengan" } };
const MAHASISWA: AvatarConfig = { ...L, name: "Mahasiswa", wear: { head: "topi_wisuda", face: "kacamata", item: "buku" } };
const KETUA: AvatarConfig = { ...L, name: "Ketua tim", skin: "#B67A4E", wear: { body: "batik" } };

/**
 * Halaman ajakan calon affiliate (25 Des 2026, Ridha). Pesan utama: merasakan manfaat dulu, baru berbagi.
 * Aturan tulisan: tanpa janji penghasilan, tanpa testimoni karangan, Bonus Bertumbuh (tingkat 2 dan 3) dijelaskan apa adanya.
 * Kata "jaringan" dan "MLM" tidak dipakai (Ridha, 25 Des 2026).
 * Semua angka dari Admin > Paket. Aturan lengkap di /syarat-affiliate.
 */
export default async function AjakTumbuhPage() {
  const [s, me] = await Promise.all([getSettings(), isDemoMode ? null : getMe()]);
  const member = !!me?.user;
  const ai = aiConfigured();
  const rate = Number(s.affiliate_rate) || 20;
  const r2 = Number(s.affiliate_rate_l2 ?? 5);
  const r3 = Number(s.affiliate_rate_l3 ?? 2);
  const lock = Number(s.affiliate_lock_days) || 60;
  const hold = Number(s.affiliate_hold_days) || 7;
  const coupon = couponInfo(s);
  const paidOf = (k: string) => coupon.after(Number(s[k]) || 0);
  const yearly = Number(s.plus_price_yearly) || 0;
  const paid = coupon.after(yearly);
  const earn = Math.floor((paid * rate) / 100);
  const backAt = earn > 0 ? Math.ceil(paid / earn) : 0;
  const waGroup = waGroupsOn(s).includes("affiliate");
  const plans: CalcPlan[] = [
    { key: "py", label: "Plus 1 tahun", paid },
    { key: "pm", label: "Plus 1 bulan", paid: paidOf("plus_price_monthly") },
    ...(ai ? [{ key: "ay", label: "Pro AI 1 tahun", paid: paidOf("pro_price_yearly") }] : []),
  ].filter((x) => x.paid > 0);

  const start = member ? "/affiliate" : "/daftar?next=/affiliate";
  const startLabel = member ? "Ambil link affiliate saya" : "Coba EClub gratis dulu";

  const steps: { a: AvatarConfig; t: string; d: string }[] = [
    { a: { ...RINA, wear: { item: "buku" } }, t: "Pakai dan rasakan sendiri", d: "Mulai dari akun gratis. Catat mimpi, keuangan, dan kebiasaan Anda sampai terasa manfaatnya." },
    { a: { ...JOKO, wear: { head: "topi_pet", item: "bintang_perdana" } }, t: "Aktifkan link affiliate", d: "Begitu aktif Plus atau Pro AI, link dan kupon affiliate pribadi langsung muncul. Tidak ada formulir, tidak ada biaya program." },
    { a: { ...DINI, wear: { item: "bunga_mawar" } }, t: "Ceritakan ke teman", d: "Pesan WhatsApp sudah disiapkan. Pilih cerita, kelas, atau artikel yang paling cocok untuk teman Anda." },
    { a: { ...ARI, wear: { item: "celengan" } }, t: "Terima komisi affiliate", d: `Komisi siap dicairkan ${hold} hari setelah teman membayar, dalam kelipatan Rp100.000, langsung ke rekening Anda.` },
  ];

  const friends: { a: AvatarConfig; img: string; t: string; d: string }[] = [
    { a: PENJUAL, img: "keuangan", t: "Yang jualannya ramai, uangnya entah ke mana", d: "Uang pribadi dan usaha terpisah rapi dalam satu aplikasi." },
    { a: MAHASISWA, img: "tantangan", t: "Yang semangat di awal, lalu berhenti", d: "Tantangan kecil setiap hari membantunya tetap konsisten." },
    { a: { ...ARI, wear: { item: "tas" } }, img: "dream", t: "Yang punya mimpi, tapi bingung mulai", d: "Mimpinya dipecah jadi langkah kecil yang bisa dicentang." },
    { a: KETUA, img: "timer", t: "Yang mengurus tim sampai kewalahan", d: "Tugas, bukti, dan laporan tim terkumpul di satu tempat." },
  ];

  const safe = [
    { icon: Lock, t: `Ajakan Anda dijaga ${lock} hari`, d: "Teman daftar hari ini dan baru membeli bulan depan? Tetap tercatat sebagai ajakan Anda, walau ia memakai kode umum EClub." },
    { icon: Forever, t: "Komisi affiliate selamanya", d: "Setelah pembayaran pertama lewat Anda, perpanjangan dan pembelian berikutnya tetap jadi komisi Anda, selama Anda aktif Plus atau Pro AI." },
    { icon: Ticket, t: `Teman hemat hingga ${coupon.pct}%`, d: "Anda datang membawa kabar baik, bukan menawari barang. Kupon pribadi Anda langsung memotong harga mereka." },
    { icon: Trophy, t: `Papan ${SEBUTAN_AFFILIATE}`, d: "Lihat siapa yang paling banyak mengajak teman bertumbuh. Yang dihitung hanya teman yang diajak langsung dan sudah membeli." },
  ];

  const facts = [
    "Komisi affiliate hanya dari pembelian nyata.",
    "Cukup mengajak satu teman, komisinya sudah penuh.",
    "Tanpa biaya program, stok barang, atau target.",
    "Semua angka dan aturannya terbuka.",
  ];

  const faq = [
    { q: "Apakah ikut program affiliate harus membayar?", a: `Program affiliate-nya sendiri tanpa biaya. Syaratnya Anda sedang aktif EClub Plus atau Pro AI, karena yang paling bisa bercerita dengan jujur adalah orang yang memakainya. Kalau Anda tidak membutuhkan aplikasinya, jangan berlangganan hanya demi komisi.` },
    { q: "Saya tidak pandai jualan. Bisa?", a: "Bisa. Cukup ceritakan apa yang berubah sejak Anda memakainya, lalu kirim link. Teman bisa melihat isinya dan mencoba gratis dulu, jadi Anda tidak perlu membujuk." },
    { q: "Apakah teman saya harus ikut jadi affiliate?", a: "Tidak. Teman Anda cukup memakai EClub seperti biasa, dan komisi Anda sudah penuh. Komisi datang dari pembelian, bukan dari jumlah orang yang mendaftar." },
    { q: "Bagaimana kalau langganan saya berhenti?", a: "Komisi yang sudah tercatat tetap milik Anda dan bisa dicairkan saat Anda aktif lagi. Transaksi teman selama Anda tidak aktif tidak menghasilkan komisi. Begitu aktif kembali, komisi berikutnya berjalan lagi." },
    { q: "Teman saya lupa memakai link saat mendaftar.", a: "Hubungi admin EClub. Pengajaknya bisa dipasang, dan berlaku untuk pembelian berikutnya." },
    { q: "Berapa yang bisa saya dapat?", a: "Tidak ada angka pasti, dan kami tidak menjanjikannya. Hasilnya mengikuti jumlah teman yang benar-benar membeli. Pakai hitungan di atas untuk memperkirakannya sendiri." },
  ];

  const Cta = ({ gold = false }: { gold?: boolean }) => (
    <Link href={start} className={`${gold ? "btn-gold" : "btn-primary"} px-7 py-3.5 text-[15px]`}>
      {startLabel} <ArrowRight className="h-4 w-4" />
    </Link>
  );

  return (
    <div className="pb-16 lg:pb-0">
      {/* 1. Ajakan utama */}
      <section className="relative -mt-4 overflow-hidden rounded-3xl bg-brand px-6 py-10 text-white shadow-lift sm:px-10 lg:py-14">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-gold/25 blur-3xl" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="text-sm font-semibold text-gold">Program Affiliate EClub · {SEBUTAN_AFFILIATE}</p>
            <h1 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.1]">Bagikan kebaikan, dapatkan keuntungan.</h1>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-white/85">
              Merasa terbantu EClub? Jadilah affiliate dan ceritakan ke teman. Ia hemat hingga {coupon.pct}%, Anda mendapat komisi {rate}% dari pembeliannya.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Cta gold />
              <a href="#cara" className="btn px-6 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">Lihat cara kerjanya</a>
            </div>
            <p className="mt-4 text-sm text-white/75">{member ? "Khusus member yang aktif Plus atau Pro AI." : "Akun gratis tanpa kartu kredit. Link affiliate terbuka saat Anda aktif Plus atau Pro AI."}</p>
          </div>
          <div>
          <div className="flex items-end justify-center gap-2" aria-hidden="true">
            <div className="flex flex-col items-center">
              <span className="mb-2 rounded-2xl rounded-br-sm bg-white px-3.5 py-2 text-sm font-semibold text-heading shadow-soft">Coba deh, seru!</span>
              <TemanTumbuh a={RINA} mood="girang" size={120} />
            </div>
            <div className="flex flex-col items-center">
              <span className="mb-2 rounded-2xl rounded-bl-sm bg-gold px-3.5 py-2 text-sm font-semibold text-heading shadow-soft">Wah, aku ikut!</span>
              <TemanTumbuh a={JOKO} mood="senang" size={120} />
            </div>
          </div>
          {earn > 0 && (
            <div className="relative -mt-2 rounded-2xl bg-white p-5 text-ink shadow-lift sm:p-6">
              <p className="text-sm font-semibold text-heading">Satu teman mengambil Plus 1 tahun</p>
              <dl className="mt-4 divide-y divide-line text-sm">
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-muted">Harga normal</dt>
                  <dd className="font-semibold text-muted line-through">{rupiah(yearly)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-muted">Teman membayar dengan kode Anda</dt>
                  <dd className="text-lg font-bold text-heading">{rupiah(paid)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-muted">Teman hemat</dt>
                  <dd className="text-lg font-bold text-success">{rupiah(yearly - paid)}</dd>
                </div>
              </dl>
              <p className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-gold-soft px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-semibold text-heading"><Gift className="h-4 w-4 shrink-0 text-brand" /> Komisi affiliate Anda</span>
                <span className="text-2xl font-bold text-brand">{rupiah(earn)}</span>
              </p>
            </div>
          )}
          </div>
        </div>
      </section>

      {/* 2. Siapa yang terbantu */}
      <section className="py-14 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-balance text-heading sm:text-3xl">Punya teman seperti ini?</h2>
          <p className="mt-3 text-[17px] leading-relaxed text-muted">Sebagai affiliate, Anda tidak sedang menjual. Anda mengajak teman bertumbuh dengan alat yang Anda pakai sendiri.</p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {friends.map((x) => (
            <div key={x.img} className="card flex flex-col overflow-hidden">
              <div className="relative h-52 overflow-hidden bg-gold-soft px-6 pt-6">
                <Image src={`/fitur/${x.img}.webp`} alt="" width={480} height={1013} sizes="280px" className="mx-auto w-full max-w-[220px] rounded-t-2xl border border-b-0 border-line shadow-lift" />
                <span className="absolute right-2 -bottom-2" aria-hidden="true"><TemanTumbuh a={x.a} mood="ceria" size={84} /></span>
              </div>
              <div className="p-5">
                <p className="font-bold text-heading">{x.t}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{x.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Cara kerja */}
      <section id="cara" className="scroll-mt-24">
        <h2 className="text-center text-2xl font-bold tracking-tight text-heading sm:text-3xl">Cara kerja affiliate EClub</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2">
          {steps.map((x, i) => (
            <li key={x.t} className="card flex items-center gap-4 p-5">
              <span className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl bg-gold-soft" aria-hidden="true"><TemanTumbuh a={x.a} mood="senang" size={72} /></span>
              <span>
                <b className="block text-heading">{i + 1}. {x.t}</b>
                <span className="mt-1 block text-sm leading-relaxed text-muted">{x.d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* 4. Hitung sendiri */}
      {plans.length > 0 && (
        <section className="grid items-center gap-8 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Hitung komisi affiliate Anda</h2>
            <p className="mt-3 text-[17px] leading-relaxed text-muted">Komisi {rate}% dihitung dari harga yang dibayar teman Anda. Berlaku juga untuk kelas berbayar, mentoring, event berbayar, dan Laporan People Style.</p>
            {backAt > 0 && (
              <p className="mt-4 rounded-2xl border border-gold/50 bg-white p-4 text-[15px] leading-relaxed text-ink">
                Dengan <b className="text-heading">{backAt} teman</b> yang mengambil Plus 1 tahun, komisinya sudah setara biaya Plus 1 tahun Anda sendiri.
              </p>
            )}
          </div>
          <KomisiCalc plans={plans} rate={rate} />
        </section>
      )}

      {/* 5. Yang membuat tenang */}
      <section>
        <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Affiliate yang adil dan menenangkan</h2>
        <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {safe.map((x) => (
            <div key={x.t} className="flex gap-4 border-t border-line pt-5">
              <x.icon className="mt-0.5 h-6 w-6 shrink-0 text-brand" />
              <div>
                <p className="font-bold text-heading">{x.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{x.d}</p>
              </div>
            </div>
          ))}
        </div>
        {waGroup && (
          <p className="mt-6 flex items-center gap-2 text-sm text-ink">
            <MessageCircle className="h-4 w-4 shrink-0 text-success" /> Ada juga grup WhatsApp khusus {SEBUTAN_AFFILIATE} untuk saling berbagi cara dan semangat.
          </p>
        )}
      </section>

      {/* 6. Bonus Bertumbuh dan hal yang perlu diketahui */}
      <section id="bonus" className="my-14 scroll-mt-24 rounded-3xl bg-gold-soft/60 p-6 sm:p-9 lg:my-20">
        {r2 > 0 && (
          <>
            <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Bonus Bertumbuh</h2>
            <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-ink">
              Kebaikan sering menular. Kalau teman yang Anda ajak ikut berbagi, Anda mendapat bonus kecil dari pembelian orang yang ia ajak.
            </p>
            <p className="mt-5 text-sm font-semibold text-heading">
              Contoh: Rina mengajak Joko, {r3 > 0 ? "Joko mengajak Dini, Dini mengajak Ari. Saat Ari membeli:" : "Joko mengajak Dini. Saat Dini membeli:"}
            </p>
            <div className={`mt-4 grid gap-2 sm:gap-4 ${r3 > 0 ? "grid-cols-3" : "grid-cols-2"}`}>
              {(r3 > 0
                ? [{ a: DINI, p: rate, d: "Komisi affiliate, karena mengajak langsung" }, { a: JOKO, p: r2, d: "Bonus Bertumbuh" }, { a: RINA, p: r3, d: "Bonus Bertumbuh" }]
                : [{ a: JOKO, p: rate, d: "Komisi affiliate, karena mengajak langsung" }, { a: RINA, p: r2, d: "Bonus Bertumbuh" }]
              ).map((x) => (
                <div key={x.a.name} className="flex flex-col items-center rounded-2xl bg-white px-2 py-4 text-center">
                  <TemanTumbuh a={x.a} mood="senang" size={72} />
                  <b className="mt-2 text-heading">{x.a.name}</b>
                  <span className="text-2xl font-bold text-brand">{x.p}%</span>
                  <span className="mt-1 text-xs leading-snug text-muted">{x.d}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
              Bonus berhenti di {r3 > 0 ? "Rina" : "sini"}, tidak ada tingkat berikutnya. Bonus ini tidak mengurangi komisi siapa pun dan tidak menambah harga pembeli. Penerimanya harus sedang aktif Plus atau Pro AI.
            </p>
          </>
        )}
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {facts.map((f) => (
            <li key={f} className="flex gap-3 text-[15px] leading-relaxed text-ink">
              <Check className="mt-1 h-4 w-4 shrink-0 text-success" /> {f}
            </li>
          ))}
        </ul>
        <Link href="/syarat-affiliate" className="mt-5 inline-block text-sm font-semibold text-brand underline-offset-2 hover:underline">Baca syarat program affiliate</Link>
      </section>

      {/* 7. Pertanyaan */}
      <section className="mx-auto max-w-3xl">
        <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Tanya jawab affiliate</h2>
        <div className="mt-6 space-y-3">
          {faq.map(({ q, a }) => (
            <details key={q} className="group card p-5 open:shadow-lift">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-heading">
                {q}
                <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 8. Ajakan penutup */}
      <section className="mt-14 rounded-3xl bg-brand px-6 py-12 text-center text-white lg:mt-20">
        <div className="mb-5 flex items-end justify-center gap-1" aria-hidden="true">
          <TemanTumbuh a={DINI} mood="senang" size={72} />
          <TemanTumbuh a={RINA} mood="girang" size={92} />
          <TemanTumbuh a={JOKO} mood="senang" size={92} />
          <TemanTumbuh a={ARI} mood="girang" size={72} />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Siapa satu teman yang terlintas di pikiran Anda?</h2>
        <p className="mx-auto mt-3 max-w-lg text-white/85">{member ? "Ambil link affiliate Anda, lalu ceritakan EClub kepadanya hari ini." : "Rasakan dulu manfaatnya. Kalau cocok untuk Anda, ajak ia bertumbuh bersama."}</p>
        <div className="mt-7 flex justify-center"><Cta gold /></div>
      </section>

      {/* Tombol yang selalu terlihat di HP */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 p-3 backdrop-blur lg:hidden">
        <Link href={start} className="btn-primary w-full py-3.5 text-[15px]">
          {startLabel} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
