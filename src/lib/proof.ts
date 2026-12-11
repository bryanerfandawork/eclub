/**
 * Bukti wajib per poin checklist (SQL 068).
 * Di template & Tugas Rutin ditulis sebagai teks: "Foto etalase (bukti: foto)".
 */

export const PROOF_KINDS = {
  foto: { label: "Foto", icon: "📷", upload: true, accept: "image/*", hint: "Ambil / upload foto (masuk ke Google Drive Anda)" },
  video: { label: "Video", icon: "🎥", upload: true, accept: "video/*", hint: "Upload video pendek (masuk ke Google Drive Anda)" },
  dokumen: { label: "Dokumen", icon: "📄", upload: true, accept: "application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,image/*", hint: "PDF, Word, Excel, dll. (masuk ke Google Drive Anda)" },
  link: { label: "Link", icon: "🔗", upload: false, accept: "", hint: "Tempel link, mis. postingan Instagram / TikTok" },
  catatan: { label: "Catatan", icon: "📝", upload: false, accept: "", hint: "Tulis laporan singkat" },
  angka: { label: "Angka", icon: "🔢", upload: false, accept: "", hint: "Isi angka, mis. jumlah pengunjung / omzet" },
  lokasi: { label: "Lokasi", icon: "📍", upload: false, accept: "", hint: "Check-in lokasi dari HP (GPS)" },
} as const;

export type ProofKind = keyof typeof PROOF_KINDS;
export const PROOF_KIND_LIST = Object.keys(PROOF_KINDS) as ProofKind[];
export const isProofKind = (v: unknown): v is ProofKind => typeof v === "string" && v in PROOF_KINDS;

const SUFFIX = /\s*\(\s*bukti\s*:\s*(foto|video|dokumen|file|link|catatan|teks|angka|lokasi)\s*\)\s*$/i;
const ALIAS: Record<string, ProofKind> = { file: "dokumen", teks: "catatan" };

/** "Foto etalase (bukti: foto)" → { title: "Foto etalase", kind: "foto" }. */
export function splitProof(title: string): { title: string; kind: ProofKind | null } {
  const m = title.match(SUFFIX);
  if (!m) return { title, kind: null };
  const k = m[1].toLowerCase();
  return { title: title.replace(SUFFIX, "").trim(), kind: (ALIAS[k] ?? k) as ProofKind };
}

type Row = { title: string; proof_kind?: string | null };
/** Jenis bukti poin ini (kolom database, atau dari teks sebelum SQL 068 dijalankan). */
export const proofKindOf = (i: Row): ProofKind | null => (isProofKind(i.proof_kind) ? i.proof_kind : splitProof(i.title).kind);
/** Judul tanpa "(bukti: ...)". */
export const plainTitle = (title: string) => splitProof(title).title;
/** Teks untuk template / Tugas Rutin. */
export const withProof = (title: string, kind: string | null | undefined) => (isProofKind(kind) && !SUFFIX.test(title) ? `${title} (bukti: ${kind})` : title);

const num = (v: string) => Number(v.replace(/\./g, "").replace(",", "."));

/** Cek & rapikan isi bukti. Hasil: { value } atau { error }. */
export function checkProof(kind: ProofKind, raw: string): { value?: string; error?: string } {
  const v = raw.trim().slice(0, 2000);
  if (!v) return { error: "Isi buktinya dulu." };
  if (PROOF_KINDS[kind].upload || kind === "link") {
    if (!/^https:\/\/\S+$/.test(v) || v.length > 500) return { error: "Link bukti harus diawali https://" };
    return { value: v };
  }
  if (kind === "angka") {
    const clean = v.replace(/[^\d.,-]/g, "");
    if (!clean || Number.isNaN(num(clean))) return { error: "Isi dengan angka, mis. 25 atau 1.500.000" };
    return { value: v.slice(0, 60) };
  }
  if (kind === "lokasi") {
    if (!/^-?\d{1,2}\.\d+,\s*-?\d{1,3}\.\d+/.test(v)) return { error: "Lokasi belum terbaca. Tekan Check-in lokasi lagi." };
    return { value: v.slice(0, 120) };
  }
  if (v.length < 3) return { error: "Catatannya terlalu pendek." };
  return { value: v };
}

/** Link untuk membuka bukti (file/link → link itu; lokasi → Google Maps). */
export function proofHref(kind: string | null | undefined, value: string | null | undefined): string | null {
  if (!value) return null;
  if (kind === "lokasi") {
    const m = value.match(/^(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    return m ? `https://www.google.com/maps?q=${m[1]},${m[2]}` : null;
  }
  return /^https:\/\/\S+$/.test(value) ? value : null;
}

/** Teks singkat bukti untuk daftar / laporan. */
export function proofText(kind: string | null | undefined, value: string | null | undefined): string {
  if (!value) return "";
  if (kind === "lokasi") return `Check-in ${value}`;
  if (kind === "angka" || kind === "catatan") return value;
  return /drive\.google\.com/.test(value) ? "File di Google Drive" : value.replace(/^https?:\/\//, "").slice(0, 60);
}

/** Gambar kecil untuk foto di Google Drive (file dibagikan "siapa pun yang punya link"). */
export function driveThumb(url: string | null | undefined): string | null {
  const m = url?.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{20,})/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w320` : null;
}
