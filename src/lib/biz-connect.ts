import { categoryInfo } from "./shop";
/**
 * Bisnis terhubung penuh (SQL 107): tipe & hitungan yang dipakai di server maupun browser.
 * Semua hitungan pajak, zakat, pembagian laba, dan perizinan di sini adalah USULAN/PERKIRAAN,
 * bukan nasihat resmi konsultan pajak atau hukum.
 */

export type LinkRole = "produksi" | "marketing" | "penjualan" | "keuangan" | "gudang" | "lainnya";
export const LINK_ROLES: { key: LinkRole; label: string; emoji: string }[] = [
  { key: "produksi", label: "Produksi", emoji: "🏭" },
  { key: "marketing", label: "Marketing", emoji: "📣" },
  { key: "penjualan", label: "Penjualan", emoji: "🛒" },
  { key: "gudang", label: "Gudang & stok", emoji: "📦" },
  { key: "keuangan", label: "Keuangan", emoji: "💰" },
  { key: "lainnya", label: "Lainnya", emoji: "🧩" },
];
export const roleInfo = (k: string) => LINK_ROLES.find((r) => r.key === k) ?? LINK_ROLES[LINK_ROLES.length - 1];

export type ShopLink = { kind: "activity" | "book"; ref_id: string; role: LinkRole; label?: string | null; name: string };
/** Nama peran yang tampil: nama ketikan sendiri, atau label bawaan. */
export const linkRoleName = (l: { role: string; label?: string | null }) => l.label?.trim() || roleInfo(l.role).label;

export type Material = { id: string; shop_id: string; name: string; unit: string; price: number; track_stock: boolean; stock: number; min_stock: number };

/** Resep: bahan untuk sekali produksi → jadi `yield` pcs. m = id bahan (boleh kosong = bahan bebas). */
export type RecipeLine = { m: string | null; name: string; qty: number; unit: string; cost: number };
export type Recipe = { lines: RecipeLine[]; yield: number; overhead: number; perUnit: number; hpp?: number };

/** Biaya satu baris resep: dari harga bahan terkini bila terhubung, kalau tidak dari harga yang diketik. */
export function lineCost(l: RecipeLine, mats: Pick<Material, "id" | "price">[]): number {
  const m = l.m ? mats.find((x) => x.id === l.m) : null;
  return m ? Math.round(m.price * (Number(l.qty) || 0)) : Math.round(Number(l.cost) || 0);
}

/** HPP per 1 pcs jadi = (bahan + biaya lain sekali produksi) / hasil + biaya per pcs (kemasan, dll). */
export function recipeHpp(r: Recipe | null | undefined, mats: Pick<Material, "id" | "price">[]): { bahan: number; batch: number; hpp: number } {
  if (!r || !r.lines?.length) return { bahan: 0, batch: 0, hpp: 0 };
  const bahan = r.lines.reduce((n, l) => n + lineCost(l, mats), 0);
  const batch = bahan + (Number(r.overhead) || 0);
  const y = Number(r.yield) || 0;
  return { bahan, batch, hpp: y > 0 ? Math.round(batch / y + (Number(r.perUnit) || 0)) : 0 };
}

export type ProductionStatus = "suggest" | "plan" | "done" | "cancel";
export type Production = {
  id: string;
  shop_id: string;
  /** SQL 163: barang yang dimulai bersamaan = satu kartu. */
  batch_id?: string | null;
  batch_title?: string | null;
  product_id: string | null;
  product_name: string;
  unit: string | null;
  qty_plan: number;
  qty_made: number | null;
  unit_cost: number;
  status: ProductionStatus;
  auto: boolean;
  workspace_id: string | null;
  task_id: string | null;
  note: string | null;
  created_at: string;
  done_at: string | null;
};
export const PROD_STATUS: Record<ProductionStatus, { label: string; tone: string }> = {
  suggest: { label: "Usulan", tone: "bg-gold-soft text-brand-deep" },
  plan: { label: "Sedang dibuat", tone: "bg-sky-100 text-sky-800" },
  done: { label: "Selesai", tone: "bg-success/10 text-success" },
  cancel: { label: "Batal", tone: "bg-paper text-muted" },
};
export const qtyText = (n: number | null | undefined) => (n == null ? "–" : Number.isInteger(Number(n)) ? Number(n).toLocaleString("id-ID") : Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 }));

