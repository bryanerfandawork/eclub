/** Varian produk (SQL 138) + kelompok produk: pilihan siap pakai per jenis produk dan fungsi bantu, dipakai di server maupun browser. */
import { fillBundles } from "./bundles";
import type { ShopProduct } from "./shop";

export type VariantOption = { name: string; values: string[] };
export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 100;

/** groups = pilihan siap ketuk. Judul grup kosong = tanpa judul. */
export type OptionPreset = { name: string; groups: { title: string; values: string[] }[] };
export type ProductType = { key: string; label: string; emoji: string; words: string[]; units: string[]; sections: string[]; example: string; options: OptionPreset[] };

const one = (name: string, values: string[]): OptionPreset => ({ name, groups: [{ title: "", values }] });
const range = (a: number, b: number, unit = "") => Array.from({ length: b - a + 1 }, (_, i) => `${a + i}${unit}`);
const WARNA = one("Warna", ["Hitam", "Putih", "Abu-abu", "Merah", "Marun", "Biru", "Navy", "Hijau", "Kuning", "Oranye", "Pink", "Ungu", "Cokelat", "Krem"]);

export const PRODUCT_TYPES: ProductType[] = [
  {
    key: "pakaian", label: "Pakaian", emoji: "👕", units: ["pcs", "set", "lusin"], sections: ["Kaos", "Kemeja", "Gamis", "Celana", "Jaket", "Pakaian anak"], example: "Kaos katun polos",
    words: ["jersey", "kaos", "baju", "kemeja", "gamis", "jaket", "hoodie", "sweater", "dress", "daster", "piyama", "seragam", "batik", "rok", "blouse", "blus", "tunik", "koko", "pakaian", "fashion", "outer", "rompi", "polo", "setelan"],
    options: [
      { name: "Ukuran", groups: [{ title: "Anak", values: ["Anak S", "Anak M", "Anak L", "Anak XL", "Anak XXL"] }, { title: "Dewasa", values: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"] }, { title: "Lainnya", values: ["All size"] }] },
      WARNA,
      one("Lengan", ["Pendek", "Panjang", "Tanpa lengan"]),
      one("Bahan", ["Katun", "Dry fit", "Linen", "Rayon", "Fleece", "Denim"]),
    ],
  },
  {
    key: "celana", label: "Celana bernomor", emoji: "👖", units: ["pcs"], sections: ["Celana", "Jeans"], example: "Celana chino", words: ["celana", "jeans", "jins", "chino", "legging"],
    options: [{ name: "Ukuran", groups: [{ title: "Nomor", values: range(27, 40) }, { title: "Huruf", values: ["S", "M", "L", "XL", "XXL"] }] }, WARNA, one("Panjang", ["Pendek", "7/8", "Panjang"])],
  },
  {
    key: "hijab", label: "Hijab & mukena", emoji: "🧕", units: ["pcs", "set"], sections: ["Pashmina", "Segi empat", "Bergo", "Mukena"], example: "Pashmina voal", words: ["hijab", "jilbab", "kerudung", "pashmina", "bergo", "khimar", "mukena", "ciput", "segi empat"],
    options: [WARNA, one("Ukuran", ["S", "M", "L", "XL", "Jumbo", "110 x 110 cm", "115 x 115 cm"]), one("Bahan", ["Voal", "Ceruty", "Jersey", "Satin", "Katun"])],
  },
  {
    key: "sepatu", label: "Sepatu & sandal", emoji: "👟", units: ["pasang"], sections: ["Sepatu", "Sandal"], example: "Sneakers putih", words: ["sepatu", "sandal", "sneaker", "boots", "heels", "flat shoes", "selop"],
    options: [{ name: "Ukuran", groups: [{ title: "Anak", values: range(22, 35) }, { title: "Dewasa", values: range(36, 46) }] }, WARNA],
  },
  {
    key: "aksesoris", label: "Tas & aksesoris", emoji: "👜", units: ["pcs"], sections: ["Tas", "Dompet", "Perhiasan", "Topi"], example: "Tas selempang", words: ["tas", "dompet", "topi", "gelang", "kalung", "cincin", "anting", "bros", "aksesoris", "jam tangan", "ikat pinggang", "kaos kaki"],
    options: [WARNA, one("Ukuran", ["Kecil", "Sedang", "Besar"]), one("Bahan", ["Kulit", "Kanvas", "Kain", "Perak", "Emas", "Titanium"])],
  },
  {
    key: "makanan", label: "Makanan", emoji: "🍱", units: ["porsi", "box", "bungkus", "pcs"], sections: ["Makanan berat", "Camilan", "Paket hemat", "Nasi box"], example: "Nasi box ayam bakar", words: ["makanan", "nasi", "ayam", "mie", "bakso", "sate", "soto", "seblak", "dimsum", "snack", "camilan", "keripik", "kerupuk", "sambal", "catering", "rice bowl", "burger", "gorengan", "martabak"],
    options: [one("Porsi", ["Kecil", "Sedang", "Besar", "Jumbo"]), one("Level pedas", ["Tidak pedas", "Sedang", "Pedas", "Extra pedas"]), one("Rasa", ["Original", "Balado", "BBQ", "Keju", "Jagung manis", "Rumput laut"]), one("Berat", ["100 g", "250 g", "500 g", "1 kg"]), one("Lauk", ["Ayam", "Ikan", "Daging", "Telur"])],
  },
  {
    key: "minuman", label: "Minuman", emoji: "🧋", units: ["gelas", "botol", "cup"], sections: ["Kopi", "Teh", "Jus", "Minuman dingin"], example: "Es kopi susu", words: ["minuman", "kopi", "coffee", "teh", "jus", "es ", "susu", "boba", "latte", "jamu", "sirup", "smoothie"],
    options: [one("Ukuran", ["Reguler", "Large", "250 ml", "500 ml", "1 liter"]), one("Suhu", ["Dingin", "Panas"]), one("Gula", ["Normal", "Sedikit", "Tanpa gula"]), one("Rasa", ["Original", "Cokelat", "Vanila", "Karamel", "Matcha", "Stroberi"])],
  },
  {
    key: "kue", label: "Kue & roti", emoji: "🎂", units: ["loyang", "toples", "box", "pcs"], sections: ["Kue ulang tahun", "Kue kering", "Roti", "Dessert box"], example: "Brownies panggang", words: ["kue", "roti", "cake", "brownies", "bolu", "donat", "cookies", "nastar", "puding", "dessert", "tart", "pastry"],
    options: [one("Ukuran", ["Mini", "Kecil", "Sedang", "Besar", "Diameter 15 cm", "Diameter 20 cm", "Diameter 25 cm", "Toples 250 g", "Toples 500 g"]), one("Rasa", ["Cokelat", "Keju", "Vanila", "Red velvet", "Matcha", "Pandan", "Stroberi"]), one("Topping", ["Polos", "Keju", "Almond", "Meses", "Buah"])],
  },
  {
    key: "kecantikan", label: "Kecantikan & perawatan", emoji: "💄", units: ["pcs", "botol", "tube"], sections: ["Perawatan wajah", "Makeup", "Perawatan tubuh", "Parfum"], example: "Lip cream matte", words: ["skincare", "serum", "makeup", "lipstik", "lip ", "bedak", "sabun", "lotion", "parfum", "sampo", "shampoo", "masker wajah", "toner", "sunscreen", "kosmetik", "body"],
    options: [one("Isi", ["10 ml", "15 ml", "30 ml", "50 ml", "100 ml", "250 ml"]), one("Shade", ["01", "02", "03", "04", "05", "Nude", "Peach", "Rose", "Terracotta"]), one("Jenis kulit", ["Semua kulit", "Berminyak", "Kering", "Sensitif"]), one("Aroma", ["Mawar", "Melati", "Vanila", "Lavender", "Kopi"])],
  },
  {
    key: "herbal", label: "Kesehatan & herbal", emoji: "🌿", units: ["botol", "box", "sachet"], sections: ["Madu", "Herbal", "Vitamin"], example: "Madu hutan", words: ["madu", "herbal", "vitamin", "suplemen", "kapsul", "minyak", "habbatussauda", "temulawak"],
    options: [one("Isi", ["30 kapsul", "60 kapsul", "120 kapsul", "10 sachet", "250 ml", "500 ml", "1 liter"]), one("Rasa", ["Original", "Lemon", "Jahe", "Kurma"])],
  },
  {
    key: "rumah", label: "Rumah & dekorasi", emoji: "🏡", units: ["pcs", "set", "meter"], sections: ["Dekorasi", "Perabot", "Kamar tidur", "Dapur"], example: "Sprei katun", words: ["sprei", "gorden", "bantal", "lampu", "vas", "karpet", "meja", "kursi", "rak", "lemari", "dekorasi", "handuk", "panci", "piring", "furnitur"],
    options: [one("Ukuran", ["Kecil", "Sedang", "Besar", "90 x 200", "120 x 200", "160 x 200", "180 x 200"]), WARNA, one("Bahan", ["Kayu jati", "Kayu pinus", "Rotan", "Besi", "Katun", "Plastik"])],
  },
  {
    key: "kerajinan", label: "Kerajinan & oleh-oleh", emoji: "🧺", units: ["pcs", "set"], sections: ["Kerajinan", "Oleh-oleh", "Hampers"], example: "Keranjang anyaman", words: ["kerajinan", "anyaman", "souvenir", "suvenir", "hampers", "oleh-oleh", "rajut", "gantungan", "ukiran", "buket", "bouquet"],
    options: [one("Ukuran", ["Kecil", "Sedang", "Besar"]), one("Motif", ["Polos", "Batik", "Bunga", "Etnik"]), WARNA, one("Kemasan", ["Biasa", "Kotak kado", "Hampers"])],
  },
  {
    key: "elektronik", label: "Elektronik & gadget", emoji: "📱", units: ["pcs", "unit"], sections: ["HP & aksesoris", "Elektronik rumah"], example: "Casing HP", words: ["charger", "kabel", "casing", "case", "earphone", "headset", "powerbank", "laptop", "handphone", "speaker", "elektronik", "tablet"],
    options: [one("Kapasitas", ["32 GB", "64 GB", "128 GB", "256 GB", "512 GB"]), WARNA, one("Kondisi", ["Baru", "Bekas"]), one("Garansi", ["Tanpa garansi", "1 bulan", "6 bulan", "1 tahun"])],
  },
  {
    key: "otomotif", label: "Otomotif", emoji: "🛵", units: ["pcs", "set", "botol"], sections: ["Oli", "Ban", "Sparepart", "Servis"], example: "Oli mesin", words: ["oli", "ban ", "sparepart", "velg", "helm", "motor", "mobil", "aki", "kampas", "busi"],
    options: [one("Kendaraan", ["Motor matic", "Motor bebek", "Motor sport", "Mobil"]), one("Ukuran", ["Ring 14", "Ring 17", "0,8 liter", "1 liter", "4 liter"]), one("Kualitas", ["Original", "Aftermarket"])],
  },
  {
    key: "pertanian", label: "Pertanian & peternakan", emoji: "🌾", units: ["kg", "ikat", "ekor", "karung"], sections: ["Sayur", "Buah", "Bibit", "Pupuk"], example: "Beras pandan wangi", words: ["beras", "sayur", "buah", "bibit", "benih", "pupuk", "telur", "pakan", "tanaman", "ikan segar", "daging segar"],
    options: [one("Berat", ["250 g", "500 g", "1 kg", "5 kg", "10 kg", "25 kg"]), one("Kualitas", ["Biasa", "Super", "Premium", "Organik"]), one("Ukuran", ["Kecil", "Sedang", "Besar"])],
  },
  {
    key: "jasa", label: "Jasa & layanan", emoji: "🛠️", units: ["paket", "jam", "kali", "meter"], sections: ["Paket hemat", "Paket lengkap", "Servis ringan"], example: "Cuci AC", words: ["jasa", "servis", "service", "cuci", "laundry", "pijat", "potong rambut", "foto", "desain", "sewa", "rental", "perbaikan", "pasang", "konsultasi", "salon", "wedding"],
    options: [one("Paket", ["Hemat", "Standar", "Lengkap", "Premium"]), one("Durasi", ["30 menit", "1 jam", "2 jam", "Setengah hari", "Sehari"]), one("Tempat", ["Di tempat kami", "Datang ke rumah", "Online"])],
  },
  {
    key: "kursus", label: "Kursus & pelatihan", emoji: "📚", units: ["sesi", "bulan", "paket"], sections: ["Kelas online", "Privat", "Workshop"], example: "Les bahasa Inggris", words: ["kursus", "les ", "kelas", "workshop", "pelatihan", "bimbel", "training", "seminar", "privat"],
    options: [one("Cara belajar", ["Online", "Tatap muka", "Privat"]), one("Tingkat", ["Pemula", "Menengah", "Mahir"]), one("Paket", ["1 sesi", "4 sesi", "8 sesi", "12 sesi"])],
  },
  {
    key: "digital", label: "Produk digital", emoji: "💻", units: ["file", "lisensi"], sections: ["Template", "Ebook", "Aplikasi"], example: "Template undangan", words: ["ebook", "e-book", "template", "software", "aplikasi", "voucher", "pulsa", "preset", "undangan digital", "lisensi"],
    options: [one("Format", ["PDF", "Canva", "PowerPoint", "Excel", "Video"]), one("Lisensi", ["Pribadi", "Bisnis"]), one("Masa pakai", ["1 bulan", "6 bulan", "1 tahun", "Selamanya"])],
  },
  {
    key: "lainnya", label: "Lainnya", emoji: "🛍️", units: ["pcs", "set", "kg", "paket"], sections: [], example: "Nama produk Anda", words: [],
    options: [one("Ukuran", ["Kecil", "Sedang", "Besar"]), WARNA, one("Tipe", ["A", "B", "C"])],
  },
];
export const productType = (k?: string | null) => PRODUCT_TYPES.find((t) => t.key === k) ?? null;

/** Jenis produk bawaan menurut kategori toko (dipakai bila nama & kelompok belum memberi petunjuk). */
const SHOP_TYPE: Record<string, string> = { makanan: "makanan", fashion: "pakaian", kecantikan: "kecantikan", kesehatan: "herbal", rumah: "rumah", kerajinan: "kerajinan", jasa: "jasa", edukasi: "kursus", digital: "digital", pertanian: "pertanian", otomotif: "otomotif", jersey: "pakaian", konveksi: "pakaian", batik: "pakaian", olahraga: "pakaian", bayi: "pakaian", hijab: "hijab", sepatu: "sepatu", tas: "aksesoris", aksesori: "aksesoris", kopi: "minuman", kue: "kue", katering: "makanan", beku: "makanan", elektronik: "elektronik", mebel: "rumah" };

/** Tebak jenis produk dari kelompok dan nama. Kata yang paling panjang menang ("kaos kaki" bukan "kaos"). */
export function guessType(section: string, name: string, shopCategory: string): string {
  for (const text of [section, name]) {
    const t = ` ${text.toLowerCase().replace(/[^a-z0-9-]+/g, " ")} `;
    let best = "";
    let key = "";
    for (const p of PRODUCT_TYPES) for (const w of p.words) if (w.length > best.length && t.includes(` ${w.trim()} `)) { best = w; key = p.key; }
    if (key) return key;
  }
  return SHOP_TYPE[shopCategory] ?? "lainnya";
}

/** Semua gabungan pilihan, mis. [[S,M],[Merah]] → [[S,Merah],[M,Merah]]. Pilihan yang belum diisi dilewati. */
export function combos(options: VariantOption[]): string[][] {
  const use = options.filter((o) => o.name.trim() && o.values.length);
  return use.length ? use.reduce<string[][]>((acc, o) => acc.flatMap((a) => o.values.map((v) => [...a, v])), [[]]) : [];
}
export const variantKey = (v: string[]) => v.join("\u0001").toLowerCase();
export const variantLabel = (v: string[]) => v.join(" / ");

/** Kumpulkan barang per produk supaya nama produk tidak diulang di tiap varian. label = nama variannya ("" bila tanpa varian). */
export function byProduct<T extends Pick<ShopProduct, "id" | "name" | "parent_id" | "variant_values">>(items: T[], catalog: Pick<ShopProduct, "id" | "name">[]) {
  const names = new Map(catalog.map((p) => [p.id, p.name]));
  const groups = new Map<string, { id: string; name: string; items: (T & { label: string })[] }>();
  for (const p of items) {
    const id = p.parent_id ?? p.id;
    const g = groups.get(id) ?? { id, name: names.get(id) ?? p.name, items: [] };
    g.items.push({ ...p, label: p.parent_id ? variantLabel(p.variant_values ?? []) || p.name : "" });
    groups.set(id, g);
  }
  return [...groups.values()];
}

/** Ringkasan pendek nama produk, mis. "Jersey Home (12 varian), Kaos Kaki, +3 produk lain". */
export function productSummary(items: Parameters<typeof byProduct>[0], catalog: Parameters<typeof byProduct>[1], max = 2) {
  const groups = byProduct(items, catalog);
  const shown = groups.slice(0, max).map((g) => (g.items[0].label ? `${g.name} (${g.items.length} varian)` : g.name));
  if (groups.length > max) shown.push(`+${groups.length - max} produk lain`);
  return shown.join(", ");
}

/** Baris database → kartu produk (induk beserta variannya) + daftar barang yang benar-benar bisa dijual dan punya stok. */
export function groupProducts(raw: ShopProduct[]): { catalog: ShopProduct[]; items: ShopProduct[] } {
  const rows = fillBundles(raw);
  const kids = new Map<string, ShopProduct[]>();
  for (const r of rows) if (r.parent_id) kids.set(r.parent_id, [...(kids.get(r.parent_id) ?? []), r]);
  const catalog = rows.filter((r) => !r.parent_id).map((r) => (r.has_variants ? { ...r, variants: (kids.get(r.id) ?? []).sort((a, b) => a.sort - b.sort).map((v) => ({ ...v, photos: v.photos.length ? v.photos : r.photos, description: r.description })) } : r));
  return { catalog, items: catalog.flatMap((r) => (r.has_variants ? r.variants ?? [] : [r])) };
}

/** Tulisan harga: "Rp50.000" atau "Mulai Rp50.000" bila harga variannya berbeda. */
export const fromPrice = (p: Pick<ShopProduct, "has_variants" | "price" | "price_max">) => (p.has_variants && Number(p.price_max ?? 0) > p.price ? "Mulai " : "");

// ---------------------------------------------------------------------------
// Kelompok produk (kategori di etalase)
// ---------------------------------------------------------------------------
/** Untuk membandingkan: huruf besar/kecil, spasi, dan tanda baca diabaikan. */
export const sectionKey = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\u00c0-\uffff]+/g, "");

/** Jumlah huruf berbeda, dihentikan bila lebih dari 1. */
function nearlySame(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}

export const sectionNames = (list: ShopProduct[]) => [...new Set(list.map((p) => p.section).filter((x): x is string => !!x))];
/** Kelompok yang sama dengan tulisan ini (beda huruf besar atau spasi saja). */
export const sameSection = (v: string, list: string[]) => (sectionKey(v) ? list.find((x) => sectionKey(x) === sectionKey(v)) ?? null : null);
/** Kelompok yang mirip sekali (salah ketik satu huruf), untuk ditanyakan ke pemilik. */
export const similarSection = (v: string, list: string[]) => (sameSection(v, list) ? null : list.find((x) => nearlySame(sectionKey(v), sectionKey(x))) ?? null);
export const cleanSection = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 40);

