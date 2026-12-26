import { clock, prayerTimes, zoneName, type Place, type PrayerKey } from "./prayer";

/**
 * Tantangan dengan Mode Fokus (Ridha, 22 Des 2026, SQL 116). Murni perhitungan & isi pilihan, aman di server maupun klien.
 *
 * Aturan:
 *  - Beberapa tantangan boleh berjalan bersamaan, masing-masing dengan lama sendiri. Yang selesai dirayakan, yang lain lanjut.
 *  - Hitungan = jumlah hari terisi. Bolong tidak mengulang dari nol; hari penggantinya otomatis ada di akhir.
 *    Dasar: Lally dkk. 2010 (UCL, 96 orang): rata-rata 66 hari (18–254) sampai terasa otomatis, dan melewatkan satu
 *    kesempatan tidak berarti bagi terbentuknya kebiasaan. Yang sangat tidak teratur memang sulit berhasil,
 *    jadi 2 hari bolong berturut-turut = ajakan lembut, 3 hari = tawaran versi lebih ringan / jeda / mulai lagi.
 *  - Ibadah wajib tidak pernah disebut "libur" dan tidak ditawari versi yang dikurangi.
 *  - Hanya ada satu jenis Tantangan. Dana, tanggal, dan langkah sebuah mimpi ada di halaman Mimpi (lib/dream-pace.ts).
 */

export type ChallengeCat = "ibadah" | "kesehatan" | "keuangan" | "belajar" | "keluarga" | "pekerjaan" | "lainnya";
export const CATS: Record<ChallengeCat, { label: string; emoji: string }> = {
  ibadah: { label: "Ibadah", emoji: "🤲" },
  kesehatan: { label: "Kesehatan", emoji: "💪" },
  keuangan: { label: "Keuangan", emoji: "💰" },
  belajar: { label: "Belajar", emoji: "📚" },
  keluarga: { label: "Keluarga", emoji: "🏡" },
  pekerjaan: { label: "Pekerjaan", emoji: "💼" },
  lainnya: { label: "Lainnya", emoji: "🌱" },
};
export const CAT_KEYS = Object.keys(CATS) as ChallengeCat[];

export type Faith = "islam" | "kristen" | "hindu" | "buddha" | "konghucu";
export const FAITHS: Record<Faith, string> = { islam: "Islam", kristen: "Kristen & Katolik", hindu: "Hindu", buddha: "Buddha", konghucu: "Konghucu" };

export type ChallengeKind = "check" | "number" | "slots";
/** h = jam mulai ditampilkan di layar fokus (jam HP, boleh pecahan: 15.12 = pukul 15.07). at = jam pastinya untuk waktu sholat ("15.07"). */
export type Slot = { k: string; t: string; h: number; at?: string };

/** Sambungan ke fitur yang sudah ada, supaya tidak mengisi dua kali. */
export type ChallengeLink = "uang" | "tasbih" | "belajar" | "tim" | "pelanggan" | "promosi" | "quran";

export type Template = {
  key: string;
  emoji: string;
  title: string;
  cat: ChallengeCat;
  faith?: Faith;
  kind: ChallengeKind;
  unit?: string;
  target?: number;
  slots?: Slot[];
  /** Muncul di layar fokus mulai jam ini. Kosong = kapan saja. */
  at?: number;
  /** 0 = Senin ... 6 = Minggu. Kosong = setiap hari. */
  weekdays?: number[];
  /** Saran lama (hari) + alasannya. */
  rec: number;
  why: string;
  warn?: string;
  /** Ibadah wajib: tidak ada tawaran "versi lebih ringan". */
  wajib?: boolean;
  link?: ChallengeLink;
  /** Saran jam pengingat bila berbeda dari jam mengisinya. */
  remindAt?: string;
  /** Tetap diingatkan walau hari itu sudah diisi (yang diisi pagi hari untuk malam sebelumnya). */
  remindAlways?: boolean;
};

const SHOLAT: Slot[] = [
  { k: "subuh", t: "Subuh", h: 4 },
  { k: "dzuhur", t: "Dzuhur", h: 12 },
  { k: "ashar", t: "Ashar", h: 15 },
  { k: "maghrib", t: "Maghrib", h: 18 },
  { k: "isya", t: "Isya", h: 19 },
];
const PAGI_MALAM: Slot[] = [
  { k: "pagi", t: "Pagi", h: 4 },
  { k: "malam", t: "Malam", h: 18 },
];
const HABIT = "Rata-rata orang butuh sekitar 66 hari sampai terasa otomatis.";
const PERTAMA = "40 hari cukup panjang untuk terasa hasilnya, tapi masih terbayang ujungnya.";

