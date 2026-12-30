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
/** Laporan uang yang menunggu ACC (atau baru di-ACC). mine = saya yang memutuskan. Bertanda ? = baru ada sejak SQL 122. */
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
  status?: "pending" | "recorded";
  kind?: "in" | "out";
  date?: string;
  qris?: boolean;
  own?: boolean;
  cancel_ask?: string | null;
  cancel_reply?: string | null;
  member: boolean;
  proof: string | null;
};
/** Nilai pilihan "Masuk ke" untuk QRIS; selain itu nilainya id kantong usaha. */
export const ROUTE_PREFIX = "r:";
export const routeValue = (id: string) => `${ROUTE_PREFIX}${id}`;
export type TaskMoney = { id: string; kind: "in" | "out"; amount: number; note: string | null; pocket_name: string | null; created_by: string | null; created_at: string; status?: MoneyStatus; holder_id?: string | null; reason?: string | null; tx_id?: string | null } & {
  // SQL 122
  task_id?: string | null;
  route_id?: string | null;
  pocket_id?: string | null;
  category?: string | null;
  decided_by?: string | null;
  tx_date?: string | null;
  cancel_ask?: string | null;
  cancel_reply?: string | null;
};
/** pending = menunggu ACC, recorded = tercatat di buku, rejected = perlu revisi, cancelled = dibatalkan. Hanya `recorded` yang boleh dihitung sebagai uang. */
export type MoneyStatus = "pending" | "recorded" | "rejected" | "cancelled";

/** Satu item laporan uang dari form banyak baris. `to` = id kantong usaha atau `r:<id QRIS>`. */
export type MoneyRow = { dir: "in" | "out"; amount: number; note: string; to: string; category: string };
export const MONEY_ROWS_MAX = 30;

/** Baca JSON `money_items` dari form. Kembalikan pesan bila ada yang belum lengkap. */
export function readMoneyRows(raw: string): { rows: MoneyRow[]; error?: string } {
  let list: unknown;
  try {
    list = JSON.parse(raw || "[]");
  } catch {
    list = [];
  }
  const rows = (Array.isArray(list) ? list : []).map(
    (r): MoneyRow => ({
      dir: r?.dir === "in" ? "in" : "out",
      amount: Math.round(Number(r?.amount) || 0),
      note: String(r?.note ?? "").trim().slice(0, 200),
      to: String(r?.to ?? ""),
      category: String(r?.category ?? "lain").slice(0, 60) || "lain",
    }),
  );
  if (!rows.length) return { rows, error: "Isi minimal satu item uang." };
  if (rows.length > MONEY_ROWS_MAX) return { rows, error: `Maksimal ${MONEY_ROWS_MAX} item sekali kirim.` };
  for (const [i, r] of rows.entries()) {
    const at = rows.length > 1 ? `Item ${i + 1}: ` : "";
    if (r.amount <= 0) return { rows, error: `${at}isi jumlah uangnya.` };
    if (!r.note) return { rows, error: `${at}${r.dir === "in" ? "tulis uangnya dari apa, mis. penjualan 20 cup." : "tulis uangnya untuk apa, mis. beli sabun."}` };
    if (!/^(r:)?[0-9a-f-]{36}$/.test(r.to)) return { rows, error: `${at}${r.dir === "in" ? "pilih uangnya masuk ke mana." : "pilih dibayar dari kantong mana."}` };
  }
  return { rows };
}

/** Pertanyaan uang sedang aktif untuk aktivitas ini? */
export const moneyOn = (m: WsMoney | null): m is WsMoney => !!m && m.ask !== "off" && m.allowed && (m.pockets.length > 0 || (m.routes ?? []).length > 0);

/** Kategori yang boleh dipilih dari tugas (tanpa saldo awal, modal, pinjaman, cicilan: itu diatur di Keuangan). */
const SKIP = new Set(["saldo_awal", "lewat", "modal", "pinjaman_masuk", "bayar_pinjaman", "modal_kembali", "cicilan"]);
export function moneyCats(kind: BookKind, dir: "in" | "out"): Cat[] {
  return catList(kind === "business" ? "business" : "personal", dir, kind).filter((c) => !SKIP.has(c.key));
}
