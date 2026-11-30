/** Kekayaan bersih: jenis aset, investasi & utang (SQL 032). Dipakai di server dan klien. */
export type AssetSide = "asset" | "debt";
export type AssetKind = "gold" | "deposit" | "bond" | "stock" | "fund" | "crypto" | "property" | "vehicle" | "equipment" | "receivable" | "other" | "loan" | "credit" | "debt_other";
export type AssetGroup = "invest" | "asset" | "debt";

export type Asset = {
  id: string;
  side: AssetSide;
  kind: AssetKind;
  name: string;
  quantity: number | null;
  unit: string | null;
  ticker: string | null;
  cost: number;
  value: number;
  rate: number | null;
  maturity_date: string | null;
  note: string | null;
  status: "active" | "closed";
  value_at: string;
  // Tagihan & piutang (SQL 037).
  party_type?: string | null;
  party_name?: string | null;
  party_wa?: string | null;
  principal?: number | null;
  installment?: number | null;
  tenor?: number | null;
  paid_count?: number;
  due_day?: number | null;
  /** Harga per unit terkini dari internet (Plus), bila tersedia. */
  live?: { price: number; value: number; source: string } | null;
};

export type KindInfo = { label: string; emoji: string; group: AssetGroup; unit?: string; qty?: boolean; hint: string; live?: "stock" | "gold" | "crypto" };

export const KINDS: Record<AssetKind, KindInfo> = {
  gold: { label: "Emas", emoji: "🥇", group: "invest", unit: "gram", qty: true, live: "gold", hint: "Emas batangan / perhiasan. Isi beratnya dalam gram. Nilainya mengikuti harga buyback Antam hari ini." },
  deposit: { label: "Deposito", emoji: "🏦", group: "invest", hint: "Isi bunga per tahun dan tanggal jatuh tempo, nanti diingatkan." },
  bond: { label: "Obligasi / SBN", emoji: "📜", group: "invest", hint: "ORI, SBR, ST, sukuk, obligasi korporasi. Isi kupon % per tahun dan tanggal jatuh tempo. Nilainya tetap sesuai pokok sampai jatuh tempo." },
  stock: { label: "Saham", emoji: "📈", group: "invest", unit: "lembar", qty: true, live: "stock", hint: "Isi kode saham (misal BBCA) dan jumlah lembar (1 lot = 100 lembar)." },
  fund: { label: "Reksa dana", emoji: "📊", group: "invest", unit: "unit", qty: true, hint: "Isi jumlah unit. Harga per unit (NAB) dilihat di aplikasi reksa dana Anda, lalu tekan Perbarui nilai sebulan sekali." },
  crypto: { label: "Kripto", emoji: "🪙", group: "invest", unit: "koin", qty: true, live: "crypto", hint: "Isi nama koin (misal bitcoin) dan jumlahnya." },
  property: { label: "Rumah / tanah", emoji: "🏠", group: "asset", hint: "Isi perkiraan harga jual saat ini." },
  vehicle: { label: "Kendaraan", emoji: "🛵", group: "asset", hint: "Isi perkiraan harga jual saat ini (cek harga bekas)." },
  equipment: { label: "Peralatan", emoji: "🔧", group: "asset", hint: "Laptop, mesin, peralatan usaha milik pribadi." },
  receivable: { label: "Piutang ke orang lain", emoji: "🤲", group: "asset", hint: "Uang Anda yang dipinjam orang lain. Dicatat di Tagihan & Piutang." },
  other: { label: "Aset lain", emoji: "🗃️", group: "asset", hint: "Barang berharga lainnya." },
  loan: { label: "Pinjaman / KPR / leasing", emoji: "🏛️", group: "debt", hint: "Isi sisa pokok utang saat ini." },
  credit: { label: "Kartu kredit / paylater", emoji: "💳", group: "debt", hint: "Isi tagihan yang belum dibayar." },
  debt_other: { label: "Utang lain", emoji: "📝", group: "debt", hint: "Pinjaman ke teman/keluarga, dll." },
};

export const GROUP_LABEL: Record<AssetGroup, string> = { invest: "Investasi", asset: "Aset lain", debt: "Utang" };

export const groupOf = (a: Pick<Asset, "kind">) => KINDS[a.kind]?.group ?? "asset";
/** Nilai yang dipakai: harga terkini (bila ada) atau nilai yang diisi sendiri. */
export const nowValue = (a: Asset) => (a.live ? a.live.value : a.value);
/** Untung/rugi belum terealisasi (masih di atas kertas). */
export const paperGain = (a: Asset) => (groupOf(a) === "invest" && a.cost > 0 ? nowValue(a) - a.cost : 0);

export function fmtQty(n: number | null | undefined) {
  if (n == null) return "";
  return Number(n).toLocaleString("id-ID", { maximumFractionDigits: 4 });
}
