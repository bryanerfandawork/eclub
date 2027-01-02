# Changelog EClub

Semver: PATCH = perbaikan kecil, MINOR = fitur baru, MAJOR = peluncuran resmi / perubahan besar.
Aturan: setiap PR yang mengubah fitur menaikkan versi di `src/lib/version.ts` (sumber halaman /pembaruan), `package.json`, dan file ini. Isi `RELEASES` dan file ini harus sama.
Catatan: versi sebelum 0.6.0 disusun ulang dari HANDOFF dan riwayat PR (ringkasan, bukan rilis resmi).


## 0.113.0 - 2027-01-02
- Malam hari, tombol Istirahat di Sekarang ngapain? membuka Taman yang menggelap. Tumbu tidur, lalu muncul ucapan selamat istirahat, kebiasaan pagi, dan agenda besok.
- Masih ada tugas yang belum selesai? EClub bertanya dulu mana yang dipindah ke besok. Kalau semua sudah beres, langsung istirahat.
- Bangunkan Tumbu kapan saja: buka EClub sebentar tanpa membuka harinya lagi, atau buka lagi hari ini sebelum jam 24.00 WIB.
- Sesudah dibangunkan, EClub mengingatkan dengan lembut untuk istirahat. Jaraknya 30 menit, paling banyak 3 kali semalam.
- Lewat tengah malam, Sekarang ngapain? menyarankan istirahat dulu, bukan menagih daftar hari yang baru.
- Tutup hari ini sekarang juga tampil saat semua sudah beres. Berlaku untuk semua paket.
- Tidak ada SQL baru.

## 0.112.0 - 2027-01-02
- Catat tugas di Hari ini: tulis, pilih deadline, lalu pilih tempatnya. Tugas baru tidak lagi otomatis bertanggal hari ini.
- Pilih aktivitas tim dan kartunya, tugas beserta poin checklist-nya langsung ada di Aktivitas (Plus). Bisa juga menjadi poin di tugas yang sudah ada.
- Daftar tugas urut Terlewat, Hari ini, lalu Akan datang. Setiap tugas menampilkan deadline dan sisa harinya.
- Catatan lama yang hanya berlabel aktivitas tim bisa dimasukkan ke Aktivitas sekaligus. Deadline satu catatan bisa diubah lewat titik tiga.
- Tugas yang deadline-nya masih nanti tidak lagi disebut terlambat di Hari ini, tidak dihitung di angka hari ini, dan tidak menahan makanan Teman Tumbuh.
- Pro AI: tulis satu kalimat, kolomnya terisi sendiri (1 kredit).
- Tanpa SQL.

## 0.111.1 - 2027-01-01
- Tambahkan ke Aktivitas di pesanan hanya menampilkan Aktivitas yang terhubung ke bisnis itu. Aktivitas lain tidak ikut muncul.
- Kasir hanya bisa memilih Aktivitas yang ia ikuti sebagai anggota.
- Kalau belum ada yang bisa dipilih, muncul penjelasan apa yang perlu dilakukan.
- SQL 185 wajib dijalankan.

## 0.111.0 - 2027-01-01
- Tugas sendiri sudah beres? EClub langsung bertanya apakah shift juga selesai, walaupun masih ada tugas teman yang Anda bantu. Menjelang jam pulang, pertanyaannya juga muncul kalau tugas Anda masih tersisa.
- Jadwal shift sudah selesai tapi belum ditutup: muncul pertanyaan saat aplikasi dibuka, dan pengingat ke HP petugas saat jam selesai dan 30 menit sesudahnya. Setelah 1 jam, pemilik ikut dikabari.
- Telat menutup shift? Pilih jam selesai yang sebenarnya: sekarang, sesuai jadwal, atau jam lain. Jam kerjanya jadi benar, dan pemilik tetap melihat kapan shift itu ditutup.
- Pemilik juga bisa memilih jam selesai saat menutup shift petugas. Petugasnya dikabari jam kerja yang tercatat.
- Pop-up Mulai shift juga? dan Selesaikan shift juga? muncul lagi. Sejak pembaruan 0.108.0 pertanyaannya bisa tidak muncul.
- SQL 184 wajib dijalankan.

## 0.110.0 - 2027-01-01
- Di paket Gratis, tes yang bisa diisi adalah Growth Stage, lengkap dengan langkah pertama Anda. Talent Type, People Style, Business Skills, dan Life Balance terbuka di Plus dan Pro AI.
- Hasil tes yang sudah pernah Anda isi tetap bisa dilihat.
- Setiap tes yang terkunci menampilkan contoh hasil, jadi Anda tahu apa yang akan didapat.
- Syarat naik tahap tetap bisa dipenuhi di paket Gratis: cukup pilih 3 minat atau bakat di Potensi Diri.
- SQL 183 (opsional): batas Talent Type dan Life Balance bisa diubah di Admin > Paket.

## 0.109.0 - 2027-01-01
- Pomodoro layar penuh dengan timer besar, konfirmasi saat Selesai, dan semi fokus (Plus).
- Musik: gamelan, popdut, 24 lagu lofi, playlist bergantian, dan link YouTube (Plus).
- Gratis: 25/5, fokus penuh, hujan, serta satu lagu lofi, gamelan, dan popdut.

## 0.108.0 - 2027-01-01
- Mentoring dan event EClub sekarang diingatkan sekali lagi sekitar 1 jam sebelum mulai, lewat HP dan lonceng. Yang baru memesan siang hari juga kebagian.
- Pengingat HP yang baru selalu berbunyi, walaupun pengingat kemarin belum dihapus dari HP. Kabar dari tugas yang berbeda tidak lagi saling menimpa.
- Pilih notifikasi: mematikan Aktivitas & tim atau Acara sekarang berlaku untuk semua kabar jenis itu, termasuk rapat, tindak lanjut, titipan, dan event.
- Tagihan, deposito, dan gajian tetap diingatkan walaupun pengingat malam dimatikan admin.
- Pujian setelah mengisi hanya muncul kalau benar-benar tersimpan, cukup satu kotak, dan tidak dobel dengan pop-up Teman Tumbuh.
- Kalimat pujian ditambah banyak dan tidak berulang berturut-turut. Sekarang juga muncul saat mencentang poin tugas, menabung untuk mimpi, membayar tagihan, menyelesaikan pengingat, dan mengisi Rapor Mingguan.
- Tidak ada SQL baru.

## 0.107.0 - 2027-01-01
- Jadwal jadi satu: event EClub yang Anda ikuti, mentoring, dan shift toko tampil di Acara, di Panduan hari, dan di kartu Hari ini. Tidak perlu ditulis lagi.
- Plus: event dan mentoring ikut muncul di Google Calendar atau kalender iPhone yang sudah disambungkan.
- Sekarang ngapain? ikut menunjukkan Pengingat yang jatuh tempo.
- Pomodoro bisa dimulai dari daftar hari ini, langkah mimpi, atau rencana.
- Rapor Mingguan menampilkan hari kebiasaan, waktu fokus, dan pelajaran yang selesai.
- Pro AI: Asisten AI ikut membaca jadwal, pengingat, fokus minggu ini, waktu fokus, pesanan baru, dan stok yang menipis.
- Halaman yang isinya dobel digabung. Rekap & rekomendasi kini ada di Growth Compass. Aktivitas & kebiasaan kini ada di Aktivitas dan Tantangan. Semua data tetap ada, dan link lama tetap sampai.
- Tidak ada SQL baru.

## 0.106.0 - 2027-01-01
- Kelima tes punya nama baru: Growth Stage (lihat tahap Anda), Talent Type (kenali bakat bawaan), People Style (cara menghadapi orang lain), Business Skills (keterampilan usaha), dan Life Balance (keseimbangan hidup). Semua hasil lama tetap tersimpan.
- Penjelasannya memakai gambaran perjalanan: mimpi adalah tujuan, SEF arah dan tahapnya, usaha atau pekerjaan kendaraannya, dan tes mengenali orang di dalamnya.
- Setelah kelima tes terisi, Anda mendapat satu kesimpulan. Gratis: ringkasan dan satu langkah. Plus: kesimpulan lengkap yang terhubung dengan mimpi, bisnis, keuangan, dan kegiatan.
- Pro AI: arahan pribadi untuk 4 minggu dari semua catatan Anda. Hasilnya tersimpan, dan setiap langkah bisa dimasukkan ke rencana.
- Menu menampilkan satu kalimat penjelasan di bawah setiap nama tes. Mencari dengan nama lama tetap bisa.
- Tidak ada SQL baru. Alamat halaman, kunci tes, dan tabel tidak berubah.

## 0.105.1 - 2027-01-01
- Lokasi kerja: link dari tombol Bagikan di aplikasi Google Maps sekarang terbaca, nama tempatnya terisi sendiri bila dikosongkan.
- Tombol nyala dan mati Lokasi kerja menjadi tombol geser Wajib di lokasi, dengan keterangan Aktif atau Tidak aktif.
- Link yang sudah ditempel ikut tersimpan saat menekan Simpan, walaupun tombol + belum ditekan.
- Tidak ada SQL baru.

## 0.105.0 - 2027-01-01
- Lokasi kerja (opsional, SQL 182): pemilik menentukan titik dan jarak untuk Aktivitas atau shift bisnis, tim hanya bisa mulai kerja di sekitarnya. Dijaga di database untuk semua tombol mulai. Koordinat anggota tidak disimpan.
- Paket: fitur `work_geo` (Gratis 0, Plus dan Pro AI bebas), dihitung dari paket pemilik.
- Pengaturan jam kerja Aktivitas menjadi "Timer & jam kerja", dengan pilihan "Matikan timer".

## 0.104.0 - 2027-01-01
- Halaman baru Siapa Saya: kelima tes dijelaskan dengan bahasa yang sangat mudah, lengkap dengan gunanya, kapan dipakai, contoh hasil, dan apa bedanya.
- Dua contoh nyata dari awal sampai akhir: Bu Sari si penjual kue dan Dina si karyawan.
- Hasil tes Anda digabung menjadi satu. Gratis: ringkasan dan satu langkah. Plus: kesimpulan lengkap dan tiga langkah. Pro AI: dibahas dengan Coach AI.
- Wheel of Life sekarang bernama Roda Hidup, supaya tidak tertukar dengan 8 Wheel. Hasil lama tetap ada.
- Setiap tes punya satu baris penjelasan di atasnya: tes ini menjawab pertanyaan apa.
- Coach AI sekarang ikut membaca hasil Roda Hidup, bila Anda mengizinkan.
- Tidak ada SQL baru.

## 0.103.0 - 2027-01-01
- Hari ini punya kartu yang bisa digeser: angka pekan ini, keuangan, aktivitas, ikhtiar, bisnis, dan hasil tes. Masing-masing singkat, dengan tombol cepatnya.
- Plus dan Pro AI: pilih sendiri kartunya dari semua fitur, sampai 10, lalu urutkan. Gratis: kartu dasar dengan susunan tetap.
- Daftar kebiasaan, tugas, dan syukur hari ini langsung terlihat, tinggal ketuk untuk mencentang.
- Sekarang ngapain? dan hal yang butuh perhatian menjadi satu kartu: satu hal terpenting di atas, sisanya di bawahnya.
- Pengingat cerdas (Pro AI) pindah ke bagian atas Hari ini.
- Rekap singkat obrolan member tampil di Taman. Ruang diskusi lengkap tetap di Aktivitas.
- Tidak ada SQL baru.

## 0.102.0 - 2027-01-01
- Hari ini khusus yang serius dan cepat. Ketuk Uang, Kebiasaan, Syukur, atau Tugas, isinya langsung muncul di tempat. Di bawahnya 7 tombol fitur pilihan Anda dan Menu.
- Angka di 4 tombol itu sekarang sama persis dengan makanan Teman Tumbuh di Taman.
- Mimpi di Hari ini menjadi kecil dan berfoto, dengan tombol Kerjakan dan Sisihkan. Tekan Semua mimpi untuk membuka semuanya. Tombol cepat di mimpi lain tidak mengganti mimpi utama.
- Sekarang ngapain? cukup satu baris, tekan untuk membuka tombolnya.
- Ikhtiar Langit pindah ke Hari ini, satu kartu dengan Amalanku dan Al-Qur'an.
- Taman khusus yang seru: Teman Tumbuh, mimpi bergambar besar, Tahap saya, misi dan poin, lencana, dan musim. Peta Mimpi menjadi deretan titik di bawah gambarnya, Wilayah perjalanan menjadi satu dengan Tahap saya.
- Ruang diskusi, kilas balik, dan acara terdekat pindah ke Aktivitas. Ajak teman dan komisi pindah ke Profil.
- Tombol bawah sekarang sama untuk semua paket: Taman, Aktivitas, Hari ini, Belajar, Profil.
- Gratis: 1 mimpi dengan tampilan yang sama. Plus dan Pro AI: mimpi tanpa batas dan semua tahap terbuka.
- Tidak ada SQL baru.

## 0.101.0 - 2027-01-01
- Mimpi tampil sebagai gambar di paling atas Hari ini. Pilih dari 12 gambar bergerak atau pakai foto sendiri. Awalnya redup, lalu makin terang setiap Anda melangkah atau menabung.
- Kartu Sekarang ngapain? menunjukkan satu hal yang paling penting saat ini, lengkap dengan alasannya.
- Panduan hari: empat bagian hari tanpa jadwal yang kaku, dan pilih 1 sampai 3 hal penting. Isinya dari rencana, tugas, acara, dan kebiasaan yang sudah ada.
- Tahap saya di Taman Tumbuh mengenalkan urutan bertumbuh (Spark, Survive, Sustain, Scale Up, Spread Up) satu per satu, dengan 3 hal yang tercentang sendiri dari catatan Anda.
- Langkah awal kini dimulai dari satu catatan uang, lalu satu mimpi, lalu kenali posisi. Yang sudah selesai tidak perlu mengulang.
- Foto mimpi dikecilkan di HP, hanya Anda yang melihatnya, dan ikut Backup & Restore.
- Gratis: 1 mimpi bergambar, Sekarang ngapain?, dan Panduan hari. Plus: mimpi tanpa batas dan jam bagian hari sendiri. Pro AI: AI mengusulkan hari Anda dan membaca kapan Anda paling fokus.
- Pusat Informasi, tur, halaman depan, dan Cerita ikut diperbarui.
- SQL 179_rasa_mimpi_panduan_hari (pemilik aplikasi).

## 0.100.0 - 2027-01-01
- Pomodoro: 25 menit fokus 5 istirahat, atau 50 fokus 10 istirahat. Bisa dari tugas Aktivitas (timer kerja ikut menyala), dari shift, atau dari halaman Pomodoro.
- Musik fokus: hujan, ombak, hutan, lofi, up-beat, atau tanpa musik. Dibuat oleh aplikasi sendiri, jadi bebas hak cipta dan tidak memakai kuota. Bunyi mulai dan bunyi istirahat berbeda.
- Rincian shift mencatat siklus ke berapa, mengerjakan apa, dan jam berapa. Laporan Aktivitas menghitung siklus per orang.
- Gratis: 25/5 dan suara hujan. Plus (juga saat shift atau di Aktivitas tim): 50/10 dan semua musik.
- SQL 180_pomodoro (pemilik aplikasi).

## 0.99.0 - 2027-01-01
- Bisnisku > Tim: ada peran baru Produk. Orang yang diberi peran ini bisa mengajukan produk baru atau minta menghapus produk.
- Pemilik mendapat pemberitahuan, lalu tinggal Setujui atau Tolak. Daftar produk baru berubah setelah disetujui.
- Pengaju dikabari hasilnya dan bisa membatalkan ajuan yang masih menunggu.

## 0.98.0 - 2027-01-01
- Tes baru: 28 pilihan singkat untuk menemukan pekerjaan yang paling menghidupkan Anda dari delapan jalur. Sekitar 5 menit, terbuka untuk semua paket.
- Hasilnya grafik jaring laba-laba dengan dua garis: yang Anda sukai dan yang sehari-hari dikerjakan.
- Satu langkah kecil dari hasil tes bisa langsung dimasukkan ke Hari ini.
- Plus: analisa lengkap, jebakan uang, ide penghasilan, rekan pelengkap, rencana 4 minggu, simpan PDF, dan ulangi kapan saja. Pro AI: dibahas dengan Coach AI.
- Tersambung ke Kartu Karakter, Potensi Diri, Rekap, ide penghasilan, dan Coach AI.
- SQL 178_jalur_rezeki (pemilik aplikasi), hanya supaya batas paketnya bisa diubah di Admin.

## 0.97.0 - 2027-01-01
- Mimpi utama tampil di Hari ini dengan satu langkah kecil untuk hari itu. Cukup sekitar 10 menit, dan boleh sebagian saja.
- Centang di Hari ini atau di halaman Mimpi, keduanya ikut tercentang.
- Tombol Sisihkan uang untuk mimpi, dan tawaran menyisihkan sedikit setelah uang masuk pribadi dicatat.
- Belum tahu mimpinya? Jawab 3 pertanyaan, lalu pilih dari 3 saran, termasuk mimpi kecil 30 hari.
- Tutup hari ini dan Rapor Mingguan menunjukkan langkah untuk mimpi.
- Plus dan Pro AI: diingatkan di HP pada waktu luang pilihan Anda, dan jejak 30 hari. Gratis: jejak 7 hari.
- SQL 177_mimpi_harian (pemilik aplikasi).

