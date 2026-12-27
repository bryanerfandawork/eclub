import type { Gender } from "./avatar";
import { afirmasiRows } from "./afirmasi";

/**
 * Game Doa & Afirmasi (Amalan Baik) di Taman Tumbuh (Ridha, 19 Des 2026).
 * Member mengucapkan dzikir/doa/afirmasi, setiap ucapan membuat avatar bergerak di mini game.
 * - Suara dikenali oleh fitur bawaan browser/HP (Web Speech). Tidak direkam, tidak dikirim ke server EClub.
 * - Bacaan Arab TIDAK dinilai: ucapan apa pun dengan panjang yang mirip dihitung satu.
 * - Terlewat = narasi positif, tidak pernah "gagal".
 * Paket (fitur amalan_game, Admin > Paket): Gratis 0 (Ridha 20 Des) = hanya melihat pilihan, main khusus Plus ke atas.
 * Bila admin mengisi angka >0: Gratis boleh main item `free` + permainan Lompat level 1 sebanyak itu per hari.
 * Plus = semua jenis, permainan, level, Laporan Amalan. Pro AI = afirmasi pribadi dari mimpi & tugas.
 * Cara main (suara / ketuk tasbih) bukan fitur berbayar: siapa pun yang boleh main bisa memilih keduanya (Ridha, 21 Des 2026).
 */

export type AmalanKind = "dzikir" | "doa" | "afirmasi";
/** islam = dzikir, doa & afirmasi; umum = afirmasi positif saja (untuk semua keyakinan). */
export type AmalanMode = "islam" | "umum";
export type GameKey = "lompat" | "buah" | "panah" | "bintang" | "terbang";

export type AmalanItem = {
  key: string;
  kind: AmalanKind;
  /** Teks Arab (dzikir & doa). */
  ar?: string;
  /** Teks yang dibaca (latin / kalimat afirmasi). */
  latin: string;
  arti?: string;
  target: number;
  /** Boleh dimainkan akun Gratis. */
  free?: boolean;
  /** Judul kelompok di daftar afirmasi. */
  group?: string;
};

export const KIND_LABEL: Record<AmalanKind, { label: string; emoji: string; desc: string }> = {
  dzikir: { label: "Dzikir", emoji: "📿", desc: "Subhanallah, Alhamdulillah, Allahu Akbar, dan lainnya." },
  doa: { label: "Doa harian", emoji: "🤲", desc: "Doa pendek sehari-hari, diulang supaya hafal." },
  afirmasi: { label: "Afirmasi", emoji: "💪", desc: "Kalimat positif untuk diri sendiri." },
};

export const DZIKIR: AmalanItem[] = [
  { key: "subhanallah", kind: "dzikir", ar: "سُبْحَانَ اللّٰهِ", latin: "Subhanallah", arti: "Maha Suci Allah", target: 33 },
  { key: "alhamdulillah", kind: "dzikir", ar: "اَلْحَمْدُ لِلّٰهِ", latin: "Alhamdulillah", arti: "Segala puji bagi Allah", target: 33 },
  { key: "allahuakbar", kind: "dzikir", ar: "اَللّٰهُ أَكْبَرُ", latin: "Allahu Akbar", arti: "Allah Maha Besar", target: 33 },
  { key: "astaghfirullah", kind: "dzikir", ar: "أَسْتَغْفِرُ اللّٰهَ", latin: "Astaghfirullah", arti: "Aku memohon ampun kepada Allah", target: 33 },
  { key: "tahlil", kind: "dzikir", ar: "لَا إِلٰهَ إِلَّا اللّٰهُ", latin: "Laa ilaaha illallah", arti: "Tiada Tuhan selain Allah", target: 33 },
  { key: "shalawat", kind: "dzikir", ar: "اَللّٰهُمَّ صَلِّ عَلٰى مُحَمَّدٍ", latin: "Allahumma shalli 'ala Muhammad", arti: "Ya Allah, limpahkan rahmat kepada Nabi Muhammad", target: 10 },
];

