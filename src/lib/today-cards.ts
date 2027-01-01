import { menuFor, type TodayMenuItem, type TodayMenuView } from "./today-menu";

/**
 * Kartu geser di Hari ini (Ridha, 1 Jan 2027): rekap singkat dan akses cepat tiap fitur, termasuk performa pekan ini dan hasil tes.
 * Daftar yang panjang (kebiasaan, tugas, syukur, Ikhtiar Langit) tetap di bagian bawah Hari ini, bukan di kartu.
 * Kartu pertama selalu kabar + 4 tombol harian. Sisanya dipilih dan diurutkan sendiri (Plus dan Pro AI), disimpan di user_metadata.today_cards (daftar href).
 * Data itu bisa diubah pemiliknya, jadi selalu disaring lewat `cardsFor()`; bukan untuk hak akses.
 * Daftar fiturnya sama dengan tombol fitur (today-menu.ts). Fitur baru: tambah di sana, lalu beri kalimat dan tombol cepatnya di MINI.
 * Isi yang hidup (angka, daftar) ada di today-cards-server.ts, diambil hanya saat kartunya dibuka.
 */
export const MAX_CARDS = 10;
export type Quick = [label: string, href: string];
export type MiniCard = TodayMenuItem & { text: string; quick: Quick[]; /** Punya isi dari catatan member (lihat LIVE di today-cards-server.ts). */ live: boolean };
export type MiniRow = { icon: string; title: string; note?: string; value?: string; href: string; alert?: boolean };

/** Angka besar di atas barisnya. */
export type MiniStat = { label: string; value: string };
export type MiniData = { stats?: MiniStat[]; rows: MiniRow[] };

/** Kartu Keuangan dikirim bersama halaman karena datanya memang sudah dibaca dan tombol Catat-nya membuka lembar di halaman itu (MoneyCard di today/sections.tsx). Yang lain lewat /api/mini. */
export const PEKAN = "/dashboard#pekan";
export const TES = "/potensi";
export const LIVE = [PEKAN, TES, "/amalan", "/my-life", "/gaya-diri", "/jalur-rezeki", "/posisi", "/bisnis", "/bisnis/stok", "/keuangan/tagihan", "/tim", "/tim/acara", "/tantangan", "/pengingat", "/diary", "/learn", "/target", "/komunitas", "/event", "/evaluasi#mingguan", "/mentoring"] as const;
export type LiveKey = (typeof LIVE)[number];
export const isLive = (x: string): x is LiveKey => (LIVE as readonly string[]).includes(x);

