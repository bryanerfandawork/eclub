import Link from "next/link";
import { ArrowRight, Check, Crown, Lock, Sparkles } from "lucide-react";
import { WA_GROUP, waGroupsOn } from "@/lib/wa-group";
import { PageHeader } from "@/components/ui";
import { TrialCard } from "@/components/trial-card";
import { getTrial } from "@/lib/trial";
import { getFaith } from "@/lib/ikhtiar-server";
import { couponInfo, getAccount, getSettings, isAdmin, quranOn } from "@/lib/plans";
import { aiConfigured } from "@/lib/ai";
import { myShare } from "@/lib/share";

export const metadata = { title: "Fitur Plus" };

type Item = [emoji: string, title: string, desc: string, href: string];

/**
 * "Lihat fitur Plus": satu pintu untuk akun Gratis (Tampilan Sederhana) melihat semua fitur yang
 * tidak tampil di menunya. Setiap kartu membuka halamannya (fitur terkunci menampilkan PlusLock + Trial).
 * Jaga tetap sinkron dengan menu lengkap (nav-config sidebarNav), landing, dan halaman Paket.
 */
export default async function FiturPlusPage() {
  const [trial, acc, settings, share, faith] = await Promise.all([getTrial(), getAccount(), getSettings(), myShare(), getFaith()]);
  // Isi yang khas Islam tidak ditawarkan kepada yang memilih agama lain.
  const islami = !faith || faith === "islam";
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const ai = aiConfigured();
  const coupon = couponInfo(settings);

  const groups: { title: string; note: string; items: Item[]; pro?: boolean }[] = [
    {
      title: "Kerja bareng tim",
      note: "Untuk usaha, project, kuliah, komunitas, pengajian, atau keluarga.",
      items: [
        ["📁", "Aktivitas bersama tim", "Aktivitas sendiri sudah gratis. Dengan Plus, tekan Ajak tim: bagi tugas, pantau progres, laporan, dan rapat (anggota gratis tetap bisa ikut).", "/tim"],
        ["📝", "Catatan rapat", "Siapa hadir, durasi, keputusan. Tindak lanjut langsung jadi tugas & ringkasan terkirim ke peserta.", "/tim"],
        ["⏱️", "Timer kerja & presensi", "Tombol Mulai kerjakan menyalakan timer. Jam kerja tiap orang & presensi harian masuk Progres dan laporan.", "/tim"],
        ["📍", "Lokasi kerja", "Tim hanya bisa mulai kerja di sekitar tempat yang Anda tentukan. Untuk tugas dan shift, bisa dimatikan kapan saja.", "/tim"],
        ["✅", "Checklist bergrup + bukti", "Poin per grup dengan CC & deadline, wajib bukti foto/video/link/lokasi.", "/tim"],
        ["🟡", "ACC atasan", "Anggota tekan Pekerjaan Selesai: bukti, catatan & uang masuk ke atasan jadi satu paket. Setujui (bisa sekaligus) atau Kembalikan. Bisa per tugas.", "/tim"],
        ["📣", "Papan pengumuman", "Info penting tampil paling atas di aktivitas dan di Hari ini semua anggota. Lihat siapa yang belum baca, ingatkan sekali tekan.", "/tim"],
        ["🕔", "Sisa pekerjaan tidak hilang", "Tiap poin checklist yang belum selesai dipilih kelanjutannya: dilanjutkan, dititipkan, tidak dikerjakan, atau ada kendala. Sisanya otomatis masuk ke pekerjaan berikutnya.", "/tim"],
        ["📌", "Tindak lanjut di laporan", "Selesai melapor, tulis langkah berikutnya untuk siapa saja di tim + deadline. Muncul di Hari ini orangnya sampai beres.", "/tim"],
        ["💰", "Uang dari tugas", "1 buku keuangan untuk beberapa aktivitas. Tim isi uang masuk/keluar saat tugas selesai, tanpa lihat saldo. Laporan uang banyak item sekaligus: Anda tinggal ACC atau minta revisi, termasuk QRIS yang masuk rekening pribadi.", "/tim"],
        ["📄", "Laporan untuk atasan", "PDF & PowerPoint rapi sekali klik, bisa dikirim otomatis tiap minggu/bulan.", "/tim"],
        ["🗓️", "Acara + Google Calendar", "Undang orang, pengingat otomatis, muncul di kalender HP bersama event dan mentoring Anda. Gratis: melihat semua jadwal dan ikut undangan.", "/tim/acara"],
        ["🕰️", "Linimasa ala Path", "Bagikan momen ke 150 teman dekat: foto, check-in lokasi asli, sama siapa, musik/buku/film, tidur/bangun, dan capaian otomatis, plus saran masuk ke CV, Acara & Keuangan. Komentar & tambah teman. Gratis: lihat + reaksi.", "/tim/linimasa"],
      ],
    },
    {
      title: "Keuangan lengkap",
      note: "Bukan cuma catat, tapi tahu kondisi uang yang sebenarnya.",
      items: [
        ["📊", "Laporan keuangan", "Lengkap untuk bank, partner, atau akuntan: laba rugi, arus kas, neraca, umur piutang, perbandingan, dan rekening koran. Semua buku, periode bebas, PDF/Excel. Gratis: laporan 1 halaman Pribadi bulan ini.", "/keuangan/laporan"],
        ["💎", "Kekayaan bersih", "Aset, emas, saham, dan utang dalam satu angka.", "/keuangan/kekayaan"],
        ["🏷️", "Kategori sendiri tanpa batas", "Buat kategori pemasukan & pengeluaran sesuai hidup Anda, lengkap dengan ikon. Gratis: beberapa kategori.", "/keuangan/kategori"],
        ["🤝", "Kas bersama & buku keluarga", "Catat uang bersama pasangan, keluarga, atau komunitas.", "/keuangan"],
      ],
    },
    {
      title: "Bisnisku",
      note: "Untuk Anda yang punya usaha.",
      items: [
        ["🧩", "Tim mengusulkan produk", "Beri peran Produk ke anggota tim. Mereka mengajukan produk baru atau minta hapus, Anda tinggal Setujui atau Tolak.", "/bisnis/produk"],
        ["🧾", "Kasir di HP", "Cepat saat ramai, nota berlogo yang desainnya bisa Anda atur. Semua jualan terekam, kasir ubah transaksi harus ACC Anda.", "/bisnis/kasir"],
        ["🕒", "Shift tim", "Sekali tekan mulai untuk Kasir dan tugas, diingatkan di HP saat mulai dan saat pulang, tenggang waktu bisa diatur. Jadwal, jam kerja, dan uang laci per orang. Berlaku untuk semua peran, bukan hanya kasir.", "/bisnis/shift"],
        ["👕", "Produk & varian", "Ukuran, warna, atau rasa sesuai jenis produknya. Unggah puluhan produk sekaligus dari foto.", "/bisnis/produk"],
        ["🎁", "Paket hemat", "Gabungkan beberapa produk jadi satu paket. Stoknya mengikuti isinya.", "/bisnis/produk"],
        ["📦", "Stok barang", "Tahu barang dan ukuran yang hampir habis.", "/bisnis/stok"],
        ["🏭", "Produksi & HPP otomatis", "Resep bahan menghitung HPP. Stok menipis → tim produksi diberi tahu, selesai → stok bertambah sendiri.", "/bisnis/produksi"],
        ["🔗", "Bisnis terhubung penuh", "Banyak Aktivitas (produksi, marketing) & buku keuangan dalam satu bisnis. Bisa \"hanya mengelola\".", "/bisnis/alur"],
        ["⚖️", "Pajak, zakat & izin", "Perkiraan pajak, bagi laba sekali klik ke buku & mimpi, checklist NIB, halal, PIRT, BPOM.", "/bisnis/legal"],
        ["🏪", "Etalase online", "Toko online sendiri lengkap dengan jam buka, galeri, promo, dan ulasan. Pesanan masuk lewat WhatsApp.", "/bisnis"],
        ["📈", "Laporan usaha", "Laba, produk terlaris, dan pelanggan setia.", "/bisnis/laporan"],
        ["👥", "Banyak usaha & tim", "Pantau semua usaha dari satu tempat. Ketuk anggota tim untuk bagi tugas, atau jadikan kasir dari HP sendiri.", "/bisnis/tim"],
        ["💸", "Gaji & slip karyawan", "Bayar gaji sekali tekan, slip PDF langsung sampai ke HP karyawan.", "/bisnis/gaji"],
      ],
    },
    {
      title: "Kenali diri lebih dalam",
      note: "Supaya langkah Anda sesuai dengan diri Anda.",
      items: [
        ["🧭", "Kesimpulan lengkap Growth Compass", "Kelima tes digabung, lalu dihubungkan dengan mimpi, bisnis, keuangan, dan kegiatan Anda. Lengkap dengan 3 langkah. Gratis: hanya Growth Stage dan 1 langkah.", "/siapa-saya"],
        ["🌟", "Talent Type", "Kenali bakat bawaan Anda, lengkap dengan jebakan uang, ide penghasilan, rekan pelengkap, dan rencana 4 minggu.", "/jalur-rezeki"],
        ["💺", "People Style", "Kenali cara Anda menghadapi orang lain.", "/gaya-diri"],
        ["🛠️", "Business Skills", "Ukur keterampilan usaha Anda.", "/assessment/8-wheel-entrepreneur"],
        ["❤️", "Life Balance", "Cek keseimbangan hidup Anda setiap bulan.", "/wheel-of-life"],
        ["🃏", "Kartu Karakter lengkap", "Jenis karakter & kekuatan usaha ikut mengisi Kartu Karakter di Taman Tumbuh.", "/dashboard#karakter"],
        ["💡", "Peta Income 6 bulan & ide penghasilan", "Lihat perkembangan tiap sumber uang dan 9 ide yang cocok untuk Anda. Gratis: peta bulan ini.", "/income"],
      ],
    },
    {
      title: "Lebih leluasa",
      note: "Batas paket gratis dibuka.",
      items: [
        ["⏰", "Pengingat tanpa batas", "Langganan, pajak, SIM, sewa: diingatkan sejak H-30, diulang sampai ditekan Selesai, ulangan custom dan kategori sendiri. Gratis: 1 pengingat, hari H saja.", "/pengingat"],
        ["🤝", "Utang & piutang usaha tanpa batas", "Utang supplier, sewa, kasbon, dan pelanggan yang belum bayar. Diingatkan H-3, H-1, hari H, dan saat lewat tempo, tagih lewat WhatsApp. Gratis: 2 catatan aktif.", "/keuangan/tagihan"],
        ["📋", "Ringkasan buku per orang", "Uang masuk, keluar, saldo, modal, utang, dan piutang per orang, untuk periode apa saja. Gratis: ringkasan bulan ini.", "/keuangan/ringkasan"],
        ["🧾", "Rekap klaim uang pribadi", "Uang pribadi yang dipakai usaha (bayar listrik, meminjamkan ke kas) terinci per bulan, siap dikirim ke pemilik usaha lewat PDF atau WhatsApp. Gratis: catat talangan, pinjaman, dan modal, lalu lihat totalnya.", "/keuangan/klaim"],
        ["🤝", "Mimpi Bersama", "Ajak teman atau keluarga lewat username (sampai 10 orang per mimpi) untuk liburan, perjalanan ibadah, atau kado patungan. Tiap orang catat setoran & lokasi uangnya, lihat siapa sudah nabung berapa, patungan adil per bulan, dan langkah bersama. Akun Gratis tetap bisa diajak dan ikut menabung.", "/goals"],
        ["🎯", "Beberapa target sekaligus", "Target jualan dan target uang untuk tiap mimpi, dibandingkan dengan bulan lalu. Target jualan bisa otomatis jadi tugas setiap hari. Gratis: 1 target.", "/target"],
        ["🔥", "Tantangan tanpa batas waktu", "Jalankan 3 tantangan sekaligus (misalnya diet 6 bulan sambil menabung 40 hari), atur lamanya dalam hari, bulan, atau tahun, dan tulis tantangan sendiri. Gratis: 1 tantangan, 7 hari, dari daftar.", "/tantangan"],
        ["🔔", "Pengingat tantangan lebih lengkap", "Sampai 3 jam pengingat per tantangan, dan diingatkan 5 sampai 15 menit sebelum waktu sholat supaya sempat ke masjid. Gratis: 1 jam pengingat, dan waktu sholat tepat saat masuk waktu.", "/tantangan"],
        ["💛", "Bagikan hasil tantangan", "Ceritakan tantangan yang selesai ke teman dekat di Linimasa. Ibadah tetap pribadi. Gratis: simpan ceritanya ke Diary.", "/tantangan"],
        ["📑", "Laporan PDF tantangan", "Perjalananmu dalam satu berkas rapi: keteraturan per bulan, temuan, perasaan, catatan, dan rencana berikutnya. Gratis: evaluasi tampil di aplikasi.", "/tantangan"],
        ["🌅", "Layar Mulai Hari", "Setiap pagi Teman Tumbuh menyapa: tema hari itu, misi hari ini, api semangat, dan hadiah kejutan poin.", "/today"],
        ["🍯", "Poin dari semua camilan", "Belajar dan langkah mimpi memberi camilan berpoin untuk Teman Tumbuh. Plus mengambil poin semuanya, Gratis 1 camilan per hari.", "/dashboard#taman-avatar"],
        ["🛍️", "Belanja di Toko Avatar", "Tukar poin dengan peci, mahkota, kacamata, baju (jersey, batik, jas), gerakan baru, dan barang koleksi untuk Teman Tumbuh.", "/avatar/toko"],
        ["📿", "Ikhtiar Langit lengkap", `Amalanku tanpa batas: semua doa dan amalan untuk hajatmu dipantau setiap hari, dengan riwayat 30 hari. ${islami ? "Penghitung untuk semua bacaan: shalawat 1.000x, Nariyah, Munjiyat, dzikir pagi dan petang, dzikir sesudah sholat susunan lengkap, serta doa untuk mimpi." : "Penghitung untuk semua bacaan sesuai agama yang Anda pilih, serta doa untuk mimpi."} Jumlah bebas, bisa dijeda dan dilanjutkan. Bacaan sendiri dan pengingat tanpa batas, sampai 3 jam per bacaan. Gratis: semua teks dan saran, 3 amalan di Amalanku, ${islami ? "dzikir 33x, pengingat sholat, " : "bacaan dasar, "}1 bacaan sendiri, dan 1 pengingat.`, "/amalan"],
        ...(quranOn(settings) && islami ? [["📖", "Al-Qur'an: arti per kata, tajwid berwarna, rencana khatam", "Pahami setiap kata yang dibaca, dan lihat hukum bacaannya lewat warna, untuk 30 juz. Tentukan mau khatam kapan, misalnya 30 hari. Halaman per harinya dihitung sendiri dan menyesuaikan kalau ada hari yang terlewat. Tulis catatan di setiap ayat, simpan ayat tanpa batas, dan lihat semua riwayat baca. Gratis: membaca 30 juz, arti, suara, tanda berhenti, bacaan rutin dan surat lain yang tercatat terpisah, target harian, 5 ayat tersimpan, riwayat 7 hari, panduan cara membaca tajwid, serta arti per kata dan tajwid di Al-Fatihah dan juz 30.", "/amalan?tab=quran"] as [string, string, string, string]] : []),
        ["🤲", "Game Doa & Afirmasi", "Ucapkan atau ketuk, avatarmu ikut bermain: 5 permainan (lompat, potong buah, panah balon, tangkap bintang, balon terbang), semua level, plus Laporan Amalan 7 hari. Gratis: melihat pilihannya.", "/amalan?tab=main"],
        ["📔", "Diary tanpa batas", "Tulis sepuasnya dengan 7 desain kertas (bergaris, polos, titik-titik, kotak, kertas lawas, pastel, malam), cari catatan, sematkan, Kilas Balik seminggu/sebulan/setahun lalu, simpan ke Jurnal Syukur, dan bagikan ke Linimasa bila mau. Gratis: 20 catatan/bulan, kertas bergaris & polos.", "/diary"],
        ["🎨", "Halaman Kreatif tanpa batas", "Jurnal gambar di Diary: stabilo, crayon & kuas, 36 warna + warna bebas, tebal bebas, semua stiker (kata semangat, alam, hewan, makanan, usaha, ibadah), selotip hias, potongan kertas, tempel foto. Bagikan ke Linimasa atau Komunitas, unduh tanpa tanda.", "/diary"],
        ["💬", "Cerita ke Tumbu jadi laporan", "Cerita ke avatar di Taman langsung mengisi laporan: kebiasaan dicentang, rencana yang sudah dikerjakan ditandai selesai, rencana baru, dan catatan uang. Dicek dulu sebelum disimpan.", "/dashboard#taman-avatar"],
        ["🤸", "Gerakan spesial avatar", "Salto, joget, dan terbang untuk Teman Tumbuh, selain lompat, putar, dan goyang yang gratis.", "/dashboard"],
        ["🪙", "Tukar Koleksi & kirim hadiah", "Tawarkan dan tukar barang koleksi dengan member lain memakai poin (pemilik menerima 90%), dan hadiahkan barang ke teman lewat username. Poin hanya untuk main, tidak bisa diuangkan.", "/avatar/tukar"],
        ["🌾", "Jalur emas Musim", "Setiap 3 bulan, capai target musim dan ambil hadiah tambahan +150 poin.", "/dashboard#musim"],
        ["🗺️", "Semua tahap terbuka", "Seluruh tahap perjalanan di kartu Tahap saya terbuka untuk Teman Tumbuh Anda.", "/dashboard#tahap"],
        ["☁️", "Backup otomatis ke Google Drive", "Semua data tersimpan sendiri sebagai Excel rapi di Drive Anda setiap hari, minggu, atau bulan, saat Anda tidur. Catatan lama tidak pernah dihapus selama berlangganan. Gratis: backup manual kapan saja.", "/backup#otomatis"],
        ["🃏", "Kartu geser pilihan sendiri", "Pilih sampai 10 kartu rekap di Hari ini dan urutkan sendiri: bisnis, tagihan, stok, acara, target, pengingat, dan lainnya. Gratis: Pekan ini, Keuangan, Ikhtiar, dan Hasil tes dengan susunan tetap.", "/today"],
        ["🌤️", "Jam Panduan hari sesuai Anda", "Masuk kerja siang atau shift malam? Atur sendiri kapan pagi, kerja fokus, urusan tim, dan malam dimulai. Gratis: Sekarang ngapain?, 4 bagian hari, dan memilih hal penting.", "/panduan-hari"],
        ["🍅", "Pomodoro 50/10 & semua musik", "Fokus 50 menit lalu istirahat 10, ditemani lofi, up-beat, ombak, atau hutan. Berlaku juga untuk tim Anda saat shift. Gratis: 25/5 dengan suara hujan.", "/fokus"],
        ["⏰", "Mimpi diingatkan setiap hari", "Pilih waktu luang, lalu HP mengingatkan satu langkah kecil untuk mimpi Anda. Jejak 30 hari terlihat. Gratis: langkah harian dan jejak 7 hari, tanpa pengingat.", "/today#mimpi"],
        ["✨", "Mimpi & kebiasaan tetap tanpa batas", "Setiap mimpi punya gambar atau fotonya sendiri. Semua tantangan yang selesai bisa menjadi kebiasaan tetap.", "/goals/baru"],
        ["📄", "CV Saya", "CV rapi dari perjalanan Anda, siap dibagikan.", "/profile/cv"],
        ...(waGroupsOn(settings).includes("member") ? [["🌱", `Grup WhatsApp ${WA_GROUP.member.name}`, "Grup khusus member Plus dan Pro AI: bertanya, saling menyemangati, dan tahu kabar baru lebih dulu. Gratis: komunitas umum.", "/komunitas"] as Item] : []),
        ["🎁", "Ajak teman, dapat komisi", `Dapat ${share.rate}% dari setiap pembelian teman Anda, dan lihat peringkat Anda di papan.`, "/affiliate"],
      ],
    },
  ];
  if (ai) {
    groups.push({
      title: "EClub Pro AI",
      note: "Semua fitur Plus, ditambah asisten AI pribadi.",
      pro: true,
      items: [
        ["💬", "Cukup cerita", "Rencana, catatan uang, kebiasaan, dan syukur tersusun sendiri.", "/asisten"],
        ["📸", "Foto nota", "Foto struk belanja, langsung jadi catatan per barang.", "/asisten"],
        ["📊", "Laporan keuangan dijelaskan AI", "Isi laporan dijelaskan dengan bahasa sehari-hari, lengkap dengan dua saran (1 kredit).", "/keuangan/laporan"],
        ["📱", "Asisten WhatsApp", "Catat dan dapat ringkasan pagi lewat WhatsApp, termasuk tantangan dan jam sholat hari ini.", "/panduan-wa"],
        ["🧾", "Foto nota jadi utang usaha", "Foto nota supplier, nama toko, sisa bayar, dan jatuh temponya terisi sendiri.", "/keuangan/tagihan"],
        ["🔔", "Pengingat terisi sendiri", "Tulis satu kalimat atau foto tagihan/STNK. Pengingat juga ikut di ringkasan pagi WhatsApp.", "/pengingat"],
        ["🤗", "Tumbu membalas pakai AI", "Avatar memahami cerita bebasmu dan membalas lebih pribadi, sambil menyiapkan isian laporan (1 kredit per cerita).", "/dashboard#taman-avatar"],
        ["📔", "Diary dibaca AI (bila Anda mau)", "Dari satu catatan Diary: ceritakan ke Teman Cerita AI, atau minta AI menyusunnya jadi rencana, kebiasaan & syukur.", "/diary"],
        ["✍️", "AI baca tulisan tangan", "Halaman Kreatif yang ditulis tangan dibaca AI jadi teks (bisa dicari & dijadikan rencana), plus kata penyemangat untuk stiker (1 kredit).", "/diary"],
        ["🕰️", "Rangkuman Linimasa bulanan", "AI merangkai cerita 30 hari terakhir dari momen Linimasa Anda (1 sesi coach).", "/tim/linimasa?tab=saya"],
        ["🤲", "Afirmasi pribadi AI", "Afirmasi dari mimpi dan tugasmu hari ini, langsung dimainkan di Game Doa & Afirmasi (1 kredit).", "/amalan?tab=main"],
        ["🌤️", "AI mengusulkan hari Anda", "Dari daftar yang sudah ada, AI memilih 1 sampai 3 hal terpenting beserta alasannya, dan membaca kapan Anda paling fokus (1 kredit).", "/panduan-hari"],
        ["🎯", "Ulasan AI untuk Tantangan", "AI membaca laporan dan catatanmu, lalu menulis apa yang sudah kuat, apa yang perlu dijaga, dan rencana berikutnya.", "/tantangan"],
        ["💎", "Saran AI untuk mimpi", "Langkah khusus untuk mewujudkan mimpimu, disusun dari karakter, keuangan, dan kondisimu saat ini.", "/goals"],
      ],
    });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader show
        eyebrow="Fitur Plus"
        title={plus ? "Semua fitur ini sudah terbuka untuk Anda" : "Siap melangkah lebih jauh?"}
        desc={plus ? "Tampilan Anda sudah lengkap. Ketuk kartu mana saja untuk langsung mencoba." : "Paket gratis Anda sengaja dibuat simpel. Saat upgrade, menu lengkap langsung muncul dan semua fitur di bawah ini terbuka."}
      />

      {!plus && (
        <section className="card mb-5 p-5">
          <p className="text-sm font-bold text-heading">Yang sudah bisa Anda pakai gratis</p>
          <ul className="mt-2 grid gap-1.5 text-sm text-ink sm:grid-cols-2">
            {["1 mimpi bergambar, bisa memakai foto sendiri", "Kartu geser: pekan ini, keuangan, ikhtiar & hasil tes", "Sekarang ngapain? & Panduan hari", "Pomodoro 25/5 dengan suara hujan", "Rencana & kebiasaan Hari ini", "1 Tantangan 7 hari dengan Mode Fokus, pengingat waktu sholat & evaluasi", "Laporan Harian & syukur", "1 Pengingat berulang (diingatkan pada hari H)", "Diary berkunci PIN (20 catatan/bulan) + 3 Halaman Kreatif", "Catat keuangan sederhana", "Growth Stage", "Kelas gratis & artikel", "Backup manual ke Google Drive"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-success" /> {t}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mb-5">
        <TrialCard trial={trial} coupon={coupon} showLocked />
      </div>

      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="flex items-center gap-2 font-bold text-heading">
              {g.pro && <Sparkles className="h-4 w-4 text-gold" />} {g.title}
            </h2>
            <p className="text-xs text-muted">{g.note}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {g.items.map(([e, t, d, href]) => (
                <Link key={t} href={href} className={`flex items-start gap-3 rounded-2xl border p-3.5 transition hover:border-gold ${g.pro ? "border-gold/40 bg-gold-soft/30" : "border-line bg-card"}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-xl">{e}</span>
                  <span className="min-w-0 flex-1">
                    <b className="flex items-center gap-1.5 text-sm text-heading">
                      {t} {!plus && <Lock className="h-3 w-3 text-muted" />}
                    </b>
                    <span className="mt-0.5 block text-xs text-muted">{d}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>

      {!plus && (
        <div className="sticky bottom-24 z-10 mt-8 lg:bottom-6">
          <div className="rounded-2xl bg-brand-deep p-4 text-white shadow-lift">
            <p className="text-sm font-bold">Buka semuanya sekarang</p>
            <p className="text-xs text-white/75">Menu lengkap muncul otomatis setelah upgrade. Data Anda tetap aman.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link href="/paket" className="btn-gold">
                <Crown className="h-4 w-4" /> Lihat harga Plus
              </Link>
              {ai && (
                <Link href="/paket#pro-ai" className="btn border border-white/30 text-white hover:bg-white/10">
                  <Sparkles className="h-4 w-4 text-gold" /> Lihat Pro AI <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
