import { eightWheel } from "./assessments/eight-wheel";
import { levelText } from "./assessments/types";
import type { Factor } from "./disc/score";
import { INSIGHTS } from "./disc/insights";
import { JALUR, type PathKey } from "./jalur/data";
import type { JalurResult } from "./jalur/score";
import type { Placement } from "./placement";
import { SEF_STEPS, phaseName } from "./sef";
import { WHEEL_AREAS, type WheelKey } from "./types";

/**
 * Halaman Siapa Saya (Ridha, 1 Jan 2027): kelima tes dijelaskan semudah mungkin, dengan satu perumpamaan yang sama (perjalanan naik mobil),
 * lalu hasil milik member digabung menjadi satu kesimpulan. Gabungannya memakai aturan di bawah, bukan AI, jadi tidak memakai kredit.
 * Semua tes adalah alat refleksi, belum diuji secara ilmiah: jangan menulis klaim "terbukti" atau menjanjikan penghasilan.
 */
export const SIAPA_HREF = "/siapa-saya";
export const TEST_KEYS = ["posisi", "jalur", "gaya", "usaha", "hidup"] as const;
export type TestKey = (typeof TEST_KEYS)[number];
export const isTestKey = (x: unknown): x is TestKey => (TEST_KEYS as readonly unknown[]).includes(x);

export type TestInfo = {
  emoji: string;
  name: string;
  href: string;
  /** Bagiannya dalam perumpamaan naik mobil. */
  car: string;
  question: string;
  /** Satu kalimat: gunanya. */
  use: string;
  how: string;
  /** Kapan tes ini dibutuhkan. */
  when: string[];
  /** Contoh bunyi hasil, lalu apa yang dilakukan. */
  sample: string;
  then: string;
  not: string;
  time: string;
  again: string;
  feeds: string;
};