/** Tidak ada di sini = tidak jadi kartu, karena sudah punya tempat di Hari ini atau di tombol bawah (Mimpi, Panduan hari, Al-Qur'an, Taman, Profil). */
const MINI: Record<string, { text: string; quick: Quick[] }> = {
  "/keuangan": { text: "Saldo dan catat cepat.", quick: [] },
  [PEKAN]: { text: "Angka 7 hari terakhir.", quick: [["Kartu pekan", PEKAN], ["Evaluasi", "/evaluasi#mingguan"]] },
  "/amalan": { text: "Amalan hari ini.", quick: [["Buka Ikhtiar Langit", "/amalan"]] },
  "/bisnis": { text: "Pesanan, stok, dan penjualan usaha Anda.", quick: [["Kasir", "/bisnis/kasir"], ["Pesanan", "/bisnis/pesanan"]] },
  "/bisnis/kasir": { text: "Catat penjualan, stok dan uangnya ikut tercatat.", quick: [["Buka kasir", "/bisnis/kasir"], ["Pesanan", "/bisnis/pesanan"]] },
  "/bisnis/stok": { text: "Barang yang mulai menipis.", quick: [["Atur stok", "/bisnis/stok"], ["Produk", "/bisnis/produk"]] },
  "/bisnis/laporan": { text: "Penjualan dan laba usaha Anda.", quick: [["Lihat laporan", "/bisnis/laporan"]] },
  "/keuangan/hpp": { text: "Hitung modal per produk, lalu tentukan harga jualnya.", quick: [["Hitung HPP", "/keuangan/hpp"]] },
  "/keuangan/tagihan": { text: "Yang jatuh tempo 7 hari ke depan.", quick: [["Bayar atau catat", "/keuangan/tagihan"]] },
  "/keuangan/kekayaan": { text: "Semua yang Anda punya dikurangi utang.", quick: [["Lihat kekayaan", "/keuangan/kekayaan"]] },
  "/tim": { text: "Aktivitas dan tugas yang sedang berjalan.", quick: [["Semua aktivitas", "/tim"], ["Linimasa", "/tim/linimasa"]] },
  "/tim/acara": { text: "Acara 7 hari ke depan.", quick: [["Buka kalender", "/tim/acara"]] },
  "/tantangan": { text: "Kebiasaan besar, sedikit setiap hari.", quick: [["Buka Mode Fokus", "/tantangan"]] },
  "/fokus": { text: "Kerja 25 menit, istirahat 5 menit, ditemani musik.", quick: [["Mulai pomodoro", "/fokus"]] },
  "/pengingat": { text: "Yang perlu diurus dalam waktu dekat.", quick: [["Semua pengingat", "/pengingat"]] },
  "/my-life": { text: "Gambaran 8 sisi hidup Anda.", quick: [["Buka My Life", "/my-life"], ["Isi Life Balance", "/wheel-of-life"]] },
  "/asisten": { text: "Cerita saja, AI yang menyusun catatannya.", quick: [["Tanya asisten", "/asisten"], ["Cerita hari ini", "/asisten?mode=jurnal"]] },
  "/diary": { text: "Tulis yang sedang dirasakan. Hanya Anda yang bisa membaca.", quick: [["Tulis diary", "/diary"]] },
  "/kebiasaan": { text: "Baca lagi hal-hal yang pernah Anda syukuri.", quick: [["Catatan syukur", "/kebiasaan"]] },
  "/evaluasi#mingguan": { text: "Lihat kembali minggu ini, lalu pilih satu fokus.", quick: [["Buka evaluasi", "/evaluasi#mingguan"]] },
  "/income": { text: "Dari mana saja uang Anda bisa datang.", quick: [["Buka Peta Income", "/income"]] },
  "/target": { text: "Progres target, naik sendiri dari catatan Anda.", quick: [["Atur target", "/target"]] },
  "/potensi": { text: "Semua hasil tes Anda.", quick: [["Arti gabungannya", "/siapa-saya"], ["Potensi saya", "/potensi"]] },
  "/gaya-diri": { text: "Cara Anda menghadapi orang lain.", quick: [["Lihat People Style", "/gaya-diri"]] },
  "/jalur-rezeki": { text: "Bakat bawaan Anda dan langkah kecilnya.", quick: [["Lihat Talent Type", "/jalur-rezeki"]] },
  "/posisi": { text: "Lihat tahap Anda dan langkah berikutnya.", quick: [["Growth Stage", "/posisi"]] },
  "/journey": { text: "Langkah awal yang belum diisi.", quick: [["Lanjutkan", "/journey"]] },
  "/profile/cv": { text: "CV yang selalu siap dikirim.", quick: [["Buka CV", "/profile/cv"]] },
  "/learn": { text: "Lanjutkan pelajaran terakhir.", quick: [["Semua kelas", "/learn"]] },
  "/artikel": { text: "Bacaan singkat untuk hidup dan usaha.", quick: [["Baca artikel", "/artikel"]] },
  "/mentoring": { text: "Ngobrol 1 lawan 1 dengan mentor.", quick: [["Lihat jadwal", "/mentoring"]] },
  "/event": { text: "Event EClub terdekat.", quick: [["Semua event", "/event"]] },
  "/komunitas": { text: "Obrolan terbaru sesama member.", quick: [["Tulis cerita", "/komunitas"]] },
  "/sertifikat": { text: "Sertifikat dari kelas yang selesai.", quick: [["Lihat sertifikat", "/sertifikat"]] },
  "/kartu": { text: "Kartu member Anda.", quick: [["Tunjukkan kartu", "/kartu"]] },
  "/affiliate": { text: "Ajak teman dan lihat komisi Anda.", quick: [["Lihat komisi", "/affiliate"]] },
  "/backup": { text: "Simpan salinan data Anda.", quick: [["Backup sekarang", "/backup"]] },
};

/** Bukan tombol fitur, atau namanya lebih jelas dengan sebutan lain. Terbuka untuk semua paket. */
const EXTRA: TodayMenuItem[] = [
  { icon: "📊", label: "Pekan ini", href: PEKAN },
  { icon: "🧬", label: "Hasil tes", href: TES },
];
const START = { full: [PEKAN, "/keuangan", "/tim", "/amalan", "/bisnis", TES], lite: [PEKAN, "/keuangan", "/tim", "/amalan", TES] };
export const isCardHref = (x: unknown): x is string => typeof x === "string" && Object.hasOwn(MINI, x);

/** Kartu yang boleh dipilih, susunan awal, dan yang tampil. Tanpa Plus susunannya tetap. */
export function cardsFor(v: TodayMenuView & { edit: boolean }, saved: unknown): { all: MiniCard[]; start: string[]; picked: string[] } {
  const all = [...EXTRA, ...menuFor(v, null).all.filter((i) => isCardHref(i.href) && !EXTRA.some((e) => e.href === i.href))].map((i) => ({ ...i, ...MINI[i.href], live: isLive(i.href) }));
  const known = new Set(all.map((i) => i.href));
  const start = START[v.lite ? "lite" : "full"].filter((h) => known.has(h));
  const mine = v.edit && Array.isArray(saved) ? [...new Set(saved.filter((x): x is string => typeof x === "string" && known.has(x)))].slice(0, MAX_CARDS) : [];
  return { all, start, picked: mine.length ? mine : start };
}
