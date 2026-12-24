import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Gift, HandHeart, Infinity as Forever, Link2, Lock, MessageCircle, ShieldCheck, Ticket, Trophy, Wallet } from "lucide-react";
import { KomisiCalc, type CalcPlan } from "@/components/landing/komisi-calc";
import { aiConfigured } from "@/lib/ai";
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

/**
 * Halaman ajakan calon affiliate (25 Des 2026, Ridha). Pesan utama: merasakan manfaat dulu, baru berbagi.
 * Aturan tulisan: tanpa janji penghasilan, tanpa testimoni karangan, bonus jaringan dijelaskan apa adanya.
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
  const startLabel = member ? "Ambil link saya" : "Coba EClub gratis dulu";

  const steps = [
    { icon: HandHeart, t: "Pakai dan rasakan sendiri", d: "Mulai dari akun gratis. Catat mimpi, keuangan, dan kebiasaan Anda. Kalau memang membantu, barulah layak diceritakan." },
    { icon: Link2, t: "Aktif Plus atau Pro AI, link langsung ada", d: "Link dan kode kupon pribadi muncul otomatis di menu Ajak Teman. Tidak ada formulir dan tidak ada biaya program." },
    { icon: MessageCircle, t: "Ceritakan ke yang membutuhkan", d: "Pesan WhatsApp-nya sudah disiapkan. Tinggal pilih: cerita, daftar fitur, kelas, atau artikel yang cocok untuk teman Anda." },
    { icon: Wallet, t: "Teman membeli, komisi tercatat", d: `Komisi siap dicairkan ${hold} hari setelah pembayaran lunas, dalam kelipatan Rp100.000, lalu ditransfer ke rekening Anda.` },
  ];

  const safe = [
    { icon: Lock, t: `Ajakan Anda dijaga ${lock} hari`, d: "Teman daftar hari ini dan baru membeli bulan depan? Tetap tercatat sebagai ajakan Anda, walau ia memakai kode umum EClub." },
    { icon: Forever, t: "Komisi selamanya", d: "Setelah pembayaran pertama lewat Anda, perpanjangan dan pembelian berikutnya tetap jadi komisi Anda, selama Anda aktif Plus atau Pro AI." },
    { icon: Ticket, t: `Teman hemat hingga ${coupon.pct}%`, d: "Anda datang membawa kabar baik, bukan menawari barang. Kupon pribadi Anda langsung memotong harga mereka." },
    { icon: Trophy, t: `Papan ${SEBUTAN_AFFILIATE}`, d: "Lihat siapa yang paling banyak mengajak teman bertumbuh. Yang dihitung hanya teman yang diajak langsung dan sudah membeli." },
  ];

  const facts = [
    "Komisi hanya dari pembelian nyata: langganan, kelas, event, atau mentoring yang dibayar.",
    "Anda bisa mendapat komisi penuh tanpa satu pun teman Anda ikut menjadi affiliate.",
    "Semua angka dan aturan terbuka di satu halaman.",
    "Tidak ada bayaran karena mengajak orang mendaftar.",
    "Tidak ada biaya masuk program, stok barang, atau target penjualan.",
    "Tidak ada janji cepat kaya.",
  ];

  const faq = [
    { q: "Apakah saya harus membayar?", a: `Programnya sendiri tanpa biaya. Syaratnya Anda sedang aktif EClub Plus atau Pro AI, karena yang paling bisa bercerita dengan jujur adalah orang yang memakainya. Kalau Anda tidak membutuhkan aplikasinya, jangan berlangganan hanya demi komisi.` },
    { q: "Saya tidak pandai jualan. Bisa?", a: "Bisa. Cukup ceritakan apa yang berubah sejak Anda memakainya, lalu kirim link. Teman bisa melihat isinya dan mencoba gratis dulu, jadi Anda tidak perlu membujuk." },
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
            <p className="text-sm font-semibold text-gold">Program affiliate EClub</p>
            <h1 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.1]">Bagikan kebaikan, dapatkan keuntungan.</h1>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-white/85">
              Kalau EClub membantu Anda lebih teratur dan lebih dekat dengan mimpi, mungkin ada teman yang sedang butuh hal yang sama. Ceritakan kepadanya. Ia hemat hingga {coupon.pct}%, Anda mendapat {rate}% dari pembeliannya.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Cta gold />
              <a href="#jujur" className="btn px-6 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">Apakah ini MLM?</a>
            </div>
            <p className="mt-4 text-sm text-white/75">{member ? "Khusus member yang aktif Plus atau Pro AI." : "Akun gratis tanpa kartu kredit. Link affiliate terbuka saat Anda aktif Plus atau Pro AI."}</p>
          </div>
          {earn > 0 && (
            <div className="rounded-2xl bg-white p-5 text-ink shadow-lift sm:p-6">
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
                <span className="flex items-center gap-2 text-sm font-semibold text-heading"><Gift className="h-4 w-4 text-brand" /> Anda mendapat</span>
                <span className="text-2xl font-bold text-brand">{rupiah(earn)}</span>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 2. Kenapa berbagi */}
      <section className="mx-auto max-w-2xl py-14 text-center lg:py-20">
        <h2 className="text-2xl font-bold tracking-tight text-balance text-heading sm:text-3xl">Anda tidak sedang menjual. Anda sedang mengajak bertumbuh.</h2>
        <p className="mt-4 text-[17px] leading-relaxed text-muted">
          Ada teman yang usahanya jalan tapi uangnya entah ke mana. Ada yang punya mimpi besar tapi belum tahu langkah pertamanya. Satu cerita dari Anda bisa jadi awal perubahan mereka, dan EClub berterima kasih lewat komisi. Orang yang berbagi seperti ini kami sebut <b className="text-heading">{SEBUTAN_AFFILIATE}</b>.
        </p>
      </section>

      {/* 3. Cara kerja */}
      <section>
        <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Caranya empat langkah</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2">
          {steps.map((x, i) => (
            <li key={x.t} className="card flex gap-4 p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand"><x.icon className="h-5 w-5" /></span>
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
            <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Hitung sendiri</h2>
            <p className="mt-3 text-[17px] leading-relaxed text-muted">Komisi {rate}% dihitung dari harga yang dibayar teman Anda. Berlaku juga untuk kelas berbayar, mentoring, event berbayar, dan Laporan Gaya Diri.</p>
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
        <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Kebaikan Anda tercatat dengan adil</h2>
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

      {/* 6. Jawaban jujur soal MLM */}
      <section id="jujur" className="my-14 scroll-mt-24 rounded-3xl bg-gold-soft/60 p-6 sm:p-9 lg:my-20">
        <ShieldCheck className="h-8 w-8 text-brand" />
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-heading sm:text-3xl">&ldquo;Ini MLM, ya?&rdquo;</h2>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-ink">
          Bukan. Ini bagi hasil dari penjualan aplikasi. Anda dibayar karena seseorang membeli sesuatu yang ia pakai, bukan karena Anda mengumpulkan anggota.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {facts.map((f) => (
            <li key={f} className="flex gap-3 text-[15px] leading-relaxed text-ink">
              <Check className="mt-1 h-4 w-4 shrink-0 text-success" /> {f}
            </li>
          ))}
        </ul>
        {r2 > 0 && (
          <div className="mt-7 rounded-2xl bg-white p-5">
            <p className="font-bold text-heading">Satu hal yang perlu Anda tahu: ada bonus jaringan</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Kalau teman yang Anda ajak ikut berbagi, Anda mendapat bonus kecil dari pembelian orang yang ia ajak. Contohnya Rina mengajak Joko, {r3 > 0 ? "Joko mengajak Dini, lalu Dini mengajak Ari" : "lalu Joko mengajak Dini"}. Saat {r3 > 0 ? "Ari" : "Dini"} membeli:
            </p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {(r3 > 0
                ? [["Dini, yang mengajak langsung", rate], ["Joko", r2], ["Rina", r3]]
                : [["Joko, yang mengajak langsung", rate], ["Rina", r2]]
              ).map(([n, p]) => (
                <li key={String(n)} className="flex justify-between gap-3 rounded-xl bg-paper px-4 py-2.5">
                  <span>{n}</span>
                  <b className="text-brand">{p}%</b>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Berhenti di situ, tidak ada tingkat berikutnya. Bonus ini tidak mengurangi komisi siapa pun dan tidak menambah harga pembeli. Penerimanya harus sedang aktif Plus atau Pro AI.
            </p>
          </div>
        )}
        <Link href="/syarat-affiliate" className="mt-5 inline-block text-sm font-semibold text-brand underline-offset-2 hover:underline">Baca aturan lengkapnya</Link>
      </section>

      {/* 7. Pertanyaan */}
      <section className="mx-auto max-w-3xl">
        <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Yang sering ditanyakan</h2>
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
        <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Siapa satu teman yang terlintas di pikiran Anda?</h2>
        <p className="mx-auto mt-3 max-w-lg text-white/85">{member ? "Ambil link Anda, lalu ceritakan EClub kepadanya hari ini." : "Rasakan dulu manfaatnya. Kalau cocok untuk Anda, ajak ia bertumbuh bersama."}</p>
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
