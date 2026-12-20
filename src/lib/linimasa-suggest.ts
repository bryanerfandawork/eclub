/** Saran setelah posting Linimasa: tebak dari tulisan/tempat apakah layak dicatat di Keuangan, Acara, Aktivitas, CV. Murni aturan kata (tanpa AI, gratis). */

export type SuggestKey = "cv" | "acara" | "uang" | "aktivitas";
export type CvKind = "experience" | "project" | "training" | "organization" | "award";

export type Suggestions = { keys: SuggestKey[]; cv: CvKind; title: string };

const W = {
  work: /(pembicara|narasumber|speaker|mengisi|mengajar|trainer|fasilitator|mentor|juri|moderator|konsultan|klien|client|proyek|project|pameran|bazar|expo|rapat|meeting|kunjungan|survei)/i,
  learn: /(pelatihan|workshop|seminar|webinar|kelas|kursus|bootcamp|sertifikasi|sertifikat|diklat|kajian|training|konferensi|summit)/i,
  award: /(juara|menang|penghargaan|award|lulus|wisuda|terpilih)/i,
  org: /(relawan|volunteer|panitia|pengurus|organisasi|komunitas)/i,
  money: /(honor|fee|bayaran|dibayar|bayar|tiket|bensin|parkir|tol|hotel|makan|beli|belanja|transport|sewa|omzet|pendapatan|untung|rp\s?\d|\d+\s?(rb|ribu|jt|juta|k\b))/i,
  event: /(pelatihan|workshop|seminar|webinar|acara|rapat|meeting|kajian|pameran|bazar|expo|konferensi|summit|kunjungan|pertemuan|gathering|arisan|reuni)/i,
  proj: /(proyek|project|klien|client|tender|kerjasama|kolaborasi|pesanan|order)/i,
};

export function suggestFromMoment(text: string, placeName?: string | null): Suggestions | null {
  const t = `${text ?? ""} ${placeName ?? ""}`.trim();
  if (t.length < 6) return null;
  const keys: SuggestKey[] = [];
  const cvHit = W.work.test(t) || W.learn.test(t) || W.award.test(t) || W.org.test(t);
  if (cvHit) keys.push("cv");
  if (W.event.test(t)) keys.push("acara");
  if (W.money.test(t) || W.work.test(t)) keys.push("uang");
  if (W.proj.test(t) || (W.work.test(t) && W.event.test(t))) keys.push("aktivitas");
  if (!keys.length) return null;
  const cv: CvKind = W.award.test(t) ? "award" : W.learn.test(t) && !W.work.test(t) ? "training" : W.org.test(t) ? "organization" : W.proj.test(t) ? "project" : "experience";
  const title = (text || "").replace(/\s+/g, " ").trim().slice(0, 100) || (placeName ?? "");
  return { keys: [...new Set(keys)], cv, title };
}

export const SUGGEST_LABEL: Record<SuggestKey, { icon: string; label: string; hint: string }> = {
  cv: { icon: "📄", label: "Masukkan ke CV Saya", hint: "Kegiatan profesional yang menunjang CV. Anda yang memutuskan." },
  acara: { icon: "📅", label: "Jadikan Acara", hint: "Masuk jadwal Acara hari ini, bisa Anda ubah jamnya." },
  uang: { icon: "💰", label: "Catat uang masuk/keluar", hint: "Buka Catat Keuangan dengan teks dari momen ini. Momen tidak pernah menampilkan nominal." },
  aktivitas: { icon: "🗂️", label: "Buat Aktivitas/Project", hint: "Kelola kegiatan ini bersama tim, tugas, dan keuangannya." },
};
