import { CATS, DAY_SHORT, DURATIONS, FEELS, addDays, durLabel, fmtVal, isPrayer, nextGoal, scheduled, templateOf, type Challenge } from "./challenge";

/**
 * Evaluasi tantangan (tahap 3, Ridha 22 Des 2026). Murni perhitungan dari laporan harian, dipakai halaman tantangan, PDF, dan AI.
 *
 *  - "Terlewat" = hari berjadwal yang tidak terisi, di luar masa jeda. Masa jeda dicatat di `review.pauses`.
 *  - Temuan (hari paling kuat, waktu yang sering terlewat, perasaan) hanya muncul bila datanya cukup, supaya tidak asal menyimpulkan.
 *  - Jangan memakai kata "gagal". Ibadah wajib tidak pernah disarankan dikurangi, hanya lamanya yang boleh dibuat lebih pendek.
 */

export type Pause = { from: string; to: string | null };
export type Review = { feel_after?: number | null; impact?: string | null; plan?: string | null; pauses?: Pause[]; /** Sudah dijadikan kebiasaan tetap. */ kept?: boolean };
export type ReviewLog = { log_date: string; done: boolean; value: number | null; slots: string[]; feel: number | null; note: string | null };
type C = Omit<Challenge, "logs">;

/** Hasil ulasan Pro AI (ai_notes kind "ulasan_tantangan", period = id tantangan). */
export type ReviewAi = { ringkasan: string; kuat: string[]; dijaga: string[]; rencana: { judul: string; kapan: string; alasan: string }[]; at: string };

/** Evaluasi tampil mulai sekian hari terisi (untuk tantangan yang masih berjalan). */
export const REVIEW_MIN = 7;

export type MonthRow = { month: string; done: number; days: number; total: number };
export type Evaluation = {
  from: string;
  to: string;
  /** Hari berjadwal (di luar jeda) + hari terisi di luar jadwal. */
  days: number;
  done: number;
  missed: number;
  pct: number;
  best: number;
  total: number;
  avg: number;
  /** Hari pekan paling kuat & paling sering terlewat (0 = Senin). null = data belum cukup / tidak jauh beda. */
  strong: number | null;
  weak: number | null;
  weakSlot: { k: string; t: string; pct: number } | null;
  feelFrom: number | null;
  feelTo: number | null;
  months: MonthRow[];
};

const wd = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
const wibDate = (t: string) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
export const isEnded = (c: { status: string }) => c.status === "done" || c.status === "stopped";

export function evaluate(c: C, logs: ReviewLog[], review: Review, today: string): Evaluation {
  const by = new Map(logs.map((l) => [l.log_date, l]));
  const to = c.finished_at && isEnded(c) ? wibDate(c.finished_at) : by.get(today)?.done ? today : addDays(today, -1);
  const paused = (d: string) => (review.pauses ?? []).some((p) => d >= p.from && (!p.to || d < p.to));
  // Tantangan yang dihentikan / belum diisi hari itu: hari terakhir tidak dihitung terlewat.
  const skipLast = isEnded(c) && !by.get(to)?.done;
  let days = 0, done = 0, run = 0, best = 0;
  const wk = Array.from({ length: 7 }, () => ({ n: 0, d: 0 }));
  const months = new Map<string, MonthRow>();
  for (let day = c.start_date, i = 0; day <= to && i < 4000; day = addDays(day, 1), i++) {
    const l = by.get(day);
    const ok = !!l?.done;
    if (!ok && (!scheduled(c, day) || paused(day) || (skipLast && day === to))) continue;
    days++;
    const w = wk[wd(day)];
    w.n++;
    const key = day.slice(0, 7);
    const m = months.get(key) ?? { month: key, done: 0, days: 0, total: 0 };
    months.set(key, m);
    m.days++;
    m.total += Number(l?.value ?? 0);
    if (ok) {
      done++;
      w.d++;
      m.done++;
      best = Math.max(best, ++run);
    } else run = 0;
  }
  const vals = logs.filter((l) => Number(l.value) > 0).map((l) => Number(l.value));
  const total = vals.reduce((a, b) => a + b, 0);

  // Pola hari: minimal 3 pekan, tiap hari muncul minimal 3 kali, dan bedanya jelas (30 poin persen).
  const rated = wk.map((w, i) => ({ i, n: w.n, r: w.n ? w.d / w.n : 0 })).filter((x) => x.n >= 3).sort((a, b) => b.r - a.r);
  const clear = days >= 21 && rated.length >= 2 && rated[0].r - rated[rated.length - 1].r >= 0.3;

  let weakSlot: Evaluation["weakSlot"] = null;
  if (c.kind === "slots" && c.slots.length > 1 && days >= 7) {
    const r = c.slots.map((s) => ({ k: s.k, t: s.t, pct: Math.min(100, Math.round((logs.filter((l) => l.slots.includes(s.k)).length / days) * 100)) })).sort((a, b) => a.pct - b.pct);
    if (r[r.length - 1].pct - r[0].pct >= 10) weakSlot = r[0];
  }

  // Perasaan: rata-rata sepertiga awal dibanding sepertiga akhir.
  const feels = [...logs].sort((a, b) => a.log_date.localeCompare(b.log_date)).filter((l) => l.feel).map((l) => l.feel!);
  const third = Math.floor(feels.length / 3);
  const feelFrom = feels.length >= 6 ? mean(feels.slice(0, third)) : null;
  const feelTo = feels.length >= 6 ? mean(feels.slice(-third)) : null;

  return {
    from: c.start_date, to: to < c.start_date ? c.start_date : to, days, done, missed: days - done, pct: days ? Math.round((done / days) * 100) : 0, best, total, avg: vals.length ? total / vals.length : 0,
    strong: clear ? rated[0].i : null, weak: clear ? rated[rated.length - 1].i : null, weakSlot, feelFrom, feelTo, months: [...months.values()],
  };
}

