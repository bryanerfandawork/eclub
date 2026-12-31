import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Flame, MessageCircle, X } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { Phone } from "@/components/landing/fitur-ui";
import { Logo } from "@/components/logo";
import { offerNow } from "@/lib/event-offer";
import { getEventOffer } from "@/lib/event-offer-server";
import { rupiah } from "@/lib/format";
import { couponInfo, getSettings } from "@/lib/plans";

/** Isinya sama untuk semua orang, jadi cukup digambar ulang tiap menit (harga dan sisa kursi). */
export const revalidate = 60;

const DESC = "Workshop online 2,5 jam bersama Bryan Erfanda Putra. Pilih satu mimpi, ketahui posisi Anda sekarang, dan pulang membawa rencana 90 hari.";
export const metadata: Metadata = {
  title: "Nyala Lagi · Susun peta hidup dan rencana 90 hari",
  description: DESC,
  alternates: { canonical: "/nyala-lagi" },
  openGraph: { title: "Sibuk setiap hari, tapi hidup terasa di situ-situ saja?", description: DESC, url: "/nyala-lagi" },
};

const HASIL = [
  { t: "Satu mimpi yang sudah dihitung", d: "Bukan “ingin sukses”, tetapi satu tujuan yang jelas, lengkap dengan harga, tanggal, dan jumlah yang disisihkan tiap bulan." },
  { t: "Posisi Anda di peta SEF", d: "Sepuluh pertanyaan menunjukkan Anda sedang di fase mana, jadi Anda berhenti mengerjakan hal yang belum waktunya." },
  { t: "Rencana 90 hari", d: "Tiga langkah dan dua kebiasaan yang sanggup Anda jalankan, sudah tersimpan di HP sebelum acara ditutup." },
];

const TANGGA = [
  { n: "Spark", d: "Menemukan lagi alasan Anda bertumbuh", h: "lg:min-h-[9rem]" },
  { n: "Survive", d: "Mengenali kekuatan dan punya penghasilan aktif", h: "lg:min-h-[12rem]" },
  { n: "Sustain", d: "Uang dan kebiasaan mulai rapi", h: "lg:min-h-[15rem]" },
  { n: "Scale Up", d: "Penghasilan bertambah lebih dari satu sumber", h: "lg:min-h-[18rem]" },
  { n: "Spread Up", d: "Uang bekerja, dan Anda berdampak bagi orang lain", h: "lg:min-h-[21rem]" },
];

const ACARA = [
  { m: "10 menit", t: "Pembuka", d: "Kenapa banyak pelatihan selesai, tetapi hidup tidak berubah." },
  { m: "25 menit", t: "Spark: nyalakan lagi alasannya", d: "Menulis arti sukses versi Anda sendiri, lalu memilih satu mimpi terpenting." },
  { m: "15 menit", t: "Cek posisi Anda", d: "Menjawab 10 pertanyaan dan melihat fase Anda di peta SEF." },
  { m: "20 menit", t: "Survive: kekuatan dan penghasilan", d: "Menulis tiga kekuatan dan satu peluang penghasilan yang paling dekat." },
  { m: "20 menit", t: "Sustain: hitung harga mimpinya", d: "Mengubah mimpi menjadi angka per bulan yang masuk akal." },
  { m: "10 menit", t: "Scale Up dan Spread Up", d: "Menulis satu kalimat arah untuk 3 sampai 5 tahun ke depan." },
  { m: "25 menit", t: "Susun rencana 90 hari", d: "Memilih tiga langkah dan dua kebiasaan, langsung diisi bersama." },
  { m: "25 menit", t: "Langkah lanjutan dan tanya jawab", d: "Pilihan pendampingan setelah acara, lalu pertanyaan Anda dijawab langsung." },
];

const UNTUK = [
  "Anda bekerja keras, tetapi tidak yakin sedang menuju ke mana",
  "Usaha Anda jalan di tempat dan semangatnya mulai hilang",
  "Anda baru lulus atau sedang di persimpangan pilihan hidup",
  "Resolusi Anda sering berhenti di bulan kedua",
];
const BUKAN = [
  "Anda mencari cara cepat kaya",
  "Anda hanya ingin menonton tanpa ikut mengisi",
  "Anda sedang butuh bantuan psikolog. Acara ini bukan terapi",
];

