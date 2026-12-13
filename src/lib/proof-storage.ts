/** Folder publik "bukti" di penyimpanan EClub (SQL 080). Dipakai server + HP. */
export const PROOF_BUCKET = "bukti";
/** Batas penyimpanan Supabase per file (paket gratis: 50 MB). */
export const PROOF_MAX_MB = 50;
export const PROOF_TYPES = [
  "image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif",
  "application/pdf",
  "video/mp4", "video/quicktime", "video/webm", "video/3gpp",
  "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
/** Link file bukti di penyimpanan EClub. */
export const isStoredProof = (url: string | null | undefined) => !!url && /\/storage\/v1\/object\/public\/bukti\//.test(url);
export const isImageUrl = (url: string | null | undefined) => !!url && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url);