export const FASTING_WARN =
  "Jangan mulai tanpa bertanya ke dokter bila kamu berusia di bawah 18 tahun, hamil atau menyusui, punya diabetes, sakit ginjal, maag, pernah mengalami gangguan makan, atau sedang minum obat rutin. Hentikan bila pusing atau lemas.";

export const TEMPLATES: Template[] = [
  // Ibadah
  { key: "sholat5", emoji: "🕌", title: "Sholat 5 waktu tepat waktu", cat: "ibadah", faith: "islam", kind: "slots", slots: SHOLAT, rec: 40, why: PERTAMA, wajib: true },
  { key: "jamaah", emoji: "🧎", title: "Sholat 5 waktu berjamaah", cat: "ibadah", faith: "islam", kind: "slots", slots: SHOLAT, rec: 40, why: PERTAMA, wajib: true },
  { key: "sedekah_subuh", emoji: "🌅", title: "Sedekah Subuh", cat: "ibadah", faith: "islam", kind: "number", unit: "Rp", target: 2000, at: 4, rec: 40, why: "Nominal kecil yang rutin lebih mudah dijaga. " + PERTAMA, link: "uang" },
  { key: "dzikir", emoji: "📿", title: "Dzikir harian", cat: "ibadah", faith: "islam", kind: "number", unit: "kali", target: 100, rec: 40, why: PERTAMA, link: "tasbih" },
  { key: "tilawah", emoji: "📖", title: "Tilawah Al-Qur'an", cat: "ibadah", faith: "islam", kind: "number", unit: "halaman", target: 2, rec: 66, why: HABIT, link: "quran" },
  { key: "dhuha", emoji: "🌤️", title: "Sholat Dhuha", cat: "ibadah", faith: "islam", kind: "check", at: 7, rec: 40, why: PERTAMA },
  { key: "tahajud", emoji: "🌙", title: "Sholat Tahajud", cat: "ibadah", faith: "islam", kind: "check", remindAt: "03:00", rec: 21, why: "Bangun malam itu berat. Mulai 21 hari dulu, lalu lanjutkan." },
  { key: "puasa_sunnah", emoji: "🥣", title: "Puasa Senin & Kamis", cat: "ibadah", faith: "islam", kind: "check", weekdays: [0, 3], at: 18, remindAt: "03:30", rec: 90, why: "Hanya 2 hari sepekan, jadi 3 bulan memberi sekitar 26 kali puasa." },
  { key: "saat_teduh", emoji: "🕊️", title: "Saat teduh", cat: "ibadah", faith: "kristen", kind: "check", at: 4, rec: 40, why: PERTAMA },
  { key: "alkitab", emoji: "✝️", title: "Baca Alkitab", cat: "ibadah", faith: "kristen", kind: "number", unit: "pasal", target: 1, rec: 66, why: HABIT },
  { key: "doa_pm", emoji: "🙏", title: "Doa pagi & malam", cat: "ibadah", faith: "kristen", kind: "slots", slots: PAGI_MALAM, rec: 40, why: PERTAMA },
  { key: "rosario", emoji: "🌹", title: "Doa Rosario", cat: "ibadah", faith: "kristen", kind: "check", rec: 30, why: "Sebulan penuh, seperti bulan Rosario." },
  { key: "tri_sandhya", emoji: "🪷", title: "Tri Sandhya", cat: "ibadah", faith: "hindu", kind: "slots", slots: [{ k: "pagi", t: "Pagi", h: 5 }, { k: "siang", t: "Siang", h: 12 }, { k: "sore", t: "Sore", h: 17 }], rec: 40, why: PERTAMA, wajib: true },
  { key: "dana_punia", emoji: "🌾", title: "Dana punia", cat: "ibadah", faith: "hindu", kind: "number", unit: "Rp", target: 2000, rec: 40, why: "Nominal kecil yang rutin lebih mudah dijaga.", link: "uang" },
  { key: "meditasi", emoji: "🧘", title: "Meditasi", cat: "ibadah", faith: "buddha", kind: "number", unit: "menit", target: 10, rec: 66, why: HABIT },
  { key: "paritta", emoji: "🪔", title: "Baca paritta", cat: "ibadah", faith: "buddha", kind: "slots", slots: PAGI_MALAM, rec: 40, why: PERTAMA },
  { key: "berdana", emoji: "🤲", title: "Berdana", cat: "ibadah", faith: "buddha", kind: "number", unit: "Rp", target: 2000, rec: 40, why: "Nominal kecil yang rutin lebih mudah dijaga.", link: "uang" },
  { key: "sembahyang", emoji: "🏮", title: "Sembahyang pagi & malam", cat: "ibadah", faith: "konghucu", kind: "slots", slots: PAGI_MALAM, rec: 40, why: PERTAMA },
  { key: "kebajikan", emoji: "💛", title: "Satu kebajikan sehari", cat: "ibadah", faith: "konghucu", kind: "check", rec: 40, why: PERTAMA },
  // Kesehatan
  { key: "jalan", emoji: "🚶", title: "Jalan kaki", cat: "kesehatan", kind: "number", unit: "menit", target: 30, rec: 66, why: HABIT },
  { key: "lari", emoji: "🏃", title: "Lari", cat: "kesehatan", kind: "number", unit: "km", target: 2, weekdays: [0, 2, 5], rec: 60, why: "3 kali sepekan selama 2 bulan, ada jeda supaya badan pulih." },
  { key: "makan_sehat", emoji: "🥗", title: "Diet makan lebih sehat", cat: "kesehatan", kind: "check", rec: 90, why: "Perubahan badan butuh waktu. 3 bulan dulu, bisa ditambah jadi 6 bulan." },
  { key: "ocd", emoji: "⏱️", title: "Diet OCD (jam makan 8 jam)", cat: "kesehatan", kind: "check", at: 18, rec: 30, why: "Coba sebulan dulu, lalu nilai apakah badanmu cocok.", warn: FASTING_WARN },
  { key: "air", emoji: "💧", title: "Minum air putih", cat: "kesehatan", kind: "number", unit: "gelas", target: 8, rec: 30, why: "Kebiasaan ringan, sebulan biasanya sudah mulai lekat." },
  { key: "tidur", emoji: "😴", title: "Tidur sebelum jam 22.00", cat: "kesehatan", kind: "check", at: 4, remindAt: "21:30", remindAlways: true, rec: 40, why: PERTAMA + " Diisi pagi hari untuk tidur semalam." },
  { key: "tanpa_rokok", emoji: "🚭", title: "Tanpa rokok", cat: "kesehatan", kind: "check", at: 18, rec: 90, why: "Minggu-minggu awal paling berat. 3 bulan memberi waktu melewatinya." },
  { key: "olahraga", emoji: "🤸", title: "Olahraga ringan", cat: "kesehatan", kind: "number", unit: "menit", target: 15, rec: 66, why: HABIT },
  // Keuangan
  { key: "nabung", emoji: "🐷", title: "Nabung setiap hari", cat: "keuangan", kind: "number", unit: "Rp", target: 10000, rec: 90, why: "3 bulan cukup untuk melihat tabungan yang berarti.", link: "uang" },
  { key: "catat_uang", emoji: "🧾", title: "Catat semua pengeluaran", cat: "keuangan", kind: "check", at: 17, rec: 30, why: "Sebulan penuh supaya terlihat ke mana uang pergi.", link: "uang" },
  { key: "tanpa_jajan", emoji: "🧋", title: "Tanpa jajan di luar", cat: "keuangan", kind: "check", at: 17, rec: 21, why: "21 hari cukup untuk melihat berapa yang bisa dihemat." },
  // Belajar
  { key: "baca", emoji: "📗", title: "Baca buku", cat: "belajar", kind: "number", unit: "halaman", target: 10, rec: 66, why: HABIT },
  { key: "kelas", emoji: "🎓", title: "Belajar 15 menit", cat: "belajar", kind: "check", rec: 30, why: "Sebulan cukup untuk menuntaskan satu topik.", link: "belajar" },
  { key: "bahasa", emoji: "🗣️", title: "Latihan bahasa asing", cat: "belajar", kind: "number", unit: "menit", target: 15, rec: 90, why: "Bahasa butuh pengulangan. 3 bulan mulai terasa bedanya." },
  // Keluarga
  { key: "orang_tua", emoji: "📞", title: "Kabari orang tua", cat: "keluarga", kind: "check", rec: 40, why: PERTAMA },
  { key: "makan_bareng", emoji: "🍽️", title: "Makan bersama tanpa HP", cat: "keluarga", kind: "check", at: 17, rec: 30, why: "Sebulan dulu, ajak seisi rumah." },
  { key: "main_anak", emoji: "🧸", title: "Main bareng anak", cat: "keluarga", kind: "number", unit: "menit", target: 15, rec: 66, why: HABIT },
  // Pekerjaan
  { key: "follow_up", emoji: "📲", title: "Hubungi calon pelanggan", cat: "pekerjaan", kind: "number", unit: "orang", target: 5, weekdays: [0, 1, 2, 3, 4], rec: 30, why: "Sebulan di hari kerja cukup untuk melihat hasilnya.", link: "pelanggan" },
  { key: "promosi", emoji: "📣", title: "Posting promosi", cat: "pekerjaan", kind: "number", unit: "posting", target: 1, rec: 30, why: "Sebulan rutin supaya pelanggan mulai ingat.", link: "promosi" },
  { key: "tugas_utama", emoji: "🥇", title: "Tugas terpenting selesai dulu", cat: "pekerjaan", kind: "check", weekdays: [0, 1, 2, 3, 4], rec: 66, why: HABIT, link: "tim" },
  // Lainnya
  { key: "bangun_pagi", emoji: "⏰", title: "Bangun lebih pagi", cat: "lainnya", kind: "check", at: 4, rec: 40, why: PERTAMA },
  { key: "medsos", emoji: "📵", title: "Medsos maksimal 1 jam", cat: "lainnya", kind: "check", at: 18, rec: 21, why: "21 hari cukup untuk merasakan waktu yang kembali." },
  { key: "rapikan", emoji: "🧹", title: "Rapikan rumah 10 menit", cat: "lainnya", kind: "check", rec: 30, why: "Kebiasaan ringan, sebulan sudah terasa bedanya." },
];
export const templateOf = (key: string | null | undefined) => TEMPLATES.find((t) => t.key === key) ?? null;

