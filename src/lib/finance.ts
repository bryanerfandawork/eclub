export type Wallet = "personal" | "business";
export type TxKind = "in" | "out" | "transfer";
export type Tx = { detail?: string | null; proof_url?: string | null; payer_label?: string | null; link_id?: string | null; book_id?: string | null; user_id?: string; source?: string; id: string; wallet: Wallet; kind: TxKind; to_wallet: Wallet | null; amount: number; category: string; note: string | null; tx_date: string; pocket_id?: string | null; to_pocket_id?: string | null };
export type Cat = { key: string; label: string; emoji: string };

export type BookKind = "business" | "family" | "fund";
export type BookRole = "owner" | "manager" | "recorder";
/** Buku keuangan bersama (SQL 029). Pribadi bukan buku: selalu rahasia. */
export type Book = { id: string; kind: BookKind; name: string; owner_id: string; owner_name: string | null; role: BookRole; status: "invited" | "active"; pocket_ids: string[] | null; owner_plus: boolean; workspace_id: string | null; members: number; mine: boolean; managed?: boolean };
export const BOOK_EMOJI: Record<BookKind, string> = { business: "🏪", family: "👨‍👩‍👧", fund: "📒" };
export const BOOK_KIND_LABEL: Record<BookKind, string> = { business: "Usaha", family: "Keluarga", fund: "Kas bersama / titipan" };
/** Uang yang saya kelola tapi bukan milik saya: kas bersama, atau usaha yang "hanya dikelola" (SQL 036). */
export const isEntrusted = (b: Pick<Book, "kind" | "managed">) => b.kind === "fund" || !!b.managed;
export const bookKindLabel = (b: Pick<Book, "kind" | "managed">) => (b.kind === "business" && b.managed ? "Usaha · hanya dikelola" : BOOK_KIND_LABEL[b.kind]);
export const ROLE_LABEL: Record<BookRole, string> = { owner: "Pemilik", manager: "Pengelola", recorder: "Pencatat" };
export const bookWallet = (k: BookKind): Wallet => (k === "business" ? "business" : "personal");

/** Kategori yang terhubung ke catatan lain (investasi, utang). Diubah lewat halamannya, bukan dari Riwayat. */
export const LINKED_CATS = ["aset_beli", "aset_jual", "utang_masuk", "utang_bayar", "piutang_beri", "piutang_terima", "talangan_ganti"];
/** Halaman tempat nominal catatan terhubung diatur. */
export const linkedHref = (category: string, bookId?: string | null) => (category === "talangan_ganti" ? "/bisnis/gaji" : category.startsWith("aset_") ? "/keuangan/kekayaan" : `/keuangan/tagihan${bookId ? `?b=${bookId}` : ""}`);

export const WALLET_LABEL: Record<Wallet, string> = { personal: "Pribadi", business: "Usaha" };

