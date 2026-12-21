/** Diary / Buku Harian (SQL 104). Dipakai server & klien. */
import type { CSSProperties } from "react";

export type DiaryPaper = { key: string; label: string; free?: boolean; bg: string; ink: string; style: CSSProperties };

const LINE = "#d9c7b8";
/** Desain kertas. Gratis: Bergaris & Polos. Plus: semua. */
export const PAPERS: DiaryPaper[] = [
  { key: "garis", label: "Bergaris", free: true, bg: "#fffdf8", ink: "#2b1d1a", style: { backgroundColor: "#fffdf8", backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent 31px, ${LINE} 31px, ${LINE} 32px)`, backgroundPosition: "0 16px", lineHeight: "32px" } },
  { key: "polos", label: "Polos", free: true, bg: "#ffffff", ink: "#2b1d1a", style: { backgroundColor: "#ffffff", lineHeight: "28px" } },
  { key: "titik", label: "Titik-titik", bg: "#fffdf8", ink: "#2b1d1a", style: { backgroundColor: "#fffdf8", backgroundImage: `radial-gradient(${LINE} 1.2px, transparent 1.3px)`, backgroundSize: "20px 20px", lineHeight: "28px" } },
  { key: "kotak", label: "Kotak-kotak", bg: "#fbfdff", ink: "#1f2a37", style: { backgroundColor: "#fbfdff", backgroundImage: "linear-gradient(#dbe6f2 1px, transparent 1px), linear-gradient(90deg, #dbe6f2 1px, transparent 1px)", backgroundSize: "22px 22px", lineHeight: "28px" } },
  { key: "lawas", label: "Kertas lawas", bg: "#f4e7cf", ink: "#3d2a14", style: { backgroundColor: "#f4e7cf", backgroundImage: "radial-gradient(ellipse at top left, rgba(160,110,50,.18), transparent 60%), radial-gradient(ellipse at bottom right, rgba(160,110,50,.2), transparent 55%)", lineHeight: "30px" } },
  { key: "pastel", label: "Pastel", bg: "#fdf0f3", ink: "#4a2433", style: { backgroundColor: "#fdf0f3", backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, #f3cdd8 31px, #f3cdd8 32px)", backgroundPosition: "0 16px", lineHeight: "32px" } },
  { key: "malam", label: "Malam", bg: "#1d1416", ink: "#f3e6dc", style: { backgroundColor: "#1d1416", backgroundImage: "radial-gradient(rgba(255,255,255,.08) 1px, transparent 1.2px)", backgroundSize: "26px 26px", lineHeight: "30px" } },
];

export const paperOf = (key: string | null | undefined) => PAPERS.find((p) => p.key === key) ?? PAPERS[0];

export const MOODS: { key: string; emoji: string; label: string }[] = [
  { key: "senang", emoji: "😄", label: "Senang" },
  { key: "syukur", emoji: "🥰", label: "Bersyukur" },
  { key: "tenang", emoji: "😌", label: "Tenang" },
  { key: "biasa", emoji: "😐", label: "Biasa" },
  { key: "lelah", emoji: "😮‍💨", label: "Lelah" },
  { key: "sedih", emoji: "😢", label: "Sedih" },
  { key: "cemas", emoji: "😟", label: "Cemas" },
  { key: "marah", emoji: "😠", label: "Kesal" },
];

export const moodOf = (key: string | null | undefined) => MOODS.find((m) => m.key === key) ?? null;

export type DiaryEntry = { id: string; title: string | null; body: string; mood: string | null; paper: string; pinned: boolean; entry_at: string; updated_at: string; kind?: "tulis" | "kreatif"; thumb?: string | null };

export type DiaryStatus = { ready: boolean; hasPin: boolean; open: boolean; until: string | null; waitUntil: string | null; paper: string };

/** "Sabtu, 20 Des 2026 · 21.05" dalam WIB. */
export function diaryWhen(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  const time = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  return `${day} · ${time}`;
}

/** Nilai untuk <input type="datetime-local"> dalam WIB. */
export function toLocalInput(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  return d.toISOString().slice(0, 16);
}

/** Dari <input type="datetime-local"> (WIB) ke ISO. */
export function fromLocalInput(v: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(v + ":00+07:00").toISOString() : null;
}