export const TESTS: Record<TestKey, TestInfo> = {
  posisi: {
    emoji: "📍", name: "Cek Posisi", href: "/posisi", car: "Petanya",
    question: "Saya sekarang sampai di mana?",
    use: "Memberi tahu Anda sedang di tahap mana menuju makmur, dan apa yang dikerjakan lebih dulu.",
    how: "Anda menjawab 10 pertanyaan tentang semangat, penghasilan, dan tantangan saat ini.",
    when: ["Bingung harus mulai dari mana", "Semua terasa penting, jadi tidak ada yang selesai", "Penghasilan berubah, naik atau turun"],
    sample: "Anda di tahap Survive, langkah Acquisition. Artinya uang masuk belum stabil.",
    then: "Cari uang masuk yang rutin dulu. Membuka cabang atau investasi besar nanti saja.",
    not: "Bukan nilai pintar atau gagal. Semua orang mulai dari titik yang berbeda.",
    time: "3 menit", again: "Saat keadaan Anda berubah", feeds: "Menentukan langkah SEF dan kelas yang disarankan, lalu ikut dipakai untuk ide di Peta Income.",
  },
  jalur: {
    emoji: "🚗", name: "Tes Jalur Rezeki", href: "/jalur-rezeki", car: "Jenis mobilnya",
    question: "Pekerjaan apa yang membuat saya semangat?",
    use: "Menunjukkan potensi Anda: jenis pekerjaan yang Anda sukai untuk menghasilkan uang.",
    how: "Anda memilih satu dari dua pekerjaan, 28 kali. Lalu mengisi seberapa sering Anda mengerjakannya sehari-hari.",
    when: ["Mau mulai usaha, tapi bingung jenisnya", "Punya usaha atau pekerjaan, tapi cepat lelah", "Mencari rekan yang melengkapi Anda"],
    sample: "Anda Perajin. Anda paling senang membuat sesuatu sampai hasilnya bagus.",
    then: "Pilih usaha yang mengandalkan mutu buatan Anda. Bagian jualan bisa dibantu orang lain.",
    not: "Bukan ramalan rezeki. Jalur yang nilainya rendah tetap bisa dipelajari.",
    time: "5 menit", again: "3 bulan sekali", feeds: "Memilih ide di Peta Income dan memenuhi satu syarat naik tahap di Tahap saya.",
  },
  gaya: {
    emoji: "🧑‍✈️", name: "Tes Gaya Diri", href: "/gaya-diri", car: "Cara menyetirnya",
    question: "Bagaimana saya bersikap dengan orang lain?",
    use: "Menunjukkan cara Anda bergaul, berbicara, memutuskan, dan menempatkan diri di lingkungan.",
    how: "Di setiap nomor ada 4 kalimat. Anda memilih yang paling mirip dan yang paling tidak mirip dengan Anda, 24 kali.",
    when: ["Sering salah paham dengan teman, pasangan, atau tim", "Mau mencari teman kerja yang cocok", "Mau melamar kerja atau memimpin orang"],
    sample: "Anda Daya Tahan. Anda sabar dan setia, tapi sulit berkata tidak.",
    then: "Siapkan kalimat menolak yang sopan, dan cari teman yang berani bicara.",
    not: "Bukan ukuran baik atau buruk, dan bukan pemeriksaan kejiwaan.",
    time: "10 menit", again: "Setahun sekali, atau saat lingkungan berubah", feeds: "Memilih ide di Peta Income dan ikut menjadi bahan CV Saya.",
  },
  usaha: {
    emoji: "🔧", name: "8 Wheel Entrepreneur", href: "/assessment/8-wheel-entrepreneur", car: "Cek mesinnya",
    question: "Kemampuan usaha mana yang perlu dilatih?",
    use: "Memeriksa 8 kemampuan usaha, misalnya jualan, mengatur uang, dan sistem kerja.",
    how: "Anda membaca 40 kalimat dan memilih setuju atau tidak. Hasilnya nilai 0 sampai 10 untuk tiap kemampuan.",
    when: ["Usaha jalan, tapi terasa macet", "Mau tahu harus belajar apa dulu", "Mau melihat kemajuan setelah 3 bulan"],
    sample: "Pemasaran 7, Keuangan 3. Artinya jualan sudah bagus, tapi uangnya belum rapi.",
    then: "Latih yang paling rendah dulu. Di contoh ini, catat uang masuk dan keluar setiap hari.",
    not: "Bukan tes bakat. Nilainya bisa naik kalau dilatih.",
    time: "8 menit", again: "3 bulan sekali", feeds: "Ikut menjadi bahan CV Saya dan tampil sebagai kekuatan usaha di Kartu Karakter.",
  },
  hidup: {
    emoji: "👨‍👩‍👧", name: "Roda Hidup", href: "/wheel-of-life", car: "Penumpangnya",
    question: "Apakah hidup saya ikut terurus?",
    use: "Mengecek 8 bagian hidup: kerja, uang, kesehatan, keluarga, teman, belajar, ibadah, dan istirahat.",
    how: "Anda memberi nilai 1 sampai 10 untuk 8 bagian hidup. Cukup geser angkanya.",
    when: ["Sibuk terus, tapi hati terasa kosong", "Keluarga atau badan mulai protes", "Awal bulan, untuk mengecek keadaan"],
    sample: "Karier 8, Kesehatan 4. Artinya kerja lancar, tapi badan terabaikan.",
    then: "Beri satu perhatian kecil ke bagian yang paling rendah, misalnya tidur lebih awal.",
    not: "Tidak harus semua 10. Cukup tahu mana yang sedang butuh perhatian.",
    time: "2 menit", again: "Sebulan sekali", feeds: "Tampil di Kartu Karakter dan di kartu Hasil tes di Hari ini.",
  },
};

/** Pasangan yang paling sering tertukar. */
export const MIXUPS: { a: TestKey; b: TestKey; text: string; example: string }[] = [
  { a: "jalur", b: "gaya", text: "Jalur Rezeki soal pekerjaannya. Gaya Diri soal orangnya.", example: "Dua orang sama-sama suka berjualan. Yang satu ramai dan suka bercanda, yang satu kalem dan sabar. Jalurnya sama, gayanya beda." },
  { a: "jalur", b: "usaha", text: "Jalur Rezeki soal suka. 8 Wheel soal bisa.", example: "Anda suka memasak, tapi belum bisa menghitung untungnya. Suka dan bisa adalah dua hal yang berbeda." },
  { a: "usaha", b: "hidup", text: "8 Wheel memeriksa usaha. Roda Hidup memeriksa hidup.", example: "Toko ramai, tapi sudah sebulan tidak makan malam bersama keluarga. Usahanya sehat, hidupnya perlu dijaga." },
  { a: "posisi", b: "usaha", text: "Cek Posisi soal tahapnya. 8 Wheel soal kemampuannya.", example: "Cek Posisi bilang Anda ada di kelas berapa. 8 Wheel bilang pelajaran mana yang nilainya masih merah." },
];