export const CATEGORIES: Record<Wallet, { out: Cat[]; in: Cat[] }> = {
  personal: {
    out: [
      { key: "makan", label: "Makan & minum", emoji: "🍜" },
      { key: "belanja", label: "Belanja harian", emoji: "🛒" },
      { key: "tagihan", label: "Rumah & tagihan", emoji: "🏠" },
      { key: "transport", label: "Transportasi", emoji: "🚗" },
      { key: "pulsa", label: "Pulsa & internet", emoji: "📱" },
      { key: "kesehatan", label: "Kesehatan", emoji: "💊" },
      { key: "pendidikan", label: "Pendidikan", emoji: "🎓" },
      { key: "keluarga", label: "Keluarga", emoji: "👨‍👩‍👧" },
      { key: "hiburan", label: "Hiburan", emoji: "🎉" },
      { key: "pakaian", label: "Pakaian & aksesoris", emoji: "👕" },
      { key: "perawatan", label: "Perawatan diri", emoji: "💇" },
      { key: "rumah_tangga", label: "Perlengkapan rumah", emoji: "🧹" },
      { key: "anak", label: "Kebutuhan anak", emoji: "🧸" },
      { key: "langganan", label: "Langganan & aplikasi", emoji: "📺" },
      { key: "kendaraan", label: "Servis & pajak kendaraan", emoji: "🛵" },
      { key: "asuransi", label: "Asuransi", emoji: "🛡️" },
      { key: "hadiah", label: "Hadiah & kondangan", emoji: "🎁" },
      { key: "sedekah", label: "Sedekah & donasi", emoji: "🤲" },
      { key: "cicilan", label: "Cicilan & utang", emoji: "💳" },
      { key: "tabungan", label: "Tabungan & mimpi", emoji: "🐷" },
      { key: "lewat", label: "Uang lewat", emoji: "📨" },
      { key: "lain", label: "Lainnya", emoji: "📦" },
    ],
    in: [
      { key: "gaji", label: "Gaji", emoji: "💼" },
      { key: "bonus", label: "Bonus & hadiah", emoji: "🎁" },
      { key: "sampingan", label: "Penghasilan sampingan", emoji: "🧑‍💻" },
      { key: "investasi", label: "Hasil investasi", emoji: "📈" },
      { key: "lewat", label: "Uang lewat", emoji: "📨" },
      { key: "saldo_awal", label: "Saldo awal", emoji: "💰" },
      { key: "lain", label: "Lainnya", emoji: "➕" },
    ],
  },
  business: {
    out: [
      { key: "bahan", label: "Bahan baku & stok", emoji: "🧺" },
      { key: "gaji_karyawan", label: "Gaji karyawan", emoji: "👷" },
      { key: "sewa", label: "Sewa tempat", emoji: "🏪" },
      { key: "utilitas", label: "Listrik, air & internet", emoji: "⚡" },
      { key: "kemasan", label: "Kemasan", emoji: "🥡" },
      { key: "marketing", label: "Marketing & iklan", emoji: "📣" },
      { key: "ongkir", label: "Ongkir & transport", emoji: "🚚" },
      { key: "peralatan", label: "Peralatan", emoji: "🔧" },
      { key: "perbaikan", label: "Perawatan & perbaikan", emoji: "🛠️" },
      { key: "atk", label: "ATK & perlengkapan kantor", emoji: "✏️" },
      { key: "konsumsi", label: "Konsumsi & jamuan", emoji: "☕" },
      { key: "software", label: "Aplikasi & langganan", emoji: "💻" },
      { key: "komisi", label: "Komisi & fee", emoji: "🎯" },
      { key: "biaya_bank", label: "Biaya bank & admin", emoji: "🏧" },
      { key: "operasional", label: "Operasional lain", emoji: "🗂️" },
      { key: "pajak", label: "Pajak & izin", emoji: "🧾" },
      { key: "bayar_pinjaman", label: "Bayar pinjaman usaha (pokok)", emoji: "🏦" },
      { key: "modal_kembali", label: "Kembalikan modal (pihak luar)", emoji: "🌱" },
      { key: "cicilan", label: "Cicilan barang & kendaraan usaha", emoji: "💳" },
      { key: "lewat", label: "Uang lewat", emoji: "📨" },
      { key: "lain", label: "Lainnya", emoji: "📦" },
    ],
    in: [
      { key: "penjualan", label: "Penjualan", emoji: "💵" },
      { key: "jasa", label: "Pendapatan jasa", emoji: "🤝" },
      { key: "modal", label: "Modal masuk (tidak dikembalikan)", emoji: "🌱" },
      { key: "pinjaman_masuk", label: "Pinjaman usaha (bank / orang lain)", emoji: "🏦" },
      { key: "lewat", label: "Uang lewat", emoji: "📨" },
      { key: "saldo_awal", label: "Saldo awal", emoji: "💰" },
      { key: "lain", label: "Lainnya", emoji: "➕" },
    ],
  },
};