/** Pilihan lama. 1 bulan = 30 hari, 1 tahun = 365 hari. */
export const DURATIONS = [7, 21, 40, 66, 90, 180, 365];
export const UNITS = { hari: 1, bulan: 30, tahun: 365 } as const;
export type DurUnit = keyof typeof UNITS;
export const MAX_DAYS = 1825;

export function durLabel(days: number) {
  if (days >= 365 && days % 365 === 0) return `${days / 365} tahun`;
  if (days >= 60 && days % 30 === 0) return `${days / 30} bulan`;
  return `${days} hari`;
}

export const AT_OPTIONS: { v: number | null; label: string }[] = [
  { v: null, label: "Kapan saja" },
  { v: 4, label: "Pagi" },
  { v: 11, label: "Siang" },
  { v: 15, label: "Sore" },
  { v: 18, label: "Malam" },
];
export const DAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export const FEELS = ["😣", "😕", "🙂", "😊", "🤩"];

export type DayLog = { done: boolean; value: number | null; slots: string[]; feel: number | null; note: string | null };
export type Challenge = {
  id: string;
  tpl: string | null;
  title: string;
  emoji: string;
  category: ChallengeCat;
  kind: ChallengeKind;
  unit: string | null;
  target: number | null;
  slots: Slot[];
  weekdays: number[] | null;
  at_hour: number | null;
  goal_days: number;
  start_date: string;
  resumed_on: string;
  dream_id: string | null;
  dream: string | null;
  habit_id: string | null;
  promise: string | null;
  feel_before: number | null;
  /** Pengingat (SQL 117). Kosong = belum pernah diatur. */
  remind?: Remind | null;
  status: "active" | "paused" | "done" | "stopped";
  finished_at: string | null;
  celebrated_at: string | null;
  done_count: number;
  last_done: string | null;
  /** Hari ini & kemarin saja. */
  logs: Record<string, DayLog>;
};

