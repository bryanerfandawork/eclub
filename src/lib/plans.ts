import "server-only";
import { getMe } from "./me";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createPublicClient } from "./supabase/public";
import { createClient } from "./supabase/server";
import { newTestNames } from "./compass";

export type PlanFeature = {
  key: string;
  label: string;
  description: string | null;
  free_limit: number | null;
  plus_limit: number | null;
  /** Batas paket Pro AI (SQL 046). Belum ada = sama dengan Plus. */
  pro_limit?: number | null;
  unit: string | null;
  enforced: boolean;
  sort: number;
};

export type Role = "member" | "mentor" | "admin" | "super_admin";
export type PlanKey = "free" | "plus";
/** Tingkat paket: Pro AI = semua fitur Plus + asisten AI. */
export type Tier = "free" | "plus" | "pro";

/** Nilai bawaan bila tabel paket belum dibuat (dipakai juga di mode demo). */
export const DEFAULT_FEATURES: PlanFeature[] = [
  { key: "dreams", label: "Dream Planner", description: "Jumlah mimpi yang bisa direncanakan", free_limit: 1, plus_limit: null, unit: "mimpi", enforced: true, sort: 10 },
  { key: "dream_share", label: "Mimpi Bersama", description: "Wujudkan mimpi bareng teman/keluarga (misal liburan bersama): ajak lewat username, tiap orang catat setoran, lokasi uang, dan centang langkah. Gratis: bisa diajak & ikut menabung. Plus: mengajak sampai 10 teman per mimpi. Pro AI: tanpa batas + saran patungan AI.", free_limit: 0, plus_limit: 10, pro_limit: null, unit: "teman", enforced: true, sort: 11 },
  { key: "dream_daily", label: "Mimpi setiap hari: pengingat & jejak 30 hari", description: "Mimpi utama, satu langkah kecil setiap hari, dan tombol sisihkan uang terbuka untuk semua paket. Plus & Pro AI: diingatkan di HP pada waktu luang pilihan sendiri, dan melihat jejak 30 hari. Gratis: jejak 7 hari.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 12 },
  { key: "day_guide", label: "Panduan hari: atur jam sendiri", description: "Tombol Sekarang ngapain, 4 bagian hari, dan memilih 1 sampai 3 hal penting terbuka untuk semua paket. Plus & Pro AI: jam setiap bagian hari bisa diatur sendiri. Pro AI: AI mengusulkan hal terpenting dan membaca kapan Anda paling fokus.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 13 },
  { key: "pomodoro_plus", label: "Pomodoro 50/10 & semua musik fokus", description: "Pomodoro 25/5 dengan suara hujan gratis untuk semua. Paket Plus: irama 50/10, musik lofi, up-beat, ombak, dan suasana hutan. Berlaku juga untuk anggota tim saat shift atau mengerjakan tugas di Aktivitas milik anggota Plus.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 45 },
  { key: "avatar_game", label: "Teman Tumbuh & Peta Perjalanan lengkap", description: "Gratis: avatar Teman Tumbuh, tumbuh dari bayi sampai sesepuh, gaya & warna dibuka dengan poin, tahap terbuka sampai posisi sendiri. Plus: semua tahap perjalanan terbuka + gerakan spesial (salto, joget, terbang).", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 15 },
  { key: "tumbu_camilan", label: "Poin camilan Teman Tumbuh", description: "Belajar, langkah mimpi, dan cerita memberi camilan untuk Teman Tumbuh di semua paket. Yang dibatasi hanya poinnya: Gratis ambil poin 1 camilan per hari, Plus & Pro AI semua camilan.", free_limit: 1, plus_limit: null, pro_limit: null, unit: "camilan/hari", enforced: true, sort: 15 },
  { key: "start_screen", label: "Layar Mulai Hari", description: "Sapaan game setiap pagi saat pertama membuka EClub: misi hari ini, api semangat, dan hadiah kejutan. Bisa dimatikan di Profil.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 16 },
  { key: "targets", label: "Target jualan & target uang", description: "Ubah mimpi jadi target jualan per hari atau uang masuk per bulan. Progresnya terisi sendiri dari Keuangan dan tampil di Hari ini. Plus: beberapa target sekaligus, terhitung dari Kasir, dan perbandingan dengan bulan lalu.", free_limit: 1, plus_limit: null, pro_limit: null, unit: "target", enforced: true, sort: 16 },
  { key: "target_auto", label: "Target Jualan otomatis", description: "Target jualan harian dari mimpi otomatis jadi tugas rutin setiap hari di Aktivitas usaha Anda. Progresnya terisi sendiri dari Kasir & catatan uang masuk.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 17 },
  { key: "linimasa", label: "Linimasa ala Path", description: "Bagikan momen ke teman dekat (maks 150): pikiran, foto, check-in lokasi asli, sama siapa, dengar/baca/nonton, tidur/bangun, dan capaian otomatis. Gratis: melihat, memberi reaksi, dan menerima ajakan berteman. Plus: semuanya (posting, komentar, tambah teman). Pro AI: rangkuman bulanan AI.", free_limit: 0, plus_limit: 150, pro_limit: 150, unit: "teman", enforced: true, sort: 19 },
  { key: "challenge", label: "Tantangan dengan Mode Fokus", description: "Pilih tantangan (ibadah, sehat, nabung, belajar, dan lainnya). Setiap EClub dibuka, yang tampil lebih dulu hanya yang perlu dilakukan saat itu. Lapor harian kurang dari 1 menit, hari yang terlewat tidak mengulang dari nol. Gratis: 1 tantangan, 7 hari, dari daftar. Plus: 3 tantangan sekaligus, lama bebas, tulis sendiri, dan laporan PDF. Pro AI: 5 tantangan sekaligus dan ulasan AI. Evaluasi akhir terbuka untuk semua paket.", free_limit: 1, plus_limit: 3, pro_limit: 5, unit: "tantangan sekaligus", enforced: true, sort: 19 },
  { key: "challenge_days", label: "Lama tantangan", description: "Lama maksimal satu tantangan. Plus & Pro AI bebas mengatur hari, bulan, atau tahun.", free_limit: 7, plus_limit: null, pro_limit: null, unit: "hari", enforced: true, sort: 19 },
  { key: "challenge_custom", label: "Tulis tantangan sendiri", description: "Buat tantangan apa saja dengan kategori, target, dan waktu pilihan sendiri.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 19 },
  { key: "challenge_remind", label: "Pengingat Tantangan", description: "Jumlah jam pengingat per tantangan lewat notifikasi HP. Lebih dari 1 = juga bisa diingatkan 5 sampai 15 menit sebelum waktu sholat. Pengingat 5 waktu sholat sesuai lokasi selalu terbuka untuk semua paket.", free_limit: 1, plus_limit: 3, pro_limit: 3, unit: "jam per hari", enforced: true, sort: 19 },
  { key: "reminder", label: "Pengingat berulang", description: "Langganan, listrik, BPJS, pajak kendaraan, SIM, sewa, domain, dan lainnya. Gratis: 1 pengingat, diingatkan pada hari H. Plus & Pro AI: tanpa batas.", free_limit: 1, plus_limit: null, pro_limit: null, unit: "pengingat", enforced: true, sort: 19 },
  { key: "reminder_smart", label: "Pengingat lengkap", description: "Diingatkan sejak jauh hari (sampai 30 hari), diulang sampai ditekan Selesai, Ingatkan besok, ulangan custom (misalnya tiap 3 bulan atau 5 tahun), jam pengingat pilihan, kategori sendiri, pengingat usaha, dan tampil di Google Calendar.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 19 },
  { key: "amalan_game", label: "Game Doa & Afirmasi", description: "Ucapkan dzikir, doa, atau afirmasi, avatar ikut bermain (lompat, potong buah, panah balon, tangkap bintang, balon terbang). Main dengan suara atau ketuk tasbih digital. Ada mode afirmasi positif saja untuk semua keyakinan. Gratis: bisa melihat semua pilihan, main khusus Plus ke atas. Plus: semua dzikir, doa, afirmasi, semua permainan & level, plus Laporan Amalan. Pro AI: afirmasi pribadi dari mimpi & tugas Anda.", free_limit: 0, plus_limit: null, pro_limit: null, unit: "main/hari", enforced: true, sort: 18 },
  { key: "ikhtiar_full", label: "Ikhtiar Langit: hitung semua bacaan", description: "Penghitung untuk semua dzikir, shalawat, doa, dan rangkaian. Gratis: semua teks bisa dibaca, penghitung untuk bacaan dasar termasuk dzikir sesudah sholat 33x.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 18 },
  { key: "ikhtiar_custom", label: "Ikhtiar Langit: bacaan sendiri", description: "Tulis bacaan sendiri dan tentukan jumlahnya, bisa dijeda dan dilanjutkan kapan saja.", free_limit: 1, plus_limit: null, pro_limit: null, unit: "bacaan", enforced: true, sort: 18 },
  { key: "ikhtiar_amalan", label: "Ikhtiar Langit: Amalanku", description: "Jumlah amalan yang bisa dipantau setiap hari. Gratis: semua saran doa dan amalan bisa dibaca, 3 amalan dipantau, riwayat 7 hari. Plus: tanpa batas, riwayat 30 hari. Pro AI: susunan amalan dari cerita sendiri.", free_limit: 3, plus_limit: null, pro_limit: null, unit: "amalan", enforced: true, sort: 18 },
  { key: "quran_marks", label: "Al-Qur'an: simpan ayat", description: "Jumlah ayat yang bisa disimpan. Tanda berhenti tidak dihitung dan terbuka untuk semua paket.", free_limit: 5, plus_limit: null, pro_limit: null, unit: "ayat", enforced: true, sort: 18 },
  { key: "quran_full", label: "Al-Qur'an: arti per kata, tajwid berwarna & rencana khatam", description: "Arti per kata dan tajwid berwarna untuk 30 juz, rencana khatam dengan tanggal selesai, catatan di setiap ayat, dan seluruh riwayat baca. Gratis: membaca, arti, suara, tanda berhenti, target harian, riwayat 7 hari, serta arti per kata dan tajwid di Al-Fatihah dan juz 30.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 18 },
  { key: "ikhtiar_remind", label: "Ikhtiar Langit: pengingat doa, dzikir & afirmasi", description: "Pengingat HP pada jam pilihan sendiri. Gratis: 1 bacaan, 1 jam. Plus: semua bacaan, sampai 3 jam per bacaan. Pengingat 5 waktu sholat terbuka untuk semua paket.", free_limit: 1, plus_limit: null, pro_limit: null, unit: "bacaan", enforced: true, sort: 18 },
  { key: "diary", label: "Diary (buku harian rahasia)", description: "Tulis bebas cerita & keluh kesah, terkunci PIN, lengkap dengan hari, tanggal, jam, dan suasana hati. Gratis: 20 catatan/bulan, kertas Bergaris & Polos. Plus: tanpa batas, semua desain kertas, cari catatan, sematkan, Kilas Balik, jadikan syukur, bagikan ke Linimasa. Pro AI: ceritakan ke AI & ubah jadi rencana otomatis.", free_limit: 20, plus_limit: null, pro_limit: null, unit: "catatan/bulan", enforced: true, sort: 27 },
  { key: "diary_kreatif", label: "Halaman Kreatif (jurnal gambar)", description: "Jurnal bebas di Diary: tulis & gambar dengan pulpen, spidol, stabilo, crayon, kuas; stiker, selotip hias, potongan kertas & foto. Gratis: 3 halaman/bulan, pulpen & spidol, 12 warna, stiker dasar. Plus: tanpa batas, semua alat, warna & ketebalan bebas, semua stiker, bagikan ke Linimasa/Komunitas, unduh tanpa tanda. Pro AI: AI membaca tulisan tangan & usul kata stiker.", free_limit: 3, plus_limit: null, pro_limit: null, unit: "halaman/bulan", enforced: true, sort: 28 },
  { key: "daily_action", label: "Rencana aksi harian", description: "Jumlah rencana aksi baru per hari (kebiasaan tidak dihitung)", free_limit: 3, plus_limit: null, unit: "rencana/hari", enforced: true, sort: 20 },
  { key: "habits", label: "Kebiasaan tetap", description: "Jumlah kebiasaan tetap yang dipantau (tantangan yang berjalan tidak dihitung)", free_limit: 2, plus_limit: null, unit: "kebiasaan", enforced: true, sort: 25 },
  { key: "my_life", label: "My Life", description: "Definisi sukses, nilai, visi, dan dokumen hidup", free_limit: null, plus_limit: null, unit: null, enforced: true, sort: 30 },
  { key: "disc_test", label: "People Style", description: "Tes gaya perilaku: grafik diri alami & di lingkungan, kekuatan, dan cara berkomunikasi", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 44 },
  { key: "disc_report", label: "Laporan lengkap People Style", description: "Interpretasi mendalam, rekomendasi karier & bisnis", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 45 },
  { key: "jalur_test", label: "Talent Type", description: "Kenali bakat bawaan Anda dari delapan tipe, lengkap dengan grafik jaring laba-laba. Khusus Plus dan Pro AI. Hasil yang sudah ada tetap bisa dilihat.", free_limit: 0, plus_limit: null, pro_limit: null, unit: "kali / 3 bulan", enforced: true, sort: 46 },
  { key: "wheel_test", label: "Life Balance", description: "Cek 8 bagian hidup dalam 2 menit dan lihat perubahannya setiap bulan. Khusus Plus dan Pro AI. Hasil yang sudah ada tetap bisa dilihat.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 48 },
  { key: "jalur_report", label: "Analisa lengkap Talent Type", description: "Gabungan dua tipe teratas, pekerjaan yang belum mendapat tempat dan yang menguras tenaga, jebakan uang, ide penghasilan, rekan pelengkap, rencana 4 minggu, dan simpan PDF. Pro AI: dibahas dengan Coach AI.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 47 },
  { key: "assessment_attempts", label: "Business Skills", description: "Jumlah tes dalam 3 bulan", free_limit: 0, plus_limit: null, unit: "kali / 3 bulan", enforced: true, sort: 50 },
  { key: "ai_messages", label: "Teman Cerita AI", description: "Curhat & diskusi dengan AI yang sudah kenal mimpi, kondisi, dan People Style Anda. Analisis keuangan & simulasi mimpi juga lewat sini.", free_limit: 0, plus_limit: 0, pro_limit: 50, unit: "pesan/hari", enforced: true, sort: 60 },
  { key: "ai_journal", label: "Jurnal jadi sistem & Bantu tulis", description: "Tulis seperti diary, AI menyusun rencana, kebiasaan, catatan uang, dan syukur untuk Anda setujui. Termasuk bantu tulis caption & pesan.", free_limit: 0, plus_limit: 0, pro_limit: 30, unit: "kali/hari", enforced: true, sort: 61 },
  { key: "ai_receipt", label: "Foto nota", description: "Foto nota/struk: semua barang terinci (nama, jumlah, harga), lalu simpan sekaligus.", free_limit: 0, plus_limit: 0, pro_limit: 15, unit: "foto/hari", enforced: true, sort: 62 },
  { key: "ai_voice", label: "Pesan suara", description: "Cukup bicara, AI yang mencatat.", free_limit: 0, plus_limit: 0, pro_limit: null, unit: null, enforced: true, sort: 63 },
  { key: "ai_coach", label: "Coach bisnis & analisis mendalam", description: "AI versi pintar untuk SWOT, strategi naik level SEF, harga jual, rencana 90 hari, analisis keuangan mendalam, Analisis Bisnis AI di Bisnisku › Laporan, Analisa kelayakan & izin di Bisnisku › Legal & Pajak, saran langkah untuk mimpi, dan ulasan Tantangan.", free_limit: 0, plus_limit: 0, pro_limit: 3, unit: "sesi/hari", enforced: true, sort: 64 },
  { key: "ai_rapor", label: "Rapor Mingguan AI", description: "AI membaca seminggu Anda lalu memberi 3 saran yang langsung bisa dijadikan rencana.", free_limit: 0, plus_limit: 0, pro_limit: 1, unit: "kali/minggu", enforced: true, sort: 65 },
  { key: "ai_rapat", label: "Action plan AI dari rapat", description: "AI membaca catatan rapat lalu mengusulkan tugas lengkap (PIC, tenggat, checklist, bukti, ACC), tahapan baru, dan acara. Anda tinggal setujui atau ubah.", free_limit: 0, plus_limit: 0, pro_limit: 10, unit: "kali/hari", enforced: true, sort: 67 },
  { key: "ai_reminder", label: "Pengingat cerdas", description: "Sapaan pagi personal di Hari ini: kerjaan tertunda, tagihan, dan saran perbaikan.", free_limit: 0, plus_limit: 0, pro_limit: null, unit: null, enforced: true, sort: 66 },
  { key: "wa_assistant", label: "Asisten WhatsApp", description: "Catat keuangan, rencana, kebiasaan & syukur cukup dengan membalas WA. Setiap pagi dapat daftar kerja hari ini + yang terlewat.", free_limit: 0, plus_limit: 0, pro_limit: null, unit: null, enforced: true, sort: 66 },
  { key: "finance", label: "Keuangan pribadi & usaha", description: "Buku pribadi & usaha, perjalanan uang bulan ini, cocokkan saldo, uang lewat, laporan 1 halaman, kalkulator HPP", free_limit: null, plus_limit: null, unit: null, enforced: true, sort: 35 },
  { key: "finance_reports", label: "Laporan keuangan lengkap & simpan produk", description: "Laba rugi, arus kas, neraca, umur piutang, dan perbandingan untuk semua buku dan periode (PDF & Excel), daftar produk & HPP", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 36 },
  { key: "fin_pockets", label: "Kantong keuangan", description: "Uang tunai, rekening bank, dan e-wallet (pribadi & usaha). Plus: pindah antar kantong, grafik & ekspor", free_limit: 2, plus_limit: null, unit: "kantong", enforced: true, sort: 31 },
  { key: "fin_books", label: "Usaha tambahan & keuangan keluarga", description: "Gratis: 1 buku usaha. Plus: tambah usaha tanpa batas, keuangan keluarga bersama pasangan, dan ajak staf ikut mencatat (yang diajak boleh akun gratis).", free_limit: 1, plus_limit: null, unit: "buku", enforced: true, sort: 32 },
  { key: "fin_assets", label: "Kekayaan bersih: aset & investasi", description: "Catat emas, deposito, saham, reksa dana, kendaraan, dan aset lain, lengkap dengan harga emas, saham & kripto terkini otomatis.", free_limit: 0, plus_limit: null, unit: "catatan", enforced: true, sort: 34 },
  { key: "fin_categories", label: "Kategori keuangan sendiri", description: "Buat kategori pemasukan & pengeluaran sendiri lengkap dengan ikon, ganti nama, atau sembunyikan yang tidak dipakai. Plus: kategori baru tanpa batas.", free_limit: 3, plus_limit: null, unit: "kategori", enforced: true, sort: 34 },
  { key: "fin_claim", label: "Rekap klaim uang pribadi", description: "Rincian uang pribadi yang dipakai usaha (talangan & pinjaman) per periode, siap ditagihkan ke pemilik usaha lewat PDF atau WhatsApp. Gratis: catat talangan, pinjaman, dan modal, lihat total utang usaha ke Anda, dan selisihnya dengan uang usaha yang Anda pegang. Plus: lunasi keduanya sekali tekan.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 34 },
  { key: "fin_book_debts", label: "Tagihan & piutang usaha", description: "Utang ke supplier, sewa, cicilan modal, kasbon karyawan, dan pelanggan yang belum bayar, per buku usaha, kas bersama, atau arisan. Belanja stok dan Kasir bisa Bayar nanti, catatannya dibuat otomatis. Plus: tanpa batas, pengingat H-3, H-1, dan hari H, serta tagih lewat WhatsApp.", free_limit: 2, plus_limit: null, unit: "catatan aktif", enforced: true, sort: 27 },
  { key: "fin_debts", label: "Tagihan & piutang", description: "Catat cicilan, pinjaman, kartu kredit/paylater, dan uang yang Anda pinjamkan, lengkap dengan pengingat jatuh tempo.", free_limit: 2, plus_limit: null, unit: "catatan", enforced: true, sort: 35 },
  { key: "fin_fund", label: "Kas bersama / titipan", description: "Buku kas kantor, RT, arisan, iuran, atau infaq jamaah yang bisa dikelola bersama pengurus lain.", free_limit: 0, plus_limit: null, unit: "buku", enforced: true, sort: 33 },
  { key: "fin_smart", label: "Foto nota & AI catat pintar", description: "Foto nota/struk langsung terinci per barang, dan AI membaca kalimat yang rumit. Ketik transaksi biasa (bisa banyak sekaligus) gratis untuk semua.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 33 },
  { key: "income_reco", label: "Rekomendasi Peta Income", description: "Peta Income dari catatan Keuangan gratis untuk bulan ini. Plus: perkembangan 6 bulan dan ide active, massive, dan passive income yang cocok dengan People Style, minat, dan mimpi Anda.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 37 },
  { key: "team_workspace", label: "Aktivitas bersama tim", description: "Aktivitas sendiri (tanpa tim) gratis untuk semua. Plus: buat aktivitas bersama tim (perusahaan, project, kuliah, komunitas, pengajian, dll.) atau tekan Ajak tim di aktivitas sendiri, undang orang, bagi tugas, checklist bergrup (CC, deadline & bukti wajib per poin), template tugas & checklist, diskusi dengan @sebut nama. Anggota yang diundang boleh akun gratis.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 38 },
  { key: "ws_parent", label: "Aktivitas Induk (pantau banyak tim)", description: "Satu aktivitas pimpinan memantau progres, tugas terlambat, dan target semua tim di bawahnya secara langsung, tanpa laporan manual.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 40 },
  { key: "ws_money", label: "Uang dari tugas ke buku keuangan", description: "Satu buku keuangan untuk beberapa aktivitas. Saat tugas selesai, tim mengisi uang masuk/keluar tanpa bisa melihat saldo. Termasuk QRIS yang masuk ke rekening pribadi: tim lapor, pemegang rekening ACC. Laporan uang bisa banyak item sekaligus, dicek per item: ACC, minta revisi, atau batalkan.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 42 },
  { key: "ws_approval", label: "ACC atasan untuk tugas", description: "Tugas yang selesai dicek dulu oleh atasan: disetujui, atau dikembalikan dengan catatan perbaikan.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 41 },
  { key: "ws_followup", label: "Tindak lanjut di laporan tugas", description: "Saat melaporkan tugas, tulis langkah berikutnya untuk anggota lain atau diri sendiri, bisa banyak poin dan berdeadline. Poinnya muncul di Hari ini orangnya sampai selesai. Anggota yang diundang boleh akun gratis.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 41 },
  { key: "ws_unfinished", label: "Status per poin & lapor belum selesai", description: "Pekerjaan bisa ditutup walau ada poin checklist yang belum selesai. Tiap poin dipilih kelanjutannya: dilanjutkan, dititipkan, tidak dikerjakan, atau ada kendala. Sisanya otomatis masuk ke pekerjaan berikutnya, dan atasan langsung tahu. Anggota yang diundang boleh akun gratis.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 42 },
  { key: "ws_notice", label: "Papan pengumuman tim", description: "Info penting tampil paling atas di aktivitas dan di Hari ini semua anggota. Pembuatnya melihat siapa yang belum baca, bisa mengingatkan sekali tekan, dan bisa mengirim ke semua tim di bawahnya. Anggota yang diundang boleh akun gratis: membaca dan menekan Sudah baca.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 41 },
  { key: "ws_meeting", label: "Catatan rapat", description: "Catat rapat tim lengkap (peserta hadir/izin, durasi, Dibahas, Diputuskan, Tindak lanjut), diskusi, riwayat rapat, lalu jadikan tugas, tahapan, dan acara sekali tekan. Ringkasan terkirim ke peserta.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 41 },
  { key: "ws_report", label: "Laporan Aktivitas (PDF & PowerPoint)", description: "Sekali klik jadi laporan rapi untuk atasan: tugas selesai/terlambat per orang, checklist, tugas rutin, target, bukti, acara, keuangan yang terhubung, dan tim di bawah. Bisa dikirim otomatis tiap minggu atau tiap bulan.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 40 },
  { key: "agenda", label: "Acara & pengingat", description: "Buat acara (rapat, kajian, janji temu) dengan tanggal, jam, pengingat HP, dan undang orang lain. Yang diundang boleh akun gratis: tetap bisa menjawab hadir, diingatkan, dan melihatnya di Hari ini.", free_limit: 0, plus_limit: null, unit: "acara mendatang", enforced: true, sort: 39 },
  { key: "calendar_sync", label: "Sambung Google Calendar", description: "Acara EClub tampil di Google/Apple Calendar, dan acara dari Google Calendar otomatis masuk ke EClub.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 40 },
  { key: "cv", label: "CV otomatis", description: "CV standar perusahaan (ramah ATS) yang tersusun dari Aktivitas, Acara, kelas, dan sertifikat Anda. Anda memilih mana yang masuk, lengkap dengan narasi capaian, analisis kelebihan & kekurangan, dan cetak PDF. Pro AI: AI memoles narasi & ringkasan.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 41 },
  { key: "shop", label: "Bisnisku: etalase, kasir, stok & laporan", description: "Etalase online sendiri (eclub.co.id/toko/nama, pesan ke WhatsApp) dengan profil lengkap: jam buka per hari, galeri, kabar & promo, ulasan pembeli asli, dan angka kunjungan + Kasir di HP (scan Kartu Member, diskon otomatis, bayar ke dompet, struk WA), produk dengan varian (ukuran, warna, rasa), paket hemat (bundling) & unggah banyak sekaligus, stok & modal, data pelanggan, dan laporan laba per produk. Plus bisnis terhubung penuh: banyak Aktivitas & buku keuangan, resep bahan → HPP otomatis, stok menipis → usulan & tugas produksi, perkiraan pajak, usulan zakat & bagi laba 1 klik, checklist izin usaha, mode \"saya hanya mengelola\". Semua otomatis masuk Keuangan.", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 42 },
  { key: "shop_multi", label: "Banyak bisnis & operator", description: "Kelola lebih dari satu bisnis dari satu tempat, lalu tunjuk karyawan sebagai operator (kasir, stok, laporan) tanpa memberi akun Anda. Operator boleh akun gratis.", free_limit: 0, plus_limit: 3, pro_limit: null, unit: "bisnis", enforced: true, sort: 43 },
  { key: "shop_crew_free", label: "Akun gratis di tim bisnis", description: "Anggota Aktivitas yang terhubung ke bisnis tampil di Tim bisnis dan bisa diberi tugas atau peran (kasir, stok, laporan, gaji). Akun gratis boleh ikut bekerja, dibatasi per bisnis. Anggota Plus & Pro AI tidak dihitung.", free_limit: 0, plus_limit: 2, pro_limit: 5, unit: "akun gratis", enforced: true, sort: 43 },
  { key: "shop_shift", label: "Shift tim & kasir", description: "Jadwal shift untuk semua anggota tim bisnis, mulai dan selesai shift, hitung uang laci, dan rincian tiap shift. Dihitung dari paket pemilik bisnis; anggota tim boleh akun gratis.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 44 },
  { key: "work_geo", label: "Lokasi kerja tim", description: "Tentukan titik lokasi dan jaraknya, lalu tim hanya bisa mulai kerja di sekitar situ. Untuk Aktivitas dan shift bisnis, bisa dinyalakan atau dimatikan kapan saja. Dihitung dari paket pemilik; anggota tim boleh akun gratis.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 44 },
  { key: "payroll", label: "Penggajian & slip gaji", description: "Hitung gaji karyawan per bisnis (gaji pokok, tunjangan, lembur, bonus, potongan, kasbon, PPh21/BPJS manual) dengan saran dari jam kerja, tugas selesai, dan talangan. Bayar sekali tekan, tercatat di Keuangan, slip PDF terkirim ke karyawan. Akun Gratis tetap menerima slip gajinya.", free_limit: 0, plus_limit: 10, pro_limit: null, unit: "karyawan", enforced: true, sort: 44 },
  { key: "drive_upload", label: "Upload bukti (foto, video, dokumen)", description: "Foto nota & bukti pekerjaan tersimpan di Google Drive EClub, linknya otomatis tercatat di Keuangan dan Aktivitas dan bisa dibuka atasan tanpa minta akses. Bisa di-backup ke Drive Anda. Tempel link manual selalu gratis.", free_limit: null, plus_limit: null, unit: null, enforced: true, sort: 43 },
  { key: "backup_auto", label: "Backup otomatis ke Google Drive", description: "Semua data (Aktivitas, Keuangan, Mimpi, Diary, bukti, dll.) tersimpan rapi sebagai Excel di Google Drive Anda, lengkap dengan link bukti, dan bisa dipulihkan kapan saja. Gratis: backup manual kapan saja. Plus & Pro AI: backup otomatis harian, mingguan, bulanan, atau sesuai pilihan.", free_limit: 0, plus_limit: null, pro_limit: null, unit: null, enforced: true, sort: 46 },
  { key: "community", label: "Komunitas & event gratis", description: "Circle per fase SEF, event terbuka", free_limit: null, plus_limit: null, unit: null, enforced: true, sort: 85 },
  { key: "mentoring_price", label: "Harga khusus mentoring & event", description: "Potongan harga sesi 1-on-1 dan webinar berbayar", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 86 },
  { key: "affiliate", label: "Program affiliate", description: "Bagi hasil dari setiap teman yang membeli lewat link Anda", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 90 },
  { key: "priority_support", label: "Bantuan prioritas WhatsApp", description: "Tanya langsung ke tim EClub lewat WhatsApp, dijawab lebih dulu", free_limit: 0, plus_limit: null, unit: null, enforced: true, sort: 92 },
  { key: "premium_articles", label: "Artikel premium", description: "Akses artikel premium", free_limit: 0, plus_limit: null, unit: null, enforced: false, sort: 70 },
  { key: "paid_courses", label: "Course berbayar", description: "Akses course khusus member", free_limit: 0, plus_limit: null, unit: null, enforced: false, sort: 80 },
];

export const getFeatures = cache(async (): Promise<PlanFeature[]> => {
  if (isDemoMode) return DEFAULT_FEATURES;
  const { data, error } = await createPublicClient().from("plan_features").select("*").order("sort");
  if (error || !data?.length) return DEFAULT_FEATURES;
  // Nama fitur berganti 22 Des 2026 (Ridha). Teks yang sudah tersimpan di tabel ikut disesuaikan saat dibaca.
  // Al-Qur'an: isinya bertambah di 0.60.0, teks bawaan SQL 145 diganti kecuali admin sudah menulis sendiri.
  const jt = DEFAULT_FEATURES.find((d) => d.key === "jalur_test")!;
  const qf = DEFAULT_FEATURES.find((d) => d.key === "quran_full")!;
  const rows = (data as PlanFeature[]).map((x) => ({ ...x, label: newTestNames(x.label), description: x.description ? newTestNames(x.description).replace("dari delapan jalur", "dari delapan tipe").replace("dua jalur teratas", "dua tipe teratas") : x.description })).map((r) =>
    r.key === "target_auto"
      ? { ...r, label: r.label.replace("Target Harian", "Target Jualan") }
      : r.key === "quran_full" && r.label.startsWith("Al-Qur'an: rencana khatam")
        ? { ...r, label: qf.label, description: qf.description }
        // Tes gratis hanya Growth Stage (Ridha, 1 Jan 2027). Baris bawaan SQL 178 dianggap terkunci sampai SQL 183 dijalankan.
        : r.key === "jalur_test" && r.description?.includes("Gratis: sekali dalam 3 bulan")
          ? { ...r, free_limit: 0, description: jt.description }
          : r,
  );
  // Sebelum SQL 046: belum ada kolom pro_limit & baris fitur AI. Pakai nilai bawaan.
  // Fitur baru yang barisnya belum ada (mis. 'cv' sebelum SQL 048) juga memakai nilai bawaan.
  const missing = DEFAULT_FEATURES.filter((d) => (AI_KEYS.includes(d.key) && !rows.some((r) => r.key === d.key && "pro_limit" in r)) || (NEW_KEYS.includes(d.key) && !rows.some((r) => r.key === d.key)));
  return [...rows.filter((r) => !missing.some((m) => m.key === r.key)), ...missing].sort((a, b) => a.sort - b.sort);
});

/** Link WhatsApp Community "EClub Bertumbuh". Bisa diganti di Admin > Paket > Pengaturan (kosong = disembunyikan). */
export const COMMUNITY_WA_DEFAULT = "https://chat.whatsapp.com/KFOxxpF3Uv5AzKrAzY7mkm";
export const communityWaUrl = (settings: Record<string, unknown>) => {
  const v = String(settings.community_wa_url ?? "").trim();
  return /^https:\/\//.test(v) ? v : null;
};

/** Al-Qur'an tampil untuk anggota? Bisa disembunyikan di Admin > Paket (admin tetap melihatnya untuk mencoba). */
export const quranOn = (settings: Record<string, unknown>) => !(settings.quran_enabled === false || settings.quran_enabled === "false");

/** Nomor bot "Isi lewat WhatsApp" (nomor admin = device Fonnte), hanya bila fitur dinyalakan di Admin. */
export const waInboxNumber = (settings: Record<string, unknown>) => {
  if (!(settings.wa_inbox === true || settings.wa_inbox === "true")) return null;
  const n = String(settings.admin_whatsapp ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
  return /^62\d{8,13}$/.test(n) ? n : null;
};

export const getSettings = cache(async (): Promise<Record<string, unknown>> => {
  const defaults = { plus_price_monthly: 158000, plus_price_yearly: 1380000, pro_price_monthly: 298000, pro_price_yearly: 2780000, upgrade_contact: "", bank_accounts: "", disc_report_price: 49000, payment_mode: "manual", admin_whatsapp: "", qris_image_url: "", coupon_discount: 50, coupon_discount_other: 10, general_coupon_code: "NEWECLUB", business_address: "Yogyakarta", affiliate_rate: 20, affiliate_hold_days: 7, affiliate_lock_days: 60, affiliate_rate_l2: 5, affiliate_rate_l3: 2, renewal_days: "7,3,1", wa_daily_max: 40, wa_motivation: true, trial_enabled: true, trial_days: 7, trial_min_age: 7, trial_min_active: 7, community_wa_url: COMMUNITY_WA_DEFAULT, google_drive_client_id: "", wa_inbox: false, wa_morning: true, wa_morning_hour: 6, quran_enabled: true };
  if (isDemoMode) return defaults;
  const { data, error } = await createPublicClient().from("app_settings").select("key, value");
  // Halaman depan disimpan beberapa menit: jangan sampai menyimpan harga bawaan saat database sedang gagal dibaca.
  if (error) return { ...defaults, settings_failed: true };
  return { ...defaults, ...Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) };
});

/** Paket & peran pengguna yang sedang login. tier "pro" = Plus + Pro AI (SQL 046). */
export const getAccount = cache(async (): Promise<{ role: Role; plan: PlanKey; tier: Tier; expiresAt: string | null; proUntil: string | null }> => {
  if (isDemoMode) return { role: "super_admin", plan: "free", tier: "free", expiresAt: null, proUntil: null };
  const { user, row: data, ext } = await getMe();
  if (!user) return { role: "member", plan: "free", tier: "free", expiresAt: null, proUntil: null };
  const expired = data?.plan_expires_at ? new Date(data.plan_expires_at) < new Date() : false;
  const plan: PlanKey = data?.plan === "plus" && !expired ? "plus" : "free";
  const proUntil = plan === "plus" ? (ext ? ext.pro_until : await getProUntil(user.id)) : null;
  return {
    role: (data?.role as Role) ?? "member",
    plan,
    tier: plan === "plus" && proUntil && new Date(proUntil) > new Date() ? "pro" : plan,
    expiresAt: data?.plan_expires_at ?? null,
    proUntil,
  };
});

/** Dibaca terpisah supaya aplikasi tetap jalan sebelum SQL 046 dijalankan. */
async function getProUntil(id: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("pro_until").eq("id", id).maybeSingle();
  return error ? null : ((data?.pro_until as string | null) ?? null);
}

/** Fitur yang ditambahkan setelah tabel paket dibuat: pakai nilai bawaan sampai SQL-nya dijalankan. */
const NEW_KEYS = ["jalur_test", "wheel_test", "jalur_report", "targets", "dream_daily", "day_guide", "pomodoro_plus", "cv", "wa_assistant", "shop", "drive_upload", "avatar_game", "tumbu_camilan", "start_screen", "target_auto", "shop_multi", "shop_crew_free", "shop_shift", "work_geo", "payroll", "amalan_game", "ikhtiar_full", "ikhtiar_custom", "ikhtiar_remind", "ikhtiar_amalan", "quran_marks", "quran_full", "linimasa", "diary", "dream_share", "backup_auto", "fin_categories", "diary_kreatif", "fin_claim", "challenge", "challenge_days", "challenge_custom", "challenge_remind", "reminder", "reminder_smart"];

/** Kunci fitur AI (hanya tampil bila AI dinyalakan, lihat aiConfigured). */
export const AI_KEYS = ["ai_messages", "ai_journal", "ai_receipt", "ai_voice", "ai_coach", "ai_rapor", "ai_reminder", "ai_rapat"];

/** Batas satu fitur untuk tingkat paket tertentu. null = tanpa batas. */
export function limitFor(f: PlanFeature, tier: Tier): number | null {
  if (tier === "pro") return f.pro_limit === undefined ? f.plus_limit : f.pro_limit;
  return tier === "plus" ? f.plus_limit : f.free_limit;
}

/** Asisten WhatsApp (SQL 050, Admin > Paket): 0 = tidak dapat. Sebelum SQL: khusus Pro AI. Admin selalu boleh. */
export async function canUseWaAssistant(): Promise<boolean> {
  const [features, account] = await Promise.all([getFeatures(), getAccount()]);
  if (isAdmin(account.role)) return true;
  const f = features.find((x) => x.key === "wa_assistant");
  if (!f) return account.tier === "pro";
  return !f.enforced || limitFor(f, account.tier) !== 0;
}

/** Batas fitur untuk pengguna ini. null = tanpa batas. */
export async function getLimit(key: string): Promise<number | null> {
  const [features, account] = await Promise.all([getFeatures(), getAccount()]);
  const f = features.find((x) => x.key === key);
  if (!f || !f.enforced) return null;
  // Admin boleh mencoba fitur AI dengan batas Pro.
  return limitFor(f, isAdmin(account.role) && AI_KEYS.includes(key) ? "pro" : account.tier);
}

export function isAdmin(role: Role) {
  return role === "admin" || role === "super_admin";
}

/** Fitur yang sedang disembunyikan (AI) tidak ditampilkan di tabel perbandingan. */
export function visibleFeatures(list: PlanFeature[], ai: boolean, quran = true) {
  // fin_smart digantikan baris Foto nota (ai_receipt) & Jurnal (ai_journal) sejak Pro AI.
  return list.filter((f) => f.key !== "fin_smart" && (quran || !f.key.startsWith("quran_")) && (ai || (!AI_KEYS.includes(f.key) && f.key !== "wa_assistant")));
}

/** Info kupon untuk halaman harga: kode umum, potongan Plus & produk lain. */
export function couponInfo(s: Record<string, unknown>) {
  const pct = Math.min(90, Math.max(0, Number(s.coupon_discount ?? 50)));
  const other = Math.min(90, Math.max(0, Number(s.coupon_discount_other ?? 10)));
  const code = String(s.general_coupon_code ?? "NEWECLUB").trim().toUpperCase();
  return { pct, other, code, after: (price: number) => price - Math.floor((price * pct) / 100) };
}

export const UPGRADE_HINT = "Upgrade ke EClub Plus untuk membuka batas ini.";

/** Client ID Google (OAuth, tipe Web) untuk upload & backup bukti (Drive EClub + Drive member). Admin > Paket > Pengaturan, atau env NEXT_PUBLIC_GOOGLE_CLIENT_ID. */
export const googleDriveClientId = (settings: Record<string, unknown>) => {
  const v = String(settings.google_drive_client_id ?? "").trim() || String(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim();
  return /^[\w.-]+\.apps\.googleusercontent\.com$/.test(v) ? v : null;
};
