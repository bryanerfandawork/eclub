import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { getSettings } from "@/lib/plans";
import { waCreditCost } from "@/lib/pro-ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panduan Asisten WhatsApp", description: "Cara mencatat keuangan, rencana, kebiasaan, dan syukur EClub cukup lewat WhatsApp." };

const STEPS: { icon: string; title: string; say: string[]; note: string }[] = [
  { icon: "💸", title: "Catat uang masuk & keluar", say: ["bensin 20rb, makan siang 25rb", "jualan 350rb", "catat gaji 5jt masuk BCA", "catat kemarin beli sayur 25rb"], note: "Boleh banyak sekaligus, pisahkan dengan koma. Sebut nama kantong (BCA, OVO, tunai) kalau perlu. Tanpa transaksi hari ini? Kirim nihil." },
  { icon: "📝", title: "Tambah rencana hari ini", say: ["rencana: telepon supplier, kirim 5 paket"], note: "Rencana langsung muncul di halaman Hari ini." },
  { icon: "✅", title: "Tandai selesai", say: ["selesai 1", "selesai 1 3", "selesai supplier", "selesai"], note: "Nomornya mengikuti daftar terakhir yang Anda terima. Setelah ada yang selesai, EClub mengirim daftar barunya karena nomornya berubah. Berlaku untuk rencana pribadi, Aktivitas sendiri, dan poin checklist. Tugas Aktivitas bersama tim diselesaikan lewat tombol Pekerjaan Selesai di aplikasi (isi catatan, bukti & uang): balasan WA memberi link langsung. Kirim selesai saja untuk melihat daftar yang belum selesai. Poin checklist yang wajib bukti (foto, link, lokasi, dll.) diisi lewat aplikasi: balasan WA memberi link langsung ke isiannya." },
  { icon: "🔁", title: "Centang kebiasaan", say: ["centang olahraga", "centang semua"], note: "Kirim centang saja untuk melihat daftar kebiasaan Anda." },
  { icon: "🙏", title: "Tulis syukur", say: ["syukur: anak sehat, ada pelanggan baru"], note: "Masuk ke catatan syukur hari ini." },
  { icon: "🔔", title: "Pasang pengingat", say: ["ingatkan internet tiap tanggal 5 350rb", "ingatkan pajak motor 12 maret tiap tahun"], note: "Tersimpan di menu Pengingat. Anda diingatkan di tanggalnya." },
];

export default async function PanduanWaPage() {
  const s = await getSettings();
  const waCost = waCreditCost(s);
  const wa = String(s.admin_whatsapp ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
  return (
    <PublicShell>
      <article className="mx-auto max-w-2xl">
        <p className="eyebrow">Asisten WhatsApp · EClub Pro AI</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-heading">Cukup balas WA, EClub yang mencatat</h1>
        <p className="mt-4 leading-relaxed text-ink">
          Tidak sempat membuka aplikasi? Kirim pesan ke nomor EClub dari nomor WhatsApp yang tersimpan di Profil Anda. Setiap pagi Anda juga mendapat daftar kerja hari ini, ditambah yang terlewat (ditandai ⚠️), lengkap dengan link penting.
        </p>

        <section className="card mt-6 p-5">
          <h2 className="font-bold text-heading">Sebelum mulai</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-ink">
            <li>Pastikan nomor WhatsApp tersimpan dan notifikasi WA diizinkan di <Link href="/profile" className="font-semibold text-brand">Profil</Link>.</li>
            <li>Simpan nomor EClub{wa ? ` (+${wa})` : ""} di kontak HP Anda.</li>
            {waCost > 0 && <li>Setiap pesan yang diproses memakai <b>{waCost} Kredit AI</b> dari kuota bulanan Pro AI Anda. Pesan <b>menu</b>, <b>stop pagi</b>, dan <b>mulai pagi</b> gratis. Sisa kredit terlihat di <Link href="/beli/kredit" className="font-semibold text-brand">Kredit AI</Link>.</li>}
            <li>Uang masuk dan keluar cukup ditulis apa adanya, misalnya <b>bensin 20rb</b>. Untuk yang lain, <b>awali dengan kata perintah</b>: rencana, selesai, centang, syukur, ingatkan, nihil, atau menu. Pertanyaan dan pesan lain dibalas oleh tim EClub, bukan bot.</li>
          </ol>
        </section>

        <div className="mt-6 space-y-4">
          {STEPS.map((x) => (
            <section key={x.title} className="card p-5">
              <h2 className="font-bold text-heading">
                {x.icon} {x.title}
              </h2>
              <ul className="mt-2 space-y-1">
                {x.say.map((t) => (
                  <li key={t} className="rounded-lg bg-paper px-3 py-1.5 font-mono text-sm text-ink">{t}</li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-muted">{x.note}</p>
            </section>
          ))}
        </div>

        <section className="card mt-6 p-5 text-sm">
          <h2 className="font-bold text-heading">☀️ Ringkasan pagi</h2>
          <p className="mt-1 text-ink">Dikirim setiap pagi: tantangan yang sedang berjalan (lengkap dengan jam sholat bila tantangannya sholat), acara hari ini, rencana & tugas hari ini, yang terlewat (⚠️), dan kebiasaan. Balas langsung dengan nomornya, misalnya <b>selesai 2</b>.</p>
          <p className="mt-2 text-muted">Tidak ingin menerimanya? Balas <b>stop pagi</b>. Ingin lagi? Balas <b>mulai pagi</b>.</p>
        </section>

        <section className="card mt-6 p-5 text-sm">
          <h2 className="font-bold text-heading">Yang perlu tetap lewat aplikasi</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
            <li>Mengubah atau menghapus catatan keuangan (buka Keuangan &gt; Riwayat).</li>
            <li>Talangan (biaya usaha dibayar uang pribadi), modal, pinjaman, utang-piutang, dan pindah dana antar kantong.</li>
            <li>Tugas Aktivitas yang mewajibkan bukti hasil kerja.</li>
          </ul>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          {wa && (
            <a href={`https://wa.me/${wa}?text=${encodeURIComponent("menu")}`} target="_blank" rel="noopener noreferrer" className="btn bg-success text-white hover:brightness-110">
              <MessageCircle className="h-4 w-4" /> Buka chat EClub
            </a>
          )}
          <Link href="/paket#pro-ai" className="btn-ghost">Lihat paket Pro AI</Link>
        </div>
      </article>
    </PublicShell>
  );
}