## 0.96.0 - 2027-01-01
- Tombol Tutup hari ini di Taman, mulai jam 20.00 WIB, untuk hari yang memang tidak selesai.
- Makanan yang separuh daftarnya sudah selesai tetap bisa disuapkan setelah hari ditutup.
- Tugas yang belum selesai bisa dipindah ke besok, dan Anda yang memilih. Tugas rutin tetap mengikuti jadwalnya sendiri.
- Bisa dibuka lagi sebelum jam 24.00 WIB. Tugas yang tadi dipindah kembali ke hari ini.
- Setelah ditutup, ajakan mengisi tantangan berhenti sampai besok. Waktu sholat tetap diingatkan.
- SQL 176_tutup_hari (pemilik aplikasi).

## 0.95.0 - 2027-01-01
- Bacaan rutin Al-Qur'an punya tempat sendiri. Membuka surat lain, misalnya Yasin atau Al-Kahfi, tidak lagi menggeser ayat bacaan rutinmu.
- Surat lain tercatat terpisah di Bacaan lain, lengkap dengan ayat terakhirnya. Bisa dilanjutkan atau dibaca dari awal.
- Saat membaca surat lain ada pita emas di atas: Ke rutin untuk kembali, atau Jadikan rutin untuk pindah ke surat itu.
- Tempat rutinnya keliru? Tekan Ubah ayatnya di halaman depan Al-Qur'an, lalu pilih ayatnya. Terbuka untuk semua paket.
- SQL 175_quran_bacaan_lain (pemilik aplikasi).

## 0.94.0 - 2027-01-01
- Mentoring 1-on-1 terbuka setiap hari pukul 13.00, 14.00, 20.00, dan 21.00 WIB, selalu untuk 14 hari ke depan. Satu jam hanya untuk satu orang.
- Harga mentoring Rp750.000, harga perkenalan Rp499.000 sampai 31 Januari 2027. Member Plus dan Pro AI Rp399.000.
- Paket Didampingi Nyala Lagi sekarang berisi 1 sesi mentoring dengan Bryan, khusus 10 orang. Jadwalnya dipilih dari akun, paling lambat 30 hari sesudah pelatihan, dan ada pengingatnya.
- Halaman Nyala Lagi menampilkan berapa yang dihemat di paket Didampingi, dihitung otomatis dari harga yang sedang berlaku.
- Admin > Mentoring & Event: atur jam, harga, dan link meeting sekali saja. Tutup satu hari atau satu jam, atau minta peserta memilih jam lain. Butuh SQL 174.

## 0.93.0 - 2027-01-01
- Nyala Lagi sekarang punya tujuh bahan bonus: 100 perintah AI, 50 balasan WhatsApp, 90 ide konten, kalkulator harga jual, lembar corong pemasaran, lembar kerja, dan kartu saku 10 ilmu.
- Halaman baru Bahan siap pakai (menu Belajar): semua bahan itu bisa dibeli satuan dan diunduh kapan saja. Harganya sama untuk Gratis, Plus, dan Pro AI.
- Nilai bonus dan kelipatannya di halaman Nyala Lagi dihitung otomatis dari harga yang sedang berlaku.
- Admin > Mentoring & Event: unggah semua file bahan sekaligus dan ubah harganya. Butuh SQL 173.

## 0.92.1 - 2027-01-01
- Pengingat bertahap untuk satu hal (3 hari lagi, besok, hari ini, lewat) hanya menyala satu, yaitu yang terbaru.
- Pengingat tagihan usaha, gaji, dan langganan padam setelah dibayar atau diperpanjang.
- Kabar terbaru yang belum dibereskan tetap menyala sampai dikerjakan, dibalas, atau dibuka. Tugas baru padam setelah mulai dikerjakan.
- Kabar yang sudah dibuka tapi pekerjaannya belum selesai menyala lagi besoknya, sekali sehari, tanpa bunyi di HP. Yang digeser tidak muncul lagi.
- SQL 172_kabar_satu_per_hal (pemilik aplikasi).

## 0.92.0 - 2027-01-01
- Angka di lonceng ikut turun sendiri saat pekerjaannya sudah beres: dicentang, selesai, dibayar, dijawab, atau dikerjakan orang lain. Kabar lama juga ikut dirapikan.
- Membuka halaman tugas, rapat, acara, pesanan, atau mimpi membuat kabar tentang hal itu dianggap sudah dibaca.
- Kabar biasa yang tidak perlu dikerjakan, misalnya "Tugas selesai", berhenti menyala setelah 1 hari. Kabarnya tetap ada di daftar.
- Dua tagihan yang jatuh tempo di hari yang sama sekarang muncul sendiri-sendiri, lengkap dengan namanya.
- SQL 171_kabar_ikut_beres (pemilik aplikasi).

## 0.91.0 - 2027-01-01
- Ketuk tulisan di daftar makanan Tumbu untuk langsung mencentangnya. Ketuk lagi untuk membatalkan. Rinciannya lewat tombol Lihat.
- Yang selesai di Hari ini, Tantangan, Amalanku, atau Aktivitas otomatis ikut tercentang di Taman, dan sebaliknya.
- Tambah kebiasaan dan Tambah tugas selalu ada di Taman, juga sesudah makanannya disuapkan. Tanda tanya menjelaskan bedanya dengan tantangan dan Ikhtiar Langit.
- Amalan dan tantangan yang dikerjakan beberapa kali sehari bisa dicentang satu per satu dari Taman.
- Di Hari ini, tulisan rencana pribadi juga bisa diketuk untuk mencentang.

## 0.90.0 - 2027-01-01
- Nyala Lagi sekarang kegiatan rutin. Jadwal terdekat tampil di bagian atas halaman Belajar untuk semua member.
- Harga baru Nyala Lagi: Rp149.000 sampai 20 Januari, lalu Rp199.000. Member Plus dan Pro AI Rp119.000. Didampingi Rp349.000.
- Bonus peserta: paket Mandiri mendapat EClub Plus 1 bulan sesudah mengisi EClub di 7 hari berbeda setelah pelatihan. Paket Didampingi mendapat EClub Pro AI 1 bulan. Diaktifkan sendiri di halaman Event.
- Halaman penjualan berisi 10 ilmu yang didapat, bonus tiap paket, dan alasan daftar sekarang.
- Halaman Affiliate menampilkan Nyala Lagi lengkap dengan link Anda dan besar komisinya. Tombol Bagikan di Event dan Belajar langsung menuju halaman Nyala Lagi.
- Kartu event menulis harga umum dan harga member berdampingan, supaya tidak tertukar.
- Admin > Jadwal: tombol Buat jadwal berikutnya menyalin acara lama. Tanggal, harga, kursi, paket, bonus, link Zoom, dan link bahan peserta bisa diatur.
- Halaman eclub.co.id/nyala-lagi otomatis memakai jadwal terdekat yang masih ada kursinya. Kalau ada beberapa tanggal, pendaftar bisa memilih.
- SQL 170_jadwal_rutin (pemilik aplikasi).

## 0.89.0 - 2027-01-01
- Halaman baru untuk pelatihan pengembangan diri Nyala Lagi: eclub.co.id/nyala-lagi. Pilih paket Mandiri atau Didampingi, lalu bayar.
- Paket Didampingi langsung mengaktifkan EClub Plus 1 bulan setelah pembayaran diterima. Masa aktif yang masih berjalan disambung.
- Peserta event bisa mengambil sertifikat di halaman Event setelah acara selesai.
- SQL 168_event_paket (pemilik aplikasi).

## 0.88.0 - 2027-01-01
- Makanan Tumbu baru siap setelah semua yang dijadwalkan hari itu selesai.
- Ketuk Tugas, Kebiasaan, Syukur, atau Uang di Taman untuk melihat daftarnya dan batang kemajuannya. Ketuk satu baris untuk langsung mengerjakannya.
- Belum ada tugas atau kebiasaan? Tulis langsung dari Taman.
- Kebiasaan, tantangan, dan Amalanku terkumpul dalam satu daftar.
- Yang terlambat dari hari lain terlihat, tetapi tidak menahan makanan hari ini.

## 0.86.1 - 2027-01-01
- Taman sekarang menampilkan asal setiap makanan Tumbu, misalnya "Tugas: Tugas selesai atau di-ACC, 07.40".
- Makanan hanya siap dari kegiatanmu sendiri. Penjualan kasir dan acara dari Google Kalender tidak lagi dihitung sebagai kegiatanmu.
- Satu pekerjaan dihitung satu kali. Uang yang tercatat otomatis dari kasir, tugas, atau belanja stok masuk ke Tugas, bukan Uang.
- ACC laporan uang tim dihitung sebagai Tugas.
- SQL 169_asal_makanan_tumbu (pemilik aplikasi).

## 0.85.2 - 2026-12-31
- Saat menekan tombol atau menu, judul halaman tujuan langsung muncul. Tidak lagi layar kosong.
- Pindah halaman lebih ringan: aplikasi tidak lagi menghitung ulang langkah awal di setiap ketukan.
- Jadikan target terbuka lebih cepat. Isian formulirnya menyusul sendiri.
- Pindah tab di dalam aktivitas tidak lagi kadang tertahan beberapa detik.

## 0.85.1 - 2026-12-31
- Tombol yang menuju satu bagian halaman sekarang berhenti tepat di bagian itu, di semua halaman. Dulu sering berhenti di paling atas.
- Belum masuk akun saat membuka pemberitahuan? Setelah masuk, Anda langsung sampai di halaman yang tadi dituju.
- Punya lebih dari satu bisnis? Pemberitahuan pesanan, stok, produksi, dan ulasan membuka bisnis yang benar.
- Lihat di Keuangan, Cocokkan saldo, Tagihan & Piutang, dan angka usaha di Rapor Mingguan membuka buku usahanya, bukan Pribadi.
- SQL 167_kabar_bisnis_tepat (pemilik aplikasi).

## 0.85.0 - 2026-12-31
- Tantangan & Kebiasaan, Aktivitas, Acara, dan Ikhtiar Langit sekarang ada di Menu bagian Action Plan, bersama Target. Tombol di Hari ini dan menu bawah tetap.
- Di halaman Target ada bagian baru: Cara menjalaninya. Terlihat apa yang sudah berjalan untuk mimpi Anda, dan yang belum bisa langsung dimulai.
- Halaman mimpi juga menampilkan acara yang tersambung ke mimpi itu.

## 0.84.1 - 2026-12-31
- Saran di Target hanya memakai usaha milik Anda. Produk dari usaha yang hanya Anda kelola tidak disarankan lagi, karena hasilnya bukan uang Anda.
- Punya lebih dari satu usaha? Produk dari semua usaha milik Anda sekarang bisa dipilih.
- Saran fokus mingguan dan saran AI juga tidak lagi memakai hasil usaha yang hanya dikelola.

## 0.84.0 - 2026-12-31
- Ada tanda tanya baru di Arah minggu ini, Target, Peta Income, dan Rapor Mingguan. Ketuk untuk melihat penjelasannya.
- Pusat Informasi punya panduan baru: dari mimpi sampai Hari ini, semuanya tersambung.
- Nama pop-up hari Minggu sekarang sama di semua tempat: Rapor Mingguan.

## 0.83.0 - 2026-12-31
- Makanan Tumbu sekarang kamu yang menyuapkan. Laporan yang terisi menyiapkan makanannya, lalu ketuk Suapi di Taman. Makanan menunggu sampai 2 hari.
- Tumbu tumbuh pelan: 1 suapan = 1 gizi, paling banyak 4 sehari. Ukuran semua Tumbu dihitung ulang dengan aturan ini. Poin, koleksi, dan lencana tetap.
- Tugas ikut terisi dari ACC, tugas tim, jualan, stok, dan produksi. Kebiasaan ikut terisi dari tantangan dan ibadah di Ikhtiar Langit.
- Hari tanpa uang masuk atau keluar bisa dilaporkan dengan satu ketukan dari tombol Uang.
- Poin di Papan Juara sekarang memakai hitungan yang sama dengan poin di Taman.
- SQL 166_suapi_tumbu (pemilik aplikasi).

## 0.82.0 - 2026-12-31
- Mencatat uang hari ini langsung terbaca di Taman dan Hari ini, walau tanggal belanjanya kemarin.
- Menyisihkan tabungan mimpi dan mencocokkan saldo juga dihitung sudah mengurus uang hari ini.
- SQL 165_catat_uang_terbaca (pemilik aplikasi).

## 0.81.0 - 2026-12-31
- Bukti tugas yang diarsip sekarang disimpan 30 hari (dulu 7 hari). Nota keuangan tetap 6 bulan.
- Pengingat sebelum dihapus dikirim 7 hari dan 1 hari sebelumnya.
- SQL 164_bukti_30_hari (pemilik aplikasi).

## 0.80.0 - 2026-12-31
- Sekali mulai produksi bisa berisi beberapa barang. Jadinya satu kartu: judul, lalu nama barang dan jumlahnya.
- Kartu yang sedang dibuat ada paling atas. Isi jumlah yang jadi, tekan satu tombol, stok semuanya bertambah.
- Bahan yang dibutuhkan dijumlahkan untuk semua barang, jadi yang kurang langsung terlihat.
- SQL 163_produksi_satu_kartu (pemilik aplikasi).

## 0.79.0 - 2026-12-31
- Peta Income pindah ke Keuangan dan terisi sendiri dari catatan uang Anda. Tidak perlu mengetik penghasilan dua kali.
- Rencana Income dan Target Jualan jadi satu menu: Target. Pilih jual berapa per hari, atau uang masuk berapa per bulan. Progresnya terisi dari Kasir dan catatan Keuangan.
- Kekurangan untuk mimpi di Peta Income bisa langsung dijadikan target dengan satu ketukan.
- Setiap Minggu, Rapor Mingguan muncul di Hari ini dengan angka yang sudah terisi. Pilih satu fokus, lalu fokus itu menemani Anda setiap hari.
- Semua ini juga ada di paket Gratis: 1 target, peta bulan ini, dan 1 fokus. Plus: beberapa target, perbandingan bulan lalu, dan perkembangan 6 bulan. Pro AI: saran AI langsung jadi fokus.
- SQL 162_arah_uang (Ridha).

## 0.78.0 - 2026-12-31
- Halaman Produksi sekarang tiga tab: Produksi, Bahan baku, dan Produk, lengkap dengan tanda habis atau menipis.
- Mulai produksi cukup ketuk produknya, atur jumlah, lalu tekan satu tombol. Bahan yang kurang langsung terlihat.
- Tim produksi punya Ruang produksi di Aktivitasnya: lihat bahan dan produk tanpa harga, dan bisa memulai produksi sendiri.
- SQL 161_produksi_tim (pemilik aplikasi) untuk Ruang produksi tim.

## 0.77.0 - 2026-12-31
- Bisnisku > Stok dirombak (Ridha): kartu bergambar seperti Produk, dipisah "Ada yang habis" dan "Masih ada", ubah stok lewat lembar dengan − / + untuk semua ukuran sekaligus (`adjustStock` kini menerima banyak barang). Tanpa SQL.

## 0.76.0 - 2026-12-31
- Nomor atau nama pelanggan salah ketik? Betulkan sekali di Pelanggan, di Pesanan, atau langsung setelah transaksi. Semua pesanan, nota, dan piutangnya ikut berubah, termasuk yang sudah selesai.
- Nomornya ternyata sudah tersimpan atas nama lain? Keduanya bisa digabung jadi satu riwayat.
- Tambahkan ke Aktivitas sekarang ada di daftar Pesanan. Tugas yang sudah dibuat bisa diubah judulnya dan ditambah poin dari template.
- Salin link toko langsung dari halaman Kasir.
- SQL 159_betulkan_pembeli (Ridha). Pesanan lama yang nomornya belum ikut dibetulkan otomatis.

## 0.75.0 - 2026-12-31
- Petugas diingatkan di HP sekitar 5 menit sebelum shift mulai, selain pengingat 30 menit yang sudah ada.
- Saat waktunya shift, aplikasi langsung menawarkan Mulai shift, walau tugas di Aktivitas sudah berjalan lebih dulu.
- Pemilik bisa mengatur tenggang waktu di Bisnisku › Shift. Bawaannya 10 menit. Mulai di dalam tenggang dihitung tepat waktu.
- Jadwal shift yang baru dibuat atau diubah hari itu juga tetap diingatkan.
- SQL 158_pengingat_tenggang_shift (Ridha). Pengingat untuk semua petugas termasuk akun Gratis; tenggang waktu diatur pemilik Plus atau Pro AI.

## 0.74.0 - 2026-12-30
- Layar Keuangan lebih mudah dibaca: pilih buku, lihat uang di tangan Anda, lalu perjalanan uang dari awal bulan sampai sekarang.
- Cocokkan saldo: isi saldo di aplikasi bank, catatan langsung sama dengan saldo asli.
- Uang lewat: uang orang lain yang singgah di rekening Anda tidak lagi dihitung penghasilan, belanja, atau kekayaan.
- Laporan 1 halaman yang mudah dibaca. Plus: laporan lengkap dengan neraca, umur piutang, dan perbandingan. Pro AI: laporannya dijelaskan.
- Istilah dirapikan: Buku untuk Pribadi dan usaha, Kantong untuk tempat uangnya.
- SQL 157_cocokkan_saldo_uang_lewat (Ridha). Gaji diri dari kas usaha sekarang dihitung pemasukan di buku Pribadi.

## 0.73.0 - 2026-12-29
- Mulai kerjakan tugas saat jadwal shift? Muncul pertanyaan "Mulai shift juga?", lengkap dengan isian uang laci.
- Mulai shift padahal ada tugas hari ini? Tugasnya langsung ditawarkan untuk dimulai.
- Stop kerja atau semua tugas beres: ditanya apakah shift juga selesai. Shift selesai: tugas yang tersisa bisa langsung dilaporkan.
- Uang laci boleh diisi 0, artinya mulai tanpa uang laci. Uang tunai yang diterima tetap dihitung saat pulang.
- SQL 156_sambung_shift_tugas (Ridha). Semua anggota tim termasuk akun Gratis; pemilik bisnis Plus atau Pro AI.

