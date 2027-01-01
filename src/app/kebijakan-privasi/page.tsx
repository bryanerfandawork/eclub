import { LegalPage } from "@/components/legal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kebijakan Privasi" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      updated="1 Januari 2027"
      intro="EClub Indonesia (EClub) menghargai privasi Anda. Kebijakan ini menjelaskan data apa yang kami kumpulkan, untuk apa, bagaimana kami menjaganya, dan hak Anda atas data tersebut, dengan mengacu pada Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi."
      sections={[
        {
          h: "Data yang kami kumpulkan",
          p: [
            [
              "Data akun: nama, email, dan kata sandi (disimpan dalam bentuk terenkripsi).",
              "Data diri: nomor WhatsApp, tanggal lahir, provinsi, dan kota/kabupaten domisili.",
              "Bila Anda memakai pengingat waktu sholat: lokasi perkiraan (dibulatkan sekitar 1 km) atau kota pilihan Anda. Hanya dipakai untuk menghitung jam dan tidak terlihat pengguna lain.",
              "Bila pemilik Aktivitas atau bisnis menyalakan Lokasi kerja: lokasi HP Anda dibaca satu kali saat Anda menekan mulai kerja, untuk dicocokkan dengan lokasi kerja. Titik lokasi Anda tidak kami simpan. Yang tersimpan hanya nama tempat kerja dan jarak Anda saat itu, dan terlihat oleh pemilik serta pengelola tim. Lokasi tidak diikuti setelahnya.",
              "Bila Anda memilih agama di Ikhtiar Langit: pilihan itu, daftar amalan dan centangnya, hitungan bacaan, catatan membaca, dan pengingatnya. Dipakai untuk menyesuaikan bacaan Anda dan tidak ditampilkan kepada pengguna lain maupun tim Anda. Pilihan agama hanya masuk data member EClub bila Anda menekan Boleh, dan izin itu bisa diubah kapan saja di halaman yang sama. Memilih agama tidak wajib. Saran doa di Diary dihitung di perangkat Anda. Isi catatannya tidak dikirim untuk itu, dan amalan yang Anda pilih disimpan tanpa keterangan asalnya. Bila Anda memakai Ceritakan hajatmu (Pro AI), ceritanya dikirim ke penyedia AI untuk diproses dan tidak kami simpan. Suara qari Al-Qur'an diputar langsung dari penyedia rekaman (Islamic Network atau EveryAyah), tanpa mengirim data akun Anda.",
              "Data yang Anda isi di aplikasi: mimpi, target, aksi harian, kebiasaan, jurnal syukur, catatan keuangan, produk dan HPP, jawaban tes, serta tulisan di komunitas.",
              "Data transaksi: pesanan, pembayaran, kupon, dan komisi affiliate.",
              "Data perangkat untuk notifikasi HP: alamat langganan notifikasi dari browser Anda.",
              "Asal kunjungan: dari mana Anda mengenal EClub (misalnya link di Instagram atau TikTok), disimpan dalam cookie di browser Anda selama 30 hari, serta jawaban opsional \"Tahu EClub dari mana?\". Laporan asal kunjungan dibuat tanpa nama, email, atau nomor HP.",
            ],
          ],
        },
        {
          h: "Untuk apa data digunakan",
          p: [
            [
              "Menjalankan fitur EClub, seperti menghitung target jualan, menampilkan progres, dan merekomendasikan kelas sesuai tahap Anda.",
              "Mengirim notifikasi yang Anda setujui: penyemangat pagi, konfirmasi pembayaran, pengingat jadwal, perpanjangan, dan ucapan ulang tahun.",
              "Bila Anda mengizinkan: mengirim ucapan dan info yang cocok dengan agama Anda. Data agama tidak dijual dan tidak diberikan kepada pengiklan.",
              "Menginformasikan event di kota tempat Anda tinggal.",
              "Memproses pembayaran, kupon, dan komisi affiliate. Pembayaran QRIS diproses oleh mitra pembayaran kami (Mutasiku); EClub hanya mengirim nomor pesanan dan nominal, tanpa data pribadi Anda.",
              "Meningkatkan layanan berdasarkan data penggunaan yang dirangkum, tanpa membuka isi pribadi Anda.",
            ],
          ],
        },
        {
          h: "Siapa yang bisa melihat data Anda",
          p: [
            "Setiap akun hanya bisa mengakses datanya sendiri. Tim admin EClub dapat melihat dan mengunduh data akun, data diri, dan transaksi untuk keperluan layanan dan pendataan member, tetapi tidak membaca isi mimpi, jawaban tes, atau catatan pribadi Anda kecuali Anda memintanya untuk keperluan bantuan.",
            "Pilihan agama hanya bisa dilihat pengelola utama EClub, dan hanya milik member yang mengizinkan. Member yang belum memilih atau tidak mengizinkan tidak tercatat agamanya.",
            "Tulisan yang Anda bagikan di Komunitas dapat dilihat oleh member lain beserta nama Anda.",
          ],
        },
        {
          h: "Pihak ketiga yang membantu kami",
          p: [
            "Kami memakai penyedia layanan tepercaya untuk menjalankan EClub, yaitu penyimpanan data dan login (Supabase), hosting aplikasi (Vercel), pengiriman WhatsApp (Fonnte), pengiriman email, dan layanan AI untuk fitur AI Companion. Mereka hanya memproses data sesuai keperluan layanan tersebut. Kami tidak menjual data Anda kepada siapa pun.",
          ],
        },
        {
          h: "Penyimpanan dan keamanan",
          p: [
            "Data disimpan di server penyedia layanan dengan koneksi terenkripsi dan aturan akses per akun. Kami menyimpan data selama akun Anda aktif. Jika akun dihapus, data pribadi Anda kami hapus atau anonimkan, kecuali data transaksi yang wajib kami simpan sesuai ketentuan hukum.",
          ],
        },
        {
          h: "Hak Anda",
          p: [
            [
              "Melihat dan memperbarui data diri Anda kapan saja di menu Profil.",
              "Mematikan notifikasi WhatsApp di Profil dan notifikasi HP di pengaturan browser atau Profil.",
              "Meminta salinan data atau penghapusan akun dengan menghubungi kami.",
              "Menarik persetujuan pemrosesan data tertentu, dengan konsekuensi beberapa fitur mungkin tidak dapat digunakan.",
            ],
          ],
        },
        {
          h: "Perubahan kebijakan",
          p: ["Kebijakan ini dapat diperbarui sewaktu-waktu. Perubahan penting akan kami umumkan di aplikasi sebelum berlaku."],
        },
      ]}
    />
  );
}
