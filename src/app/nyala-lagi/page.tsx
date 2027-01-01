import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Flame, MessageCircle, Moon, X } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { Logo } from "@/components/logo";
import { lamaJam, offerNow, pickOffer } from "@/lib/event-offer";
import { getEventOffers } from "@/lib/event-offer-server";
import { rupiah } from "@/lib/format";
import { couponInfo, getSettings } from "@/lib/plans";
import { Dawn, Lanterns, NightRoom } from "./art";

/** Isinya sama untuk semua orang, jadi cukup digambar ulang tiap menit (harga dan sisa kursi). */
export const revalidate = 60;

const DESC = "Pelatihan pengembangan diri online bersama Bryan Erfanda Putra, untuk Anda yang merasa stuck dan pusing harus mulai dari mana. Berisi fakta, data, dan cara nyala lagi.";
export const metadata: Metadata = {
  title: "Nyala Lagi · Dari stuck dan pusing, jadi tahu mulai dari mana",
  description: DESC,
  alternates: { canonical: "/nyala-lagi" },
  openGraph: { title: "Usaha sudah bertahun-tahun. Kok rasanya begini-begini saja?", description: DESC, url: "/nyala-lagi", images: [{ url: "/acara/nyala-lagi-bagikan.jpg", width: 1200, height: 630 }] },
};

/** Isi kepala calon peserta. Ini contoh suasana hati, bukan testimoni: jangan diberi nama orang. */
const PIKIRAN = [
  { t: "Usahanya jalan. Akunya yang capek.", c: "text-3xl font-bold leading-tight text-white sm:text-5xl" },
  { t: "Ikut kelas sudah, beli buku sudah. Kok tetap sama?", c: "text-lg text-white/75 sm:text-xl" },
  { t: "Dulu aku semangat sekali. Sekarang buka toko saja berat.", c: "text-xl font-semibold text-gold sm:text-2xl" },
  { t: "Yang baru mulai malah sudah menyalip aku.", c: "text-lg text-white/75 sm:text-xl" },
];

const HARUS = ["Harus belajar AI", "Harus bikin konten tiap hari", "Harus pasang iklan", "Harus live jualan", "Harus buka marketplace", "Harus punya tim", "Harus rapikan keuangan", "Harus ikut tren"];

/** Pembagian ini kerangka kami sendiri, bukan istilah medis. Sama dengan lembar kerja halaman 2. */
const PADAM = [
  { t: "Padam karena capek", d: "Anda kerja terus, tetapi jarang benar-benar istirahat. Libur pun kepala tetap di usaha.", o: "Yang perlu didahulukan: pulihkan tenaga, baru tambah target." },
  { t: "Padam karena hilang arah", d: "Anda tahu apa yang harus dikerjakan, tetapi sudah lupa untuk apa.", o: "Yang perlu didahulukan: temukan lagi alasannya." },
  { t: "Padam karena kebanyakan", d: "Semua terasa harus dikerjakan. Akhirnya banyak yang dimulai, sedikit yang selesai.", o: "Yang perlu didahulukan: memilih satu, menunda sisanya." },
];

/** Setiap angka sudah dibuka di sumbernya (1 Jan 2027). Jangan mengubah angka tanpa membuka sumbernya lagi. */
const DATA = [
  { n: "45,75%", d: "pelaku UMKM yang disurvei tidak punya rencana membesarkan usahanya dalam lima tahun ke depan.", s: "Survei Apindo 2023, 1.083 UMKM Indonesia", u: "https://infobanknews.com/apindo-51-persen-umkm-sulit-akses-modal-45-persen-tak-berencana-ekspansi/" },
  { n: "53%", d: "pemilik usaha kecil merasa terkuras atau burnout karena tekanan keuangan dalam setahun terakhir.", s: "Survei Bluevine 2026, 781 pemilik usaha di Amerika Serikat", u: "https://www.bluevine.com/blog/small-business-burnout-report" },
  { n: "76% dan 14%", d: "Tiga dari empat usaha kecil sudah memakai AI. Yang benar-benar menyatu dengan pekerjaannya hanya 14%.", s: "Survei Goldman Sachs 2026, 1.256 usaha kecil di Amerika Serikat", u: "https://www.goldmansachs.com/community-impact/10000-small-businesses-voices/insights/ai-presents-a-major-opportunity-for-small-businesses" },
];