/** Kategori buku kas bersama / titipan (SQL 035): kas kantor, RT, arisan, iuran, infaq jamaah. */
export const FUND_CATS: { out: Cat[]; in: Cat[] } = {
  in: [
    { key: "iuran", label: "Iuran / setoran anggota", emoji: "🧾" },
    { key: "arisan_setor", label: "Setoran arisan", emoji: "🔄" },
    { key: "donasi", label: "Sumbangan / infaq / sedekah", emoji: "🤲" },
    { key: "dana_kantor", label: "Dana dari kantor / lembaga", emoji: "🏢" },
    { key: "saldo_awal", label: "Saldo awal", emoji: "💰" },
    { key: "lain", label: "Lainnya", emoji: "➕" },
  ],
  out: [
    { key: "arisan_bayar", label: "Arisan diberikan ke pemenang", emoji: "🏆" },
    { key: "salur", label: "Disalurkan / santunan", emoji: "🎁" },
    { key: "kegiatan", label: "Kegiatan & acara", emoji: "🎪" },
    { key: "konsumsi_kas", label: "Konsumsi", emoji: "☕" },
    { key: "perlengkapan", label: "Perlengkapan & ATK", emoji: "✏️" },
    { key: "biaya_admin", label: "Biaya admin & transfer", emoji: "🏧" },
    { key: "kembali_anggota", label: "Dikembalikan ke anggota", emoji: "↩️" },
    { key: "lain", label: "Lainnya", emoji: "📦" },
  ],
};
/**
 * Kategori buatan sendiri (SQL 112, Ridha 21 Des 2026). Satu baris = satu kategori baru (key "x_…"),
 * atau perubahan kategori bawaan (key bawaan: ganti nama/ikon, atau disembunyikan).
 * book_id null = Pribadi (milik user_id); berisi id buku = berlaku untuk semua anggota buku itu.
 */
export type CustomCat = { id: string; user_id: string; book_id: string | null; wallet: Wallet; kind: "in" | "out"; key: string; label: string | null; emoji: string | null; hidden: boolean; sort: number };
export const isCustomKey = (key: string) => key.startsWith("x_");
/** Kategori bawaan yang tidak bisa disembunyikan / diubah. */
export const LOCKED_CATS = new Set(["lain", "saldo_awal", "lewat"]);
/** Baris kategori sendiri untuk satu dompet: Pribadi (null) atau satu buku. */
export const scopeCats = (all: CustomCat[] | undefined, bookId: string | null): CustomCat[] => (all ?? []).filter((r) => (r.book_id ?? null) === bookId);

const baseList = (w: Wallet, k: "in" | "out", book?: BookKind | null): Cat[] => (book === "fund" ? FUND_CATS[k] : CATEGORIES[w][k]);

/**
 * Daftar kategori untuk dompet + jenis buku. Buku titipan memakai kategorinya sendiri.
 * extra = kategori sendiri untuk dompet ini (lihat scopeCats). all = ikut yang disembunyikan (untuk mengecek isian).
 */
export function catList(w: Wallet, k: "in" | "out", book?: BookKind | null, extra?: CustomCat[], all = false): Cat[] {
  const base = baseList(w, k, book);
  if (!extra?.length) return base;
  const rows = extra.filter((r) => r.wallet === w && r.kind === k);
  const over = new Map(rows.filter((r) => !isCustomKey(r.key)).map((r) => [r.key, r]));
  const list = base
    .filter((c) => all || LOCKED_CATS.has(c.key) || !over.get(c.key)?.hidden)
    .map((c) => {
      const o = LOCKED_CATS.has(c.key) ? null : over.get(c.key);
      return o ? { key: c.key, label: o.label || c.label, emoji: o.emoji || c.emoji } : c;
    });
  const mine = rows
    .filter((r) => isCustomKey(r.key) && (all || !r.hidden))
    .sort((a, b) => a.sort - b.sort)
    .map((r) => ({ key: r.key, label: r.label || "Kategori saya", emoji: r.emoji || "🏷️" }));
  // Kategori sendiri tampil sebelum "Lainnya".
  const i = list.findIndex((c) => c.key === "lain");
  return i < 0 ? [...list, ...mine] : [...list.slice(0, i), ...mine, ...list.slice(i)];
}

export const TRANSFERS = [
  { key: "gaji_diri", label: "Gaji diri sendiri", emoji: "🧑‍💼", from: "business" as Wallet, to: "personal" as Wallet, hint: "Ambil uang dari usaha untuk kebutuhan pribadi, tercatat rapi." },
  { key: "tambah_modal", label: "Tambah modal / pinjaman usaha", emoji: "🌱", from: "personal" as Wallet, to: "business" as Wallet, hint: "Pindahkan uang pribadi ke kas usaha. Pilih modal, atau pinjaman yang harus dikembalikan usaha." },
  { key: "lewat", label: "Teruskan uang lewat", emoji: "📨", from: "personal" as Wallet, to: "business" as Wallet, hint: "Uang orang lain yang mampir di rekening Anda, lalu diteruskan ke kas usaha. Bukan modal, bukan pinjaman." },
];
/** Pindah antar kantong (misal tarik tunai dari ATM, isi saldo e-wallet). Khusus Plus. */
export const MOVE = { key: "pindah", label: "Pindah antar kantong", emoji: "🔁", hint: "Tarik tunai, setor ke bank, isi saldo e-wallet." };

