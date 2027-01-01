import type { Placement } from "./placement";
import { SEF_PHASES, SEF_STEPS, SPARK } from "./sef";

/**
 * Tahap saya (Ridha, 1 Jan 2027: orang harus tahu dan paham apa itu SEF dan urutannya, pelan-pelan).
 * Yang ditampilkan hanya tahap sekarang dan tahap sesudahnya. Syaratnya dibaca dari catatan yang sudah ada, jadi tidak ada isian baru,
 * dan semuanya bisa dipenuhi tanpa paket berbayar.
 */
export const PATH: Placement[] = ["spark", ...SEF_STEPS.map((s) => s.key)];
export const STAGE: Record<Placement, { icon: string; name: string; phase: string; /** Satu kalimat yang dimengerti orang awam. */ plain: string; /** Artinya bila sudah lewat. */ after: string }> = {
  spark: { icon: "🔥", name: SPARK.name, phase: "Titik awal", plain: "Menemukan lagi alasan untuk bersemangat bangun pagi.", after: "Anda tahu apa yang diperjuangkan." },
  personal_mapping: { icon: "🧭", name: "Personal Mapping", phase: "Survive", plain: "Mengenali bekal diri dan keadaan sekarang.", after: "Anda tahu jalan yang cocok untuk diri sendiri." },
  acquisition: { icon: "🎯", name: "Acquisition", phase: "Survive", plain: "Membuat uang masuk datang teratur.", after: "Penghasilan utama Anda sudah teratur." },
  systemation: { icon: "⚙️", name: "Systemation", phase: "Sustain", plain: "Merapikan uang dan kebiasaan supaya tidak berantakan saat tumbuh.", after: "Keuangan Anda rapi dan ada cadangannya." },
  transformation: { icon: "🚀", name: "Transformation", phase: "Scale Up", plain: "Menambah sumber uang dan memperbesar yang sudah berjalan.", after: "Penghasilan Anda tidak bergantung pada satu sumber." },
  investation: { icon: "🌳", name: "Investation", phase: "Spread Up", plain: "Uang bekerja untuk Anda, dan manfaatnya sampai ke orang lain.", after: "Anda sudah menjadi jalan bagi orang lain." },
};
/** 4 fase besar untuk baris urutan. */
export const PHASE_ROW = [{ key: "spark", name: "Spark" }, ...SEF_PHASES.map((p) => ({ key: p.key as string, name: p.name as string }))];
export const phaseOf = (p: Placement): string => (p === "spark" ? "spark" : SEF_STEPS.find((s) => s.key === p)!.phase);

export type SefFacts = {
  income_months: number;
  months: number;
  surplus: boolean;
  surplus_months: number;
  giving: boolean;
  dream_why: boolean;
  achieved: boolean;
  emergency: boolean;
  dream_days: number;
  /** Diisi dari data yang sudah dibaca halaman lain. */
  success: boolean;
  known: boolean;
  steady: boolean;
  target: boolean;
  sources: number;
  passive: boolean;
};
export type Check = { label: string; done: boolean; href: string; note?: string };

export function checksOf(p: Placement, f: SefFacts): Check[] {
  const of = (n: number, max: number) => (n < max ? `${n}/${max}` : undefined);
  switch (p) {
    case "spark":
      return [
        { label: "Punya satu mimpi dan alasannya", done: f.dream_why, href: "/goals" },
        { label: "Bergerak untuk mimpi di 3 hari berbeda", done: f.dream_days >= 3, href: "/today#mimpi", note: of(f.dream_days, 3) },
        { label: "Menulis arti sukses versi sendiri", done: f.success, href: "/my-life" },
      ];
    case "personal_mapping":
      return [
        { label: "Mengenali bekal diri (Tes Jalur Rezeki atau minat)", done: f.known, href: "/jalur-rezeki" },
        { label: "Mencatat uang masuk", done: f.income_months >= 1, href: "/keuangan" },
        { label: "Mengisi EClub 5 dari 7 hari", done: f.steady, href: "/today" },
      ];
    case "acquisition":
      return [
        { label: "Ada uang masuk di 2 bulan berbeda", done: f.income_months >= 2, href: "/keuangan", note: of(f.income_months, 2) },
        { label: "Sebulan uang masuk lebih besar dari uang keluar", done: f.surplus, href: "/income" },
        { label: "Punya satu target", done: f.target, href: "/target" },
      ];
    case "systemation":
      return [
        { label: "Uang tercatat 3 bulan", done: f.months >= 3, href: "/keuangan", note: of(f.months, 3) },
        { label: "Mulai mengisi dana darurat", done: f.emergency, href: "/income" },
        { label: "Punya 2 sumber uang masuk", done: f.sources >= 2, href: "/income", note: of(f.sources, 2) },
      ];
    case "transformation":
      return [
        { label: "3 bulan uang masuk lebih besar dari uang keluar", done: f.surplus_months >= 3, href: "/income", note: of(f.surplus_months, 3) },
        { label: "Satu mimpi sudah tercapai", done: f.achieved, href: "/goals" },
        { label: "Punya 3 sumber uang masuk", done: f.sources >= 3, href: "/income", note: of(f.sources, 3) },
      ];
    case "investation":
      return [
        { label: "Ada penghasilan dari aset atau investasi", done: f.passive, href: "/income" },
        { label: "Rutin berbagi", done: f.giving, href: "/keuangan" },
      ];
  }
}
export const nextOf = (p: Placement): Placement | null => PATH[PATH.indexOf(p) + 1] ?? null;