/** "Saya sedang merasa ..." lalu tes yang tepat. */
export const FINDER: [feeling: string, test: TestKey][] = [
  ["Bingung harus mulai dari mana", "posisi"],
  ["Mau usaha, tapi tidak tahu usaha apa", "jalur"],
  ["Kerja terus, tapi cepat lelah", "jalur"],
  ["Sering salah paham dengan orang", "gaya"],
  ["Usaha jalan, tapi tidak maju-maju", "usaha"],
  ["Sibuk, tapi hati terasa kosong", "hidup"],
];

export type Story = { who: string; job: string; dream: string; steps: { test: TestKey; result: string; means: string; does: string }[]; end: string };
/** Contoh, bukan orang sungguhan. Hasilnya harus sesuai dengan bunyi hasil tes yang asli. */
export const STORIES: Story[] = [
  {
    who: "Bu Sari", job: "Penjual kue rumahan", dream: "Merenovasi dapur, Rp30 juta. Temannya menyuruh buka cabang, dan Bu Sari bingung.",
    steps: [
      { test: "posisi", result: "Survive, langkah Acquisition", means: "Pembeli belum tetap. Kadang ramai, kadang sepi.", does: "Tidak buka cabang dulu. Cari 10 pelanggan tetap." },
      { test: "jalur", result: "Perajin. Paling bawah: Pelapak", means: "Senang membuat kue yang cantik, lelah kalau harus menawarkan terus.", does: "Fokus ke kue pesanan yang harganya lebih tinggi. Adiknya membantu menawarkan." },
      { test: "gaya", result: "Daya Tahan", means: "Sabar dan disukai pelanggan, tapi sungkan menolak pesanan mendadak.", does: "Membuat aturan tertulis: pesan paling lambat 2 hari, bayar di muka separuh." },
      { test: "usaha", result: "Keuangan paling rendah, nilai 3", means: "Kuenya laku, tapi tidak tahu untungnya berapa.", does: "Mencatat uang setiap hari di Keuangan dan menghitung modal tiap kue." },
      { test: "hidup", result: "Kesehatan paling rendah, nilai 4", means: "Sering begadang demi pesanan.", does: "Hari Minggu libur, dan tidak menerima pesanan lewat jam 8 malam." },
    ],
    end: "Bu Sari membuat kue pesanan dengan harga yang pantas, mencari 10 pelanggan tetap, mencatat uangnya, dan libur setiap Minggu. Sekarang ia tahu kenapa belum waktunya buka cabang.",
  },
  {
    who: "Dina", job: "Karyawan kantor", dream: "Dana menikah Rp40 juta. Gajinya stabil, tapi sisanya sedikit.",
    steps: [
      { test: "posisi", result: "Sustain, langkah Systemation", means: "Gaji sudah stabil. Waktunya merapikan uang dan menambah satu sumber lain.", does: "Tidak keluar kerja. Mulai usaha kecil di akhir pekan." },
      { test: "jalur", result: "Pencerita", means: "Senang berbicara dan menjelaskan.", does: "Membuka kelas kecil merias wajah setiap Sabtu." },
      { test: "gaya", result: "Daya Pikat", means: "Ramah dan mudah akrab, tapi sering lupa menindaklanjuti.", does: "Memakai daftar tugas dan pengingat untuk membalas calon peserta." },
      { test: "usaha", result: "Sistem paling rendah, nilai 4", means: "Semua masih diingat di kepala.", does: "Menulis langkah kelasnya satu kali, lalu memakainya berulang." },
      { test: "hidup", result: "Rekreasi paling rendah, nilai 3", means: "Hampir tidak pernah istirahat.", does: "Hari Minggu bebas dari pekerjaan." },
    ],
    end: "Dina tetap bekerja, membuka kelas kecil setiap Sabtu, memakai daftar tugas supaya tidak lupa, dan beristirahat di hari Minggu.",
  },
];

// ---------- Hasil milik member digabung ----------

export type Self = {
  placement: Placement | null;
  jalur: JalurResult | null;
  gaya: Factor | null;
  usaha: Record<string, number> | null;
  hidup: Record<string, number> | null;
};