## 0.72.0 - 2026-12-29
- Isi paket boleh produk bervarian. Ukuran atau variannya dipilih saat paket dijual, di etalase, Kasir, dan Pesanan (Ridha). Stok ukuran yang dipilih yang berkurang. SQL 155_paket_pilih_ukuran.
- Paket lama yang berisi ukuran tertentu tetap berjalan, dan ukuran tetap masih bisa dipilih lewat "Selalu M".
- Pembagian tetap: Gratis melihat contoh, Plus membuat paket, Pro AI mendapat saran paket (sekarang per produk).

## 0.71.0 - 2026-12-29
- Karyawan yang memegang Kasir dan tugas Aktivitas cukup menekan Mulai shift satu kali. Pemilik menyalakannya di Bisnisku › Shift.
- Laporan shift memuat penjualan dan tugas dalam satu halaman, termasuk tugas yang masih menunggu ACC.
- SQL 154_sekali_mulai. Pemilik Plus dan Pro AI yang menyalakan, karyawan cukup akun Gratis (Ridha).

## 0.70.0 - 2026-12-29
- Desain nota (Ridha, tanpa SQL): `/bisnis/kasir/pengaturan#nota`, disimpan di `shops.pos`. Gaya, ukuran nama dan logo, nama, slogan, alamat khusus nota, ucapan, info, dan pilihan yang ditampilkan. Pemilik Plus dan Pro AI.
- Nota cetak dirapikan: warna latar logo yang rata dibuang, nama panjang tetap satu baris, data nota sejajar, nomor WA mudah dibaca. Kiriman ke printer memakai potongan lebih besar supaya logo tidak bergaris.

## 0.69.4 - 2026-12-28
- Pemberitahuan di lonceng dan di Aktivitas bisa digeser ke samping untuk dihapus, dengan Urungkan 5 detik (Ridha, Semua). Laptop: ikon tempat sampah.
- Pemberitahuan yang meminta tindakan hilang sendiri begitu dibereskan orang lain, misalnya sudah di-ACC atasan lain (SQL 153_kabar_hilang_sendiri).

## 0.69.3 - 2026-12-28
- Cetak nota ke printer Bluetooth klasik yang sudah dipasangkan (RPP02N) lewat Web Serial, Chrome Android 138+ dan laptop (Ridha, tanpa SQL). Jalur BLE memilih saluran cetak yang benar dan mencoba sambung dua kali.
- Pilihan cara cetak saat pertama kali atau saat gagal; cara yang berhasil diingat. RawBT membuka Play Store bila belum terpasang.

## 0.69.2 - 2026-12-28
- Hari ini terbuka lebih cepat: salam, kotak kabar, dan daftar kerja muncul dulu, kartu di bawahnya menyusul sendiri. (Semua, tanpa SQL)
- Aktivitas, Keuangan, Laporan Keuangan, Home, dan Profil juga lebih cepat dibuka.
- Kalau satu kartu gagal dimuat, kartu lain tetap bisa dipakai. Tekan Coba lagi di kartu itu.

## 0.69.1 - 2026-12-28
- Tombol kembali HP menutup pop-up, notifikasi, lembar, atau konfirmasi yang sedang terbuka, bukan memindahkan halaman di belakangnya (Ridha). `src/lib/back-layer.ts`, tanpa SQL. Berlaku untuk Semua.
- Diary: kembali dari catatan menuju daftar; menulis yang belum disimpan ditanya dulu.
- Pengingat cerdas (Pro AI): sapaan mengikuti jam dibaca, nama tagihan tidak dobel, uang yang kurang ditulis "kurang", bukan angka minus.

## 0.69.0 - 2026-12-28
- Tujuh usulan dari pemeriksaan sebelum rilis, disetujui Ridha 28 Des. SQL `152_cek_nomor_wa_stok_habis.sql`.
- Asisten WhatsApp (Pro AI): catatan uang yang jelas diterima tanpa kata "catat" (`src/lib/money-note.ts`). Pertanyaan, bukti bayar, dan rencana tetap untuk tim EClub.
- Toko online (Plus): barang yang stoknya habis tidak bisa dipesan, dijaga juga di database. Pilihan penjual `shops.sell_empty`.
- Nomor WhatsApp dicek dengan kode 4 angka saat diisi atau diganti (Semua). Nomor lama dianggap sudah dicek. Nomor yang belum dicek tidak dikirimi pesan dan tidak bisa mencatat lewat WhatsApp.
- Notifikasi pagi: yang lebih dari 14 hari tidak membuka EClub hanya mendapat ajakan kembali tiap Senin (Semua).
- Halaman Paket: tiga pilihan di atas, isi Pro AI dan perbandingan lengkap dilipat (Semua).
- Halaman depan disimpan di CDN dan diperbarui tiap 5 menit; ikon centang diganti teks.
- Sapaan tanpa nama tidak lagi memakai "Sahabat" (`src/lib/greet.ts`).

## 0.68.2 - 2026-12-27
- Pemeriksaan sebelum rilis (Ridha). SQL `151_rapikan_izin.sql`.
- `redirect()` di halaman `(app)` diganti `<Go to>` (`src/components/go.tsx`): redirect server di halaman yang dialirkan bertahap membuat layar putih saat dibuka langsung. `/progress` dan `/avatar/pasar` dialihkan di `next.config.ts`.
- `AppCrash` memuat ulang sekali untuk error perangkaian halaman (`isPaintError`).
- Pesanan etalase online: lonceng + push ke pemilik dan kasir (pemicu `shop_order_online_notify`).
- SQL 151 juga: `ws_acc_remind()` hanya untuk jadwal otomatis, izin `networth_snapshots`, member membaca pendaftaran event miliknya (CV Saya).
- `pageAll()` untuk data lebih dari 1.000 baris: laporan toko, pelanggan push, pengingat utang, laporan gaji, cron pagi.
- Cron pagi berhenti mengirim salam lebih awal supaya pengingat acara dan mentoring tetap terkirim sebelum batas 60 detik.
- Asisten WhatsApp: daftar baru setelah `selesai`, pencarian kata kunci, "Yang mana?" bila mirip, `nihil` tidak menyangkal transaksi yang sudah ada, satu nomor untuk beberapa akun memilih akun yang punya asisten.
- `status-suggest.ts` mengenali penyangkalan, rencana, dan harapan; angka seperti 1.500.000 tidak terpotong. `guessCategory` mencocokkan kata utuh.

## 0.68.1 - 2026-12-27
- Tombol fitur di Hari ini: 7 tombol + Menu, dan member memilih sendiri 7 tombolnya (Ridha, semua paket, tanpa SQL). Daftar di `src/lib/today-menu.ts`, pilihan disimpan di `user_metadata.today_menu`.
- Urutan tidak lagi berubah sendiri mengikuti kebiasaan membuka menu.

