import type { Moment } from "./dream-daily";
import { REST_HREF } from "./rest";
import type { FeedPlan, PlanItem, Tick } from "./feed-plan";

/**
 * Panduan hari (Ridha, 1 Jan 2027): hari dibagi 4 bagian, dan "Sekarang ngapain?" menunjukkan satu hal saja.
 * Isinya TIDAK disimpan di sini. Semua diambil dari daftar yang sama dengan makanan Teman Tumbuh (FeedPlan) dan Acara,
 * jadi tidak ada yang diisi dua kali dan tidak ada yang berbeda. Hitungan murni, dipakai di server dan browser.
 */
export const PART_KEYS = ["pagi", "fokus", "tim", "malam"] as const;
export type PartKey = (typeof PART_KEYS)[number];
export const PARTS: Record<PartKey, { label: string; emoji: string; what: string }> = {
  pagi: { label: "Pagi", emoji: "🌤️", what: "Kebiasaan dan ibadah, lalu pilih yang penting" },
  fokus: { label: "Kerja fokus", emoji: "🎯", what: "Kerjakan yang penting lebih dulu" },
  tim: { label: "Urusan tim", emoji: "👥", what: "Tugas bersama, ACC, dan pesan" },
  malam: { label: "Malam", emoji: "🌙", what: "Catat uang, bersyukur, lalu istirahat" },
};
/** Belum ada urusan bersama orang lain: bagian ketiga cukup disebut siang sampai sore. */
export const partInfo = (k: PartKey, team: boolean) => (k === "tim" && !team ? { label: "Siang dan sore", emoji: "☀️", what: "Menyusul yang belum sempat, dengan santai" } : PARTS[k]);
/** Menit mulai tiap bagian (WIB). Plus boleh mengubahnya. */
export const START_MIN = [4 * 60, 8 * 60, 13 * 60, 18 * 60];
export const MAX_PICKS = 3;

export const validStarts = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === 4 && v.every((n, i) => Number.isInteger(n) && n >= 0 && n < 1440 && (i === 0 || n > v[i - 1]));

/** Sebelum bagian pertama dimulai masih dihitung malam. */
export function partAt(min: number, starts: number[] = START_MIN): PartKey {
  let at = 3;
  for (let i = 0; i < 4; i++) if (min >= starts[i]) at = i;
  return PART_KEYS[min < starts[0] ? 3 : at];
}

/** Waktu luang untuk langkah mimpi jatuh di bagian hari yang mana. */
export const MOMENT_PART: Record<Moment, PartKey> = { pagi: "pagi", siang: "fokus", sore: "tim", malam: "malam" };

export type GuideKind = "acara" | "pilih" | "mimpi" | "tugas" | "tagihan" | "pengingat" | "acc" | "kebiasaan" | "uang" | "syukur" | "tutup";
export type GuideItem = {
  id: string;
  kind: GuideKind;
  part: PartKey;
  title: string;
  note?: string;
  href: string;
  done: boolean;
  /** Salah satu hal penting pilihan hari ini. */
  pick?: boolean;
  late?: boolean;
  tick?: Tick;
  /** Cek lokasi kerja dulu (lihat PlanItem). */
  geo?: string;
  /** Acara: menit mulai dan selesai (WIB). Sepanjang hari = kosong. */
  from?: number;
  to?: number;
};

export type GuideInput = {
  plan: FeedPlan;
  picks: string[];
  events: { id: string; title: string; note?: string; href: string; done?: boolean; from?: number; to?: number }[];
  /** Dari menu Pengingat: jatuh tempo hari ini atau sudah lewat. */
  reminders: { id: string; title: string; late: boolean }[];
  /** Langkah mimpi yang sudah dijadwalkan hari ini, dan tawaran bila belum ada. */
  dream: { title: string; stepId: string | null; part: PartKey | null; offer: string | null } | null;
  /** Yang menunggu ACC saya. */
  acc: number;
  close: { can: boolean; closed: boolean } | undefined;
  /** Lewat tengah malam: istirahat disarankan paling dulu, hari yang baru belum ditagih. */
  late?: boolean;
};