// =====================================================================
// Pajak (perkiraan)
// =====================================================================
export type LegalForm = "perorangan" | "pt_perorangan" | "koperasi" | "cv" | "firma" | "pt" | "yayasan";
export const LEGAL_FORMS: { key: LegalForm; label: string; hint: string }[] = [
  { key: "perorangan", label: "Perorangan (belum berbadan hukum)", hint: "Usaha atas nama pribadi, cukup NIB." },
  { key: "pt_perorangan", label: "PT Perorangan", hint: "Badan hukum untuk usaha mikro & kecil, didirikan 1 orang." },
  { key: "koperasi", label: "Koperasi", hint: "Badan usaha milik anggota." },
  { key: "cv", label: "CV", hint: "Persekutuan, belum badan hukum tapi kena PPh badan." },
  { key: "firma", label: "Firma", hint: "Persekutuan, kena PPh badan." },
  { key: "pt", label: "PT (Perseroan Terbatas)", hint: "Badan hukum, kena PPh badan." },
  { key: "yayasan", label: "Yayasan / lembaga sosial", hint: "Aturan pajak khusus, tanyakan konsultan." },
];
export const legalLabel = (k: string) => LEGAL_FORMS.find((f) => f.key === k)?.label ?? "Perorangan";

export const TAX_NOTE = "Perkiraan saja berdasarkan aturan umum (PP 55/2022 dan PP 20/2026 untuk PPh final UMKM 0,5%, serta tarif PPh badan 22% dengan fasilitas Pasal 31E). Bukan pengganti konsultan pajak. Cek ke KPP atau konsultan sebelum membayar.";

export type TaxEstimate = {
  scheme: "final" | "badan" | "custom" | "special";
  label: string;
  /** Pajak periode ini (bulan/rentang laporan). */
  amount: number;
  rateText: string;
  lines: string[];
};

/**
 * Perkiraan pajak usaha untuk satu periode.
 * - Perorangan / PT Perorangan / Koperasi: PPh final 0,5% dari omzet (omzet ≤ Rp4,8 M/tahun).
 *   Perorangan: omzet sampai Rp500 juta setahun tidak dikenai pajak (PTKP omzet).
 * - CV / Firma / PT: PPh badan 22% dari laba. Omzet ≤ Rp4,8 M: seluruh laba dapat potongan 50% (efektif 11%).
 *   Omzet ≤ Rp50 M: potongan 50% untuk bagian laba dari omzet sampai Rp4,8 M.
 * `customRate` (persen dari omzet) dipakai bila pemilik mengisi tarif sendiri.
 */
