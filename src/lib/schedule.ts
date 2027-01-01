import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

export type Slot = { id: string; mentor: string; topic: string; starts_at: string; duration_min: number; price: number; plus_price: number; list_price?: number; /** Member punya sesi yang bisa dipakai di jadwal ini (SQL 174). */ owned?: boolean };
/** Sesi yang belum dipakai. until kosong = tanpa batas. */
export type MentoringCredit = { title: string | null; from: string | null; until?: string | null };
export type Mentoring = { slots: Slot[]; mine: MyBooking[]; intro_until?: string | null; credits?: MentoringCredit[] };
export type MyBooking = Slot & { status: string; goal: string | null; order_id: string | null; order_status: string | null; meet_link: string | null };
export type EventItem = {
  id: string; title: string; description: string | null; speaker: string | null; starts_at: string; duration_min: number;
  price: number; plus_price: number; capacity: number | null; seats: number; registered: boolean; meet_link: string | null; recording_url: string | null; regency?: string | null; location?: string | null;
  slug?: string | null; tier?: string | null; guided_price?: number | null; materials_url?: string | null;
};

const at = (days: number, hour: number) => {
  const d = new Date(Date.now() + days * 86_400_000);
  d.setUTCHours(hour - 7, 0, 0, 0);
  return d.toISOString();
};

async function getMentoringRaw(): Promise<Mentoring | null> {
  if (isDemoMode)
    return {
      slots: [1, 2, 3, 4, 5, 6, 7].flatMap((d) => [13, 14, 20, 21].map((h) => ({ id: `s${d}-${h}`, mentor: "Bryan Erfanda Putra", topic: "Mentoring 1-on-1", starts_at: at(d, h), duration_min: 60, price: 499000, plus_price: 399000, list_price: 750000, owned: d > 5 }))),
      credits: [{ title: "Nyala Lagi: Dari Stuck dan Pusing, Jadi Tahu Mulai dari Mana", from: at(6, 9).slice(0, 10), until: at(36, 9).slice(0, 10) }],
      intro_until: "2027-01-31T17:00:00Z",
      mine: [],
    };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mentoring_overview");
  return error ? null : (data as Mentoring);
}
export const getMentoring = cache(getMentoringRaw);

/** Kartu pengingat di Hari ini dan Event. */
export async function getMyMentoringCredits(): Promise<MentoringCredit[]> {
  if (isDemoMode) return [{ title: "Nyala Lagi: Dari Stuck dan Pusing, Jadi Tahu Mulai dari Mana", from: at(-3, 9).slice(0, 10), until: at(27, 9).slice(0, 10) }];
  const { data, error } = await (await createClient()).rpc("my_mentoring_credits");
  return error ? [] : ((data as MentoringCredit[]) ?? []);
}

async function getEventsRaw(): Promise<EventItem[] | null> {
  if (isDemoMode)
    return [
      { id: "e1", title: "Menemukan Spark: kenapa usaha terasa jalan di tempat", description: "Webinar 90 menit tentang menemukan kembali cita-cita sebagai bahan bakar usaha, plus sesi tanya jawab.", speaker: "Bryan", starts_at: at(6, 19), duration_min: 90, price: 49000, plus_price: 0, capacity: 100, seats: 37, registered: false, meet_link: null, recording_url: null },
      { id: "demo", slug: "nyala-lagi", title: "Nyala Lagi: Dari Stuck dan Pusing, Jadi Tahu Mulai dari Mana", description: "Pelatihan pengembangan diri untuk Anda yang merasa stuck.", speaker: "Bryan Erfanda Putra", starts_at: at(29, 9), duration_min: 150, price: 149000, plus_price: 119000, guided_price: 349000, capacity: 100, seats: 0, registered: false, meet_link: null, recording_url: null },
    ];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("events_overview");
  return error ? null : (data as EventItem[]);
}
export const getEvents = cache(getEventsRaw);

export function jam(iso: string) {
  return new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";
}
export function hari(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}
