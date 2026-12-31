import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Flame, MessageCircle, Moon, X } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { Phone } from "@/components/landing/fitur-ui";
import { Logo } from "@/components/logo";
import { offerNow } from "@/lib/event-offer";
import { getEventOffer } from "@/lib/event-offer-server";
import { rupiah } from "@/lib/format";
import { couponInfo, getSettings } from "@/lib/plans";
import { Dawn, NightRoom } from "./art";

/** Isinya sama untuk semua orang, jadi cukup digambar ulang tiap menit (harga dan sisa kursi). */
export const revalidate = 60;

const DESC = "Workshop online 2,5 jam bersama Bryan Erfanda Putra. Pilih satu mimpi, ketahui posisi Anda sekarang, dan pulang membawa rencana 90 hari.";
export const metadata: Metadata = {
  title: "Nyala Lagi · Susun peta hidup dan rencana 90 hari",
  description: DESC,
  alternates: { canonical: "/nyala-lagi" },
  openGraph: { title: "Capek tiap hari. Tapi hidup kok di situ-situ saja?", description: DESC, url: "/nyala-lagi", images: [{ url: "/acara/nyala-lagi-bagikan.jpg", width: 1200, height: 630 }] },
};

/** Isi kepala calon peserta. Ini contoh suasana hati, bukan testimoni: jangan diberi nama orang. */
const PIKIRAN = [
  { t: "Sebenarnya aku ini mau ke mana?", c: "text-3xl font-bold leading-tight text-white sm:text-5xl" },
  { t: "Gaji baru masuk, kok sudah habis lagi.", c: "text-lg text-white/75 sm:text-xl" },
  { t: "Teman seumuran sudah ke mana-mana. Aku masih di sini.", c: "text-xl font-semibold text-gold sm:text-2xl" },
  { t: "Usahaku jalan, tapi aku sudah tidak senang menjalaninya.", c: "text-lg text-white/75 sm:text-xl" },
  { t: "Dulu aku punya mimpi. Sekarang ditanya saja aku diam.", c: "text-2xl font-bold leading-snug text-white sm:text-3xl" },
];

const SEBAB = [
  { t: "Alasannya hilang", d: "Anda tahu apa yang harus dikerjakan, tetapi lupa untuk apa. Jadi semuanya terasa seperti beban." },
  { t: "Mimpinya tidak punya angka", d: "“Ingin punya rumah” tidak pernah berubah jadi “sisihkan sekian setiap bulan”." },
  { t: "Langkahnya tidak cocok", d: "Nasihatnya bagus, tetapi untuk orang yang posisinya berbeda dengan Anda." },
];

const TANGGA = [
  { n: "Spark", q: "“Aku sudah tidak semangat.”", d: "Temukan lagi alasan Anda bertumbuh", h: "lg:min-h-[13rem]" },
  { n: "Survive", q: "“Penghasilanku belum pasti.”", d: "Kenali kekuatan, punya penghasilan aktif", h: "lg:min-h-[16rem]" },
  { n: "Sustain", q: "“Uangnya ada, tapi berantakan.”", d: "Rapikan uang dan kebiasaan", h: "lg:min-h-[19rem]" },
  { n: "Scale Up", q: "“Sudah rapi, tapi mentok.”", d: "Tambah lebih dari satu sumber penghasilan", h: "lg:min-h-[22rem]" },
  { n: "Spread Up", q: "“Aku ingin lebih bermanfaat.”", d: "Uang bekerja, Anda membantu orang lain", h: "lg:min-h-[25rem]" },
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
  "Karyawan yang bekerja keras, tetapi tidak yakin sedang menuju ke mana",
  "Pemilik usaha yang jalan di tempat dan mulai kehilangan semangat",
  "Ibu rumah tangga yang ingin punya mimpi dan penghasilan sendiri",
  "Mahasiswa atau lulusan baru yang bingung memilih jalan",
];
const BUKAN = [
  "Anda mencari cara cepat kaya",
  "Anda hanya ingin menonton tanpa ikut mengisi",
  "Anda sedang butuh bantuan psikolog. Acara ini bukan terapi",
];