export function estimateTax(input: { form: string; revenue: number; profit: number; ytdRevenue: number; customRate?: number | null }): TaxEstimate {
  const { form, revenue, profit, ytdRevenue } = input;
  const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
  if (input.customRate != null && input.customRate >= 0) {
    const amount = Math.round((revenue * input.customRate) / 100);
    return { scheme: "custom", label: "Tarif yang Anda atur sendiri", amount, rateText: `${input.customRate}% dari omzet`, lines: [`${input.customRate}% × omzet ${rp(revenue)} = ${rp(amount)}`] };
  }
  if (form === "yayasan") return { scheme: "special", label: "Aturan khusus", amount: 0, rateText: "–", lines: ["Yayasan punya aturan pajak khusus. Isi tarif sendiri bila sudah tahu, atau tanyakan konsultan."] };
  const annual = Math.max(ytdRevenue, revenue);
  if (form === "perorangan" || form === "pt_perorangan" || form === "koperasi") {
    if (annual > 4_800_000_000) {
      return { scheme: "badan", label: "Omzet di atas Rp4,8 M", amount: 0, rateText: "tarif umum", lines: ["Omzet setahun sudah di atas Rp4,8 miliar, jadi tidak bisa memakai PPh final 0,5% dan wajib PPN. Segera konsultasi ke konsultan pajak."] };
    }
    let base = revenue;
    const lines: string[] = [];
    if (form === "perorangan") {
      const free = 500_000_000;
      const before = Math.max(0, ytdRevenue - revenue);
      const freeLeft = Math.max(0, free - before);
      base = Math.max(0, revenue - freeLeft);
      lines.push(`Omzet setahun sampai Rp500 juta tidak kena pajak. Omzet tahun ini ${rp(ytdRevenue)}.`);
      if (base === 0) lines.push("Periode ini masih di bawah batas bebas pajak, jadi perkiraan pajaknya Rp0.");
    }
    if (form === "koperasi") lines.push("Koperasi hanya bisa memakai tarif 0,5% selama 4 tahun pajak sejak terdaftar.");
    const amount = Math.round(base * 0.005);
    if (base > 0) lines.push(`0,5% × ${rp(base)} = ${rp(amount)} (PPh final, disetor paling lambat tanggal 15 bulan berikutnya).`);
    return { scheme: "final", label: "PPh final UMKM 0,5%", amount, rateText: "0,5% dari omzet", lines };
  }
  // CV, Firma, PT
  const p = Math.max(0, profit);
  let amount: number;
  const lines: string[] = [];
  if (annual <= 4_800_000_000) {
    amount = Math.round(p * 0.11);
    lines.push("Omzet setahun ≤ Rp4,8 M: seluruh laba dapat potongan tarif 50% (22% → 11%).");
  } else if (annual <= 50_000_000_000) {
    const share = 4_800_000_000 / annual;
    amount = Math.round(p * share * 0.11 + p * (1 - share) * 0.22);
    lines.push("Omzet setahun ≤ Rp50 M: bagian laba dari omzet sampai Rp4,8 M kena 11%, sisanya 22%.");
  } else {
    amount = Math.round(p * 0.22);
    lines.push("PPh badan 22% dari laba.");
  }
  lines.push(`Laba periode ini ${rp(p)} → perkiraan pajak ${rp(amount)}. Dibayar lewat angsuran PPh 25 dan SPT tahunan badan.`);
  lines.push("Badan usaha yang baru terdaftar kadang masih boleh memakai PPh final 0,5% beberapa tahun. Pastikan ke KPP.");
  if (profit <= 0) lines.push("Usaha belum laba di periode ini, jadi perkiraan pajaknya Rp0.");
  return { scheme: "badan", label: "PPh badan (dengan fasilitas 31E)", amount, rateText: annual <= 4_800_000_000 ? "11% dari laba" : "11–22% dari laba", lines };
}

// =====================================================================
// Pembagian laba (usulan, bisa diubah)
// =====================================================================
export type SplitKey = "zakat" | "darurat" | "harian" | "mimpi" | "usaha" | "lain";
export type SplitRow = { key: SplitKey; label: string; pct: number };
export const DEFAULT_SPLIT: SplitRow[] = [
  { key: "zakat", label: "Zakat & berbagi", pct: 2.5 },
  { key: "darurat", label: "Dana darurat", pct: 10 },
  { key: "harian", label: "Kebutuhan sehari-hari", pct: 50 },
  { key: "mimpi", label: "Tabungan mimpi", pct: 20 },
  { key: "usaha", label: "Putar lagi ke usaha (modal)", pct: 17.5 },
];
export const SPLIT_HINT: Record<SplitKey, string> = {
  zakat: "Zakat perdagangan 2,5% dari laba (bila sudah nisab & haul). Tambah sedekah sesuai kemampuan.",
  darurat: "Kumpulkan sampai 3–6 kali pengeluaran bulanan.",
  harian: "Gaji Anda sebagai pemilik untuk kebutuhan rumah.",
  mimpi: "Disisihkan untuk mimpi yang Anda pilih.",
  usaha: "Tetap di kas usaha untuk stok, alat, dan promosi.",
  lain: "Pos lain sesuai kebutuhan.",
};
export const SPLIT_NOTE = "Usulan pembagian, bukan aturan baku dan bukan fatwa. Ubah persentasenya sesuai kondisi Anda.";