export default async function NyalaLagiPage() {
  const [e, s] = await Promise.all([getEventOffer("nyala-lagi"), getSettings()]);
  const o = e ? offerNow(e) : null;
  const open = !!e && !!o && !o.ended && !o.full;
  const wa = String(s.admin_whatsapp ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
  const plusMonth = couponInfo(s).after(Number(s.plus_price_monthly) || 0);
  const start = e ? new Date(e.starts_at) : null;
  const tz = { timeZone: "Asia/Jakarta" } as const;
  const clock = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", ...tz });
  const day = start?.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", ...tz });
  const hours = e && start ? `${clock(start)} sampai ${clock(new Date(start.getTime() + e.duration_min * 60_000))} WIB` : "";
  // early_until = tengah malam sesudah hari terakhir.
  const lastEarly = e?.early_until ? new Date(Date.parse(e.early_until) - 1000).toLocaleDateString("id-ID", { day: "numeric", month: "long", ...tz }) : "";
  const closed = o?.ended ? "Acara ini sudah selesai" : o?.full ? "Kursi sudah penuh" : "Pendaftaran segera dibuka";

  const Cta = ({ tier = "solo", label = "Amankan kursi saya", className = "btn-gold" }: { tier?: string; label?: string; className?: string }) =>
    open ? (
      <Link href={`/nyala-lagi/daftar?paket=${tier}`} prefetch={false} className={`${className} px-7 py-3.5 text-[15px]`}>
        {label} <ArrowRight className="h-4 w-4" />
      </Link>
    ) : (
      <span className="inline-block rounded-xl bg-gold-soft px-5 py-3 text-sm font-semibold text-heading">{closed}</span>
    );

  const faq = [
    { q: "Saya belum punya usaha. Cocok?", a: "Cocok. SEF memetakan orangnya, bukan hanya bisnisnya. Karyawan, mahasiswa, dan ibu rumah tangga mengisi lembar yang sama dan mendapat langkah yang berbeda." },
    { q: "Apakah ini acara motivasi?", a: "Bukan. Sebagian besar waktunya dipakai untuk mengisi. Karena itu siapkan HP, alat tulis, dan tempat yang tenang." },
    { q: "Kalau tidak bisa hadir langsung?", a: "Rekamannya bisa ditonton di akun EClub Anda sampai 120 hari setelah acara, dan lembar kerjanya tetap Anda terima." },
    { q: "Apakah harus berlangganan EClub?", a: "Tidak. Semua latihan di acara ini bisa dikerjakan dengan akun EClub gratis. Paket Didampingi sudah termasuk EClub Plus 1 bulan dan tidak diperpanjang otomatis." },
    { q: "Bagaimana cara membayarnya?", a: "Buat akun EClub gratis, pilih paket, lalu bayar dari halaman pesanan. Setelah lunas, link Zoom ada di menu Event di akun Anda." },
    { q: "Bisa minta uang kembali?", a: "Bila EClub membatalkan acara, Anda bisa memilih jadwal ulang atau uang kembali penuh. Bila Anda yang berhalangan, kabari kami paling lambat 24 jam sebelumnya untuk dijadwalkan ulang." },
  ];

  return (
    <>
      {/* 1. Pembuka */}
      <header className="relative overflow-hidden bg-brand text-white">
        <div className="pointer-events-none absolute -right-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-gold/30 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
          <div className="flex items-center justify-between py-5">
            <Link href="/"><Logo light /></Link>
            {open && <Link href="#paket" className="text-sm font-semibold text-white/85 hover:text-white">Lihat paket</Link>}
          </div>
          <div className="grid items-end gap-8 pt-6 lg:grid-cols-[1.25fr_0.75fr] lg:pt-10">
            <div className="lg:pb-20">
              <p className="flex items-center gap-2 text-lg font-bold text-gold"><Flame className="h-5 w-5" /> Nyala Lagi</p>
              <h1 className="mt-4 text-[2.35rem] leading-[1.12] font-bold tracking-tight text-balance sm:text-6xl sm:leading-[1.06]">Sibuk setiap hari, tapi hidup terasa di situ-situ saja?</h1>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/85">
                Ikuti workshop online 2,5 jam untuk menyusun peta hidup Anda dengan metode SEF. Saat acara selesai, rencana 90 hari Anda sudah jadi.
              </p>
              {day && (
                <p className="mt-6 text-[17px] leading-relaxed font-semibold">
                  {day}
                  <span className="block font-normal text-white/80">{hours}, lewat Zoom</span>
                </p>
              )}
              <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
                <Cta />
                {open && (
                  <p className="text-sm leading-relaxed text-white/80">
                    <b className="text-xl text-white">{rupiah(o.price)}</b>
                    {o.early && <span className="block">sampai {lastEarly}, setelah itu {rupiah(e.price)}</span>}
                  </p>
                )}
              </div>
            </div>
            <figure className="relative mx-auto w-full max-w-[250px] lg:max-w-[340px]">
              <Image src="/acara/bryan.webp" alt="Bryan Erfanda Putra" width={388} height={506} priority sizes="(min-width: 1024px) 340px, 250px" className="w-full" />
              <figcaption className="absolute inset-x-0 bottom-4 mx-auto w-fit rounded-xl bg-white px-4 py-2 text-center text-ink shadow-lift">
                <b className="block text-sm text-heading">Bryan Erfanda Putra</b>
                <span className="text-xs text-muted">Pencetus metode SEF</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </header>

      <main>
        {/* 2. Masalah */}
        <section className="mx-auto max-w-2xl px-5 py-16 text-[17px] leading-relaxed lg:py-24 lg:text-lg">
          <h2 className="text-2xl font-bold tracking-tight text-balance text-heading sm:text-4xl">Awal tahun semangat. Februari sudah lupa.</h2>
          <p className="mt-5">Target ditulis di buku baru. Dua minggu pertama rajin. Lalu pekerjaan menumpuk, ada kebutuhan mendadak, dan buku itu tidak dibuka lagi.</p>
          <p className="mt-4">Anda tidak malas. Buktinya Anda sibuk dari pagi sampai malam. Yang sering hilang adalah <b className="text-heading">alasannya</b>, dan langkah kecil yang jelas untuk hari ini.</p>
          <p className="mt-4">Nyala Lagi mengerjakan dua hal itu bersama Anda, dalam satu pagi.</p>
        </section>

        {/* 3. Hasil */}
        <section className="bg-white py-16 lg:py-24">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <h2 className="max-w-2xl text-2xl font-bold tracking-tight text-balance text-heading sm:text-4xl">Yang sudah ada di tangan Anda saat acara selesai</h2>
            <div className="mt-10 grid gap-8 lg:grid-cols-3 lg:gap-10">
              {HASIL.map((x) => (
                <div key={x.t} className="border-t-4 border-gold pt-5">
                  <h3 className="text-xl font-bold text-heading">{x.t}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{x.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Peta SEF */}
        <section className="bg-brand-deep py-16 text-white lg:py-24">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-4xl">Peta SEF: tahu posisi, tahu langkah berikutnya</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-white/80">
                Sustainable Entrepreneur Framework adalah metode yang dirumuskan Bryan dari pengalamannya mendampingi wirausaha. Orangnya ditumbuhkan dulu, baru usahanya. Naiknya satu per satu, tidak meloncat.
              </p>
            </div>
            <ol className="mt-10 grid gap-2 lg:grid-cols-5 lg:items-end lg:gap-3">
              {TANGGA.map((x, i) => (
                <li key={x.n} style={{ marginLeft: `calc(var(--geser) * ${i})` }} className={`rounded-2xl p-5 [--geser:0.7rem] lg:[--geser:0px] ${x.h} ${i === 0 ? "bg-gold text-brand-deep" : "bg-white/10"}`}>
                  <p className={`flex items-center gap-2 text-xl font-bold ${i === 0 ? "" : "text-gold"}`}>{i === 0 && <Flame className="h-5 w-5" />}{x.n}</p>
                  <p className={`mt-1.5 text-[15px] leading-relaxed ${i === 0 ? "text-brand-deep/85" : "text-white/80"}`}>{x.d}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 max-w-2xl text-lg font-semibold text-gold">“Entrepreneurnya dulu, bisnis hanya kendaraan.”</p>
          </div>
        </section>

        {/* 5. Susunan acara */}
        <section className="mx-auto max-w-3xl px-5 py-16 lg:py-24">
          <h2 className="text-2xl font-bold tracking-tight text-balance text-heading sm:text-4xl">2,5 jam, dan setiap bagian ada yang Anda isi</h2>
          <ol className="mt-8 divide-y divide-line border-y border-line">
            {ACARA.map((x) => (
              <li key={x.t} className="grid gap-1 py-5 sm:grid-cols-[7rem_1fr] sm:gap-6">
                <span className="text-sm font-semibold text-brand sm:pt-0.5">{x.m}</span>
                <span>
                  <b className="block text-[17px] text-heading">{x.t}</b>
                  <span className="mt-1 block leading-relaxed text-muted">{x.d}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* 6. Pembicara */}
        <section className="bg-white py-16 lg:py-24">
          <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 lg:grid-cols-[320px_1fr] lg:gap-16 lg:px-10">
            <div className="mx-auto w-full max-w-[280px] overflow-hidden rounded-3xl bg-gold-soft px-4 pt-6 lg:max-w-none">
              <Image src="/acara/bryan.webp" alt="Bryan Erfanda Putra, pembicara Nyala Lagi" width={388} height={506} sizes="300px" className="w-full" />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-4xl">Bersama Bryan Erfanda Putra</h2>
              <p className="mt-4 text-[17px] leading-relaxed">
                Business strategist dan pendamping wirausaha. Sejak 2017 Bryan mendampingi UMKM, wirausaha muda, dan mahasiswa lewat program pemerintah, lembaga, dan kampus. Dari sana lahir keyakinannya: orangnya dulu, baru usahanya.
              </p>
              <ul className="mt-6 space-y-3 text-[15px] leading-relaxed">
                {[
                  "Mentor wirausaha di Entrepreneur Hub, KemenKopUKM (2024 sampai 2025)",
                  "Tim pusat penyusun program Wirausaha Merdeka, Kemendikbud RI (2022 sampai 2024)",
                  "Master trainer pendampingan wirausaha muda, Mien R. Uno Foundation (2019 sampai 2025)",
                  "Konsultan keuangan mitra bank, Bank Indonesia DIY (2017)",
                  "Lulusan Teknologi Industri Pertanian UGM, cumlaude",
                ].map((x) => (
                  <li key={x} className="flex gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-success" /> {x}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 7. EClub sebagai alat lanjutan */}
        <section className="overflow-hidden py-16 lg:py-24">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-balance text-heading sm:text-4xl">Besoknya, rencana Anda tidak hilang</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-muted">Semua yang Anda isi tersimpan di aplikasi EClub. Setiap pagi Anda tinggal membuka HP dan melihat apa yang perlu dikerjakan hari ini. Akun gratis sudah cukup.</p>
            </div>
            <div className="no-scrollbar -mx-5 mt-10 flex snap-x gap-5 overflow-x-auto px-5 pb-2 lg:mx-0 lg:justify-between lg:px-0">
              {[
                ["dream", "Mimpi Anda, dengan harga dan tanggalnya"],
                ["journey", "Cek Posisi, untuk tahu fase Anda sekarang"],
                ["today", "Hari ini: yang perlu dikerjakan, itu saja"],
              ].map(([k, c]) => (
                <div key={k} className="snap-center"><Phone src={k} cap={c} /></div>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted">Gambar layar memakai data contoh.</p>
          </div>
        </section>

        {/* 8. Untuk siapa */}
        <section className="mx-auto grid max-w-5xl gap-10 px-5 pb-16 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:pb-24">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-heading">Acara ini untuk Anda jika</h2>
            <ul className="mt-5 space-y-3.5 leading-relaxed">
              {UNTUK.map((x) => <li key={x} className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-success" /> {x}</li>)}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-heading">Lewati saja jika</h2>
            <ul className="mt-5 space-y-3.5 leading-relaxed text-muted">
              {BUKAN.map((x) => <li key={x} className="flex gap-3"><X className="mt-1 h-5 w-5 shrink-0" /> {x}</li>)}
            </ul>
          </div>
        </section>

        {/* 9. Paket */}
        <section id="paket" className="scroll-mt-6 bg-gold-soft py-16 lg:py-24">
          <div className="mx-auto max-w-5xl px-5 lg:px-10">
            <h2 className="text-center text-2xl font-bold tracking-tight text-balance text-heading sm:text-4xl">Pilih cara Anda mulai</h2>
            {open && o.early && e.early_until && (
              <p className="mt-4 text-center text-[15px] text-ink">Harga awal berakhir dalam <b className="text-brand"><Countdown to={e.early_until} /></b></p>
            )}
            {!open && <p className="mt-6 text-center"><Cta /></p>}
            {open && (
              <div className="mx-auto mt-10 grid max-w-md gap-5 lg:max-w-none lg:grid-cols-2">
                <div className="flex flex-col rounded-3xl bg-white p-6 shadow-soft sm:p-8">
                  <h3 className="text-xl font-bold text-heading">Mandiri</h3>
                  <p className="mt-1 text-muted">Ikut acaranya, lalu jalankan sendiri.</p>
                  <p className="mt-5 text-4xl font-bold tracking-tight text-heading">{rupiah(o.price)}</p>
                  {o.early ? <p className="mt-1 text-sm text-muted">Mulai {new Date(e.early_until!).toLocaleDateString("id-ID", { day: "numeric", month: "long", ...tz })} menjadi {rupiah(e.price)}</p> : null}
                  <ul className="mt-6 flex-1 space-y-3 text-[15px] leading-relaxed">
                    {["Workshop langsung 2,5 jam", "Lembar kerja peta hidup dan rencana 90 hari", "Rekaman, bisa ditonton ulang sampai 120 hari", "E-sertifikat peserta"].map((x) => (
                      <li key={x} className="flex gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-success" /> {x}</li>
                    ))}
                  </ul>
                  <div className="mt-7 grid"><Cta label="Pilih Mandiri" className="btn-primary" /></div>
                </div>
                {e.guided_price && (
                  <div className="flex flex-col rounded-3xl bg-brand p-6 text-white shadow-lift sm:p-8">
                    <h3 className="text-xl font-bold">Didampingi</h3>
                    <p className="mt-1 text-white/75">Untuk yang ingin ada yang menagih progresnya.</p>
                    <p className="mt-5 text-4xl font-bold tracking-tight text-gold">{rupiah(e.guided_price)}</p>
                    <p className="mt-1 text-sm text-white/75">{e.guided_capacity ? `Hanya ${e.guided_capacity} orang, supaya semua kebagian waktu` : "Kursi terbatas"}</p>
                    <ul className="mt-6 flex-1 space-y-3 text-[15px] leading-relaxed">
                      {["Semua isi paket Mandiri", "Satu sesi kelompok online di hari ke-30 untuk membahas progres dan hambatan Anda", `EClub Plus 1 bulan${plusMonth ? ` (harga saat ini ${rupiah(plusMonth)})` : ""}, aktif begitu pembayaran diterima`].map((x) => (
                        <li key={x} className="flex gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-gold" /> {x}</li>
                      ))}
                    </ul>
                    <div className="mt-7 grid">
                      {o.guidedFull ? <span className="rounded-xl bg-white/10 px-5 py-3 text-center text-sm font-semibold">Kursi Didampingi sudah penuh</span> : <Cta tier="guided" label="Pilih Didampingi" />}
                    </div>
                  </div>
                )}
              </div>
            )}
            {open && (
              <p className="mt-6 text-center text-sm text-muted">
                {e.plus_price > 0 && e.plus_price < o.price && <>Sudah member Plus? Paket Mandiri {rupiah(e.plus_price)}, potongannya otomatis. </>}
                {e.capacity && <>Total {e.capacity} kursi.</>}
              </p>
            )}
          </div>
        </section>

        {/* 10. Tanya jawab */}
        <section className="mx-auto max-w-3xl px-5 py-16 lg:py-24">
          <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-4xl">Yang sering ditanyakan</h2>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {faq.map((x) => (
              <details key={x.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold text-heading">
                  {x.q} <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 leading-relaxed text-muted">{x.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-12 text-center">
            <p className="text-xl font-bold text-balance text-heading sm:text-2xl">Tiga bulan lagi akan tetap datang. Mau sampai di sana dengan rencana atau tanpa rencana?</p>
            <div className="mt-6 flex flex-col items-center gap-4">
              <Cta className="btn-primary" />
              {wa && (
                <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Halo Admin EClub, saya mau tanya tentang workshop Nyala Lagi.")}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 text-sm font-semibold text-brand">
                  <MessageCircle className="h-4 w-4" /> Tanya dulu lewat WhatsApp
                </a>
              )}
            </div>
          </div>
        </section>
      </main>

      {open && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-5 pt-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 pb-1">
            <p className="leading-tight"><b className="block text-lg text-heading">{rupiah(o.price)}</b><span className="text-xs text-muted">{o.early ? `sampai ${lastEarly}` : day}</span></p>
            <Link href="/nyala-lagi/daftar" prefetch={false} className="btn-primary px-5 py-3">Amankan kursi saya</Link>
          </div>
        </div>
      )}
    </>
  );
}