const H2 = "text-[2rem] leading-[1.12] font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.08]";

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
  const after = (n: number) => (start ? new Date(start.getTime() + n * 86_400_000).toLocaleDateString("id-ID", { day: "numeric", month: "long", ...tz }) : "");
  // Sisa kursi hanya ditulis bila memang sudah menipis, dan angkanya selalu dari pembayaran yang lunas.
  const left = e?.capacity ? e.capacity - e.seats : null;
  const seatText = !e?.capacity || left === null ? "" : left <= e.capacity / 2 ? `Sisa ${left} dari ${e.capacity} kursi` : `Hanya ${e.capacity} kursi`;
  const perDay = o ? Math.ceil(o.price / 90 / 100) * 100 : 0;
  const closed = o?.ended ? "Acara ini sudah selesai" : o?.full ? "Kursi sudah penuh" : "Pendaftaran segera dibuka";

  const Cta = ({ tier = "solo", label = "Saya mau nyala lagi", className = "btn-gold" }: { tier?: string; label?: string; className?: string }) =>
    open ? (
      <Link href={`/nyala-lagi/daftar?paket=${tier}`} prefetch={false} className={`${className} px-7 py-4 text-base`}>
        {label} <ArrowRight className="h-4 w-4" />
      </Link>
    ) : (
      <span className="inline-block rounded-xl bg-gold-soft px-5 py-3 text-sm font-semibold text-heading">{closed}</span>
    );

  const faq = [
    { q: "Saya sudah sering ikut webinar, tetapi tidak berubah. Apa bedanya?", a: "Di sini Anda tidak pulang membawa catatan orang lain. Setiap bagian ada yang Anda isi sendiri, lalu rencananya disimpan di HP untuk dibuka besok pagi." },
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
      <header className="relative overflow-hidden bg-[#4f1211] text-white">
        <div className="pointer-events-none absolute -right-40 -bottom-40 h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(circle,#e9b45e_0%,#a5382c_45%,transparent_70%)] opacity-80 lg:right-0 lg:h-[52rem] lg:w-[52rem]" />
        <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
          <div className="flex items-center justify-between py-5">
            <Link href="/"><Logo light /></Link>
            {open && <Link href="#paket" className="text-sm font-semibold text-white/85 hover:text-white">Lihat paket</Link>}
          </div>
          <div className="grid items-end gap-6 pt-4 lg:grid-cols-[1.35fr_0.65fr] lg:pt-8">
            <div className="lg:pb-20">
              <p className="flex items-center gap-2 text-xl font-bold text-gold"><Flame className="h-6 w-6 fill-gold" /> Nyala Lagi</p>
              <h1 className="mt-4 text-[2.9rem] leading-[1.02] font-extrabold tracking-tight sm:text-7xl lg:text-[5.4rem]">
                Capek tiap hari.
                <span className="mt-3 block text-[1.9rem] leading-[1.12] font-bold text-gold sm:text-5xl lg:text-[3.4rem]">Tapi hidup kok di situ-situ saja?</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/90 lg:text-xl">
                Luangkan satu pagi. Dalam 2,5 jam, Anda dibimbing menemukan lagi arah hidup dan pulang membawa <b className="text-white">rencana 90 hari yang sudah jadi</b>.
              </p>
              {day && <p className="mt-6 text-lg leading-snug font-bold">{day}<span className="block text-base font-normal text-white/80">{hours}, lewat Zoom</span></p>}
              <div className="mt-7 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
                <Cta />
                {open && (
                  <p className="leading-tight">
                    <b className="text-3xl font-extrabold">{rupiah(o.price)}</b>
                    {o.early && <span className="ml-2 text-lg text-white/60 line-through">{rupiah(e.price)}</span>}
                    <span className="mt-1 block text-sm text-white/80">{[o.early && `Harga ini sampai ${lastEarly}`, seatText].filter(Boolean).join(". ")}</span>
                  </p>
                )}
              </div>
            </div>
            <figure className="relative mx-auto w-full max-w-[270px] lg:max-w-[370px]">
              <Image src="/acara/bryan.webp" alt="Bryan Erfanda Putra" width={388} height={506} priority sizes="(min-width: 1024px) 370px, 270px" className="w-full" />
              <figcaption className="absolute inset-x-0 bottom-4 mx-auto w-fit rounded-xl bg-white px-4 py-2 text-center text-ink shadow-lift">
                <b className="block text-sm text-heading">Bryan Erfanda Putra</b>
                <span className="text-xs text-muted">Pencetus metode SEF</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </header>

      <main>
        {/* 2. Rasa galau: pembaca merasa dimengerti dulu, belum ditawari apa pun */}
        <section className="bg-[#1a1012] py-16 text-white lg:py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-2 lg:gap-16 lg:px-10">
            <div className="lg:order-2">
              <p className="flex items-center gap-2 text-sm font-semibold text-white/60"><Moon className="h-4 w-4" /> Pukul 23.47, belum bisa tidur</p>
              <ul className="mt-7 space-y-7 lg:space-y-8">
                {PIKIRAN.map((x) => <li key={x.t} className={`text-balance ${x.c}`}>{x.t}</li>)}
              </ul>
            </div>
            <NightRoom className="mx-auto w-full max-w-md lg:max-w-none" />
          </div>
          <p className="mx-auto mt-10 max-w-6xl px-5 text-lg leading-relaxed text-white/80 lg:px-10 lg:text-center lg:text-xl">Kalau satu saja pernah lewat di kepala Anda, <b className="text-white">halaman ini untuk Anda.</b></p>
        </section>

        {/* 3. Sebabnya */}
        <section className="mx-auto max-w-6xl px-5 py-16 lg:px-10 lg:py-28">
          <h2 className="text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-heading sm:text-7xl">
            Anda bukan malas.
            <span className="block text-brand">Anda kehilangan nyalanya.</span>
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed lg:text-xl">Orang malas tidak akan secapek ini. Anda sudah coba buku, video motivasi, dan target tahun baru. Semangat dua minggu, lalu hilang lagi. Biasanya karena tiga hal ini.</p>
          <ol className="mt-12 grid gap-9 lg:grid-cols-3 lg:gap-12">
            {SEBAB.map((x, i) => (
              <li key={x.t} className="grid grid-cols-[3.2rem_1fr] lg:block">
                <span className="text-6xl leading-none font-extrabold text-gold lg:text-8xl">{i + 1}</span>
                <span>
                  <b className="block text-2xl leading-tight text-heading lg:mt-4">{x.t}</b>
                  <span className="mt-2 block text-[17px] leading-relaxed text-muted">{x.d}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-12 max-w-3xl text-2xl leading-snug font-bold text-balance text-heading sm:text-3xl">Motivasi membantu Anda memulai. Yang membuat Anda bertahan adalah arah dan langkah yang jelas.</p>
        </section>

        {/* 4. Hasil: lembar yang benar-benar dibawa pulang */}
        <section className="overflow-hidden bg-gold-soft py-16 lg:py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-10">
            <div>
              <h2 className={`${H2} text-heading`}>Datang dengan bingung. Pulang dengan kertas ini.</h2>
              <p className="mt-5 text-lg leading-relaxed">Bukan catatan yang dilupakan. Ini rencana hidup Anda sendiri, Anda isi saat acara.</p>
              <ul className="mt-8 space-y-6">
                {[
                  ["Satu mimpi yang ada harganya", "Anda tahu persis berapa yang perlu disisihkan setiap bulan."],
                  ["Posisi Anda sekarang", "Anda tahu apa yang harus didahulukan, dan apa yang boleh ditunda."],
                  ["Rencana 90 hari", "Tiga langkah dan dua kebiasaan. Langkah pertamanya bisa dimulai besok pagi."],
                ].map(([t, d]) => (
                  <li key={t} className="flex gap-4">
                    <Check className="mt-1 h-6 w-6 shrink-0 text-success" strokeWidth={3} />
                    <span><b className="block text-xl leading-snug text-heading">{t}</b><span className="mt-1 block leading-relaxed text-ink/80">{d}</span></span>
                  </li>
                ))}
              </ul>
            </div>
            <figure>
              <div className="relative mx-auto aspect-[1/1.08] w-full max-w-[540px]">
                <Image src="/acara/lembar-rencana.webp" alt="Contoh lembar rencana 90 hari yang sudah diisi" width={913} height={1291} sizes="(min-width: 1024px) 380px, 65vw" className="absolute top-0 right-0 w-[68%] rotate-[4deg] rounded-lg shadow-lift" />
                <Image src="/acara/lembar-angka.webp" alt="Contoh lembar menghitung mimpi menjadi angka per bulan" width={913} height={1291} sizes="(min-width: 1024px) 380px, 65vw" className="absolute bottom-0 left-0 w-[68%] -rotate-[4deg] rounded-lg shadow-lift" />
              </div>
              <figcaption className="mt-5 text-center text-sm text-ink/70">Contoh isian. Lembar Anda berisi mimpi Anda sendiri.</figcaption>
            </figure>
          </div>
          {open && <p className="mt-12 px-5 text-center"><Cta label="Saya mau rencana seperti ini" className="btn-primary" /></p>}
        </section>

        {/* 5. Peta SEF */}
        <section className="bg-brand-deep py-16 text-white lg:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <div className="max-w-3xl">
              <h2 className={H2}>Anda sedang di anak tangga yang mana?</h2>
              <p className="mt-5 text-lg leading-relaxed text-white/85">Namanya Peta SEF, metode yang dirumuskan Bryan dari pengalamannya mendampingi wirausaha. Obat orang yang kehilangan semangat berbeda dengan obat orang yang uangnya berantakan. Karena itu posisi Anda dicek dulu, baru langkahnya dipilih.</p>
            </div>
            <ol className="mt-10 grid gap-2.5 lg:mt-4 lg:grid-cols-5 lg:items-end lg:gap-3">
              {TANGGA.map((x, i) => (
                <li key={x.n} style={{ marginLeft: `calc(var(--geser) * ${i})` }} className={`rounded-2xl p-5 [--geser:0.7rem] lg:[--geser:0px] ${x.h} ${i === 0 ? "bg-gold text-brand-deep" : i === 4 ? "bg-white text-brand-deep" : "bg-white/12"}`}>
                  <p className={`flex items-center gap-2 text-2xl font-extrabold ${i === 0 || i === 4 ? "" : "text-gold"}`}>{i === 0 && <Flame className="h-6 w-6 fill-brand-deep" />}{x.n}</p>
                  <p className="mt-2 text-lg leading-snug font-semibold">{x.q}</p>
                  <p className={`mt-2 text-[15px] leading-relaxed ${i === 0 || i === 4 ? "text-brand-deep/85" : "text-white/80"}`}>{x.d}</p>
                </li>
              ))}
            </ol>
            <p className="mt-12 text-3xl leading-tight font-extrabold text-balance text-gold sm:text-5xl">“Entrepreneurnya dulu, bisnis hanya kendaraan.”</p>
          </div>
        </section>

        {/* 6. Pembicara */}
        <section className="bg-white py-16 lg:py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-[380px_1fr] lg:gap-20 lg:px-10">
            <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-3xl bg-gold px-4 pt-8 lg:max-w-none">
              <Image src="/acara/bryan.webp" alt="Bryan Erfanda Putra, pembicara Nyala Lagi" width={388} height={506} sizes="360px" className="w-full" />
            </div>
            <div>
              <h2 className={`${H2} text-heading`}>“Saya juga pernah ada di fase itu.”</h2>
              {/* Ringkasan narasi dari dokumen Bryan sendiri. Ubah hanya dengan persetujuannya. */}
              <div className="mt-6 space-y-4 text-lg leading-relaxed">
                <p>“Banyak hal ingin saya bangun. Ide, proyek, kerja sama, semuanya terasa penting. Lalu saya belajar bahwa tidak semua bisa dikerjakan sekaligus.”</p>
                <p>“Saya perlu berhenti sejenak dan bertanya: apakah energi saya dipakai untuk hal yang benar-benar penting? Dari situ saya paham, bertumbuh juga berarti <b className="text-heading">berani memilih dan menata ulang arah</b>.”</p>
              </div>
              <p className="mt-6 text-xl font-bold text-heading">Bryan Erfanda Putra</p>
              <p className="text-muted">Pendamping wirausaha sejak 2017</p>
              <ul className="mt-6 space-y-3 border-t border-line pt-6 leading-relaxed">
                {[
                  "Mentor wirausaha di Entrepreneur Hub, KemenKopUKM (2024 sampai 2025)",
                  "Tim pusat penyusun program Wirausaha Merdeka, Kemendikbud RI (2022 sampai 2024)",
                  "Master trainer wirausaha muda, Mien R. Uno Foundation (2019 sampai 2025)",
                ].map((x) => (
                  <li key={x} className="flex gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-success" /> {x}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 7. Susunan acara */}
        <section className="mx-auto max-w-4xl px-5 py-16 lg:py-28">
          <h2 className={`${H2} text-heading`}>2,5 jam yang Anda isi, bukan Anda tonton</h2>
          <ol className="mt-10 divide-y divide-line border-y border-line">
            {ACARA.map((x) => (
              <li key={x.t} className="grid grid-cols-[4.2rem_1fr] gap-4 py-5 sm:grid-cols-[7rem_1fr] sm:gap-8">
                <span className="leading-none text-brand"><b className="block text-4xl font-extrabold sm:text-5xl">{x.m.split(" ")[0]}</b><span className="text-sm font-semibold">menit</span></span>
                <span>
                  <b className="block text-xl leading-snug text-heading">{x.t}</b>
                  <span className="mt-1 block leading-relaxed text-muted">{x.d}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* 8. EClub sebagai alat lanjutan */}
        <section className="overflow-hidden bg-white py-16 lg:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <div className="max-w-3xl">
              <h2 className={`${H2} text-heading`}>Besok paginya, rencana Anda masih ada di HP</h2>
              <p className="mt-5 text-lg leading-relaxed text-muted">Semua yang Anda isi disimpan di aplikasi EClub. Bangun tidur, buka HP, lihat apa yang perlu dikerjakan hari ini. Akun gratis sudah cukup.</p>
            </div>
            <div className="no-scrollbar -mx-5 mt-10 flex snap-x gap-5 overflow-x-auto px-5 pb-2 lg:mx-0 lg:justify-between lg:px-0">
              {[
                ["dream", "Mimpi Anda, dengan harga dan tanggalnya"],
                ["journey", "Cek Posisi, untuk tahu fase Anda sekarang"],
                ["today", "Hari ini: yang perlu dikerjakan, itu saja"],
              ].map(([k, c]) => (
                <div key={k} className="snap-center"><Phone src={k} cap={c} w="w-[230px] lg:w-[280px]" /></div>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted">Gambar layar memakai data contoh.</p>
          </div>
        </section>

        {/* 9. Kalau tidak ikut */}
        <section className="py-16 lg:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <h2 className={`${H2} max-w-3xl text-heading`}>Tiga bulan lagi pasti datang. Anda ada di cerita yang mana?</h2>
            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl bg-[#e4dfdc] p-6 text-[#564d4a] sm:p-9">
                <h3 className="text-2xl font-extrabold sm:text-3xl">Halaman ini Anda tutup</h3>
                <ol className="mt-7 space-y-6">
                  {[["Besok", "Bangun, kerja, capek, tidur. Sama seperti hari ini."], ["Bulan depan", "Target tahun baru mulai tidak dibuka lagi."], [after(90) || "Tiga bulan lagi", "Pertanyaannya masih sama: “Sebenarnya aku mau ke mana?”"]].map(([a, b]) => (
                    <li key={a}><b className="block text-lg">{a}</b><span className="mt-0.5 block text-[17px] leading-relaxed">{b}</span></li>
                  ))}
                </ol>
              </div>
              <div className="rounded-3xl bg-brand p-6 text-white shadow-lift sm:p-9">
                <h3 className="flex items-center gap-2 text-2xl font-extrabold text-gold sm:text-3xl"><Flame className="h-7 w-7 fill-gold" /> Anda ikut</h3>
                <ol className="mt-7 space-y-6">
                  {[[after(1) || "Besoknya", "Anda bangun dan sudah tahu satu langkah yang harus dikerjakan."], [after(30) || "Bulan pertama", "Waktunya mengecek langkah pertama dan uang yang mulai disisihkan."], [after(90) || "Tiga bulan lagi", "Anda Cek Posisi lagi dan melihat sendiri apa yang sudah berubah."]].map(([a, b]) => (
                    <li key={a}><b className="block text-lg">{a}</b><span className="mt-0.5 block text-[17px] leading-relaxed text-white/85">{b}</span></li>
                  ))}
                </ol>
              </div>
            </div>
            <p className="mt-6 text-sm leading-relaxed text-muted">Hasil setiap orang berbeda. Kami menyiapkan arah dan alatnya, Anda yang melangkah.</p>
            {open && <p className="mt-8"><Cta label="Saya pilih ikut" className="btn-primary" /></p>}
          </div>
        </section>

        {/* 10. Untuk siapa */}
        <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 lg:grid-cols-[1.2fr_0.8fr] lg:gap-20 lg:px-10 lg:pb-28">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">Acara ini untuk Anda</h2>
            <ul className="mt-6 space-y-4 text-lg leading-relaxed">
              {UNTUK.map((x) => <li key={x} className="flex gap-3"><Check className="mt-1 h-6 w-6 shrink-0 text-success" strokeWidth={3} /> {x}</li>)}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-heading">Lewati saja jika</h2>
            <ul className="mt-6 space-y-3.5 leading-relaxed text-muted">
              {BUKAN.map((x) => <li key={x} className="flex gap-3"><X className="mt-1 h-5 w-5 shrink-0" /> {x}</li>)}
            </ul>
          </div>
        </section>

        {/* 11. Paket */}
        <section id="paket" className="scroll-mt-6 bg-gold-soft py-16 lg:py-24">
          <div className="mx-auto max-w-5xl px-5 lg:px-10">
            <h2 className={`${H2} text-center text-heading`}>{open ? `Mulai dari ${rupiah(perDay)} per hari` : "Pilih cara Anda mulai"}</h2>
            {open && <p className="mx-auto mt-4 max-w-xl text-center text-lg leading-relaxed">{rupiah(o.price)} dibagi 90 hari rencana. Bayar satu kali, tidak ada tagihan bulanan.</p>}
            {open && o.early && e.early_until && (
              <div className="mx-auto mt-7 w-fit rounded-2xl bg-heading px-7 py-4 text-center text-white">
                <p className="text-sm text-white/75">Harga naik menjadi {rupiah(e.price)} dalam</p>
                <p className="mt-1 text-3xl font-extrabold text-gold sm:text-4xl"><Countdown to={e.early_until} /></p>
              </div>
            )}
            {!open && <p className="mt-6 text-center"><Cta /></p>}
            {open && (
              <div className="mx-auto mt-10 grid max-w-md gap-5 lg:max-w-none lg:grid-cols-2">
                <div className="flex flex-col rounded-3xl bg-white p-6 shadow-soft sm:p-8">
                  <h3 className="text-xl font-bold text-heading">Mandiri</h3>
                  <p className="mt-1 text-muted">Ikut acaranya, lalu jalankan sendiri.</p>
                  <p className="mt-5 text-5xl font-extrabold tracking-tight text-heading">{rupiah(o.price)}{o.early && <span className="mt-1 block text-lg font-semibold text-muted line-through sm:mt-0 sm:ml-3 sm:inline sm:text-xl">{rupiah(e.price)}</span>}</p>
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
                    <p className="mt-5 text-5xl font-extrabold tracking-tight text-gold">{rupiah(e.guided_price)}</p>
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
              <p className="mx-auto mt-7 max-w-2xl text-center leading-relaxed text-ink">
                {e.plus_price > 0 && e.plus_price < o.price && <>Sudah member Plus? Paket Mandiri {rupiah(e.plus_price)}, potongannya otomatis. </>}
                {seatText && <>{seatText}, supaya pertanyaan peserta sempat dijawab. </>}Jadwal berikutnya belum ada.
              </p>
            )}
          </div>
        </section>

        {/* 12. Tanya jawab */}
        <section className="mx-auto max-w-3xl px-5 py-16 lg:py-24">
          <h2 className={`${H2} text-heading`}>Masih ragu? Ini jawabannya</h2>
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
        </section>

        {/* 13. Penutup */}
        <section className="relative overflow-hidden bg-[#8f2b24] text-white">
          <div className="relative z-10 mx-auto max-w-4xl px-5 pt-16 pb-[19rem] text-center lg:pt-24 lg:pb-[26rem]">
            <h2 className="text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-balance sm:text-7xl">Mulai lagi bukan berarti dari nol.</h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/90 lg:text-xl">Anda membawa semua pengalaman yang sudah dilewati. Kali ini, dengan arah.</p>
            <div className="mt-8 flex flex-col items-center gap-5">
              <Cta />
              {open && <p className="text-sm text-white/85">{[day, rupiah(o.price) + (o.early ? ` sampai ${lastEarly}` : ""), seatText].filter(Boolean).join(" · ")}</p>}
              {wa && (
                <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Halo Admin EClub, saya mau tanya tentang workshop Nyala Lagi.")}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 font-semibold text-white">
                  <MessageCircle className="h-4 w-4" /> Tanya dulu lewat WhatsApp
                </a>
              )}
            </div>
          </div>
          <Dawn className="absolute inset-x-0 bottom-0 h-[22rem] w-full overflow-visible lg:h-[30rem]" />
        </section>
      </main>

      {open && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-5 pt-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 pb-1">
            <p className="leading-tight"><b className="block text-lg text-heading">{rupiah(o.price)}</b><span className="text-xs text-muted">{o.early ? `sampai ${lastEarly}` : day}</span></p>
            <Link href="/nyala-lagi/daftar" prefetch={false} className="btn-primary px-5 py-3">Saya mau ikut</Link>
          </div>
        </div>
      )}
    </>
  );
}