/** Baris pembagian yang tersimpan, atau usulan bawaan. Label zakat hanya untuk yang memilih Islam. */
export function splitOf(saved: unknown, mode: "islam" | "umum" | null): SplitRow[] {
  const rows = Array.isArray(saved) && saved.length ? (saved as SplitRow[]).filter((r) => r && typeof r.pct === "number").slice(0, 8) : DEFAULT_SPLIT;
  return rows.map((r) => (r.key === "zakat" && mode !== "islam" && r.label === "Zakat & berbagi" ? { ...r, label: "Berbagi & sedekah" } : r));
}

// =====================================================================
// Perizinan (panduan per kategori usaha di Indonesia)
// =====================================================================
export type Permit = { key: string; name: string; who: string; why: string; url?: string; must: "wajib" | "bila" | "saran" };
const P: Record<string, Permit> = {
  nib: { key: "nib", name: "NIB (Nomor Induk Berusaha)", who: "OSS RBA", why: "Identitas resmi usaha. Gratis, online, untuk semua usaha.", url: "https://oss.go.id", must: "wajib" },
  npwp: { key: "npwp", name: "NPWP & lapor pajak", who: "DJP (Coretax)", why: "Untuk membayar & melapor pajak usaha.", url: "https://pajak.go.id", must: "wajib" },
  merek: { key: "merek", name: "Pendaftaran merek", who: "DJKI Kemenkum", why: "Melindungi nama & logo supaya tidak dipakai orang lain. UMK dapat tarif lebih murah.", url: "https://merek.dgip.go.id", must: "saran" },
  halal: { key: "halal", name: "Sertifikat halal", who: "BPJPH", why: "Wajib untuk makanan, minuman & bahannya (UMK sejak 17 Okt 2026). Ada jalur gratis SEHATI (self declare) untuk UMK.", url: "https://ptsp.halal.go.id", must: "wajib" },
  pirt: { key: "pirt", name: "SPP-IRT (izin produksi rumahan)", who: "Dinas Kesehatan via OSS", why: "Untuk pangan olahan rumahan yang awet (bukan makanan siap saji).", url: "https://oss.go.id", must: "bila" },
  bpom: { key: "bpom", name: "Izin edar BPOM (MD/NA/TR)", who: "BPOM", why: "Pangan berisiko tinggi, kosmetik, obat tradisional & suplemen wajib nomor izin edar.", url: "https://e-reg.pom.go.id", must: "bila" },
  slhs: { key: "slhs", name: "Sertifikat Laik Higiene Sanitasi", who: "Dinas Kesehatan", why: "Untuk katering, restoran, dan jasa boga.", must: "bila" },
  sni: { key: "sni", name: "SNI", who: "BSN", why: "Wajib untuk produk tertentu (mis. helm, mainan anak, air minum kemasan).", url: "https://bsn.go.id", must: "bila" },
  hakcipta: { key: "hakcipta", name: "Pencatatan hak cipta", who: "DJKI", why: "Untuk karya: desain, motif, foto, tulisan, musik, software, materi kursus.", url: "https://e-hakcipta.dgip.go.id", must: "saran" },
  desain: { key: "desain", name: "Desain industri", who: "DJKI", why: "Melindungi bentuk/motif produk yang khas.", url: "https://dgip.go.id", must: "saran" },
  pse: { key: "pse", name: "Pendaftaran PSE", who: "Komdigi", why: "Bila punya aplikasi/website yang melayani transaksi pengguna.", url: "https://pse.komdigi.go.id", must: "bila" },
  label: { key: "label", name: "Label kemasan lengkap", who: "Mandiri", why: "Nama produk, komposisi, berat, tanggal kedaluwarsa, alamat produsen, nomor izin.", must: "wajib" },
  pkp: { key: "pkp", name: "Pengusaha Kena Pajak (PPN)", who: "DJP", why: "Wajib bila omzet setahun di atas Rp4,8 miliar.", must: "bila" },
  kbli: { key: "kbli", name: "KBLI yang tepat di NIB", who: "OSS RBA", why: "Pastikan kode bidang usaha di NIB sesuai yang dijual (bisa lebih dari satu).", url: "https://oss.go.id", must: "wajib" },
  legal: { key: "legal", name: "Badan usaha (PT Perorangan/CV/PT)", who: "AHU Kemenkum / notaris", why: "Memisahkan harta pribadi & usaha, lebih dipercaya mitra & bank.", url: "https://ahu.go.id", must: "saran" },
  izinusaha: { key: "izinusaha", name: "Sertifikat standar / izin sesuai risiko", who: "OSS RBA", why: "Usaha risiko menengah–tinggi butuh sertifikat standar atau izin tambahan.", url: "https://oss.go.id", must: "bila" },
  stnk: { key: "stnk", name: "Izin bengkel / usaha otomotif", who: "Pemda via OSS", why: "Bengkel butuh izin lingkungan & sertifikat standar sesuai KBLI.", must: "bila" },
  pertanian: { key: "pertanian", name: "Izin pangan segar / karantina", who: "Badan Pangan / Karantina", why: "Pangan segar asal tumbuhan/hewan, bibit, dan pengiriman antar pulau.", must: "bila" },
  nkv: { key: "nkv", name: "NKV (Nomor Kontrol Veteriner)", who: "Dinas Peternakan", why: "Untuk usaha produk hewan (daging, susu, telur olahan).", must: "bila" },
  kursus: { key: "kursus", name: "Izin lembaga kursus (LKP)", who: "Dinas Pendidikan via OSS", why: "Bila membuka kursus/pelatihan tatap muka yang rutin.", must: "bila" },
};
const BY_CAT: Record<string, string[]> = {
  makanan: ["nib", "kbli", "npwp", "halal", "pirt", "bpom", "label", "slhs", "merek", "legal", "pkp"],
  fashion: ["nib", "kbli", "npwp", "merek", "desain", "hakcipta", "label", "legal", "pkp"],
  kecantikan: ["nib", "kbli", "npwp", "bpom", "halal", "label", "merek", "legal", "pkp"],
  kesehatan: ["nib", "kbli", "npwp", "bpom", "halal", "label", "izinusaha", "merek", "legal", "pkp"],
  rumah: ["nib", "kbli", "npwp", "sni", "merek", "desain", "legal", "pkp"],
  kerajinan: ["nib", "kbli", "npwp", "merek", "desain", "hakcipta", "halal", "legal", "pkp"],
  jasa: ["nib", "kbli", "npwp", "izinusaha", "merek", "legal", "pkp"],
  edukasi: ["nib", "kbli", "npwp", "kursus", "hakcipta", "merek", "pse", "legal", "pkp"],
  digital: ["nib", "kbli", "npwp", "hakcipta", "merek", "pse", "legal", "pkp"],
  pertanian: ["nib", "kbli", "npwp", "pertanian", "nkv", "halal", "pirt", "label", "merek", "legal", "pkp"],
  otomotif: ["nib", "kbli", "npwp", "stnk", "izinusaha", "sni", "merek", "legal", "pkp"],
  lainnya: ["nib", "kbli", "npwp", "izinusaha", "merek", "legal", "pkp"],
};
export const PERMIT_NOTE = "Panduan umum perizinan di Indonesia per kategori usaha. Kebutuhan pasti tergantung produk, KBLI, dan daerah Anda. Bukan pengganti konsultan hukum.";
export function permitsFor(category: string, form: string): Permit[] {
  const keys = BY_CAT[category] ?? BY_CAT[categoryInfo(category).like ?? "lainnya"];
  return keys.filter((k) => !(k === "legal" && form !== "perorangan")).map((k) => P[k]);
}
export type PermitState = Record<string, { done?: boolean; no?: string }>;

/** Kelompokkan produksi jadi kartu: satu kali mulai = satu kartu (SQL 163); data lama = satu barang per kartu. */
export function productionCards(list: Production[]) {
  const map = new Map<string, Production[]>();
  for (const p of list) {
    const k = p.batch_id ?? p.task_id ?? p.id;
    map.set(k, [...(map.get(k) ?? []), p]);
  }
  return [...map].map(([key, items]) => ({ key, items, title: items[0].batch_title || `Produksi ${items.map((p) => `${p.product_name} ${qtyText(p.qty_plan)}`).join(", ")}` }));
}
