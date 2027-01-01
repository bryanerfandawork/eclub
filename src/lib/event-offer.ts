/** Event yang punya halaman penjualan sendiri: slug di tabel events → alamat halamannya (SQL 168). */
export const EVENT_PAGES: Record<string, string> = { "nyala-lagi": "/nyala-lagi" };
export const eventPage = (slug?: string | null) => (slug ? EVENT_PAGES[slug] : undefined);

/** Pilihan di Admin > Jadwal. */
export const EVENT_PAGE_NAMES: [slug: string, name: string][] = [["nyala-lagi", "Nyala Lagi (eclub.co.id/nyala-lagi)"]];

export type EventTier = "solo" | "guided";
export const TIER_NAME: Record<EventTier, string> = { solo: "Mandiri", guided: "Didampingi" };
export const eventTier = (v: unknown): EventTier => (v === "guided" ? "guided" : "solo");

export type EventBonus = "plus" | "pro";
export const BONUS_NAME: Record<EventBonus, string> = { plus: "EClub Plus 1 bulan", pro: "EClub Pro AI 1 bulan" };
/** Bonus milik peserta yang sudah membayar. need 0 = bisa langsung diaktifkan. */
export type MyEventBonus = { id: string; event_id: string | null; title: string; kind: EventBonus; need: number; done: number; from: string; claimed_at: string | null };

export type EventOffer = {
  id: string; title: string; starts_at: string; duration_min: number;
  price: number; plus_price: number; early_price: number | null; early_until: string | null;
  guided_price: number | null; guided_capacity: number | null; capacity: number | null;
  /** Bonus per paket (SQL 170). bonus_days = hari aktif yang diperlukan untuk bonus paket Mandiri. */
  bonus_solo: EventBonus | null; bonus_guided: EventBonus | null; bonus_days: number;
  /** Didampingi mendapat 1 sesi mentoring 1-on-1 (SQL 174). */
  guided_mentoring?: boolean;
  /** Kursi yang sudah lunas. */
  seats: number; guided_seats: number;
};

/** Jadwal yang ditawarkan: yang dipilih, lalu yang terdekat dan masih ada kursi, lalu yang terdekat. */
export const pickOffer = (list: EventOffer[], id?: string): EventOffer | null =>
  list.find((e) => e.id === id) ?? list.find((e) => !offerNow(e).full) ?? list[0] ?? null;

/** 150 menit = "2,5 jam". */
export const lamaJam = (min: number) => (min % 30 === 0 ? `${String(min / 60).replace(".", ",")} jam` : `${min} menit`);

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