const STAGE: Record<Placement, { now: string; first: string; href: string; cta: string }> = {
  spark: { now: "sedang menyalakan lagi semangat", first: "Pilih satu mimpi yang membuat Anda semangat. Strategi menyusul belakangan.", href: "/goals", cta: "Buka Mimpi" },
  personal_mapping: { now: "sedang mengenali kekuatan diri", first: "Kenali dulu bekal Anda, lalu coba satu cara menghasilkan yang paling cocok.", href: "/potensi", cta: "Isi Potensi Diri" },
  acquisition: { now: "sedang membuat uang masuk jadi rutin", first: "Buat uang masuk yang rutin dulu, dari gaji, klien, atau pembeli. Yang lain bisa menunggu.", href: "/target", cta: "Pasang target" },
  systemation: { now: "sedang merapikan uang dan cara kerja", first: "Rapikan catatan uang dan cara kerja, supaya tidak semuanya bergantung pada Anda.", href: "/keuangan", cta: "Buka Keuangan" },
  transformation: { now: "sedang memperbesar yang sudah berjalan", first: "Perbesar satu hal yang sudah terbukti jalan. Jangan menambah banyak hal baru sekaligus.", href: "/income", cta: "Buka Peta Income" },
  investation: { now: "sedang menumbuhkan aset", first: "Sisihkan sebagian uang untuk aset yang Anda pahami, termasuk risikonya.", href: "/keuangan", cta: "Buka Keuangan" },
};

const STYLE: Record<Factor, { is: string; how: string }> = {
  D: { is: "tegas dan cepat", how: "Pasang satu target yang jelas. Sebelum memutuskan, dengarkan dulu satu orang yang akan terkena dampaknya." },
  I: { is: "ramah dan penuh semangat", how: "Kerjakan bersama orang lain supaya semangat terjaga, dan tulis janji Anda supaya tidak lupa." },
  S: { is: "sabar dan setia", how: "Mulai dari langkah kecil yang sama setiap hari. Siapkan satu kalimat sopan untuk berkata tidak." },
  C: { is: "teliti dan hati-hati", how: "Beri batas waktu. Mulai saat sudah cukup baik, tidak perlu menunggu sempurna." },
};

/** Kemampuan 8 Wheel yang mirip dengan pekerjaan di Jalur Rezeki, dan tempat melatihnya di EClub. */
const SKILL: Record<string, { paths: PathKey[]; href: string; cta: string }> = {
  visi: { paths: [], href: "/goals", cta: "Buka Mimpi" },
  mindset: { paths: [], href: "/learn", cta: "Buka Belajar" },
  tangguh: { paths: [], href: "/tantangan", cta: "Buka Tantangan" },
  peluang: { paths: ["perintis"], href: "/income", cta: "Buka Peta Income" },
  pasar: { paths: ["pelapak", "pencerita"], href: "/target", cta: "Pasang target jualan" },
  uang: { paths: ["penjaga"], href: "/keuangan", cta: "Buka Keuangan" },
  sistem: { paths: ["penata"], href: "/tim", cta: "Buka Aktivitas" },
  jejaring: { paths: ["penghubung", "perangkul"], href: "/komunitas", cta: "Buka Komunitas" },
};

const CARE: Record<WheelKey, { tip: string; href: string; cta: string }> = {
  karier: { tip: "Tulis satu hal yang Anda sukai dari pekerjaan sekarang, dan satu yang ingin diubah.", href: "/potensi", cta: "Buka Potensi Diri" },
  keuangan: { tip: "Catat uang masuk dan keluar hari ini saja dulu.", href: "/keuangan", cta: "Buka Keuangan" },
  kesehatan: { tip: "Tidur 30 menit lebih awal malam ini.", href: "/tantangan", cta: "Jadikan kebiasaan" },
  keluarga: { tip: "Makan atau mengobrol bersama keluarga tanpa HP selama 15 menit.", href: "/today", cta: "Tulis di Hari ini" },
  relasi: { tip: "Sapa satu teman lama hari ini.", href: "/today", cta: "Tulis di Hari ini" },
  diri: { tip: "Belajar satu hal baru selama 10 menit.", href: "/learn", cta: "Buka Belajar" },
  spiritual: { tip: "Sediakan 5 menit tenang untuk berdoa.", href: "/amalan", cta: "Buka Ikhtiar Langit" },
  rekreasi: { tip: "Pilih satu waktu istirahat minggu ini, lalu jaga seperti janji penting.", href: "/today", cta: "Tulis di Hari ini" },
};

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const areaName = (k: string) => WHEEL_AREAS.find((a) => a.key === k)?.label ?? k;
const num = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

/** Nilai paling rendah. Bila sama, yang lebih dulu di daftar. */
function lowest<T extends { key: string }>(list: readonly T[], scores: Record<string, number>): { item: T; value: number } | null {
  const xs = list.filter((x) => Number.isFinite(Number(scores[x.key]))).map((item) => ({ item, value: Number(scores[item.key]) }));
  return xs.length ? xs.reduce((m, x) => (x.value < m.value ? x : m)) : null;
}

