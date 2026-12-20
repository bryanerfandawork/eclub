/** Linimasa ala Path (SQL 102): tipe & konstanta yang dipakai server dan HP. */

export type MomentKind = "thought" | "photo" | "checkin" | "with" | "media" | "sleep" | "wake" | "auto";
export type ReactionKey = "senang" | "tawa" | "kaget" | "sedih" | "cinta";
export type MediaType = "dengar" | "baca" | "nonton";
export type AutoKind = "mimpi_baru" | "mimpi_tercapai" | "lulus_langkah" | "aktivitas_baru" | "syukur" | "kebiasaan";

export const REACTIONS: { key: ReactionKey; emoji: string; label: string }[] = [
  { key: "senang", emoji: "😊", label: "Senang" },
  { key: "tawa", emoji: "😆", label: "Tertawa" },
  { key: "kaget", emoji: "😮", label: "Wah" },
  { key: "sedih", emoji: "😢", label: "Sedih" },
  { key: "cinta", emoji: "❤️", label: "Suka" },
];
export const reactionEmoji = (k: string) => REACTIONS.find((r) => r.key === k)?.emoji ?? "😊";

export const FEELINGS: { key: string; emoji: string; label: string }[] = [
  { key: "bahagia", emoji: "😄", label: "bahagia" },
  { key: "bersyukur", emoji: "🤲", label: "bersyukur" },
  { key: "semangat", emoji: "🔥", label: "semangat" },
  { key: "santai", emoji: "😌", label: "santai" },
  { key: "lelah", emoji: "😮‍💨", label: "lelah" },
  { key: "sedih", emoji: "🥺", label: "sedih" },
  { key: "rindu", emoji: "🥹", label: "rindu" },
  { key: "bangga", emoji: "🥳", label: "bangga" },
];
export const feelingOf = (k: string | null) => FEELINGS.find((f) => f.key === k) ?? null;

export const MEDIA: Record<MediaType, { emoji: string; verb: string }> = {
  dengar: { emoji: "🎵", verb: "Mendengarkan" },
  baca: { emoji: "📖", verb: "Membaca" },
  nonton: { emoji: "🎬", verb: "Menonton" },
};

export const AUTO_KINDS: { key: AutoKind; label: string; hint: string }[] = [
  { key: "mimpi_tercapai", label: "Mimpi tercapai", hint: "Saat Anda menandai mimpi tercapai" },
  { key: "lulus_langkah", label: "Lulus langkah", hint: "Sertifikat Perjalanan 5 Langkah" },
  { key: "syukur", label: "Syukur harian", hint: "Isi Jurnal Syukur hari ini" },
  { key: "kebiasaan", label: "Kebiasaan lengkap", hint: "Saat semua kebiasaan hari ini sudah dicentang" },
  { key: "mimpi_baru", label: "Mimpi baru", hint: "Judul mimpi yang baru ditulis (nominal tidak pernah tampil)" },
  { key: "aktivitas_baru", label: "Aktivitas baru", hint: "Nama aktivitas yang baru dibuat" },
];

/** Ikon & warna bulatan di garis waktu (palet EClub, bukan warna Path). */
export const KIND_STYLE: Record<MomentKind, { icon: string; bg: string }> = {
  thought: { icon: "💭", bg: "bg-brand" },
  photo: { icon: "📷", bg: "bg-heading" },
  checkin: { icon: "📍", bg: "bg-emerald-600" },
  with: { icon: "👥", bg: "bg-sky-600" },
  media: { icon: "🎵", bg: "bg-violet-600" },
  sleep: { icon: "🌙", bg: "bg-indigo-700" },
  wake: { icon: "☀️", bg: "bg-amber-500" },
  auto: { icon: "🏆", bg: "bg-gold" },
};

export const FRIEND_MAX = 150;

export type Person = { id: string; name: string; username: string | null; photo?: string };

export type Moment = {
  id: string;
  user_id: string;
  kind: MomentKind;
  body: string | null;
  feeling: string | null;
  media_type: MediaType | null;
  media_title: string | null;
  place_name: string | null;
  place_area: string | null;
  lat: number | null;
  lng: number | null;
  with_ids: string[];
  photo_url: string | null;
  auto_kind: string | null;
  visibility: "friends" | "private";
  created_at: string;
  reactions: { user_id: string; emoji: ReactionKey }[];
  comments: { id: string; user_id: string; body: string; created_at: string }[];
  seen: number;
};

export type Place = { ref: string; name: string; type: string; dist: number };

/** Waktu ala Path: Pagi / Siang / Sore / Malam (WIB). */
export function partOfDay(iso: string): string {
  const h = Number(new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }));
  return h < 11 ? "Pagi" : h < 15 ? "Siang" : h < 18 ? "Sore" : "Malam";
}

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} mnt`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} hr`;
  return new Date(iso).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: s > 300 * 86400 ? "numeric" : undefined });
}

/** Ubin peta OpenStreetMap (zoom 15) untuk kartu check-in. */
export function osmTile(lat: number, lng: number, z = 15) {
  const n = 2 ** z;
  const x = ((lng + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  return { url: `https://tile.openstreetmap.org/${z}/${Math.floor(x)}/${Math.floor(y)}.png`, fx: x % 1, fy: y % 1 };
}

export function distM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