/** Baris tambahan dari kerja nyata (jualan, ACC) bukan jadwal, jadi tidak ikut dipandu. */
const real = (i: PlanItem) => !i.id.startsWith("src-");
/** Tugas bersama orang lain. Aktivitas sendiri dicentang satu ketukan, jadi termasuk kerja fokus. */
const isTeam = (i: PlanItem) => i.href.startsWith("/tim/") && !(i.tick?.t === "tugas" && !i.tick.opens);

/** Yang bisa dipilih sebagai hal penting hari ini: rencana, tugas, dan poin yang belum selesai. */
export type DayChoice = { id: string; title: string; note?: string; /** Langkah untuk mimpi utama. */ dream?: boolean; late?: boolean };
export const choices = (plan: FeedPlan, step?: string | null): DayChoice[] =>
  [...plan.rencana.items.filter((i) => real(i) && !i.done).map((i) => ({ i, late: false })), ...plan.rencana.late.map((i) => ({ i, late: true }))]
    .map(({ i, late }) => ({ id: i.id, title: i.title, note: i.note, dream: i.id === step, late }))
    .sort((a, b) => Number(b.dream) - Number(a.dream));

/** Usulan AI hari ini (ai_notes, satu per hari). */
export type DayAi = { pesan: string; penting: { id: string; alasan: string }[] };

export function buildGuide(d: GuideInput): GuideItem[] {
  const out: GuideItem[] = [];
  for (const e of d.events) out.push({ id: e.id, kind: "acara", part: "fokus", title: e.title, note: e.note, href: e.href, done: !!e.done, from: e.from, to: e.to });
  const job = (i: PlanItem, late: boolean) => {
    const pick = d.picks.includes(i.id);
    const dream = i.id === d.dream?.stepId;
    out.push({
      id: i.id,
      kind: dream ? "mimpi" : "tugas",
      part: dream && d.dream?.part ? d.dream.part : pick || !isTeam(i) ? "fokus" : "tim",
      title: i.title,
      note: dream ? `Untuk ${d.dream!.title}` : i.note,
      href: i.href,
      geo: i.geo,
      done: i.done,
      pick,
      late,
      tick: i.tick,
    });
  };
  d.plan.rencana.items.filter(real).forEach((i) => job(i, false));
  d.plan.rencana.late.forEach((i) => job(i, true));
  if (d.dream && !d.dream.stepId && d.dream.offer) out.push({ id: "langkah", kind: "mimpi", part: d.dream.part ?? "fokus", title: d.dream.offer, note: `Untuk ${d.dream.title}`, href: "/today#mimpi", done: false });
  if (d.acc > 0) out.push({ id: "acc", kind: "acc", part: "tim", title: `Periksa ${d.acc} tugas yang menunggu ACC`, href: "/today#acc", done: false });
  for (const i of d.plan.kebiasaan.items.filter(real)) out.push({ id: i.id, kind: "kebiasaan", part: "pagi", title: i.title, note: i.note, href: i.href, done: i.done, tick: i.tick });
  for (const i of d.plan.uang.items) out.push({ id: i.id, kind: i.id === "catat" ? "uang" : "tagihan", part: i.id === "catat" ? "malam" : "fokus", title: i.title, note: i.note, href: i.href, done: i.done });
  for (const r of d.reminders) out.push({ id: `pengingat-${r.id}`, kind: "pengingat", part: "fokus", title: r.title, href: `/pengingat/${r.id}`, done: false, late: r.late });
  const sy = d.plan.syukur;
  out.push({ id: "syukur", kind: "syukur", part: "malam", title: "Tulis 3 hal yang disyukuri", note: sy.done > 0 && sy.done < sy.total ? `${sy.done}/${sy.total}` : undefined, href: "/kebiasaan?isi=syukur", done: sy.total > 0 && sy.done >= sy.total });
  if (d.late) out.push({ id: "tidur", kind: "tutup", part: "malam", title: "Istirahat dulu, sisanya nanti pagi", href: REST_HREF, done: false });
  else if (d.close?.can || d.close?.closed) out.push({ id: "tutup", kind: "tutup", part: "malam", title: d.close.closed ? "Hari ini sudah ditutup" : "Tutup hari ini, lalu istirahat", href: REST_HREF, done: d.close.closed });
  return out;
}

