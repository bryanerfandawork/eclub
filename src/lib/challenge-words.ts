/**
 * Kata-kata Tantangan (Ridha, 22 Des 2026): menyemangati, bervariasi, tidak menghakimi.
 * Dipilih lewat pickFresh (lib/praise.ts) supaya tidak berulang dalam 7 hari. Jangan pernah memakai kata "gagal".
 */
import { pickFresh } from "./praise";

const LINES = {
  buka: [
    "Satu hal dulu. Sisanya bisa menunggu.",
    "Kamu sudah sampai sejauh ini. Hari ini tinggal diteruskan.",
    "Tidak perlu hebat hari ini, cukup hadir.",
    "Yang kecil dan rutin selalu menang dari yang besar tapi sesekali.",
    "Ingat alasanmu memulai. Alasan itu masih berlaku hari ini.",
    "Dirimu yang nanti sedang menunggu kamu melangkah sekarang.",
    "Pelan juga maju. Yuk, satu langkah untuk hari ini.",
    "Hari ini kesempatan baru, bersih, dan milikmu.",
    "Mulai dari yang di depan mata saja.",
    "Kebiasaan baik dibangun dari hari-hari biasa seperti hari ini.",
    "Tarik napas, lalu kerjakan yang satu ini.",
    "Janji kecil yang ditepati membuatmu makin percaya pada dirimu.",
  ],
  sebagian: [
    "Satu waktu terjaga. Lanjutkan pelan-pelan, ya.",
    "Bertambah satu. Terima kasih sudah menyempatkan.",
    "Bagus! Yang berikutnya akan terasa lebih ringan.",
    "Tercatat. Langkah kecil ini berarti.",
    "Kamu menepatinya. Istirahat sebentar, nanti lanjut lagi.",
    "Hadir di tengah kesibukan itu tidak mudah. Kamu melakukannya.",
    "Satu lagi kamu jaga. Semoga hatimu tenang.",
    "Harimu sudah punya jeda yang menenangkan.",
    "Yang ini sudah. Sisanya menunggu waktunya.",
    "Kamu meluangkan waktu, dan itu berharga.",
    "Terjaga satu lagi. Pelan, tapi sampai.",
    "Terima kasih sudah tidak melewatkannya.",
  ],
  sebagianUmum: [
    "Bertambah lagi. Lanjutkan pelan-pelan, ya.",
    "Bagus! Yang berikutnya akan terasa lebih ringan.",
    "Tercatat. Langkah kecil ini berarti.",
    "Sedikit lagi sampai target hari ini.",
    "Hadir di tengah kesibukan itu tidak mudah. Kamu melakukannya.",
    "Mantap, kamu sedang bergerak maju.",
    "Angkanya naik. Usahamu kelihatan.",
    "Masuk! Teruskan sesuai tenagamu.",
    "Sebagian sudah aman. Nanti sambung lagi.",
    "Kamu sudah mulai, dan itu bagian tersulitnya.",
    "Sedikit demi sedikit, hari ini terisi.",
    "Terasa, kan? Kamu makin dekat.",
  ],
  selesai: [
    "Hari ini terisi. Kamu menepati janjimu sendiri.",
    "Satu hari lagi terkumpul. Bangga sama kamu!",
    "Beres! Rasakan sebentar leganya sebelum lanjut.",
    "Kamu datang lagi hari ini. Itulah yang membentuk kebiasaan.",
    "Tuntas untuk hari ini. Terima kasih sudah tidak menyerah pada diri sendiri.",
    "Lihat, kamu bisa. Besok kita ulangi lagi.",
    "Satu bata lagi terpasang untuk dirimu yang baru.",
    "Hebat! Mungkin tidak ada yang melihat, tapi kamu tahu kamu melakukannya.",
    "Hari ini kamu memilih yang baik. Pilihan itu tidak hilang.",
    "Langkahmu konsisten. Pelan-pelan jadi bagian dari dirimu.",
    "Kerja kecil yang jujur. Semoga jadi jalan kebaikan yang panjang.",
    "Selesai! Simpan rasa bangga ini untuk hari yang berat nanti.",
    "Targetmu hari ini aman. Besok kita mulai lagi dari sini.",
    "Satu kotak lagi terisi. Deretannya makin cantik.",
    "Kamu bilang akan melakukannya, lalu kamu lakukan. Hebat!",
    "Hari ini lunas. Istirahatlah dengan hati ringan.",
    "Tidak semua orang sampai di titik ini. Kamu sampai.",
    "Kemarin niat, hari ini bukti. Teruskan, ya.",
    "Dirimu yang dulu pasti kagum melihat ini.",
    "Tercapai! Hadiahi dirimu hal kecil yang menyenangkan.",
  ],
  lewat: [
    "Kemarin mungkin berat, dan itu manusiawi. Hitunganmu tetap aman, yuk lanjut hari ini.",
    "Tidak apa-apa. Hari yang terlewat diganti di akhir, jadi tidak ada yang hangus.",
    "Selamat datang kembali. Kamu tidak mulai dari nol, kamu mulai dari pengalaman.",
    "Kebiasaan tidak hilang karena satu dua hari terlewat. Yang penting hari ini kembali.",
    "Hidup kadang ramai. Terima kasih sudah kembali ke sini.",
  ],
  beres: [
    "Semua yang perlu dikerjakan saat ini sudah beres.",
    "Bersih! Tidak ada yang menunggu saat ini.",
    "Bagian ini tuntas. Nikmati waktumu.",
    "Sudah semua untuk saat ini. Kamu boleh lega.",
  ],
  malam: [
    "Hari ini hampir selesai. Tutup dengan satu syukur, yuk.",
    "Sebelum tidur, catat satu hal baik dari hari ini.",
    "Terima kasih untuk hari ini. Siapkan besok dengan satu catatan kecil.",
    "Istirahat yang cukup juga bagian dari perjuangan.",
  ],
} as const;

export type ChallengeLine = keyof typeof LINES;
export const challengeLine = (k: ChallengeLine): string => pickFresh([...LINES[k]]);