/** Catatan khusus (talangan, aset & investasi): bukan pemasukan/pengeluaran biasa. */
export const SPECIAL: Record<string, Cat> = {
  saldo_awal: { key: "saldo_awal", label: "Saldo awal", emoji: "💰" },
  penyesuaian: { key: "penyesuaian", label: "Penyesuaian saldo", emoji: "🧮" },
  lewat: { key: "lewat", label: "Uang lewat", emoji: "📨" },
  talangan: { key: "talangan", label: "Talangan", emoji: "🤝" },
  pinjam_usaha: { key: "pinjam_usaha", label: "Pinjaman ke usaha", emoji: "🤝" },
  talangan_kembali: { key: "talangan_kembali", label: "Talangan / pinjaman dikembalikan", emoji: "↩️" },
  modal_kembali: { key: "modal_kembali", label: "Modal dikembalikan", emoji: "🌱" },
  talangan_ganti: { key: "talangan_ganti", label: "Talangan diganti lewat gaji", emoji: "↩️" },
  titipan: { key: "titipan", label: "Uang usaha diterima di kantong pribadi", emoji: "📲" },
  titipan_setor: { key: "titipan_setor", label: "Setor uang usaha", emoji: "🏦" },
  aset_beli: { key: "aset_beli", label: "Beli aset / investasi", emoji: "📥" },
  aset_jual: { key: "aset_jual", label: "Aset / investasi dicairkan", emoji: "📤" },
  utang_masuk: { key: "utang_masuk", label: "Pinjaman diterima", emoji: "🏦" },
  utang_bayar: { key: "utang_bayar", label: "Bayar tagihan (pokok)", emoji: "🧾" },
  piutang_beri: { key: "piutang_beri", label: "Meminjamkan uang", emoji: "🤲" },
  piutang_terima: { key: "piutang_terima", label: "Piutang dibayar", emoji: "💵" },
};
/** Bukan pemasukan/pengeluaran (hanya pindah bentuk uang): tidak dihitung di ringkasan. */
const NON_FLOW = new Set(["saldo_awal", "penyesuaian", "lewat", "aset_beli", "aset_jual", "utang_masuk", "utang_bayar", "piutang_beri", "piutang_terima", "modal", "pinjaman_masuk", "bayar_pinjaman", "talangan_ganti", "modal_kembali"]);
export const isFlow = (category: string) => !NON_FLOW.has(category);
/** Uang lewat (SQL 157): uang orang lain yang hanya numpang di kantong. Diterima = in, diteruskan = out, atau transfer ke kas usaha. */
export const PASS = "lewat";
export const isPass = (category: string) => category === PASS;
/** Gaji diri yang diterima kumpulan kantong ini adalah penghasilan, walau bentuknya pindah dana. */
export const isPay = (t: Pick<Tx, "kind" | "category">, v: number) => t.kind === "transfer" && t.category === "gaji_diri" && v > 0;
export const isAdvance = (category: string) => category === "talangan" || category === "pinjam_usaha" || category === "talangan_kembali";
/** Pemasukan buku yang uangnya diterima di kantong pribadi (SQL 071) dan setorannya. */
export const isHold = (category: string) => category === "titipan" || category === "titipan_setor";

/**
 * Nama + ikon kategori. extra = kategori sendiri (SQL 112): kategori baru dikenali dari key-nya;
 * nama/ikon bawaan yang diubah hanya dipakai bila book_id transaksi diketahui (supaya cocok dompetnya).
 */
export function catInfo(t: Pick<Tx, "wallet" | "kind" | "category"> & { book_id?: string | null }, extra?: CustomCat[]): Cat {
  if (SPECIAL[t.category]) return SPECIAL[t.category];
  if (t.kind === "transfer") {
    const tr = TRANSFERS.find((x) => x.key === t.category);
    return { key: t.category, label: tr?.label ?? MOVE.label, emoji: tr?.emoji ?? MOVE.emoji };
  }
  const base = CATEGORIES[t.wallet]?.[t.kind]?.find((c) => c.key === t.category) ?? FUND_CATS[t.kind]?.find((c) => c.key === t.category);
  const custom = isCustomKey(t.category);
  const x = extra?.find(
    (r) => r.key === t.category && (custom || ("book_id" in t && !LOCKED_CATS.has(r.key) && (r.book_id ?? null) === (t.book_id ?? null) && r.wallet === t.wallet && r.kind === t.kind)),
  );
  if (x) return { key: t.category, label: x.label || base?.label || "Kategori saya", emoji: x.emoji || base?.emoji || "🏷️" };
  return base ?? (custom ? { key: t.category, label: "Kategori saya", emoji: "🏷️" } : { key: t.category, label: "Lainnya", emoji: "📦" });
}

