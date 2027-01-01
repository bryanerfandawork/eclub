/**
 * Tombol fitur di Hari ini: 7 tombol + Menu (Ridha, 27 Des 2026). Member memilih sendiri 7 tombolnya.
 * Pilihan disimpan di user_metadata.today_menu (daftar href), jadi ikut di semua HP tanpa SQL.
 * Data itu bisa diubah pemiliknya, jadi selalu disaring lewat `menuFor()`; bukan untuk hak akses.
 */
export type TodayMenuItem = { icon: string; label: string; href: string };
export type TodayMenuView = { lite: boolean; simple: boolean; quran: boolean; ai: boolean; member: boolean };

export const TODAY_MENU_SIZE = 7;

type View = "full" | "lite" | "simple";
const ALL: [icon: string, label: string, href: string, views: View[]][] = [
  ["🏪", "Bisnis", "/bisnis", ["full"]],
  ["🧾", "Kasir", "/bisnis/kasir", ["full"]],
  ["📦", "Stok", "/bisnis/stok", ["full"]],
  ["📊", "Laporan", "/bisnis/laporan", ["full"]],
  ["🧮", "HPP", "/keuangan/hpp", ["full"]],
  ["💰", "Keuangan", "/keuangan", ["full", "lite"]],
  ["💳", "Tagihan", "/keuangan/tagihan", ["full"]],
  ["🏦", "Kekayaan", "/keuangan/kekayaan", ["full"]],
  ["📁", "Aktivitas", "/tim", ["full", "lite", "simple"]],
  ["🗓️", "Acara", "/tim/acara", ["full", "simple"]],
  ["🔥", "Tantangan", "/tantangan", ["full", "lite", "simple"]],
  ["🍅", "Pomodoro", "/fokus", ["full", "lite", "simple"]],
  ["🔔", "Pengingat", "/pengingat", ["full", "lite", "simple"]],
  ["✨", "Mimpi", "/goals", ["full", "lite"]],
  ["☀️", "Panduan", "/panduan-hari", ["full", "lite", "simple"]],
  ["❤️", "My Life", "/my-life", ["full"]],
  ["🤲", "Ikhtiar", "/amalan", ["full", "lite", "simple"]],
  ["📖", "Al-Qur'an", "/amalan?tab=quran", ["full", "lite", "simple"]],
  ["🤖", "Asisten", "/asisten", ["full"]],
  ["📔", "Diary", "/diary", ["full", "lite"]],
  ["🙏", "Syukur", "/kebiasaan", ["full"]],
  ["🏆", "Evaluasi", "/evaluasi#mingguan", ["full", "lite"]],
  ["📈", "Income", "/income", ["full", "lite"]],
  ["🎯", "Target", "/target", ["full", "lite"]],
  ["💡", "Potensi", "/potensi", ["full"]],
  ["🧭", "Growth Compass", "/siapa-saya", ["full", "lite"]],
  ["💺", "People Style", "/gaya-diri", ["full"]],
  ["🌟", "Talent Type", "/jalur-rezeki", ["full", "lite"]],
  ["📍", "Growth Stage", "/posisi", ["full", "lite"]],
  ["🌱", "Langkah", "/journey", ["full", "lite", "simple"]],
  ["📄", "CV", "/profile/cv", ["full"]],
  ["🎮", "Taman", "/dashboard", ["full", "lite", "simple"]],
  ["🎓", "Belajar", "/learn", ["full", "lite", "simple"]],
  ["📰", "Artikel", "/artikel", ["full"]],
  ["🧑‍🏫", "Mentoring", "/mentoring", ["full"]],
  ["🎟️", "Event", "/event", ["full"]],
  ["💬", "Komunitas", "/komunitas", ["full", "lite"]],
  ["🏅", "Sertifikat", "/sertifikat", ["full"]],
  ["🪪", "Kartu", "/kartu", ["full", "simple"]],
  ["🎁", "Komisi", "/affiliate", ["full"]],
  ["☁️", "Backup", "/backup", ["full", "simple"]],
  ["⭐", "Fitur Plus", "/fitur-plus", ["lite"]],
  ["👤", "Profil", "/profile", ["full", "lite", "simple"]],
];

/** Susunan awal, sama seperti sebelum v0.68.0. Al-Qur'an hanya untuk yang memakainya. */
const START: Record<View, string[]> = {
  full: ["/bisnis", "/keuangan", "/tim", "/goals", "/profile/cv", "/tim/acara", "/evaluasi#mingguan"],
  // Taman dan Belajar sudah ada di tombol bawah (1 Jan 2027), jadi tidak diulang di sini.
  lite: ["/goals", "/keuangan", "/posisi", "/tantangan", "/journey", "/diary", "/fitur-plus"],
  simple: ["/tim", "/tim/acara", "/journey", "/dashboard", "/learn", "/profile", "/tantangan"],
};

/** Semua tombol yang boleh dipilih, susunan awal, dan 7 tombol yang tampil untuk member ini. */
export function menuFor(v: TodayMenuView, saved: unknown): { all: TodayMenuItem[]; start: string[]; picked: string[] } {
  const view: View = v.lite ? "lite" : v.simple ? "simple" : "full";
  const all = ALL.filter(([, , href, views]) => views.includes(view) && (v.quran || href !== "/amalan?tab=quran") && (v.ai || href !== "/asisten") && (v.member || view !== "lite" || href !== "/tim")).map(([icon, label, href]) => ({ icon, label, href }));
  const known = new Set(all.map((i) => i.href));
  const start = [...START[view]];
  if (v.quran) {
    start.splice(start.indexOf(view === "full" ? "/evaluasi#mingguan" : view === "lite" ? "/journey" : "/tantangan"), 1);
    start.splice(view === "simple" ? 1 : 3, 0, "/amalan?tab=quran");
  }
  const mine = Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string" && known.has(x)) : [];
  // Tombol yang tidak lagi tersedia (misalnya paket turun) diganti dari susunan awal, supaya tetap 7.
  const picked = [...new Set([...mine, ...start])].slice(0, TODAY_MENU_SIZE);
  return { all, start, picked };
}

export const isTodayMenuHref = (x: unknown): x is string => typeof x === "string" && ALL.some(([, , href]) => href === x);