/** Acara tampil di bagian hari sesuai jamnya. */
export const placeEvents = (list: GuideItem[], starts: number[]) => list.map((i) => (i.kind === "acara" && i.from !== undefined ? { ...i, part: partAt(i.from, starts) } : i));

/** Acara dianggap mendesak 15 menit sebelum mulai sampai selesai. */
const SOON = 15;
const live = (i: GuideItem, now: number) => i.kind === "acara" && i.from !== undefined && now >= i.from - SOON && now < (i.to ?? i.from + 60);

function why(i: GuideItem, now: number): string {
  if (i.kind === "acara") return now < (i.from ?? 0) ? `Mulai ${i.from! - now} menit lagi` : "Sedang berlangsung";
  if (i.kind === "pilih") return "Supaya hari ini tidak sekadar sibuk";
  if (i.pick) return i.kind === "mimpi" ? "Pilihan penting hari ini, dan mendekatkan Anda ke mimpi" : "Salah satu hal penting pilihan Anda";
  if (i.kind === "mimpi") return "Satu langkah kecil, cukup 10 menit";
  if (i.kind === "tagihan") return "Jatuh tempo hari ini";
  if (i.kind === "pengingat") return i.late ? "Pengingat ini sudah lewat tanggalnya" : "Diingatkan untuk hari ini";
  if (i.kind === "acc") return "Ada anggota tim yang menunggu Anda";
  if (i.kind === "tutup") return i.id === "tidur" ? "Sudah lewat tengah malam" : "Sisanya boleh menunggu besok";
  if (i.late) return "Tertunda dari hari sebelumnya";
  if (i.kind === "kebiasaan") return "Kebiasaan kecil yang menjaga semangat";
  if (i.kind === "uang") return "Kurang dari satu menit";
  if (i.kind === "syukur") return "Menutup hari dengan hati ringan";
  return "Dijadwalkan hari ini";
}

export type NextUp = GuideItem & { why: string };

/** Urutan "Sekarang ngapain?". Yang pertama paling disarankan, sisanya untuk tombol "Yang lain dulu". */
export function nextUp(list: GuideItem[], now: number, starts: number[] = START_MIN): NextUp[] {
  const part = partAt(now, starts);
  const at = PART_KEYS.indexOf(part);
  // Sesudah hari ditutup tidak ada yang ditagih lagi.
  if (list.some((i) => i.kind === "tutup" && i.done)) return [];
  const open = list.filter((i) => !i.done && (i.kind !== "acara" || live(i, now)));
  const jobs = open.filter((i) => (i.kind === "tugas" || i.kind === "mimpi") && i.id !== "langkah");
  // Hanya ditawarkan pagi sampai kerja fokus, dan hanya bila memang ada yang perlu dipilih.
  if (at <= 1 && jobs.length > 1 && !list.some((i) => i.pick)) open.push({ id: "pilih", kind: "pilih", part, title: "Pilih 1 sampai 3 hal penting hari ini", href: "/panduan-hari#penting", done: false });
  const rank = (i: GuideItem) => {
    const p = PART_KEYS.indexOf(i.part);
    if (i.kind === "acara") return 0;
    if (i.kind === "pilih" || i.id === "tidur") return 1;
    if (part === "malam") {
      // Malam untuk menutup hari. Pekerjaan tidak didorong lagi kecuali memang dipilih untuk malam.
      if (p === 3) return i.kind === "tutup" ? 6 : i.kind === "mimpi" ? 2 : i.kind === "uang" ? 3 : 4;
      return i.kind === "kebiasaan" ? 5 : i.pick ? 7 : 8;
    }
    if (p === at) return i.pick ? 2 : i.kind === "tagihan" || i.kind === "pengingat" || i.kind === "acc" ? 3 : i.late ? 4 : 5;
    if (i.pick) return 6;
    if (p < at) return 7;
    return p === 3 ? 9 : 8;
  };
  return open
    .map((i, n) => ({ i, n, r: rank(i) }))
    .sort((a, b) => a.r - b.r || a.n - b.n)
    .map(({ i }) => ({ ...i, why: why(i, now) }));
}

export const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}.${String(min % 60).padStart(2, "0")}`;