// ---------------------------------------------------------------------------
// Tempel daftar: satu baris satu produk, "Nama; harga; deskripsi" (juga tab dari Excel atau tanda |).
// ---------------------------------------------------------------------------
export function parseList(text: string): { name: string; price: number; description: string }[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d{1,3}[.)])\s+/, "").trim())
    .filter(Boolean)
    .slice(0, 50)
    .map((l) => {
      const sep = /\t/.test(l) ? "\t" : l.includes("|") ? "|" : ";";
      const parts = l.split(sep).map((x) => x.trim());
      if (parts.length === 1) {
        // "Kaos polos 75rb" atau "Kaos polos Rp75.000"
        const m = l.match(/^(.*?)[\s,:-]+(?:rp\.?\s*)?(\d[\d.,]*)\s*(rb|ribu|k|jt|juta)?\s*$/i);
        if (m && (m[3] || Number(m[2].replace(/\D/g, "")) >= 500)) return { name: m[1].trim().slice(0, 80), price: amount(m[2], m[3]), description: "" };
        return { name: l.slice(0, 80), price: 0, description: "" };
      }
      const at = parts.findIndex((x, i) => i > 0 && /^(?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|k|jt|juta)?$/i.test(x));
      const m = at > 0 ? parts[at].match(/(\d[\d.,]*)\s*(rb|ribu|k|jt|juta)?$/i) : null;
      return { name: parts[0].slice(0, 80), price: m ? amount(m[1], m[2]) : 0, description: parts.filter((_, i) => i > 0 && i !== at).join(". ").slice(0, 2000) };
    });
}
function amount(n: string, unit?: string) {
  const mul = !unit ? 1 : /^j/i.test(unit) ? 1_000_000 : 1000;
  return Math.round(mul === 1 ? Number(n.replace(/[.,]00$/, "").replace(/\D/g, "")) : Number(n.replace(",", ".")) * mul) || 0;
}