const DAY_FULL = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const dayName = (i: number) => DAY_FULL[i] ?? DAY_SHORT[i];
const round = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10);

/** Kalimat temuan, dari yang paling menyemangati. */
export function findings(e: Evaluation, c: C, review: Review): { emoji: string; text: string }[] {
  const out: { emoji: string; text: string }[] = [];
  if (e.best >= 2) out.push({ emoji: "🔥", text: `Paling panjang ${e.best} hari berturut-turut.` });
  if (c.kind === "number" && e.total > 0) out.push({ emoji: "📈", text: `Total ${fmtVal(round(e.total), c.unit)}, rata-rata ${fmtVal(round(e.avg), c.unit)} setiap kali diisi.` });
  if (e.strong !== null) out.push({ emoji: "💪", text: `Hari ${dayName(e.strong)} paling teratur.` });
  if (e.weak !== null) out.push({ emoji: "🗓️", text: `Hari ${dayName(e.weak)} paling sering terlewat.` });
  if (e.weakSlot) out.push({ emoji: "⏰", text: `${e.weakSlot.t} terisi ${e.weakSlot.pct}%, paling butuh dijaga.` });
  const [a, b] = c.feel_before && review.feel_after ? [c.feel_before, review.feel_after] : e.feelFrom !== null && e.feelTo !== null ? [e.feelFrom, e.feelTo] : [0, 0];
  if (a && b) {
    const text = b - a >= 0.5 ? "Perasaanmu lebih baik dibanding waktu mulai." : a - b >= 0.5 ? "Akhir-akhir ini terasa lebih berat dibanding waktu mulai." : "Perasaanmu stabil dari awal sampai sekarang.";
    out.push({ emoji: FEELS[Math.min(4, Math.max(0, Math.round(b) - 1))], text });
  }
  return out;
}

/** Perkiraan lama dalam hari kalender (goal_days = jumlah hari terisi). */
export const calendarDays = (c: { goal_days: number; weekdays: number[] | null }) => (c.weekdays?.length && c.weekdays.length < 7 ? Math.ceil((c.goal_days * 7) / c.weekdays.length) : c.goal_days);

/** Saran lama untuk memulai lagi: selesai = lebih panjang, dihentikan = lebih pendek supaya terjangkau. */
export function suggestDays(c: C, maxDays: number | null) {
  const now = calendarDays(c);
  const days = c.status === "done" ? nextGoal(now) : ([...DURATIONS].reverse().find((d) => d < now) ?? DURATIONS[0]);
  return maxDays === null ? days : Math.min(maxDays, days);
}