type HabitRef = { id: string; from_challenge?: boolean };
type LiveRef = { habit_id: string | null; status: string };

/**
 * Kebiasaan tetap = yang tidak sedang ditampilkan sebagai Tantangan, supaya satu hal tidak muncul dua kali.
 *  - Sedang dijalani sebagai tantangan: tampil di kartu Tantangan saja.
 *  - Baris khusus tantangan yang dijeda: tetap milik tantangannya.
 *  - Tantangan ibadah yang sudah selesai tetap bertanda from_challenge (supaya tidak masuk momen otomatis Linimasa), tapi sudah jadi kebiasaan tetap.
 * `live` = tantangan yang berjalan, dijeda, atau selesai tapi belum dirayakan.
 */
export function steadyHabits<T extends HabitRef>(habits: T[], live: LiveRef[]): T[] {
  const by = new Map(live.map((c) => [c.habit_id, c.status]));
  return habits.filter((h) => {
    const s = by.get(h.id);
    return !s || (s === "paused" && !h.from_challenge);
  });
}

/** Yang dihitung di batas paket Kebiasaan: semua kecuali baris khusus tantangan yang belum ditutup. */
export const countedHabits = <T extends HabitRef>(habits: T[], live: LiveRef[]) => habits.filter((h) => !h.from_challenge || !live.some((c) => c.habit_id === h.id));