const TANGGA = [
  { n: "Spark", q: "“Aku sudah tidak semangat.”", d: "Nyalakan lagi alasan Anda bertumbuh", h: "lg:min-h-[13rem]" },
  { n: "Survive", q: "“Penghasilanku belum pasti.”", d: "Kenali kekuatan, punya penghasilan aktif", h: "lg:min-h-[16rem]" },
  { n: "Sustain", q: "“Uangnya ada, tapi berantakan.”", d: "Rapikan uang dan kebiasaan", h: "lg:min-h-[19rem]" },
  { n: "Scale Up", q: "“Sudah rapi, tapi mentok.”", d: "Tambah lebih dari satu sumber penghasilan", h: "lg:min-h-[22rem]" },
  { n: "Spread Up", q: "“Aku ingin lebih bermanfaat.”", d: "Uang bekerja, Anda membantu orang lain", h: "lg:min-h-[25rem]" },
];

const ACARA = [
  { m: 10, t: "Seberapa nyala Anda hari ini?", d: "Memberi nilai 1 sampai 10 dengan jujur. Nilai ini jadi titik mulai Anda." },
  { m: 25, t: "Kenapa orang yang dulu semangat bisa padam", d: "Fakta dan datanya, lalu Anda mengenali jenis padam yang sedang Anda alami." },
  { m: 25, t: "Kenapa makin banyak belajar, makin pusing", d: "AI, iklan, konten, digital marketing. Anda memilah mana yang dikerjakan, ditunda, dan dibuang." },
  { m: 30, t: "Cara orang nyala lagi, menurut riset", d: "Empat cara yang sudah diteliti, dan cara memakainya di hari yang sibuk." },
  { m: 20, t: "Mulai dari mana?", d: "Melihat posisi Anda di Peta SEF, lalu memilih satu fokus saja." },
  { m: 20, t: "Susun rencana 90 hari", d: "Satu fokus, tiga langkah, dua kebiasaan. Langsung diisi bersama." },
  { m: 5, t: "Alat bantu dan pendampingan", d: "Pilihan untuk yang ingin dibantu menjalankan rencananya." },
  { m: 15, t: "Tanya jawab", d: "Pertanyaan Anda dijawab langsung." },
];

const UNTUK = [
  "Pemilik usaha yang sudah bertahun-tahun jalan, tetapi merasa begini-begini saja",
  "Anda yang pusing karena terlalu banyak hal baru yang katanya harus dikerjakan",
  "Anda yang dulu semangat, lalu turun, dan ingin nyala lagi",
  "Karyawan atau profesional yang merasa jalan di tempat dan ingin menata arah",
];
const BUKAN = [
  "Anda mencari cara cepat kaya",
  "Anda mencari kelas teknis iklan atau AI. Di sini kita memilih mana yang perlu dulu",
  "Anda sedang butuh bantuan psikolog. Acara ini bukan terapi",
];

const H2 = "text-[2rem] leading-[1.12] font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.08]";