/** Saran langkah berikutnya dari pola laporan (tanpa AI, untuk semua paket). Paling banyak 3. */
export function nextPlans(e: Evaluation, c: C): { emoji: string; title: string; why: string }[] {
  const wajib = !!templateOf(c.tpl)?.wajib;
  const out: { emoji: string; title: string; why: string }[] = [];
  if (e.weakSlot)
    out.push({ emoji: "🔔", title: `Jaga ${e.weakSlot.t} lebih dulu`, why: isPrayer(c) ? "Nyalakan pengingat dan siapkan diri sebelum waktunya tiba." : "Pasang pengingat, atau dekatkan dengan kegiatan yang pasti kamu lakukan di jam itu." });
  if (e.weak !== null) out.push({ emoji: "🗓️", title: `Siapkan hari ${dayName(e.weak)}`, why: "Tentukan jam dan tempatnya sehari sebelumnya, karena hari itu paling sering terlewat." });
  if (e.pct >= 80) {
    if (c.status === "done") out.push({ emoji: "🌳", title: `Lanjut sampai ${durLabel(nextGoal(calendarDays(c)))}`, why: "Kamu sudah teratur. Waktu yang lebih panjang membuatnya terasa otomatis." });
    if (c.kind === "number" && c.category !== "ibadah" && c.target) out.push({ emoji: "⬆️", title: "Naikkan target sedikit saja", why: `Dari ${fmtVal(c.target, c.unit)}, tambah sekitar 10 sampai 20 persen supaya tetap ringan.` });
  } else if (e.pct < 50 && e.days >= 5) {
    out.push(
      wajib
        ? { emoji: "🌱", title: "Mulai dari jangka pendek", why: "Jalani 7 hari dulu, lalu perpanjang. Yang dibuat pendek waktunya, bukan ibadahnya." }
        : { emoji: "🌱", title: "Mulai dari versi yang lebih kecil", why: "Langkah kecil yang rutin lebih mudah bertahan daripada langkah besar yang sesekali." },
    );
  }
  if (c.dream && out.length < 3) out.push({ emoji: "✨", title: `Sambungkan ke mimpimu: ${c.dream}`, why: "Buka mimpinya dan kerjakan satu langkah berikutnya." });
  if (!out.length) out.push({ emoji: "🤝", title: "Tempelkan ke kebiasaan yang sudah ada", why: "Misalnya setelah bangun tidur atau setelah sarapan, supaya lebih mudah ingat." });
  return out.slice(0, 3);
}

/** Satu kalimat pembuka evaluasi. Tidak pernah menghakimi. */
export function headline(e: Evaluation, c: C) {
  if (c.status === "done") return e.pct >= 90 ? "Luar biasa teratur. Kamu menepati janjimu sendiri." : "Kamu sampai di tujuan, dan hari yang terlewat tidak menghentikanmu.";
  if (c.status === "stopped") return e.done ? `${e.done} hari itu tetap milikmu. Pengalaman ini jadi bekal untuk yang berikutnya.` : "Belum sempat berjalan, dan itu tidak apa-apa. Kamu bisa memilih waktu yang lebih pas.";
  return e.pct >= 80 ? "Sejauh ini sangat teratur. Teruskan, ya." : e.pct >= 50 ? "Kamu terus kembali, dan itu yang terpenting." : "Setiap hari yang terisi tetap berarti. Yuk lihat apa yang bisa dibuat lebih mudah.";
}

/** Cerita singkat dari satu tantangan, untuk disimpan ke Diary atau dibagikan sendiri. Catatan harian dan janji tidak ikut. */
export function storyOf(c: Pick<C, "emoji" | "title" | "done_count">, review: Review) {
  return [`${c.emoji} ${c.title}: ${c.done_count} hari sudah kujalani.`, review.impact ? `Yang terasa berubah: ${review.impact}` : "", review.plan ? `Selanjutnya: ${review.plan}` : ""].filter(Boolean).join("\n");
}

/** Ringkasan teks untuk AI (tanpa nama anggota). */
export function reviewText(e: Evaluation, c: C, review: Review, logs: ReviewLog[]) {
  const status = { active: "masih berjalan", paused: "sedang dijeda", done: "selesai", stopped: "dihentikan sebelum selesai" }[c.status];
  return [
    `Tantangan: ${c.title} (${CATS[c.category]?.label ?? "Lainnya"}), ${status}. Target ${c.goal_days} hari terisi, mulai ${e.from}, data sampai ${e.to}.`,
    c.kind === "number" ? `Target per hari ${fmtVal(c.target ?? 1, c.unit)}.` : c.kind === "slots" ? `Waktu per hari: ${c.slots.map((s) => s.t).join(", ")}.` : "",
    `Terisi ${e.done} dari ${e.days} hari berjadwal (${e.pct}%), terlewat ${e.missed}, terpanjang ${e.best} hari berturut-turut.`,
    ...findings(e, c, review).map((f) => f.text),
    templateOf(c.tpl)?.wajib ? "Ini ibadah wajib: jangan sarankan mengurangi ibadahnya." : "",
    c.promise ? `Alasan memulai: ${c.promise}` : "",
    c.dream ? `Untuk mimpi: ${c.dream}` : "",
    review.impact ? `Yang terasa berubah: ${review.impact}` : "",
    review.plan ? `Rencana pengguna: ${review.plan}` : "",
    `Catatan harian (terbaru dulu):`,
    ...logs.filter((l) => l.note).slice(0, 25).map((l) => `- ${l.log_date}${l.feel ? ` (perasaan ${l.feel}/5)` : ""}: ${l.note!.slice(0, 240)}`),
  ].filter(Boolean).join("\n");
}