/** Pengaruh transaksi terhadap saldo dompet tertentu. */
export function effect(t: Tx, w: Wallet): number {
  if (t.kind === "in") return t.wallet === w ? t.amount : 0;
  if (t.kind === "out") return t.wallet === w ? -t.amount : 0;
  if (t.wallet === t.to_wallet) return 0; // pindah antar kantong dalam dompet yang sama
  return t.wallet === w ? -t.amount : t.to_wallet === w ? t.amount : 0;
}

/** Pengaruh transaksi terhadap sekumpulan kantong (satu buku / pribadi). Pindah di dalam kumpulan = 0. */
export function setEffect(t: Tx, ids: Set<string>): number {
  const from = !!t.pocket_id && ids.has(t.pocket_id);
  if (t.kind === "in") return from ? t.amount : 0;
  if (t.kind === "out") return from ? -t.amount : 0;
  const to = !!t.to_pocket_id && ids.has(t.to_pocket_id);
  return from === to ? 0 : from ? -t.amount : t.amount;
}

/** Ringkasan bulan untuk sekumpulan kantong. */
export function setSummary(txs: Tx[], ids: Set<string>) {
  let income = 0, expense = 0, transferIn = 0, transferOut = 0, moveIn = 0, moveOut = 0, capitalOut = 0, extIn = 0, loanPaid = 0, advanceIn = 0, advanceOut = 0, holdIn = 0, holdOut = 0;
  const byCat = new Map<string, number>();
  for (const t of txs) {
    if (isPass(t.category)) continue; // uang orang lain: lihat finance-story.ts
    if (isPay(t, setEffect(t, ids))) {
      income += t.amount;
      continue;
    }
    if (t.kind === "transfer" && isHold(t.category)) {
      // Uang buku di kantong pribadi: - = keluar dari kumpulan ini (diterima di pribadi), + = masuk (disetor / diterima).
      const v = setEffect(t, ids);
      if (v > 0) holdIn += v;
      if (v < 0) holdOut -= v;
      continue;
    }
    if (t.kind === "transfer" && isAdvance(t.category)) {
      // Talangan: + = uang talangan masuk ke kumpulan ini, - = keluar.
      const v = setEffect(t, ids);
      if (v > 0) advanceIn += v;
      if (v < 0) advanceOut -= v;
      continue;
    }
    const inSet = !!t.pocket_id && ids.has(t.pocket_id);
    // Modal & pinjaman usaha dari luar: uangnya masuk/keluar, tapi bukan pemasukan/pengeluaran.
    if (t.kind === "in" && inSet && ["modal", "pinjaman_masuk", "utang_masuk", "piutang_terima"].includes(t.category)) extIn += t.amount;
    if (t.kind === "out" && inSet && ["bayar_pinjaman", "talangan_ganti", "modal_kembali", "utang_bayar", "piutang_beri"].includes(t.category)) loanPaid += t.amount;
    if (t.kind !== "transfer" && !isFlow(t.category)) continue;
    if (t.kind === "in" && inSet) income += t.amount;
    else if (t.kind === "out" && inSet) {
      expense += t.amount;
      byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
    } else if (t.kind === "transfer") {
      const v = setEffect(t, ids);
      // Pindah antar kantong = pindah dana biasa: bukan modal, bukan gaji.
      if (t.category === "modal_kembali") {
        if (v < 0) capitalOut -= v;
        if (v > 0) moveIn += v;
      } else if (t.category === MOVE.key) {
        if (v < 0) moveOut -= v;
        if (v > 0) moveIn += v;
      } else {
        if (v < 0) transferOut -= v;
        if (v > 0) transferIn += v;
      }
    }
  }
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { income, expense, transferIn, transferOut, moveIn, moveOut, capitalOut, extIn, loanPaid, advanceIn, advanceOut, holdIn, holdOut, top };
}