/** Hasil tiap tes dalam satu baris. null = belum diisi. */
export function resultLine(k: TestKey, s: Self): string | null {
  if (k === "posisi") {
    if (!s.placement) return null;
    const step = SEF_STEPS.find((x) => x.key === s.placement);
    return step ? `${phaseName(step.phase)}, langkah ${step.name}` : "Spark, titik awal";
  }
  if (k === "jalur") return s.jalur ? `${JALUR[s.jalur.rank[0]].name}, pendamping ${JALUR[s.jalur.rank[1]].name}` : null;
  if (k === "gaya") return s.gaya ? `${INSIGHTS[s.gaya].name}, ${STYLE[s.gaya].is}` : null;
  if (k === "usaha") {
    const m = s.usaha && lowest(eightWheel.dimensions, s.usaha);
    return m ? `Paling rendah: ${m.item.short ?? m.item.label}, nilai ${num(m.value)}` : null;
  }
  const m = s.hidup && lowest(WHEEL_AREAS, s.hidup);
  return m ? `Paling rendah: ${m.item.label}, nilai ${num(m.value)}` : null;
}

export type Part = { test: TestKey; title: string; text: string };
export type Step = { text: string; href: string; cta: string };
export type Combined = { count: number; headline: string; parts: Part[]; steps: Step[] };

/** Gabungkan hasil yang sudah ada. Tes yang belum diisi dilewati, tidak ditebak. */
export function combine(s: Self): Combined {
  const parts: Part[] = [];
  const steps: Step[] = [];
  const say: string[] = [];

  const path = s.jalur ? JALUR[s.jalur.rank[0]] : null;
  if (path) say.push(`Anda paling semangat saat ${low(path.job)}.`);
  if (s.gaya) say.push(`Sikap Anda ${STYLE[s.gaya].is}.`);
  if (s.placement) say.push(`Anda ${STAGE[s.placement].now}.`);

  if (s.placement) {
    const st = STAGE[s.placement];
    parts.push({ test: "posisi", title: "Yang didahulukan", text: st.first });
    steps.push({ text: st.first, href: st.href, cta: st.cta });
  }
  if (path) {
    parts.push({ test: "jalur", title: "Cara uang paling alami datang", text: path.money });
    steps.push({ text: `${path.today}.`, href: TESTS.jalur.href, cta: "Buka Jalur Rezeki" });
  }
  if (s.gaya) parts.push({ test: "gaya", title: "Cara menjalankannya", text: STYLE[s.gaya].how });

  const skill = s.usaha && lowest(eightWheel.dimensions, s.usaha);
  if (skill) {
    const name = skill.item.label;
    if (skill.value >= 7.5) parts.push({ test: "usaha", title: "Kemampuan Anda", text: "Delapan kemampuan usaha Anda sudah kuat. Jaga, lalu ajarkan ke orang lain." });
    else {
      const k = SKILL[skill.item.key];
      const at = s.jalur && k?.paths.length ? Math.min(...k.paths.map((p) => s.jalur!.rank.indexOf(p))) : -1;
      const base = levelText(skill.item, skill.value) ?? "";
      // Inti penggabungan: kemampuan rendah yang disukai = latih; yang tidak disukai = kuasai dasarnya, lalu minta bantuan.
      const why =
        at >= 0 && at < 3 ? " Pekerjaan ini termasuk yang Anda sukai, jadi berlatihnya akan terasa lebih ringan."
        : at >= 5 ? ` Pekerjaan ini juga bukan yang Anda sukai. Cukup kuasai dasarnya, lalu cari bantuan orang yang menyukainya, misalnya seorang ${JALUR[s.jalur!.rank[at]].name}.`
        : "";
      parts.push({ test: "usaha", title: `Yang perlu dilatih: ${name}`, text: `${base}${why}` });
      if (k) steps.push({ text: `Latih ${name}. ${base}`, href: k.href, cta: k.cta });
    }
  }

  const area = s.hidup && lowest(WHEEL_AREAS, s.hidup);
  if (area) {
    if (area.value >= 8) parts.push({ test: "hidup", title: "Hidup Anda", text: "Semua bagian hidup Anda terurus dengan baik. Pertahankan." });
    else {
      const c = CARE[area.item.key];
      parts.push({ test: "hidup", title: `Yang jangan dilupakan: ${areaName(area.item.key)}`, text: c.tip });
      steps.push({ text: c.tip, href: c.href, cta: c.cta });
    }
  }

  return { count: TEST_KEYS.filter((k) => resultLine(k, s)).length, headline: say.join(" "), parts, steps: steps.slice(0, 3) };
}
