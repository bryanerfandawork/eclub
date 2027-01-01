import "server-only";
import type { EventOffer } from "./event-offer";
import { createAdminClient } from "./supabase/admin";
import { isDemoMode } from "./supabase/config";

const DEMO: EventOffer = {
  id: "demo", title: "Nyala Lagi: Dari Stuck dan Pusing, Jadi Tahu Mulai dari Mana", starts_at: "2027-01-30T02:00:00Z", duration_min: 150,
  price: 149000, plus_price: 49000, early_price: 99000, early_until: "2027-01-20T17:00:00Z", guided_price: 249000, guided_capacity: 30, capacity: 100, seats: 0, guided_seats: 0,
};

/** Data event untuk halaman publik: hanya kolom yang aman (tanpa link Zoom / rekaman). null = belum ada atau SQL 168 belum dijalankan. */
export async function getEventOffer(slug: string): Promise<EventOffer | null> {
  if (isDemoMode) return DEMO;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("events")
    .select("id, title, starts_at, duration_min, price, plus_price, early_price, early_until, guided_price, guided_capacity, capacity")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  if (!data) return null;
  const count = (tier?: string) => {
    const q = admin.from("event_registrations").select("user_id", { count: "exact", head: true }).eq("event_id", data.id).eq("status", "confirmed");
    return tier ? q.eq("tier", tier) : q;
  };
  const [all, guided] = await Promise.all([count(), count("guided")]);
  return { ...(data as Omit<EventOffer, "seats" | "guided_seats">), seats: all.count ?? 0, guided_seats: guided.count ?? 0 };
}