## 0.68.0 - 2026-12-27
- Penyederhanaan tampilan semua halaman anggota (Ridha, tanpa SQL). Sebab: Hari ini menumpuk dan terlalu banyak tulisan kecil.
- Hari ini diurutkan ulang: kabar + 4 laporan harian, perlu perhatian, daftar kerja (5 baris, sisanya dilipat), acara, tantangan, satu kartu Rutinitas (kebiasaan, Al-Qur'an, Amalanku, Diary), layanan, Keuangan. Paling banyak satu ajakan paket.
- Komponen `Info` (tanda tanya di samping judul, pop-up). `PageHeader` memakainya secara bawaan; `show` untuk halaman pembayaran dan peringatan.
- Profil memakai `MenuRow` per kelompok. Peta wilayah di Taman hanya menampilkan wilayah sekarang dan berikutnya, sisanya dilipat. Gerakan avatar satu baris geser, camilan bisa dilipat.
- "Cara kerjanya" di Tagihan, Kekayaan, Affiliate, dan Aktivitas dilipat. Tidak ada fitur yang dihapus.

## 0.67.1 - 2026-12-27
- Perkenalan Ikhtiar Langit (Ridha, tanpa SQL baru, perlu SQL 150): pop-up 2 kali seminggu untuk yang belum memilih agama dan belum pernah memakainya. Isinya netral. Jatah mingguan dihitung per HP (`eclub_ikhtiar_kenal`), akun baru mulai hari ketiga, jenis `ikhtiar_kenal` bisa dimatikan.
- `FaithPick` dua langkah: pilih agama, lalu "Mau diingatkan?". Pengingat sholat tidak lagi menyala tanpa ditanya saat pertama memilih Islam.

## 0.67.0 - 2026-12-27
- Personalisasi dan pilihan notifikasi (Ridha, SQL `150_pilihan_notifikasi.sql`). Sebab: pop-up pagi/sore Ikhtiar Langit tampil ke semua akun, dan "belum memilih agama" dianggap Islam.
- Pop-up pagi/sore hanya untuk yang memakai Ikhtiar Langit 14 hari terakhir. Bisa dimatikan dari pop-up.
- `/profile/notifikasi`: nyala/mati per jenis, semua paket. Disaring di satu tempat, `sendPushToSubs` (`src/lib/notif-kinds.ts`).
- Belum memilih agama = ditanya dulu (`FaithPick`) di Ikhtiar Langit dan kartu saran, bukan langsung Islam. Contoh mimpi, tantangan ibadah, stiker, jenis aktivitas, pembagian laba, dan halaman Plus ikut menyesuaikan.
- Afirmasi memakai jenis kelamin Profil, bukan avatar. Toko Avatar menyaring peci, koko, dan bros; semua barang tetap bisa dibuka.
- iPhone: kolom isian 16px supaya Safari tidak memperbesar layar.

## 0.66.0 - 2026-12-27
- Doa dan amalan sesuai hajat di Ikhtiar Langit (Ridha, SQL `149_amalanku.sql`): saran dari mimpi, tantangan baru, Jurnal Syukur, Diary, tagihan, Bisnisku, dan Aktivitas. Member memilih, lalu masuk ke daftar harian Amalanku.
- `src/lib/hajat.ts` (20 hajat, aturan kata, tanpa AI), `src/lib/deeds.ts` (60 amalan perbuatan per agama), `src/lib/ikhtiar-islam-hajat.ts` (22 doa baru, dicocokkan dengan teks kitab hadis dan Al-Qur'an). Kartu saran lama per kategori diganti.
- Tidak tumpang tindih: Tantangan dan Kebiasaan yang sama dicentang bersama, bacaan yang selesai dihitung dan Al-Qur'an tercentang sendiri.
- Diary dihitung di HP dan disimpan tanpa keterangan asal. Tulisan yang mengarah ke menyakiti diri menampilkan layanan 119 ekstensi 8 lebih dulu.
- Paket: `ikhtiar_amalan` (Gratis 3, Plus tanpa batas). Pro AI: `/api/ai/ikhtiar`, 1 kredit, hanya memilih dari daftar.

## 0.65.1 - 2026-12-27
- Al-Qur'an (Ridha, tanpa SQL): cubit dua jari untuk memperbesar dan mengecilkan huruf di keempat tampilan (14 sampai 52). Kata di antara kedua jari tetap di tempatnya. Arti dan Latin ikut berubah.
- Ukuran tampilan Arab saja (`sizeArab`) dipisah dari tiga tampilan lain (`size`). Gratis untuk semua.

## 0.65.0 - 2026-12-27
- Naik paket lebih terasa (Ridha, tanpa SQL): layar selamat sekali per kenaikan (Gratis ke Trial, Plus, atau Pro AI; Trial ke Plus; Plus ke Pro AI), untuk semua jalan termasuk yang diberi admin. Member yang sudah Plus atau Pro AI melihatnya sekali setelah pembaruan ini.
- Nuansa warna per paket lewat `[data-tier]` di `globals.css`, dasarnya tetap merah EClub. Header, sidebar, dan menu bawah ikut berubah, ditambah tanda PLUS / PRO AI di logo. Kartu harga di Paket dan halaman depan memakai warna paketnya.
- Kotak centang dan grafik 8 Wheel memakai warna tema, bukan kode warna tetap. Hari ini di mode demo tidak lagi macet.

## 0.64.0 - 2026-12-27
- Syarat Trial Plus (Ridha). SQL `148_syarat_trial.sql`: 3 langkah awal selesai, aktif 7 hari berbeda (dulu 5), umur akun 7 hari. Hari aktif = membuka aplikasi dan mengisi sesuatu, bukan hanya membuka.
- `trial_check()` satu-satunya hitungan syarat, dipakai `getTrial()` dan `start_plus_trial()`. Trial yang sudah berjalan tidak berubah.
- Kemajuan syarat tampil di Paket dan Lihat fitur Plus. Halaman depan, panduan, dan Admin > Paket ikut disesuaikan.

## 0.63.0 - 2026-12-27
- Semua aktivitas ikut memberi makan Teman Tumbuh (Ridha, SQL 147): 6 jenis "camilan" (ibadah, bisnis, kerja, belajar, mimpi, cerita) dicatat pemicu database ke `tumbu_feeds`, satu baris per jenis per hari, untuk orang yang melakukannya.
- Pengaruhnya: suasana hati (kenyang di 4 suapan, laporan atau camilan), gizi tumbuh (+1 per jenis, paling banyak 3 per hari), hari terisi, dan hari terisi Musim. Bonus hari lengkap, misi, dan peti tetap dari 4 laporan.
- Poin camilan +2 diambil di Taman (`suap_*`), kecuali ibadah dan cerita yang poinnya sudah masuk dari Ikhtiar Langit, Al-Qur'an, dan Diary. Paket `tumbu_camilan`: Gratis 1 per hari, Plus dan Pro AI semua.
- Riwayat 90 hari ke belakang ikut diisi. Pop-up terima kasih sekarang juga muncul di Taman.

## 0.62.0 - 2026-12-27
- Al-Qur'an (Ridha, tanpa SQL): "Cara membaca tajwid" (`components/quran/tajwid.tsx`), 9 hukum dengan kapan, langkah, 2 contoh, dan suara. Gratis untuk semua. Dibuka dari halaman depan Al-Qur'an, lembar Tampilan, halaman tajwid, dan daftar hukum di lembar ayat.
- Contoh ayat dibuat `scripts/quran/contoh_tajwid.py` dari data yang sudah ada, tidak diketik. Penjelasannya belum diperiksa ustadz.
- Nomor 0.61.0 dipakai PR lain.

## 0.61.0 - 2026-12-27
- Langganan (Ridha). SQL `146_langganan_nyambung.sql`: `_plan_after` jadi satu-satunya hitungan masa aktif, dipakai `fulfill_order` dan pratinjau `my_plan_preview`. Sisa Plus tidak lagi terpakai selama Pro AI berjalan, dan Plus tanpa batas waktu tidak lagi berubah jadi berbatas saat membeli Plus.
- `lib/sub.ts` = satu tempat membaca langganan dan menulis isi pengingat. Dipakai Paket, Profil, Hari ini, halaman beli, pesanan, WhatsApp, email, lonceng, dan notifikasi HP.
- Kartu "Langganan saya", baris pengingat di Hari ini (7 hari terakhir), menu Langganan saya, tab Plus / Pro AI di halaman beli, dan "Setelah dibayar: aktif sampai ...".
- Pengingat lonceng, HP, dan email pindah dari cron backup (01.00) ke cron pagi (07.00) dan memakai `renewal_days`. Peringatan hapus catatan hanya disebut bila penghapusannya dinyalakan.
- Kabar lunas satu jalan (`afterPaid`), sekarang juga lewat lonceng dan HP, dengan tanggal aktif. Nominal di pesan lunas QRIS = yang benar-benar dibayar.
- Lonceng: yang belum dibaca selalu ikut di daftar walau sudah lama, jadi angkanya cocok.

## 0.60.0 - 2026-12-26
- Al-Qur'an (Ridha, tanpa SQL): empat versi tampilan di tombol Tampilan: Arab saja, Arab dan arti, Arti per kata, Per kata + tajwid. Semuanya di dalam bingkai mushaf, dan geser halaman berlaku di semua versi.
- Data baru `public/quran/v1/kata.json` dan `tajwid.json`, dibuat dan diperiksa `scripts/quran/kata_tajwid.py`. Sumber: Word By Word Quran (SadaqaWorks, MIT) dan Quran Tajweed Annotations (quran.ws, CC BY 4.0). Belum diperiksa ustadz.
- Lembar ayat menampilkan artinya, dan di versi tajwid juga daftar hukum bacaan ayat itu.
- Pembagian: dua versi pertama Gratis untuk 30 juz. Dua versi berikutnya Gratis di Al-Fatihah dan juz 30, penuh di Plus dan Pro AI (`limits.full`). Batas paket disimpan di HP supaya Plus tetap terbuka tanpa internet.

## 0.59.2 - 2026-12-26
- Al-Qur'an (Ridha, tanpa SQL): bingkai hias, kepala surat (`KepalaSurat`), bunga nomor ayat, dan tepi baris rata. Hiasannya SVG buatan sendiri di `globals.css` (`q-bingkai`, `q-pita`, `q-pelat`, `q-bunga`).
- Rata dua sisi memakai satu kotak per kata (`Berangka kata`), supaya Chrome tidak merenggangkan huruf di tengah kata Arab.
- Arah halaman kanan ke kiri: tombol Berikutnya di kiri, Sebelumnya di kanan, geser jari ke kanan = halaman berikutnya.

## 0.59.1 - 2026-12-26
- Al-Qur'an (Ridha, tanpa SQL): tampilan bawaan sekarang halaman mushaf utuh, pas satu layar, dengan nomor "44 / 604" dan tombol pindah halaman di bawah. Awal 604 halaman dicocokkan dengan paket `quran-meta` (mushaf Madinah), tidak ada yang beda.
- Tempat yang dipilih selalu paling atas (`ratakan` di `components/quran/reader.tsx`). Penyebab geser: browser mengembalikan posisi gulir lama saat lembar pilihan ditutup, dan ayat di ujung halaman tidak punya ruang untuk naik.
- Pencarian surat mengutamakan nama yang paling pas ("an nas" = An-Nas, dulu Asy-Syarh di atas).
- Kembali (panah, tombol HP, geser) selalu ke `/amalan?tab=quran`, layar penutup tampil seketika dan menahan ketukan kedua. Akhir juz 30: tombol Tutup.
- Hari ini: ikon Al-Qur'an untuk yang memilih Islam (`quranIcon`).

## 0.59.0 - 2026-12-26
- Al-Qur'an di Ikhtiar Langit (Ridha). SQL `145_quran.sql`: `quran_state`, `quran_sessions`, `quran_marks` (RLS pemilik saja), pengingat `quran`, fitur `quran_marks` dan `quran_full`, setting `quran_enabled`.
- Halaman baca `/quran`: teks Mushaf Standar Indonesia, arti dan Latin Kemenag, huruf LPMQ. Per ayat atau per halaman, tiga warna layar, pilih surat, ayat, juz, halaman.
- Tanda berhenti, riwayat baca, target harian, hitungan khatam, dan jeda. Disimpan di HP lalu disamakan dengan akun, jadi tetap jalan tanpa internet (`public/sw.js`).
- Suara penuntun per ayat dari Islamic Network, cadangan EveryAyah. Bisa diulang dan memberi waktu menirukan.
- Tersambung ke Tantangan Tilawah, poin Amalan Baik, hari terisi, Hari ini, pengingat, dzikir sesudah sholat, dan backup.
- Admin > Paket: tombol tampilkan atau sembunyikan. Disembunyikan = hilang juga dari halaman depan, /fitur, /cerita, Paket, FAQ, dan panduan.
- Teks disusun dan diperiksa oleh `scripts/quran/build.py`: 6.236 ayat, kerangka huruf dibandingkan dengan teks Tanzil.

## 0.58.2 - 2026-12-26
- Pusat Informasi dicocokkan dengan buku panduan PDF v7 (Ridha, tanpa SQL). Artikel baru di `src/lib/guide.ts`: `stok`, `wheel`, `bantuan-ai`, `simpan-data`. Dilengkapi: `daftar-akun` (username), `asisten-wa` (nihil, ingatkan, stop pagi, mulai pagi), `pesanan`, `etalase-kartu`.

## 0.58.1 - 2026-12-26
- Penghitung Ikhtiar Langit (Ridha): tombol "Istirahat dulu" muncul di area ketuk tasbih, jadi ketukan berlebih menutup layar. Ketukan 0,7 detik pertama kini diabaikan, dan bacaan berikutnya terbuka sendiri setelah 3 detik.
- Kartu yang sudah selesai membuka bacaan itu lagi (dihitung di layar saja, catatan tetap), bukan melompat ke yang belum selesai.
- `/amalan` tidak lagi memuat ulang isinya saat alamat dibersihkan, sehingga penghitung dari notifikasi tidak tertutup setelah hitungan tersimpan. Tanpa SQL.

## 0.58.0 - 2026-12-26
- Pesanan jadi tugas Aktivitas (Ridha). SQL `144_pesanan_jadi_tugas.sql`: catatan per barang `shop_orders.items[].note` (Kasir, toko online, nota, detail pesanan), tabel `shop_order_tasks`, dan fungsi `shop_order_task_options` / `shop_order_task_add` / `shop_order_task_list` / `ws_task_orders`.
- Layar setelah bayar: Selesai (satu ketukan) atau Tambahkan ke Aktivitas (`components/shop/order-task.tsx`): tugas baru di kartu pilihan memakai `TaskFields` yang sama dengan Aktivitas, atau poin baru di tugas yang ada. Poin dari isi pesanan, template checklist, atau AI. Tombol lama "Jadikan tugas" di Pesanan diganti isian ini.
- Kasir yang bukan Pengelola hanya bisa ke Aktivitas yang dihubungkan pemilik bisnis, dan hanya melihat nama orang, kartu, dan template.
- Tugas selesai mengabari pembuatnya, pesanan batal mengabari petugasnya.
- Plus untuk pemilik, kasir dan tim boleh Gratis, Gratis melihat contohnya. Pro AI: `/api/ai/pesanan` (1 kredit).

## 0.57.4 - 2026-12-26
- Katalog toko dirapikan ala marketplace (Ridha, tanpa SQL): kartu produk bersama `components/shop/product-card.tsx` untuk `/toko/[slug]` dan `/etalase` (baris tinggi tetap, foto selalu kotak). Kartu Kasir dan Produk juga disejajarkan.

## 0.57.3 - 2026-12-26
- Audit halaman depan, `/fitur`, `/cerita` terhadap semua fitur 0.32.0 sampai 0.57.0 (Ridha, tanpa SQL).
- `/cerita`: bab baru `toko` (Minggu ke-6), `uangtim` (Akhir bulan 2), `shift` (Akhir bulan 3). Tiap fitur ditempatkan sesuai paket tokohnya saat itu: Tes Gaya Diri dan 8 Wheel (Plus) pindah dari Hari 2 ke Trial Plus, Ikhtiar Langit mulai di Tantangan sholat (Gratis). Kartu tes hanya menampilkan tes di bab itu.
- `/fitur`: item baru Tim bisnis dan Kalkulator HPP, gambar `ikhtiar.webp` dan `ringkasan.webp`, alur "Dari shift ke gaji". Label Baru hanya untuk fitur sejak 0.32.0.
- Halaman depan: chip fitur yang belum ada ditambahkan. Kunci paket diambil dari `AIO_KEYS`, jadi Shift tim, Backup otomatis, dan Game Doa & Afirmasi tidak lagi tampil seolah gratis.

## 0.57.2 - 2026-12-26
- Rapikan Bisnisku > Stok di HP (Ridha): "Segera belanja stok" dan daftar stok dikelompokkan per produk (`byProduct` di `src/lib/variants.ts`), kartu Nilai stok selebar layar, penjelasan atas diringkas. Ringkasan stok menipis di Bisnisku dan Hari ini tidak lagi mengulang nama produk. Tanpa SQL.

## 0.57.1 - 2026-12-26
- Pengingat sholat (Ridha): `saveFaith` tidak lagi mematikan `pray_on` saat pindah agama; baru memilih Islam = langsung menyala. Tombol Ingatkan langsung menyalakan.
- Tantangan sholat yang lama tidak diisi (hanya mengingatkan Maghrib) tidak lagi membungkam pengingat sholat Ikhtiar Langit di waktu lain; dilewati hanya bila tantangan sudah mengirim waktu itu atau sudah dicentang.
- Pesan sholat menunggu HP yang sedang tidur sampai 2 jam (dulu 45 menit).
- `sw.js`: `renotify` untuk pesan mendesak, supaya notifikasi sholat baru tidak menggantikan yang lama tanpa bunyi.
- Bagian Pengingat: waktu sholat berikutnya, cek HP yang sedang dipegang, sambungkan ulang, dan coba kirim (`components/ikhtiar/phone-check.tsx`). Tanpa SQL.

## 0.57.0 - 2026-12-26
- Paket hemat / bundling (Ridha) di Bisnisku > Produk > Buat paket. SQL `143_paket_produk.sql`: kolom `shop_products.bundle` (`[{id, qty}]`), stok/modal/harga normal selalu dihitung dari isi (`src/lib/bundles.ts` dan view `shop_products_public`), tidak pernah disimpan.
- Isi paket disalin database ke `shop_orders.items[].parts` (trigger `shop_order_bundle`), `shop_stock_out` mengurangi stok tiap isi. Batal dan ubah transaksi mengembalikan stok isi. Pesanan etalase ditolak bila isi paket tidak cukup.
- Tampil di Kasir, etalase, nota (WA, gambar, thermal), detail pesanan, tugas Aktivitas. Tidak dihitung di Stok, Produksi, dan nilai stok supaya tidak dobel.
- Plus & Pro AI membuat paket, Gratis melihat contohnya. Pro AI: `/api/ai/paket` (1 kredit).

## 0.56.1 - 2026-12-26
- Bagian Main di Ikhtiar Langit (Ridha): daftar bacaan dilipat per kategori (dzikir, doa harian, dan kelompok afirmasi), satu yang terbuka. Tab jenis di atasnya dihapus karena sama. Setelah dipilih, daftar terlipat dan kartu "Pilihanmu" menampilkan bacaan beserta jumlahnya. Tanpa SQL.

## 0.56.0 - 2026-12-26
- Afirmasi (Ridha): isi pindah ke `src/lib/afirmasi.ts`, 49 kalimat per akun termasuk 16 khusus laki-laki atau perempuan, dikelompokkan. Sampai 5 mimpi milik sendiri ikut menjadi afirmasi. Jumlah ucapan bisa dipilih atau ditulis sendiri (1 sampai 100) dengan saran.
- Semua kata mengikuti agama (`WORDS` di `src/lib/ikhtiar.ts`): pengingat, bacaan sendiri, pencarian, catatan kaki, laporan, notifikasi, dan gambar penghitung. Bacaan sendiri dan pengingat dari agama lain disimpan tetapi tidak tampil, tidak dikirim, dan tidak menghabiskan jatah. Ucapan khas Islam di fitur umum diganti kalimat netral.
- SQL `142_agama_data_member.sql`: `ikhtiar_prefs.faith_share` (izin member) dan `ikhtiar_items.faith`. Agama masuk data member hanya bila diizinkan; "belum memilih" tidak dihitung Islam.
- Admin > Pengguna: unduhan data member ditambah username, jenis kelamin, usia, sumber, izin kirim, dan agama (Super Admin). Admin > Blasting: filter jenis kelamin dan agama (agama khusus Super Admin, dijaga di server).

## 0.55.1 - 2026-12-26
- Dzikir sesudah sholat di Ikhtiar Langit tinggal dua susunan (Ridha): Singkat (Gratis) dan Lengkap (Plus). Susunan ketiga dihapus, nama tuntunan tidak ditampilkan, sumber yang tampil adalah hadisnya. Tanpa SQL.
- Kartu bacaan lebih mudah dibaca: surat dan doa memakai namanya (Surat Al-Ikhlas, Ayat Kursi), dua kartu per baris di HP.
- Tasbih (Ridha): angka di atas lingkaran, gambar tangan bergerak di tengah, getaran 35 ms. Penghitung bisa memakai suara (`useSpeech`, sama seperti game) dan bunyi ketukan (`components/amalan/tick.ts`, bawaan mati).
- Tombol kembali di penghitung dan permainan bertanya dulu lalu balik ke daftar bacaan (`lib/use-back-guard.ts`), tidak lagi keluar ke Taman. Tombol Jeda di bawah tasbih.
- Perbaikan: "laa ilaaha illallah" yang diucapkan tidak lagi terhitung dua kali.

## 0.55.0 - 2026-12-26
- Ikhtiar Langit (Ridha) di `/amalan`, bagian Baca & hitung, Main (Game Doa & Afirmasi), dan Pengingat. SQL `141_ikhtiar_langit.sql`: `ikhtiar_prefs`, `ikhtiar_items`, `ikhtiar_sessions`, `ikhtiar_reminders`, `ikhtiar_sent`, batas `amalan_logs` dinaikkan, 3 baris paket.
- Penghitung bertahap yang bisa dijeda (disimpan di HP setiap ketukan, lalu di akun), kartu berubah warna, kalimat penutup bergantian dari Al-Qur'an dan hadis.
- Pengingat waktu sholat, jam bacaan sendiri, dan hitungan yang belum selesai lewat jadwal 5 menit yang sudah ada.
- Pilihan agama (Islam, Kristen, Katolik, Hindu, Buddha, Khonghucu, umum) menggantikan pertanyaan mode di awal permainan. Data pribadi, tanpa akses admin.
- Saran bacaan di halaman mimpi dan tantangan. Menu Ikhtiar Langit di semua tampilan.
- Perbaikan: klaim poin `amalan_1` sampai `amalan_3` ditolak aturan SQL 082 karena memuat angka, jadi poin Doa & Afirmasi tidak pernah masuk. Diperbaiki di SQL 141.

## 0.54.1 - 2026-12-25
- Keamanan: modal (HPP), resep, SKU, dan batas stok produk tidak lagi terbaca umum lewat API. SQL `140_hpp_tertutup.sql`: etalase membaca view `shop_products_public`; `shop_products` dan `shop_orders` hanya untuk pemilik, tim, dan admin. Merge dulu, baru jalankan SQL.

## 0.54.0 - 2026-12-25
- Varian produk (Ridha): pilihan sesuai jenis produk (pakaian Anak S sampai XXL, sepatu, makanan, minuman, kosmetik, jasa, dll) atau buatan sendiri, maksimal 3 pilihan dan 100 varian. SQL `138_varian_produk.sql`: tiap varian = baris `shop_products` sendiri (`parent_id`), jadi stok, Kasir, belanja, resep, pesanan, dan laporan otomatis per varian. Simpan lewat `shop_variants_save`.
- Unggah banyak produk (`/bisnis/produk/massal`): pilih banyak foto atau tempel daftar dari Excel, isi sekaligus, draf tersimpan di HP. Plus & Pro AI. Pro AI: nama, deskripsi, dan kategori ditulis dari foto (`/api/ai/produk`, 1 kredit).
- Kategori produk: panah selalu bisa dibuka, ada saran dan peringatan nama mirip, produk tanpa kategori bisa dirapikan sekaligus (`section-picker.tsx`, `setProductSection`).
- "Harga coret" di produk diganti "Harga awal" + diskon (isi harga jadi atau persen). Harga yang dibayar pembeli untuk produk lama tidak berubah.
- Perbaikan: pengunjung yang belum masuk tidak bisa membaca etalase sejak SQL 098 (izin fungsi `shop_can`), diperbaiki di SQL 138.

## 0.53.0 - 2026-12-25
- Backup & restore ikut semua fitur baru (Ridha): `shop_crew`, `shop_shift_days`, `ws_item_carry`, `reminder_places` masuk `backup-spec.ts`; jadwal shift (`shop_shift_plans/people/days`) kini ikut dipulihkan. Riwayat shift, uang laci, pembayaran, cara bayar tetap hanya di Excel.
- SQL `139_backup_semua.sql`: restore lewat RPC `backup_restore_rows` (security invoker, RLS tetap) dan `backup_restore_shop` (security definer, hanya baris bisnis milik `auth.uid()`; sebelumnya penjualan, mutasi stok, operator, gaji gagal dipulihkan karena tidak ada policy insert). Kolom diambil dari baris backup (`backup_cols`), `on conflict do nothing`.
- Anti dobel: `eclub.restoring` + `eclub.fin_quiet` saat restore (tanpa notifikasi buku, Linimasa, momen otomatis); catatan uang sebelum batas pembersihan terakhir (`retention_log` data_purge) tidak dipulihkan karena sudah jadi "saldo awal". Stok produk dipulihkan apa adanya; mutasi stok & penjualan hanya riwayat. Sebelum SQL 139 jalan, route kembali ke upsert lama.

## 0.52.1 - 2026-12-25
- Kategori toko diperluas menjadi 45 dalam 8 kelompok (Ridha, tanpa SQL): `CATEGORY_GROUPS` di `src/lib/shop.ts`. Semua kunci lama tetap; "Fashion & hijab" tampil sebagai "Fashion & pakaian". `like` menentukan checklist izin. Etalase hanya menampilkan kategori yang ada tokonya.
- Tombol "Lihat & tulis ulasan di Google" di halaman toko, cukup satu link (`shops.maps_url`, sama dengan Rute, hanya link milik Google). Isi ulasan Google tidak disalin atau disimpan. Plus/Pro AI yang mengisi, semua orang bisa membuka.

## 0.52.0 - 2026-12-25
- Koneksi satu tempat (Ridha): Pengaturan toko bagian 6 jadi ringkasan + tautan; kantong (`pocket_id`), mimpi (`dream_id`), dan Aktivitas utama (`workspace_id` = yang lama bila masih dicentang, kalau tidak yang pertama) disimpan dari `/bisnis/terhubung` (`saveConnect`). `saveShop` hanya mengubah kolom itu bila field-nya dikirim (form bisnis baru tetap memilih kantong).
- Banyak peran per Aktivitas (SQL `137_koneksi_jam_kerja.sql`): `shop_links` tanpa primary key lama, unik per (bisnis, jenis, ref, peran, label). Form: centang beberapa jenis + peran ketikan dipisah koma (masing-masing `role='lainnya'` + `label`). Sebelum SQL 137 tersimpan 1 peran per Aktivitas.
- Gaji: `StaffForm` menampilkan anggota tim bisnis (`getTeamPeople`) yang belum jadi karyawan; nama & username terisi sendiri.
- Jam kerja per Aktivitas: `workspaces.work_mode` task/shift/none (Aktivitas › Pengaturan › Jam kerja tim). Mode shift/none: tanpa Mulai kerjakan & timer (`usesTaskTimer`, `ws_time_start` hanya menandai dimulai), timer yang berjalan dihentikan saat pindah mode, jadi jam kerja tidak dobel.

## 0.51.0 - 2026-12-25
- Kasir (Ridha, SQL `136_kasir_jujur.sql`, butuh 135): langkah Barang → Pelanggan → Bayar memakai History API (kembali = satu langkah) dan draf di localStorage (12 jam, per bisnis dan pengguna). Nama dan nomor HP pelanggan wajib, dicek juga di `pos_sale`.
- Pilihan "Jangan catat ke Keuangan" dihapus. Cara bayar yang belum punya kantong tetap terekam di `shop_payments`, pemilik dikabari, lalu dicatat lewat `shop_money_catchup`.
- Ubah/batal transaksi: `shop_order_requests` + `shop_order_ask` / `shop_order_decide`, pengingat 2 jam, 1 hari, 3 hari. Peran operator baru `acc` (Atasan).
- Nota: logo, info tambahan, ucapan terima kasih, gambar nota (`lib/receipt-image.ts`), logo di printer Bluetooth.
- Cadangan kasir lama (`posCheckout`, `PaySheet`, `CompleteForm`, `ReceivePay`) dihapus.

## 0.50.0 - 2026-12-25
- Shift tim (Ridha, SQL `135_shift_kasir.sql`, butuh 098, 099, 107, 132, 134): `/bisnis/shift` (jadwal, 7 hari ke depan, riwayat, rincian), `/shift` (mulai, uang laci, selesai; untuk semua anggota tim termasuk akun gratis), kartu di Hari ini dan Aktivitas. Pengingat bertahap dan tutup otomatis lewat `shop_shift_tick` di cron 5 menit.
- Kasir: cara bayar per bisnis (`shop_pay_methods`) menuju kantong masing-masing, bayar dua cara, tagihan online ke WhatsApp, `pos_sale` sekali simpan (atomik, aman dari ketukan ganda), `shop_order_finish`, `shop_order_settle`, `shop_order_void`. Nama kasir dan shift dicap oleh trigger; operator tidak bisa mengubah penjualan yang sudah selesai.
- Nota (`lib/receipt.ts`): WhatsApp, printer Bluetooth BLE (`lib/bt-printer.ts`), RawBT, cetak biasa, 58/80 mm.
- Laporan per kasir, shift, cara bayar; saran gaji dari jam shift; analisis AI memakai jam ramai dan selisih laci (nama kasir disamarkan).
- Paket `shop_shift`: pemilik Plus/Pro AI, anggota tim boleh akun gratis.

## 0.49.0 - 2026-12-25
- Tim bisnis (Ridha, SQL `134_tim_bisnis.sql`, butuh 098 + 107): `/bisnis/tim` memakai RPC `shop_team_people` (anggota `shops.workspace_id` + semua Aktivitas di `shop_links`, operator, dan `shop_crew`). Ketuk orang → `/bisnis/tim/[userId]`: Beri tugas (RPC `shop_crew_add` lalu `addTask` biasa), tugas berjalan, peran operator, Lepas dari tim bisnis.
- Kuota akun gratis per bisnis: fitur `shop_crew_free` di Admin > Paket (Gratis 0, Plus 2, Pro AI 5), dihitung dari operator + `shop_crew` berakun gratis; trigger `shop_crew_guard` pada `shop_crew` dan `shop_operators` hanya untuk orang baru (yang sudah ada tidak dikeluarkan). Admin pemilik tanpa batas.
- "Saya hanya mengelola" bisa dipilih sejak membuat bisnis (`ManagedChoice` di form toko, `managed_field`), ikut menandai buku usaha terhubung lewat `syncManagedBooks`.

## 0.48.0 - 2026-12-25
- Profil toko lengkap (Ridha, SQL `133_profil_toko.sql`): `shops.profile` (jam per hari, istirahat, 24 jam, tanggal khusus, tutup sementara, fasilitas, area, tanya jawab, galeri), `shop_products.section`, `shop_posts`, `shop_reviews` (hanya dengan kode pesanan selesai), `shop_stats`.
- `components/image-cropper.tsx`: geser, zoom, putar untuk semua gambar bisnis, foto profil, dan Linimasa. Foto asli disimpan supaya bisa diatur ulang.
- `/bisnis/toko` bertab (Utama, Info lengkap, Galeri, Kabar & promo, Ulasan, Performa & QR) + kelengkapan profil; `/toko/[slug]` dan `/etalase` (Buka sekarang, bintang, kabar) baru.
- Paket: mengisi profil = Plus/Pro AI (`shop`); melihat dan menulis ulasan = gratis; AI penulis toko = Pro AI (1 kredit).

## 0.47.0 - 2026-12-25
- Utang & piutang per buku (Ridha, SQL `132_utang_piutang_usaha.sql`, butuh 098, 107, 126, 127): tabel `fin_book_debts` + `fin_book_debt_pays`, `/keuangan/tagihan?b=<buku>`. Pencatatan tetap berbasis kas: utang tidak masuk laba rugi, uangnya baru jadi transaksi saat dibayar atau diterima (`fin_debt_pay`). Kantong pribadi = talangan / uang usaha di pribadi.
- Terisi sendiri dari Bisnisku: `shop_buy` (Belanja stok + bahan baku, Bayar nanti / DP), `shop_order_credit` (Kasir dan Pesanan), `payroll_unpaid` (gaji draf, tidak disalin), kasbon lewat potongan "Kasbon" di slip, `payroll_runs.due_date`.
- Masuk Ringkasan, neraca (layar + Excel), kekayaan bersih, Pengingat, Hari ini, dan backup. Pengingat `fin_book_debt_reminders` dari cron sore (H-3, H-1) dan pagi (hari H, lewat 1/3/7 hari), HP + WhatsApp/email, hanya pemilik buku Plus.
- Paket: `fin_book_debts` Gratis 2 catatan aktif, Plus/Pro AI tanpa batas + tagih WA; Pro AI foto nota (`/api/ai/nota-utang`). Pinjaman usaha lama bisa dipindah tanpa mengubah saldo.

## 0.46.1 - 2026-12-25
- `/ajak-tumbuh` direvisi (Ridha, tanpa SQL): karakter Teman Tumbuh dan gambar aplikasi, kata "affiliate" diperbanyak, tombol dan judul "MLM" dihapus. Istilah "bonus jaringan" menjadi "Bonus Bertumbuh" di semua layar dan pesan WA. Persen dan aturan tidak berubah.

## 0.46.0 - 2026-12-25
- Admin > Affiliate "Semua member & pengajaknya" (SQL `131_admin_pohon_member.sql`, butuh 128): `admin_member_referrers(q, filter, offset)` semua member non-admin (50/halaman, saring Semua/Gratis/Berbayar/Di bawah Admin, cari nama/email/username/kode), paket, pengajak, status (admin/dipasang admin/sudah bayar/terkunci/lepas); tombol "Ganti pengajak" per baris (`RowReferrerForm`, `_find_member` terima id). Tanpa pengajak = otomatis di bawah Admin EClub (tanpa baris `referrals`, komisi milik EClub, masih bisa beralih lewat link/kupon). Istilah admin "Bonus Bertumbuh".

## 0.45.0 - 2026-12-25
- Halaman publik `/ajak-tumbuh` untuk calon affiliate (Ridha): manfaat dulu baru berbagi, contoh komisi, hitungan sendiri (`landing/komisi-calc.tsx`, tanpa bonus jaringan), penjelasan terbuka soal MLM dan bonus jaringan, FAQ. Semua angka dari Admin > Paket. Tautan "Program Affiliate" di landing dan footer pindah ke sini.
- Papan peringkat affiliate di `/affiliate#papan` (SQL `130_papan_affiliate.sql`, butuh 110): RPC `affiliate_board('month' | 'all')`, menghitung orang berbeda yang diajak langsung dan sudah membayar. Nama disamarkan sampai pemiliknya mengizinkan (`profiles.affiliate_board`), nominal komisi tidak dikirim, admin tidak ikut. Gratis hanya melihat, Plus dan Pro AI ikut peringkat.

## 0.44.0 - 2026-12-25
- Grup WhatsApp khusus member dan affiliate (Ridha, SQL `129_grup_wa.sql`): sebutan member/affiliate di satu tempat (`lib/sebutan.ts`). Link disimpan di `wa_groups` (bukan `app_settings`, yang bisa dibaca umum), hanya diberikan ke yang aktif Plus/Pro AI dan bukan Trial; diatur di Admin > Grup WA, kosong = ajakan disembunyikan (`app_settings.wa_groups_on`). Link ikut di WA pembayaran lunas dan WA komisi pertama. `WaGroupPopup` berhenti setelah "Sudah bergabung", "Nanti saja" = 3 hari. Kartu di pesanan lunas, Affiliate, Profil, Komunitas. Langganan habis: masa tenggang `wa_group_grace_days` (30, 0 = biarkan), ajakan aktif lagi hari ke-7, 3 hari sebelum habis, dan saat habis (`sendWaGroupReminders`), daftar yang perlu dikeluarkan manual di Admin. Gratis: komunitas umum.

## 0.43.0 - 2026-12-25
- Aturan affiliate baru (SQL `128_affiliate_selamanya.sql`, butuh 109-111): komisi selamanya setelah pembayaran pertama (`affiliate_months` dihapus dari Admin > Paket); penerima wajib aktif Plus/Pro AI saat transaksi, kalau tidak hangus (tanpa dialihkan); masa kunci: kode umum/platform/ulang tahun tidak mengubah pengajak, kupon pribadi member lain (kode = `ref_code` pemilik `coupon_referrer`) mengalihkan dan dicatat. `referrals.fixed_by_admin`, tabel `referral_changes`, RPC `admin_set_referrer(member, referrer, note)` (email/kode/username, cegah siklus) + form & riwayat di Admin > Affiliate. `request_payout` wajib Plus aktif; halaman Affiliate akun gratis menampilkan saldo aman. Syarat, Pusat Informasi, `/fitur` diperbarui.

## 0.42.0 - 2026-12-25
- Tata ulang `/keuangan` (Ridha, tanpa SQL): urutan dompet → kantong → "Uang Anda dan <buku>" → menu → bulan → riwayat. Talangan/pinjaman, uang usaha di pribadi, dan hitung gabungan jadi satu kartu (`finance/own-money.tsx`, `NetCard` di dalamnya, `#uang-saya`); di Pribadi ada rangkumannya per buku (`MixedMoney`). Semua tautan menu lewat `finance/money-menu.tsx`, yang jarang dipakai di "Menu lainnya". Grafik, rincian bulan, dan saringan riwayat dilipat. Tidak ada fitur atau batas paket yang berubah.

## 0.41.0 - 2026-12-25
- Ganti jenis uang pribadi di usaha dari `/keuangan/klaim` (Ridha, SQL `127_ubah_jenis_uang_pribadi.sql`): RPC `fin_set_own_kind(p_txs, p_to)` untuk talangan, pinjaman, modal, dan pindah dana, banyak sekaligus dan batal semua bila satu gagal. Talangan dilepas dari pengeluarannya: pengeluaran tetap, transfernya berganti kategori, saldo tidak berubah. `OwnList` menampilkan akibat ke utang, modal, dan kekayaan sebelum disimpan. Gratis untuk catatan modal dan pindah dana; rekap klaim tetap Plus dan Pro AI.

## 0.40.0 - 2026-12-24
- Talangan, pinjaman, modal (SQL `126_talangan_pinjaman_modal.sql`): talangan = pengeluaran buku yang dibayar kantong pribadi; pinjaman = `pinjam_usaha`; modal = `tambah_modal`, bisa dikembalikan (`modal_kembali`, aksi `returnCapital`). Pembagian sisa talangan/pinjaman FIFO di `lib/advance-split.ts`. Catatan modal per orang di `/keuangan/klaim#modal` (`getCapitalLog`). Modal ikut Kekayaan bersih; di usaha sendiri sebesar uang yang masih ada, dan modal partner/investor tidak dihitung milik sendiri (`lib/equity.ts`). `pindah` murni pindah dana (`moveIn`/`moveOut`).
- Ringkasan buku `/keuangan/ringkasan` (`getBookSummary`): masuk/keluar dihitung selama periode, saldo/modal/utang/piutang posisi akhir periode, tiap angka membuka catatannya. Gratis bulan ini (total), Plus dan Pro AI semua periode, rincian per orang, dan cetak. Riwayat, laba rugi, grafik, arus kas, dan laporan Bisnisku mengambil catatan per halaman (`pocketTxs`), tidak lagi terpotong 800–1.000 baris.
- Perbaikan hitungan: modal, pinjaman masuk, dan bayar pokok bukan pemasukan/pengeluaran di ringkasan, target, Rapor AI, dan uang aktivitas; neraca buku menghitung uang usaha di pribadi milik semua anggota; "Ganti talangan" di slip gaji mengurangi `fin_advances` dan terpisah dari biaya gaji (`talangan_ganti`); pembaca kalimat (`special` di `fin-parse.ts`) mengenali pindah dana, modal, pinjaman, dan utang-piutang, WhatsApp tidak menyimpannya sebagai pengeluaran.

## 0.39.0 - 2026-12-23
- Status per poin checklist (Ridha, SQL `125_status_per_poin.sql`, setelah 124): Pekerjaan Selesai boleh dikirim dengan poin yang belum dicentang, asal tiap poin dipilih kelanjutannya (`later` / `handed` / `not_done` / `blocked` / `done`). Tugas biasa: sisa poin jadi kartu "Lanjutan" (`ws_tasks.continues_id`). Tugas rutin: masuk ke checklist jadwal berikutnya lewat `ws_item_carry` tanpa dobel. Stop kerja / lapor memakai isian yang sama tanpa memecah kartu. Atasan melihat hasil per poin di antrean, kartu tugas, dan PDF/PPT. Poin yang ditunda 3x ditandai. Berlaku juga di aktivitas sendiri. Paket tetap mengikuti `ws_unfinished`.

## 0.38.0 - 2026-12-23
- Lapor pekerjaan belum selesai (Ridha, SQL `124_lapor_belum_selesai.sql`): tabel `ws_task_reports`, pilihan lanjut besok / tanggal lain / tidak dikerjakan / ada kendala / lainnya di kartu tugas, setelah Stop kerja, dan di Hari ini (mulai 16.00 WIB). Tiga pilihan terakhir masuk antrean atasan (`ws_unfinished_queue`, `ws_unfinished_decide`). Pengingat atasan hari ke-1 dan ke-3 (`sendUnfinishedReminders`), notifikasi malam ikut menghitung tugas tim. Bagian `belum` di laporan PDF/PPT dan backup. Fitur `ws_unfinished`: Gratis 0, Plus dan Pro AI tanpa batas, mengikuti pemilik aktivitas (anggota gratis ikut penuh).

## 0.37.0 - 2026-12-23
- Papan pengumuman di Aktivitas (Ridha, SQL `123_papan_pengumuman.sql`): tabel `ws_notices`, `ws_notice_targets`, `ws_notice_reads`; tampil paling atas di `/tim/[id]`, kartu di Hari ini, lencana di `/tim`. Judul, isi, foto (folder privat `pengumuman`), link, Penting (HP + pengingat hari ke-1 dan ke-3), tanggal berakhir, "Sudah baca", daftar yang belum baca + Ingatkan, dan kirim ke semua tim di bawah (Aktivitas Induk). Fitur `ws_notice`: Gratis 0 (membaca saja), Plus tanpa batas mengikuti pemilik aktivitas, Pro AI ditambah `/api/ai/pengumuman` (1 kredit).

## 0.36.0 - 2026-12-23
- Laporan uang tim banyak item (Ridha, SQL `122_laporan_uang.sql`, setelah 121): satu form banyak baris masuk/keluar (`team/money-rows.tsx`) di Pekerjaan Selesai, kartu uang tugas, dan halaman baru `/tim/[id]/uang` (tanpa tugas, tanggal bisa mundur 60 hari). Semua item menunggu ACC: QRIS oleh pemegang rekening, kantong usaha oleh pemilik/pengelola buku. Bawaan menyala untuk uang dari tugas, bisa dimatikan (`ws_fin_links.need_acc`). Per item: ACC, minta revisi (pelapor memperbaiki dan mengajukan lagi), batalkan (alasan wajib, bisa minta persetujuan pembuat laporan; yang sudah disetor harus dibereskan dulu). Item yang dibatalkan tetap ada di riwayat. Paket tetap mengikuti `ws_money`.

## 0.35.0 - 2026-12-23
- QRIS usaha ke kantong pribadi + ACC pemegang rekening (Ridha, SQL `121_qris_kantong_pribadi.sql`): tabel `fin_routes` (diatur di `/keuangan/kantong`), laporan tim berstatus `pending` di `ws_task_fin`, pemegang ACC / tolak di `/keuangan#lapor-uang` dan Hari ini. ACC memakai `fin_hold_receive`, jadi saldo pribadi, omzet usaha, dan "uang usaha di kantong pribadi" tercatat sekaligus. Pengingat hari ke-1, 3, 7. Paket mengikuti `ws_money` (Gratis 0, Plus dan Pro AI tanpa batas; pemegang dan tim boleh akun gratis). Perbaikan: menghapus catatan uang tugas menampilkan alasan bila ditolak.

## 0.34.0 - 2026-12-23
- Tindak lanjut di laporan tugas Aktivitas (Ridha, SQL `120_tindak_lanjut.sql`): tabel `ws_followups`, ditulis di form Pekerjaan Selesai atau kartu tugas, tampil di Hari ini, tab Tugas, WhatsApp (`selesai`), laporan PDF/PPT (bagian `lanjut`), dan backup. Pengingat harian bertahap `sendFollowupReminders`. Fitur `ws_followup`: Gratis 0, Plus dan Pro AI tanpa batas, mengikuti pemilik aktivitas (anggota gratis ikut penuh).

## 0.33.0 - 2026-12-23
- Hitung gabungan per buku (Ridha, SQL `119_hitung_gabungan.sql`): talangan/pinjaman (`fin_advances`) dikurangi uang usaha di pribadi (`fin_holds`), bawaan mati (`fin_book_members.net_view`, per orang). `NetCard` di `/keuangan` dan `/keuangan/klaim`. Selisih gratis; pelunasan `fin_net_settle` (kind `offset` di kedua tabel, tanpa transaksi) + `fin_net_undo` lewat paket `fin_claim` (batal selalu boleh). Rekap, PDF, dan teks WA memuat selisih bila dinyalakan.

## 0.32.1 - 2026-12-23
- Perbaikan: ucapan semangat setelah mencatat uang muncul dua kali (efek simpan jalan ulang saat halaman memuat ulang). Toaster juga hanya menampilkan satu pujian sekaligus. Tanpa SQL.

## 0.32.0 - 2026-12-22
- Menu baru Pengingat (`/pengingat`, SQL 118): pengingat berulang dengan notifikasi, catat ke Keuangan saat Selesai, Tagihan & Piutang tampil otomatis, Hari ini, Bisnisku, Google Calendar, laporan keuangan, backup, WhatsApp. Gratis 1 pengingat hari H; Plus lengkap; Pro AI isi lewat kalimat/foto.

## 0.31.1 - 2026-12-22
- `/fitur` dan `/cerita` disamakan dengan 0.19.0 sampai 0.31.0 (Ridha, tanpa SQL). `fitur-lengkap.ts`: bagian baru `tantangan`, penanda `baru` per item (label Baru + daftar "Yang baru di EClub" di `/fitur`, otomatis), alur "Dari niat ke kebiasaan". Gambar baru di `public/fitur/`: fokus, tantangan, evaluasi, tasbih, pilihawal, riwayat, klaim; `journey` dan `keuangan` diambil ulang; `amalan` diganti `tasbih`.
- `cerita-pengguna.ts`: bab "Hari ke-8" (Tantangan), urutan setup baru di Hari 1, bab Trial Plus dipindah sebelum arisan karena Kas bersama dan Rekap klaim butuh Plus, kantong di akun Gratis jadi 2 sesuai batas.

## 0.31.0 - 2026-12-22
- Urutan setup (tanpa SQL; Ridha): langkah 1 kembali Mimpi untuk semua, lalu Cek Posisi, Kenali EClub. "Mau mulai dari mana?" (`/pilih-awal`) ditanya setelah setup selesai: `BirthOverlay` (prop `askStart`, dari `getStartChoice() === null`) membuka `/pilih-awal` setelah Teman Tumbuh lahir. `/dashboard` tidak lagi mengarahkan ke `/pilih-awal` sebelum setup. Kompatibilitas v0.29.0: bila member sudah memilih dan item langkah 1 versi lama selesai (mis. `finance`), `done.dream` dianggap selesai. Link "Ganti pilihan" di `/journey` tampil setelah setup. Pusat Informasi, WA sambutan, FAQ landing, `fitur-lengkap.ts` disesuaikan.

## 0.30.0 - 2026-12-22
- Kebiasaan + Tantangan satu tempat di `/tantangan` (Ridha, tanpa SQL): bagian "Kebiasaan tetap" (`#kebiasaan`) dengan centang, ubah, arsip, dan "Jadikan tantangan". `/rutinitas` tinggal Aktivitas + tautan, keluar dari menu. Di Hari ini kebiasaan menempel di bawah kartu Tantangan. Satu hal tidak tampil dua kali (`steadyHabits`), batas paket memakai `countHabits`.
- Tantangan selesai: pilihan utama "Jadikan kebiasaan tetap" (`review.kept`). Tantangan ibadah tetap bertanda `from_challenge` setelah jadi kebiasaan supaya tidak masuk momen otomatis Linimasa. Kebiasaan tetap yang dijalani ulang sebagai tantangan tidak ikut terarsip saat dihentikan.
- Misi harian disembunyikan selama ada tantangan (Hari ini + Taman). Hadiah misi dan peti tetap bisa diambil lewat `game/reward-row.tsx`, jadi poin dan target Musim tidak berkurang.
- Sambungan: tabungan mimpi -> Nabung, laporan uang (mulai 17.00 WIB atau "Tidak ada transaksi") -> Catat pengeluaran, pelajaran selesai -> Belajar 15 menit, tautan ke Bisnisku, kartu di Evaluasi, data untuk Asisten AI dan Rapor AI, simpan cerita ke Diary, bagikan ke Linimasa (Plus, bukan ibadah). Saran tantangan dari halaman mimpi mengikuti kategori mimpinya.
- "Target Harian" menjadi "Target Jualan".

## 0.29.0 - 2026-12-22
- "Mau mulai dari mana?" (tanpa SQL; Ridha): halaman `/pilih-awal` (5 pilihan di `lib/start-choice.ts`: keuangan, tim, bisnis, mimpi, kebiasaan + Lewati). Disimpan di `assessment_results` key `start_choice` (`scores.choice`), aksi `saveStartChoice` (`actions/start-choice.ts`) lalu membuka halaman pilihan; akun Gratis ke bagian yang langsung bisa dipakai (`hrefFree`, mis. usaha → buku keuangan usaha) dengan catatan Gratis/Plus jujur. `/dashboard` mengarahkan ke `/pilih-awal` bila setup belum selesai dan belum memilih; akun undangan tim (`team.simple`) tidak ditanya.
- Setup: langkah 1 = item sesuai pilihan (`dream`/`finance`/`work`/`biz`/`challenge`; item lain `${key}_off`), langkah 2 Cek Posisi, langkah 3 Kenali EClub. Done map menambah `work`, `biz` (shops atau fin_books business), `challenge`. `stepOfPath(path, done)` & `nextFrom` melewati item off. Item yang jadi langkah 1 tidak diulang di Lengkapi kapan saja.
- Label "Langkah 1/2 dari 3" di `/lengkapi` & `/aktifkan-notifikasi` diganti supaya tidak terasa berlapis. `/bisnis` (Gratis) menampilkan kartu buku keuangan usaha gratis. Pusat Informasi, WA sambutan, FAQ landing, `fitur-lengkap.ts` diperbarui.

## 0.27.0 - 2026-12-22
- Tantangan tahap 3 (Ridha, tanpa SQL): evaluasi murni di `lib/challenge-review.ts` (keteraturan, terpanjang, hari/waktu lemah, perasaan, saran langkah). Isian sendiri (`feel_after`, `impact`, `plan`) dan masa jeda (`pauses`) di `challenges.review`. "Jalani lagi" = `repeatChallenge` lewat `createChallenge`. Selesai / dihentikan langsung membuka evaluasinya.
- PDF `/api/tantangan/[id]/pdf` (Plus, `challenge-pdf.tsx`). Ulasan Pro AI `/api/ai/tantangan/ulasan` (kuota Coach, `ai_notes` kind `ulasan_tantangan`), hanya saat tombol ditekan, ikut di PDF, terhapus bersama tantangannya.
- Tantangan Tahunan / Wujudkan mimpi dihapus (Ridha: hampir sama dengan Tantangan). `profiles.year_challenge` tidak dihapus dan hanya dibaca. Peringatan tertinggal (`lib/dream-pace.ts`) dan saran AI (`/api/ai/mimpi`) pindah ke `/goals/[id]`; `/tantangan/mimpi` mengalihkan ke mimpinya. Halaman mimpi memuat tantangan yang tersambung (`/tantangan?mimpi=`).
- `components/app-update.tsx` + `/api/versi`: versi dicek saat aplikasi dibuka kembali. Sebelumnya hanya error yang memicu muat ulang, jadi layar yang dibiarkan terbuka tetap versi lama.
- Font PDF ikut disertakan untuk `/api/keuangan/klaim/pdf` dan `/api/tantangan/[id]/pdf` (`outputFileTracingIncludes`).

## 0.26.0 - 2026-12-22
- Tantangan tahap 2: pengingat + waktu sholat sesuai lokasi (SQL `117_pengingat_tantangan.sql`; Ridha). `lib/prayer.ts` menghitung sendiri dengan kriteria Kemenag (tanpa layanan luar), `lib/regency-pos.ts` berisi titik 514 kabupaten/kota (GeoNames, CC BY 4.0). Lokasi: `reminder_places` (HP, dibulatkan sekitar 1 km, atau pilih kota), selain itu kota di profil. Zona WIB/WITA/WIT ikut lokasi.
- Pengiriman: `lib/challenge-remind.ts` menumpang jadwal 5 menit `/api/cron/acara`. Dicatat dulu di `challenge_reminded` (tidak dobel), diam bila sudah diisi, digabung bila bersamaan, dan sekali sehari bila sudah 5 hari tidak diisi. Push mendapat `ttl` dan `urgent`.
- WhatsApp: tantangan masuk ke ringkasan pagi yang sudah ada (satu pesan sehari), bukan pesan baru.
- Paket: `challenge_remind` 1/3/3 jam per tantangan. Waktu sholat tepat waktu terbuka untuk semua paket, 5 sampai 15 menit sebelumnya untuk Plus ke atas. Tantangan baru: pengingat menyala dari awal dan bisa dimatikan. Tantangan lama: belum menyala, ada ajakan di `/tantangan`.
- Dua kartu Tantangan disatukan (Ridha). Tantangan Tahunan menjadi "Wujudkan mimpi" di `/tantangan/mimpi`; di Taman dan `/tantangan` tampil satu daftar (`challenge/dream-row.tsx`). Data `profiles.year_challenge` tidak berubah, tetap gratis, tidak memakai jatah tantangan harian. Ubah waktu untuk mimpi yang sama tidak lagi mengulang tanggal mulai, Hentikan memakai konfirmasi.

## 0.25.0 - 2026-12-22
- Tantangan dengan Mode Fokus, tahap 1 (SQL `116_tantangan.sql`; Ridha). Tabel `challenges` + `challenge_logs` (RLS milik sendiri), RPC `challenge_state()` (satu panggilan ringan untuk kerangka aplikasi). Setiap tantangan memakai satu baris `habits` (`from_challenge`), disinkronkan dua arah lewat trigger, jadi Kebiasaan, Teman Tumbuh, api semangat, WhatsApp, dan Rapor ikut terisi tanpa isian dobel. `from_challenge` tidak dihitung di batas paket Kebiasaan, tidak tampil di daftar Kebiasaan, dan tidak ikut momen otomatis Linimasa.
- Perhitungan murni di `lib/challenge.ts` (42 pilihan, jadwal per hari, `dueNow`, `missedRun`, `goalFrom`). Hitungan = jumlah hari terisi, hari terlewat diganti di akhir (dasar: Lally dkk. 2010, UCL). 2 hari terlewat = ajakan lembut, 3 hari = tawaran lebih ringan / jeda / mulai lagi. Ibadah wajib (`wajib`) tidak punya versi lebih ringan.
- `components/challenge/focus-mode.tsx`: terbuka sendiri hanya di `/today` tanpa hash/parameter, menggantikan Layar Mulai Hari selama ada tantangan (hadiah pagi Plus diberikan pada laporan pertama), halaman lain hanya pita tipis. Halaman `/tantangan`, `/tantangan/baru`, `/tantangan/[id]`.
- Paket: `challenge` 1/3/5 tantangan sekaligus, `challenge_days` 7/bebas/bebas, `challenge_custom` Plus. Lencana 7/21/40 hari. Dzikir dari Game Doa menambah tantangan dzikir. Pengingat pop-up doa diam selama ada tantangan ibadah. Backup ikut menyimpan tantangan.

## 0.24.0 - 2026-12-22
- Riwayat `/keuangan` (Ridha/Bryan, semua paket): saringan Dompet + Kantong (`?k=<id kantong>`, ikut saat ganti bulan), ringkasan masuk/keluar/saldo kantong, kartu kantong di atas membuka riwayatnya. Ringkasan bulan & grafik tetap seluruh dompet.
- Ubah semua jenis catatan (SQL `115_ubah_semua_riwayat.sql`): RPC `fin_tx_edit_move` (gaji diri, modal, pindah, pinjaman, pengembalian, setoran; modal <-> pinjaman) dan `fin_tx_edit_pair` (talangan/titipan: ubah, pasang, atau lepas kantong pribadi). Ledger `fin_advances`/`fin_holds` ikut berubah dalam satu transaksi; ditolak bila pengembalian jadi lebih besar dari hutangnya, atau bila nominal pindah dana membawa tabungan mimpi. Investasi/tagihan: hanya kantong, tanggal, keterangan. Catatan yang memakai kantong pribadi anggota lain hanya oleh pencatatnya.

## 0.23.0 - 2026-12-22
- Klaim uang pribadi ke usaha (SQL `114_klaim_dan_kantong_catatan.sql`). Transfer kantong pribadi ke kantong buku punya pilihan modal/pinjaman (`as_loan`; bawaan pinjaman bila buku "hanya dikelola"). Pinjaman = kategori `pinjam_usaha` + `fin_advances` lend lewat RPC `fin_transfer_to_loan`, yang juga mengubah transfer lama (`tambah_modal`/`pindah`). Belanja dari kas buku tidak menambah utang.
- `/keuangan/klaim`: sisa utang & ubah modal lama (gratis), rekap per periode + PDF `/api/keuangan/klaim/pdf` + teks WhatsApp (paket `fin_claim`, Plus/Pro AI).
- Kantong "hanya dicatat" (`fin_pockets.tracked_only`, semua paket, hanya kantong buku): tidak dijumlahkan di total dompet, neraca, kekayaan bersih, Hari ini, dan tabungan mimpi (`heldBalance`). Tetap ikut omzet, laba rugi, arus kas (saldo akhir dipecah) dan bisa dipakai mengembalikan talangan.
- Neraca buku memakai utang ke semua anggota (`getBookAdvances`), sebelumnya hanya ke yang membuka laporan.
- Perbaikan: draf Catat (0.19.0) tidak menyimpan "Dibayar pakai" kantong pribadi, sehingga talangan bisa berubah jadi pengeluaran kas usaha.

## 0.22.3 - 2026-12-22
- Halaman Kreatif (tanpa SQL; Ridha): alat awal = `geser` (kanvas `touch-action: pan-y pinch-zoom`, halaman bisa digulir, tidak mencoret). Memilih alat gambar membuka layar penuh (`fs`, `fixed inset-0 z-[80]`, gulir body dikunci, Esc = selesai). Di layar penuh: cubit 2 jari = zoom 100-600% + geser (CSS transform selama gerakan, gambar ulang tajam setelah jari diangkat; lebar kanvas maks 4200 px), alat Geser = geser 1 jari, roda mouse = zoom, tombol - / % / + dan urungkan/ulangi di atas. Tombol pena mengambang kanan bawah (ikon alat + lingkar warna) membuka lembar alat yang sama; tombol centang di kanannya = kembali ke tampilan biasa. Alat Pilih kini bernama "Pindah".

## 0.22.2 - 2026-12-22
- Linimasa: pintasan Diary dipindah dari sampul ke tombol bulat emas di atas FAB + (`Fab` di `components/linimasa/linimasa.tsx`); hilang saat pilihan + mekar dan saat melihat momen teman. Tanpa SQL.

## 0.22.1 - 2026-12-22
- Linimasa: pintasan kecil "Diary" di kanan atas sampul (`components/linimasa/linimasa.tsx`), untuk semua paket; tidak tampil saat membuka momen teman. Tanpa SQL. Pusat Informasi (`diary`) menyebut jalan masuk baru ini.

## 0.22.0 - 2026-12-21
- Halaman Kreatif di Diary (SQL `113_jurnal_kreatif.sql`; Ridha: jurnal kreatif ditaruh di Diary + tombol Bagikan). `diary_entries.kind` ('tulis' | 'kreatif'), `page` jsonb (maks ~2,5 MB), `thumb` (data URL ≤ 90 KB). Ikut RLS `diary_open()` (kunci PIN). Model & aturan paket di `lib/jurnal.ts` (`sanitizePage`, `plusOnlyIn`, `TOOLS`, `FREE_COLORS`/`PLUS_COLORS`, `STICKER_PACKS`, `TAPES`, `CUTS`, halaman 1000 x 1400). Penggambar kanvas `components/diary/jurnal-render.ts` (kertas sama dengan `PAPERS`, crayon & kuas di-cache per coretan, stiker emoji bertepi putih, selotip & potongan kertas bertepi sobek acak tetap per id). Editor `kreatif-editor.tsx` (Pilih/geser/putar/perbesar, penghapus per coretan, urungkan/ulangi, Ctrl+Z/Y, Delete), pembaca `kreatif-reader.tsx`. Huruf tulisan tangan Caveat lewat `next/font` (`jurnal-font.ts`).
- Paket `diary_kreatif`: Gratis 3 halaman/bulan (terpisah dari 20 catatan ketik; `diary_month_count` kini hanya `kind='tulis'`, baru `diary_kreatif_count`), kertas Bergaris & Polos, Pulpen/Spidol/Penghapus, 12 warna, 3 ketebalan, stiker Dasar, tulisan; unduhan bertanda "dibuat di EClub". Plus/Pro AI: tanpa batas, Stabilo/Crayon/Kuas, 36 warna + bebas, tebal bebas, semua stiker, selotip, potongan kertas, foto (maks 4), bagikan, unduh tanpa tanda. Diperiksa ulang di server (`saveKreatif`).
- Bagikan (Plus): Linimasa = `uploadTlPhoto` + momen foto; Komunitas = `postImageToKomunitas` → `community_posts.image_path` + folder privat `komunitas` (tautan sementara, semua member bisa melihat). `PostCard` menampilkan gambar; hapus postingan ikut menghapus gambar. Sebelum SQL 113 daftar Diary & Komunitas tetap jalan (kolom baru dicoba dulu, lalu kolom lama).
- Pro AI `/api/diary/kreatif-ai` (kuota `ai_journal`, 1 kredit): mode `baca` (tulisan tangan → teks, `setKreatifText` agar bisa dicari & jadi rencana) dan `kata` (6 kata penyemangat jadi stiker `kata:`). Gambar tidak disimpan di server.
- Backup Excel: `omit` baru di `backup-spec.ts`; `page` & `thumb` tidak ikut (terlalu besar untuk 1 sel), tulisannya ikut. Landing, `/fitur-plus`, `/fitur` (`fitur-lengkap.ts` + `public/fitur/kreatif.webp`), `all-in-one.ts`, `/cerita`, Pusat Informasi (`halaman-kreatif`) diperbarui.

## 0.21.0 - 2026-12-21
- Setup awal 3 langkah (tanpa SQL; Ridha: 5 langkah terasa dicecar). `lib/steps.ts`: `STEPS` = 1 Cek Posisi (`placement`), 2 Mimpi pertama (`dream`, `/goals/baru`), 3 Kenali EClub (`ritme`, halaman baru `/kenalan`). Isian lain pindah ke `LATER` ("Lengkapi kapan saja": dream_num, rutinitas, life, finance, income, minat, gaya, swot, aset, wheel, plan, target, rekap); `getJourney()` menambah `later`, `laterNext`, `laterDone`, `laterTotal`. Kunci done map & `setup_done` tidak berubah, member lama tidak terdampak.
- Mimpi: contoh siap pakai `lib/dream-templates.ts` (10 contoh + `STEP_IDEAS` per kategori). `/goals/baru` = pilih contoh → formulir pendek terisi; langkah kecil (`steps`, maks 5) disimpan ke `dream_actions`; dana & tanggal opsional (`createDream` tidak mewajibkan dana). Halaman mimpi: chip Ide langkah + "Susun langkah dengan AI" (Pro AI).
- `/journey` = Langkah Awal + Lengkapi kapan saja; Taman Tumbuh menampilkan 1 saran `laterNext` setelah setup. `/rekap` tidak lagi bagian setup. Menu "5 Langkah" → "Langkah Awal". Pusat Informasi, tur Salsa, WA sambutan, landing (hero + FAQ), `/fitur`, `fitur-lengkap.ts`, `all-in-one.ts`, `/cerita` diperbarui.

## 0.20.0 - 2026-12-21
- Game Doa & Afirmasi (tanpa SQL): cara main `InputMode` "suara" | "ketuk" (`INPUT_LABEL` di `lib/amalan.ts`), dipilih di langkah "3. Cara main", disimpan di `localStorage` `eclub_amalan_input`; HP tanpa Web Speech otomatis "ketuk". Tombol "tahan sambil mengucapkan" diganti `components/amalan/tasbih.tsx` (33 butir SVG berputar per ketukan, pointerdown, anti dobel 90 ms, Spasi/Enter). Akses sama dengan izin main (tidak ada kunci paket tambahan).
- Suara lebih responsif: `useSpeech` mengirim semua potongan sesi (`dedupeSegments` membuang pengulangan ala Chrome Android), pemanggil menambah selisih per sesi; batas 5 per potongan dihapus. `countUtterances` dzikir memakai kata kunci per bacaan (`ANCHORS`), doa ±60% kata, afirmasi kata penting terbanyak. `engine.listen()` = gelombang suara di dekat kepala avatar saat `speechstart`/hasil baru.

## 0.19.0 - 2026-12-21
- Kategori keuangan sendiri (SQL `112_kategori_sendiri.sql`): tabel `fin_categories` (Pribadi: `book_id` null milik `user_id`; buku: `book_id`, diatur owner/manager). Baris key `x_…` = kategori baru; baris key bawaan = ganti nama/ikon atau `hidden`. `lain` & `saldo_awal` tidak bisa diubah. `catList(w, k, book, extra, all)`, `catInfo(t, extra)`, `scopeCats()` di `lib/finance.ts`; `getCustomCats()` di `finance-server.ts`; aksi `addCategory`/`updateCategory` (`actions/fin-categories.ts`). Batas paket `fin_categories` (Gratis 3 kategori baru aktif, Plus/Pro AI tanpa batas; ganti nama & sembunyikan gratis). Lembar Catat: tile "+ Kategori baru" (`components/finance/category-new.tsx`), Asisten Catat memakai kategori sendiri bila namanya ada di kalimat. Halaman `/keuangan/kategori`. Laporan, ekspor CSV, PDF, laba rugi, rekening koran, dan backup ikut membaca kategori sendiri.
- Riwayat keuangan HP: baris baru `components/finance/tx-row.tsx` (nama 2 baris, nominal di kanan atas, kantong di bawah); ketuk baris = menu detail + Ubah / Bukti / Hapus. Laptop tetap ada tombol cepat. `TxProofDialog` diekspor dari `tx-proof.tsx`.
- Lembar Catat menyimpan isian ke `localStorage` (`eclub_catat_draft`, 3 hari) untuk catatan baru: klik di luar lembar / geser kembali tidak menghapus isian; dihapus saat X, "Kosongkan", atau setelah tersimpan.

## 0.18.3 - 2026-12-21
- Admin > Affiliate: laporan per affiliate (SQL `111_admin_affiliate.sql`, `admin_affiliate_report()`, staf saja): kode, status Plus, pengajak, orang tk1/2/3, teman terkunci, hasil per tingkat, saldo (aff_balance), daftar teman langsung (daftar, sudah beli/terkunci/lepas, mengajak berapa), pencarian `?q=`, 100 komisi terbaru. Sebelum SQL 111: daftar "Affiliate teratas" lama tetap tampil.

## 0.18.2 - 2026-12-21
- Catatan versi disembunyikan dari member (tanpa SQL): setelan `release_notes_public` (bawaan mati) di Admin > Paket. `releaseNotesVisible()` di `lib/version.ts`. Bila mati & bukan admin: kartu "Apa yang baru" di Profil + baris versi di Pusat Informasi hilang, `/pembaruan` dan artikel panduan `pembaruan` jadi 404, artikel itu disaring dari daftar, pencarian, dan Salsa (`hide`/`skip`).

## 0.18.1 - 2026-12-21
- Bonus jaringan 3 tingkat (SQL `110_bonus_jaringan.sql`, butuh 109): `affiliate_commissions.level` (1-3), unik (order_id, level); setelan `affiliate_rate_l2` (5) dan `affiliate_rate_l3` (2) di Admin > Paket. `affiliate_on_paid`: setelah tingkat 1, naik lewat `referrals` (tanpa siklus), penerima wajib aktif Plus/Pro AI (kalau tidak, dilewati). `my_affiliate()` menambah `rates`, `net`, `earned`, `tree`. /affiliate: kartu Jaringan berbagi (per tingkat + pohon teman langsung) + `NetworkCalc` (juga di tampilan upsell akun gratis). WA komisi kirim per baris (tingkat 2/3 = "bonus jaringan"). Admin > Keuangan menyebut komisi sebagai biaya marketing + % dari pemasukan. Syarat affiliate, Pusat Informasi, landing, `/cerita`, `fitur-lengkap.ts`, `all-in-one.ts` diperbarui.

## 0.18.0 - 2026-12-21
- Affiliate adil / masa kunci pengajak (SQL `109_affiliate_fair_play.sql`): `referrals.converted_at`; setelan `affiliate_lock_days` (bawaan 60, Admin > Paket > Kupon & affiliate). `affiliate_on_paid` baru: pengajak terkunci (belum beli & < lock_days sejak daftar, atau sudah beli & < affiliate_months) menang atas `coupon_referrer`; bila pengajak terkunci tidak aktif Plus → pemilik kupon; kunci lepas + kupon member → pemilik kupon jadi pengajak baru (baris `referrals` diganti); tanpa kupon → tanpa komisi. `my_affiliate()` menambah `lock_days`, `in_window`, `locked[]` (nama disamarkan + sisa hari) → kartu "teman masih terkunci" di /affiliate. Cookie `eclub_ref` kini first-touch 60 hari (middleware tidak menimpa). Syarat affiliate, Pusat Informasi, kartu ekosistem landing ikut diperbarui.

## 0.17.3 - 2026-12-21
- `/cerita` dipersonalisasi (tanpa SQL): `components/landing/cerita-client.tsx` (client) dengan isian nama, jenis kelamin, produk/jasa, nama usaha, yang dijual; penanda `{nama} {usaha} {barang} {peran} {pasangan}` di `lib/cerita-pengguna.ts` (`isiCerita`), teks `{p, j}` untuk produk/jasa. Bab baru: kenali diri (5 tes + saran Pro AI), arisan & kas, Linimasa, lomba bisnis + CV, "Tahun 2 dan seterusnya"; `flow` = rantai keterhubungan per bab. Fitur baru di `fitur-lengkap.ts`: Ruang diskusi member.
- Kartu penawaran (`OfferCard`) di tengah & akhir: harga Plus tahunan setelah kupon (`coupon_discount`), kode dari `?ref=`/cookie `eclub_ref` atau kode umum, tombol salin, "Ambil Plus" + "Belum yakin? Coba gratis dulu". Pilihan link affiliate: Cerita & Semua fitur.

## 0.17.2 - 2026-12-21
- Halaman publik `/cerita` (tanpa SQL): perjalanan pengguna tokoh fiktif Rina dalam bentuk linimasa (Sebelum EClub → Bulan 12), "ini aku banget" yang bisa dicentang (`components/landing/pain-check.tsx`, tidak disimpan), fitur per bab + label paket, gambar layar, kartu keraguan & jawaban, pertanyaan umum, CTA. Isi di `src/lib/cerita-pengguna.ts`; setiap judul fitur `fitur-lengkap.ts` disebut di salah satu bab (sisa otomatis tampil "Dan masih ada lagi"). `Phone`/`Tag` dipindah ke `components/landing/fitur-ui.tsx`. Ditautkan dari halaman depan, `/fitur`, sitemap.

## 0.17.1 - 2026-12-21
- Halaman publik `/fitur` (tanpa SQL): semua fitur lengkap per bagian (Mimpi, Teman Tumbuh, Hari ini, Keuangan, Aktivitas, Acara & Linimasa, Bisnisku, Karier & belajar, Pro AI, Aman & mudah) dengan gambar layar asli data contoh (`public/fitur/*.webp`), peta keterkaitan, 4 contoh alur, "Sehari bersama EClub", ringkasan `all-in-one.ts`, harga ringkas. Isi di `src/lib/fitur-lengkap.ts`; label paket ikut Admin > Paket (`feature`). Ditautkan dari menu, bagian #semua, dan footer halaman depan + sitemap.

## 0.17.0 - 2026-12-21
- Backup & Restore ke Google Drive (SQL 108). Halaman `/backup` (Profil + menu Akun). Data diambil per tabel lewat `/api/backup/data` (login member, RLS), Excel disusun di HP dengan exceljs (`src/lib/backup-excel.ts`), diunggah ke Drive member (scope drive.file, `src/lib/backup-drive.ts`). Folder `EClub Backup/<YYYY-MM-DD HH.mm> (Manual|Otomatis)/`: satu Excel per bagian (lembar Ringkasan + satu lembar per tabel, id diganti nama, Rp & tanggal WIB, link bisa diklik), `Bukti/` (salinan bukti Drive EClub, hanya yang belum pernah tersalin), `Sistem (untuk restore)/data-eclub.json`. Daftar tabel di `src/lib/backup-spec.ts`.
- Backup manual gratis untuk semua. Auto backup (fitur `backup_auto`, Gratis 0) memakai refresh token member (`/api/backup/google/start|callback`, tabel `backup_tokens` service role), dijalankan `/api/cron/backup` (pg_cron tiap 20 menit 01.00-05.40 WIB, maks ~8 member per panggilan, bukti maks 25 per backup).
- Restore: pilih `data-eclub.json` dari Drive, id akun lama diganti id akun sekarang, orang yang sudah tidak punya akun dikosongkan (`backup_users_exist`), lalu `/api/backup/restore` per 200 baris dengan login member (RLS), on conflict do nothing, 3 putaran untuk induk-anak.
- Aturan simpan data (Ridha): akun tanpa langganan aktif (Gratis / berhenti) catatan > 6 bulan dihapus tiap tanggal 1 (`retention_purge_old`, catatan uang diringkas jadi Saldo awal per kantong, hanya data pribadi & aktivitas/buku tanpa anggota lain), pengingat H-30/7/1; akun tidak dibuka 12 bulan dihapus (email H-30/7, dilewati bila masih punya aktivitas/buku dengan anggota lain atau bisnis). Keduanya MATI sampai Admin > Paket > Backup & simpan data diaktifkan.
- Pengingat berjenjang `src/lib/member-notify.ts` (lonceng, HP, email, WhatsApp; tidak dobel lewat `retention_log`), termasuk email langganan akan habis (H-30/7/1). Landing, FAQ, Fitur Plus, Pusat Informasi, paket disinkronkan.

## 0.16.0 - 2026-12-21
- Bisnis terhubung penuh (SQL 107_bisnis_terhubung): `shops` + `managed_only`, `legal_form`, `legal_year`, `tax_rate`, `split`, `permits`, `auto_produce`, `alert_channels`; `shop_products` + `recipe` (jsonb lines m/name/qty/unit/cost, yield, overhead, perUnit, hpp), `produced`, `reorder_qty`; `shop_stock_moves.kind` + `produce`. Tabel baru `shop_links` (bisnis ↔ banyak Aktivitas/buku, jenis peran produksi/marketing/… + `label` nama peran ketik sendiri), `shop_materials`, `shop_productions` (suggest/plan/done/cancel, task_id, workspace_id), `biz_outbox`.
- RPC: `shop_production_finish` (pemilik/operator stok/penanggung jawab/pengelola Aktivitas; stok + HPP rata-rata, bahan berkurang sesuai resep, tugas selesai), `shop_production_to_task`, `shop_link_names`, `ws_shop_links`, `biz_alert` (lonceng + outbox), `biz_qty`, `biz_daily_reminders` (tenggat produksi H-3/H-1/H/H+1, stok masih menipis H+1/H+3/H+7). Trigger `shop_low_stock_notify` (stok menyentuh `min_stock` → usulan produksi bila `produced` + lonceng tim produksi) dan `shop_production_task_done` (tugas selesai tanpa konfirmasi jumlah → pengingat).
- "Saya hanya mengelola" menandai buku usaha milik sendiri yang terhubung `fin_books.managed_only` → tidak masuk kekayaan bersih (aturan SQL 036 yang sudah ada).
- Halaman: `/bisnis/terhubung`, `/bisnis/produksi` (resep & HPP, bahan, usulan/produksi, riwayat), `/bisnis/legal` (perkiraan pajak `estimateTax`, checklist `permitsFor`, `LegalAiCard`), `/bisnis/alur` (peta alur + tutorial + Gratis/Plus/Pro, terbuka untuk Gratis). Kartu produksi di halaman Aktivitas (`#produksi`) dan tugas (konfirmasi jumlah jadi). Laporan: biaya dari semua buku terhubung, pajak, `SplitCard` → `applySplit` (transfer `gaji_diri` ke kantong pribadi, pengeluaran `donasi`, `fin_dream_funds` untuk mimpi).
- Pemberitahuan: `biz_outbox` dikirim tiap 5 menit di `/api/cron/acara` (`flushBizOutbox`: push, WA Fonnte bila `wa_opt_in`, email Resend bila tidak `email_opt_out`) sesuai `shops.alert_channels`; `/api/cron/daily` memanggil `biz_daily_reminders`.
- Pro AI: `/api/ai/legal` (kuota `ai_coach`, `ai_notes` kind `legal`). Paket: semua di fitur `shop` (Plus), Gratis melihat peta alur/tutorial. Landing (#bisnisku, daftar Plus, FAQ), /fitur-plus, /paket, `all-in-one.ts`, `guide.ts`, `plans.ts`, `pro-ai.ts` disinkronkan.

## 0.15.4 - 2026-12-20
- Kecepatan tombol simpan (tanpa SQL): `useActionState` dari `@/lib/action-state` menggantikan versi React di SEMUA form. Otomatis `safe()` (batas 15 detik, idempoten, `opts.slowMs` untuk aksi lama seperti blasting) dan `router.refresh()` di belakang bila action mengembalikan `{ refresh: true }`.
- `saveTx` (+ ubah transaksi), `addTask`, `updateTask`, `addComment`, `addItem` tidak lagi memanggil `revalidatePath` (yang membuat tombol menunggu server menggambar ulang seluruh halaman) tetapi mengembalikan `refresh: true`. Simpan semua (`batch-sheet`) memanggil `router.refresh()` sekali di akhir, bukan menggambar ulang halaman per baris.
- `notifyTeam` sekarang seluruhnya di `after()` (lonceng + HP), tombol tidak menunggu.
- `FormBusy`: lewat 5 detik tampil "Masih menyimpan…", lewat 15 detik (atau `safe()` habis waktu, event `eclub:stuck`) tampil kartu "Koneksi lambat … Muat ulang" (antrean server action di HP bisa macet sampai dimuat ulang).

## 0.15.3 - 2026-12-20
- Saran dari Linimasa (tanpa SQL): setelah posting momen/check-in, `src/lib/linimasa-suggest.ts` (aturan kata, tanpa AI) menebak kegiatan yang layak dicatat lalu `SuggestSheet` menawarkan 4 tombol: CV Saya (`momentToCv` → cv_entries manual, tanggal hari ini, hanya jika `cvAccess`), Acara (`momentToAcara`, sepanjang hari, aturan jatah Acara tetap), Keuangan (`/keuangan?catat=…` membuka lembar Catat lewat `AutoCatat`), Aktivitas (`/tim`). Tidak ada yang tersimpan tanpa tombol. Paket: ikut paket Linimasa (posting = Plus/Pro AI); Gratis tidak memposting jadi tidak melihat saran.

## 0.15.2 - 2026-12-20
- Lonceng: filter Semua / Belum dibaca di `NoticeList` (dipakai juga di /tim#pemberitahuan). Tanpa SQL.
- Pengingat Doa & Afirmasi: `AmalanReminderPopup` (`components/amalan/reminder.tsx`, di AppShell) memanggil aksi `amalanReminder()`. Jendela pagi 04-10 dan sore 15-17 WIB; tidak muncul bila `amalan_logs` hari ini sudah ada di sesi itu (pagi <11, sore 11-17), bila akun belum boleh main (Gratis batas 0), atau SQL 100 belum jalan. "Nanti"/"Main sekarang" menyimpan `eclub_amalan_rem_<hari>_<sesi>` di localStorage. Teks mengikuti mode islam/umum. Tanpa SQL.

## 0.15.1 — 2026-12-20
- Keuangan: menu umum (kekayaan bersih, tagihan & piutang, laporan, project, buku bersama) dijadikan satu bagian "Semua keuangan Anda" di atas; tab dompet fokus ke uangnya sendiri. Tren kekayaan pindah ke /keuangan/kekayaan.

## 0.15.0 - 2026-12-20
- Mimpi Bersama (SQL 106): `dream_members` (pending/accepted) + `dream_contribs` (nominal ±, `place`, `note`, `pocket_id`). RLS `dreams` TIDAK diubah; teman akses lewat RPC security definer `dream_role`, `dream_shared_view`, `dreams_shared_with_me`, `dream_share_invite` (pemilik, Plus, batas `plan_features.dream_share`), `dream_share_respond`, `dream_share_remove`, `dream_share_contrib` (ubah `dreams.saved_amount`, opsional `fin_dream_funds` di kantong sendiri, tidak bisa ambil melebihi setoran sendiri), `dream_share_action_add/toggle`. `dream_actions.done_by` via trigger. Lonceng lewat `dream_notify_all`, HP lewat `pushUsers`.
- UI: kartu Mimpi bersama di `/goals/[id]` (`components/dreams/shared-panel.tsx`): anggota + total, patungan adil, Saran patungan AI (Pro), ajak via username (Gratis lihat gembok Plus), catat setoran/ambil kembali, riwayat. Teman membuka URL yang sama (`SharedDreamPage`, Terima/Tolak bila diajak). `/goals`: kartu ajakan + bagian "Mimpi bersama teman" + label 🤝 Bersama. Judul earmark mimpi teman di Keuangan lewat RPC.
- Paket `dream_share`: Gratis 0 (bisa diajak & ikut), Plus 10 teman/mimpi, Pro AI tanpa batas. Landing (Keuangan, daftar Plus/Gratis, FAQ), /fitur-plus, panduan, `all-in-one.ts` disinkronkan.

## 0.14.0 - 2026-12-20
- Laporan keuangan siap unduh (tanpa SQL): `/api/keuangan/laporan/pdf` (react-pdf, `src/lib/finance-pdf.tsx`) = ringkasan (angka besar), arus kas, laba rugi, rekening koran per kantong (`src/lib/finance-statement.ts`, saldo berjalan dari saldo kantong dikurangi mutasi sesudah periode). Periode: bulan/tahun atau `dari`/`sampai` bebas; pilih kantong. Excel kini punya sheet "RK <kantong>". Panel "Unduh laporan (PDF)" di `/keuangan/laporan`. Gratis: rekening koran Pribadi bulan berjalan saja; Plus: semuanya (aturan lama Excel/laba rugi tetap). `outputFileTracingIncludes` ditambah untuk route baru (+ slip gaji). Landing, all-in-one, /fitur-plus, guide.ts disinkronkan.

## 0.13.0 - 2026-12-20
- Game Doa & Afirmasi: 2 permainan baru di `AmalanEngine` + `GAMES` (`bintang` Tangkap bintang, `terbang` Balon terbang). Bintang: kolam 8 bintang, avatar meluncur ke bintang terbawah, keranjang emas, latar malam. Terbang: `altT/altS` naik 1 per ucapan, balon +1 (maks 9), bukit turun, awan berlapis. Respons instan (efek di `hit()`), tanpa kalah, kolam objek tetap (tanpa alokasi per frame). Kunci baru lolos regex `game` di SQL 100, jadi tanpa SQL. Poin tetap `AMALAN_POINTS`. Gratis: terkunci (hanya Lompat gratis). Landing, FAQ, /fitur-plus, `plans.ts`, panduan (`guide.ts`) disinkronkan.

## 0.12.2 - 2026-12-20
- Game Doa & Afirmasi: `use-speech` pakai `interimResults` + kunci per hasil (`sesi-indeks`); ucapan dihitung dari hasil sementara dan sisanya ditambah saat hasil final, jadi avatar bergerak seketika tanpa hitung ganda. Tanpa SQL.

## 0.12.1 - 2026-12-20
- Audit keterhubungan setelah Diary + username: kartu Diary di Hari ini jadi "Kilas balik Diary" bila ada catatan 7/30/365 hari lalu (`diaryFlashbackHint`, hanya tanggal lewat `diary_active_days`, Plus). Cerita ke Tumbu: tautan "Tulis di Diary" setelah bercerita. Pusat Informasi diperbarui. Tanpa SQL.

## 0.12.0 - 2026-12-20
- Diary / buku harian (`/diary`, SQL 104): `diary_entries` (judul, isi ≤20.000, mood, kertas, `entry_at` bisa diubah, `day` WIB, sematkan) + `diary_settings` (PIN bcrypt via pgcrypto, `unlocked_until` 15 menit, 5x salah = tunggu 5 menit). RLS entri = pemilik DAN `diary_open()`, jadi isi tidak terkirim saat terkunci. RPC `diary_status/set_pin/remove_pin/unlock/lock/set_paper/active_days/month_count`. Lupa PIN: `diary_set_pin` tanpa PIN lama bila `auth.jwt().amr` login ≤10 menit.
- 7 kertas (`lib/diary.ts`): Bergaris & Polos gratis; Titik, Kotak, Lawas, Pastel, Malam = Plus. Paket `diary` (Gratis 20 catatan/bulan, Plus/Pro tanpa batas). Plus: cari, sematkan, Kilas Balik (7/30/365 hari lalu), Simpan ke Jurnal Syukur, Bagikan ke Linimasa (salinan teks lewat `postMoment`, dengan konfirmasi). Semua paket: Jadikan rencana besok (`addDaily`, ikut batas). Pro AI: tautan `/asisten?mode=cerita|jurnal&q=`.
- Terhubung: hari terisi (`getConsistency` lewat `diary_active_days`), poin `game_claims.kind='diary'` +2 sekali/hari, menu (5 · Evaluasi + Tampilan Sederhana), kartu di Hari ini & Jurnal Syukur, Pusat Informasi, /fitur-plus, landing (Teman Tumbuh, daftar Gratis/Plus, FAQ data aman), `all-in-one.ts`.

## 0.11.3 - 2026-12-20
- `/lengkapi`: kolom wajib "Pilih username" (terisi username otomatis, bisa diganti); `completeOnboarding` memanggil RPC `set_my_username` (aturan 3-20 huruf kecil/angka/titik/garis bawah, unik).
- Ajakan berteman Linimasa: notifikasi HP (`pushTlFriend` di `lib/team-notify.ts`, hanya bila baris `tl_friends` benar-benar ada) saat diajak dan saat diterima; kartu "Ajakan berteman di Linimasa" + Terima/Tolak di Hari ini (`getTlInvites`, `components/linimasa/invite-card.tsx`). Tanpa SQL.

## 0.11.2 - 2026-12-20
- Check-in: `CHECKIN_RADIUS` 1000 m untuk daftar, pencarian, verifikasi (+100 m toleransi). Kunci POI lebih banyak (craft, healthcare, historic, place, sport), jenis dalam bahasa Indonesia, Nominatim reverse juga dipakai bila tempat < 3. Pencarian `?q=` (Overpass `name~` + Nominatim `search` bounded viewbox), debounce 450 ms; batas 60 permintaan/10 menit per IP.
- Editor potong foto (`components/linimasa/cropper.tsx`): geser, slider/cubit zoom, OK menghasilkan WEBP 1600x700 (sampul) / 512x512 (profil).

## 0.11.1 - 2026-12-20
- Menu Aktivitas membuka `/tim/linimasa` (pilihan Ridha); highlight menu tetap di semua `/tim`.
- SQL 103: `tl_settings.avatar_path` (foto profil Linimasa, terlihat teman), `tl_covers` kini juga mengembalikan avatar; momen otomatis `syukur` (trigger `gratitude_entries`, isi ikut diperbarui, dilewati bila sudah membagikan momen "bersyukur") dan `kebiasaan` (semua kebiasaan aktif hari ini dicentang).
- Momen dengan perasaan "bersyukur" ikut ditambahkan ke Jurnal Syukur hari ini.
- Check-in: 3 server Overpass bergantian (timeout 7 dtk) + cadangan Nominatim untuk daftar & verifikasi; query wilayah `is_in(...)->.a`; log galat di Vercel.
- `NoticeList` prop `limit` (Kelola aktivitas: 3 terbaru/belum dibaca maks 5 + "Lihat semua").

## 0.11.0 - 2026-12-20
- Linimasa ala Path di Aktivitas (`/tim/linimasa`, tab Linimasa + Kelola aktivitas; SQL 102). Tabel `tl_friends` (maks 150, hanya lewat RPC `tl_request`/`tl_respond`/`tl_unfriend`), `tl_moments`, `tl_reactions` (5 reaksi), `tl_comments`, `tl_seen`, `tl_settings`; bucket privat `linimasa` (tautan sementara 1 jam).
- Tombol + mekar 6 pilihan: foto, sama siapa, check-in, dengar/baca/nonton, pikiran, tidur/bangun. Perasaan, tandai teman (harus teman), "Hanya untuk saya".
- Check-in lokasi asli: daftar tempat dari OpenStreetMap (Overpass) di sekitar GPS (`/api/linimasa/tempat`), dicek ulang di server saat simpan (maks 400 m / di dalam wilayah), nama dari OSM, disimpan lewat service role, koordinat 2 desimal. Insert langsung dari aplikasi tidak boleh check-in/otomatis (RLS).
- Momen otomatis (trigger, pilihan pemilik, bawaan mati): mimpi baru, mimpi tercapai, lulus langkah, aktivitas baru. Uang tidak pernah tampil.
- Lonceng: ajakan berteman, diterima, ditandai, reaksi (sekali per momen belum dibaca), komentar. Kilas balik setahun/sebulan lalu di Hari ini (`tl_flashback`).
- Paket `linimasa`: Gratis lihat + reaksi + terima ajakan; Plus posting, komentar, ajak teman; Pro AI rangkuman bulanan `/api/ai/linimasa` (kuota ai_coach).

## 0.10.0 - 2026-12-20
- Doa & Afirmasi: pilih lalu tombol "Mulai main"; contoh permainan bergerak (engine `demo`); pilihan mode `profiles.amalan_mode` islam/umum (SQL 101, cadangan localStorage); doa harian diganti doa kebaikan (orang tua, dunia-akhirat, keluarga, dimudahkan, ilmu, teguh hati); penutup beda per jenis (dzikir senja, doa piala, afirmasi bintang); lompat memakai kecepatan udara yang dihitung supaya rintangan lewat di belakang; panah jadi balon yang pecah lalu muncul baru dari bawah.
- Poin lebih hemat mulai 21 Des 2026: laporan 4/jenis (dulu 10), hari lengkap +8 (20), misi 5 (15), peti 10 (25), hadiah pagi 2-10 (5-30), amalan 2 (5). SQL 101 `game_base_points.base` berbobot tanggal sehingga poin lama tetap; `point_balance` memakainya.
- Teman Tumbuh tumbuh dari "gizi" sejak lahir (`growth_score(p_since)`, laporan per hari 0-4 + lengkap + amalan); ambang tahap baru di `lib/growth.ts`.

## 0.9.0 - 2026-12-20
- Game Doa & Afirmasi di Taman Tumbuh (`/amalan`, SQL 100 `amalan_logs`). Mesin canvas 2D (`components/amalan/engine.ts`, requestAnimationFrame, latar 2.5D 3 lapis dirender sekali, kolam partikel, DPR maks 2). 3 permainan: Lompat, Potong buah, Panah bintang; level 1-3. Gerak avatar per tahap tumbuh (merangkak, jalan, lari); avatar memakai baju/hiasan Taman.
- Suara: Web Speech API (`use-speech.ts`, id-ID, nyala ulang otomatis) + tombol tahan. Arab tidak dinilai (hitung dari panjang ucapan), afirmasi dicocokkan longgar. Audio tidak dikirim ke server EClub.
- Tidak ada kalah: dunia menunggu saat diam, narasi lembut. Penutup: ayat sesuai jenis.
- Amalan Baik ikut menghitung hari terisi (konsisten) + 5 poin untuk 3 permainan pertama per hari (`game_claims` amalan_1..3).
- Paket `amalan_game`: Gratis 0 = hanya melihat pilihan (terkunci), Plus ke atas semua + Laporan Amalan 7 hari, Pro AI `/api/ai/afirmasi` (1 kredit, kuota ai_messages).

## 0.8.0 - 2026-12-20
- Penggajian per bisnis (SQL 099): `payroll_staff`, `payroll_runs`, `payroll_slips` (total dihitung trigger dari `lines`), RLS ketat (pemilik / operator peran `gaji`; karyawan hanya slip sendiri yang sudah dibayar).
- Saran tidak mengikat dari `payroll_suggest` (menit timer Aktivitas tim bisnis, tugas selesai, talangan belum diganti).
- `payroll_pay` (hanya pemilik Plus): 1 uang keluar `gaji_karyawan`, slip terbit, lonceng + push + WA tanpa nominal.
- Slip PDF `/api/gaji/slip/[id]`, halaman Profil › Slip gaji saya (semua paket). Insight AI tren gaji (Pro AI, 1 sesi coach) `/api/ai/gaji`.
- Paket `payroll`: Gratis 0 (lihat contoh + terima slip), Plus 10 karyawan aktif, Pro AI tanpa batas.

## 0.7.0 - 2026-12-20
- Bisnisku: satu pemilik boleh punya banyak bisnis (batas fitur `shop_multi`: Plus 3, Pro AI tanpa batas, ubah di Admin > Paket). Pindah bisnis lewat chip di atas menu (cookie `eclub_shop`, `/api/bisnis/pilih`).
- Ringkasan semua bisnis (omzet bulan ini + pesanan baru) di Bisnisku.
- Operator bisnis (`shop_operators`, peran kasir/stok/laporan, boleh akun gratis, pemilik harus Plus). Halaman Bisnisku › Tim. Uang kasir operator masuk ke kantong buku usaha pilihan pemilik lewat `shop_fin_record` (operator tidak melihat saldo).
- SQL 098: RPC kasir/stok kini per bisnis (`p_shop`), aturan keamanan operator.

## 0.6.0 - 2026-12-19
- Cadangan data harian otomatis (GitHub Actions + `pg_dump`, disimpan di artifact privat 14 hari).
- Halaman `/pembaruan` + nomor versi; aturan versi di HANDOFF.
- Keamanan: pengalihan (redirect) impor iCal dicek ulang tiap lompatan; batas permintaan per IP untuk pesanan etalase dan form kolaborasi.

## 0.5.0 - 2026-12-14
- Taman Tumbuh: Teman Tumbuh (avatar 12 tahap), peta, poin, koleksi, Tukar Koleksi, Cerita ke Tumbu, target harian, lencana, papan juara, musim.
- Hadiah ulang tahun (kode diskon tahunan bertumpuk).
- Notifikasi membuka kartu tugas yang tepat.

## 0.4.0 - 2026-12-11
- Tampilan Sederhana untuk akun Gratis.
- Checklist bergrup, bukti wajib per poin + Google Drive, ACC atasan, Pekerjaan Selesai.
- Laporan Aktivitas PDF/PPT, Catatan Rapat, Timer kerja/presensi, arsip otomatis, Tugas Rutin terlewat.
- Uang dari tugas, uang usaha di rekening pribadi.
- Pusat Informasi + Salsa, tur sambutan, konfirmasi hapus, tombol responsif.
- Kecepatan halaman, audit keamanan 13 Des.

## 0.3.0 - 2026-12-07
- Etalase Bisnis, Kartu Member, Bisnisku (kasir, stok, pelanggan, laporan).
- Pembayaran QRIS otomatis (Mutasiku).
- Foto nota per item, lonceng pop-up, push iPhone.
- Pengelola, template checklist, Tugas Rutin, Aktivitas Induk, Aktivitas sendiri.
- UTM/sumber pendaftar, kupon platform, Admin > Keuangan.

## 0.2.0 - 2026-12-01
- Hari ini / Home ditata ulang; Tim menjadi Aktivitas.
- Gratis vs Plus + trial 7 hari; Pro AI + kredit AI; CV Saya; Asisten WhatsApp.
- Acara + kalender (ICS, iCal Google), masuk dengan Google, catat banyak sekaligus.
- Landing: keuangan, multi-perangkat.

## 0.1.0 - 2026-11-21
- Fondasi: daftar/masuk, Cek Posisi (peta SEF), kelas, mimpi, kebiasaan, syukur, 8 Wheel, DISC.
- Keuangan pribadi, tim, WhatsApp (Fonnte), push, event, pembayaran, affiliate.
