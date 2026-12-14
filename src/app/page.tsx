import { PromoBadge } from "@/components/promo-badge";
import { EtalaseSection } from "@/components/landing/etalase-section";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Crown,
  Flame,
  Gem,
  Heart,
  MessageCircle,
  Quote,
  Users,
  Radar,
  Sparkles,
  Crosshair,
  Wallet,
  CalendarDays,
  MapPin,
  Repeat,
  HandCoins,
  Building2,
  Gift,
  TrendingUp,
  PieChart,
  FolderKanban,
  MessageSquareText,
  Ticket,
  BarChart3,
  Bell,
  Landmark,
  Receipt,
  PiggyBank,
  HandHeart,
  FileSpreadsheet,
  FileText,
  Briefcase,
  Smartphone,
  Monitor,
  CloudUpload,
} from "lucide-react";
import { aiConfigured } from "@/lib/ai";
import { DreamCalc } from "@/components/landing/dream-calc";
import { DevicesMockup } from "@/components/landing/devices";
import { InquiryForm } from "@/components/landing/inquiry-form";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { regencyName } from "@/lib/regions";
import { Logo } from "@/components/logo";
import { SEF_PHASES, SEF_STEPS, SPARK } from "@/lib/sef";
import { trialConfig } from "@/lib/trial";
import { payAuto, payCopy } from "@/lib/payments/mutasiku";
import { communityWaUrl, couponInfo, DEFAULT_FEATURES, getFeatures, getSettings, limitFor, visibleFeatures } from "@/lib/plans";
import { PRO_FLOW, PRO_PERKS } from "@/lib/pro-ai";
import { listTestimonials } from "@/lib/testimonials";
import { rupiah } from "@/lib/format";
import { allInOne, PARKIR_MOTOR, perDayPrice } from "@/lib/all-in-one";
import { assistantConfig } from "@/lib/assistant-config";
import { WEEK_LIBUR, WEEK_TARGET } from "@/lib/consistency";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { defaultAvatar } from "@/lib/avatar";

export const dynamic = "force-dynamic";

type Feature = { icon: typeof Heart; title: string; desc: string; plan: "Gratis" | "Plus" | "Gratis + Plus" | "Pro AI" };

const FEATURE_GROUPS: { step: string; items: Feature[] }[] = [
  {
    step: "Mimpi & arah",
    items: [
      { icon: Gem, title: "Dream Planner", desc: "Mimpi jadi angka, tanggal, langkah aksi, dan tabungan. Progres bergerak setiap kali Anda menabung.", plan: "Gratis + Plus" },
      { icon: Heart, title: "My Life", desc: "Definisi sukses, 5 nilai hidup, visi 10 tahun, dan 3 prioritas. Bisa dicetak jadi dokumen pribadi.", plan: "Gratis" },
    ],
  },
  {
    step: "Kondisi saat ini",
    items: [
      { icon: Radar, title: "Cek Posisi SEF", desc: "10 pertanyaan singkat menempatkan Anda di peta Sustainable Entrepreneur Framework dan langkah paling tepat berikutnya.", plan: "Gratis" },
      { icon: TrendingUp, title: "Peta Income", desc: "Petakan penghasilan aktif, masif, dan pasif, lalu hitung jarak ke mimpi. Plus mendapat 9 ide income personal.", plan: "Gratis + Plus" },
      { icon: Wallet, title: "Kantong & Tabungan Mimpi", desc: "Pisahkan uang pribadi dan usaha per kantong. Sisihkan untuk mimpi, lengkap dengan HPP dan laba rugi.", plan: "Gratis + Plus" },
      { icon: MessageSquareText, title: "Asisten Catat", desc: "Cukup cerita transaksi seperti chat, bisa banyak sekaligus (\"beli bawang 5rb, cabe 10rb, bensin 50rb\"). Asisten yang mengisi dan merapikan laporan keuangan Anda.", plan: "Gratis" },
      { icon: Users, title: "Keuangan Usaha & Keluarga", desc: "Tambah banyak usaha, kelola keuangan keluarga bersama pasangan, dan ajak staf ikut mencatat.", plan: "Plus" },
      { icon: HandHeart, title: "Kas Bersama & Titipan", desc: "Kas kantor, kas RT, arisan, iuran, atau infaq jamaah. Tercatat rapi dan tidak tercampur uang pribadi.", plan: "Plus" },
      { icon: Landmark, title: "Kekayaan Bersih", desc: "Emas, deposito, saham, reksa dana, kripto, aset, dan utang dalam satu angka, lengkap dengan harga terkini otomatis.", plan: "Plus" },
      { icon: Receipt, title: "Tagihan & Piutang", desc: "Cicilan, paylater, pinjaman, dan uang yang Anda pinjamkan, lengkap dengan pengingat jatuh tempo.", plan: "Gratis + Plus" },
      { icon: CloudUpload, title: "Bukti sekali tekan", desc: "Foto nota, bukti transfer, atau bukti kerja langsung tersimpan di Google Drive EClub dan bisa dibuka atasan atau pengelola buku tanpa minta akses. Linknya otomatis menempel di catatan keuangan dan tugas. Mau disimpan selamanya? Sekali tekan backup ke Drive Anda sendiri.", plan: "Gratis" },
    ],
  },
  {
    step: "Potensi diri",
    items: [
      { icon: PieChart, title: "Tes Gaya Diri", desc: "Kenali cara Anda mengambil keputusan, bergaul, dan bekerja, lengkap dengan laporan dan rekomendasi karier.", plan: "Plus" },
      { icon: Sparkles, title: "Personal SWOT & Peta Aset", desc: "Minat, bakat, kekuatan, peluang, dan aset yang sudah Anda punya untuk dijadikan modal.", plan: "Gratis" },
      { icon: Radar, title: "8 Wheel Entrepreneur", desc: "Refleksi 8 kompetensi entrepreneur. Ulangi tiap 3 bulan dan lihat perkembangannya.", plan: "Plus" },
    ],
  },
  {
    step: "Action plan & harian",
    items: [
      { icon: Crosshair, title: "Target Jualan Harian", desc: "Dari mimpi ke angka harian: berapa yang disisihkan dan berapa produk yang harus terjual hari ini.", plan: "Gratis" },
      { icon: CalendarCheck2, title: "Asisten Hari ini", desc: "Satu halaman tiap pagi: tulis \"Ada kabar apa hari ini?\" lalu EClub menyarankan isian syukur, kebiasaan, rencana & uang. Rencana dan tugas aktivitas dalam satu daftar, hal yang butuh tindakan dikumpulkan jadi satu.", plan: "Gratis + Plus" },
      { icon: Heart, title: "Kebiasaan & Jurnal Syukur", desc: "Pantau kebiasaan baik setiap hari dan tutup hari dengan rasa syukur supaya semangat tetap menyala.", plan: "Gratis + Plus" },
      { icon: FolderKanban, title: "Aktivitas", desc: "Satu tempat untuk semua yang Anda jalani. Mulai sendiri (gratis) untuk rencana harian, lalu tekan Ajak tim saat butuh bantuan. Usaha, project, kuliah, komunitas, pengajian, atau buatan sendiri: bagian, tugas, checklist bergrup dengan deadline, CC & bukti wajib per poin (foto, video, link, lokasi, dll.), papan, tugas rutin yang muncul sendiri tiap hari, template siap pakai, diskusi dengan @sebut nama, bukti kerja (foto, video, dokumen) yang langsung bisa dibuka atasan tanpa minta akses, catatan rapat (siapa hadir, berapa lama, apa yang diputuskan) yang tindak lanjutnya langsung jadi tugas, laporan PDF & PowerPoint siap kirim ke atasan sekali klik, ACC atasan untuk mengecek hasil kerja, uang masuk/keluar dari tugas langsung tercatat ke buku keuangan (tim tidak melihat saldo), dan Aktivitas Induk untuk memantau semua tim dari satu layar. Anggota yang diundang boleh akun gratis.", plan: "Gratis + Plus" },
      { icon: CalendarDays, title: "Acara & Pengingat", desc: "Rapat, kajian, janji temu, atau acara keluarga: tanggal, jam, undangan, dan pengingat HP dari 10 menit sampai 1 minggu sebelumnya. Acara 3 hari ke depan selalu tampil di Hari ini. Yang diundang boleh akun gratis.", plan: "Plus" },
      { icon: CalendarCheck2, title: "Sambung Google Calendar", desc: "Acara EClub tampil di Google atau Apple Calendar, dan acara dari Google Calendar ikut masuk ke EClub.", plan: "Plus" },
      { icon: Briefcase, title: "Keuangan Project", desc: "Nilai project, biaya, pembayaran klien, laba bersih, lalu bagi labanya ke mimpi-mimpi Anda.", plan: "Plus" },
    ],
  },
  {
    step: "Evaluasi & tumbuh",
    items: [
      { icon: BarChart3, title: "Rapor Mingguan & Taman Tumbuh", desc: "Setiap Minggu: berapa persen rencana selesai dan mimpi mana paling maju. Taman Tumbuh menampilkan avatar Teman Tumbuh, peta mimpi, posisi SEF, dan Kartu Karakter dari hasil tes Anda.", plan: "Gratis" },
      { icon: Wallet, title: "Laba Rugi & HPP", desc: "Hitung HPP per produk, simpan daftar produk, dan lihat laba rugi otomatis yang bisa dicetak.", plan: "Gratis + Plus" },
      { icon: FileSpreadsheet, title: "Laporan Keuangan Lengkap", desc: "Arus kas, laba rugi, dan neraca otomatis dari catatan harian. Unduh Excel atau PDF.", plan: "Plus" },
      { icon: FileText, title: "CV Otomatis", desc: "Aktivitas, project, acara, kelas, dan sertifikat Anda tersusun jadi CV standar perusahaan, lengkap dengan tanggal, narasi capaian, dan analisis kelebihan. Anda yang memilih isinya, lalu simpan PDF.", plan: "Plus" },
      { icon: BookOpen, title: "Kelas Berjenjang & Sertifikat", desc: "Kelas mengikuti tahapan SEF. Tuntaskan satu tahap, dapat sertifikat yang bisa dicek keasliannya.", plan: "Gratis + Plus" },
      { icon: Users, title: "Mentoring, Event & Komunitas", desc: "Sesi 1-on-1, workshop di kota Anda, dan ruang berbagi dengan sesama member.", plan: "Gratis + Plus" },
      { icon: HandCoins, title: "Affiliate & Kupon", desc: "Member Plus punya link dan kupon sendiri. Teman hemat, Anda dapat bagi hasil.", plan: "Plus" },
    ],
  },
];

/** Kelompok fitur Pro AI (tampil hanya bila AI menyala). Setiap fitur memakai data & fitur yang sudah ada. */
const AI_GROUP: { step: string; items: Feature[] } = {
  step: "Asisten AI pribadi (Pro AI)",
  items: [
    { icon: MessageCircle, title: "Teman Cerita", desc: "Curhat & diskusi dengan AI yang sudah kenal mimpi, posisi SEF, Gaya Diri, dan keuangan Anda. Tidak perlu menjelaskan ulang.", plan: "Pro AI" },
    { icon: MessageSquareText, title: "Jurnal jadi sistem", desc: "Tulis seperti diary atau kirim pesan suara. Rencana, catatan uang, kebiasaan, dan syukur tersusun sendiri, tinggal setujui.", plan: "Pro AI" },
    { icon: Receipt, title: "Foto nota", desc: "Foto struk belanja, semua barang langsung terinci (nama, jumlah, harga). Centang, lalu simpan sekali tekan.", plan: "Pro AI" },
    { icon: MessageCircle, title: "Asisten WhatsApp", desc: "Tidak sempat buka aplikasi? Balas WA \"catat bensin 20rb\" atau \"selesai 1\", EClub yang mencatat. Tiap pagi dapat daftar kerja hari ini + yang terlewat.", plan: "Pro AI" },
    { icon: Bell, title: "Pengingat cerdas", desc: "Tiap pagi di Hari ini: kerjaan tertunda, tagihan dekat, dan saran perbaikan yang personal.", plan: "Pro AI" },
    { icon: BarChart3, title: "Rapor Mingguan AI", desc: "AI membaca seminggu Anda lalu memberi 3 saran yang langsung bisa jadi rencana besok.", plan: "Pro AI" },
    { icon: Briefcase, title: "Coach & Analisis Bisnis", desc: "AI membaca omzet, modal, laba per produk, pelanggan & stok dari Bisnisku, lalu memberi 3 strategi berikutnya. Plus SWOT, harga jual, dan rencana 90 hari.", plan: "Pro AI" },
    { icon: Gem, title: "Analisis & simulasi mimpi", desc: "\"Bulan ini boros di mana?\" \"Kalau nabung 500rb, kapan tercapai?\" Dijawab dari data Anda sendiri.", plan: "Pro AI" },
    { icon: Sparkles, title: "Bantu tulis", desc: "Caption jualan, pesan tagihan yang sopan, bio usaha, dan penawaran kerja sama.", plan: "Pro AI" },
    { icon: FileText, title: "CV dipoles AI", desc: "AI menulis ringkasan profil, memoles narasi capaian, dan menganalisis CV Anda: kelebihan, kekurangan, dan posisi yang cocok.", plan: "Pro AI" },
  ],
};

const CHAIN: { icon: typeof Heart; title: string; desc: string }[] = [
  { icon: Gem, title: "Mimpi", desc: "Umroh 2 orang, Rp60 juta, 5 tahun lagi." },
  { icon: Wallet, title: "Tabungan di kantong", desc: "Rp33.000 per hari disisihkan di kantong pilihan." },
  { icon: Crosshair, title: "Target harian", desc: "Sisihkan dari gaji, atau bila berjualan, cukup jual 7 keripik hari ini." },
  { icon: CalendarCheck2, title: "Rencana & kebiasaan", desc: "Aksi hari ini dan kebiasaan yang mendukung mimpi." },
  { icon: FolderKanban, title: "Tugas tim", desc: "Tugas aktivitas ikut masuk daftar Hari ini, diberi label." },
  { icon: BarChart3, title: "Rapor Mingguan", desc: "Lihat mimpi mana yang paling maju minggu ini." },
];