/** Kategori yang paling pas untuk sebuah mimpi, dipakai saat memilih usaha hariannya. */
export function catOfDream(d: { category: string; target_amount?: number | null }): ChallengeCat {
  const m: Record<string, ChallengeCat> = { Karier: "pekerjaan", Bisnis: "pekerjaan", Keuangan: "keuangan", Keluarga: "keluarga", Pendidikan: "belajar", Kesehatan: "kesehatan", Spiritual: "ibadah", Perjalanan: "keuangan" };
  return m[d.category] ?? (Number(d.target_amount) > 0 ? "keuangan" : "lainnya");
}

export const EMPTY_LOG: DayLog = { done: false, value: null, slots: [], feel: null, note: null };

export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const wd = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Hari itu ada jadwalnya? (semua hari bila weekdays kosong) */
export const scheduled = (c: { weekdays: number[] | null }, day: string) => !c.weekdays?.length || c.weekdays.includes(wd(day));

/** Jumlah hari berjadwal dalam rentang [from, from + days). Paling sedikit 1. */
export function goalFrom(days: number, weekdays: number[] | null, from: string) {
  if (!weekdays?.length || weekdays.length === 7) return days;
  let n = Math.floor(days / 7) * weekdays.length;
  for (let i = Math.floor(days / 7) * 7; i < days; i++) if (weekdays.includes(wd(addDays(from, i)))) n++;
  return Math.max(1, n);
}

/** Tanggal hari berjadwal ke-n mulai `from` (termasuk `from`). */
export function dateOfNth(c: { weekdays: number[] | null }, from: string, n: number) {
  if (n <= 0) return from;
  const per = c.weekdays?.length && c.weekdays.length < 7 ? c.weekdays.length : 7;
  // Lompat pekan penuh dulu, sisanya satu per satu.
  const weeks = Math.floor((n - 1) / per);
  let day = addDays(from, weeks * 7);
  let left = n - weeks * per;
  for (let i = 0; i < 14; i++) {
    if (scheduled(c, day) && --left === 0) return day;
    day = addDays(day, 1);
  }
  return day;
}

export function progressOf(c: Challenge, today: string) {
  const log = c.logs[today] ?? EMPTY_LOG;
  const left = Math.max(0, c.goal_days - c.done_count);
  // Hari yang sedang dijalani: yang sudah terisi + 1 (atau hari ini bila sudah terisi).
  const dayNo = Math.min(c.goal_days, Math.max(1, c.done_count + (log.done ? 0 : 1)));
  return {
    log,
    left,
    dayNo,
    pct: Math.min(100, Math.round((c.done_count / c.goal_days) * 100)),
    end: left ? dateOfNth(c, log.done ? addDays(today, 1) : today, left) : today,
  };
}

/** Hari berjadwal berturut-turut yang terlewat sebelum hari ini (dihitung sejak terakhir terisi / mulai / dilanjutkan). */
export function missedRun(c: Challenge, today: string) {
  if (c.status !== "active" || (c.logs[today]?.done ?? false)) return 0;
  const afterDone = c.last_done && c.last_done < today ? addDays(c.last_done, 1) : c.start_date;
  const from = afterDone > c.resumed_on ? afterDone : c.resumed_on;
  const n = Math.max(0, diff(from, today));
  if (n > 60) return 60;
  let miss = 0;
  for (let i = 0; i < n; i++) if (scheduled(c, addDays(from, i))) miss++;
  return miss;
}

