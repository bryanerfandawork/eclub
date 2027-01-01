import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ChevronDown, Circle, Crown, Flame, Gift, MessageCircle, Quote, Sparkles, Ticket, Users, Building2, Smartphone, Monitor, Repeat, Bell, CalendarCheck2, HardDrive, FileSpreadsheet, LogIn, QrCode, FileText } from "lucide-react";
import { PromoBadge } from "@/components/promo-badge";
import { EtalaseSection } from "@/components/landing/etalase-section";
import { aiConfigured } from "@/lib/ai";
import { DreamCalc } from "@/components/landing/dream-calc";
import { DevicesMockup } from "@/components/landing/devices";
import { InquiryForm } from "@/components/landing/inquiry-form";
import { isDemoMode } from "@/lib/supabase/config";
import { createPublicClient } from "@/lib/supabase/public";
import { regencyName } from "@/lib/regions";
import { Logo } from "@/components/logo";
import { SEF_PHASES, SEF_STEPS, SPARK } from "@/lib/sef";
import { trialConfig } from "@/lib/trial";
import { payAuto, payCopy } from "@/lib/payments/mutasiku";
import { WA_GROUP, waGroupsOn } from "@/lib/wa-group";
import { communityWaUrl, couponInfo, DEFAULT_FEATURES, getFeatures, getSettings, limitFor, quranOn, visibleFeatures } from "@/lib/plans";
import { PRO_PERKS } from "@/lib/pro-ai";
import { listTestimonials } from "@/lib/testimonials";
import { eventPage } from "@/lib/event-offer";
import { rupiah } from "@/lib/format";
import { AIO_KEYS, allInOne, PARKIR_MOTOR, perDayPrice } from "@/lib/all-in-one";
import { assistantConfig } from "@/lib/assistant-config";
import { WEEK_LIBUR, WEEK_TARGET } from "@/lib/consistency";
import { DreamScene } from "@/components/dreams/scene";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { defaultAvatar, type AvatarConfig } from "@/lib/avatar";
import { TEST_LIMIT } from "@/lib/compass";
import { TEST_KEYS, TESTS } from "@/lib/siapa";
import { parsePartners } from "@/lib/partners";

/**
 * Halaman depan sama untuk semua tamu, jadi disimpan di CDN dan diperbarui tiap 5 menit (anggota yang sudah masuk dialihkan middleware).
 * Jangan membaca cookies(), searchParams, atau createClient() dari server.ts di sini, nanti halaman ini lambat lagi.
 * Simpan di Admin langsung memperbaruinya lewat revalidatePath("/").
 */
export const revalidate = 300;

/**
 * Halaman depan (versi ringkas, 13 Des 2026, Ridha): tamu → daftar gratis → berbayar.
 * Alur: hero → "ganti banyak aplikasi" → 5 fitur unggulan (Mimpi, Teman Tumbuh, Keuangan, Aktivitas, Bisnisku)
 * → Pro AI → semua fitur (chip, semuanya tetap terlihat) → perangkat → SEF (Bryan Erfanda Putra) → kalkulator
 * → harga → ekosistem → kolaborasi (formulir) → FAQ → CTA. Penjelasan detail tiap fitur ada di Pusat Informasi (lib/guide.ts),
 * bukan di sini. Saat fitur berubah: perbarui lib/all-in-one.ts, lib/fitur-lengkap.ts (/fitur), PLUS_PERKS di bawah, /fitur-plus, dan /paket.
 */

type Tier = "Gratis" | "Plus" | "Pro AI" | "Gratis + Plus";

