import { Info } from "@/components/info";
import Link from "next/link";
import { ArrowRight, Check, Crown, Lock, Sparkles } from "lucide-react";
import { getAccount, isAdmin } from "@/lib/plans";

export const metadata = { title: "Peta alur Bisnisku" };

/** Simpul peta alur (urutan = arah putaran). */
const NODES = [
  { e: "🧺", t: "Bahan & resep", d: "HPP per pcs", href: "/bisnis/produksi" },
  { e: "🏭", t: "Produksi", d: "tugas di Aktivitas", href: "/bisnis/produksi" },
  { e: "📦", t: "Stok", d: "bertambah otomatis", href: "/bisnis/stok" },
  { e: "🛒", t: "Jual", d: "Kasir & Etalase", href: "/bisnis/kasir" },
  { e: "💰", t: "Keuangan", d: "banyak buku", href: "/keuangan?w=business" },
  { e: "👥", t: "Gaji & biaya", d: "slip otomatis", href: "/bisnis/gaji" },
  { e: "📊", t: "Laba & pajak", d: "omzet, HPP, laba", href: "/bisnis/laporan" },
  { e: "🤲", t: "Bagi laba", d: "berbagi, darurat, harian", href: "/bisnis/laporan#bagi-laba" },
];

const STEPS = [
  { t: "Buat bisnis & produk", d: "Isi nama usaha, lalu produk + harga jual. Pilih kantong utama tempat uang masuk.", href: "/bisnis/produk" },
  { t: "Hubungkan tim & buku", d: "Di Terhubung, centang Aktivitas (Produksi, Marketing) dan buku keuangan bisnis. Bisnis milik orang lain? Pilih \"Saya hanya mengelola\".", href: "/bisnis/terhubung" },
  { t: "Isi bahan & resep", d: "Masukkan bahan baku + harganya, lalu resep tiap produk. HPP, untung per pcs, dan margin muncul sendiri.", href: "/bisnis/produksi" },
  { t: "Atur batas stok", d: "Di Stok, isi batas minimum. Saat stok menyentuh batas, tim produksi dapat notifikasi (HP/WA/email) + usulan produksi.", href: "/bisnis/stok" },
  { t: "Produksi → konfirmasi", d: "Usulan jadi tugas di Aktivitas produksi. Setelah selesai, tim mengisi jumlah yang jadi: stok bertambah, bahan berkurang.", href: "/bisnis/produksi" },
  { t: "Atur shift tim", d: "Buat shift pagi atau sore dan pilih orangnya: kasir, stok, dapur, siapa saja. Mereka menekan Mulai sekali untuk Kasir dan tugas, lalu Selesai saat pulang, dari HP masing-masing. Lupa? HP-nya diingatkan, dan jam pulangnya bisa dipilih.", href: "/bisnis/shift" },
  { t: "Jualan", d: "Pakai Kasir di HP atau Etalase online. Pilih cara bayar, kirim nota ke WhatsApp atau cetak. Stok berkurang dan uang masuk Keuangan tanpa ketik ulang. Kasir salah input? Ia minta ubah, Anda yang ACC. Pesanan perlu dikerjakan tim? Tekan Tambahkan ke Aktivitas.", href: "/bisnis/kasir" },
  { t: "Baca laporan & bagi laba", d: "Lihat omzet, HPP, laba, perkiraan pajak. Satu klik membagi laba ke pos berbagi, dana darurat, kebutuhan harian, dan tabungan mimpi.", href: "/bisnis/laporan" },
  { t: "Lengkapi izin", d: "Checklist NIB, halal, PIRT, BPOM, merek sesuai kategori usaha. Pro AI menilai kesiapan dan izin yang perlu diurus.", href: "/bisnis/legal" },
];

const TIERS = [
  { k: "Gratis", icon: Lock, items: ["Lihat peta alur & tutorial ini", "Lihat contoh di Etalase Bisnis", "Bisa ikut kerja di bisnis orang lain: mulai dan selesai shift, kasir, stok"] },
  { k: "Plus", icon: Crown, items: ["Bisnis terhubung penuh (sampai 3 bisnis)", "Banyak Aktivitas & buku keuangan per bisnis", "Produk bervarian & paket hemat (bundling)", "Pesanan jadi tugas tim, dengan catatan per barang", "Bahan, resep, HPP, produksi, stok otomatis", "Notifikasi HP/WA/email + pengingat berjenjang", "Shift tim, uang laci, nota WA & printer Bluetooth", "Laporan laba, perkiraan pajak, bagi laba 1 klik", "Checklist perizinan per kategori", "Mode \"saya hanya mengelola\""] },
  { k: "Pro AI", icon: Sparkles, items: ["Semua fitur Plus, bisnis tanpa batas", "Saran paket hemat dari penjualan Anda", "Langkah kerja pesanan disusun AI", "Analisis Bisnis AI: 3 strategi berikutnya, termasuk jam ramai dan selisih uang laci", "Analisa kelayakan pasar & perizinan dengan AI", "Insight gaji karyawan dengan AI"] },
];