/** Bagian yang perlu dilakukan SEKARANG (jam HP). kosong = tidak ada yang perlu diisi saat ini. */
export function dueNow(c: Challenge, today: string, hour: number): { slots: Slot[] } | null {
  if (c.status !== "active" || !scheduled(c, today) || c.start_date > today) return null;
  const log = c.logs[today] ?? EMPTY_LOG;
  if (log.done) return null;
  if (c.kind === "slots") {
    const slots = c.slots.filter((s) => s.h <= hour && !log.slots.includes(s.k));
    return slots.length ? { slots } : null;
  }
  return c.at_hour === null || c.at_hour <= hour ? { slots: [] } : null;
}

/** Yang berikutnya hari ini (belum waktunya), untuk "Berikutnya: Ashar". */
export function nextLater(c: Challenge, today: string, hour: number): { label: string; hour: number } | null {
  if (c.status !== "active" || !scheduled(c, today)) return null;
  const log = c.logs[today] ?? EMPTY_LOG;
  if (log.done) return null;
  if (c.kind === "slots") {
    const s = c.slots.filter((x) => x.h > hour && !log.slots.includes(x.k)).sort((a, b) => a.h - b.h)[0];
    return s ? { label: `${s.t}${s.at ? ` ${s.at}` : ""} · ${c.title}`, hour: s.h } : null;
  }
  return c.at_hour !== null && c.at_hour > hour ? { label: c.title, hour: c.at_hour } : null;
}

export type FocusState = {
  /** Yang perlu diisi sekarang. */
  due: Challenge[];
  /** Jadwal hari ini (semua waktu). */
  todays: Challenge[];
  doneToday: number;
  /** Selesai penuh, menunggu dirayakan. */
  finished: Challenge[];
  next: { label: string; hour: number } | null;
};

export function focusOf(items: Challenge[], today: string, hour: number): FocusState {
  const todays = items.filter((c) => (c.status === "active" && scheduled(c, today)) || (c.status === "done" && c.logs[today]?.done));
  return {
    due: items.filter((c) => dueNow(c, today, hour)),
    todays,
    doneToday: todays.filter((c) => c.logs[today]?.done).length,
    finished: items.filter((c) => c.status === "done" && !c.celebrated_at),
    next: items.map((c) => nextLater(c, today, hour)).filter((x) => x !== null).sort((a, b) => a.hour - b.hour)[0] ?? null,
  };
}

/** Sudah cukup untuk dihitung satu hari? Dihitung lagi di server. */
export function isDone(c: Pick<Challenge, "kind" | "target" | "slots">, l: { done: boolean; value: number | null; slots: string[] }) {
  if (c.kind === "number") return (l.value ?? 0) >= (c.target ?? 1);
  if (c.kind === "slots") return c.slots.every((s) => l.slots.includes(s.k));
  return l.done;
}

/** "20 Juni 2027" (dengan tahun, karena tantangan bisa panjang). */
export const dateLong = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export const fmtVal = (n: number, unit: string | null) => (unit === "Rp" ? `Rp${n.toLocaleString("id-ID")}` : `${n.toLocaleString("id-ID")}${unit ? ` ${unit}` : ""}`);

/** Lama berikutnya setelah selesai: 40 → 66 (rata-rata studi), lalu 90, 180, 365. */
export const nextGoal = (days: number) => DURATIONS.find((d) => d > days) ?? Math.min(MAX_DAYS, days + 365);

/** Ringkas satu tantangan: "100 kali · setiap hari". */
export function describe(c: { kind: ChallengeKind; target?: number | null; unit?: string | null; slots?: Slot[] | null; weekdays?: number[] | null }) {
  const what = c.kind === "number" ? fmtVal(c.target ?? 1, c.unit ?? null) : c.kind === "slots" ? (c.slots ?? []).map((s) => s.t).join(", ") : "Cukup dicentang";
  const when = c.weekdays?.length && c.weekdays.length < 7 ? [...c.weekdays].sort((a, b) => a - b).map((d) => DAY_SHORT[d]).join(", ") : "setiap hari";
  return `${what} · ${when}`;
}

/** Jam HP sekarang dengan menit sebagai pecahan (15.5 = 15.30), supaya pas dengan waktu sholat. */
export const hourNow = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
};

// ---------------------------------------------------------------------------
// Pengingat (tahap 2, SQL 117)
// ---------------------------------------------------------------------------

/**
 * times = jam pengingat "HH:MM" untuk tantangan centang/angka. before = berapa menit sebelum waktu sholat (0 = saat masuk waktu).
 * Tantangan "beberapa waktu" memakai jam waktunya sendiri, jadi tidak perlu diisi.
 */
