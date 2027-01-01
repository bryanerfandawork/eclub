import { Info } from "@/components/info";
import Link from "next/link";
import { ArrowDown, ArrowRight, Crown, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/pending-button";
import { ackStep } from "@/app/actions/journey";
import { getAssessmentResults } from "@/lib/data";
import { RITME_KEY } from "@/lib/steps-server";
import { getAccount, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";

export const metadata = { title: "Cara EClub bekerja" };

/** Satu putaran harian: inti EClub. Urutan = urutan pemakaian. */
const LOOP = [
  { emoji: "💭", name: "Mimpi", href: "/goals", tier: "Gratis", what: "Arah Anda, tampil sebagai gambar yang makin terang setiap Anda melangkah.", link: "Satu langkah kecilnya ditawarkan setiap hari di Hari ini." },
  { emoji: "☀️", name: "Hari ini", href: "/today", tier: "Gratis", what: "Buka setiap pagi. Geser kartu teratas untuk rekap cepat. Kartu Sekarang ngapain? menunjukkan satu hal yang paling penting.", link: "Tugas dari Aktivitas tim juga muncul di sini, jadi cukup satu daftar." },
  { emoji: "💰", name: "Keuangan", href: "/keuangan", tier: "Gratis", what: "Cukup ketik seperti chat: “beli bensin 30rb”. Saldo langsung rapi.", link: "Tabungan mimpi ikut naik dan kemajuan mimpi terhitung otomatis." },
  { emoji: "🌱", name: "Teman Tumbuh", href: "/dashboard", tier: "Gratis", what: "Avatar Anda. Selesaikan jadwal hari ini, lalu suapi dia, ia tumbuh pelan-pelan.", link: "Dapat poin, misi harian, dan lencana. Mimpi jadi peta perjalanannya." },
  { emoji: "📊", name: "Rapor Mingguan", href: "/evaluasi#mingguan", tier: "Gratis", what: "Setiap Minggu, 1 menit: angkanya sudah terisi, Anda memilih satu fokus.", link: "Fokusnya tampil di Hari ini, lalu ditanya lagi minggu depan." },
];

/** Fitur pendukung yang tersambung ke putaran di atas. */
const MORE = [
  { emoji: "🗺️", name: "Peta Income", tier: "Gratis + Plus", what: "Membaca catatan Keuangan: uang dari mana, sisanya berapa, dan kurang berapa untuk mimpi." },
  { emoji: "🎯", name: "Target", tier: "Gratis + Plus", what: "Kekurangannya jadi angka kecil: jual per hari atau uang masuk per bulan. Progresnya terisi sendiri. Di bawahnya ada cara menjalaninya: Tantangan, Aktivitas, Acara, dan Ikhtiar Langit." },
  { emoji: "📍", name: "Tahap SEF & Belajar", tier: "Gratis + Plus", what: "Spark, Survive, Sustain, Scale Up, lalu Spread Up. Anda tahu sedang di tahap mana, apa syarat untuk naik, dan kelas mana yang cocok." },
  { emoji: "🍅", name: "Panduan hari & Pomodoro", tier: "Gratis + Plus", what: "Pilih 1 sampai 3 hal penting, lalu kerjakan dengan fokus 25 atau 50 menit ditemani musik." },
  { emoji: "👥", name: "Aktivitas & tim", tier: "Plus", what: "Kelola kerja tim, kuliah, pengajian, keluarga. Diundang orang lain = gratis ikut." },
  { emoji: "📅", name: "Acara & kalender", tier: "Plus", what: "Undangan, pengingat otomatis, sinkron Google Calendar." },
  { emoji: "🏪", name: "Bisnisku", tier: "Plus", what: "Kasir, stok, gaji, laporan laba. Uangnya langsung masuk Keuangan." },
  { emoji: "✨", name: "Ikhtiar Langit", tier: "Gratis + Plus", what: "Doa dan amalan sesuai mimpi dan isi hatimu, mengikuti agamamu, dengan penghitung, pengingat, dan afirmasi dari mimpimu sendiri." },
  { emoji: "🧭", name: "Kenali diri", tier: "Gratis + Plus", what: "EClub Growth Compass: Growth Stage, Talent Type, Life Balance, SWOT, minat & bakat gratis. Analisa lengkap, People Style & Business Skills di Plus." },
  { emoji: "✨", name: "Asisten AI & WhatsApp", tier: "Pro AI", what: "Tanya apa saja, foto nota, susun langkah mimpi, catat lewat WA." },
];

const TIER_CLS: Record<string, string> = {
  Gratis: "bg-success/10 text-success",
  "Gratis + Plus": "bg-gold-soft text-brand",
  Plus: "bg-brand text-white",
  "Pro AI": "bg-gradient-to-r from-brand to-brand-soft text-gold",
};

export default async function KenalanPage() {
  const [acked, account] = await Promise.all([isDemoMode ? Promise.resolve([]) : getAssessmentResults(RITME_KEY, 1), getAccount()]);
  const done = acked.length > 0;
  const free = account.tier === "free" && !isAdmin(account.role);

  return (
    <>
      <PageHeader eyebrow="Langkah 3 · Kenali posisi" title="Begini EClub bekerja" desc="Banyak fitur, tapi intinya satu putaran sederhana setiap hari. Semua saling terhubung, jadi Anda tidak perlu mengisi dua kali." />

      <section className="card p-5 lg:p-7">
        <h2 className="font-bold text-heading">Satu putaran, setiap hari</h2>
        <p className="text-sm text-muted">Cukup 5 menit sehari. Semua ini gratis.</p>
        <ol className="mt-4 space-y-1">
          {LOOP.map((x, i) => (
            <li key={x.name}>
              <Link href={x.href} className="flex gap-3 rounded-2xl p-3 transition hover:bg-paper">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">{x.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <b className="text-heading">
                      {i + 1}. {x.name}
                    </b>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${TIER_CLS[x.tier]}`}>{x.tier}</span>
                  </span>
                  <span className="block text-sm text-ink">{x.what}</span>
                  <span className="mt-0.5 block text-xs text-brand">↳ {x.link}</span>
                </span>
              </Link>
              {i < LOOP.length - 1 && <ArrowDown className="mx-auto my-0.5 h-4 w-4 text-gold" />}
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-xl bg-paper p-3 text-center text-xs text-muted">🔁 Lalu kembali ke Mimpi. Setiap putaran membuat Anda selangkah lebih dekat.</p>
      </section>

      <section className="mt-6 rounded-3xl bg-brand p-5 text-white shadow-lift lg:p-7">
        <p className="eyebrow">Contoh nyata</p>
        <h2 className="mt-1 text-lg font-bold">Mimpi: umroh bersama Ibu, 2 tahun lagi</h2>
        <ol className="mt-3 space-y-2 text-sm text-white/85">
          <li>1. Tulis mimpi Rp70 juta → EClub menghitung: sisihkan <b className="text-gold">± Rp2,9 juta/bulan</b>.</li>
          <li>2. Langkah “Cek biaya di 3 travel” → tekan <b>Kerjakan hari ini</b> → muncul di Hari ini.</li>
          <li>3. Ketik “tabung umroh 100rb” di Keuangan → tabungan mimpi naik, progres terlihat.</li>
          <li>4. Semua jadwal hari itu selesai = makanan Teman Tumbuh siap. Suapi di Taman. Poin & misi juga bertambah.</li>
          <li>5. Hari Minggu, Rapor Mingguan: sudah sejauh mana, lalu pilih satu fokus.</li>
        </ol>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-bold text-heading">Fitur lain yang ikut tersambung<Info>Pakai saat butuh. Semua hasilnya mengalir ke Hari ini, Keuangan, dan Teman Tumbuh.</Info></h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {MORE.map((x) => (
            <div key={x.name} className="card flex gap-3 p-4">
              <span className="text-2xl">{x.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <b className="text-sm text-heading">{x.name}</b>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${TIER_CLS[x.tier]}`}>{x.tier}</span>
                </span>
                <span className="block text-xs text-muted">{x.what}</span>
              </span>
            </div>
          ))}
        </div>
        {free && (
          <Link href="/fitur-plus" className="mt-3 flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/60 p-4 text-sm hover:brightness-95">
            <Crown className="h-5 w-5 shrink-0 text-gold" />
            <span className="flex-1">
              <b className="text-heading">Lihat fitur Plus</b> · bisa dicoba gratis setelah langkah awal selesai dan Anda aktif mengisi.
            </span>
            <ArrowRight className="h-4 w-4 text-brand" />
          </Link>
        )}
      </section>

      <section className="mt-6 card p-5">
        <h2 className="font-bold text-heading">Yang boleh diisi nanti<Info>Kondisi keuangan, potensi diri (SWOT, minat, People Style), target, dan kebiasaan. Tidak wajib sekarang. EClub akan menyarankan satu per satu, pelan-pelan.</Info></h2>
        <Link href="/journey#nanti" className="mt-2 inline-block text-sm font-semibold text-brand">
          Lihat daftarnya ›
        </Link>
      </section>

      <section className={`mt-6 mb-16 rounded-3xl p-6 text-center lg:mb-0 ${done ? "border border-success/30 bg-success/5" : "bg-brand text-white shadow-lift"}`}>
        {done ? (
          <>
            <p className="text-lg font-bold text-success">✓ Anda sudah siap</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">Buka Hari ini setiap pagi. Itu saja sudah cukup untuk mulai.</p>
            <Link href="/today" className="btn-primary mt-4 py-3">
              Buka Hari ini <ArrowRight className="h-4 w-4" />
            </Link>
          </>
        ) : (
          <>
            <Sparkles className="mx-auto h-7 w-7 text-gold" />
            <p className="mt-2 text-lg font-bold">Siap mulai?</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-white/75">Tekan tombol di bawah. Setup selesai, Teman Tumbuh Anda bangun, dan mulai besok EClub langsung membuka Hari ini.</p>
            <form action={ackStep} className="mt-4">
              <input type="hidden" name="step" value="ritme" />
              <input type="hidden" name="next" value="/dashboard" />
              <PendingButton className="btn-gold w-full py-3 sm:w-auto">Saya paham, bangunkan Teman Tumbuh ✓</PendingButton>
            </form>
          </>
        )}
      </section>
    </>
  );
}
