import "server-only";
import { cache } from "react";
import { todayJakarta } from "./format";
import { getEvents, getMentoring } from "./schedule";
import { getMyShift } from "./shift-server";
import { isDemoMode } from "./supabase/config";
import type { Jadwal } from "./jadwal";

const end = (iso: string, min: number) => new Date(Date.parse(iso) + min * 60_000).toISOString();

/**
 * Jadwal dari fitur lain: event EClub yang sudah didaftari, mentoring yang sudah pasti, dan shift toko.
 * Hanya dibaca. Tidak disalin ke tabel Acara, jadi perubahan di fitur asalnya langsung terlihat di semua tempat.
 */
const getJadwalAll = cache(async (): Promise<Jadwal[]> => {
  if (isDemoMode) {
    const at = (n: number, t: string) => new Date(`${todayJakarta(n)}T${t}:00+07:00`).toISOString();
    return [
      { id: "shift-demo", kind: "shift", icon: "🏪", title: "Shift Pagi", note: "Toko Hijau", starts_at: at(1, "08:00"), ends_at: at(1, "15:00"), href: "/shift", done: false },
      { id: "event-demo", kind: "event", icon: "🎟️", title: "Menemukan Spark", note: "Event EClub, Anda terdaftar", starts_at: at(2, "19:00"), ends_at: at(2, "20:30"), href: "/event", done: false },
    ];
  }
  const [events, mentoring, shift] = await Promise.all([getEvents().catch(() => null), getMentoring().catch(() => null), getMyShift().catch(() => null)]);
  const out: Jadwal[] = [];
  for (const e of events ?? []) if (e.registered) out.push({ id: `event-${e.id}`, kind: "event", icon: "🎟️", title: e.title, note: "Event EClub, Anda terdaftar", starts_at: e.starts_at, ends_at: end(e.starts_at, e.duration_min), href: "/event", done: false });
  for (const m of mentoring?.mine ?? []) if (m.status === "confirmed" || m.status === "done") out.push({ id: `mentoring-${m.id}`, kind: "mentoring", icon: "🧑‍🏫", title: m.topic, note: `Mentoring dengan ${m.mentor}`, starts_at: m.starts_at, ends_at: end(m.starts_at, m.duration_min), href: "/mentoring", done: m.status === "done" });
  for (const s of shift?.shops ?? [])
    for (const d of s.mine_days)
      out.push({ id: `shift-${d.plan}-${d.day}`, kind: "shift", icon: "🏪", title: `Shift ${s.plans.find((p) => p.id === d.plan)?.name ?? ""}`.trim(), note: [s.name, d.duty].filter(Boolean).join(" · "), starts_at: new Date(d.starts).toISOString(), ends_at: new Date(d.ends).toISOString(), href: "/shift", done: d.done });
  return out.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
});

/** Jadwal yang mulai di antara from..to (ISO). */
export async function getJadwal(from: string, to: string): Promise<Jadwal[]> {
  const a = Date.parse(from);
  const b = Date.parse(to);
  return (await getJadwalAll()).filter((j) => Date.parse(j.starts_at) >= a && Date.parse(j.starts_at) < b);
}