export type Remind = { on?: boolean; times?: string[]; before?: number };
export const BEFORE = [0, 5, 10, 15];
/** Pengingat hanya antara jam 03.00 dan 22.30. */
export const REMIND_MIN = "03:00";
export const REMIND_MAX = "22:30";
export const isTime = (t: unknown): t is string => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) && t >= REMIND_MIN && t <= REMIND_MAX;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Tantangan sholat 5 waktu: jamnya mengikuti waktu sholat di lokasi anggota. */
export const isPrayer = (c: { tpl: string | null }) => c.tpl === "sholat5" || c.tpl === "jamaah";

/** Saran jam pengingat pertama. */
export function defaultTime(c: { tpl: string | null; at_hour: number | null }) {
  const own = templateOf(c.tpl)?.remindAt;
  if (own) return own;
  if (c.at_hour === null) return "08:00";
  // Malam: 18.30, supaya tidak bersamaan dengan pengingat malam EClub jam 19.00.
  const h = Math.min(21, Math.max(4, c.at_hour));
  return `${String(h).padStart(2, "0")}:30`;
}

/** Waktu sholat tantangan ini memakai jam pasti di lokasi anggota (data tersimpan tetap memakai jam kira-kira). */
export function withPrayer<T extends { tpl: string | null; slots: Slot[] }>(c: T, day: string, place: Place | null): T {
  if (!place || !isPrayer(c)) return c;
  const t = prayerTimes(day, place);
  if (!t) return c;
  return { ...c, slots: c.slots.map((s) => { const m = t[s.k as PrayerKey]; return m === undefined ? s : { ...s, h: m / 60, at: clock(m) }; }) };
}

export type RemindAt = { /** Kunci sekali kirim per hari. */ k: string; /** Menit sejak tengah malam waktu setempat. */ min: number; slot?: string; label?: string; at?: string };

/** Semua pengingat satu tantangan pada satu hari (belum melihat sudah diisi atau belum). */
export function remindersOf(c: Pick<Challenge, "tpl" | "kind" | "slots" | "weekdays" | "at_hour" | "remind">, day: string, place: Place | null): RemindAt[] {
  if (!c.remind?.on || !scheduled(c, day)) return [];
  if (isPrayer(c)) {
    const t = place && prayerTimes(day, place);
    if (!t) return [];
    const before = BEFORE.includes(Number(c.remind.before)) ? Number(c.remind.before) : 0;
    return c.slots.filter((s) => s.k in t).map((s) => ({ k: s.k, slot: s.k, label: s.t, min: t[s.k as PrayerKey] - before, at: `${clock(t[s.k as PrayerKey])} ${zoneName(place.tz)}` }));
  }
  // Waktu buatan sendiri yang terlalu malam / dini hari tidak dibunyikan.
  if (c.kind === "slots") return c.slots.filter((s) => s.h >= 3 && s.h <= 22).map((s) => ({ k: s.k, slot: s.k, label: s.t, min: Math.round(s.h * 60) }));
  const times = (c.remind.times ?? []).filter(isTime);
  return [...new Set(times.length ? times : [defaultTime(c)])].sort().map((t) => ({ k: t, min: toMin(t) }));
}

/** Pengingat yang waktunya baru saja tiba (paling lama 15 menit lalu) dan memang masih perlu dilakukan. */
export function remindDue(c: Challenge, day: string, place: Place | null, now: number): RemindAt | null {
  if (c.status !== "active" || c.start_date > day) return null;
  const log = c.logs[day] ?? EMPTY_LOG;
  if (log.done && !templateOf(c.tpl)?.remindAlways) return null;
  const midnight = Date.parse(`${day}T00:00:00Z`) - (place?.tz ?? 420) * 60_000;
  const all = remindersOf(c, day, place);
  // Sudah lama tidak diisi: cukup sekali sehari, supaya tidak terasa mengejar.
  const list = missedRun(c, day) >= 5 ? (isPrayer(c) ? all.filter((r) => r.k === "maghrib") : all.slice(0, 1)) : all;
  const due = list.filter((r) => {
    const late = now - (midnight + r.min * 60_000);
    return late >= 0 && late < 15 * 60_000 && !(r.slot && log.slots.includes(r.slot));
  });
  return due[due.length - 1] ?? null;
}