export default async function AlurPage() {
  const account = await getAccount();
  const plus = account.plan === "plus" || isAdmin(account.role);
  const R = 42; // radius dalam persen
  return (
    <>
      <div className="mb-5">
        <p className="eyebrow">Bisnisku</p>
        <h1 className="text-2xl font-bold text-heading">Peta alur bisnis terhubung<Info>Semua bagian bisnis Anda berputar dalam satu lingkaran, dan pusatnya adalah mimpi Anda. Catat sekali di satu tempat, bagian lain terisi sendiri.</Info></h1>
      </div>

      <section className="card overflow-hidden p-4 sm:p-6">
        <div className="relative mx-auto aspect-square w-full max-w-[560px]">
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#c9a24a" /></marker>
            </defs>
            <circle cx="50" cy="50" r={R} fill="none" stroke="#efe2c6" strokeWidth="1.6" />
            {NODES.map((_, i) => {
              const a0 = ((i + 0.32) / NODES.length) * 2 * Math.PI - Math.PI / 2;
              const a1 = ((i + 0.68) / NODES.length) * 2 * Math.PI - Math.PI / 2;
              return <path key={i} d={`M ${50 + R * Math.cos(a0)} ${50 + R * Math.sin(a0)} A ${R} ${R} 0 0 1 ${50 + R * Math.cos(a1)} ${50 + R * Math.sin(a1)}`} fill="none" stroke="#c9a24a" strokeWidth="1.2" markerEnd="url(#ar)" />;
            })}
            {NODES.map((_, i) => {
              const a = (i / NODES.length) * 2 * Math.PI - Math.PI / 2;
              return <line key={`l${i}`} x1="50" y1="50" x2={50 + (R - 9) * Math.cos(a)} y2={50 + (R - 9) * Math.sin(a)} stroke="#f3e9e7" strokeWidth="0.5" strokeDasharray="1 1.5" />;
            })}
          </svg>
          <div className="absolute left-1/2 top-1/2 grid h-[30%] w-[30%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_30%,#a83430,#8b2220_60%,#4d1110)] p-2 text-center text-white shadow-lift">
            <div>
              <p className="text-2xl sm:text-3xl">✨</p>
              <p className="text-xs font-extrabold sm:text-base">Mimpi Anda</p>
              <p className="hidden text-[10px] text-white/75 sm:block">laba menabung untuk mimpi → semangat kerja lagi</p>
            </div>
          </div>
          {NODES.map((n, i) => {
            const a = (i / NODES.length) * 2 * Math.PI - Math.PI / 2;
            return (
              <Link key={n.t} href={n.href} className="absolute flex w-[23%] -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl border border-line bg-white p-1.5 text-center shadow-soft transition hover:-translate-y-[55%] hover:border-brand/40 sm:p-2" style={{ left: `${50 + R * Math.cos(a)}%`, top: `${50 + R * Math.sin(a)}%` }}>
                <span className="text-lg sm:text-2xl">{n.e}</span>
                <span className="text-[10px] font-bold leading-tight text-heading sm:text-xs">{n.t}</span>
                <span className="hidden text-[10px] leading-tight text-muted sm:block">{n.d}</span>
              </Link>
            );
          })}
        </div>
        <p className="mt-3 text-center text-xs text-muted">Ketuk tiap lingkaran untuk membuka bagiannya. Legal & izin menjaga seluruh putaran tetap aman.</p>
      </section>

      <section className="mt-5">
        <h2 className="text-lg font-bold text-heading">Tutorial 8 langkah</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.t}>
              <Link href={plus ? s.href : "/paket"} className="card flex h-full gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-heading">{s.t}</span>
                  <span className="mt-0.5 block text-sm text-muted">{s.d}</span>
                </span>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 grid gap-3 md:grid-cols-3">
        {TIERS.map((t) => (
          <div key={t.k} className={`card p-5 ${t.k === "Plus" ? "border-gold ring-2 ring-gold/30" : ""}`}>
            <p className="flex items-center gap-2 font-bold text-heading"><t.icon className="h-4 w-4 text-gold" /> {t.k}</p>
            <ul className="mt-2 space-y-1.5 text-sm">{t.items.map((x) => <li key={x} className="flex gap-1.5"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />{x}</li>)}</ul>
          </div>
        ))}
      </section>
      {!plus && (
        <div className="mt-5 text-center">
          <Link href="/paket" className="btn-gold"><Crown className="h-4 w-4" /> Coba Bisnisku dengan Plus</Link>
        </div>
      )}
    </>
  );
}
