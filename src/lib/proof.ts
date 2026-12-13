/**
 * Bukti wajib per poin checklist (SQL 068).
 * Di template & Tugas Rutin ditulis sebagai teks: "Foto etalase (bukti: foto)".
 */

export const PROOF_KINDS = {
  foto: { label: "Foto", icon: "📷", upload: true, accept: "image/*", hint: "Ambil / upload foto (bisa dibuka atasan tanpa minta izin)" },
  video: { label: "Video", icon: "🎥", upload: true, accept: "video/*", hint: "Upload video pendek, maks 50 MB (lebih panjang: tempel link)" },
  dokumen: { label: "Dokumen", icon: "📄", upload: true, accept: "application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,image/*", hint: "PDF, Word, Excel, PowerPoint, atau foto" },
  link: { label: "Link", icon: "🔗", upload: false, accept: "", hint: "Tempel link, mis. postingan Instagram / TikTok" },
  catatan: { label: "Catatan", icon: "📝", upload: false, accept: "", hint: "Tulis laporan singkat" },
  angka: { label: "Angka", icon: "🔢", upload: false, accept: "", hint: "Isi angka, mis. jumlah pengunjung / omzet" },
  lokasi: { label: "Lokasi", icon: "📍", upload: false, accept: "", hint: "Check-in lokasi dari HP (GPS)" },
} as const;

export type ProofKind = keyof typeof PROOF_KINDS;
export const PROOF_KIND_LIST = Object.keys(PROOF_KINDS) as ProofKind[];
export const isProofKind = (v: unknown): v is ProofKind => typeof v === "string" && v in PROOF_KINDS;

/**
 * Pengaturan poin yang ikut ke template & Tugas Rutin, ditulis di akhir teks poin (SQL 068/069):
 *   "Foto etalase (bukti: foto) (cc: @rina) (deadline: +1 hari)"
 * Database mengubahnya jadi kolom proof_kind, assignee_id (CC), plan_date (deadline relatif tanggal tugas).
 */
const TAG = /\s*\(\s*(bukti|cc|deadline)\s*:\s*([^()]*?)\s*\)\s*$/i;
const ALIAS: Record<string, ProofKind> = { file: "dokumen", teks: "catatan" };

export type LineMeta = { title: string; kind: ProofKind | null; cc: string | null; due: number | null };

/** Baca teks poin: judul + bukti + CC (@username / id) + deadline (+N hari dari tanggal tugas). */
export function parseLine(text: string): LineMeta {
  let t = text.trim();
  const out: LineMeta = { title: t, kind: null, cc: null, due: null };
  for (let n = 0; n < 4; n++) {
    const m = t.match(TAG);
    if (!m) break;
    const [key, val] = [m[1].toLowerCase(), m[2].trim()];
    if (key === "bukti") {
      const k = val.toLowerCase();
      const kind = ALIAS[k] ?? k;
      if (isProofKind(kind)) out.kind ??= kind;
    } else if (key === "cc") out.cc ??= val || null;
    else {
      const d = /hari (ini|itu)|^h$|^0$/i.test(val) ? 0 : Number(val.match(/\d+/)?.[0] ?? NaN);
      if (Number.isFinite(d)) out.due ??= Math.min(365, d);
    }
    t = t.replace(TAG, "").trim();
  }
  out.title = t;
  return out;
}

/** Susun lagi teks poin dari judul + pengaturannya. */
export function formatLine(m: { title: string; kind?: string | null; cc?: string | null; due?: number | null }) {
  const tags: string[] = [];
  if (isProofKind(m.kind)) tags.push(`(bukti: ${m.kind})`);
  if (m.cc) tags.push(`(cc: ${m.cc})`);
  if (m.due != null && m.due >= 0) tags.push(`(deadline: ${m.due === 0 ? "hari itu" : `+${m.due} hari`})`);
  // Baris maks. 160 huruf (batas Tugas Rutin): judul yang dipendekkan, pengaturannya tetap utuh.
  const room = 160 - tags.join(" ").length - (tags.length ? 1 : 0);
  return [m.title.trim().slice(0, Math.max(20, room)), ...tags].join(" ");
}

/** "Foto etalase (bukti: foto)" → { title: "Foto etalase", kind: "foto" }. */
export function splitProof(title: string): { title: string; kind: ProofKind | null } {
  const m = parseLine(title);
  return { title: m.title, kind: m.kind };
}

type Row = { title: string; proof_kind?: string | null };
/** Jenis bukti poin ini (kolom database, atau dari teks sebelum SQL 068 dijalankan). */
export const proofKindOf = (i: Row): ProofKind | null => (isProofKind(i.proof_kind) ? i.proof_kind : splitProof(i.title).kind);
/** Judul tanpa "(bukti: ...)", "(cc: ...)", "(deadline: ...)". */
export const plainTitle = (title: string) => parseLine(title).title;
/** Teks untuk template / Tugas Rutin. */
export const withProof = (title: string, kind: string | null | undefined) => {
  const m = parseLine(title);
  return isProofKind(kind) && !m.kind ? formatLine({ ...m, kind }) : title;
};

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
  return /\/storage\/v1\/object\/public\/bukti\//.test(value) ? "File bukti" : /drive\.google\.com/.test(value) ? "File di Google Drive" : value.replace(/^https?:\/\//, "").slice(0, 60);
}

/** Gambar kecil: foto di penyimpanan EClub (link langsung) atau di Google Drive (bukti lama). */
export function driveThumb(url: string | null | undefined): string | null {
  if (url && /\/storage\/v1\/object\/public\/bukti\/\S+\.(jpe?g|png|webp|gif)$/i.test(url)) return url;
  const m = url?.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{20,})/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w320` : null;
}
