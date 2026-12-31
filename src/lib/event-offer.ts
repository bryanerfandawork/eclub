/** Event yang punya halaman penjualan sendiri: slug di tabel events → alamat halamannya (SQL 168). */
export const EVENT_PAGES: Record<string, string> = { "nyala-lagi": "/nyala-lagi" };
export const eventPage = (slug?: string | null) => (slug ? EVENT_PAGES[slug] : undefined);

export type EventTier = "solo" | "guided";
export const TIER_NAME: Record<EventTier, string> = { solo: "Mandiri", guided: "Didampingi" };
export const eventTier = (v: unknown): EventTier => (v === "guided" ? "guided" : "solo");

export type EventOffer = {
  id: string; title: string; starts_at: string; duration_min: number;
  price: number; plus_price: number; early_price: number | null; early_until: string | null;
  guided_price: number | null; guided_capacity: number | null; capacity: number | null;
  /** Kursi yang sudah lunas. */
  seats: number; guided_seats: number;
};

/** Untuk tampilan saja. Harga yang ditagih dihitung lagi di database (register_event). */
export function offerNow(e: EventOffer, now = Date.now()) {
  const early = e.early_price !== null && !!e.early_until && Date.parse(e.early_until) > now;
  return {
    early,
    price: early ? (e.early_price as number) : e.price,
    ended: Date.parse(e.starts_at) + e.duration_min * 60_000 < now,
    full: e.capacity !== null && e.seats >= e.capacity,
    guidedFull: e.guided_capacity !== null && e.guided_seats >= e.guided_capacity,
  };
}
