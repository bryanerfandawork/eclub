import { catList, type BookKind, type Cat } from "@/lib/finance";

/**
 * Uang dari tugas (SQL 070): satu buku keuangan (usaha / kas bersama) bisa terhubung ke beberapa aktivitas.
 * Saat tugas selesai, yang ditugaskan menjawab "Ada uang masuk/keluar?" → tercatat di buku itu.
 * Anggota hanya melihat NAMA kantong, tidak pernah saldo atau isi buku.
 */
export type MoneyAsk = "must" | "ask" | "off";
export const ASK_LABEL: Record<MoneyAsk, string> = { must: "Wajib dijawab", ask: "Ditanya saja (boleh dilewati)", off: "Mati" };
export type WsMoney = {
  book_id: string;
  book_name: string;
  book_kind: BookKind;
  ask: MoneyAsk;
  pocket_ids: string[] | null;
  pockets: { id: string; name: string; type: string }[];
  allowed: boolean;
};
export type TaskMoney = { id: string; kind: "in" | "out"; amount: number; note: string | null; pocket_name: string | null; created_by: string | null; created_at: string };

/** Pertanyaan uang sedang aktif untuk aktivitas ini? */
export const moneyOn = (m: WsMoney | null): m is WsMoney => !!m && m.ask !== "off" && m.allowed && m.pockets.length > 0;

/** Kategori yang boleh dipilih dari tugas (tanpa saldo awal, modal, cicilan: itu diatur di Keuangan). */
const SKIP = new Set(["saldo_awal", "modal", "cicilan"]);
export function moneyCats(kind: BookKind, dir: "in" | "out"): Cat[] {
  return catList(kind === "business" ? "business" : "personal", dir, kind).filter((c) => !SKIP.has(c.key));
}