/**
 * Doa harian: doa kebaikan yang bisa diulang kapan saja (Ridha, 20 Des 2026). Doa aktivitas
 * (mau makan, tidur, bepergian) tidak dipakai di sini karena bukan untuk diulang-ulang.
 */
export const DOA: AmalanItem[] = [
  { key: "doa_orang_tua", kind: "doa", ar: "رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ وَارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا", latin: "Rabbighfirli wa liwalidayya warhamhuma kama rabbayani shaghira", arti: "Ya Tuhanku, ampunilah aku dan kedua orang tuaku, dan sayangilah mereka sebagaimana mereka menyayangiku di waktu kecil", target: 3 },
  { key: "doa_dunia_akhirat", kind: "doa", ar: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", latin: "Rabbana atina fid-dunya hasanah wa fil-akhirati hasanah wa qina 'adzaban-nar", arti: "Ya Tuhan kami, berilah kami kebaikan di dunia dan kebaikan di akhirat, dan lindungilah kami dari siksa neraka", target: 3 },
  { key: "doa_keluarga", kind: "doa", ar: "رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا", latin: "Rabbana hab lana min azwajina wa dzurriyyatina qurrata a'yun waj'alna lil-muttaqina imama", arti: "Ya Tuhan kami, anugerahkanlah kepada kami pasangan dan keturunan yang menyenangkan hati, dan jadikanlah kami teladan bagi orang yang bertakwa", target: 3 },
  { key: "doa_dimudahkan", kind: "doa", ar: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي", latin: "Rabbisyrah li shadri wa yassir li amri", arti: "Ya Tuhanku, lapangkanlah dadaku dan mudahkanlah urusanku", target: 7 },
  { key: "doa_ilmu", kind: "doa", ar: "رَبِّ زِدْنِي عِلْمًا", latin: "Rabbi zidni 'ilma", arti: "Ya Tuhanku, tambahkanlah ilmu kepadaku", target: 7 },
  { key: "doa_teguh_hati", kind: "doa", ar: "يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ", latin: "Ya muqallibal qulub, tsabbit qalbi 'ala dinik", arti: "Wahai Yang membolak-balikkan hati, teguhkanlah hatiku di atas agama-Mu", target: 7 },
];

/** Afirmasi tetap, dikelompokkan. Isinya di lib/afirmasi.ts, mengikuti gender avatar. */
export const afirmasiList = (g: Gender | null): AmalanItem[] => afirmasiRows(g).map((r) => ({ key: r.key, kind: "afirmasi", latin: r.text, target: 10, group: r.group, ...(r.free ? { free: true } : {}) }));

/** Afirmasi dari mimpi & rencana milik anggota itu sendiri (Plus). Tidak pernah tampil di akun lain. */
export function personalAfirmasi(tasks: string[], dreams: string[]): AmalanItem[] {
  const clip = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 60);
  const say = [(d: string) => `Aku makin dekat dengan ${d}`, (d: string) => `Setiap hari aku melangkah menuju ${d}`, (d: string) => `Aku mampu mewujudkan ${d}`];
  return [
    ...dreams.slice(0, 5).map((d, i) => ({ key: `af_mimpi_${i}`, kind: "afirmasi" as const, latin: say[i % say.length](clip(d)), target: 5, group: "🎯 Dari mimpimu sendiri" })),
    ...tasks.slice(0, 3).map((t, i) => ({ key: `af_tugas_${i}`, kind: "afirmasi" as const, latin: `Aku sukses mengerjakan ${clip(t)}`, target: 5, group: "🗓️ Dari rencanamu hari ini" })),
  ];
}

/** Pilihan jumlah & saran di permainan (Ridha, 26 Des 2026). Batas atas supaya satu permainan tidak terlalu lama. */
export const MAX_PLAY = 100;
export const PLAY_COUNTS: Record<AmalanKind, number[]> = { dzikir: [10, 33, 100], doa: [3, 7, 11], afirmasi: [5, 10, 21] };
export const PLAY_TIP: Record<AmalanKind, string> = {
  dzikir: "33x cocok sesudah sholat. Di waktu lain, pilih yang ringan supaya bisa rutin.",
  doa: "3 sampai 7x sudah cukup. Resapi artinya, tidak perlu terburu-buru.",
  afirmasi: "10x saat bangun pagi dan 10x sebelum tidur. Kalimat dari mimpimu cukup 5x, sambil membayangkannya. Angka ini hanya saran, yang penting rutin.",
};

export const GAMES: Record<GameKey, { label: string; emoji: string; desc: string; free?: boolean }> = {
  lompat: { label: "Lompat", emoji: "🏃", desc: "Setiap ucapan, avatar melompati rintangan.", free: true },
  buah: { label: "Potong buah", emoji: "🍉", desc: "Setiap ucapan, satu buah terbelah.", },
  panah: { label: "Panah balon", emoji: "🎈", desc: "Setiap ucapan, bintang melesat memecahkan balon." },
  bintang: { label: "Tangkap bintang", emoji: "⭐", desc: "Setiap ucapan, satu bintang jatuh dan avatar menangkapnya." },
  terbang: { label: "Balon terbang", emoji: "☁️", desc: "Setiap ucapan, balon bertambah dan avatar terbang makin tinggi." },
};
export const GAME_KEYS = Object.keys(GAMES) as GameKey[];
export const LEVELS = [
  { n: 1, label: "Santai" },
  { n: 2, label: "Cepat" },
  { n: 3, label: "Kilat" },
] as const;

/** Ayat penutup yang menenangkan, sesuai jenis. */
export const CLOSING: Record<AmalanKind, { ar: string; arti: string; src: string }> = {
  dzikir: { ar: "أَلَا بِذِكْرِ اللّٰهِ تَطْمَئِنُّ الْقُلُوبُ", arti: "Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.", src: "QS Ar-Ra'd: 28" },
  doa: { ar: "ادْعُونِي أَسْتَجِبْ لَكُمْ", arti: "Berdoalah kepada-Ku, niscaya akan Aku perkenankan bagimu.", src: "QS Ghafir: 60" },
  afirmasi: { ar: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", arti: "Sesungguhnya bersama kesulitan ada kemudahan.", src: "QS Al-Insyirah: 6" },
};

/** Penutup mode umum (tanpa ayat). */
export const CLOSING_UMUM = { ar: "", arti: "Setiap kalimat baik yang kamu ucapkan hari ini menanam benih untuk mimpimu.", src: "Teman Tumbuh" };

/** Narasi saat ucapan belum terdengar / rintangan terlewat. Selalu positif. */
export const SOFT_LINES = [
  "Tidak apa-apa, ucapkan lagi pelan-pelan 🌱",
  "Hampir! Ayo coba lagi, aku menunggumu 😊",
  "Santai saja, setiap ucapan tetap berarti.",
  "Tarik napas, lalu ucapkan lagi ya.",
  "Aku tetap semangat bersamamu!",
];
export const CHEER_LINES = ["Mantap!", "Hebat!", "Terus!", "Keren!", "Lanjut!", "Bagus sekali!"];
export const CHEER_ISLAM = [...CHEER_LINES, "Masya Allah!", "Barakallah!"];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const words = (s: string) => (norm(s) ? norm(s).split(" ") : []);

/**
 * Kata kunci yang biasanya muncul saat dzikir dikenali oleh pengenal suara bahasa Indonesia
 * (ejaan bisa beda-beda, jadi cukup potongan awalnya). Satu kata kunci terdengar = satu ucapan.
 * Dzikir yang terdiri dari dua kata kunci (laa ilaaha + illallah) dihitung dari kelompok yang paling sering terdengar,
 * supaya satu ucapan tidak terhitung dua.
 */
const ANCHORS: Record<string, string[][]> = {
  subhanallah: [["subhan", "subha", "suban", "subkhan"]],
  alhamdulillah: [["alham", "hamdu", "alkham", "khamdu"]],
  allahuakbar: [["akbar", "akba", "akbat"]],
  astaghfirullah: [["astag", "astog", "astak", "stagfi", "ghfir", "gfiru"]],
  tahlil: [["ilaha", "lailah", "laila"], ["ilallah", "illallah", "ilalla"]],
  shalawat: [["shalli", "salli", "sholli", "solli", "shollal", "sallal"]],
};

const hasStem = (h: string, stems: string[]) => stems.some((st) => h.startsWith(st) || (st.length > 4 && h.includes(st)));

/**
 * Berapa kali kalimat diucapkan dalam satu potongan hasil pengenalan suara (boleh hasil sementara).
 * - Dzikir: dihitung dari kata kunci yang terdengar (Subhanallah 3x = 3). Bila ejaan tidak dikenali sama sekali,
 *   dihitung dari panjang ucapan, karena bacaan Arab tidak dinilai.
 * - Doa: dari panjang ucapan (doa panjang, cukup sekitar 60% kata terdengar = 1 kali).
 * - Afirmasi (Indonesia): kata penting harus cukup mirip, lalu dihitung berapa kali kata pentingnya muncul.
 * Tidak ada batas per potongan, jadi member boleh mengucapkan terus tanpa jeda (Ridha, 21 Des 2026).
 */
export function countUtterances(transcript: string, item: Pick<AmalanItem, "kind" | "latin"> & { key?: string }, final = false): number {
  const heard = words(transcript);
  if (!heard.length) return 0;
  const phrase = words(item.latin);
  if (item.kind === "dzikir") {
    const groups = item.key ? ANCHORS[item.key] : undefined;
    if (groups) {
      const n = Math.max(...groups.map((stems) => heard.filter((h) => hasStem(h, stems)).length));
      if (n > 0) return n;
    }
    return Math.max(1, Math.round(heard.length / Math.max(1, phrase.length)));
  }
  if (item.kind === "doa") {
    const per = Math.max(2, Math.round(phrase.length * 0.6));
    const n = Math.floor(heard.length / per);
    // Hasil akhir yang pendek tetap dihitung 1: pengenal suara sering menyingkat bacaan Arab.
    return n === 0 && final && heard.length >= 2 ? 1 : n;
  }
  const key = phrase.filter((w) => w.length > 2 && w !== "aku" && w !== "dan");
  const need = key.length ? key : phrase;
  const like = (h: string, w: string) => h === w || (w.length > 4 && (h.startsWith(w.slice(0, 4)) || w.startsWith(h.slice(0, 4))));
  const hits = need.filter((w) => heard.some((h) => like(h, w)));
  if (hits.length / need.length < 0.5) return 0;
  // Kata penting yang paling sering muncul = berapa kali kalimat diucapkan.
  const reps = Math.max(...hits.map((w) => heard.filter((h) => like(h, w)).length));
  return Math.max(1, reps);
}

/** Cara main: suara (mikrofon) atau ketukan ala tasbih digital (Ridha, 21 Des 2026). */
export type InputMode = "suara" | "ketuk";
export const INPUT_LABEL: Record<InputMode, { label: string; emoji: string; desc: string }> = {
  suara: { label: "Suara", emoji: "🎙️", desc: "Ucapkan dengan suara, avatar bergerak saat kata terdengar." },
  ketuk: { label: "Ketuk tasbih", emoji: "📿", desc: "Ketuk bulatan tasbih setiap selesai mengucapkan. Cocok di tempat ramai atau saat ingin pelan." },
};

export type AmalanReport = { days: { day: string; n: number }[]; total: number; byKind: Record<AmalanKind, number>; said: number };
