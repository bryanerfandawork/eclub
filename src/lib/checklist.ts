/**
 * Checklist bergrup (SQL 065). Judul grup disimpan sebagai poin dengan is_heading = true.
 * Di template & Tugas Rutin judul grup ditulis sebagai teks "# Konten" atau "#Konten".
 * Sebelum SQL 065 dijalankan, teks "# ..." tetap tampil sebagai judul grup (fallback).
 */
/** "# Konten" atau "#Konten" (tanpa spasi juga boleh). */
export const HEAD_RE = /^#+\s*(?=\S)/;

import { withProof } from "./proof";

type Row = { title: string; is_heading?: boolean | null; proof_kind?: string | null };

/** Poin ini judul grup? */
export const isHead = (i: Row) => !!i.is_heading || HEAD_RE.test(i.title);
/** Judul tanpa tanda "#". */
export const headText = (title: string) => title.replace(HEAD_RE, "").trim();
/** Bentuk teks untuk template / Tugas Rutin. */
export const toLine = (i: Row) => (isHead(i) ? `# ${headText(i.title)}` : withProof(i.title, i.proof_kind));
/** Hanya poin yang bisa dicentang (tanpa judul grup). */
export const checkable = <T extends Row>(list: T[]) => list.filter((i) => !isHead(i));

/** Kelompokkan: [{ head, items }]. Poin sebelum judul pertama masuk grup tanpa judul (head = null). */
export function groupItems<T extends Row>(list: T[]): { head: T | null; items: T[] }[] {
  const out: { head: T | null; items: T[] }[] = [];
  for (const i of list) {
    if (isHead(i)) out.push({ head: i, items: [] });
    else {
      if (!out.length) out.push({ head: null, items: [] });
      out[out.length - 1].items.push(i);
    }
  }
  return out;
}

/** Ringkasan teks untuk ditampilkan: "Konten: 2 poin · Kebersihan: 1 poin". */
export const linesSummary = (lines: string[]) => {
  const g = groupItems(lines.map((title) => ({ title })));
  return g.map((x) => (x.head ? `${headText(x.head.title)} (${x.items.length})` : `${x.items.length} poin`)).join(" · ");
};
