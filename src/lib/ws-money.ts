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
  /** QRIS / rekening yang uangnya masuk ke kantong pribadi pemegangnya (SQL 121). Tidak ada sebelum SQL dijalankan. */
  routes?: MoneyRoute[];
  route_ids?: string[] | null;
};
/** Yang dilihat tim: hanya nama QRIS + nama depan pemegangnya. */
export type MoneyRoute = { id: string; name: string; holder: string };
/** Yang dilihat pemilik/pengelola buku. Kantong pribadi hanya terisi untuk pemegangnya sendiri. */
export type BookRoute = MoneyRoute & { book_id: string; mine: boolean; live: boolean; pocket_id: string | null; personal_id: string | null; personal_name: string | null };
/** Laporan uang masuk yang menunggu ACC pemegang rekening. mine = saya yang memutuskan. */
export type PendingMoney = {
  id: string;
  mine: boolean;
  amount: number;
  note: string | null;
  route: string | null;
  at: string;
  book_id: string | null;
  book: string | null;
  ws: string;
  ws_name: string;
  task: string | null;
  title: string | null;
  who: string;
  holder: string;
  personal: string | null;
  member: boolean;
  proof: string | null;
};
/** Nilai pilihan "Masuk ke" untuk QRIS; selain itu nilainya id kantong usaha. */
export const ROUTE_PREFIX = "r:";
export const routeValue = (id: string) => `${ROUTE_PREFIX}${id}`;
export type TaskMoney = { id: string; kind: "in" | "out"; amount: number; note: string | null; pocket_name: string | null; created_by: string | null; created_at: string; status?: "pending" | "recorded" | "rejected"; holder_id?: string | null; reason?: string | null; tx_id?: string | null };

/** Pertanyaan uang sedang aktif untuk aktivitas ini? */
export const moneyOn = (m: WsMoney | null): m is WsMoney => !!m && m.ask !== "off" && m.allowed && (m.pockets.length > 0 || (m.routes ?? []).length > 0);

/** Kategori yang boleh dipilih dari tugas (tanpa saldo awal, modal, cicilan: itu diatur di Keuangan). */
const SKIP = new Set(["saldo_awal", "modal", "cicilan"]);
export function moneyCats(kind: BookKind, dir: "in" | "out"): Cat[] {
  return catList(kind === "business" ? "business" : "personal", dir, kind).filter((c) => !SKIP.has(c.key));
}