function PhoneMockup({ ai = false }: { ai?: boolean }) {
  return (
    <div className="relative mx-auto w-[280px] sm:w-[300px]">
      {ai && (
        <a href="#pro-ai" className="absolute -bottom-8 -left-6 z-10 w-[230px] animate-rise rounded-2xl bg-white p-3 text-left shadow-lift ring-1 ring-gold/40 transition hover:-translate-y-0.5 sm:-left-24 sm:bottom-16">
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
      <div className="absolute -inset-10 -z-10 rounded-full bg-gold/20 blur-3xl" />
      <div className="rounded-[2.6rem] border-[10px] border-heading bg-paper shadow-lift">
        <div className="mx-auto mt-2 h-5 w-24 rounded-full bg-heading" />
        <div className="space-y-3 p-4 pt-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted">Selamat pagi,</p>
              <p className="text-base font-bold text-heading">Rina 👋</p>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-brand">
              <Flame className="h-3 w-3" /> 12
            </span>
          </div>
          <div className="flex gap-2 overflow-hidden">
            <div className="w-[85%] shrink-0 rounded-2xl bg-brand p-3.5 text-white">
              <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">Mimpi · Ibadah</p>
              <p className="mt-0.5 text-sm font-bold">Umroh berdua</p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-[38%] rounded-full bg-gold" />
              </div>
              <p className="mt-1 text-[9px] text-white/75">Rp23 jt dari Rp60 jt · 38%</p>
            </div>
            <div className="w-[85%] shrink-0 rounded-2xl bg-brand/80 p-3.5" />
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
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-line bg-white p-2.5">
              <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">Kebiasaan</p>
              <p className="mt-0.5 text-sm font-bold text-heading">2/3</p>
              <p className="text-[9px] text-muted">Tahajud ✓ · Baca ✓</p>
            </div>
            <div className="rounded-2xl border border-gold/50 bg-white p-2.5">
              <p className="text-[9px] font-semibold tracking-widest text-gold uppercase">Keuangan</p>
              <p className="mt-0.5 text-sm font-bold text-heading">+Rp450rb</p>
              <p className="text-[9px] font-semibold text-brand">Belum lapor</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function Home() {
  const [features, settings, testimonials] = await Promise.all([getFeatures(), getSettings(), listTestimonials()]);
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
  // Upload bukti (Drive EClub, SQL 080): Gratis 0 di Admin > Paket = khusus Plus.
  const driveFree = features.find((f) => f.key === "drive_upload")?.free_limit !== 0;
  const moneyFree = ((features.find((f) => f.key === "ws_money") ?? DEFAULT_FEATURES.find((f) => f.key === "ws_money"))?.free_limit ?? 0) !== 0;
  // Fitur yang tier-nya diatur di Admin > Paket (Gratis 0 = tampil "Plus").
  const plusOnly = ["drive_upload", "ws_approval", "ws_report", "ws_money", "ws_meeting", "avatar_game", "start_screen"].filter((k) => ((features.find((f) => f.key === k) ?? DEFAULT_FEATURES.find((f) => f.key === k))?.free_limit ?? null) === 0);
  const aio = allInOne(ai, plusOnly);
  const featureCount = Math.floor(aio.reduce((n, g) => n + g.items.length, 0) / 5) * 5;
  const proListM = Number(settings.pro_price_monthly) || 0;
  const proListY = Number(settings.pro_price_yearly) || 0;
  const proM = promo ? coupon.after(proListM) : proListM;
  const proY = promo ? coupon.after(proListY) : proListY;
  const freeProj = features.find((f) => f.key === "team_workspace")?.free_limit ?? 0;
  const freeMem = Number(settings.team_max_free) || 1;
  const freeProjText = freeProj > 0 ? `${freeProj} project dengan ${freeMem} anggota` : "";
  const trialCfg = trialConfig(settings);
  const communityUrl = communityWaUrl(settings);
  const waHour = `${String(Math.min(10, Math.max(4, Number(settings.wa_morning_hour) || 6))).padStart(2, "0")}.00`;
  const lim = (key: string) => (features.find((f) => f.key === key) ?? DEFAULT_FEATURES.find((f) => f.key === key))?.free_limit ?? 0;
  type PubEvent = { id: string; title: string; speaker: string | null; starts_at: string; price: number; plus_price: number; regency: string | null; location: string | null };
  let events: PubEvent[] = [];
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("public_events");
    events = (data as PubEvent[] | null) ?? [];
  }
  const tgl = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const cell = (limit: number | null, unit: string | null) =>
    limit === 0 ? <span className="text-line">—</span> : limit == null ? (unit ? "Tanpa batas" : <Check className="mx-auto h-4 w-4 text-success" />) : `${limit} ${unit ?? ""}`;

  const PLUS_PERKS = [
    `Aktivitas: usaha, project, kuliah, komunitas, pengajian, ajak hingga ${teamY} anggota (tahunan)`,
    "Kerja tim rapi: catatan rapat yang langsung jadi tugas, checklist bergrup + bukti per poin, ACC atasan, uang dari tugas langsung ke buku keuangan, laporan PDF & PowerPoint otomatis",
    "Acara dengan undangan & pengingat HP, tersambung ke Google Calendar",
    "Bisnisku: Kasir di HP (scan Kartu Member), stok & modal, pelanggan, laporan laba",
    "Etalase online sendiri, pesanan ke WhatsApp & otomatis tercatat di Keuangan",
    "Jadi merchant EClub: atur harga khusus member & tampil di Etalase EClub",
    "Tambah usaha tanpa batas & keuangan keluarga bersama pasangan",
    "Laporan arus kas, laba rugi & neraca (Excel + PDF)",
    "Kekayaan bersih tanpa batas + harga emas, saham & kripto terkini",
    "Tagihan & piutang tanpa batas dengan pengingat jatuh tempo",
    "Keuangan project: pembayaran klien & bagi laba ke mimpi",
    "Mimpi, rencana aksi harian & kebiasaan tanpa batas",
    "Teman Tumbuh: buka seluruh wilayah Peta Perjalanan",
    "Layar Mulai Hari: sapaan pagi Teman Tumbuh + hadiah kejutan poin setiap hari",
    "Toko Avatar, Pasar Koleksi antar member & jalur emas Musim",
    "Kas bersama / titipan: kas kantor, RT, arisan, infaq",
    "Kantong bank & e-wallet tanpa batas, grafik 6 bulan & ekspor",
    "Produk HPP tanpa batas",
    "Tes Gaya Diri lengkap + 8 Wheel Entrepreneur",
    "9 ide income personal di Peta Income",
    "Kelas khusus Plus & sertifikat tahap SEF",
    "CV otomatis standar perusahaan dari aktivitas, kelas & sertifikat (cetak PDF)",
    "Harga khusus mentoring & event",
    `Kupon pribadi: teman hemat ${couponOff}%, Anda dapat bagi hasil ${rate}%`,
    "Bantuan prioritas lewat WhatsApp",
  ];

  const FAQ = [
    { q: "Benarkah semua ini ada dalam satu aplikasi?", a: `Benar. Mimpi, Hari ini, keuangan (buku, kantong, tagihan, kas bersama, kekayaan bersih, laporan), Aktivitas & Acara yang tersambung ke Google Calendar, CV, Tes Gaya Diri, kelas, sampai Bisnisku (kasir, stok, pelanggan, etalase) ada di satu akun EClub. Datanya saling tersambung, jadi tidak perlu mencatat dua kali.${ai ? " Asisten WhatsApp dan AI pribadi ada di paket Pro AI." : ""}` },
    ...(dayPrice ? [{ q: "Kenapa bisa semurah itu?", a: `Karena satu aplikasi menggantikan banyak langganan. Plus tahunan ${rupiah(yearly)} per tahun${dayNote}, kalau dibagi 365 hari hanya ${rupiah(dayPrice)} per hari${dayPrice < PARKIR_MOTOR ? ", lebih murah dari sekali bayar parkir motor" : ""}. Anggota tim, pasangan, dan staf yang Anda ajak cukup memakai akun gratis. Mau coba dulu? Fitur dasarnya gratis selamanya.` }] : []),
    { q: "Saya baru bergabung. Ada panduannya supaya tidak bingung?", a: "Ada. Begitu masuk pertama kali, Salsa (asisten bantuan EClub) mengajak Anda tur singkat sekitar 1 menit: menu mana untuk apa, langsung ditunjuk di layar. Setelah itu, semua panduan ada di Profil › Pusat Informasi: artikel singkat langkah demi langkah untuk setiap fitur, bisa dicari. Ketik saja yang Anda cari ke Salsa, nanti ditunjukkan caranya. Kalau belum ketemu juga, tinggal tekan tombol chat admin di WhatsApp. Semua gratis untuk setiap akun." },
    { q: "Apakah EClub hanya untuk pengusaha?", a: "Tidak. EClub untuk siapa saja yang ingin bertumbuh: pelajar, karyawan, profesional, freelancer, maupun pemilik bisnis. Yang kami latih adalah pola pikir entrepreneur, dan kendaraannya bisa karier, usaha, investasi, atau gabungannya." },
    { q: "Kenapa menu di akun gratis lebih sedikit?", a: `Supaya mudah untuk pemula. Akun gratis memakai Tampilan Simpel: hanya menu dasar seperti Hari ini, Mimpi, Keuangan, Cek Posisi, Belajar, Komunitas, dan Profil, tanpa tombol yang membingungkan. Aktivitas tetap muncul kalau Anda diundang ke aktivitas orang lain. Penasaran fitur lainnya? Ketuk "Lihat fitur Plus" di menu. Setelah upgrade${trialCfg.enabled ? " atau selama Trial Plus" : ""}, menu lengkap langsung muncul dan semua data Anda tetap aman.` },
    { q: "Apakah versi gratis benar-benar bisa dipakai?", a: `Ya, gratis selamanya: Perjalanan 5 Langkah, Cek Posisi, Peta Income, Dream Planner, Target Jualan Harian, kalkulator HPP 3 produk, kantong tunai pribadi & usaha, Asisten Harian (3 rencana aksi baru per hari, kebiasaan tidak dihitung), Aktivitas sendiri untuk usaha, kerja, atau kuliah Anda, catat keuangan cukup diketik seperti chat (bisa banyak transaksi sekaligus), jurnal syukur, Rapor Mingguan, dan kelas gratis. Anda juga bisa ${freeProjText ? `membuat ${freeProjText} dan ` : ""}ikut aktivitas dan acara yang mengundang Anda secara gratis.` },
    { q: "Apa itu Teman Tumbuh?", a: "Teman Tumbuh adalah avatar kartun Anda di EClub. Setiap laporan harian (rencana selesai, kebiasaan, syukur, lapor uang) jadi makanannya: makin lengkap, makin bahagia. Kalau seharian belum diisi, dia lesu, dan besok pagi segar lagi. Avatar berdiri di Peta Perjalanan: mimpi Anda jadi tujuan bergambar, langkah-langkahnya jadi jalur. Avatar lahir setelah 5 langkah setup selesai. Setiap hari ada 3 misi kecil: ambil poinnya, buka peti hadiah, dan naik level. Api semangat Anda dijaga perisai (dapat 1 setiap minggu mencapai 5 dari 7 hari), jadi bolos sekali-sekali tidak memadamkannya. Avatar tumbuh dalam 12 tahap, dari bayi sampai sesepuh bijak, mengikuti konsistensi dan kemajuan mimpi Anda. Gaya rambut, hijab, dan warna dibuka dengan poin (semua paket). Plus membuka seluruh wilayah peta, mendapat Layar Mulai Hari dengan hadiah kejutan setiap pagi, dan bisa membelanjakan poin di Toko Avatar (peci, mahkota, kacamata, piala, dan lainnya). Akun Gratis tetap bisa mencoba semua barangnya. Plus juga bisa mengirim hadiah dan jual-beli di Pasar Koleksi (penjual menerima 90%; poin tidak bisa dibeli dengan uang). Setiap 3 bulan ada Musim baru dengan hadiah poin (jalur emas untuk Plus), dan semua akun bisa memulai Tantangan Tahunan 1, 3, atau 5 tahun untuk satu mimpi. Semua akun juga mengumpulkan lencana, mendapat Kartu Pekan Ini yang bisa dibagikan, dan boleh ikut Papan Juara mingguan." },
    { q: "Bagaimana kalau saya bolong beberapa hari?", a: `Tidak apa-apa. EClub tidak menghitung "hari berturut-turut" yang hangus karena bolos sehari. Targetnya ${WEEK_TARGET} dari 7 hari per minggu dengan ${WEEK_LIBUR} jatah libur. Kalau Anda pergi 3 hari atau lebih, Anda disambut kartu "Selamat datang lagi": tugas lama dirapikan, dan cukup mulai dari 1 hal kecil. Semua catatan tetap tersimpan.` },
    { q: "Apakah akun dan data saya aman?", a: `Aman. Semua koneksi memakai https, dan data pribadi Anda (mimpi, keuangan, kebiasaan) tidak terlihat oleh member lain, termasuk pemilik aktivitas yang Anda ikuti.${process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? " Halaman daftar dan masuk juga dijaga pengaman anti robot dari Cloudflare, supaya akun palsu dan percobaan menebak kata sandi tertolak otomatis." : ""}` },
    ...(communityUrl ? [{ q: "Apakah ada grup komunitasnya?", a: "Ada, WhatsApp Community EClub Bertumbuh, gratis untuk semua member. Isinya tantangan kecil, cerita progres sesama member, dan info event. Tombol gabung ada di halaman depan ini, di Profil, dan di menu Komunitas aplikasi." }] : []),
    { q: "Apa bedanya Plus bulanan dan tahunan?", a: `Isinya sama. Tahunan ${saveRp ? `lebih hemat ${rupiah(saveRp)} (${save}%)` : "lebih hemat"} dan pemilik aktivitas bisa mengajak hingga ${teamY} anggota per aktivitas, sedangkan bulanan hingga ${teamM} anggota.` },
    { q: "Siapa yang perlu Plus di Aktivitas dan Acara?", a: `Aktivitas sendiri (tanpa tim) gratis untuk semua: cukup nama dan mimpi, lalu dipilih saat menulis rencana di Hari ini. Begitu butuh bantuan orang lain, tekan Ajak tim (Plus) dan rencana lamanya tetap tersimpan. ${freeProjText ? `Akun gratis bisa membuat ${freeProjText}. Untuk perusahaan, kuliah, komunitas, pengajian, jenis buatan sendiri, anggota lebih banyak, dan aktivitas tanpa batas, pembuatnya perlu Plus.` : "Pembuat aktivitas (perusahaan, project, kuliah, komunitas, pengajian, atau buatan sendiri) dan pembuat acara perlu Plus."} Anggota yang diundang bisa memakai akun gratis, termasuk asisten yang Anda jadikan Pengelola: ia bisa menambah & mengubah tugas, sedangkan menghapus tugas, tahapan, atau target tetap menunggu persetujuan Anda. Tugas bersama muncul di halaman Hari ini masing-masing anggota. Pemilik aktivitas tidak bisa melihat mimpi, keuangan, atau kebiasaan pribadi anggota.` },
    { q: "Apa itu Bisnisku?", a: "Bisnisku adalah ruang usaha di EClub untuk member Plus dan Pro AI: Kasir di HP, stok & modal, data pelanggan, laporan laba, dan etalase online, semuanya satu daftar produk. Saat Anda menekan Bayar di Kasir, stok berkurang, pelanggan tercatat, dan uang masuk ke dompet usaha yang Anda pilih di Keuangan, jadi tidak perlu mencatat dua kali. Belanja stok otomatis jadi uang keluar \"Bahan baku & stok\". Member Pro AI bisa meminta AI membaca laporan usaha dan memberi 3 strategi berikutnya." },
    { q: "Apa itu Etalase Bisnis dan Kartu Member?", a: "Semua member EClub otomatis punya nomor member (tahun gabung + kode plat daerah + urutan se-Indonesia, mis. 26AB000027) dan kartu digital ber-QR dengan foto, yang juga bisa dicetak. Di toko merchant EClub, kasir cukup scan kartu itu dari menu Kasir dan diskon member langsung terpasang. Member Plus dan Pro AI juga bisa membuka etalase online di eclub.co.id/toko/nama-usaha. Pembeli menekan Pesan, pesanannya masuk ke WhatsApp penjual dan tercatat di Bisnisku." },
    { q: "Apakah pembeli di etalase harus member EClub?", a: "Tidak. Siapa saja bisa melihat etalase dan memesan tanpa daftar. Bedanya, pembeli yang masuk ke akun EClub otomatis mendapat harga khusus member sesuai tingkatnya (Gratis, Plus, atau Pro AI) bila merchant memberikannya. Bisa juga mengetik kode diskon berupa username EClub atau nomor member, lalu total langsung terpotong dan harga potongannya ikut tertulis di WhatsApp. Untuk belanja langsung di toko, cukup tunjukkan QR Kartu Member ke kasir. EClub tidak memotong komisi dan tidak memegang uang pembeli: pembayaran langsung ke penjual." },
    { q: "Bisa menyimpan foto nota dan bukti kerja?", a: `Bisa${driveFree ? ", gratis" : " (upload langsung untuk member Plus)"}. Tekan "Upload bukti" saat mencatat keuangan atau saat menandai tugas selesai. Foto, video, atau dokumen tersimpan di Google Drive EClub dan linknya langsung bisa dibuka atasan, pengelola buku, atau tim tanpa minta akses. Bukti tugas disimpan sampai 7 hari setelah tugasnya diarsip, foto nota 6 bulan. Mau disimpan selamanya? Tekan "Backup ke Drive saya", semua bukti tersalin rapi ke Google Drive Anda, lengkap dengan link foldernya. Tempel link sendiri juga tetap bisa.${ai ? " Pakai Foto nota AI? Fotonya bisa ikut disimpan sebagai bukti dengan sekali tekan." : ""}` },
    { q: "Uang jualan sering masuk ke rekening pribadi saya. Bagaimana mencatatnya?", a: "Catat pemasukannya di buku usaha, lalu di \"Diterima di\" pilih kantong pribadi Anda (atau cukup ketik \"omzet toko 500rb masuk rekening pribadi\"). Pemasukan tetap masuk laporan usaha, saldo pribadi bertambah, dan tercatat sebagai uang usaha yang belum disetor, jadi kekayaan bersih tidak dihitung dua kali. Nanti tinggal tekan \"Setor ke usaha\". Kebalikannya, belanja usaha pakai uang pribadi tercatat sebagai talangan." },
    { q: "Apakah uang saya disimpan di EClub?", a: "Tidak. EClub hanya mencatat: uang Anda tetap di dompet, rekening, atau e-wallet Anda sendiri. Kantong dan tabungan mimpi membantu Anda tahu persis berapa uang di setiap tempat dan untuk apa." },
    ...(promo ? [{ q: `Bagaimana cara dapat potongan ${coupon.pct}%?`, a: `Di halaman pembayaran, masukkan kode kupon dari teman Anda yang sudah member Plus. Belum punya? Pakai kode ${coupon.code}. Keduanya sama-sama memotong ${coupon.pct}% harga paket Plus${ai ? " maupun Pro AI" : ""}.` }] : []),
    ...(trialCfg.enabled ? [{ q: "Bisa mencoba Plus dulu?", a: `Bisa. Member gratis yang sudah ${trialCfg.minAge} hari bergabung dan aktif di ${trialCfg.minActive} hari berbeda otomatis mendapat tawaran Trial Plus ${trialCfg.days} hari di aplikasi, gratis dan sekali per akun. Setelah selesai, akun kembali ke paket gratis dan data Anda tetap aman.` }] : []),
    ...(ai ? [{ q: "Apa itu EClub Pro AI?", a: `Keanggotaan ketiga yang berdiri sendiri: sudah berisi semua fitur Plus (tidak perlu beli Plus terpisah), ditambah asisten AI pribadi yang sudah kenal mimpi, rencana, dan keuangan Anda. Cukup cerita atau bicara, lalu AI menyiapkan rencana, catatan uang, kebiasaan, dan syukur yang tinggal Anda setujui. Ada juga foto nota, coach bisnis, Rapor Mingguan AI, dan pengingat cerdas tiap pagi. Harganya ${rupiah(proM)}/bulan${promo ? " dengan kupon" : ""}, dengan batas pemakaian wajar supaya tetap terjangkau.` }, { q: "Apakah pemakaian AI-nya dibatasi?", a: "Sangat longgar untuk kebutuhan sehari-hari, cukup untuk mengobrol dan mencatat setiap hari. Pengingat pagi, pesan suara, dan Asisten WhatsApp sudah termasuk. Kalau suatu saat Anda butuh lebih, bisa ditambah kapan saja dengan harga terjangkau." }, { q: "Foto nota bisa baca semua barang?", a: "Bisa. Foto struk belanja, lalu setiap barang langsung terinci: nama, jumlah, dan harganya, termasuk diskon dan pajak supaya totalnya cocok dengan nota. Tinggal hapus centang yang tidak perlu, pilih kategori atau kantong sekaligus, lalu simpan sekali tekan. Mau satu catatan saja? Cukup tekan Gabungkan." }, { q: "Bisa mencatat lewat WhatsApp?", a: `Bisa, sudah termasuk di Pro AI. Cukup kirim pesan ke nomor EClub, misalnya "catat jualan 350rb, bensin 20rb", "rencana: telepon supplier", "selesai 1", atau "syukur: anak sehat". EClub langsung mencatat ke Keuangan, Hari ini, Kebiasaan, dan Jurnal Syukur. Setiap pagi Anda juga mendapat daftar kerja hari ini dan yang terlewat.` }, { q: "Saya sudah member Plus. Bisa pindah ke Pro AI?", a: "Bisa, kapan saja dari menu Paket atau tombol Naik ke Pro AI. Pro AI aktif sejak hari pembayaran, semua fitur dan data Plus Anda tetap jalan, dan masa Plus Anda tidak terpotong." }, { q: "Apakah AI membaca semua data saya?", a: "AI hanya membaca ringkasan data Anda sendiri (mimpi, rencana, keuangan, posisi SEF) saat Anda mengobrol, supaya jawabannya personal. Setiap usulan AI baru tersimpan setelah Anda setujui, dan riwayat obrolan bisa Anda hapus kapan saja." }] : []),
    { q: "Saya memimpin beberapa tim atau cabang. Bisa dipantau sekaligus?", a: `Bisa, dengan Aktivitas Induk. Buat satu aktivitas pimpinan (mis. "Direksi" atau "Pengurus Pusat"), lalu setiap pemilik tim menekan "Laporkan ke aktivitas induk" dan Anda menyetujuinya. Di tab Tim di bawah Anda langsung melihat progres, tugas terlambat, tugas selesai minggu ini, dan siapa yang paling sibuk di tiap tim, lalu bisa membuka daftar tugasnya (lihat saja). Target besar seperti omzet bisa dipecah ke tiap tim dan capaiannya terjumlah otomatis. Tiap Senin pagi ringkasan semua tim datang ke HP Anda.${ai ? " Member Pro AI juga mendapat saran AI tentang tim mana yang perlu dibantu." : ""} Tanpa persetujuan, tidak ada yang bisa mengintip aktivitas orang lain.` },
    { q: "Bisa mencatat rapat tim dan langsung membagi tugasnya?", a: `Bisa, dengan Catatan rapat di setiap aktivitas. Tekan "Mulai rapat" (atau mulai dari Acara yang sudah dijadwalkan), centang siapa yang hadir atau izin, lalu catat yang dibahas, diputuskan, dan tindak lanjutnya. Timer menghitung durasinya sendiri. Saat rapat ditutup, ringkasannya terkirim ke HP semua peserta, dan tindak lanjutnya bisa langsung dijadikan tugas lengkap (siapa yang mengerjakan, tenggat, checklist, bukti, ACC, tugas rutin), dimasukkan ke tugas atau tahapan yang sudah ada, atau dijadikan acara berikutnya. Cukup tulis "@andi kirim proposal Jumat", EClub yang menyusunnya.${ai ? " Member Pro AI bisa meminta AI menyusun seluruh action plan dari catatan rapat." : ""} Anggota bisa berdiskusi di catatan rapat, semua perubahan setelah rapat tercatat (siapa, kapan, bagian mana), dan rapat berikutnya otomatis menampilkan tindak lanjut rapat lalu yang belum selesai. Yang menulis catatan: pemilik, Pengelola, atau anggota Plus yang ditunjuk. Anggota lain cukup akun gratis untuk membaca dan berdiskusi.` },
    { q: "Bisa hasil kerja tim dicek atasan dulu sebelum dianggap selesai?", a: "Bisa, dengan ACC atasan. Bisa per tugas: centang \"Perlu ACC atasan\" saat membuat tugas. Bisa juga semua tugas lewat Pengaturan aktivitas, lalu tunjuk siapa atasannya (bisa berbeda per bagian, atau ikut pimpinan Aktivitas Induk). Saat anggota menekan Pekerjaan Selesai, mereka menulis catatan pengerjaan, menambah bukti, dan menjawab ada uang masuk/keluar. Semuanya masuk ke atasan sebagai satu paket \"Menunggu ACC\", dengan notifikasi di HP dan daftar \"Perlu ACC\" di halaman Hari ini. Atasan bisa mengubah catatan dulu, tekan Setujui, atau Kembalikan dengan catatan. Banyak tugas? Centang beberapa lalu ACC sekaligus. Kalau 2 hari belum dicek, atasan diingatkan lagi. Tugas baru dihitung selesai, masuk progres, dan menambah rantai 🔥 tugas rutin setelah disetujui." },
    { q: "Tim saya keluar-masuk uang saat bekerja. Bisa langsung tercatat tanpa mereka melihat saldo?", a: "Bisa. Hubungkan buku keuangan usaha atau kas bersama ke aktivitas, boleh satu buku untuk beberapa aktivitas sekaligus (mis. Head Office + Toko). Saat anggota menandai tugas selesai, muncul pertanyaan \"Ada uang masuk/keluar?\". Ia cukup pilih Tidak ada, atau isi berapa, untuk apa, dan dari kantong mana. Catatannya langsung masuk ke buku dan pemilik buku dapat notifikasi. Anggota hanya melihat nama kantong, tidak pernah saldo atau isi buku. Anda yang menentukan: wajib dijawab, ditanya saja, atau dimatikan, dan kantong mana saja yang boleh dipilih." },
    { q: "Saya harus rutin lapor ke atasan. Bisa dibuatkan laporannya?", a: "Bisa. Di aktivitas Anda, buka Progres lalu tekan \"Unduh laporan\". Pilih minggu lalu, bulan lalu, atau tanggal bebas, lalu unduh PDF atau PowerPoint berdesain rapi: ringkasan, tugas selesai & terlambat per orang dan per bagian, checklist, konsistensi tugas rutin, target, link bukti, acara, keuangan dari buku yang terhubung (pemasukan, pengeluaran, laba rugi), sampai ringkasan tim di bawah. Bisa juga diatur otomatis: tiap Senin atau tiap tanggal 1, link laporannya datang sendiri ke HP Anda. Tugas yang sudah diarsipkan tetap tersimpan dan tetap ikut dihitung." },
    { q: "Pekerjaan saya sering berulang. Apakah harus diketik ulang terus?", a: "Tidak perlu. Untuk pekerjaan harian atau mingguan (mis. posting konten, laporan tiap Senin), buat sekali sebagai tugas rutin 🔁: pilih setiap hari, hari tertentu, atau setiap bulan, lalu isi checklist-nya. Tugasnya muncul sendiri di Hari ini orang yang mengerjakan, dan riwayatnya menghitung berapa kali berturut-turut dikerjakan. Terlewat atau kurang 1 poin? Besoknya tugas itu muncul merah paling atas di Hari ini dan masih bisa diselesaikan (tercatat \"Selesai terlambat\"). Batas waktunya diatur pemilik atau Pengelola, bawaan 1 hari. Atasan langsung diberi tahu poin mana yang kurang dan bisa memilih Terima saja atau Minta lengkapi. Laporan menunjukkan jumlah tepat waktu, terlambat, dan terlewat per orang. Untuk alur yang lebih besar, simpan checklist sebuah tugas, atau seluruh isi aktivitas (bagian, tugas, dan checklist-nya), sebagai template. Lain kali cukup pilih \"Tambah dari template\", tentukan siapa yang mengerjakan dan tanggal mulainya, semua tugas langsung dibuat lengkap dengan deadline. Cocok untuk alur pesanan, event bulanan, atau kegiatan rutin komunitas." },
    { q: "Bisa tahu berapa lama tim mengerjakan tugas, atau jadi presensi jam kerja?", a: "Bisa. Saat anggota menekan tombol hijau Mulai kerjakan, timer berjalan. Mau istirahat? Tekan Jeda, lalu Lanjut kerjakan. Kalau beberapa orang mengerjakan satu tugas, timer tiap orang dihitung sendiri. Saat Pekerjaan Selesai ditekan, timer berhenti dan muncul rangkuman \"Anda mengerjakan … selama … jam … menit … detik\". Pemilik dan Pengelola melihat jam kerja & presensi harian tiap orang (jam mulai pertama, jam selesai terakhir, total kerja) di tab Progres, dan semuanya ikut di laporan PDF/PowerPoint. Timer yang lupa dimatikan dihitung maksimal 12 jam dan ditandai." },
    { q: "Tugas yang sudah selesai menumpuk. Bisa dirapikan?", a: "Bisa, otomatis. Tugas yang sudah selesai (dan sudah di-ACC bila perlu ACC), dibatalkan, atau terlewat pindah sendiri ke tab Arsip keesokan harinya. Bisa diatur jadi langsung, atau manual, di Pengaturan aktivitas. Perlu dibuka lagi? Tekan \"Ke aktif\" di Arsip. Urutan area kerja / tahapan juga bisa diatur dengan tombol ▲▼, jadi yang prioritas selalu di atas." },
    { q: "Satu tugas isinya banyak pekerjaan kecil untuk beberapa orang. Bisa dibagi?", a: "Bisa, pakai checklist bergrup. Di dalam tugas, buat judul grup (mis. Konten, Kebersihan), lalu isi poin di bawahnya (Upload Instagram, Upload TikTok, Menyapu toko). Ketuk \"Atur\" di tiap poin untuk CC ke rekan dan memberi deadline: poinnya masuk ke halaman Hari ini orang itu, ada notifikasi di HP, dan merah kalau terlambat. Begitu semua poin dicentang, muncul tombol Pekerjaan Selesai untuk menulis catatan, menambah bukti, dan mencatat uang masuk/keluar. Bisa juga disimpan jadi template atau dipakai di tugas rutin (tulis # di depan judul grup)." },
    { q: "Bisa minta bukti untuk tiap poin checklist?", a: "Bisa. Ketuk \"Atur\" di poin, lalu pilih Wajib bukti: 📷 Foto, 🎥 Video, 📄 Dokumen, 🔗 Link, 📝 Catatan, 🔢 Angka (mis. jumlah pengunjung), atau 📍 Lokasi (check-in GPS dari HP). Poin itu baru bisa dicentang setelah buktinya diisi. Foto, video, dan dokumen tersimpan di Drive EClub dan langsung bisa dibuka atasan tanpa minta akses; sebelum dihapus otomatis (7 hari setelah diarsip) ada pengingat dan tombol backup ke Drive Anda. Atasan melihat semua bukti saat ACC dan di laporan PDF/PowerPoint. Di template dan tugas rutin cukup tulis (bukti: foto) di akhir poin." },
    { q: ai ? "Bagaimana cara bayar Plus atau Pro AI?" : "Bagaimana cara bayar Plus?", a: `${payCopy(settings)}${payAuto(settings) ? "" : ` (${ai ? "Plus atau Pro AI" : "Plus"})`} Kupon tetap bisa dipakai di halaman pembayaran.` },
    { q: "Apakah data saya aman?", a: "Data tersimpan terenkripsi dan setiap akun hanya bisa mengakses datanya sendiri. Tim admin tidak membaca isi mimpi, jawaban tes, atau catatan pribadi Anda." },
    { q: "Bisakah dipakai di HP, tablet, dan laptop?", a: "Bisa. Satu akun bisa dibuka di HP, tablet, maupun laptop, dan datanya selalu sama. Di HP Android maupun iPhone (Safari atau Chrome), EClub bisa dipasang ke layar utama tanpa unduh dari Play Store atau App Store, dan EClub menunjukkan caranya langkah demi langkah sesuai HP Anda. Di laptop cukup buka eclub.co.id di browser. Pengingat datang lewat notifikasi HP." },
    { q: "Bagaimana cara kerja affiliate?", a: `Setiap member Plus${ai ? " dan Pro AI" : ""} otomatis punya link dan kode kupon pribadi. Teman yang memakai kupon hemat ${couponOff}% untuk paket Plus${ai ? " maupun Pro AI" : ""}, dan Anda mendapat ${rate}% dari setiap transaksinya. Saldo bisa dicairkan setiap kelipatan Rp100.000.` },
    { q: "Apakah EClub bisa mengisi pelatihan di kantor atau komunitas kami?", a: "Bisa. Kami menerima in-house training, workshop, undangan pembicara, dan kemitraan. Isi formulir di bagian Kolaborasi, tim kami akan menghubungi lewat WhatsApp." },
    { q: "Apakah Tes Gaya Diri dan 8 Wheel itu tes psikologi?", a: "Bukan. Keduanya alat refleksi diri untuk membantu Anda mengenali kecenderungan dan area yang perlu dikembangkan, bukan diagnosis psikologis." },
  ];

  return (
    <div className="min-h-dvh overflow-x-hidden pb-20 lg:pb-0">

      <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 lg:px-10">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted lg:flex">
            {ai && (
              <a href="#pro-ai" className="flex items-center gap-1 font-semibold text-brand hover:text-brand-deep">
                <Sparkles className="h-3.5 w-3.5 text-gold" /> Pro AI
              </a>
            )}
            <a href="#semua" className="hover:text-brand">Semua fitur</a>
            <a href="#terhubung" className="hover:text-brand">Bedanya</a>
            <a href="#hemat" className="hover:text-brand">Hemat</a>
            <a href="#keuangan" className="hover:text-brand">Keuangan</a>
            <a href="#bisnisku" className="hover:text-brand">Bisnisku</a>
            <a href="#tim" className="hover:text-brand">Aktivitas</a>
            <a href="#paket" className="hover:text-brand">Harga</a>
            <a href="#faq" className="hover:text-brand">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/artikel" className="btn text-heading hover:bg-white">Artikel</Link>
            <Link href="/masuk" className="btn hidden text-heading hover:bg-white sm:inline-flex">Masuk</Link>
            <Link href="/daftar" className="btn-primary">Daftar gratis</Link>
          </div>
        </div>
      </header>

      {/* 1. Hero: janji besar "semua dalam satu genggaman" + harga harian */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-12 pb-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-10 lg:pt-20 lg:pb-24">
        <div className="text-center lg:text-left">
          {ai ? (
            <a href="#pro-ai" className="inline-flex animate-rise items-center gap-2 rounded-full bg-gradient-to-r from-brand-deep to-brand px-3.5 py-1.5 text-xs font-semibold text-white shadow-lift transition hover:brightness-110">
              <span className="rounded-full bg-gold px-1.5 py-px text-[10px] font-bold text-heading">BARU</span> EClub Pro AI: asisten pribadi yang kenal hidup Anda <ArrowRight className="h-3.5 w-3.5 text-gold" />
            </a>
          ) : (
            <span className="inline-flex animate-rise items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-heading shadow-soft">
              <Sparkles className="h-3.5 w-3.5 text-gold" /> Personal Growth Companion<span className="hidden sm:inline"> · Find Your Path. Build Your Success.</span>
            </span>
          )}
          <h1 className="mt-6 animate-rise text-[38px] leading-[1.08] font-bold tracking-tight text-heading sm:text-[54px]">
            Semua yang Anda butuhkan untuk bertumbuh.
            <br />
            <span className="text-brand">Dalam satu genggaman.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl animate-rise text-[17px] leading-relaxed text-muted lg:mx-0">
            Mimpi, keuangan, kegiatan & tugas tim, kalender, CV, sampai kasir toko. Biasanya butuh banyak aplikasi berbayar, di EClub cukup <b className="text-heading">satu</b>, dan semuanya bekerja untuk satu hal: <b className="text-heading">Anda bertumbuh</b> sampai mimpi tercapai.
          </p>
          <div className="mt-8 flex animate-rise flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            <Link href="/daftar" className="btn-primary px-7 py-3.5 text-[15px]">
              Daftar gratis sekarang <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#semua" className="btn-ghost px-7 py-3.5 text-[15px]">
              Lihat semua isinya
            </a>
          </div>
          <p className="mt-4 animate-rise text-sm text-muted">
            <b className="text-success">Gratis selamanya</b> untuk fitur dasar, tampilannya simpel & mudah, tanpa kartu kredit.
            {dayPrice > 0 && (
              <>
                {" "}Mau semua fitur? Cukup <b className="text-brand">{rupiah(dayPrice)}/hari</b>{dayNote}{dayPrice < PARKIR_MOTOR ? ", lebih murah dari bayar parkir." : "."}
              </>
            )}
          </p>
          <ul className="mt-5 flex animate-rise flex-wrap justify-center gap-x-5 gap-y-1.5 text-xs text-muted lg:justify-start">
            {[`${featureCount}+ fitur dalam 1 aplikasi`, ...(trialCfg.enabled ? [`Member aktif bisa coba Plus ${trialCfg.days} hari gratis`] : []), "Bisa di HP, tablet & laptop", "Avatar Teman Tumbuh yang bikin semangat", ...(ai ? ["Pro AI: catat cukup lewat WhatsApp"] : [])].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-success" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <PhoneMockup ai={ai} />
      </section>

      {/* Untuk siapa: bukan hanya pengusaha */}
      <section id="untuk-siapa" className="border-y border-line bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-5 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Bukan hanya untuk pengusaha</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Siapa pun Anda, masa depan dibangun dari diri sendiri.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">EClub adalah pendamping bertumbuh (personal growth). Mahasiswa, karyawan, ibu rumah tangga, pengurus pengajian, sampai pemilik usaha memakai aplikasi yang sama, dengan cara masing-masing.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { e: "🎓", t: "Mahasiswa & pelajar", d: "Aktivitas kuliah per mata kuliah, tugas kelompok yang tidak lupa, atur uang saku, dan CV dari organisasi & kepanitiaan." },
              { e: "💼", t: "Karyawan & profesional", d: "Rencana harian yang terarah, tabungan mimpi (rumah, umroh, nikah), kekayaan bersih, laporan kerja ke atasan sekali klik, plus CV & Tes Gaya Diri untuk naik karier." },
              { e: "🏠", t: "Ibu rumah tangga & keluarga", d: "Keuangan keluarga bersama pasangan, tagihan & cicilan dengan pengingat, kebiasaan baik, dan jurnal syukur." },
              { e: "🕌", t: "Pengurus pengajian & komunitas", d: "Kas & infaq jamaah tercatat rapi, agenda kajian dengan undangan & pengingat HP, dan pembagian tugas pengurus." },
              { e: "🧑‍💻", t: "Freelancer", d: "Keuangan per project, pembayaran klien, jadwal sinkron Google Calendar, lalu laba dibagi ke tabungan mimpi." },
              { e: "🏪", t: "Pemilik usaha", d: "Kasir, stok, pelanggan, etalase online, dan laporan laba. Uang pribadi dan usaha tidak tercampur lagi." },
            ].map((p) => (
              <div key={p.t} className="rounded-2xl border border-line bg-paper p-5">
                <span className="text-3xl">{p.e}</span>
                <h3 className="mt-2 font-bold text-heading">{p.t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Masalah: terlalu banyak aplikasi terpisah */}
      <section id="masalah" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Coba jujur sebentar</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Ada berapa aplikasi di HP Anda hanya untuk mengatur hidup sehari-hari?</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">Satu untuk catat uang. Satu untuk to-do. Satu untuk kalender dan pengingat kajian. Satu untuk tugas kuliah atau kantor. Satu lagi untuk bikin CV, belajar, kasir, stok... Masing-masing minta diisi, minta login, dan banyak yang minta bayar.</p>
        </div>
        <div className="mx-auto mt-10 flex max-w-4xl flex-wrap justify-center gap-2.5">
          {["📒 Catatan keuangan", "✅ To-do & tugas tim", "📅 Kalender", "🧾 Aplikasi kasir", "📦 Buku stok", "🛍️ Katalog online", "📄 Pembuat CV", "🎯 Planner target", "🔁 Habit tracker", "🎓 Kelas online", "💳 Kartu member", ...(ai ? ["🤖 Asisten AI"] : [])].map((t) => (
            <span key={t} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-heading shadow-soft">{t}</span>
          ))}
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { e: "💸", t: "Langganan di mana-mana", d: "Tiap aplikasi ditagih sendiri. Kecil-kecil, tapi kalau dijumlah bikin kaget." },
            { e: "🔁", t: "Catat dua kali", d: "Jualan di kasir, lalu dicatat lagi di buku keuangan. Datanya tidak nyambung." },
            { e: "😮‍💨", t: "Capek pindah-pindah", d: "Terlalu banyak yang harus dibuka, akhirnya semua ditinggal setelah seminggu." },
            { e: "🧭", t: "Lupa tujuan awal", d: "Sibuk tiap hari, tapi tidak terasa makin dekat ke mimpi. Spark pelan-pelan padam." },
          ].map((p) => (
            <div key={p.t} className="card p-5">
              <span className="text-2xl">{p.e}</span>
              <h3 className="mt-2 font-bold text-heading">{p.t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{p.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. WOW: semuanya jadi satu */}
      <section id="semua" className="relative mt-20 scroll-mt-20 overflow-hidden bg-gradient-to-br from-brand-deep via-brand to-brand-deep py-20 text-white lg:mt-28 lg:py-28">
        <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-gold ring-1 ring-white/15">
              <Sparkles className="h-3.5 w-3.5" /> Di EClub, semuanya jadi satu
            </p>
            <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              {featureCount}+ fitur. <span className="text-gold">1 aplikasi.</span> 1 akun.
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-white/80">Hapus aplikasi yang tidak perlu. Semua yang Anda butuhkan untuk mengatur mimpi, uang, pekerjaan, dan usaha sudah ada di sini.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {aio.map((g) => (
              <div key={g.title} className={`rounded-3xl bg-white p-5 text-ink shadow-lift sm:p-6 ${g.items.length > 7 ? "lg:row-span-2" : ""}`}>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">{g.emoji}</span>
                  <div>
                    <h3 className="font-bold text-heading">{g.title}</h3>
                    <p className="text-xs text-muted">Pengganti: {g.replaces}</p>
                  </div>
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  {g.items.map((it) => (
                    <li key={it.name} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span className="flex-1">{it.name}</span>
                      {it.tier && it.tier !== "Gratis" && (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${it.tier === "Pro AI" ? "bg-gradient-to-r from-brand-deep to-brand text-gold" : "bg-brand/10 text-brand"}`}>{it.tier}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-white/70">Tanpa label = bisa dipakai gratis (dengan batas wajar). Label Plus{ai ? " / Pro AI" : ""} = terbuka penuh di paket tersebut.</p>

          <details className="group mt-8 overflow-hidden rounded-3xl bg-white text-ink">
            <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 font-semibold text-heading">
              Lihat penjelasan tiap fitur
              <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" />
            </summary>
            <div id="fitur" className="space-y-10 border-t border-line px-6 py-8">
              {(ai ? [...FEATURE_GROUPS, AI_GROUP] : FEATURE_GROUPS).map((g) => ({ ...g, items: g.items.map((i) => (i.title === "Bukti sekali tekan" && !driveFree ? { ...i, plan: "Plus" as const } : i)) })).map((g, gi) => (
                <div key={g.step}>
                  <p className="text-xs font-bold tracking-widest text-gold uppercase">
                    {gi + 1} · {g.step}
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {g.items.map(({ icon: Icon, title, desc, plan }) => (
                      <div key={title} className="rounded-2xl border border-line bg-paper p-5">
                        <div className="flex items-center justify-between">
                          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-brand text-white">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${plan === "Pro AI" ? "bg-gradient-to-r from-brand-deep to-brand text-gold" : plan === "Plus" ? "bg-brand text-white" : "bg-gold-soft text-brand"}`}>{plan === "Plus" && ai ? "Plus & Pro AI" : plan}</span>
                        </div>
                        <h3 className="mt-4 font-bold text-heading">{title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted">{desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </details>

          <div className="mt-10 text-center">
            <Link href="/daftar" className="btn-gold px-8 py-3.5 text-[15px]">
              Mau semuanya? Daftar gratis <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Pembeda utama: semuanya terhubung ke mimpi */}
      <section id="terhubung" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Yang membuat EClub berbeda</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Aplikasi lain hanya mencatat. EClub membuat Anda bertumbuh.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            Banyak orang stuck bukan karena kurang aplikasi atau modal, tetapi karena kehilangan <b className="text-heading">spark</b>: arah dan cita-cita. Karena itu EClub tidak dimulai dari alat, tetapi dari Anda.
          </p>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-3">
          {[
            ["Dimulai dari diri Anda", "Mimpi, nilai hidup, dan gaya diri dulu. Baru alatnya mengikuti."],
            ["Semua untuk satu mimpi", "Uang yang ditabung dan tugas yang selesai terlihat mendekatkan Anda ke mimpi."],
            ["Ada jalur tumbuhnya", "Cek Posisi, kelas berjenjang, dan Rapor Mingguan menunjukkan langkah berikutnya."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-gold/40 bg-gold-soft/40 p-4 text-center">
              <p className="font-bold text-heading">{t}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-12 text-center text-sm font-semibold text-heading">Contoh: satu mimpi, semua fitur bekerja untuknya</p>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {CHAIN.map((c, i) => (
            <li key={c.title} className="relative rounded-2xl border border-line bg-white p-5 shadow-soft">
              <span className="absolute top-4 right-4 text-xs font-bold text-gold">{i + 1}</span>
              <span className={`grid h-11 w-11 place-items-center rounded-2xl ${i === 0 ? "bg-brand text-white" : "bg-gold-soft text-brand"}`}>
                <c.icon className="h-5 w-5" />
              </span>
              <p className="mt-4 font-bold text-heading">{c.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{c.desc}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-center text-sm text-muted">
          <Repeat className="mr-1 inline h-4 w-4 text-gold" /> Dan kembali lagi: tabungan, aksi, dan tugas yang selesai menggerakkan progres mimpi Anda.
        </p>
      </section>

      {/* Teman Tumbuh + Peta Perjalanan (13 Des 2026): bertumbuh terasa seperti main game. */}
      <section id="teman-tumbuh" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Baru · Bertumbuh rasanya seperti main game</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Kenalkan Teman Tumbuh: avatar yang ikut bahagia setiap Anda melangkah.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            Konsisten itu berat kalau sendirian. Di EClub, setiap laporan harian Anda jadi <b className="text-heading">makanan</b> untuk avatar Anda. Pagi dia ceria, kenyang kalau Anda melapor, dan lesu kalau seharian dilupakan. Mimpi Anda berubah jadi <b className="text-heading">peta bergambar</b>, dan avatar berjalan di jalurnya bersama Anda.
          </p>
        </div>
        <div className="mt-12 grid items-center gap-8 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-3xl bg-gradient-to-b from-[#FFF4DD] to-[#F7DDBA] p-6 shadow-soft">
            <div className="grid grid-cols-3 gap-2 text-center">
              {(
                [
                  ["ceria", "Pagi: ceria", "P"],
                  ["girang", "Sudah lapor: kenyang!", "L"],
                  ["lesu", "Malam tanpa laporan: lesu", "P"],
                ] as const
              ).map(([m, t, g]) => (
                <div key={m} className="flex flex-col items-center">
                  <TemanTumbuh a={{ ...defaultAvatar(g), name: "Tumbu" }} mood={m} size={104} />
                  <p className="mt-1 text-xs font-semibold text-heading">{t}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-4 gap-2 text-center">
              {[["🍚", "Rencana"], ["🥗", "Kebiasaan"], ["🍎", "Syukur"], ["🥛", "Lapor uang"]].map(([e, t], i) => (
                <span key={t} className={`rounded-2xl py-2 text-[11px] font-semibold ${i < 3 ? "bg-gold text-white" : "bg-white/70 text-muted"}`}>
                  <span className="block text-xl">{e}</span>
                  {t}
                </span>
              ))}
            </div>
            <p className="mt-3 text-center text-xs font-semibold text-heading">4 makanan harian · makin lengkap, makin bahagia</p>
          </div>
          <div className="space-y-3">
            {[
              { e: "🗺️", t: "Mimpi jadi peta perjalanan", d: "Setiap langkah mimpi = satu titik di peta. Selesaikan langkahnya, avatar Anda ikut maju sampai ke tujuan.", plan: "Gratis" },
              { e: "🧭", t: "Wilayah Spark sampai Spread Up", d: "Avatar berdiri di wilayah hasil Cek Posisi Anda. Wilayah berikutnya terbuka seiring Anda bertumbuh.", plan: "Gratis" },
              { e: "🎉", t: "Avatar lahir setelah 5 langkah", d: "Selesaikan setup awal, lalu saksikan Teman Tumbuh Anda bangun dan siap menemani setiap hari.", plan: "Gratis" },
              { e: "🤸", t: "Avatar hidup & bisa digerakkan", d: "Teman Tumbuh bergerak sendiri sesuai suasana hatinya. Tekan tombol untuk lompat, putar, dan goyang. Ketuk avatar untuk membalik ke Kartu Karakter Anda. Plus: salto, joget, dan terbang.", plan: "Gratis + Plus" },
              { e: "🎯", t: "Misi harian, poin & level", d: "3 misi kecil setiap hari. Ambil poinnya, buka peti hadiah, naik level dari Tunas sampai Pohon Berbuah. Api semangat dijaga perisai.", plan: "Gratis" },
              { e: "🎂", t: "Hadiah ulang tahun", d: "Di hari ulang tahun Anda: ucapan lewat WhatsApp, topi pesta untuk avatar, dan kode diskon tambahan untuk paket tahunan.", plan: "Gratis" },
              { e: "🌅", t: "Layar Mulai Hari", d: "Setiap pagi Teman Tumbuh menyapa dengan tema hari itu, misi hari ini, dan hadiah kejutan poin.", plan: "Plus" },
              { e: "🏅", t: "Lencana, Kartu Pekan Ini & Papan Juara", d: "13 lencana prestasi, ringkasan 7 hari yang bisa dibagikan ke WhatsApp, dan papan juara mingguan untuk yang mau ikut.", plan: "Gratis" },
              { e: "🛍️", t: "Toko Avatar & koleksi", d: "Tukar poin dengan peci, mahkota, piala, dan edisi terbatas bernomor. Lengkapi album untuk bonus, dan hadiahkan barang ke teman lewat username. Semua bisa mencoba & menerima hadiah; belanja & mengirim khusus Plus.", plan: "Plus" },
              { e: "🤲", t: "Kartu emas Jumat berkah", d: "Setiap Jumat, ajak satu teman tumbuh bersama lewat WhatsApp. Member Plus mendapat komisi dari teman yang upgrade.", plan: "Gratis + Plus" },
              { e: "👶", t: "Tumbuh dari bayi sampai sesepuh", d: "12 tahap tumbuh: bayi, batita, anak sekolah, remaja, dewasa, sampai sesepuh bijak. Naik tahap butuh konsisten DAN kemajuan mimpi, jadi perjalanannya bisa bertahun-tahun.", plan: "Gratis" },
              { e: "🪙", t: "Pasar Koleksi antar member", d: "Jual barang koleksi ke member lain dengan poin. Penjual menerima 90%. Poin tidak bisa dibeli dengan uang, jadi semuanya hasil konsisten. Semua bisa melihat; jual-beli khusus Plus.", plan: "Plus" },
              { e: "🌾", t: "Musim tiap 3 bulan", d: "Musim Tanam, Tumbuh, Berbunga, dan Panen. Capai 3 target musim untuk hadiah poin. Jalur biasa untuk semua, jalur emas tambahan untuk Plus.", plan: "Gratis + Plus" },
              { e: "🎯", t: "Tantangan Tahunan", d: "Pilih satu mimpi dan tantang diri: 1, 3, atau 5 tahun. Lihat tahun ke berapa Anda sekarang dan apakah mimpinya tertinggal dari waktu.", plan: "Gratis" },
              { e: "🎨", t: "Dandani pakai poin", d: "Mulai dari pilih laki-laki atau perempuan. Gaya rambut, hijab, warna kulit, dan baju dibuka dengan poin dari laporan harian. Plus: seluruh peta terbuka.", plan: "Gratis + Plus" },
            ].map((f) => (
              <div key={f.t} className="card flex gap-4 p-4">
                <span className="text-2xl">{f.e}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-heading">{f.t}</h3>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${f.plan === "Plus" ? "bg-gold-soft text-brand" : "bg-success/10 text-success"}`}>{f.plan}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{f.d}</p>
                </div>
              </div>
            ))}
            <Link href="/daftar" className="btn-primary w-full py-3.5 text-[15px]">
              Daftar gratis & bangunkan avatar Anda <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Jangkar harga: dibanding langganan terpisah & bayar parkir */}
      <section id="hemat" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Sekarang soal harga</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Mulai gratis. Mau semuanya? {dayPrice > 0 && dayPrice < PARKIR_MOTOR ? "Lebih murah dari bayar parkir." : "Harganya masuk akal."}</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">Tidak perlu memutuskan sekarang. Pakai gratis dulu sampai terasa manfaatnya, lalu buka semuanya saat Anda siap.</p>
        </div>
        <div className="mt-10 grid items-center gap-6 rounded-3xl border-2 border-success/30 bg-success/5 p-6 sm:p-8 lg:grid-cols-[auto_1fr_auto]">
          <div className="text-center lg:text-left">
            <p className="text-xs font-bold tracking-widest text-success uppercase">Langkah 1 · EClub Free</p>
            <p className="mt-1 text-5xl font-bold text-heading">Rp0</p>
            <p className="text-sm text-muted">selamanya, tanpa kartu kredit</p>
          </div>
          <ul className="grid gap-2 text-sm text-ink sm:grid-cols-2">
            {["Tampilan simpel, mudah untuk pemula", "Dream Planner & Cek Posisi", "Hari ini: rencana, kebiasaan & syukur", "Catat keuangan cukup diketik", "Kartu Member + harga khusus member", "Aktivitas sendiri + ikut aktivitas & acara yang mengundang Anda", "Kelas gratis & komunitas"].map((t) => (
              <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t}</li>
            ))}
            {trialCfg.enabled && (
              <li className="flex gap-2 font-semibold text-heading sm:col-span-2">🎁 Rajin dipakai? Anda akan ditawari coba Plus {trialCfg.days} hari, gratis.</li>
            )}
          </ul>
          <Link href="/daftar" className="btn-primary px-7 py-3.5">Daftar gratis <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <p className="mt-12 text-center text-xs font-bold tracking-widest text-gold uppercase">Langkah 2 · Saat siap membuka semuanya</p>
        <div className="mt-4 grid items-stretch gap-5 lg:grid-cols-2">
          <div className="card p-6 sm:p-7">
            <p className="text-sm font-bold text-heading">Kalau langganan terpisah</p>
            <ul className="mt-4 divide-y divide-line text-sm">
              {[
                ["✅ Aplikasi tugas & kegiatan tim", "± US$5–10/orang/bulan"],
                ["📒 Catatan keuangan premium", "berbayar terpisah"],
                ["📄 Pembuat CV", "berbayar terpisah"],
                ["📅 Kalender, habit, planner", "aplikasi lain lagi"],
                ["🧾 Aplikasi kasir & stok (usaha)", "± Rp100rb–300rb/bulan"],
                ["🛍️ Katalog / toko online", "berbayar terpisah"],
              ].map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-ink">{k}</span>
                  <span className="text-right font-semibold text-muted line-through decoration-brand/50">{v}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-2xl bg-paper p-3 text-sm text-heading">Untuk usaha kecil, aplikasi tugas tim + kasir saja sudah bisa <b>lebih dari Rp180.000 per bulan</b>. Itu pun datanya tidak saling nyambung, dan belum ada yang membantu Anda bertumbuh.</p>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">Kisaran harga paket dasar aplikasi sejenis dari sumber publik (Des 2026). Harga tiap aplikasi bisa berbeda.</p>
          </div>
          <div className="relative flex flex-col overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-lift sm:p-8">
            <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-gold/30 blur-3xl" />
            <p className="flex items-center gap-1.5 text-sm font-bold text-gold"><Crown className="h-4 w-4" /> EClub Plus · semua fitur di atas</p>
            {dayPrice > 0 ? (
              <>
                <p className="mt-4 text-5xl font-bold sm:text-6xl">{rupiah(dayPrice)}</p>
                <p className="mt-1 text-lg text-white/80">per hari, dengan paket tahunan</p>
                <p className="mt-1 text-sm text-white/60">{rupiah(yearly)} per tahun{promo ? <> <s>{rupiah(listYearly)}</s></> : ""} · setara {rupiah(Math.round(yearly / 12 / 100) * 100)}/bulan{dayNote}</p>
              </>
            ) : (
              <p className="mt-4 text-2xl font-bold">Harga spesial paket tahunan</p>
            )}
            {dayPrice > 0 && dayPrice < PARKIR_MOTOR && (
              <div className="mt-6 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
                  <p className="text-3xl">🛵</p>
                  <p className="mt-1 text-xs text-white/70">Parkir motor, sekali</p>
                  <p className="text-lg font-bold">± {rupiah(PARKIR_MOTOR)}</p>
                </div>
                <div className="rounded-2xl bg-gold p-4 text-brand-deep">
                  <p className="text-3xl">📱</p>
                  <p className="mt-1 text-xs font-semibold">EClub Plus, sehari penuh</p>
                  <p className="text-lg font-bold">{rupiah(dayPrice)}</p>
                </div>
              </div>
            )}
            <ul className="mt-6 space-y-2 text-sm text-white/90">
              {["Satu tagihan untuk semuanya", "Anggota tim, pasangan & staf cukup akun gratis", "Data tersambung, tidak perlu catat dua kali", "Mulai gratis dulu, upgrade saat terasa manfaatnya"].map((t) => (
                <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {t}</li>
              ))}
            </ul>
            <div className="mt-auto flex flex-col gap-2 pt-6 sm:flex-row">
              <Link href="/daftar?next=/beli/plus" className="btn-gold flex-1 py-3.5">Ambil Plus Tahunan <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/daftar" className="btn flex-1 py-3.5 text-white ring-1 ring-white/30 hover:bg-white/10">Coba gratis dulu</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Pro AI: brosur keanggotaan ketiga (tampil bila AI menyala) */}
      {ai && (
        <section id="pro-ai" className="relative mt-20 scroll-mt-20 overflow-hidden bg-gradient-to-br from-brand-deep via-brand-deep to-brand py-20 text-white lg:mt-28 lg:py-28">
          <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-brand-soft/40 blur-3xl" />
          <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
            <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-gold ring-1 ring-white/15">
                  <Sparkles className="h-3.5 w-3.5" /> Fitur unggulan baru · EClub Pro AI
                </p>
                <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                  Cukup cerita.
                  <br />
                  <span className="text-gold">AI yang merapikan hidup Anda.</span>
                </h2>
                <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/80">
                  Asisten pribadi yang sudah kenal mimpi, posisi SEF, Gaya Diri, rencana, dan keuangan Anda. Ceritakan hari Anda, ketik atau bicara, lalu rencana, catatan uang, kebiasaan, dan syukur tersusun sendiri. Anda tinggal setuju.
                </p>
                <p className="mt-4 max-w-xl rounded-2xl bg-white/10 px-4 py-3 text-sm text-white/90 ring-1 ring-white/15">
                  <b className="text-gold">Keanggotaan tersendiri.</b> Pro AI sudah berisi <b>semua fitur Plus</b>, jadi tidak perlu membeli Plus terpisah.
                </p>
              </div>
              <div className="rounded-3xl bg-white p-5 text-ink shadow-lift sm:p-6">
                <div className="flex items-center gap-2 border-b border-line pb-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-gold text-heading">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-heading">Asisten Pro AI</p>
                    <p className="text-[11px] text-muted">Teman cerita · pencatat · coach</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2.5 text-sm">
                  <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-brand px-3 py-2 text-white">Tadi ketemu klien, besok kirim proposal. Makan siang 30rb pakai OVO. Capek tapi senang 😅</p>
                  <p className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-paper px-3 py-2">Keren, satu langkah lebih dekat ke mimpi buka cabang! Istirahat yang cukup ya. Ini yang saya siapkan, tinggal setujui:</p>
                  <div className="space-y-1.5">
                    {[
                      ["📌", "Kirim proposal ke klien", "Hari ini · besok"],
                      ["💸", "Makan siang Rp30.000", "Keuangan · OVO"],
                      ["🙏", "Bersyukur bisa bertemu klien baru", "Jurnal syukur"],
                    ].map(([e, t, where]) => (
                      <div key={t} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
                        <span>{e}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold text-heading">{t}</span>
                          <span className="block text-[11px] text-muted">{where}</span>
                        </span>
                        <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-bold text-success">Setuju</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-14 grid grid-cols-2 gap-3 lg:grid-cols-5">
              {PRO_PERKS.map((p) => (
                <div key={p.title} className="rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
                  <span className="text-2xl">{p.emoji}</span>
                  <p className="mt-2 font-bold">{p.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-white/70">{p.desc}</p>
                </div>
              ))}
            </div>

            <div id="asisten-wa" className="mt-12 grid scroll-mt-20 items-center gap-8 rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 lg:grid-cols-2 lg:p-10">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-3 py-1 text-xs font-bold text-white">
                  <MessageCircle className="h-3.5 w-3.5" /> Asisten WhatsApp
                </p>
                <h3 className="mt-4 text-2xl font-bold leading-tight sm:text-3xl">
                  Tidak sempat buka aplikasi?
                  <br />
                  <span className="text-gold">Cukup balas WhatsApp.</span>
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/80">
                  Setiap pagi jam {waHour} EClub mengirim daftar kerja hari ini, acara, kebiasaan, dan yang terlewat. Balas seperti chat biasa, semuanya langsung tercatat di aplikasi.
                </p>
                <ul className="mt-5 space-y-2 text-sm text-white/90">
                  {[
                    ["catat jualan 350rb, bensin 20rb", "masuk ke Keuangan"],
                    ["rencana: telepon supplier", "masuk ke Hari ini"],
                    ["selesai 1", "rencana nomor 1 dicentang"],
                    ["syukur: anak sehat", "masuk ke Jurnal Syukur"],
                  ].map(([cmd, where]) => (
                    <li key={cmd} className="flex flex-wrap items-center gap-2">
                      <code className="rounded-lg bg-white/10 px-2 py-0.5 text-[13px] text-white">{cmd}</code>
                      <span className="text-white/60">→ {where}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mx-auto w-full max-w-sm overflow-hidden rounded-3xl bg-[#ECE5DD] text-[13px] text-ink shadow-lift">
                <div className="flex items-center gap-2 bg-[#075E54] px-4 py-3 text-white">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-xs font-bold text-brand">EC</span>
                  <span>
                    <span className="block text-sm font-bold">EClub</span>
                    <span className="block text-[11px] text-white/70">online</span>
                  </span>
                </div>
                <div className="space-y-2 p-3">
                  <div className="max-w-[90%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">
                    <p>Selamat pagi, Rina ☀️</p>
                    <p className="mt-1.5 font-bold">📝 Hari ini</p>
                    <p>1. Posting promo keripik</p>
                    <p>2. Kirim proposal ke klien</p>
                    <p className="mt-1.5 font-bold">⚠️ Terlewat</p>
                    <p>3. Bayar listrik toko</p>
                    <p className="mt-1.5 font-bold">🔁 Kebiasaan</p>
                    <p>🌙 Tahajud · 📖 Baca 10 halaman</p>
                    <p className="mt-1 text-right text-[10px] text-muted">{waHour}</p>
                  </div>
                  <div className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#DCF8C6] px-3 py-2 shadow-sm">
                    selesai 1
                    <p className="text-right text-[10px] text-muted">09.12 ✓✓</p>
                  </div>
                  <div className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">✅ Posting promo keripik selesai. Mantap, 1 langkah lebih dekat ke mimpi!</div>
                  <div className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#DCF8C6] px-3 py-2 shadow-sm">
                    catat jualan 350rb, bensin 20rb
                    <p className="text-right text-[10px] text-muted">12.40 ✓✓</p>
                  </div>
                  <div className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">✍️ 2 catatan tersimpan: pemasukan Rp350.000 dan bensin Rp20.000.</div>
                </div>
              </div>
            </div>

            <div className="mt-12 rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 lg:p-8">
              <p className="text-center text-xs font-bold tracking-widest text-gold uppercase">Bukan chatbot terpisah. Semua tersambung.</p>
              <p className="mx-auto mt-2 max-w-2xl text-center text-[15px] text-white/80">Apa pun yang Anda ceritakan langsung masuk ke fitur EClub yang sudah Anda pakai, dan AI membaca data itu untuk memberi saran berikutnya.</p>
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {PRO_FLOW.map((f) => (
                  <div key={f.title} className="rounded-2xl bg-white p-3 text-center text-ink">
                    <span className="text-xl">{f.emoji}</span>
                    <p className="mt-1 text-sm font-bold text-heading">{f.title}</p>
                    <p className="text-[11px] text-muted">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 flex flex-col items-center gap-3 text-center">
              <p className="text-white/80">
                Mulai <b className="text-2xl text-white">{rupiah(proM)}</b>/bulan{promo ? <> <s className="text-white/50">{rupiah(proListM)}</s></> : ""}, atau {rupiah(proY)} per tahun{promo ? " dengan kupon" : ""}.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href="/daftar?next=/beli/pro" className="btn-gold px-7 py-3.5 text-[15px]">
                  Pilih Pro AI <ArrowRight className="h-4 w-4" />
                </Link>
                <a href="#paket" className="btn px-7 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">Bandingkan 3 paket</a>
              </div>
              <p className="max-w-xl text-xs text-white/55">Data Anda aman dan tidak dipakai untuk melatih AI.</p>
            </div>
          </div>
        </section>
      )}

      {/* Asisten harian: sorotan dari Admin > Paket */}
      <section id="harian" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Fitur unggulan</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Asisten pribadi yang menemani setiap hari</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">Mimpi tidak tercapai dalam sehari, tetapi dibangun dari kebiasaan kecil setiap hari. Cukup 3 menit: keuangan, rencana aksi, dan syukur.</p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((h) => (
            <div key={h.title} className="card flex flex-col p-6">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold-soft text-2xl">{h.emoji}</span>
              <h3 className="mt-4 text-lg font-bold text-heading">{h.title}</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{h.desc}</p>
            </div>
          ))}
        </div>

      </section>

      {/* Bikin betah: konsisten ramah, sambutan kembali, pengingat, komunitas */}
      <section id="betah" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Dibuat supaya Anda betah</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Rajin tanpa rasa bersalah. Bolong sehari? Tidak apa-apa.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">Kebanyakan aplikasi membuat Anda merasa gagal saat lupa sehari. EClub justru menyambut Anda kembali, supaya membuka aplikasi terasa ringan setiap hari.</p>
        </div>
        <div className="mt-12 grid items-start gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-3">
            <div className="card p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-bold text-heading">Konsisten minggu ini · 4/{WEEK_TARGET}</p>
                <span className="rounded-full bg-gold-soft px-2.5 py-1 text-xs font-semibold text-heading">🔥 18 hari konsisten</span>
              </div>
              <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] text-muted">
                {[["Sen", "ok"], ["Sel", "ok"], ["Rab", "libur"], ["Kam", "ok"], ["Jum", "ok"], ["Sab", "today"], ["Min", "next"]].map(([d, st]) => (
                  <div key={d}>
                    <span className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-bold ${st === "ok" ? "bg-success text-white" : st === "libur" ? "bg-gold-soft text-brand" : st === "today" ? "border-2 border-dashed border-brand text-brand" : "bg-paper text-line"}`}>
                      {st === "ok" ? "✓" : st === "libur" ? "☕" : "·"}
                    </span>
                    <span className="mt-1 block">{d}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">☕ Rabu memakai jatah libur, rangkaian tidak putus. Sisa {WEEK_LIBUR - 1} jatah libur minggu ini.</p>
            </div>
            <div className="rounded-2xl bg-brand p-5 text-white shadow-soft">
              <p className="text-lg font-bold">Selamat datang lagi, Rina 👋</p>
              <p className="mt-1 text-sm text-white/85">Tidak perlu mengejar yang tertinggal. Semua catatan masih tersimpan rapi. Hari ini cukup mulai dari <b className="text-gold">1 hal kecil</b>:</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-[12px] font-semibold">
                {["✅ Centang 1 kebiasaan", "🙏 Tulis 1 syukur", "💸 Catat 1 transaksi"].map((t) => (
                  <span key={t} className="rounded-xl bg-white/10 px-2.5 py-2">{t}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { e: "🧭", t: "Tidak bingung sejak hari pertama", d: "Tur sambutan Salsa mengantar Anda keliling menu. Bingung nanti? Buka Pusat Informasi atau tanya Salsa, dan admin siap lewat WhatsApp.", plan: "Gratis" },
              { e: "🎯", t: `Cukup ${WEEK_TARGET} dari 7 hari`, d: `Target mingguan yang masuk akal, dengan ${WEEK_LIBUR} jatah libur. Bolos sehari tidak menghapus usaha Anda.`, plan: "Gratis" },
              { e: "🤗", t: "Disambut, bukan dimarahi", d: "Pergi 3 hari atau lebih? Tugas lama dirapikan, tidak ada tumpukan merah. Mulai lagi dari 1 hal kecil.", plan: "Gratis" },
              { e: "🔔", t: "Pengingat yang ramah", d: "Notifikasi pagi untuk rencana, malam untuk lapor keuangan & syukur. Bahasanya menyemangati.", plan: "Gratis" },
              { e: "📊", t: "Rapor Mingguan", d: "Tiap Minggu lihat mimpi mana yang paling maju dan apa yang perlu diperbaiki.", plan: "Gratis" },
              ...(ai ? [{ e: "📲", t: "Isi lewat WhatsApp", d: `Daftar kerja dikirim tiap pagi jam ${waHour}. Cukup balas "selesai 1" atau "catat bensin 20rb".`, plan: "Pro AI" }] : []),
              ...(communityUrl ? [{ e: "🤝", t: "Komunitas EClub Bertumbuh", d: "Grup WhatsApp untuk saling menyemangati, berbagi progres, dan ikut tantangan kecil bersama.", plan: "Gratis" }] : []),
            ].map((f) => (
              <div key={f.t} className="card p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-2xl">{f.e}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${f.plan === "Pro AI" ? "bg-brand text-white" : "bg-success/10 text-success"}`}>{f.plan}</span>
                </div>
                <h3 className="mt-2 font-bold text-heading">{f.t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{f.d}</p>
              </div>
            ))}
            {communityUrl && (
              <a href={communityUrl} target="_blank" rel="noopener noreferrer" className="btn flex items-center justify-center gap-2 bg-[#25D366] py-3.5 text-[15px] font-semibold text-white hover:brightness-95 sm:col-span-2">
                <Users className="h-4 w-4" /> Gabung Komunitas WhatsApp (gratis)
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Keuangan lengkap */}
      <section id="keuangan" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Baru · Keuangan lengkap</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Semua uang Anda jelas tempat dan tujuannya</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            Pribadi, usaha, keluarga, sampai uang titipan orang lain, dicatat terpisah tanpa ribet. Lalu lihat gambaran utuhnya: berapa kekayaan bersih Anda dan seberapa dekat dengan mimpi.
          </p>
        </div>

        <div className="mt-12 grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Users, t: "Buku usaha & keluarga", d: "Tiap usaha punya bukunya sendiri. Kelola keuangan rumah tangga bersama pasangan, atau ajak staf ikut mencatat.", plan: "Gratis + Plus" },
              { icon: HandHeart, t: "Kas bersama & titipan", d: "Kas kantor, kas RT, arisan, iuran, infaq jamaah. Bisa dicatat beberapa pengurus, tidak ikut dihitung sebagai uang Anda.", plan: "Plus" },
              { icon: HandCoins, t: "Uang usaha & pribadi tidak tercampur", d: "Bayar keperluan usaha pakai uang pribadi (talangan), atau uang jualan masuk ke rekening pribadi? Laporan usaha tetap jujur, lalu tinggal kembalikan atau setor ke usaha.", plan: "Gratis" },
              { icon: Receipt, t: "Tagihan & piutang", d: "Cicilan, kartu kredit, paylater, dan uang yang dipinjam teman. EClub mengingatkan sebelum jatuh tempo.", plan: "Gratis + Plus" },
              { icon: Landmark, t: "Kekayaan bersih", d: "Emas, deposito, saham, reksa dana, kripto, kendaraan, dikurangi utang. Satu angka yang jujur tentang posisi Anda.", plan: "Plus" },
              { icon: FileSpreadsheet, t: "Laporan keuangan", d: "Arus kas, laba rugi, dan neraca tersusun otomatis dari catatan harian. Unduh Excel atau PDF untuk bank dan mitra.", plan: "Plus" },
              { icon: FolderKanban, t: "Uang dari tugas tim", d: "Satu buku keuangan untuk beberapa aktivitas, mis. kantor pusat + toko. Saat tugas selesai, tim mengisi uang masuk/keluar dan langsung masuk ke buku, tanpa bisa melihat saldo.", plan: moneyFree ? "Gratis" : "Plus" },
              { icon: Briefcase, t: "Keuangan project", d: "Catat nilai project, biaya, dan pembayaran klien. Saat lunas, bagi labanya langsung ke tabungan mimpi.", plan: "Plus" },
              { icon: PiggyBank, t: "Tabungan mimpi", d: "Sisihkan saldo untuk mimpi tertentu. Kalau terpakai untuk hal lain, EClub bertanya dulu supaya mimpi tidak tergerus.", plan: "Gratis" },
              { icon: CloudUpload, t: "Nota tidak hilang lagi", d: "Foto nota atau bukti transfer langsung tersimpan, linknya menempel di catatan. Pengelola buku tinggal klik untuk mengecek, tanpa minta akses.", plan: driveFree ? "Gratis" : "Plus" },
            ].map(({ icon: Icon, t, d, plan }) => (
              <div key={t} className="card flex flex-col p-4 sm:p-5">
                <div className="flex items-center gap-3 sm:justify-between">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand sm:h-11 sm:w-11">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="flex-1 font-bold text-heading sm:hidden">{t}</h3>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${plan === "Plus" ? "bg-brand text-white" : "bg-gold-soft text-brand"}`}>{plan}</span>
                </div>
                <h3 className="mt-4 hidden font-bold text-heading sm:block">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted sm:mt-1.5">{d}</p>
              </div>
            ))}
          </div>

          <div className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-3xl bg-heading p-6 text-white shadow-lift">
              <p className="text-xs font-semibold tracking-widest text-gold uppercase">Contoh · Kekayaan bersih</p>
              <p className="mt-2 text-3xl font-bold">Rp187.450.000</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-white/70">
                <TrendingUp className="h-3.5 w-3.5 text-gold" /> semua aset dikurangi utang
              </p>
              <div className="mt-5 space-y-2.5 text-sm">
                {[
                  ["Kantong & rekening", "Rp23.300.000", 0],
                  ["Emas Antam 25 gram", "Rp48.750.000", 1],
                  ["Reksa dana & saham", "Rp31.400.000", 1],
                  ["Motor & peralatan usaha", "Rp42.000.000", 0],
                  ["Piutang (talangan & klien)", "Rp57.000.000", 0],
                  ["Cicilan motor", "−Rp15.000.000", 0],
                ].map(([k, v, live]) => (
                  <div key={k as string} className="flex items-center justify-between gap-3 border-b border-white/10 pb-2 last:border-0">
                    <span className="text-white/80">
                      {k}
                      {live ? <span className="ml-1.5 rounded bg-gold/20 px-1.5 py-0.5 text-[9px] font-bold text-gold">harga terkini</span> : null}
                    </span>
                    <span className="font-semibold">{v}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card p-5">
              <p className="flex items-center gap-2 text-sm font-bold text-heading">
                <Bell className="h-4 w-4 text-gold" /> Pengingat yang muncul di Hari Ini
              </p>
              <ul className="mt-3 space-y-2 text-sm text-ink">
                {["Cicilan motor jatuh tempo 3 hari lagi", "Klien CV Maju belum melunasi Rp12 juta", "Keuangan hari ini belum dilaporkan"].map((t) => (
                  <li key={t} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] text-muted">Contoh tampilan. Uang Anda tetap di rekening sendiri, EClub hanya mencatat.</p>
            </div>
          </div>
        </div>
        <div className="mt-6 grid items-center gap-8 overflow-hidden rounded-3xl bg-brand p-7 text-white lg:grid-cols-2 lg:p-10">
          <div>
            <p className="eyebrow flex items-center gap-1.5"><Crown className="h-3.5 w-3.5" /> Gratis untuk semua</p>
            <h3 className="mt-3 text-2xl font-bold sm:text-3xl">Asisten Catat: cukup cerita, banyak transaksi sekaligus langsung rapi</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-white/80">Tidak perlu isi formulir. Ketik seperti chat ke teman, bahkan beberapa belanjaan dalam satu kalimat. Asisten memecahnya per transaksi, lengkap dengan jumlah, kategori, kantong, dan buku usaha atau keluarga yang tepat. Tinggal cek lalu simpan semua.</p>
            <ul className="mt-5 grid gap-2 text-sm text-white/90 sm:grid-cols-2">
              {["Banyak transaksi dalam satu kalimat", "Talangan & uang usaha di rekening pribadi terbaca otomatis", "Plus: usaha tanpa batas & keluarga", "Plus: laba rugi, grafik & ekspor"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-gold" /> {t}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-2.5 rounded-3xl bg-white/95 p-4 text-sm text-heading shadow-lift">
            {[
              ["a", "Halo! 👋 Cerita aja transaksimu, aku yang catat dan rapikan laporan keuanganmu."],
              ["u", "jual 12 kue 180rb, transfer ke BCA, usaha"],
              ["a", "Siap, sudah aku catat ✍️ Pemasukan usaha Rp180.000 ke BCA, kategori Penjualan."],
              ["u", "beli bawang 5rb, cabe 10rb, bensin 50rb. pakai uang pribadi buat usaha"],
              ["a", "Siap, aku pecah jadi 3 transaksi ✍️ Bahan baku, bahan baku, ongkir & transport. Dibayar pakai uang pribadi (talangan)."],
            ].map(([w, t], i) =>
              w === "a" ? (
                <div key={i} className="flex items-end gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-gold"><Sparkles className="h-3.5 w-3.5" /></span>
                  <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-paper px-3.5 py-2.5">{t}</p>
                </div>
              ) : (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-white">{t}</p>
                </div>
              ),
            )}
          </div>
        </div>

      </section>

      {/* Aktivitas */}
      <section id="tim" className="mt-20 scroll-mt-20 bg-heading py-20 text-white lg:mt-28 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-[1fr_1fr] lg:px-10">
          <div>
            <p className="eyebrow">Aktivitas & Acara</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Mimpi besar jarang dicapai sendirian.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-white/75">
              Mulai sendiri dulu, gratis: tulis usaha, kerja, atau kuliah Anda sebagai Aktivitas, lalu pilih saat menulis rencana harian. Saat butuh bantuan, tekan Ajak tim (Plus): ajak orang lewat link, lalu bagi tugas. Tugas setiap anggota langsung masuk ke halaman Hari ini mereka, jadi tidak ada yang lupa.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-white/85">
              {[
                "Aktivitas → Bagian → Tugas → Checklist (Project → Tahapan, Kuliah → Mata kuliah, Pengajian → Agenda)",
                `Catatan rapat 📝: catat siapa hadir atau izin, durasi (timer jalan sendiri), apa yang dibahas & diputuskan. Saat rapat ditutup, tindak lanjutnya langsung jadi tugas lengkap: siapa yang mengerjakan, tenggat, checklist, bukti, sampai acara rapat berikutnya. Ringkasannya terkirim ke HP peserta, dan rapat berikutnya otomatis menagih tindak lanjut yang belum selesai${ai ? ". Di Pro AI, AI yang menyusun action plan-nya" : ""}`,
                "Timer kerja ⏱️: anggota tekan tombol hijau Mulai kerjakan, timer berjalan. Bisa Jeda saat istirahat, lalu Lanjut. Tekan Pekerjaan Selesai, muncul rangkuman \"Anda mengerjakan … selama 1 jam 25 menit 10 detik\". Jam kerja & presensi harian tiap orang (jam mulai, jam selesai, total) langsung ada di Progres dan laporan PDF/PowerPoint",
                "Daftar tetap rapi: tugas yang sudah selesai & di-ACC pindah sendiri ke Arsip (bisa dikembalikan kapan saja), dan area kerja bisa diurutkan supaya yang prioritas ada di atas",
                "Checklist bergrup: kelompokkan poin dengan judul (mis. Konten: Upload IG, Upload TikTok · Kebersihan: Menyapu toko). Tiap poin bisa di-CC ke rekan dengan deadline sendiri, lalu tombol Pekerjaan Selesai mengirim catatan, bukti & uang sekaligus",
                "Bukti wajib per poin 📷: minta foto, video, dokumen, link, catatan, angka, atau check-in lokasi. Poin baru bisa dicentang setelah buktinya ada, file langsung bisa dibuka tanpa minta akses (dan bisa di-backup ke Drive Anda), dan atasan melihat semuanya saat ACC & di laporan",
                "ACC atasan 🟡: anggota tekan Pekerjaan Selesai, lalu checklist, bukti, catatan & uang masuk ke atasan jadi satu paket. Atasan bisa ubah dulu, Setujui (banyak sekaligus), atau Kembalikan dengan catatan. Bisa untuk semua tugas atau pilih per tugas",
                "Uang dari tugas 💰: satu buku keuangan bisa dipakai beberapa aktivitas (kantor pusat + toko). Saat tugas selesai, yang ditugaskan menjawab \"Ada uang masuk/keluar?\", isi berapa, untuk apa, dari kantong mana, dan langsung tercatat di buku. Tim tidak bisa melihat saldo. Bisa wajib, ditanya saja, atau dimatikan per aktivitas",
                "Laporan siap unduh: sekali klik jadi PDF atau PowerPoint yang rapi untuk atasan, berisi tugas selesai & terlambat per orang, checklist, tugas rutin, target, bukti, acara, sampai keuangan yang terhubung. Pilih mingguan, bulanan, atau tanggal bebas, dan bisa dikirim otomatis tiap Senin atau tiap tanggal 1",
                "Aktivitas Induk: pimpin banyak tim, divisi, atau cabang? Pantau semuanya dari satu layar: progres %, tugas terlambat, siapa paling sibuk, dan target yang dipecah ke tiap tim. Tanpa menunggu laporan, dan tiap Senin pagi ringkasannya datang sendiri",
                "Setiap tugas punya PIC dan tenggat, yang telat ditandai merah",
                "Tugas rutin 🔁: posting konten tiap hari atau laporan tiap Senin cukup dibuat sekali. Tugasnya muncul sendiri di Hari ini lengkap dengan checklist, dan rantai 🔥 menghitung berapa kali berturut-turut dikerjakan. Yang terlewat tidak hilang: masih bisa dilengkapi sampai batas waktu yang Anda atur, dan atasan tahu poin mana yang kurang",
                "Simpan jadi template: alur pesanan atau event bulanan cukup dibuat sekali, berikutnya tinggal \"Tambah dari template\" lengkap dengan tugas & checklist",
                "Papan Belum mulai / Dikerjakan / Selesai, dan diskusi tim",
                "Kalender minggu, bulan & tahun; satu tugas bisa dikerjakan beberapa orang",
                "Ketik @ di komentar, nama anggota langsung muncul. Yang disebut dapat notifikasi di HP saat itu juga",
                "Checklist bisa diubah dan diurutkan tinggal geser",
                "Acara (rapat, kajian, janji temu) dengan undangan hadir/tidak, jam, dan pengingat HP",
                "Tersambung dua arah dengan Google Calendar atau kalender HP",
                "Punya asisten? Jadikan Pengelola (boleh akun gratis): ia bisa menambah & mengubah tugas, tapi menghapus tetap butuh izin Anda",
                "Progres per orang, target tim, dan hasil tugas bisa jadi tabungan mimpi",
                freeProjText ? `Anggota cukup akun gratis; akun gratis juga bisa membuat ${freeProjText}` : "Hanya pembuat yang perlu Plus. Anggota & tamu undangan cukup akun gratis: tetap mengerjakan tugas, lapor, berdiskusi, dan diingatkan",
                "Privasi terjaga: mimpi, keuangan, dan kebiasaan anggota tetap pribadi",
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {t}
                </li>
              ))}
            </ul>
            <Link href="/daftar?next=/tim" className="btn-gold mt-8 px-7 py-3.5">
              Buat aktivitas <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            <p className="text-xs font-semibold tracking-widest text-gold uppercase">Project · Grand Opening Toko</p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              {[
                ["Belum mulai", [["Desain banner", "Dina", false]]],
                ["Dikerjakan", [["Sewa sound system", "Arif", true], ["Daftar undangan", "Sari", false]]],
                ["Selesai", [["Survei lokasi", "Arif", false]]],
              ].map(([col, items]) => (
                <div key={col as string} className="rounded-2xl bg-white/5 p-2.5">
                  <p className="font-semibold text-white/70">{col as string}</p>
                  {(items as [string, string, boolean][]).map(([t, who, late]) => (
                    <div key={t} className={`mt-2 rounded-xl p-2.5 ${late ? "bg-danger/30" : "bg-white/10"}`}>
                      <p className="font-semibold text-white">{t}</p>
                      <p className="mt-1 text-[10px] text-white/60">
                        PIC {who}
                        {late ? " · telat" : ""}
                      </p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-white/50">Contoh tampilan papan tugas.</p>
          </div>
        </div>
      </section>

      {/* Karier & potensi diri: CV Saya, Tes Gaya Diri, 8 Wheel */}
      <section id="karier" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Karier & potensi diri</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Kenali diri Anda. CV-nya tersusun sendiri.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">Tidak perlu aplikasi pembuat CV atau tes kepribadian terpisah. Semua yang Anda kerjakan di EClub ikut membangun profil Anda.</p>
        </div>
        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {[
            { icon: FileText, t: "CV Saya", d: "Aktivitas, project, acara, kelas, dan sertifikat Anda tersusun jadi CV standar perusahaan, lengkap dengan tanggal dan narasi capaian. Pilih isinya, lalu simpan PDF.", plan: ai ? "Plus · dipoles AI di Pro AI" : "Plus" },
            { icon: PieChart, t: "Tes Gaya Diri", d: "Kenali cara Anda mengambil keputusan, bergaul, dan bekerja. Hasilnya langsung dipakai untuk SWOT, pilihan income, dan rekomendasi karier.", plan: "Plus" },
            { icon: Radar, t: "8 Wheel Entrepreneur", d: "Refleksi 8 kompetensi entrepreneur. Ulangi tiap 3 bulan dan lihat bagian mana yang sudah tumbuh.", plan: "Plus" },
          ].map(({ icon: Icon, t, d, plan }) => (
            <div key={t} className="card flex flex-col p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-white"><Icon className="h-5 w-5" /></span>
                <span className="rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-bold text-brand">{plan}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-heading">{t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <EtalaseSection />

      {/* Di mana saja: HP, tablet, laptop */}
      <section id="perangkat" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Bisa diakses di mana saja</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Satu akun. Buka di HP, tablet, atau laptop.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            Catat keuangan di HP saat di jalan, cek laporan di laptop saat di kantor, rapikan tugas tim dari tablet di rumah. Semua data langsung sama di setiap perangkat.
          </p>
        </div>
        <div className="mt-10 sm:mt-14">
          <DevicesMockup />
        </div>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[
            { icon: Repeat, t: "Data selalu sama", d: "Catat di HP, langsung muncul di laptop. Tidak perlu kirim-kirim file." },
            { icon: Smartphone, t: "Pasang tanpa Play Store", d: "Tambahkan EClub ke layar utama HP, terasa seperti aplikasi tanpa memenuhi memori." },
            { icon: Monitor, t: "Laptop tanpa instal", d: "Cukup buka eclub.co.id di browser, masuk, dan lanjutkan dari terakhir." },
            { icon: Bell, t: "Pengingat ikut ke HP", d: "Pengingat pagi, malam, tagihan, dan acara datang lewat notifikasi." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="card p-4 sm:p-5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-soft text-brand sm:h-10 sm:w-10 sm:rounded-2xl">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-[15px] font-bold text-heading sm:text-base">{t}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted sm:text-sm">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Lead magnet: kalkulator mimpi */}
      <section id="hitung" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Coba sekarang, tanpa daftar</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Mimpi Anda, berapa yang perlu disisihkan hari ini?</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">Mimpi terasa jauh karena belum jadi angka. Masukkan mimpi Anda, lihat berapa yang perlu disisihkan per hari. Kalau Anda berjualan, sekalian lihat berapa produk yang perlu terjual.</p>
        </div>
        <div className="mt-10">
          <DreamCalc />
        </div>
      </section>

      {/* Metode: Sustainable Entrepreneur Framework */}
      <section id="metode" className="scroll-mt-20 bg-brand py-20 text-white lg:py-28">
        <div className="relative mx-auto max-w-6xl px-5 lg:px-10">
          <div className="pointer-events-none absolute -top-20 right-0 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
          <p className="eyebrow">Metode EClub</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">Sustainable Entrepreneur Framework</h2>
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-white/75">
            “Entrepreneurnya dulu, bisnis hanya kendaraan.” Satu jalan yang jelas, dari menyalakan spark hingga menebar dampak. Kelas, alat, dan rekomendasi di EClub mengikuti urutan ini, berjenjang, supaya Anda tahu persis langkah berikutnya.
          </p>

          <div className="mt-12 flex items-start gap-4 rounded-3xl bg-gold p-6 text-brand-deep sm:p-7">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand text-white">
              <Flame className="h-6 w-6 text-gold" />
            </span>
            <div>
              <p className="text-xs font-bold tracking-wide uppercase">Langkah awal</p>
              <p className="mt-1 text-xl font-bold">{SPARK.name}: {SPARK.sub}</p>
              <p className="mt-1 text-sm leading-relaxed text-brand-deep/80">Temukan kembali cita-cita, definisi sukses, dan alasan Anda bertumbuh. Inilah bahan bakar untuk seluruh perjalanan.</p>
            </div>
          </div>

          <ol className="relative mt-4 grid gap-4 lg:grid-cols-4">
            {SEF_PHASES.map((phase, i) => (
              <li key={phase.key} className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
                <p className="text-xs font-semibold text-white/50">Fase {i + 1}</p>
                <p className="mt-1 text-2xl font-bold text-gold">{phase.name}</p>
                <p className="mt-1 inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">{phase.income}</p>
                <p className="mt-2 text-sm leading-relaxed text-white/70">{phase.desc}</p>
                <ul className="mt-5 space-y-2">
                  {SEF_STEPS.filter((st) => st.phase === phase.key).map((st) => (
                    <li key={st.key} className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2.5">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold text-[11px] font-bold text-brand-deep">{st.no}</span>
                      <span className="text-sm font-semibold">{st.name}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <Link href="/daftar" className="btn-gold px-7 py-3.5">
              Cek posisi SEF saya, gratis <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="text-sm text-white/60">10 pertanyaan, hasilnya langsung beserta langkah berikutnya.</p>
          </div>
        </div>
      </section>

      {/* Cara kerja */}
      <section className="mx-auto max-w-6xl px-5 py-20 lg:px-10 lg:py-28">
        <div className="text-center">
          <p className="eyebrow">Cara kerja</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Perjalanan 5 Langkah</h2>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] text-muted">Seperti didampingi konsultan rencana hidup: satu tombol Lanjut memandu Anda dari mimpi sampai kebiasaan harian. Setelah itu, EClub menjadi asisten harian Anda.</p>
        </div>
        <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {[
            ["Mimpi", "Tulis mimpi-mimpi Anda, beri angka dan tanggal, lalu rumuskan arti sukses versi Anda."],
            ["Kondisi Saat Ini", "Cek Posisi di peta SEF, Peta Income, dan kantong keuangan: di mana Anda hari ini."],
            ["Potensi Diri", "Tes Gaya Diri, minat dan bakat, Personal SWOT, serta Peta Aset. Kenali bekal Anda."],
            ["Action Plan", "Rencana income, target jualan harian dari mimpi (progresnya terisi dari Kasir), aktivitas (sendiri atau bersama tim), dan kebiasaan."],
            ["Evaluasi Berkala", "Laporan harian, Rapor Mingguan setiap Minggu, dan tinjauan bulanan. Arah selalu terjaga."],
          ].map(([t, d], i) => (
            <li key={t} className="card p-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-soft text-sm font-bold text-brand">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold text-heading">{t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Kelas & mentoring */}
      <section className="mx-auto max-w-6xl px-5 lg:px-10">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-7">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gold-soft text-brand">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="mt-5 text-xl font-bold text-heading">Kelas sesuai tahap Anda</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">Setelah Cek Posisi, EClub merekomendasikan kelas yang paling Anda butuhkan sekarang. Setiap materi bisa langsung dijadikan rencana aksi besok supaya benar-benar dipraktikkan.</p>
            <Link href="/kelas" className="btn-ghost mt-6">Lihat kelas <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="relative overflow-hidden rounded-2xl bg-heading p-7 text-white">
            <div className="pointer-events-none absolute -right-10 -bottom-16 h-56 w-56 rounded-full bg-brand/40 blur-3xl" />
            <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-gold">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="relative mt-5 text-xl font-bold">Mentoring 1-on-1</h3>
            <p className="relative mt-2 text-sm leading-relaxed text-white/70">Bawa hasil Cek Posisi, Tes Gaya Diri, dan target harian Anda ke mentor EClub, lalu susun langkah 90 hari ke depan. Member Plus mendapat harga khusus.</p>
            <Link href="/mentoring-1on1" className="btn-gold relative mt-6">
              <MessageCircle className="h-4 w-4" /> Lihat mentoring
            </Link>
          </div>
        </div>
      </section>

      {/* Event terdekat */}
      <section id="event" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow">Event terdekat</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Belajar langsung, bertemu sesama pejuang</h2>
          </div>
          <Link href="/acara" className="btn-ghost">Lihat semua event <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {events.length > 0 ? (
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {events.map((e) => (
              <div key={e.id} className="card flex flex-col p-6">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                  <CalendarDays className="h-3.5 w-3.5" /> {tgl(e.starts_at)} WIB
                </p>
                <h3 className="mt-3 text-lg font-bold text-heading">{e.title}</h3>
                {e.speaker && <p className="mt-1 text-sm text-muted">bersama {e.speaker}</p>}
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                  <MapPin className="h-3.5 w-3.5" /> {e.location || (e.regency ? regencyName(e.regency) : "Online")}
                </p>
                <p className="mt-auto pt-5 text-sm font-semibold text-heading">
                  {e.price ? rupiah(e.price) : "Gratis"}
                  {e.price > 0 && e.plus_price < e.price && <span className="ml-2 text-xs font-medium text-brand">Plus {e.plus_price ? rupiah(e.plus_price) : "gratis"}</span>}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="card mt-10 flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand">
              <CalendarDays className="h-5 w-5" />
            </span>
            <p className="text-sm leading-relaxed text-muted">Jadwal workshop dan webinar berikutnya segera diumumkan. Daftar dan isi kota domisili Anda, kami kabari lewat WhatsApp saat ada event di kota Anda.</p>
          </div>
        )}
      </section>

      {testimonials.length > 0 && (
        <section className="bg-paper py-20 lg:py-28">
          <div className="mx-auto max-w-6xl px-5 lg:px-10">
            <div className="text-center">
              <p className="eyebrow">Cerita member</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Mereka sudah memulai perjalanannya</h2>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((t) => (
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
          </div>
        </section>
      )}

      {/* Affiliate */}
      <section className="mx-auto max-w-6xl px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="relative overflow-hidden rounded-3xl bg-gold-soft p-7 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="eyebrow">Affiliate EClub</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Puas? Ajak teman, dapat bagi hasil {rate}%.</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-muted">
                Setiap member Plus otomatis punya link dan kode kupon pribadi. Teman Anda hemat {couponOff}% untuk paket Plus, Anda mendapat {rate}% dari setiap pembelian mereka.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link href="/daftar" className="btn-primary">Daftar & mulai</Link>
                <Link href="/syarat-affiliate" className="text-sm font-semibold text-brand hover:underline">Baca syarat program affiliate ›</Link>
              </div>
            </div>
            <ul className="space-y-3">
              {[
                [Gift, `Teman dapat potongan ${couponOff}% dengan kupon Anda`],
                [Repeat, "Komisi juga dari pembelian berikutnya"],
                [HandCoins, "Cairkan ke rekening setiap kelipatan Rp100.000"],
              ].map(([I, t]) => {
                const Icon = I as typeof Gift;
                return (
                  <li key={t as string} className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm font-semibold text-heading shadow-soft">
                    <Icon className="h-5 w-5 shrink-0 text-brand" /> {t as string}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* Paket: tahunan sebagai pilihan utama */}
      <section id="paket" className="scroll-mt-20 py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-5 lg:px-10">
          <div className="text-center">
            <p className="eyebrow">Harga</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Gratis untuk memulai. Plus untuk melaju.{ai ? " Pro AI untuk ditemani." : ""}</h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-muted">{ai ? "Tiga keanggotaan, pilih satu. Gratis berisi dasar-dasarnya. Plus membuka semua fitur supaya mimpi Anda dikawal penuh. Pro AI berisi semua fitur Plus ditambah asisten AI pribadi." : "Versi gratis berisi dasar-dasarnya. Plus membuka semua fitur supaya mimpi Anda dikawal penuh, sendiri maupun bersama tim."}</p>
            {trialCfg.enabled && (
              <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full bg-gold-soft px-4 py-2 text-sm font-semibold text-heading">
                🎁 Member aktif bisa mencoba Plus gratis {trialCfg.days} hari
              </p>
            )}
          </div>
          <div className="mx-auto mt-10 grid max-w-5xl gap-3 sm:grid-cols-3">
            {[
              { icon: Sparkles, t: `Satu aplikasi, ${featureCount}+ fitur`, d: "Keuangan, tugas & kegiatan, kalender, CV, sampai kasir & stok yang biasanya terpisah, di sini saling terhubung ke mimpi Anda." },
              { icon: Users, t: ai ? "Satu akun berbayar untuk semua" : "Satu akun Plus untuk semua", d: "Anggota aktivitas, pasangan, dan staf yang Anda ajak cukup memakai akun gratis." },
              { icon: Flame, t: dayPrice ? `Hanya ${rupiah(dayPrice)} sehari` : "Hemat dengan paket tahunan", d: dayPrice && dayPrice < PARKIR_MOTOR ? "Dengan paket tahunan, lebih murah dari bayar parkir. Mulai gratis dulu, upgrade saat terasa manfaatnya." : "Dengan paket tahunan. Mulai gratis dulu, upgrade saat terasa manfaatnya." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="flex gap-3 rounded-2xl border border-line bg-white p-4">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                <div>
                  <p className="text-sm font-bold text-heading">{t}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{d}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 grid items-stretch gap-5 lg:grid-cols-3">
            <div className="flex flex-col rounded-3xl border border-line bg-white p-7">
              <p className="text-sm font-bold text-heading">EClub Free</p>
              <p className="mt-3 text-4xl font-bold text-heading">Gratis</p>
              <p className="mt-1 text-sm text-muted">Selamanya</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-ink">
                {[
                  "Tampilan simpel: menu dasar saja, mudah untuk pemula",
                  "Perjalanan 5 Langkah & Cek Posisi SEF",
                  `Dream Planner (${lim("dreams")} mimpi) & Target Jualan Harian`,
                  "Nomor & Kartu Member + harga khusus di merchant EClub",
                  `Hari ini: ${lim("daily_action")} rencana baru/hari & ${lim("habits")} kebiasaan`,
                  "Laporan Harian, Rapor Mingguan & jurnal syukur",
                  "Peta Income: hitung active, massive, passive",
                  `${lim("fin_pockets")} kantong + ${lim("fin_books")} buku usaha, catat cukup diketik seperti chat`,
                  [lim("fin_fund") ? `${lim("fin_fund")} kas bersama` : "", lim("fin_assets") ? `${lim("fin_assets")} aset` : "", `${lim("fin_debts")} tagihan/piutang`].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()) + " dengan pengingat",
                  freeProjText ? `Aktivitas sendiri, ${freeProjText} + ikut aktivitas & acara orang lain` : "Aktivitas sendiri + ikut aktivitas & acara yang mengundang Anda",
                  "Kelas gratis & event terbuka",
                ].map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {p}
                  </li>
                ))}
              </ul>
              <Link href="/daftar" className="btn-ghost mt-6 w-full py-3">Daftar gratis</Link>
            </div>

            <div className="relative flex flex-col overflow-hidden rounded-3xl bg-brand p-7 text-white shadow-lift ring-4 ring-gold/60 lg:-my-3">
              <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-gold/25 blur-3xl" />
              <span className="absolute top-6 right-6 rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold text-brand-deep">Paling hemat{save > 0 ? ` · ${save}%` : ""}</span>
              <p className="flex items-center gap-1.5 text-sm font-bold text-gold">
                <Crown className="h-4 w-4" /> {ai ? "EClub Plus · Tahunan" : "Plus Tahunan"}
              </p>
              {promo && <p className="mt-3 text-sm text-white/60"><s>{rupiah(Math.round(listYearly / 12 / 100) * 100)}/bulan</s></p>}
              <p className={`${promo ? "" : "mt-3 "}text-4xl font-bold`}>
                {rupiah(perMonth)}
                <span className="text-base font-medium text-white/60">/bulan</span>
              </p>
              <p className="mt-1 text-sm text-white/75">
                dibayar {rupiah(yearly)} per tahun · hanya {rupiah(dayPrice)} per hari
              </p>
              {saveRp > 0 && <p className="mt-2 text-sm font-semibold text-gold">Hemat {rupiah(saveRp)} dibanding bulanan</p>}
              {promo && (
                <p className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-gold/70 bg-white/10 px-3 py-2 text-xs">
                  <Ticket className="h-4 w-4 shrink-0 text-gold" /> <span>Harga dengan kupon {coupon.pct}%. Pakai kode teman atau <b>{coupon.code}</b>.</span>
                </p>
              )}
              <PromoBadge tone="dark" className="mt-4" />
              <ul className="mt-5 flex-1 space-y-2 text-sm text-white/90">
                <li className="flex gap-2 font-semibold">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> Tampilan lengkap terbuka otomatis
                </li>
                <li className="flex gap-2 font-semibold">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> Semua fitur Free, plus:
                </li>
                {PLUS_PERKS.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {p}
                  </li>
                ))}
              </ul>
              <Link href="/daftar?next=/beli/plus" className="btn-gold mt-6 w-full py-3.5">
                Pilih Plus Tahunan <ArrowRight className="h-4 w-4" />
              </Link>
              {ai && (
                <Link href="/daftar?next=/beli/plus" className="mt-2 text-center text-sm text-white/80 underline-offset-2 hover:underline">
                  atau bulanan {rupiah(monthly)}/bulan (hingga {teamM} anggota per aktivitas)
                </Link>
              )}
            </div>

            {ai && (
              <div className="relative flex flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep via-brand-deep to-brand p-7 text-white shadow-lift ring-2 ring-gold">
                <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-gold/30 blur-3xl" />
                <span className="absolute top-6 right-6 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-brand-deep">Paling lengkap · Baru</span>
                <p className="flex items-center gap-1.5 text-sm font-bold text-gold">
                  <Sparkles className="h-4 w-4" /> EClub Pro AI
                </p>
                {promo && <p className="mt-3 text-sm text-white/60"><s>{rupiah(proListM)}/bulan</s></p>}
                <p className={`${promo ? "" : "mt-3 "}text-4xl font-bold`}>
                  {rupiah(proM)}
                  <span className="text-base font-medium text-white/60">/bulan</span>
                </p>
                <p className="mt-1 text-sm text-white/75">
                  atau {rupiah(proY)} per tahun{proY ? ` · setara ${rupiah(Math.round(proY / 12 / 100) * 100)}/bulan` : ""}
                </p>
                {promo && <p className="mt-2 text-xs text-white/70">Harga dengan kupon {coupon.pct}%: kode teman atau <b>{coupon.code}</b>.</p>}
                <ul className="mt-5 flex-1 space-y-2 text-sm text-white/90">
                  <li className="flex gap-2 font-semibold">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> Semua fitur Plus sudah termasuk, plus:
                  </li>
                  {PRO_PERKS.map((p) => (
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
            )}

            {!ai && (
            <div className="flex flex-col rounded-3xl border border-line bg-white p-7">
              <p className="flex items-center gap-1.5 text-sm font-bold text-heading">
                <Crown className="h-4 w-4 text-gold" /> Plus Bulanan
              </p>
              {promo && <p className="mt-3 text-sm text-muted"><s>{rupiah(listMonthly)}/bulan</s></p>}
              <p className={`${promo ? "" : "mt-3 "}text-4xl font-bold text-heading`}>
                {rupiah(monthly)}
                <span className="text-base font-medium text-muted">/bulan</span>
              </p>
              <p className="mt-1 text-sm text-muted">{promo ? `Dengan kupon ${coupon.pct}% · fleksibel, perpanjang tiap bulan` : "Fleksibel, perpanjang tiap bulan"}</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-ink">
                {["Semua fitur Plus", `Aktivitas hingga ${teamM} anggota per aktivitas`, "Cocok untuk mencoba Plus dulu"].map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {p}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-xl bg-paper p-3 text-xs text-muted">
                12 bulan bulanan = {rupiah(monthly * 12)}. Tahunan cukup {rupiah(yearly)}.
              </p>
              <Link href="/daftar?next=/beli/plus" className="btn-ghost mt-4 w-full py-3">Pilih bulanan</Link>
            </div>
            )}
          </div>

          {payAuto(settings) && (
            <p className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl border border-gold/50 bg-gold-soft px-5 py-3 text-center text-sm text-heading">
              <span>⚡ <b>Bayar QRIS</b> dari bank & e-wallet apa pun</span>
              <span>✅ Aktif otomatis dalam hitungan detik</span>
              <span>🧾 Tanpa kirim bukti transfer</span>
            </p>
          )}

          <details className="group mt-10 overflow-hidden rounded-2xl border border-line bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-semibold text-heading">
              Bandingkan isi Free vs Plus{ai ? " vs Pro AI" : ""}
              <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" />
            </summary>
            <div className="overflow-x-auto"><table className="w-full text-left text-sm">
              <thead className="bg-paper text-xs font-semibold tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-5 py-3">Fitur</th>
                  <th className="w-[68px] px-1 py-3 text-center sm:w-32 sm:px-3">Free</th>
                  <th className="w-[68px] px-1 py-3 text-center text-brand sm:w-32 sm:px-3">Plus</th>
                  {ai && <th className="w-[68px] px-1 py-3 text-center text-brand-deep sm:w-32 sm:px-3">Pro AI</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleFeatures(features, ai).map((f) => (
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
            </table></div>
          </details>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-20 lg:py-28">
        <div className="text-center">
          <p className="eyebrow">FAQ</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Pertanyaan yang sering diajukan</h2>
        </div>
        <div className="mt-10 space-y-3">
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

      {/* CTA akhir */}
      <section className="px-5 pb-20">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-brand px-6 py-14 text-center text-white shadow-lift sm:px-12">
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-gold/25 blur-3xl" />
          <h2 className="relative text-3xl font-bold tracking-tight sm:text-4xl">Satu aplikasi untuk mimpi, uang, kerja, dan usaha Anda.</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-white/80">
            Daftar gratis dalam 1 menit, tulis mimpi pertama, dan rasakan sendiri.{dayPrice > 0 ? ` Saat siap, buka semuanya hanya ${rupiah(dayPrice)} per hari${dayNote}.` : ""} One day, or day one. Anda yang memilih.
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/daftar" className="btn-gold px-8 py-3.5 text-[15px]">
              Daftar gratis sekarang <ArrowRight className="h-4 w-4" />
            </Link>
            {ai && (
              <Link href="/daftar?next=/beli/pro" className="btn px-8 py-3.5 text-[15px] text-white ring-1 ring-gold/70 hover:bg-white/10">
                <Sparkles className="h-4 w-4 text-gold" /> Langsung Pro AI
              </Link>
            )}
            <a href="#paket" className="btn px-8 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">{ai ? "Bandingkan 3 paket" : "Lihat harga Plus"}</a>
          </div>
        </div>
      </section>

      {/* Kolaborasi */}
      <section id="kolaborasi" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 lg:px-10 lg:pt-28">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="eyebrow">Kolaborasi</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Bawa EClub ke kantor, komunitas, atau acara Anda</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">Kami menerima in-house training untuk tim dan UMKM binaan, workshop, undangan pembicara, dan kemitraan. Materi mengikuti Sustainable Entrepreneur Framework dan disesuaikan dengan kebutuhan peserta.</p>
            <ul className="mt-6 space-y-2 text-sm text-ink">
              {["In-house training perusahaan & instansi", "Workshop komunitas & UMKM binaan", "Pembicara seminar & webinar", "Kemitraan program"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-brand" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-6 sm:p-7">
            <InquiryForm />
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row lg:px-10">
          <Logo />
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <a href="#fitur" className="hover:text-brand">Fitur</a>
            {ai && <a href="#asisten-wa" className="hover:text-brand">Asisten WhatsApp</a>}
            {communityUrl && <a href={communityUrl} target="_blank" rel="noopener noreferrer" className="hover:text-brand">Komunitas WA</a>}
            <a href="#paket" className="hover:text-brand">Harga</a>
            <Link href="/etalase" className="hover:text-brand">Etalase Member</Link>
            <Link href="/kolaborasi" className="hover:text-brand">Kolaborasi</Link>
            <Link href="/artikel" className="hover:text-brand">Artikel</Link>
            <Link href="/kelas" className="hover:text-brand">Kelas</Link>
            <Link href="/acara" className="hover:text-brand">Event</Link>
            <Link href="/mentoring-1on1" className="hover:text-brand">Mentoring</Link>
            <Link href="/syarat-affiliate" className="hover:text-brand">Program Affiliate</Link>
            <Link href="/cek-sertifikat" className="hover:text-brand">Cek sertifikat</Link>
            <Link href="/kebijakan-privasi" className="hover:text-brand">Privasi</Link>
            <Link href="/syarat-ketentuan" className="hover:text-brand">Syarat & Ketentuan</Link>
            <Link href="/kebijakan-pengembalian" className="hover:text-brand">Pengembalian Dana</Link>
            <Link href="/kontak" className="hover:text-brand">Kontak</Link>
            <Link href="/masuk" className="hover:text-brand">Masuk</Link>
          </div>
          <p>© {new Date().getFullYear()} EClub Indonesia</p>
        </div>
      </footer>

      {/* Tombol daftar yang selalu terlihat di HP */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 p-3 backdrop-blur lg:hidden">
        {ai ? (
          <div className="flex gap-2">
            <Link href="/daftar" className="btn-primary flex-1 py-3.5 text-[15px]">
              Mulai gratis <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#pro-ai" className="btn-gold px-4 py-3.5 text-[15px]">
              <Sparkles className="h-4 w-4" /> Pro AI
            </a>
          </div>
        ) : (
          <Link href="/daftar" className="btn-primary w-full py-3.5 text-[15px]">
            Mulai gratis sekarang <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