function TierTag({ tier, dark = false }: { tier: Tier; dark?: boolean }) {
  const cls =
    tier === "Pro AI"
      ? "bg-gradient-to-r from-brand-deep to-brand text-gold ring-1 ring-gold/40"
      : tier === "Plus"
        ? dark
          ? "bg-gold text-brand-deep"
          : "bg-brand text-white"
        : tier === "Gratis"
          ? dark
            ? "bg-white/15 text-white"
            : "bg-success/10 text-success"
          : dark
            ? "bg-white/15 text-gold"
            : "bg-gold-soft text-brand";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${cls}`}>{tier}</span>;
}

/** Satu blok fitur unggulan: pertanyaan yang bikin mengangguk, 3-4 poin, dan satu visual. */
function Flagship({ id, eyebrow, title, desc, points, visual, reverse = false, lead = false, cta, note }: { id: string; eyebrow: string; title: ReactNode; desc: string; points: { t: string; tier: Tier }[]; visual: ReactNode; reverse?: boolean; /** Di HP gambarnya tampil lebih dulu. */ lead?: boolean; cta: { href: string; label: string }; note?: ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-16 lg:px-10 lg:pt-24">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <div className={reverse ? "lg:order-2" : ""}>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-heading sm:text-4xl">{title}</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">{desc}</p>
          <ul className="mt-6 space-y-2.5">
            {points.map((p) => (
              <li key={p.t} className="flex items-start gap-2.5 text-[15px] text-ink">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <span className="flex-1">{p.t}</span>
                <TierTag tier={p.tier} />
              </li>
            ))}
          </ul>
          {note && <div className="mt-5">{note}</div>}
          <Link href={cta.href} className="btn-primary mt-7 px-6 py-3.5 text-[15px]">
            {cta.label} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className={`${lead ? "order-first" : ""} ${reverse ? "lg:order-1" : ""}`}>{visual}</div>
      </div>
    </section>
  );
}

const AV_P: AvatarConfig = { ...defaultAvatar("P"), style: "hijab", hair: "#D4A53A", outfit: "#F3EDE4", name: "Tumbu", wear: { item: "piala" } };
const AV_L: AvatarConfig = { ...defaultAvatar("L"), outfit: "#D4A53A", name: "Tumbu", wear: { head: "peci" } };

function PhoneMockup({ ai = false }: { ai?: boolean }) {
  return (
    <div className="relative mx-auto w-[280px] sm:w-[300px]">
      <div className="absolute -inset-10 -z-10 rounded-full bg-gold/25 blur-3xl" />
      <span className="absolute -top-3 -right-4 z-10 animate-rise rounded-2xl bg-white px-3 py-2 text-xs font-bold text-heading shadow-lift sm:-right-12">
        🎉 Misi selesai · <span className="text-brand">+30 poin</span>
      </span>
      {ai && (
        <a href="#pro-ai" className="absolute -bottom-8 -left-6 z-10 w-[220px] animate-rise rounded-2xl bg-white p-3 text-left shadow-lift ring-1 ring-gold/40 transition hover:-translate-y-0.5 sm:-left-24 sm:bottom-14">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-heading">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-gold"><Sparkles className="h-3 w-3" /></span> Asisten Pro AI
          </span>
          <span className="mt-2 ml-auto block w-fit max-w-[95%] rounded-xl rounded-br-sm bg-brand px-2.5 py-1.5 text-[11px] text-white">Besok kirim proposal. Makan siang 30rb pakai OVO</span>
          <span className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-semibold">
            <span className="rounded-full bg-success/10 px-2 py-0.5 text-success">✓ Rencana besok</span>
            <span className="rounded-full bg-success/10 px-2 py-0.5 text-success">✓ Keuangan · OVO</span>
          </span>
        </a>
      )}
      <div className="overflow-hidden rounded-[2.6rem] border-[10px] border-heading bg-paper shadow-lift">
        <div className="bg-gradient-to-b from-brand to-brand-deep px-4 pt-2 pb-4 text-white">
          <div className="mx-auto h-5 w-24 rounded-full bg-heading" />
          <div className="mt-2 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-white/70">Selamat pagi,</p>
              <p className="text-base font-bold">Rina 👋</p>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-brand-deep">
              <Flame className="h-3 w-3" /> 12 hari
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <TemanTumbuh a={AV_P} mood="girang" size={86} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold">Tumbu kenyang! 🍚🥗🍎</p>
              <p className="mt-0.5 text-[10px] text-white/70">Level 7 · Tunas</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-[68%] rounded-full bg-gold" />
              </div>
              <p className="mt-1.5 text-[10px] text-gold">Misi hari ini 2/3 · peti hadiah 🎁</p>
            </div>
          </div>
        </div>
        <div className="space-y-2.5 p-3.5">
          <div className="rounded-2xl bg-white p-3 shadow-soft">
            <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">Mimpi · Ibadah</p>
            <p className="text-sm font-bold text-heading">Umroh berdua</p>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-paper">
              <div className="h-full w-[38%] rounded-full bg-brand" />
            </div>
            <p className="mt-1 text-[9px] text-muted">Rp23 jt dari Rp60 jt · 38%</p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-3">
            <p className="text-[11px] font-bold text-heading">Yang dikerjakan hari ini · 1/3</p>
            {[
              ["Posting promo keripik", "🎯 Jualan online", true],
              ["Kirim proposal ke klien", "🏢 Project Wedding", false],
              ["Rapat pengurus jam 8", "🕌 Pengajian", false],
            ].map(([t, label, done]) => (
              <p key={String(t)} className="mt-2 flex items-center gap-2 text-[11px]">
                {done ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" /> : <Circle className="h-3.5 w-3.5 shrink-0 text-line" />}
                <span className="min-w-0">
                  <span className={`block truncate ${done ? "text-muted line-through" : "text-ink"}`}>{t}</span>
                  <span className="block text-[9px] text-muted">{label}</span>
                </span>
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function Home() {
  const [features, settings, testimonials] = await Promise.all([getFeatures(), getSettings(), listTestimonials()]);
  // Database gagal dibaca saat memperbarui: pertahankan halaman yang tersimpan, jangan ganti dengan harga bawaan.
  if (settings.settings_failed && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("Pengaturan belum bisa dibaca");
  // Harga normal, lalu harga setelah kupon (kode teman atau kode umum NEWECLUB).
  const coupon = couponInfo(settings);
  const promo = !!coupon.code && coupon.pct > 0;
  const listMonthly = Number(settings.plus_price_monthly) || 0;
  const listYearly = Number(settings.plus_price_yearly) || 0;
  const monthly = promo ? coupon.after(listMonthly) : listMonthly;
  const yearly = promo ? coupon.after(listYearly) : listYearly;
  const save = monthly && yearly ? Math.round((1 - yearly / (monthly * 12)) * 100) : 0;
  const saveRp = monthly && yearly ? monthly * 12 - yearly : 0;
  const perMonth = yearly ? Math.round(yearly / 12 / 100) * 100 : 0;
  const rate = Number(settings.affiliate_rate) || 20;
  const highlights = assistantConfig(settings).highlights;
  // Harga Plus tahunan per hari dari Admin > Paket. Bila kupon umum aktif, pakai harga setelah kupon
  // (siapa pun bisa memakai kodenya), dan selalu disebut "dengan kupon".
  const dayPrice = perDayPrice(yearly);
  const dayNote = promo ? ` dengan kupon ${coupon.code}` : "";
  const couponOff = Number(settings.coupon_discount) || 10;
  const teamM = Number(settings.team_max_monthly) || 5;
  const teamY = Number(settings.team_max_yearly) || 15;
  const ai = aiConfigured();
  const lim = (key: string) => (features.find((f) => f.key === key) ?? DEFAULT_FEATURES.find((f) => f.key === key))?.free_limit ?? 0;
  // Fitur yang tier-nya diatur di Admin > Paket (Gratis 0 = tampil "Plus").
  const plusOnly = [...new Set([...AIO_KEYS, "ws_approval", "ws_report", "ws_followup", "ws_unfinished", "ws_notice", "start_screen"])].filter((k) => ((features.find((f) => f.key === k) ?? DEFAULT_FEATURES.find((f) => f.key === k))?.free_limit ?? null) === 0);
  const tierOf = (key: string): Tier => (plusOnly.includes(key) ? "Plus" : "Gratis");
  // Disembunyikan di Admin > Paket = hilang juga dari halaman ini.
  const quran = quranOn(settings);
  const aio = allInOne(ai, plusOnly, quran);
  const featureCount = Math.floor(aio.reduce((n, g) => n + g.items.length, 0) / 5) * 5;
  const proListM = Number(settings.pro_price_monthly) || 0;
  const proListY = Number(settings.pro_price_yearly) || 0;
  const proM = promo ? coupon.after(proListM) : proListM;
  const proY = promo ? coupon.after(proListY) : proListY;
  const freeProj = lim("team_workspace");
  const freeMem = Number(settings.team_max_free) || 1;
  const freeProjText = freeProj > 0 ? `${freeProj} project dengan ${freeMem} anggota` : "";
  const trialCfg = trialConfig(settings);
  const retMonths = Number(String(settings.retention_months ?? 6).replace(/"/g, "")) || 6;
  const communityUrl = communityWaUrl(settings);
  const waHour = `${String(Math.min(10, Math.max(4, Number(settings.wa_morning_hour) || 6))).padStart(2, "0")}.00`;
  type PubEvent = { id: string; title: string; speaker: string | null; starts_at: string; price: number; plus_price: number; regency: string | null; location: string | null; slug?: string | null };
  let events: PubEvent[] = [];
  if (!isDemoMode) {
    const { data } = await createPublicClient().rpc("public_events");
    events = (data as PubEvent[] | null) ?? [];
  }
  const nextEvent = events[0];
  const partners = parsePartners(settings.landing_partners);
  const tgl = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const cell = (limit: number | null, unit: string | null) =>
    limit === 0 ? <span className="text-line">—</span> : limit == null ? (unit ? "Tanpa batas" : <span className="font-bold text-success">✓</span>) : `${limit} ${unit ?? ""}`;

  // Isi Plus: 8 teratas tampil, sisanya di "Lihat semua isi Plus". Sinkron dengan /fitur-plus & /paket.
  const PLUS_PERKS = [
    `Aktivitas bersama tim: usaha, project, kuliah, komunitas, pengajian, hingga ${teamY} anggota (tahunan). Anggota cukup akun gratis`,
    "Kerja tim rapi: checklist + bukti foto per poin, ACC atasan, laporan PDF & PowerPoint sekali klik",
    "Bisnisku terhubung penuh: resep → HPP, produksi otomatis, kasir, stok, laba, pajak, zakat & izin usaha",
    "Shift tim: tahu siapa bertugas, jualannya berapa, dan uang lacinya pas atau tidak. Nota ke WhatsApp atau printer Bluetooth",
    "Banyak usaha dalam satu tempat + karyawan jadi operator kasir/stok",
    "Gaji karyawan + slip PDF otomatis ke HP karyawan",
    "Keuangan lengkap: usaha & keluarga tanpa batas, kas bersama, kekayaan bersih, laporan PDF/Excel (laba rugi, arus kas, neraca, umur piutang, rekening koran)",
    "Backup otomatis semua data ke Google Drive Anda (harian/mingguan/bulanan) + pulihkan kapan saja",
    "Acara + undangan & pengingat HP, tersambung Google Calendar",
    "Linimasa ala Path: bagikan momen & check-in, lalu satu ketukan masuk ke CV, Acara, dan Keuangan",
    "Teman Tumbuh penuh: seluruh peta, poin dari semua aktivitas, Layar Mulai Hari, Toko Avatar, Tukar Koleksi & jalur emas Musim",
    "Tantangan dengan Mode Fokus: 3 sekaligus, lama bebas (hari, bulan, tahun), dan tulis tantangan sendiri. Pengingat sampai 3 jam per tantangan, atau 5 sampai 15 menit sebelum waktu sholat, plus laporan PDF",
    "Ikhtiar Langit lengkap: penghitung untuk semua dzikir, shalawat (1.000x, Nariyah, Munjiyat), dan doa, bisa dijeda dan dilanjutkan. Doa dan amalan sesuai hajat Anda dipantau setiap hari tanpa batas. Bacaan sendiri & pengingat tanpa batas, plus Game Doa & Afirmasi bersama avatar: puluhan afirmasi, juga dari mimpi Anda sendiri",
    ...(quran ? ["Al-Qur'an dengan arti di bawah setiap kata dan tajwid berwarna untuk 30 juz, plus rencana khatam: pilih mau selesai kapan, halaman per harinya dihitung sendiri. Catatan di setiap ayat, simpan ayat tanpa batas, dan semua riwayat baca"] : []),
    "Diary + Halaman Kreatif tanpa batas: gambar dengan stabilo, crayon & kuas, ratusan warna, stiker, selotip hias, potongan kertas & foto, lalu pamerkan ke Linimasa/Komunitas",
    "Mimpi Bersama: ajak teman/keluarga menabung untuk liburan atau umrah bareng, tiap orang catat setorannya",
    "Pengingat berulang tanpa batas: langganan, pajak, SIM, sewa. Diingatkan sejak H-30 sampai ditekan Selesai, uangnya langsung tercatat",
    "Mimpi tanpa batas, masing-masing dengan gambar atau fotonya sendiri, plus rencana harian & kebiasaan tanpa batas",
    "Atur sendiri kartu geser di Hari ini: bisnis, tagihan, stok, target, dan lainnya",
    "Pomodoro 50/10, puluhan lagu lofi, gamelan, dan popdut, link YouTube, serta semi fokus, juga untuk tim Anda saat shift, dan jam Panduan hari sesuai jadwal Anda",
    "Diingatkan di HP saat waktu luang Anda: satu langkah kecil untuk mimpi, lengkap dengan jejak 30 hari",
    "EClub Growth Compass lengkap: Talent Type, People Style, Business Skills, dan Life Balance terbuka. Kelima tes menjadi satu kesimpulan yang terhubung dengan mimpi, bisnis, dan keuangan Anda, plus 3 langkah berikutnya. Termasuk CV otomatis (PDF)",
    "Papan pengumuman tim: info penting tampil di HP semua anggota, dan Anda tahu siapa yang belum baca",
    "Tugas belum beres? Tim melapor alasannya sekali isi (lanjut besok, tidak dikerjakan, ada kendala), Anda tinggal memutuskan",
    "Tindak lanjut di laporan tugas: banyak poin, untuk siapa saja di tim, dengan deadline dan pengingat sampai beres",
    "Catatan rapat yang langsung jadi tugas, timer kerja & presensi, dan lokasi kerja (tim hanya bisa mulai di tempat yang Anda tentukan)",
    "Tim melaporkan semua uang masuk & keluar toko dalam satu laporan. Anda tinggal ACC atau minta revisi, termasuk QRIS yang masuk rekening pribadi",
    "Tugas rutin yang muncul sendiri & template tugas",
    "Aktivitas Induk: pantau semua tim & cabang dari satu layar",
    "Beberapa target sekaligus dari mimpi: jualan per hari atau uang masuk per bulan, progres terisi dari Kasir & Keuangan, dibandingkan dengan bulan lalu",
    "Produk dengan ukuran, warna, rasa & varian lain: stok dan harga per varian, unggah banyak produk sekaligus, diskon cukup isi persennya",
    "Catat tugas dari Hari ini, langsung masuk ke aktivitas tim: pilih kartunya, tulis poinnya, atau tambahkan ke tugas yang sudah ada",
    "Pesanan jadi tugas tim: catatan per barang (nama, nomor, ucapan) langsung masuk ke Aktivitas, lengkap dengan petugas dan deadline",
    "Paket hemat (bundling): gabungkan beberapa produk, pembeli pilih ukurannya, stok dan untung terhitung sendiri",
    "Etalase dengan profil toko lengkap: jam buka per hari, galeri, kabar & promo, ulasan pembeli asli, dan angka kunjungan",
    "Utang supplier, piutang pelanggan & kasbon usaha tanpa batas, diingatkan H-3 sampai lewat tempo, tagih lewat WA",
    "Tagihan, piutang, kantong & kategori sendiri tanpa batas + grafik 6 bulan",
    "Keuangan project: pembayaran klien & bagi laba ke mimpi",
    "Peta Income 6 bulan, 9 ide penghasilan yang cocok, kelas khusus Plus + sertifikat",
    "Harga khusus mentoring & event",
    `Kupon pribadi: teman hemat ${couponOff}%, Anda dapat bagi hasil ${rate}%`,
    ...(waGroupsOn(settings).includes("member") ? [`Grup WhatsApp khusus ${WA_GROUP.member.name}: bertanya & saling menyemangati bersama member lain`] : []),
    "Bantuan prioritas lewat WhatsApp",
  ];

  const FREE_LIST = [
    ...(lim("reminder") === 0 ? [] : [`Pengingat berulang${lim("reminder") ? `: ${lim("reminder")} pengingat` : ""}, diingatkan pada hari H (pajak, langganan, dokumen)`]),
    "Tampilan simpel, mudah untuk pemula",
    `Teman Tumbuh, misi harian, poin & lencana`,
    `Mimpi bergambar (${lim("dreams")}), bisa memakai foto sendiri`,
    "Tahap saya: tahu sedang di tahap mana dan langkah berikutnya",
    "Tes Growth Stage: 10 pertanyaan untuk tahu tahap Anda dan langkah pertamanya",
    "Kartu geser di Hari ini: pekan ini, keuangan, ikhtiar, dan hasil tes",
    "Sekarang ngapain? dan Panduan hari, plus Pomodoro 25/5 layar penuh dengan beberapa lagu",
    "1 langkah kecil untuk mimpi setiap hari & tombol sisihkan uang mulai Rp1.000",
    "3 pertanyaan untuk yang belum tahu mimpinya",
    `Hari ini: ${lim("daily_action")} rencana/hari dengan deadline-nya & ${lim("habits")} kebiasaan tetap`,
    `Catat keuangan cukup diketik · ${lim("fin_pockets")} kantong, ${lim("fin_books")} buku usaha, ${lim("fin_debts")} tagihan pribadi, ${lim("fin_book_debts")} utang/piutang usaha, ${lim("fin_categories")} kategori sendiri`,
    freeProjText ? `Aktivitas sendiri + ${freeProjText}` : "Aktivitas sendiri + ikut aktivitas & acara yang mengundang Anda",
    ...(lim("challenge") === 0 ? [] : [`Tantangan dengan Mode Fokus${lim("challenge") ? `: ${lim("challenge")} tantangan` : ""}${lim("challenge_days") ? `, sampai ${lim("challenge_days")} hari` : ""} + pengingat HP, waktu sholat sesuai kotamu & evaluasi akhir`]),
    "Ikhtiar Langit: saran doa dan amalan untuk setiap hajat (3 dipantau setiap hari), dzikir sesudah sholat 33x, dan pengingat waktu sholat. Ada juga untuk Kristen, Katolik, Hindu, Buddha, Khonghucu, dan umum",
    ...(quran ? [`Al-Qur'an 30 juz dengan halaman seperti mushaf cetak: arti Kemenag, tulisan Latin, suara qari, tanda berhenti, bacaan rutin yang tidak tertimpa surat lain, target harian, dan bisa dibaca tanpa internet. Ada panduan cara membaca tajwid dengan contoh dan suara. Arti per kata dan tajwid berwarna bisa dicoba di Al-Fatihah dan juz 30${lim("quran_marks") ? `. Simpan ${lim("quran_marks")} ayat` : ""}`] : []),
    "Linimasa: lihat momen teman & beri reaksi",
    "Ikut Mimpi Bersama saat diajak teman: catat setoran & centang langkah",
    `Diary rahasia berkunci PIN (${lim("diary")} catatan/bulan) + ${lim("diary_kreatif")} Halaman Kreatif/bulan untuk menggambar & tempel stiker`,
    "Backup manual ke Google Drive Anda (Excel rapi) & pulihkan kapan saja",
    "Kartu Member + harga khusus member",
    `${lim("targets") ? `${lim("targets")} target` : "Target"} dari mimpi & Peta Income bulan ini, terisi dari catatan`,
    "Rapor Mingguan dengan satu fokus, kelas gratis & komunitas",
  ];

  const FAQ = [
    { q: "Benarkah semua ini ada dalam satu aplikasi?", a: `Benar. Mimpi, Hari ini, Teman Tumbuh, keuangan, Aktivitas & Acara, CV, EClub Growth Compass (5 tes mengenal diri), kelas, sampai Bisnisku (kasir, stok, produksi & HPP, etalase, gaji karyawan, laba, pajak & izin usaha) ada di satu akun EClub. Datanya saling tersambung, jadi tidak perlu mencatat dua kali. Contohnya, event yang Anda ikuti dan jadwal shift langsung masuk ke daftar jadwal, dan waktu fokus Anda langsung masuk ke Rapor Mingguan.${ai ? " Asisten WhatsApp dan AI pribadi ada di paket Pro AI." : ""}` },
    { q: "Fiturnya banyak. Apa tidak membingungkan?", a: "Tidak. Anda cukup membuka satu halaman, Hari ini. Cukup 4 tombol: uang, kebiasaan, syukur, dan tugas. Ketuk satu, isinya langsung muncul di tempat. Geser kartunya untuk rekap cepat: angka pekan ini, keuangan, aktivitas, sampai hasil tes Anda. Di bawahnya ada mimpi, satu hal terpenting saat ini, lalu daftar kebiasaan dan tugas hari itu. Yang seru, seperti avatar, mimpi bergambar, dan poin, ada di Taman. Teman dan tim ada di Aktivitas. Anda memilih sendiri 7 tombol fitur yang tampil di sana, dan fitur lain menunggu di Menu sampai Anda butuh. Bingung dengan satu bagian? Ketuk tanda tanya di samping judulnya, penjelasannya langsung muncul." },
    { q: "Apakah versi gratis benar-benar bisa dipakai?", a: `Ya, gratis selamanya dan tanpa kartu kredit: Teman Tumbuh dengan misi & poin, Mimpi, Growth Stage, Hari ini (rencana, kebiasaan, syukur), Diary rahasia berkunci PIN, catat keuangan cukup diketik seperti chat, Aktivitas sendiri, Rapor Mingguan, Kartu Member, dan kelas gratis. Anda juga bisa ${freeProjText ? `membuat ${freeProjText} dan ` : ""}ikut aktivitas & acara yang mengundang Anda. Menunya sengaja dibuat simpel. Saat upgrade, menu lengkap muncul sendiri dan data tetap aman.` },
    ...(dayPrice ? [{ q: "Kenapa bisa semurah itu?", a: `Karena satu aplikasi menggantikan banyak langganan. Plus tahunan ${rupiah(yearly)} per tahun${dayNote}, kalau dibagi 365 hari hanya ${rupiah(dayPrice)} per hari${dayPrice < PARKIR_MOTOR ? ", lebih murah dari sekali bayar parkir motor" : ""}. Anggota tim, pasangan, dan staf yang Anda ajak cukup memakai akun gratis.` }] : []),
    { q: "Apakah EClub hanya untuk pengusaha?", a: "Tidak. EClub untuk siapa saja yang ingin bertumbuh: mahasiswa, karyawan, ibu rumah tangga, pengurus pengajian, freelancer, maupun pemilik usaha. Yang kami latih adalah pola pikir entrepreneur, dan kendaraannya bisa karier, usaha, investasi, atau gabungannya." },
    { q: "Bagaimana EClub mengingatkan pajak dan langganan?", a: `Di menu Pengingat, catat sekali: internet, listrik, BPJS, pajak kendaraan, SIM, sewa, domain, atau apa saja, lalu pilih ulangannya. Setelah beres, tekan Selesai: uangnya tercatat di Keuangan dari rekening yang Anda pilih dan jadwal berikutnya dibuat. Utang dan cicilan tetap di Tagihan & Piutang, dan otomatis terlihat di Pengingat. Gratis: 1 pengingat, diingatkan pada hari H. Plus: tanpa batas, sejak H-30, diulang sampai selesai.${ai ? " Pro AI: isi lewat kalimat atau foto, dan ikut ringkasan pagi WhatsApp." : ""}` },
    { q: "Saya tidak paham akuntansi. Laporan keuangannya bisa saya mengerti?", a: `Bisa. Halaman pertama hanya berisi satu kalimat, perjalanan uang dari awal sampai akhir bulan, belanja terbanyak, dan yang perlu diperhatikan. Untuk buku Pribadi bulan ini gratis. Plus menambah laporan lengkap untuk semua buku dan periode: laba rugi, arus kas, neraca, umur piutang, dan perbandingan dengan periode sebelumnya, siap PDF dan Excel.${ai ? " Dengan Pro AI, laporannya dijelaskan dengan bahasa sehari-hari." : ""}` },
    { q: "Saya bukan pedagang. Apa gunanya target?", a: `Pilih target uang masuk per bulan, misalnya sampingan Rp1 juta untuk mimpi Anda. Setiap kali Anda mencatat uang masuk, progresnya naik sendiri dan terlihat di Hari ini. Yang berjualan bisa memakai target jual per hari, terisi dari Kasir. Setiap Minggu, EClub menunjukkan hasilnya dan Anda memilih satu fokus saja. Gratis ${lim("targets") ?? "beberapa"} target, Plus bisa beberapa sekaligus.${ai ? " Pro AI menyarankan fokusnya." : ""}` },
    { q: "Saya mengelola usaha orang lain. Apakah omzetnya dihitung sebagai uang saya?", a: "Tidak. Pilih Saya hanya mengelola di Bisnisku. Kasir, stok, dan laporannya tetap jalan, tetapi uang usahanya tidak masuk kekayaan, Peta Income, atau saran target Anda. Yang dihitung hanya gaji atau bagian yang benar-benar Anda terima. Bisnisku ada di paket Plus." },
    { q: "Sudah punya target, lalu bagaimana cara mencapainya?", a: "Di bawah target ada empat cara menjalaninya: Tantangan & Kebiasaan untuk yang dilakukan setiap hari, Aktivitas untuk pekerjaan dan tugasnya, Acara untuk yang ada tanggalnya, dan Ikhtiar Langit untuk doanya, sesuai keyakinan Anda. Semuanya tersambung ke mimpi yang sama, dan yang perlu dikerjakan tampil di Hari ini. Pilih yang cocok saja. Gratis bisa memakai tantangan, aktivitas sendiri, dan Ikhtiar Langit. Plus menambah tim, membuat acara, dan lebih banyak target." },
    { q: "Apa itu EClub Growth Compass?", a: `Lima tes buatan EClub untuk mengenali diri dan arah Anda. Growth Stage: lihat tahap perjalanan Anda. Talent Type: kenali bakat bawaan Anda. People Style: kenali cara Anda menghadapi orang lain. Business Skills: ukur keterampilan usaha Anda. Life Balance: cek keseimbangan hidup Anda. Setelah kelimanya terisi, Anda mendapat satu kesimpulan dan langkah berikutnya. Gratis: Growth Stage, lengkap dengan langkah pertama Anda. Plus: kelima tes dan kesimpulan yang dihubungkan dengan mimpi, bisnis, dan keuangan Anda.${ai ? " Pro AI: arahan pribadi untuk 4 minggu dari semua catatan Anda." : ""} Hasilnya bahan mengenal diri, bukan kepastian.` },
    { q: "Saya sibuk sekali. Kapan sempat mengurus mimpi?", a: "Cukup sekitar 10 menit sehari. Foto mimpi Anda tampil di Hari ini, lengkap dengan satu langkah kecil dan tombol menyisihkan uang. Gambar besarnya ada di Taman. Saat bingung mulai dari mana, Sekarang ngapain? menunjukkan satu hal terpenting. Terasa berat? Kerjakan sebagian saja. Saat uang masuk dicatat, EClub juga menawarkan menyisihkan sedikit, jadi mimpi ikut maju di tengah kesibukan. Terlewat sehari tidak masalah, besok lanjut lagi. Semua ini gratis. Plus menambah pengingat di HP pada waktu luang pilihan Anda dan jejak 30 hari." },
    { q: "Saya belum tahu mimpi saya apa. Bisa mulai?", a: "Bisa. Jawab 3 pertanyaan singkat, lalu EClub menyarankan 3 mimpi yang dekat dengan keadaan Anda, termasuk mimpi kecil 30 hari untuk dicoba dulu. Langkah pertamanya sudah disiapkan dan boleh diganti kapan saja." },
    { q: "Apa beda Peta Income, Target, dan Rapor Mingguan?", a: `Ketiganya satu alur. Peta Income menunjukkan uang Anda datang dari mana dan kurang berapa untuk mimpi. Target mengubah kekurangan itu jadi angka kecil. Rapor Mingguan menunjukkan hasilnya setiap Minggu, lalu Anda memilih satu fokus yang tampil di Hari ini. Anda cukup mencatat uang sekali di Keuangan, sisanya terisi sendiri. Semuanya bisa dipakai di paket Gratis. Plus menambah perkembangan 6 bulan dan beberapa target.${ai ? " Pro AI memberi saran fokus." : ""}` },
    { q: "Uang bos atau teman sering numpang lewat di rekening saya. Bagaimana mencatatnya?", a: "Pilih Uang lewat saat mencatat. Saldo rekening tetap cocok, tetapi uang itu tidak dihitung sebagai penghasilan, belanja, atau kekayaan Anda. EClub juga menunjukkan berapa yang belum diteruskan. Gratis untuk semua." },
    { q: "Bisa catat utang supplier dan pelanggan yang belum bayar?", a: `Bisa, untuk usaha, kas bersama, maupun arisan. Belanja stok belum dibayar? Pilih Bayar nanti: stok langsung bertambah dan utangnya tercatat sendiri. Pelanggan baru DP? Pilih Bayar nanti / DP di Kasir, sisanya masuk daftar yang harus ditagih. Gaji yang belum dibayar dan kasbon karyawan juga ikut terlihat. Sewa, cicilan, dan lainnya bisa diisi manual. Gratis ${lim("fin_book_debts")} catatan aktif, Plus tanpa batas dengan pengingat bertahap dan tagih lewat WhatsApp.` },
    { q: "Bagaimana kalau kasir diam-diam mengubah atau menghapus transaksi?", a: "Tidak bisa. Semua penjualan otomatis terekam, lengkap dengan nama kasir dan jamnya. Kalau ada yang salah, kasir menulis alasannya dan mengirim permintaan ke Anda. Stok dan uang baru berubah setelah Anda menekan ACC, dan riwayat sebelum dan sesudahnya tetap tersimpan." },
    { q: "Usaha saya menerima pesanan khusus, misalnya jersey dengan nama. Cocok?", a: "Cocok. Nama, nomor, atau permintaan khusus ditulis per barang, oleh kasir maupun pembeli di toko online. Setelah dibayar, tekan Tambahkan ke Aktivitas: isi pesanan jadi poin tugas, Anda tinggal pilih petugas dan deadline (Plus). Saat pekerjaannya selesai, kasir dikabari supaya bisa menghubungi pelanggan. Anggota tim cukup akun gratis." },
    { q: "Kasir saya dua orang, bergantian. Bisa?", a: `Bisa. Buat shift pagi dan sore di Bisnisku, lalu pilih orangnya. Tiap orang memakai akun gratisnya sendiri dan menekan Mulai shift, jadi jelas siapa yang melayani, jam berapa, dan dibayar lewat apa. Saat pulang ia menghitung uang laci, dan Anda langsung tahu pas atau tidak. Kasirnya juga punya tugas lain? Cukup menekan mulai sekali, EClub mengingatkan di HP-nya sebelum shift mulai dan saat waktunya pulang. Lupa menutup shift? Jam pulang yang benar tinggal dipilih, jadi jam kerjanya tetap tepat. Tenggang waktu terlambat bisa Anda atur. Penjualan dan tugasnya masuk satu laporan. Shift juga berlaku untuk bagian stok, dapur, atau kurir. Nota bisa dikirim ke WhatsApp atau dicetak ke printer Bluetooth (langsung dari Android dan laptop, di iPhone lewat WhatsApp). Pemilik usahanya yang perlu Plus.` },
    { q: "Apa itu Teman Tumbuh?", a: `Avatar kartun Anda di EClub. Ada 4 makanan setiap hari: tugas, kebiasaan, syukur, dan uang. Satu makanan siap setelah semua yang dijadwalkan hari itu selesai. Ketuk makanannya, terlihat mana yang sudah dan mana yang belum, lalu ketuk tulisannya bila sudah dilakukan. Yang selesai di bagian lain EClub otomatis ikut tercentang. Ada hari yang tidak selesai? Malamnya tekan Tutup hari ini: yang separuhnya selesai tetap jadi makanan, dan sisa tugasnya bisa pindah ke besok. Taman lalu menggelap, avatar tidur, dan Anda melihat kebiasaan pagi serta agenda besok. Masih perlu membuka EClub? Bangunkan saja, nanti diingatkan dengan lembut untuk istirahat. Setiap makanan yang siap, Anda yang menyuapinya, dan avatar berterima kasih dengan kata-kata yang selalu berbeda. Ia tumbuh pelan-pelan, hanya kalau disuapi. Hari itu tidak ada uang masuk atau keluar? Cukup satu ketukan, tetap dihitung. Anda juga bisa bercerita ke avatar: ia membalas dengan empati, dan (Plus) ceritanya langsung jadi isian laporan. Ada 3 misi kecil setiap hari (diam dulu selama Anda menjalani tantangan, hadiahnya tetap bisa diambil), poin, peti hadiah, level, lencana, dan Musim tiap 3 bulan. Avatar tumbuh dalam 12 tahap, dari bayi sampai sesepuh bijak, mengikuti konsistensi dan kemajuan mimpi Anda. Bolong sehari? Tidak apa-apa: targetnya ${WEEK_TARGET} dari 7 hari dengan ${WEEK_LIBUR} jatah libur. Avatar bergerak sendiri dan bisa Anda gerakkan; geser kartunya untuk melihat Kartu Karakter. Ada juga Game Doa & Afirmasi: ucapkan dzikir, doa, atau afirmasi, dan avatar ikut bermain. Plus membuka seluruh peta, gerakan salto/joget/terbang, Layar Mulai Hari, poin dari semua camilan, tukar poin di Toko Avatar, dan Tukar Koleksi antar member. Poin tidak bisa dibeli dengan uang dan tidak bisa diuangkan, jadi semuanya hasil konsisten.` },
    { q: "Apa itu Mimpi Bersama?", a: `Mimpi yang diwujudkan bareng teman atau keluarga, misalnya liburan bersama sahabat, umrah sekeluarga, atau kado patungan. Pemilik mimpi mengajak lewat username (bisa lebih dari satu orang). Setelah menerima ajakan, tiap orang mencatat setorannya sendiri: berapa, disimpan di rekening atau kantong mana, dan catatannya. Semua bisa melihat siapa sudah menabung berapa, total terkumpul, saran patungan adil per orang per bulan, dan mencentang langkah bersama. Bila memilih kantong sendiri, uangnya ikut ditandai di Keuangan, dan semua orang dikabari lewat notifikasi setiap ada setoran. Gratis: bisa diajak dan ikut menabung. Plus: mengajak sampai 10 teman per mimpi.${ai ? " Pro AI: tanpa batas + saran patungan dari AI." : ""}` },
    { q: "Tugas saya tercecer di catatan, chat, dan kepala. Bisa dirapikan?", a: "Bisa. Di Hari ini tekan Catat tugas, tulis tugasnya, lalu pilih deadline. Semuanya tersusun sendiri: yang terlewat, yang untuk hari ini, dan yang akan datang, lengkap dengan sisa harinya. Ini gratis. Dengan Plus, catatan yang sama langsung masuk ke aktivitas tim, di kartu yang Anda pilih, beserta poin checklist-nya, jadi tidak perlu menulis dua kali. Dengan Pro AI cukup tulis satu kalimat, kolomnya terisi sendiri." },
    { q: "Siapa yang perlu Plus di Aktivitas?", a: `Aktivitas sendiri gratis untuk semua. Begitu butuh bantuan orang lain, tekan Ajak tim (Plus). Hanya pembuatnya yang perlu Plus: anggota, asisten, dan tamu undangan cukup akun gratis, tetap bisa mengerjakan tugas, menyalakan timer kerja, kirim bukti, dan ikut rapat. Unduh laporan PDF/PowerPoint khusus akun Plus (biasanya pemimpin timnya). Plus tahunan hingga ${teamY} anggota per aktivitas, bulanan hingga ${teamM}. Mimpi, keuangan, dan kebiasaan pribadi anggota tetap tidak terlihat.` },
    { q: "Apa itu Linimasa?", a: `Ruang kecil untuk teman dekat di menu Aktivitas, terinspirasi Path: maks 150 teman. Bagikan pikiran, foto, check-in, sedang bersama siapa, lagu/buku/film, dan tidur/bangun lewat tombol +. Check-in hanya bisa memilih tempat asli di sekitar GPS Anda (dicek ulang oleh server), lokasi disimpan kasar. Capaian seperti syukur harian, kebiasaan lengkap, mimpi tercapai, atau lulus langkah bisa muncul otomatis, hanya yang Anda pilih, dan angka uang tidak pernah tampil. Teman memberi 5 reaksi dan komentar, dan Hari ini menampilkan kilas balik momen setahun lalu. Gratis: melihat, memberi reaksi, dan menerima ajakan berteman. Plus: membagikan momen, komentar, dan mengajak teman.${ai ? " Pro AI: rangkuman bulanan dari AI." : ""}` },
    { q: "Apa itu Tantangan dengan Mode Fokus?", a: `Pilih satu hal yang ingin dibiasakan, misalnya sholat 5 waktu, diet, atau nabung, lalu tentukan berapa lama. Setiap EClub dibuka, yang tampil lebih dulu hanya yang perlu dilakukan saat itu. HP juga mengingatkan: untuk sholat mengikuti waktu sholat di kota Anda, untuk yang lain di jam pilihan Anda. Terlewat sehari tidak mengulang dari nol. Mimpi adalah tujuannya, tantangan adalah usaha hariannya, dan keduanya bisa disambungkan. Isian dari fitur lain ikut masuk: menabung untuk mimpi, lapor uang, pelajaran yang selesai, dan dzikir. Setelah selesai, tantangan bisa menjadi kebiasaan tetap tanpa batas hari. Di akhir ada evaluasi: seberapa teratur, hari mana yang sering terlewat, dan langkah berikutnya. Gratis: 1 tantangan harian sampai 7 hari dengan pengingat. Plus: 3 tantangan sekaligus dengan lama bebas, pengingat lebih lengkap, dan laporan PDF.${ai ? " Pro AI: 5 tantangan, ulasan AI dari laporan Anda, dan daftarnya ikut di ringkasan pagi WhatsApp." : ""}` },
    { q: "Apa itu Ikhtiar Langit?", a: `Teman doa untuk usaha Anda, langsung di halaman Hari ini. Tulis mimpi punya kendaraan, misalnya, lalu EClub menunjukkan doa dan amalannya: apa, kapan, dan berapa kali, lengkap dengan sumbernya. Termasuk puasa Senin Kamis, Dhuha, dan Tahajud. Anda yang memilih mau menjalankan yang mana. Sesudah sholat, hitung Subhanallah, Alhamdulillah, dan Allahu Akbar 33x, lalu ditutup tahlil. Cukup ketuk tasbihnya, atau ucapkan dan biarkan HP yang menghitung. Kartunya berubah warna setiap selesai. Ada juga shalawat 1.000x, Nariyah, Munjiyat, dzikir pagi dan petang, serta doa harian, lengkap dengan arti, waktu membaca, jumlah, dan sumbernya. Hitungan bisa dijeda dan tetap tersimpan walau halaman ditutup. HP mengingatkan setiap waktu sholat di kota Anda. Gratis: semua teks dan saran, 3 amalan dipantau setiap hari, dzikir sesudah sholat, dan pengingat sholat. Plus: amalan tanpa batas, penghitung semua bacaan, bacaan sendiri dan pengingat tanpa batas, serta Game Doa & Afirmasi bersama avatar. Mimpi yang Anda tulis ikut menjadi afirmasi, ada kalimat khusus untuk laki-laki dan perempuan, dan jumlahnya bebas diatur.${ai ? " Pro AI: ceritakan hajat Anda, AI memilihkan amalan dari daftar yang bersumber, plus afirmasi pribadi dari mimpi dan tugas Anda." : ""}` },
    ...(quran ? [{ q: "Bisa baca Al-Qur'an di EClub? Teksnya dari mana?", a: `Bisa, 30 juz lengkap, ada di Ikhtiar Langit untuk pilihan Islam. Teks Arabnya Mushaf Standar Indonesia dari Lajnah Pentashihan Mushaf Al-Qur'an, Kementerian Agama RI, artinya Terjemahan Kementerian Agama edisi 2019, dan sumbernya tertulis di halaman baca. Halamannya sama dengan mushaf cetak 604 halaman, dengan empat tampilan: Arab saja, Arab dan arti, arti di bawah setiap kata, dan tajwid berwarna. Belum paham tajwid? Ada panduan cara membaca 9 hukum bacaan, dengan contoh ayat dan suara qari, gratis. Pilih surat, ayat, juz, atau halaman dengan sekali tekan. Mau berhenti? Ketuk ayat terakhir, tandanya terpasang, dan besok langsung lanjut dari situ, juga dari HP lain. Membuka surat lain, misalnya Yasin atau Al-Kahfi, tidak menggeser bacaan rutin Anda. Ada suara qari per ayat yang bisa diulang dan memberi waktu menirukan. Setelah sekali dibuka, teksnya bisa dibaca tanpa internet. Gratis: membaca, arti, Latin, suara, tanda berhenti, target harian, riwayat 7 hari, serta arti per kata dan tajwid berwarna di Al-Fatihah dan juz 30. Tulisannya bisa diperbesar dengan mencubit layar. Plus: arti per kata dan tajwid berwarna untuk 30 juz, rencana khatam dengan tanggal selesai, catatan di ayat, simpan ayat tanpa batas, dan semua riwayat. Catatan membaca Anda tidak terlihat orang lain.` }] : []),
    { q: "Kalau saya curhat di Diary, apakah dibaca untuk memberi saran doa?", a: "Tidak ada orang atau AI yang membacanya untuk itu. Sarannya dihitung di HP Anda dari suasana hati dan kata-kata di catatan. Yang tersimpan hanya amalan yang Anda pilih sendiri, tanpa keterangan dari Diary." },
    { q: "Apakah notifikasinya mengganggu?", a: "Anda yang mengatur. Di Profil, Pilih notifikasi, setiap jenis bisa dinyalakan atau dimatikan sendiri: semangat pagi, pengingat malam, tantangan, tim, acara, tagihan, bisnis, promo, dan ikhtiar langit. Kabar yang sama tidak dikirim dua kali. Untuk Ikhtiar Langit, Anda ditanya dulu mau diingatkan atau tidak. Yang belum pernah mencoba hanya mendapat perkenalan singkat dua kali seminggu, dan itu pun bisa dimatikan. Gratis untuk semua akun." },
    { q: "Saya bukan muslim. Apakah tetap cocok?", a: `Cocok. Di Ikhtiar Langit Anda bisa memilih Kristen, Katolik, Hindu, Buddha, Khonghucu, atau umum. Bacaan, penghitung, dan sarannya ikut menyesuaikan, dan pengingat sholat tidak muncul. EClub menanyakan pilihan Anda dulu sebelum menampilkan bacaan apa pun, jadi tidak ada isi agama lain yang muncul tiba-tiba. Contoh mimpi, tantangan, dan stiker juga ikut menyesuaikan. Semua kata di dalamnya, termasuk pengingat dan bacaan sendiri, mengikuti agama yang Anda pilih. Pilihan ini tidak terlihat oleh anggota lain maupun tim Anda, dan hanya masuk data member EClub bila Anda mengizinkan.` },
    ...(ai ? [{ q: "Apa itu EClub Pro AI?", a: `Keanggotaan ketiga yang berdiri sendiri: sudah berisi semua fitur Plus, ditambah asisten AI pribadi yang kenal mimpi, rencana, dan keuangan Anda. Cukup cerita, bicara, foto nota, atau balas WhatsApp, lalu AI menyiapkan catatannya dan Anda tinggal setuju. Pemakaiannya longgar untuk kebutuhan sehari-hari. Harganya ${rupiah(proM)}/bulan${promo ? " dengan kupon" : ""}. Setiap usulan AI baru tersimpan setelah Anda setujui.` }] : []),
    ...(promo ? [{ q: `Bagaimana cara dapat potongan ${coupon.pct}%?`, a: `Di halaman pembayaran, masukkan kode kupon dari teman Anda yang sudah member Plus. Belum punya? Pakai kode ${coupon.code}. Keduanya sama-sama memotong ${coupon.pct}% harga Plus${ai ? " maupun Pro AI" : ""}.` }] : []),
    ...(trialCfg.enabled ? [{ q: "Bisa mencoba Plus dulu?", a: `Bisa. Selesaikan 3 langkah awal, lalu isi EClub di ${trialCfg.minActive} hari berbeda${trialCfg.minAge > trialCfg.minActive ? ` (akun minimal berumur ${trialCfg.minAge} hari)` : ""}. Setelah itu Anda otomatis ditawari Trial Plus ${trialCfg.days} hari, gratis dan sekali per akun. Setelahnya akun kembali gratis dan data tetap aman.` }] : []),
    { q: ai ? "Bagaimana cara bayar Plus atau Pro AI?" : "Bagaimana cara bayar Plus?", a: `${payCopy(settings)}${payAuto(settings) ? "" : ` (${ai ? "Plus atau Pro AI" : "Plus"})`} Kupon tetap bisa dipakai di halaman pembayaran.` },
    { q: ai ? "Kalau perpanjang lebih awal atau ganti paket, sisa harinya hangus?" : "Kalau perpanjang lebih awal, sisa harinya hangus?", a: `Tidak. Beli 1 bulan saat paket masih berjalan, masa aktifnya bertambah 1 bulan.${ai ? " Naik dari Plus ke Pro AI? Pro AI langsung aktif, dan sisa Plus dilanjutkan setelahnya. Dari Pro AI mau ke Plus? Plus dimulai setelah Pro AI selesai." : ""} Tanggal aktif yang baru terlihat sebelum Anda bayar, Anda diingatkan sebelum berakhir, dan tidak ada tagihan otomatis.` },
    { q: "Apakah data dan uang saya aman?", a: "Aman. Semua koneksi memakai https, data dicadangkan otomatis setiap malam, Anda bisa backup semua data sebagai Excel rapi ke Google Drive Anda sendiri, setiap akun hanya bisa mengakses datanya sendiri, dan tim admin tidak membaca isi mimpi atau catatan pribadi Anda. Diary bisa dikunci PIN, dan saat terkunci isinya tidak dikirim sama sekali. EClub hanya mencatat: uang Anda tetap di dompet, rekening, atau e-wallet Anda sendiri." },
    { q: "Apakah data saya bisa di-backup? Berapa lama disimpan?", a: `Bisa, gratis. Di Profil › Backup & Restore, pilih yang mau disimpan (Aktivitas, Keuangan, Mimpi, Bisnis, Diary, bukti, dan lainnya), lalu semuanya masuk sebagai Excel rapi ke folder EClub Backup di Google Drive Anda, lengkap dengan link bukti. File bukti tugas disimpan 30 hari setelah tugasnya diarsip, dan foto nota 6 bulan. Plus & Pro AI bisa menyalakan backup otomatis harian, mingguan, atau bulanan. Data bisa dipulihkan ke EClub sekali tekan, termasuk anggota tim dan mention tugas, tanpa membuat transaksi, stok, atau uang tercatat dobel. Data Bisnis (pelanggan, karyawan, penjualan) hanya bisa di-backup dan dipulihkan oleh pemilik bisnisnya. Selama berlangganan, semua catatan tersimpan. Akun Gratis atau langganan yang berhenti: catatan yang umurnya lebih dari ${retMonths} bulan dihapus supaya EClub tetap ringan, setelah pengingat 30, 7, dan 1 hari sebelumnya. Akun tetap ada dan saldo kantong tidak berubah.` },
    { q: "Bisa dipakai di HP, tablet, dan laptop?", a: "Bisa. Satu akun, data selalu sama. Di Android maupun iPhone, EClub bisa dipasang ke layar utama tanpa Play Store atau App Store, dan EClub menunjukkan caranya. Di laptop cukup buka eclub.co.id. Pengingat datang lewat notifikasi HP." },
    { q: "Saya baru. Ribet tidak mulainya?", a: "Tidak. Setup cukup 3 langkah ringan, sekitar 7 menit: catat satu uang masuk atau keluar, pilih satu mimpi bergambar (langkah kecilnya sudah disiapkan), lalu kenali posisi Anda. Setelah itu Anda memilih mau mulai dari mana: atur keuangan, kerja bareng tim, kelola usaha, wujudkan mimpi, atau bangun kebiasaan baik. Isian lain boleh nanti. Salsa juga mengajak tur 1 menit, semua panduan ada di Profil › Pusat Informasi, dan admin siap membantu lewat WhatsApp." },
    { q: "Bisa mengisi pelatihan di kantor atau komunitas kami?", a: "Bisa. Kami menerima in-house training, workshop, undangan pembicara, dan kemitraan. Isi formulir di bagian Kolaborasi di atas, tim kami menghubungi lewat WhatsApp." },
  ];

  return (
    <div className="min-h-dvh overflow-x-hidden pb-20 lg:pb-0">
      <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 lg:px-10">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted lg:flex">
            <a href="#mimpi" className="hover:text-brand">Mimpi</a>
            <a href="#teman-tumbuh" className="hover:text-brand">Teman Tumbuh</a>
            <a href="#keuangan" className="hover:text-brand">Keuangan</a>
            <a href="#tim" className="hover:text-brand">Aktivitas</a>
            <a href="#bisnisku" className="hover:text-brand">Bisnisku</a>
            {ai && (
              <a href="#pro-ai" className="flex items-center gap-1 font-semibold text-brand hover:text-brand-deep">
                <Sparkles className="h-3.5 w-3.5 text-gold" /> Pro AI
              </a>
            )}
            <a href="#metode" className="hover:text-brand">SEF</a>
            <a href="#paket" className="hover:text-brand">Harga</a>
            <Link href="/fitur" className="hover:text-brand">Semua fitur</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/artikel" className="btn hidden text-heading hover:bg-white sm:inline-flex">Artikel</Link>
            <Link href="/masuk" className="btn text-heading hover:bg-white">Masuk</Link>
            <Link href="/daftar" className="btn-primary">Daftar gratis</Link>
          </div>
        </div>
      </header>

      {/* 1. Hero: janji besar + gratis dulu; harga harian hanya baris kedua */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-deep via-brand to-brand-deep text-white">
        <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pt-12 pb-20 lg:grid-cols-[1.1fr_0.9fr] lg:px-10 lg:pt-20 lg:pb-24">
          <div className="text-center lg:text-left">
            <span className="inline-flex animate-rise items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5 text-gold" /> Personal Growth Companion
            </span>
            <h1 className="mt-6 animate-rise text-[38px] leading-[1.08] font-bold tracking-tight sm:text-[56px]">
              Semua kebutuhan bertumbuh.
              <br />
              <span className="text-gold">Dalam satu genggaman.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl animate-rise text-[17px] leading-relaxed text-white/85 lg:mx-0">
              Mimpi, uang, tugas tim, sampai kasir usaha. Biasanya butuh banyak aplikasi, di EClub cukup <b className="text-white">satu</b>. Ditemani avatar yang ikut senang setiap Anda melangkah, jadi rajin terasa seperti main game.
            </p>
            <div className="mt-8 flex animate-rise flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link href="/daftar" className="btn-gold px-7 py-3.5 text-[15px]">
                Daftar gratis sekarang <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#semua" className="btn px-7 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">
                Lihat isinya
              </a>
            </div>
            <p className="mt-4 animate-rise text-sm text-white/75">
              <b className="text-white">Gratis selamanya</b>, tanpa kartu kredit, mulai cukup 3 langkah (±7 menit), bisa di HP, tablet & laptop.
              {dayPrice > 0 && (
                <>
                  {" "}Mau semua fitur? Cukup <b className="text-gold">{rupiah(dayPrice)}/hari</b>{dayNote}.
                </>
              )}
            </p>
            <div className="mt-6 flex animate-rise flex-wrap justify-center gap-2 lg:justify-start">
              {["🎓 Mahasiswa", "💼 Karyawan", "🏠 Ibu rumah tangga", "🕌 Pengurus pengajian", "🧑‍💻 Freelancer", "🏪 Pemilik usaha"].map((t) => (
                <span key={t} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 ring-1 ring-white/15">{t}</span>
              ))}
            </div>
          </div>
          <PhoneMockup ai={ai} />
        </div>
      </section>

      {/* 1b. Bukti sosial: mitra kolaborasi (diatur di Admin > Kolaborasi) */}
      {partners.length > 0 && (
        <section aria-label="Telah berkolaborasi bersama" className="border-b border-line bg-paper py-8">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <p className="text-center text-xs font-bold tracking-widest text-muted uppercase">Telah berkolaborasi bersama</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:gap-x-12">
              {partners.map((p) => {
                const inner = p.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.logo} alt={p.name} title={p.name} loading="lazy" className="h-10 w-auto max-w-[140px] object-contain opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0 sm:h-12" />
                ) : (
                  <span className="text-center text-sm font-bold tracking-tight text-heading/70 sm:text-base">{p.name}</span>
                );
                return p.url ? (
                  <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer">{inner}</a>
                ) : (
                  <span key={p.id}>{inner}</span>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 2. Masalah → jawaban: banyak aplikasi jadi satu */}
      <section className="border-b border-line bg-white py-14 lg:py-16">
        <div className="mx-auto max-w-5xl px-5 text-center lg:px-10">
          <h2 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">Ada berapa aplikasi di HP Anda hanya untuk mengatur hidup?</h2>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {["📒 Catatan keuangan", "✅ To-do & tugas tim", "📅 Kalender", "🔁 Habit tracker", "🧾 Kasir", "📦 Buku stok", "💸 Aplikasi gaji", "🛍️ Toko online", "📄 Pembuat CV", "🎓 Kelas online", ...(ai ? ["🤖 Asisten AI"] : [])].map((t) => (
              <span key={t} className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm text-muted line-through decoration-brand/60">{t}</span>
            ))}
          </div>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white shadow-lift">
            <Sparkles className="h-4 w-4 text-gold" /> Di EClub: {featureCount}+ fitur, 1 aplikasi, saling tersambung
          </p>
          <div className="mt-10 grid grid-cols-2 gap-3 text-left lg:grid-cols-4">
            {highlights.slice(0, 4).map((h) => (
              <div key={h.title} className="rounded-2xl border border-line bg-paper p-3.5 sm:p-4">
                <span className="text-2xl">{h.emoji}</span>
                <p className="mt-1.5 text-sm font-bold text-heading sm:text-base">{h.title}</p>
                <p className="mt-1 line-clamp-4 text-xs leading-relaxed text-muted sm:text-sm">{h.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Mimpi: ciri khas EClub, jadi paling dulu. Gambarnya animasi yang sama dengan di aplikasi. */}
      <Flagship
        id="mimpi"
        reverse
        lead
        eyebrow="Baru · Mimpi & arah"
        title={<>Sibuk setiap hari, <span className="text-brand">tapi mimpinya kapan?</span></>}
        desc="Mulai dari yang Anda butuhkan hari ini: uang, tugas, atau usaha. Lalu lihat mimpi Anda sendiri di layar, makin terang setiap kali Anda melangkah."
        points={[
          { t: "Baru: mimpi bergambar. Pilih gambar yang bergerak, atau pakai foto sendiri", tier: "Gratis" },
          { t: "Baru: 4 tombol harian. Ketuk uang, kebiasaan, syukur, atau tugas, isinya langsung muncul di tempat", tier: "Gratis" },
          { t: "Baru: kartu geser. Rekap pekan ini, keuangan, aktivitas, dan hasil tes cukup digeser. Plus bisa memilih dan mengurutkan sendiri isinya", tier: "Gratis + Plus" },
          { t: "Baru: Sekarang ngapain? Saat bingung, EClub menunjukkan satu hal yang paling penting", tier: "Gratis" },
          { t: "Satu langkah kecil sehari, sekitar 10 menit. Sibuk pun mimpi tetap maju", tier: "Gratis" },
          { t: "Baru: tahu Anda sedang di tahap mana, dan apa yang perlu dilakukan untuk naik", tier: "Gratis" },
          { t: "Baru: fokus 25 atau 50 menit ditemani lofi, hujan, atau ombak", tier: "Gratis + Plus" },
          { t: "Mimpi Bersama: nabung bareng sahabat atau keluarga, terlihat siapa sudah menabung berapa", tier: "Gratis + Plus" },
          ...(ai ? [{ t: "Baru: AI memilih hal terpenting hari ini dan membaca kapan Anda paling fokus", tier: "Pro AI" as Tier }] : []),
        ]}
        cta={{ href: "/daftar", label: "Lihat mimpi saya, gratis" }}
        visual={
          <div className="overflow-hidden rounded-3xl bg-white shadow-lift ring-1 ring-line">
            <div className="relative h-60 sm:h-72">
              <DreamScene scene="umroh" glow={78} className="h-full w-full" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 pt-16 text-white">
                <p className="text-xl font-bold">Umroh bersama Ibu</p>
                <p className="text-sm text-gold">Hari ini Anda lebih dekat 1 langkah 🎉</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 p-3">
              {([["rumah", 10, "Hari pertama"], ["rumah", 50, "Setengah jalan"], ["rumah", 100, "Tercapai"]] as const).map(([k, g, t]) => (
                <div key={t} className="overflow-hidden rounded-xl border border-line">
                  <DreamScene scene={k} glow={g} still className="h-16 w-full sm:h-20" />
                  <p className="py-1.5 text-center text-[11px] font-semibold text-heading">{t}</p>
                </div>
              ))}
            </div>
          </div>
        }
      />

      {/* 3a. Teman Tumbuh: konsisten rasanya seperti main game */}
      <Flagship
        id="teman-tumbuh"
        eyebrow="Baru · Teman Tumbuh"
        title={<>Susah konsisten? <span className="text-brand">Sekarang rasanya seperti main game.</span></>}
        desc="Selesaikan tugas, kebiasaan, syukur, dan catatan uang hari ini, lalu suapi avatar Anda. Lihat kemajuannya setiap hari, lihat dia tersenyum, dan temani dia tumbuh dari bayi sampai sesepuh bijak bersama mimpi Anda."
        points={[
          { t: "Baru: satu ketukan, terlihat apa yang belum selesai hari ini. Tuntaskan daftarnya, lalu suapi avatarmu. Rasanya puas karena memang hasil usahamu", tier: "Gratis" },
          { t: "Baru: malam hari, Tumbu mengajakmu istirahat. Sisa tugas pindah ke besok, lampu Taman meredup, dan agenda besok sudah siap. Tidurlah tanpa rasa bersalah", tier: "Gratis" },
          { t: "3 misi kecil tiap hari, poin, peti hadiah & naik level", tier: "Gratis" },
          { t: "Baru: Ikhtiar Langit. Usaha jalan, doa juga jalan. Tulis mimpimu, langsung muncul doa dan amalannya: apa, kapan, berapa kali. Sedih? Ada doa penguat hati. Dzikir 33x tinggal ketuk, puasa Senin Kamis dan Tahajud diingatkan. Tersedia untuk enam agama", tier: "Gratis + Plus" },
          ...(quran ? [{ t: "Baru: Al-Qur'an 30 juz seindah mushaf cetak, dengan arti di bawah setiap kata dan tajwid berwarna. Baca satu halaman sehari, dengarkan qarinya, pasang tanda berhenti, besok lanjut dari ayat yang sama walau sempat membuka surat lain. Teks dan arti dari Kementerian Agama", tier: "Gratis + Plus" as const }] : []),
          { t: "Game Doa & Afirmasi: ucapkan Alhamdulillah atau \"Aku bisa\", avatar ikut melompat dan menangkap bintang", tier: "Plus" },
          { t: "Avatar hidup: lompat, putar, goyang. Geser untuk membalik ke Kartu Karakter", tier: "Gratis" },
          { t: "Baru: jurnal kreatif di Diary. Tulis & gambar dengan pulpen, spidol, stabilo, crayon, atau kuas, tempel stiker, selotip hias, potongan kertas & foto. Simpan rahasia berkunci PIN atau pamerkan ke teman", tier: "Gratis + Plus" },
          { t: "Cerita ke avatar, dibalas dengan empati dan kata-kata semangat yang selalu berbeda", tier: "Gratis" },
          { t: "Cerita langsung jadi isian laporan (kebiasaan, rencana selesai, uang)", tier: "Plus" },
          { t: "Baru: Tantangan dengan Mode Fokus. Sholat tepat waktu, diet, nabung, atau pilihanmu. Buka EClub, yang tampil hanya yang perlu dilakukan sekarang. Bolong sehari tidak mengulang dari nol", tier: "Gratis + Plus" },
          { t: "Baru: HP mengingatkan tepat di waktu sholat kotamu, atau di jam pilihanmu untuk tantangan lain. Sudah diisi? Pengingatnya diam sendiri", tier: "Gratis + Plus" },
          { t: "Baru: tantangan yang selesai menjadi kebiasaan tetap. Tersambung ke Mimpi, Keuangan, Belajar, dan Rapor Mingguan, jadi tidak menulis dua kali", tier: "Gratis + Plus" },
          { t: "Baru: evaluasi tantangan. Lihat seberapa teratur kamu, hari yang sering terlewat, dan langkah berikutnya. Plus: unduh laporannya jadi PDF", tier: "Gratis + Plus" },
          { t: "Lencana, Kartu Pekan Ini & Papan Juara mingguan", tier: "Gratis" },
          { t: "Toko Avatar: topi, baju (jersey, batik, jas), gerakan baru, edisi terbatas & Tukar Koleksi (pakai poin)", tier: "Plus" },
          { t: "Layar Mulai Hari dengan hadiah kejutan tiap pagi", tier: tierOf("start_screen") },
        ]}
        note={<p className="rounded-2xl bg-gold-soft/60 px-4 py-3 text-sm text-heading">🤗 Bolong sehari? Tidak apa-apa. Cukup {WEEK_TARGET} dari 7 hari, ada {WEEK_LIBUR} jatah libur, dan api semangat dijaga perisai.</p>}
        cta={{ href: "/daftar", label: "Bangunkan avatar Anda, gratis" }}
        visual={
          <div className="rounded-3xl bg-gradient-to-b from-[#FFF4DD] to-[#F7DDBA] p-6 shadow-soft sm:p-8">
            <div className="flex items-end justify-around">
              {(
                [
                  [{ ...defaultAvatar("L"), name: "Tumbu" }, "lesu", 74, 1, "Bayi · belum disuapi"],
                  [AV_L, "ceria", 104, 6, "Remaja · rajin"],
                  [{ ...AV_P, wear: { head: "mahkota", item: "piala" } }, "girang", 128, 9, "Dewasa · juara"],
                ] as const
              ).map(([a, m, s, st, t]) => (
                <div key={t} className="flex flex-col items-center">
                  <TemanTumbuh a={a} mood={m} size={s} stage={st} />
                  <p className="mt-1 text-[11px] font-semibold text-heading sm:text-xs">{t}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-4 gap-2 text-center">
              {[["🍚", "Tugas"], ["🥗", "Kebiasaan"], ["🍎", "Syukur"], ["🥛", "Uang"]].map(([e, t], i) => (
                <span key={t} className={`rounded-2xl py-2 text-[11px] font-semibold ${i < 3 ? "bg-gold text-white" : "bg-white/70 text-muted"}`}>
                  <span className="block text-xl">{e}</span>
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-heading">
              <span className="rounded-xl bg-white/80 px-2 py-2">🏅 16 lencana</span>
              <span className="rounded-xl bg-white/80 px-2 py-2">🌾 Musim 3 bulan</span>
              <span className="rounded-xl bg-white/80 px-2 py-2">🎂 Hadiah ultah</span>
            </div>
          </div>
        }
      />

      {/* 3b. Keuangan: cukup ketik seperti chat */}
      <Flagship
        id="keuangan"
        reverse
        eyebrow="Keuangan"
        title={<>Malas catat uang? <span className="text-brand">Cukup ketik seperti chat.</span></>}
        desc="Satu kalimat berisi banyak belanjaan langsung dipecah per transaksi, lengkap dengan kategori dan kantongnya. Uang pribadi, usaha, dan keluarga tidak tercampur lagi."
        points={[
          { t: "Banyak transaksi dalam satu kalimat, langsung rapi", tier: "Gratis" },
          { t: "Baru: perjalanan uang bulan ini. Dari awal bulan sampai sekarang, langsung paham tanpa belajar akuntansi", tier: "Gratis" },
          { t: "Kategori sesuai hidup Anda. Buat sendiri lengkap dengan ikon, misal Jajan anak atau Jualan online", tier: "Gratis + Plus" },
          { t: "Baru: Cocokkan saldo. Isi saldo di aplikasi bank, catatan langsung sama persis", tier: "Gratis" },
          { t: "Baru: uang titipan yang cuma numpang lewat di rekening tidak dihitung penghasilan", tier: "Gratis" },
          { t: "Tagihan, cicilan & piutang diingatkan sebelum jatuh tempo", tier: "Gratis + Plus" },
          { t: "Baru: utang supplier & pelanggan yang belum bayar tercatat sendiri dari stok dan kasir", tier: "Gratis + Plus" },
          { t: "Tabungan mimpi: tahu persis uang untuk apa", tier: "Gratis" },
          { t: "Baru: dari catatan uang langsung terlihat kurang berapa untuk mimpi. Jadikan target, pilih cara menjalaninya (tantangan harian, tugas, acara, doa), dan setiap Minggu cukup satu fokus", tier: "Gratis + Plus" },
          { t: "Baru: ringkasan usaha. Siapa menyetor modal, siapa berutang, dan sisa uangnya, terlihat di satu halaman", tier: "Gratis + Plus" },
          { t: "Baru: laporan 1 halaman untuk siapa saja, ditambah laporan lengkap siap untuk bank, partner, atau akuntan", tier: "Gratis + Plus" },
          { t: "Kekayaan bersih dan kas bersama", tier: "Plus" },
          ...(ai ? [{ t: "Foto nota, semua barang terinci sendiri", tier: "Pro AI" as Tier }] : []),
        ]}
        cta={{ href: "/daftar", label: "Coba catat sekarang" }}
        visual={
          <div className="space-y-2.5 rounded-3xl bg-brand p-5 text-sm shadow-lift sm:p-6">
            {[
              ["u", "beli bawang 5rb, cabe 10rb, bensin 50rb pakai uang pribadi buat usaha"],
              ["a", "Siap, aku pecah jadi 3 transaksi ✍️ Bahan baku Rp5.000 · Bahan baku Rp10.000 · Transport Rp50.000. Dicatat sebagai talangan, nanti tinggal diganti dari kas usaha."],
              ["u", "jual 12 kue 180rb masuk BCA"],
              ["a", "Pemasukan usaha Rp180.000 ke BCA ✅ Tabungan Umroh naik jadi 38%."],
            ].map(([w, t], i) =>
              w === "a" ? (
                <div key={i} className="flex items-end gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold text-brand-deep"><Sparkles className="h-3.5 w-3.5" /></span>
                  <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-heading">{t}</p>
                </div>
              ) : (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-white/15 px-3.5 py-2.5 text-white ring-1 ring-white/20">{t}</p>
                </div>
              ),
            )}
            <div className="grid grid-cols-3 gap-2 pt-2 text-center text-[11px] font-semibold text-white">
              <span className="rounded-xl bg-white/10 px-2 py-2">💎 Kekayaan bersih<br /><b className="text-gold">Rp187 jt</b></span>
              <span className="rounded-xl bg-white/10 px-2 py-2">🔔 Cicilan motor<br /><b className="text-gold">3 hari lagi</b></span>
              <span className="rounded-xl bg-white/10 px-2 py-2">📊 Laba bulan ini<br /><b className="text-gold">+Rp4,2 jt</b></span>
            </div>
          </div>
        }
      />

      {/* 3b2. Pengingat berulang */}
      <Flagship
        id="pengingat"
        eyebrow="Baru · Pengingat"
        title={<>Sering baru ingat setelah kena denda? <span className="text-brand">EClub yang mengingat.</span></>}
        desc="Catat sekali: internet, listrik, BPJS, pajak kendaraan, SIM, sewa, domain. Saat beres, satu ketukan mencatat uangnya dan membuat jadwal berikutnya."
        points={[
          { t: "1 pengingat, diingatkan pada hari H", tier: "Gratis" },
          { t: "Tanpa batas, diingatkan sejak H-30 dan diulang sampai ditekan Selesai", tier: "Plus" },
          { t: "Harian sampai tahunan, atau custom (tiap 3 bulan, tiap 5 tahun)", tier: "Gratis + Plus" },
          { t: "Selesai langsung tercatat di Keuangan, dari rekening atau kantong pilihan", tier: "Gratis" },
          ...(ai ? [{ t: "Isi lewat kalimat atau foto STNK, dan ikut ringkasan pagi WhatsApp", tier: "Pro AI" as Tier }] : []),
        ]}
        cta={{ href: "/daftar", label: "Pasang pengingat pertama" }}
        visual={
          <div className="space-y-2.5 rounded-3xl bg-brand p-5 text-sm shadow-lift sm:p-6">
            {[
              ["🌐", "Internet rumah", "Rp350.000 · bulanan", "3 hari lagi"],
              ["🛵", "Pajak motor", "Rp275.000 · tahunan", "H-24"],
              ["🔗", "Domain toko", "Rp180.000 · tahunan", "Nanti"],
            ].map(([e, t, d, w]) => (
              <div key={t} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3">
                <span className="text-xl">{e}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-heading">{t}</b>
                  <span className="text-xs text-muted">{d}</span>
                </span>
                <span className="shrink-0 rounded-full bg-gold-soft px-2.5 py-1 text-xs font-semibold text-heading">{w}</span>
              </div>
            ))}
          </div>
        }
      />

      {/* 3c. Aktivitas: tim kerja rapi, atasan tinggal ACC */}
      <Flagship
        id="tim"
        eyebrow="Aktivitas & tim"
        title={<>Tim sering lupa tugas? <span className="text-brand">Atasan tinggal cek & ACC.</span></>}
        desc="Usaha, kantor, kuliah, komunitas, atau pengajian. Bagi tugas, minta bukti foto, dan laporan jadi sendiri. Mulai sendiri gratis, ajak tim saat butuh bantuan."
        points={[
          { t: "Checklist dengan bukti foto, video, atau lokasi per poin", tier: "Plus" },
          { t: "ACC atasan: hasil kerja dicek sebelum dianggap selesai", tier: tierOf("ws_approval") === "Plus" ? "Plus" : "Gratis + Plus" },
          { t: "Baru: papan pengumuman. Info penting tidak tenggelam di grup WA, dan Anda tahu siapa yang belum baca", tier: tierOf("ws_notice") === "Plus" ? "Plus" : "Gratis + Plus" },
          { t: "Baru: tidak ada poin yang hilang. Yang belum selesai otomatis masuk ke pekerjaan berikutnya, lengkap dengan alasannya", tier: tierOf("ws_unfinished") === "Plus" ? "Plus" : "Gratis + Plus" },
          { t: "Tindak lanjut di laporan tugas. Tujukan ke siapa, kapan deadline-nya, muncul terus sampai beres", tier: tierOf("ws_followup") === "Plus" ? "Plus" : "Gratis + Plus" },
          { t: "Laporan PDF & PowerPoint sekali klik, terkirim otomatis", tier: tierOf("ws_report") === "Plus" ? "Plus" : "Gratis + Plus" },
          { t: "Catatan rapat yang langsung jadi tugas, acara + Google Calendar", tier: "Plus" },
          { t: "Baru: acara, event, mentoring, dan shift di satu daftar jadwal. Tidak perlu ditulis dua kali", tier: "Gratis" },
          { t: "Baru: Linimasa ala Path. Check-in lokasi asli, sama siapa, musik, foto & capaian otomatis untuk 150 teman dekat", tier: "Gratis + Plus" },
          { t: "Anggota tim cukup akun gratis", tier: "Gratis" },
        ]}
        cta={{ href: "/daftar?next=/tim", label: "Buat aktivitas pertama" }}
        visual={
          <div className="rounded-3xl bg-heading p-5 text-white shadow-lift sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-widest text-gold uppercase">🏪 Toko Cabang 2</p>
              <span className="rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold text-brand-deep">🟡 Menunggu ACC</span>
            </div>
            <p className="mt-3 text-lg font-bold">Buka toko pagi</p>
            <p className="text-xs text-white/60">Dikerjakan Sari · selesai 07.42 · 38 menit</p>
            <ul className="mt-4 space-y-2 text-sm">
              {[
                ["Menyapu & pel lantai", "📷 foto"],
                ["Tata etalase depan", "📷 foto"],
                ["Check-in lokasi toko", "📍 lokasi"],
                ["Hitung uang kas awal", "🔢 Rp500.000"],
              ].map(([t, b]) => (
                <li key={t} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                  <span className="flex-1">{t}</span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/80">{b}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-2 text-center text-sm font-bold">
              <span className="rounded-xl bg-success py-2.5">✓ Setujui</span>
              <span className="rounded-xl bg-white/10 py-2.5 text-white/80 ring-1 ring-white/20">Kembalikan</span>
            </div>
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs text-white/70">📄 Laporan-Minggu-Ini.pdf · siap dikirim ke atasan</p>
          </div>
        }
      />

      {/* 3d. Bisnisku + Etalase (kasir, stok, toko online, carousel usaha member) */}
      <EtalaseSection />

      {/* 4. Pro AI: cukup cerita atau balas WhatsApp */}
      {ai && (
        <section id="pro-ai" className="relative mt-16 scroll-mt-20 overflow-hidden bg-gradient-to-br from-brand-deep via-brand-deep to-brand py-16 text-white lg:mt-24 lg:py-24">
          <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[1.1fr_0.9fr] lg:px-10">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-gold ring-1 ring-white/15">
                <Sparkles className="h-3.5 w-3.5" /> EClub Pro AI
              </p>
              <h2 className="mt-5 text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
                Tidak sempat buka aplikasi?
                <br />
                <span className="text-gold">Cukup cerita, atau balas WhatsApp.</span>
              </h2>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/80">
                Asisten pribadi yang sudah kenal mimpi, rencana, dan keuangan Anda. Setiap pagi jam {waHour} daftar kerja datang ke WhatsApp. Balas seperti chat biasa, semuanya tercatat. Anda tinggal setuju.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PRO_PERKS.slice(0, 6).map((p) => (
                  <div key={p.title} className="rounded-2xl bg-white/[0.07] px-3 py-2.5 ring-1 ring-white/10">
                    <p className="text-sm font-bold">
                      {p.emoji} {p.title}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm text-white/60">+ {PRO_PERKS.length - 6} kemampuan lain: coach bisnis, arahan pribadi dari 5 tes, action plan rapat, bantu tulis, CV dipoles AI, dan lainnya.</p>
              <p className="mt-5 rounded-2xl bg-white/10 px-4 py-3 text-sm text-white/90 ring-1 ring-white/15">
                <b className="text-gold">Sudah termasuk semua fitur Plus.</b> Mulai <b className="text-lg text-white">{rupiah(proM)}</b>/bulan{promo ? <> <s className="text-white/50">{rupiah(proListM)}</s> dengan kupon</> : ""}.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link href="/daftar?next=/beli/pro" className="btn-gold px-7 py-3.5 text-[15px]">
                  Pilih Pro AI <ArrowRight className="h-4 w-4" />
                </Link>
                <a href="#paket" className="btn px-7 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">Bandingkan paket</a>
              </div>
            </div>
            <div id="asisten-wa" className="mx-auto w-full max-w-sm scroll-mt-20 overflow-hidden rounded-3xl bg-[#ECE5DD] text-[13px] text-ink shadow-lift">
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
                  <p className="mt-1.5 font-bold">⚠️ Terlewat</p>
                  <p>3. Bayar listrik toko</p>
                  <p className="mt-1 text-right text-[10px] text-muted">{waHour}</p>
                </div>
                <div className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#DCF8C6] px-3 py-2 shadow-sm">
                  selesai 1
                  <p className="text-right text-[10px] text-muted">09.12 ✓✓</p>
                </div>
                <div className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">✅ Posting promo keripik selesai. Tumbu senang, +4 poin!</div>
                <div className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#DCF8C6] px-3 py-2 shadow-sm">
                  catat jualan 350rb, bensin 20rb
                  <p className="text-right text-[10px] text-muted">12.40 ✓✓</p>
                </div>
                <div className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">✍️ 2 catatan tersimpan: pemasukan Rp350.000 dan bensin Rp20.000.</div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Semua fitur tetap terlihat, dalam bentuk chip ringkas */}
      <section id="semua" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-16 lg:px-10 lg:pt-24">
        <div id="fitur" className="mx-auto max-w-2xl scroll-mt-20 text-center">
          <p className="eyebrow">Dan masih banyak lagi</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
            {featureCount}+ fitur. <span className="text-brand">1 aplikasi.</span> 1 akun.
          </h2>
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
                    {it.tier && it.tier !== "Gratis" && <TierTag tier={it.tier} />}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/fitur" className="btn-primary px-6 py-3.5 text-[15px]">
            Lihat semua fitur lengkap + gambarnya <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/cerita" className="btn-ghost px-6 py-3.5 text-[15px]">
            📖 Baca cerita Rina: dari capek sampai mimpi tercapai
          </Link>
        </div>
      </section>

      {/* 6a. Bisa dibuka di semua perangkat */}
      <section id="perangkat" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-16 lg:px-10 lg:pt-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Di mana saja</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Satu akun. Buka di HP, tablet, atau laptop.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">Catat uang di HP saat di jalan, cek laporan di laptop saat di kantor. Datanya langsung sama di semua perangkat.</p>
        </div>
        <div className="mt-10">
          <DevicesMockup />
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-2 text-sm font-semibold text-heading">
          {[
            [Smartphone, "Pasang di HP tanpa Play Store / App Store"],
            [Monitor, "Laptop cukup buka eclub.co.id"],
            [Repeat, "Data selalu sama"],
            [Bell, "Pengingat datang ke HP"],
          ].map(([I, t]) => {
            const Icon = I as typeof Bell;
            return (
              <span key={t as string} className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 shadow-soft">
                <Icon className="h-4 w-4 text-brand" /> {t as string}
              </span>
            );
          })}
        </div>
        <div className="mt-12 rounded-3xl border border-line bg-white p-5 sm:p-7">
          <p className="text-center text-sm font-bold text-heading">Terhubung dengan aplikasi yang sudah Anda pakai</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {[
              [CalendarCheck2, "Google Calendar", "#1A73E8"],
              [HardDrive, "Google Drive", "#0F9D58"],
              [FileSpreadsheet, "Google Sheet", "#188038"],
              [LogIn, "Masuk dengan Google", "#EA4335"],
              [MessageCircle, "WhatsApp", "#25D366"],
              [QrCode, "Bayar QRIS", "#8B2220"],
              [Bell, "Notifikasi Android & iPhone", "#D4A53A"],
              [FileText, "Unduh PDF & PowerPoint", "#C2410C"],
              ...(ai ? [[Sparkles, "AI Claude", "#D97757"]] : []),
            ].map(([I, t, c]) => {
              const Icon = I as typeof Bell;
              return (
                <span key={t as string} className="flex items-center gap-2 rounded-2xl bg-paper px-3 py-2.5 text-[13px] font-semibold text-heading">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-white" style={{ background: c as string }}>
                    <Icon className="h-4 w-4" />
                  </span>
                  {t as string}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6b. Metode: Sustainable Entrepreneur Framework (dirancang Bryan Erfanda Putra) */}
      <section id="metode" className="mt-16 scroll-mt-20 bg-brand py-16 text-white lg:mt-24 lg:py-24">
        <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
          <div className="pointer-events-none absolute -top-20 right-0 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
          <div className="relative max-w-3xl">
            <p className="eyebrow">Metode EClub · yang membuat EClub berbeda</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">Tumbuh dengan Sustainable Entrepreneur Framework (SEF)</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-white/80">
              Framework baru yang dirancang langsung oleh pencetusnya, <b className="text-white">Bryan Erfanda Putra</b>. Fokusnya pertumbuhan diri <b className="text-white">entrepreneur</b>-nya, bukan hanya bisnisnya. Aplikasi lain hanya mencatat, EClub memandu Anda bertumbuh tahap demi tahap.
            </p>
            <p className="mt-4 text-lg font-semibold text-gold">&ldquo;Entrepreneurnya dulu, bisnis hanya kendaraan.&rdquo;</p>
          </div>

          <div className="relative mt-10 flex items-start gap-4 rounded-3xl bg-gold p-5 text-brand-deep sm:p-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand text-white">
              <Flame className="h-5 w-5 text-gold" />
            </span>
            <div>
              <p className="text-xs font-bold tracking-wide uppercase">Langkah awal</p>
              <p className="mt-0.5 text-xl font-bold">{SPARK.name}: {SPARK.sub}</p>
              <p className="mt-1 text-sm leading-relaxed text-brand-deep/80">Banyak orang stuck bukan karena modal, tetapi kehilangan spark. Temukan lagi cita-cita dan alasan Anda bertumbuh.</p>
            </div>
          </div>

          <ol className="relative mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SEF_PHASES.map((phase, i) => (
              <li key={phase.key} className="rounded-3xl bg-white/[0.07] p-5 ring-1 ring-white/10">
                <p className="text-xs font-semibold text-white/50">Fase {i + 1}</p>
                <p className="mt-1 text-2xl font-bold text-gold">{phase.name}</p>
                <p className="mt-1 inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">{phase.income}</p>
                <ul className="mt-4 space-y-2">
                  {SEF_STEPS.filter((st) => st.phase === phase.key).map((st) => (
                    <li key={st.key} className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold text-[11px] font-bold text-brand-deep">{st.no}</span>
                      <span className="text-sm font-semibold">{st.name}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="relative mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <Link href="/daftar" className="btn-gold px-7 py-3.5">
              Cek tahap saya, gratis <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="text-sm text-white/65">Growth Stage, 10 pertanyaan. Hasilnya langsung, beserta langkah dan kelas berikutnya.</p>
          </div>
        </div>
      </section>

      {/* 6c. Kalkulator mimpi: coba tanpa daftar */}
      {/* 6b. EClub Growth Compass: lima tes, satu kesimpulan */}
      <section id="growth-compass" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-16 lg:px-10 lg:pt-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">EClub Growth Compass</p>
          <h2 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-heading sm:text-4xl">Mimpi sudah ada. Apakah Anda sudah di kursi yang tepat?</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-ink">Mimpi adalah tujuan. Usaha atau pekerjaan adalah kendaraannya. Lima tes singkat ini mengenali orang di dalamnya: Anda.</p>
        </div>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {TEST_KEYS.map((k) => (
            <li key={k} className="card flex items-start gap-3 p-4 lg:flex-col">
              <span className="text-3xl" aria-hidden>{TESTS[k].emoji}</span>
              <span className="min-w-0">
                <b className="block text-heading">{TESTS[k].name}</b>
                <span className="block text-[15px] leading-snug text-ink">{TESTS[k].question}</span>
                <span className="mt-1.5 block text-xs font-semibold text-brand">{TESTS[k].time} · {k !== "posisi" && (features.find((f) => f.key === TEST_LIMIT[k]) ?? DEFAULT_FEATURES.find((f) => f.key === TEST_LIMIT[k]))?.free_limit === 0 ? "Plus" : "Gratis"}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-3xl bg-heading p-6 text-white lg:flex lg:items-center lg:gap-8 lg:p-8">
          <div className="flex-1">
            <p className="text-xl font-bold">Setelah kelimanya terisi, Anda mendapat satu kesimpulan.</p>
            <p className="mt-2 text-[15px] leading-relaxed text-white/85">Mana yang dikerjakan sendiri, mana yang perlu dipelajari, mana yang sebaiknya dibantu orang lain. Plus menghubungkannya dengan mimpi, bisnis, dan keuangan Anda.{ai ? " Pro AI menyusun arahan pribadi untuk 4 minggu." : ""}</p>
          </div>
          <Link href="/daftar?next=/siapa-saya" className="btn-gold mt-5 w-full px-7 py-3.5 lg:mt-0 lg:w-auto">Mulai dari Growth Stage, gratis <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      <section id="hitung" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-16 lg:px-10 lg:pt-24">
        <p className="text-center text-xl font-bold text-heading sm:text-2xl">Coba sekarang, tanpa daftar: mimpi Anda, berapa yang perlu disisihkan hari ini?</p>
        <div className="mt-6">
          <DreamCalc />
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-16 lg:px-10 lg:pt-24">
          <div className="text-center">
            <p className="eyebrow">Cerita member</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Mereka sudah memulai</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.slice(0, 6).map((t) => (
              <figure key={t.id} className="card flex flex-col p-6">
                <Quote className="h-6 w-6 text-gold" />
                <blockquote className="mt-3 flex-1 text-[15px] leading-relaxed text-ink">{t.quote}</blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  {t.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.photo_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-brand text-sm font-bold text-white">{t.name.charAt(0)}</span>
                  )}
                  <span>
                    <span className="block text-sm font-bold text-heading">{t.name}</span>
                    {t.role && <span className="block text-xs text-muted">{t.role}</span>}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* 7. Harga: Gratis dulu, lalu Plus (paling hemat) dan Pro AI */}
      <section id="paket" className="scroll-mt-20 py-16 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 lg:px-10">
          <div className="text-center">
            <p className="eyebrow">Harga</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Mulai gratis. Buka semuanya saat siap.</h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-muted">
              Kalau langganan terpisah, aplikasi tugas tim + kasir saja bisa lebih dari Rp180.000 per bulan.{dayPrice > 0 ? <> EClub Plus cukup <b className="text-brand">{rupiah(dayPrice)} per hari</b>{dayNote}{dayPrice < PARKIR_MOTOR ? ", lebih murah dari bayar parkir." : "."}</> : ""}
            </p>
            {trialCfg.enabled && (
              <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full bg-gold-soft px-4 py-2 text-sm font-semibold text-heading">
                🎁 Aktif {trialCfg.minActive} hari? Anda dapat coba Plus gratis {trialCfg.days} hari
              </p>
            )}
          </div>

          <div className="mt-10 grid items-stretch gap-5 lg:grid-cols-3">
            <div data-tier="free" className="flex flex-col rounded-3xl border border-brand/30 bg-white p-7">
              <p className="text-sm font-bold text-heading">EClub Free</p>
              <p className="mt-3 text-4xl font-bold text-heading">Rp0</p>
              <p className="mt-1 text-sm text-muted">Selamanya, tanpa kartu kredit</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-ink">
                {FREE_LIST.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span aria-hidden className="shrink-0 font-bold text-success">✓</span> {p}
                  </li>
                ))}
              </ul>
              <Link href="/daftar" className="btn-primary mt-6 w-full py-3">Daftar gratis</Link>
            </div>

            <div data-tier="plus" className="relative flex flex-col overflow-hidden rounded-3xl bg-brand p-7 text-white shadow-lift ring-4 ring-gold/60 lg:-my-3">
              <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-gold/25 blur-3xl" />
              <span className="relative w-fit rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold text-brand-deep">⭐ Paling laris{save > 0 ? ` · hemat ${save}% dari bulanan` : ""}</span>
              <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-gold">
                <Crown className="h-4 w-4" /> EClub Plus · Tahunan
              </p>
              {promo && <p className="mt-3 text-sm text-white/60"><s>{rupiah(Math.round(listYearly / 12 / 100) * 100)}/bulan</s> <span className="ml-1 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-brand-deep">-{coupon.pct}%</span></p>}
              <p className={`${promo ? "" : "mt-3 "}text-4xl font-bold`}>
                {rupiah(perMonth)}
                <span className="text-base font-medium text-white/60">/bulan</span>
              </p>
              <p className="mt-1 text-sm text-white/75">
                dibayar {rupiah(yearly)}/tahun{promo ? <> (normal <s>{rupiah(listYearly)}</s>)</> : ""}
                {dayPrice > 0 ? ` · ${rupiah(dayPrice)}/hari` : ""}
              </p>
              {promo && (
                <p className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-gold/70 bg-white/10 px-3 py-2 text-xs">
                  <Ticket className="h-4 w-4 shrink-0 text-gold" /> <span>Pakai kupon teman atau <b>{coupon.code}</b> di halaman bayar.</span>
                </p>
              )}
              <PromoBadge tone="dark" className="mt-3" />
              <p className="mt-5 text-sm font-semibold">Semua fitur Free, plus:</p>
              <ul className="mt-2 space-y-2 text-sm text-white/90">
                {PLUS_PERKS.slice(0, 8).map((p) => (
                  <li key={p} className="flex gap-2">
                    <span aria-hidden className="shrink-0 font-bold text-gold">✓</span> {p}
                  </li>
                ))}
              </ul>
              <details className="group mt-2 flex-1 text-sm text-white/90">
                <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-gold">
                  Lihat {PLUS_PERKS.length - 8} isi Plus lainnya <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                </summary>
                <ul className="mt-2 space-y-2">
                  {PLUS_PERKS.slice(8).map((p) => (
                    <li key={p} className="flex gap-2">
                      <span aria-hidden className="shrink-0 font-bold text-gold">✓</span> {p}
                    </li>
                  ))}
                </ul>
              </details>
              <Link href="/daftar?next=/beli/plus" className="btn-gold mt-6 w-full py-3.5">
                Pilih Plus Tahunan <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/daftar?next=/beli/plus" className="mt-2 text-center text-sm text-white/80 underline-offset-2 hover:underline">
                atau bulanan {rupiah(monthly)}{promo ? <> <s className="text-white/50">{rupiah(listMonthly)}</s></> : ""}/bulan (hingga {teamM} anggota)
              </Link>
            </div>

            {ai ? (
              <div data-tier="pro" className="relative flex flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep via-brand-deep to-brand p-7 text-white shadow-lift ring-2 ring-gold">
                <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-gold/30 blur-3xl" />
                <span className="relative w-fit rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-brand-deep">Paling lengkap · dengan AI</span>
                <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-gold">
                  <Sparkles className="h-4 w-4" /> EClub Pro AI
                </p>
                {promo && <p className="mt-3 text-sm text-white/60"><s>{rupiah(proListM)}/bulan</s> <span className="ml-1 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-brand-deep">-{coupon.pct}%</span></p>}
                <p className={`${promo ? "" : "mt-3 "}text-4xl font-bold`}>
                  {rupiah(proM)}
                  <span className="text-base font-medium text-white/60">/bulan</span>
                </p>
                <p className="mt-1 text-sm text-white/75">
                  atau {rupiah(proY)}/tahun{promo && proListY ? <> (normal <s>{rupiah(proListY)}</s>)</> : ""}
                </p>
                <p className="mt-5 text-sm font-semibold">Semua fitur Plus sudah termasuk, plus:</p>
                <ul className="mt-2 flex-1 space-y-2 text-sm text-white/90">
                  {PRO_PERKS.slice(0, 8).map((p) => (
                    <li key={p.title} className="flex gap-2">
                      <span className="w-4 shrink-0 text-center">{p.emoji}</span> <span><b>{p.title}</b> <span className="text-white/65">· {p.desc}</span></span>
                    </li>
                  ))}
                </ul>
                <Link href="/daftar?next=/beli/pro" className="btn-gold mt-6 w-full py-3.5">
                  Pilih Pro AI <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="mt-2 text-center text-[11px] text-white/60">Keanggotaan tersendiri, tidak perlu beli Plus.</p>
              </div>
            ) : (
              <div className="flex flex-col rounded-3xl border border-line bg-white p-7">
                <p className="flex items-center gap-1.5 text-sm font-bold text-heading">
                  <Crown className="h-4 w-4 text-gold" /> Plus Bulanan
                </p>
                {promo && <p className="mt-3 text-sm text-muted"><s>{rupiah(listMonthly)}/bulan</s></p>}
                <p className={`${promo ? "" : "mt-3 "}text-4xl font-bold text-heading`}>
                  {rupiah(monthly)}
                  <span className="text-base font-medium text-muted">/bulan</span>
                </p>
                <p className="mt-1 text-sm text-muted">{promo ? `Dengan kupon ${coupon.pct}% · perpanjang tiap bulan` : "Perpanjang tiap bulan"}</p>
                <ul className="mt-5 flex-1 space-y-2 text-sm text-ink">
                  {["Semua fitur Plus", `Aktivitas hingga ${teamM} anggota`, `12 bulan = ${rupiah(monthly * 12)}, tahunan cukup ${rupiah(yearly)}`].map((p) => (
                    <li key={p} className="flex gap-2">
                      <span aria-hidden className="shrink-0 font-bold text-success">✓</span> {p}
                    </li>
                  ))}
                </ul>
                <Link href="/daftar?next=/beli/plus" className="btn-ghost mt-6 w-full py-3">Pilih bulanan</Link>
              </div>
            )}
          </div>

          <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-center text-sm text-heading">
            <span className="flex items-center gap-1.5"><Users className="h-4 w-4 text-gold" /> Anggota tim, pasangan & staf cukup akun gratis</span>
            {payAuto(settings) && <span>⚡ Bayar QRIS, aktif dalam hitungan detik</span>}
            <span>📅 Perpanjang kapan saja, sisa hari tidak hangus</span>
            {saveRp > 0 && <span>💰 Tahunan hemat {rupiah(saveRp)}</span>}
          </div>

          <details className="group mt-8 overflow-hidden rounded-2xl border border-line bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-semibold text-heading">
              Bandingkan isi Free vs Plus{ai ? " vs Pro AI" : ""}
              <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" />
            </summary>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-paper text-xs font-semibold tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3">Fitur</th>
                    <th className="w-[68px] px-1 py-3 text-center sm:w-32 sm:px-3">Free</th>
                    <th className="w-[68px] px-1 py-3 text-center text-brand sm:w-32 sm:px-3">Plus</th>
                    {ai && <th className="w-[68px] px-1 py-3 text-center text-brand-deep sm:w-32 sm:px-3">Pro AI</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleFeatures(features, ai, quran).map((f) => (
                    <tr key={f.key}>
                      <td className="px-5 py-3 font-medium text-heading">
                        {f.label}
                        {!f.enforced && <span className="ml-2 text-[10px] font-semibold text-muted">(segera)</span>}
                      </td>
                      <td className="px-1 py-3 text-center text-ink sm:px-3">{cell(f.free_limit, f.unit)}</td>
                      <td className="px-1 py-3 text-center font-semibold text-heading sm:px-3">{cell(f.plus_limit, f.unit)}</td>
                      {ai && <td className="bg-gold-soft/30 px-1 py-3 text-center font-semibold text-heading sm:px-3">{cell(limitFor(f, "pro"), f.unit)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>

      {/* 8. Ekosistem: kelas, mentoring, event, komunitas, affiliate, kolaborasi */}
      <section className="mx-auto max-w-6xl px-5 lg:px-10">
        <div className="text-center">
          <p className="eyebrow">Bukan sekadar aplikasi</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-heading sm:text-3xl">Belajar, bertemu, dan tumbuh bersama</h2>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {[
            { icon: BookOpen, t: "Kelas berjenjang", d: "Sesuai tahap SEF Anda, ada sertifikat.", href: "/kelas" },
            { icon: Users, t: "Mentoring 1-on-1", d: "Susun langkah 90 hari bersama mentor.", href: "/mentoring-1on1" },
            { icon: CalendarDays, t: nextEvent ? nextEvent.title : "Event & workshop", d: nextEvent ? `${tgl(nextEvent.starts_at)} WIB · ${nextEvent.location || (nextEvent.regency ? regencyName(nextEvent.regency) : "Online")}` : "Bertemu sesama member di kota Anda.", href: eventPage(nextEvent?.slug) ?? "/acara" },
            ...(communityUrl ? [{ icon: MessageCircle, t: "Komunitas WhatsApp", d: "Gratis: tantangan kecil & cerita progres.", href: communityUrl }] : []),
            { icon: Gift, t: `Affiliate ${rate}%`, d: `Merasa terbantu? Bagikan. Teman hemat ${couponOff}%, Anda dapat komisi dari pembeliannya.`, href: "/ajak-tumbuh" },
            { icon: Building2, t: "Kolaborasi", d: "In-house training, workshop & pembicara.", href: "#kolaborasi" },
          ].map(({ icon: Icon, t, d, href }) => {
            const ext = href.startsWith("http");
            const hash = href.startsWith("#");
            const inner = (
              <>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand"><Icon className="h-5 w-5" /></span>
                <span className="mt-3 block font-bold text-heading">{t}</span>
                <span className="mt-1 block text-[13px] leading-relaxed text-muted">{d}</span>
              </>
            );
            if (hash) return <a key={t} href={href} className="card p-4 transition hover:border-gold sm:p-5">{inner}</a>;
            return ext ? (
              <a key={t} href={href} target="_blank" rel="noopener noreferrer" className="card p-4 transition hover:border-gold sm:p-5">{inner}</a>
            ) : (
              <Link key={t} href={href} className="card p-4 transition hover:border-gold sm:p-5">{inner}</Link>
            );
          })}
        </div>
      </section>

      {/* 8b. Kolaborasi: pelatihan, in-house training, pembicara */}
      <section id="kolaborasi" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-16 lg:px-10 lg:pt-24">
        <div className="grid gap-8 rounded-3xl bg-gold-soft/60 p-6 sm:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:p-10">
          <div>
            <p className="eyebrow">Kolaborasi</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Bawa EClub ke kantor, komunitas, atau acara Anda</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">Materi mengikuti Sustainable Entrepreneur Framework dan disesuaikan dengan kebutuhan peserta.</p>
            <ul className="mt-6 space-y-2.5 text-[15px] text-ink">
              {["Pelatihan & in-house training perusahaan / instansi", "Workshop komunitas & UMKM binaan", "Undangan pembicara seminar & webinar", "Kemitraan program"].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <Building2 className="h-4 w-4 shrink-0 text-brand" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-5 sm:p-6">
            <InquiryForm />
          </div>
        </div>
      </section>

      {/* 9. FAQ: hanya pertanyaan yang menahan orang mendaftar */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-16 lg:py-24">
        <div className="text-center">
          <p className="eyebrow">FAQ</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Masih ragu?</h2>
        </div>
        <div className="mt-8 space-y-3">
          {FAQ.map(({ q, a }) => (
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

      {/* 10. CTA akhir */}
      <section className="px-5 pb-20">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-brand px-6 py-14 text-center text-white shadow-lift sm:px-12">
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative flex justify-center">
            <TemanTumbuh a={AV_L} mood="girang" size={96} />
          </div>
          <h2 className="relative mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Teman Tumbuh Anda sudah menunggu.</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-white/80">
            Daftar gratis dalam 1 menit, pilih gambar mimpi Anda, dan rasakan sendiri. One day, or day one. Anda yang memilih.
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/daftar" className="btn-gold px-8 py-3.5 text-[15px]">
              Daftar gratis sekarang <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#paket" className="btn px-8 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">Lihat harga</a>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row lg:px-10">
          <Logo />
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/fitur" className="hover:text-brand">Semua fitur</Link>
            <Link href="/cerita" className="hover:text-brand">Cerita Rina</Link>
            {ai && <a href="#asisten-wa" className="hover:text-brand">Asisten WhatsApp</a>}
            <a href="#paket" className="hover:text-brand">Harga</a>
            <Link href="/etalase" className="hover:text-brand">Etalase Member</Link>
            <Link href="/kolaborasi" className="hover:text-brand">Kolaborasi</Link>
            <Link href="/artikel" className="hover:text-brand">Artikel</Link>
            <Link href="/kelas" className="hover:text-brand">Kelas</Link>
            <Link href="/acara" className="hover:text-brand">Event</Link>
            <Link href="/mentoring-1on1" className="hover:text-brand">Mentoring</Link>
            <Link href="/ajak-tumbuh" className="hover:text-brand">Program Affiliate</Link>
            <Link href="/cek-sertifikat" className="hover:text-brand">Cek sertifikat</Link>
            <Link href="/kebijakan-privasi" className="hover:text-brand">Privasi</Link>
            <Link href="/syarat-ketentuan" className="hover:text-brand">Syarat & Ketentuan</Link>
            <Link href="/kebijakan-pengembalian" className="hover:text-brand">Pengembalian Dana</Link>
            <Link href="/kontak" className="hover:text-brand">Kontak</Link>
          </div>
          <p>© {new Date().getFullYear()} EClub Indonesia</p>
        </div>
      </footer>

      {/* Tombol daftar yang selalu terlihat di HP */}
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