export default async function NyalaLagiPage() {
  const [list, s] = await Promise.all([getEventOffers("nyala-lagi"), getSettings()]);
  const e = pickOffer(list);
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
  const closed = o?.full ? "Kursi sudah penuh" : "Jadwal berikutnya segera dibuka";
  const lama = lamaJam(e?.duration_min ?? 150);
  const lain = list.filter((x) => x.id !== e?.id && !offerNow(x).full).map((x) => new Date(x.starts_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", ...tz }));

  const Cta = ({ tier = "solo", label = "Saya mau nyala lagi", className = "btn-gold" }: { tier?: string; label?: string; className?: string }) =>
    open ? (
      <Link href={`/nyala-lagi/daftar?paket=${tier}`} prefetch={false} className={`${className} px-7 py-4 text-base`}>
        {label} <ArrowRight className="h-4 w-4" />
      </Link>
    ) : (
      <span className="inline-block rounded-xl bg-gold-soft px-5 py-3 text-sm font-semibold text-heading">
        {closed}
        {wa && <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Halo Admin EClub, tolong kabari saya kalau jadwal Nyala Lagi berikutnya sudah dibuka.")}`} target="_blank" rel="noopener" className="mt-1 block text-brand underline underline-offset-4">Kabari saya lewat WhatsApp</a>}
      </span>
    );

  const faq = [
    { q: "Saya sudah sering ikut pelatihan, tetapi tidak berubah. Apa bedanya?", a: "Banyak pelatihan menambah daftar yang harus dikerjakan. Di sini daftarnya justru dikurangi. Anda pulang dengan satu fokus dan langkah pertama untuk besok pagi." },
    { q: "Apakah ini acara motivasi?", a: "Isinya bukan hanya kata-kata semangat. Sekitar 80% waktunya dipakai untuk fakta, data, cara yang sudah diteliti, dan latihan mengisi untuk diri Anda sendiri." },
    { q: "Apakah diajari AI dan digital marketing?", a: "Tidak secara teknis. Anda dibantu memutuskan apakah Anda perlu itu sekarang, nanti, atau tidak sama sekali. Setelah itu belajarnya jadi lebih tenang." },
    { q: "Saya belum punya usaha. Cocok?", a: "Cocok. Yang dibahas adalah orangnya, bukan hanya bisnisnya. Contohnya memang banyak dari dunia usaha, tetapi lembar kerjanya bisa diisi karyawan, mahasiswa, dan ibu rumah tangga." },
    { q: "Kalau tidak bisa hadir langsung?", a: "Rekamannya bisa ditonton di akun EClub Anda sampai 120 hari setelah acara, dan lembar kerjanya tetap Anda terima." },
    { q: "Apakah ini jualan aplikasi?", a: "Tidak. Aplikasi EClub hanya alat kecil untuk menyimpan rencana Anda, dan dibahas paling lama lima menit. Akun gratis sudah cukup. Paket Didampingi sudah termasuk EClub Plus 1 bulan dan tidak diperpanjang otomatis." },
    { q: "Bagaimana cara membayarnya?", a: "Buat akun EClub gratis, pilih paket, lalu bayar dari halaman pesanan. Setelah lunas, link Zoom ada di menu Event di akun Anda." },
    { q: "Bisa minta uang kembali?", a: "Bila EClub membatalkan acara, Anda bisa memilih jadwal ulang atau uang kembali penuh. Bila Anda yang berhalangan, kabari kami paling lambat 24 jam sebelumnya untuk dijadwalkan ulang." },
  ];

  return (
    <>
      {/* 1. Pembuka */}
      <header className="relative overflow-hidden bg-[linear-gradient(160deg,#2a0d10_0%,#5a1414_70%,#7a1d1b_100%)] text-white">
        <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
          <div className="flex items-center justify-between py-5">
            <Link href="/"><Logo light /></Link>
            {open && <Link href="#paket" className="text-sm font-semibold text-white/85 hover:text-white">Lihat paket</Link>}
          </div>
          <div className="grid items-end gap-6 pt-4 lg:grid-cols-[1.15fr_0.85fr] lg:pt-8">
            <div className="lg:pb-20">
              <p className="flex items-center gap-2 text-xl font-bold text-gold"><Flame className="h-6 w-6 fill-gold" /> Nyala Lagi</p>
              <h1 className="mt-4 text-[2.5rem] leading-[1.05] font-extrabold tracking-tight text-balance sm:text-7xl lg:text-[4.5rem]">
                Usaha sudah <span className="whitespace-nowrap">bertahun-tahun.</span>
                <span className="mt-3 block text-[1.9rem] leading-[1.12] font-bold text-gold sm:text-5xl lg:text-[3rem]">Kok rasanya <span className="whitespace-nowrap">begini-begini</span> saja?</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/90 lg:text-xl">
                Makin ke sini malah makin pusing. Harus AI, harus iklan, harus digital marketing. <b className="text-white">Mulai dari mana?</b> Dalam {lama}, kita bongkar kenapa semangat bisa padam, dan cara menyalakannya lagi berdasarkan fakta dan data.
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
            <Lanterns className="mx-auto w-full max-w-[400px] overflow-visible lg:max-w-none" />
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
          <div className="mx-auto mt-14 max-w-5xl px-5 lg:mt-20 lg:px-10 lg:text-center">
            <p className="text-lg text-white/75 lg:text-xl">Belum lagi daftar ini, yang makin hari makin panjang:</p>
            <ul className="mt-5 flex flex-wrap gap-2.5 lg:justify-center lg:gap-3">
              {HARUS.map((x) => <li key={x} className="rounded-full border border-white/25 px-4 py-2 text-[15px] text-white/85 lg:text-lg">{x}</li>)}
            </ul>
            <p className="mt-10 text-[2.5rem] leading-[1.08] font-extrabold tracking-tight text-balance text-gold sm:text-6xl">“Aku harus mulai dari mana?”</p>
            <p className="mt-5 text-lg leading-relaxed text-white/80 lg:text-xl">Kalau pertanyaan ini sering lewat di kepala Anda, <b className="text-white">halaman ini untuk Anda.</b></p>
          </div>
        </section>

        {/* 3. Jenis padam */}
        <section className="mx-auto max-w-6xl px-5 py-16 lg:px-10 lg:py-28">
          <h2 className="text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-heading sm:text-7xl">
            Anda bukan malas.
            <span className="block text-brand">Anda sedang padam.</span>
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed lg:text-xl">Orang malas tidak akan bertahan sejauh ini. Padamnya pun tidak sama pada setiap orang, jadi cara menyalakannya juga berbeda. Anda yang mana?</p>
          <ol className="mt-12 grid gap-10 lg:grid-cols-3 lg:gap-12">
            {PADAM.map((x, i) => (
              <li key={x.t} className="grid grid-cols-[3.2rem_1fr] lg:block">
                <span className="text-6xl leading-none font-extrabold text-gold lg:text-8xl">{i + 1}</span>
                <span>
                  <b className="block text-2xl leading-tight text-heading lg:mt-4">{x.t}</b>
                  <span className="mt-2 block text-[17px] leading-relaxed text-muted">{x.d}</span>
                  <span className="mt-3 block text-[17px] leading-relaxed font-semibold text-brand">{x.o}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-12 max-w-3xl text-2xl leading-snug font-bold text-balance text-heading sm:text-3xl">Orang yang kebanyakan beban tidak butuh ilmu tambahan. Ia butuh tahu mana yang boleh dilepas.</p>
        </section>

        {/* 4. Fakta dan data */}
        <section className="bg-white py-16 lg:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <h2 className={`${H2} max-w-3xl text-heading`}>Ini bukan perasaan Anda saja. Ada datanya.</h2>
            <ul className="mt-10 divide-y divide-line border-y border-line">
              {DATA.map((x) => (
                <li key={x.n} className="grid gap-2 py-7 lg:grid-cols-[24rem_1fr] lg:items-center lg:gap-10 lg:py-9">
                  <b className="text-5xl leading-none font-extrabold tracking-tight whitespace-nowrap text-brand sm:text-6xl">{x.n}</b>
                  <span>
                    <span className="block text-lg leading-relaxed text-heading lg:text-xl">{x.d}</span>
                    <a href={x.u} target="_blank" rel="noopener" className="mt-1.5 inline-block text-sm text-muted underline underline-offset-4">{x.s}</a>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-16 grid items-center gap-10 lg:mt-24 lg:grid-cols-2 lg:gap-16">
              <div>
                <h3 className="text-[1.9rem] leading-[1.15] font-bold tracking-tight text-balance text-heading sm:text-4xl">Lalu apa yang terbukti membantu? Melatih orangnya dulu.</h3>
                <p className="mt-5 text-lg leading-relaxed">Peneliti membandingkan dua pelatihan pada 1.500 usaha kecil di Togo, Afrika, dan memantaunya lebih dari dua tahun. Yang satu mengajarkan ilmu bisnis. Yang satu melatih cara berpikir dan inisiatif pemiliknya.</p>
              </div>
              <figure className="rounded-3xl bg-gold-soft p-6 sm:p-9">
                <figcaption className="font-semibold text-heading">Kenaikan laba setelah pelatihan</figcaption>
                <p className="mt-6 flex items-baseline justify-between gap-4 text-heading"><span>Melatih orangnya</span><b className="text-4xl font-extrabold text-brand">30%</b></p>
                <div className="mt-2 h-7 rounded-md bg-brand" />
                <p className="mt-6 flex items-baseline justify-between gap-4 text-heading"><span>Ilmu bisnis saja</span><b className="text-4xl font-extrabold">11%</b></p>
                <div className="mt-2 h-7 w-[36.7%] rounded-md bg-gold" />
                <p className="mt-5 text-sm leading-relaxed text-ink/75">Angka 11% belum cukup kuat untuk disebut pasti oleh penelitinya. <a href="https://blogs.worldbank.org/en/africacan/a-better-way-to-train-small-business-owners-using-psychology-to-teach-personal-initiative" target="_blank" rel="noopener" className="underline underline-offset-4">Sumber: Bank Dunia, 2017</a>. Hasil Anda bisa berbeda.</p>
              </figure>
            </div>
            <p className="mt-14 text-3xl leading-tight font-extrabold text-balance text-brand sm:text-5xl lg:text-center">“Entrepreneurnya dulu, bisnis hanya kendaraan.”</p>
          </div>
        </section>

        {/* 5. Materi */}
        <section className="mx-auto max-w-4xl px-5 py-16 lg:py-28">
          <h2 className={`${H2} text-heading`}>Yang kita bahas dalam {lama}</h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">Sekitar 80% waktunya untuk fakta, data, dan cara nyala lagi yang langsung Anda coba.</p>
          <ol className="mt-10 divide-y divide-line border-y border-line">
            {ACARA.map((x) => (
              <li key={x.t} className={`grid grid-cols-[4.2rem_1fr] gap-4 sm:grid-cols-[7rem_1fr] sm:gap-8 ${x.m >= 20 ? "py-6" : "py-4"}`}>
                <span className={`leading-none ${x.m >= 20 ? "text-brand" : "text-muted"}`}><b className={`block font-extrabold ${x.m >= 20 ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl"}`}>{x.m}</b><span className="text-sm font-semibold">menit</span></span>
                <span>
                  <b className={`block leading-snug text-heading ${x.m >= 20 ? "text-xl sm:text-2xl" : "text-lg"}`}>{x.t}</b>
                  <span className="mt-1 block leading-relaxed text-muted">{x.d}</span>
                </span>
              </li>
            ))}
          </ol>
          {open && <p className="mt-10"><Cta label="Saya mau ikut" className="btn-primary" /></p>}
        </section>

        {/* 6. Hasil: lembar yang benar-benar dibawa pulang */}
        <section className="overflow-hidden bg-gold-soft py-16 lg:py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-10">
            <div>
              <h2 className={`${H2} text-heading`}>Datang dengan pusing. Pulang dengan satu fokus.</h2>
              <ul className="mt-8 space-y-6">
                {[
                  ["Tahu kenapa Anda padam", "Dan apa yang perlu didahulukan untuk menyalakannya."],
                  ["Daftar “harus” yang jauh lebih pendek", "Mana yang dikerjakan, mana yang ditunda, mana yang boleh dibuang tanpa rasa bersalah."],
                  ["Rencana 90 hari", "Satu fokus, tiga langkah, dua kebiasaan. Langkah pertamanya bisa dimulai besok pagi."],
                ].map(([t, d]) => (
                  <li key={t} className="flex gap-4">
                    <Check className="mt-1 h-6 w-6 shrink-0 text-success" strokeWidth={3} />
                    <span><b className="block text-xl leading-snug text-heading">{t}</b><span className="mt-1 block leading-relaxed text-ink/80">{d}</span></span>
                  </li>
                ))}
              </ul>
              <p className="mt-8 border-t border-gold/50 pt-5 text-[15px] leading-relaxed text-ink/80">Rencananya bisa Anda simpan di aplikasi EClub supaya tidak hilang. Ini hanya alat bantu, dan akun gratis sudah cukup.</p>
            </div>
            <figure>
              <div className="relative mx-auto aspect-[1/1.08] w-full max-w-[540px]">
                <Image src="/acara/lembar-fokus.webp" alt="Contoh lembar memilah daftar harus menjadi dikerjakan, ditunda, dan dibuang" width={913} height={1291} sizes="(min-width: 1024px) 380px, 65vw" className="absolute top-0 right-0 w-[68%] rotate-[4deg] rounded-lg shadow-lift" />
                <Image src="/acara/lembar-rencana.webp" alt="Contoh lembar rencana 90 hari yang sudah diisi" width={913} height={1291} sizes="(min-width: 1024px) 380px, 65vw" className="absolute bottom-0 left-0 w-[68%] -rotate-[4deg] rounded-lg shadow-lift" />
              </div>
              <figcaption className="mt-5 text-center text-sm text-ink/70">Contoh isian. Lembar Anda berisi jawaban Anda sendiri.</figcaption>
            </figure>
          </div>
        </section>

        {/* 7. Peta SEF */}
        <section className="bg-brand-deep py-16 text-white lg:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <div className="max-w-3xl">
              <h2 className={H2}>Mulai dari mana? Lihat dulu Anda di anak tangga yang mana</h2>
              <p className="mt-5 text-lg leading-relaxed text-white/85">Namanya Peta SEF, metode yang dirumuskan Bryan dari pengalamannya mendampingi wirausaha. Nasihat untuk orang yang kehilangan semangat berbeda dengan nasihat untuk orang yang uangnya berantakan. Karena itu posisi Anda dilihat dulu, baru fokusnya dipilih.</p>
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
          </div>
        </section>

        {/* 8. Pembicara */}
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

        {/* 9. Kalau tidak ikut */}
        <section className="py-16 lg:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <h2 className={`${H2} max-w-3xl text-heading`}>Tiga bulan lagi pasti datang. Anda ada di cerita yang mana?</h2>
            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl bg-[#e4dfdc] p-6 text-[#564d4a] sm:p-9">
                <h3 className="text-2xl font-extrabold sm:text-3xl">Halaman ini Anda tutup</h3>
                <ol className="mt-7 space-y-6">
                  {[["Besok", "Buka usaha, capek, tutup, tidur. Sama seperti hari ini."], ["Bulan depan", "Ada tren baru lagi. Daftar “harus” Anda bertambah satu."], [after(90) || "Tiga bulan lagi", "Pertanyaannya masih sama: “Aku harus mulai dari mana?”"]].map(([a, b]) => (
                    <li key={a}><b className="block text-lg">{a}</b><span className="mt-0.5 block text-[17px] leading-relaxed">{b}</span></li>
                  ))}
                </ol>
              </div>
              <div className="rounded-3xl bg-brand p-6 text-white shadow-lift sm:p-9">
                <h3 className="flex items-center gap-2 text-2xl font-extrabold text-gold sm:text-3xl"><Flame className="h-7 w-7 fill-gold" /> Anda ikut</h3>
                <ol className="mt-7 space-y-6">
                  {[[after(1) || "Besoknya", "Anda bangun dan sudah tahu satu langkah yang harus dikerjakan."], [after(30) || "Bulan pertama", "Waktunya mengecek langkah pertama. Yang lain memang sengaja ditunda."], [after(90) || "Tiga bulan lagi", "Anda memberi nilai nyala lagi, lalu membandingkannya dengan nilai hari ini."]].map(([a, b]) => (
                    <li key={a}><b className="block text-lg">{a}</b><span className="mt-0.5 block text-[17px] leading-relaxed text-white/85">{b}</span></li>
                  ))}
                </ol>
              </div>
            </div>
            <p className="mt-6 text-sm leading-relaxed text-muted">Hasil setiap orang berbeda. Kami menyiapkan materi dan caranya, Anda yang melangkah.</p>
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
                  <p className="mt-1 text-muted">Ikut pelatihannya, lalu jalankan sendiri.</p>
                  <p className="mt-5 text-5xl font-extrabold tracking-tight text-heading">{rupiah(o.price)}{o.early && <span className="mt-1 block text-lg font-semibold text-muted line-through sm:mt-0 sm:ml-3 sm:inline sm:text-xl">{rupiah(e.price)}</span>}</p>
                  {o.early ? <p className="mt-1 text-sm text-muted">Mulai {new Date(e.early_until!).toLocaleDateString("id-ID", { day: "numeric", month: "long", ...tz })} menjadi {rupiah(e.price)}</p> : null}
                  <ul className="mt-6 flex-1 space-y-3 text-[15px] leading-relaxed">
                    {[`Pelatihan langsung ${lama} lewat Zoom`, "Lembar kerja 8 halaman, termasuk rencana 90 hari", "Rekaman, bisa ditonton ulang sampai 120 hari", "E-sertifikat peserta"].map((x) => (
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
                {seatText && <>{seatText}, supaya pertanyaan peserta sempat dijawab. </>}{lain.length ? `Ada juga jadwal ${lain.join(", ")}. Tanggalnya dipilih saat mendaftar.` : "Jadwal berikutnya belum ditentukan."}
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
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/90 lg:text-xl">Bertahun-tahun pengalaman Anda tidak hilang. Kali ini, Anda tahu harus mulai dari mana.</p>
            <div className="mt-8 flex flex-col items-center gap-5">
              <Cta />
              {open && <p className="text-sm text-white/85">{[day, rupiah(o.price) + (o.early ? ` sampai ${lastEarly}` : ""), seatText].filter(Boolean).join(" · ")}</p>}
              {wa && (
                <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Halo Admin EClub, saya mau tanya tentang pelatihan Nyala Lagi.")}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 font-semibold text-white">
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
