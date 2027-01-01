import "server-only";
import type { EventOffer } from "./event-offer";
import { createAdminClient } from "./supabase/admin";
import { isDemoMode } from "./supabase/config";

const DEMO: EventOffer = {
  id: "demo", title: "Nyala Lagi: Dari Stuck dan Pusing, Jadi Tahu Mulai dari Mana", starts_at: "2027-01-30T02:00:00Z", duration_min: 150,
  price: 199000, plus_price: 119000, early_price: 149000, early_until: "2027-01-20T17:00:00Z", guided_price: 349000, guided_capacity: 10, capacity: 100, bonus_solo: "plus", bonus_guided: "plus", bonus_days: 7, guided_mentoring: true, seats: 0, guided_seats: 0,
};

/**
 * Jadwal yang akan datang untuk satu halaman acara, yang terdekat lebih dulu. Hanya kolom yang aman (tanpa link Zoom / rekaman).
 * Kosong = belum ada jadwal baru. Angkatan baru cukup dibuat di Admin > Jadwal dengan slug yang sama.
 */
export async function getEventOffers(slug: string): Promise<EventOffer[]> {
  if (isDemoMode) return [DEMO, { ...DEMO, id: "demo2", starts_at: "2027-02-27T02:00:00Z", early_until: "2027-02-17T17:00:00Z" }];
  const admin = createAdminClient();
  if (!admin) return [];
  const cols = "id, title, starts_at, duration_min, price, plus_price, early_price, early_until, guided_price, guided_capacity, capacity";
  const read = (c: string) =>
    admin.from("events").select(c).eq("slug", slug).eq("published", true).gt("starts_at", new Date(Date.now() - 86_400_000).toISOString()).order("starts_at").limit(6);
  const bonus = `${cols}, bonus_solo, bonus_guided, bonus_days`;
  // Kolom guided_mentoring baru ada sesudah SQL 174.
  const next = await read(`${bonus}, guided_mentoring`);
  const res = next.error ? await read(bonus) : next;
  // Sebelum SQL 170 jalan, kolom bonus belum ada: halaman tetap buka tanpa bonus.
  const data = res.error ? ((await read(cols)).data as unknown as object[] | null)?.map((e) => ({ ...e, bonus_solo: null, bonus_guided: null, bonus_days: 0 })) : res.data;
  const rows = ((data ?? []) as unknown as Omit<EventOffer, "seats" | "guided_seats">[]).filter((e) => Date.parse(e.starts_at) + e.duration_min * 60_000 > Date.now());
  return Promise.all(
    rows.map(async (e) => {
      const count = (tier?: string) => {
        const q = admin.from("event_registrations").select("user_id", { count: "exact", head: true }).eq("event_id", e.id).eq("status", "confirmed");
        return tier ? q.eq("tier", tier) : q;
      };
      const [all, guided] = await Promise.all([count(), count("guided")]);
      return { ...e, seats: all.count ?? 0, guided_seats: guided.count ?? 0 };
    }),
  );
}

/** Harga umum satu sesi mentoring yang berlaku sekarang (SQL 174). 0 = belum diatur atau sedang tidak dibuka. */
export async function getMentoringPrice(): Promise<number> {
  if (isDemoMode) return 499000;
  const { data } = (await createAdminClient()?.from("mentoring_schedule").select("price, intro_price, intro_until").eq("active", true).maybeSingle()) ?? { data: null };
  if (!data) return 0;
  return data.intro_price && data.intro_until && Date.parse(data.intro_until) > Date.now() ? data.intro_price : data.price;
}
