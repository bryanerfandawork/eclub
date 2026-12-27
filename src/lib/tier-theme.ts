/**
 * Nuansa warna aplikasi per paket (Ridha, 27 Des 2026). Dasarnya tetap merah EClub:
 * Gratis = merah cerah dan putih, Plus = maroon dan emas (warna merek), Pro AI = merah anggur tua dan emas terang.
 * Warnanya ada di globals.css ([data-tier]). Di komponen cukup pakai bg-brand, text-brand, dst., jangan kode warna.
 */
export type AppTier = "free" | "plus" | "pro";

export const TIER_LOOK: Record<AppTier, { tag: string; name: string; color: string }> = {
  free: { tag: "GRATIS", name: "EClub Gratis", color: "merah cerah" },
  plus: { tag: "PLUS", name: "EClub Plus", color: "maroon dan emas" },
  pro: { tag: "PRO AI", name: "EClub Pro AI", color: "merah anggur dan emas terang" },
};

/** Tingkat yang dirayakan. Trial dibedakan supaya pindah dari trial ke Plus berbayar juga dirayakan. */
export type TierStep = "free" | "trial" | "plus" | "pro";
const ORDER: TierStep[] = ["free", "trial", "plus", "pro"];
export const stepRank = (s: unknown) => Math.max(0, ORDER.indexOf(s as TierStep));

export type TierMoment = { step: Exclude<TierStep, "free">; from: TierStep; until: string | null; ai: boolean };
