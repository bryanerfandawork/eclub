import { catList, type Book, type TxKind, type Wallet } from "./finance";
import { PROVIDERS, type Pocket } from "./pockets";

/** Hasil baca catat pintar: sudah terisi, tinggal dikonfirmasi pengguna di lembar Catat. */
export type Draft = {
  kind: TxKind;
  amount: number;
  category: string;
  wallet: Wallet;
  pocket_id: string | null;
  to_pocket_id?: string | null;
  date: string;
  note: string;
  /** Biaya buku usaha/keluarga yang dibayar pakai kantong pribadi (talangan),
   *  atau pemasukan buku yang diterima di kantong pribadi (kind "in", SQL 071). */
  pay_personal?: string | null;
  /** Buku tujuan (null = Pribadi). Dipakai bila kantongnya belum dipilih. */
  book_id?: string | null;
  /** Lebih dari 1 buku cocok (mis. beberapa toko): Asisten bertanya dulu "untuk yang mana?". */
  book_choices?: { id: string; name: string }[];
  /** false = belum jelas uang masuk atau keluar: Asisten bertanya dulu. */
  kind_sure?: boolean;
  /** Baris dari foto nota: nama toko & total akhir di nota (untuk cek "cocok dengan nota"). */
  receipt?: { store: string; total: number };
  /** Pindah dana "tambah_modal": true = pinjaman (harus dikembalikan usaha), false = modal. */
  loan?: boolean;
  /** Bukan untuk lembar Catat (utang/piutang orang lain, pengembalian talangan): arahkan ke halaman ini. */
  go?: { href: string; text: string };
};

/** "5rb", "5 ribu", "1,5jt", "Rp 25.000", "25000", "2 juta 500 ribu" -> rupiah. 0 bila tidak ada. */
export function parseAmount(text: string): number {
  const t = text.toLowerCase().replace(/rp\.?\s*/g, " ");
  const mult = (u: string) => (u === "jt" || u === "juta" ? 1_000_000 : u === "m" || u === "miliar" || u === "milyar" ? 1_000_000_000 : u ? 1_000 : 1);
  const re = /(\d+(?:[.,]\d+)*)\s*(jt|juta|rb|ribu|k|miliar|milyar)?(?![a-z])/g;
  const toks: { n: number; u: number; i: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const raw = m[1];
    const u = mult(m[2] ?? "");
    const n = u > 1 ? Number(raw.replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")) * u : /^\d{1,3}([.,]\d{3})+$/.test(raw) ? Number(raw.replace(/[.,]/g, "")) : Number(raw.replace(",", "."));
    if (Number.isFinite(n) && n > 0) toks.push({ n, u, i: m.index, end: m.index + m[0].length });
  }
  const withUnit = toks.findIndex((x) => x.u > 1);
  if (withUnit >= 0) {
    // "2 juta 500 ribu": jumlahkan bagian bersatuan yang berurutan dan makin kecil.
    let total = toks[withUnit].n;
    let last = toks[withUnit];
    for (const x of toks.slice(withUnit + 1)) {
      if (x.u > 1 && x.u < last.u && x.i - last.end <= 2) { total += x.n; last = x; } else break;
    }
    return Math.round(total);
  }
  return Math.round(toks.find((x) => x.n >= 500)?.n ?? 0);
}

const KEYWORDS: Record<Wallet, Record<string, string[]>> = {
  personal: {
    makan: ["makan", "minum", "kopi", "jajan", "sarapan", "nasi", "bakso", "mie", "warung", "resto", "gofood", "grabfood", "snack", "teh", "es", "ayam", "martabak", "pizza", "burger", "soto", "sate", "seblak", "boba", "roti", "kue", "gorengan", "rendang", "pecel", "gado-gado", "katering", "catering"],
    belanja: ["belanja", "indomaret", "alfamart", "supermarket", "pasar", "sayur", "beras", "minyak", "telur", "sabun", "galon", "bawang", "cabe", "cabai", "tomat", "garam", "gula", "kecap", "bumbu", "daging", "ikan", "tahu", "tempe", "buah", "terigu", "tepung", "santan", "mentega", "susu", "gas", "gas elpiji", "elpiji", "lpg", "semangka", "pisang", "jeruk", "mangga", "apel"],
    tagihan: ["listrik", "pln", "token", "pdam", "air", "kontrakan", "kos", "sewa rumah", "ipl", "wifi", "indihome", "tagihan"],
    transport: ["bensin", "pertalite", "pertamax", "parkir", "ojek", "gojek", "grab", "tol", "kereta", "krl", "bus", "taksi", "transport", "angkot", "pesawat", "travel", "e-toll", "etoll"],
    pulsa: ["pulsa", "kuota", "paket data", "internet"],
    kesehatan: ["obat", "apotek", "dokter", "klinik", "rumah sakit", "vitamin", "bpjs"],
    pendidikan: ["sekolah", "spp", "kursus", "buku", "les", "kuliah", "seminar", "kelas"],
    keluarga: ["orang tua", "ortu", "kirim ibu", "kirim bapak", "keluarga"],
    hiburan: ["nonton", "bioskop", "game", "liburan", "wisata", "hiburan", "karaoke"],
    pakaian: ["baju", "celana", "sepatu", "sandal", "tas", "kaos", "jaket", "pakaian", "hijab", "jilbab"],
    perawatan: ["salon", "potong rambut", "cukur", "skincare", "kosmetik", "parfum", "spa"],
    rumah_tangga: ["perabot", "piring", "sapu", "lampu", "kasur", "perlengkapan rumah"],
    anak: ["popok", "pampers", "susu anak", "mainan", "anak"],
    langganan: ["netflix", "spotify", "youtube premium", "langganan", "icloud", "google one"],
    kendaraan: ["servis motor", "servis mobil", "ganti oli", "oli", "bengkel", "pajak motor", "pajak mobil", "stnk"],
    asuransi: ["asuransi", "premi"],
    hadiah: ["kado", "hadiah", "kondangan", "amplop", "nikahan"],
    sedekah: ["sedekah", "zakat", "infaq", "infak", "donasi", "masjid", "sumbangan"],
    cicilan: ["cicilan", "utang", "hutang", "kredit", "paylater", "kartu kredit"],
    tabungan: ["nabung", "tabung", "tabungan", "investasi", "reksadana", "emas"],
  },
  business: {
    bahan: ["bahan", "stok", "kulakan", "tepung", "terigu", "gula", "telur", "bahan baku", "restock", "barang dagangan", "bawang", "cabe", "cabai", "tomat", "garam", "kecap", "bumbu", "daging", "ayam", "ikan", "tahu", "tempe", "sayur", "beras", "minyak", "santan", "mentega", "margarin", "susu", "keju", "coklat", "cokelat", "buah", "kopi bubuk", "biji kopi", "gas elpiji", "elpiji", "lpg"],
    gaji_karyawan: ["gaji karyawan", "gaji pegawai", "upah", "bayar karyawan", "gaji tim", "thr"],
    sewa: ["sewa", "kontrak toko", "sewa toko", "sewa kantor", "sewa ruko"],
    utilitas: ["listrik", "pln", "token", "air", "pdam", "wifi", "internet", "indihome"],
    kemasan: ["kemasan", "packaging", "plastik", "kardus", "box", "dus", "stiker", "label"],
    marketing: ["iklan", "ads", "promosi", "endorse", "marketing", "brosur", "banner", "spanduk", "meta ads", "tiktok ads"],
    ongkir: ["ongkir", "kirim paket", "ekspedisi", "jne", "j&t", "sicepat", "kurir", "bensin", "parkir", "transport"],
    peralatan: ["alat", "peralatan", "mesin", "laptop", "printer", "etalase", "kompor"],
    perbaikan: ["servis", "perbaikan", "reparasi", "maintenance", "renovasi"],
    atk: ["atk", "kertas", "pulpen", "tinta", "map", "alat tulis", "fotokopi"],
    konsumsi: ["konsumsi", "jamuan", "makan tim", "snack rapat", "kopi", "makan", "minum"],
    software: ["aplikasi", "software", "langganan", "domain", "hosting", "canva", "zoom"],
    komisi: ["komisi", "fee", "affiliate", "reseller"],
    biaya_bank: ["biaya admin", "admin bank", "biaya transfer", "potongan bank"],
    pajak: ["pajak", "izin", "nib", "pbb", "retribusi"],
    cicilan: ["cicilan", "angsuran"],
    bayar_pinjaman: ["bayar pinjaman", "bayar utang", "bayar hutang", "lunasi pinjaman", "lunasi utang", "lunasi hutang", "cicilan kur", "kur"],
  },
};
const IN_KEYWORDS: Record<Wallet, Record<string, string[]>> = {
  personal: { gaji: ["gaji", "gajian"], bonus: ["bonus", "thr", "hadiah", "angpao"], sampingan: ["freelance", "sampingan", "proyek", "project", "honor", "fee"], investasi: ["dividen", "bunga", "imbal hasil"] },
  business: { penjualan: ["jual", "pelanggan", "pembeli", "customer", "penjualan", "terjual", "omzet", "omset", "laku", "order", "pesanan"], jasa: ["jasa", "fee", "honor", "proyek", "project"], modal: ["modal", "investor", "suntikan dana"], pinjaman_masuk: ["pinjaman", "pinjam", "utang", "hutang", "kur"] },
};
/** Buku kas bersama / titipan (SQL 035). */
const FUND_KEYWORDS: Record<"in" | "out", Record<string, string[]>> = {
  in: { iuran: ["iuran", "setoran", "uang kas", "bayar kas"], arisan_setor: ["arisan"], donasi: ["infaq", "infak", "sedekah", "sumbangan", "donasi", "zakat", "kotak amal"], dana_kantor: ["dana kantor", "dari kantor", "dana operasional"] },
  out: { arisan_bayar: ["pemenang arisan", "dapat arisan", "narik arisan", "arisan"], salur: ["santunan", "salur", "bantuan", "yatim", "dhuafa"], kegiatan: ["acara", "kegiatan", "rapat", "lomba", "agustusan", "pengajian"], konsumsi_kas: ["konsumsi", "snack", "makan", "nasi kotak", "minum"], perlengkapan: ["atk", "perlengkapan", "kertas", "spanduk"], biaya_admin: ["admin", "biaya transfer"], kembali_anggota: ["kembalikan", "dikembalikan"] },
};
const FUND_WORDS = /\b(kas rt|kas kantor|uang kas|arisan|iuran|infaq|infak|sedekah jamaah|kotak amal|kas masjid|kas kelas|kas komunitas)\b/;

/**
 * Kata kunci harus berdiri sebagai kata, bukan potongan kata lain: "kertas" bukan "tas", "fotokopi" bukan "kopi".
 * Imbuhan umum tetap dikenali ("penjualan", "makanan", "menabung"); kata 3 huruf ke bawah harus persis.
 */
const WORD_RE = new Map<string, RegExp>();
function hasWord(t: string, word: string) {
  let re = WORD_RE.get(word);
  if (!re) {
    const w = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = w.length <= 3 ? new RegExp(`(?<![a-z0-9])${w}(nya)?(?![a-z0-9])`) : new RegExp(`(?<![a-z0-9])(me|mem|men|meng|nge|di|ber|ter|per|pe|pem|pen|ke|se|pre)?${w}`);
    WORD_RE.set(word, re);
  }
  return re.test(t);
}

export function guessCategory(t: string, w: Wallet, kind: "in" | "out", fund = false) {
  const map = fund ? FUND_KEYWORDS[kind] : kind === "out" ? KEYWORDS[w] : IN_KEYWORDS[w];
  let best = "";
  let len = 0;
  for (const [k, words] of Object.entries(map)) for (const word of words) if (word.length > len && hasWord(t, word)) { best = k; len = word.length; }
  return best || (kind === "out" ? (w === "business" ? "operasional" : "lain") : "lain");
}

function jakarta(offset: number) {
  return new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/** Cari kantong yang disebut ("cash", "bank jago", "gopay", nama kantong). */
function findPocket(t: string, list: Pocket[], generic = true) {
  let best: Pocket | null = null;
  let score = 0;
  for (const p of list) {
    const prov = PROVIDERS.find((x) => x.key === p.provider);
    const words = [p.name.toLowerCase(), prov?.label.toLowerCase(), p.provider ?? undefined].filter(Boolean) as string[];
    for (const w of words) if (w.length >= 2 && t.includes(w) && w.length > score) { best = p; score = w.length; }
  }
  if (!generic) return best;
  if (!best && /\b(cash|tunai|uang cash|dompet)\b/.test(t)) best = list.find((p) => p.type === "cash") ?? null;
  if (!best && /\b(transfer|tf|bank|rekening)\b/.test(t)) best = list.find((p) => p.type === "bank") ?? null;
  if (!best && /\b(e-?wallet|qris)\b/.test(t)) best = list.find((p) => p.type === "ewallet") ?? null;
  return best;
}

/** Kata yang menandakan uang MASUK. */
const IN_RE = new RegExp(
  "\\b(" +
    [
      "terima", "diterima", "nerima", "menerima", "dapat", "dapet", "mendapat", "memperoleh", "masuk", "uang masuk", "pemasukan", "pendapatan", "penghasilan",
      "gaji", "gajian", "honor", "upah saya", "fee saya", "komisi saya", "bonus", "thr", "angpao", "cair", "pencairan", "dicairkan",
      "jual", "jualan", "terjual", "laku", "laris", "omzet", "omset", "penjualan", "dibayar", "dibayarin", "dilunasi", "pelunasan dari", "dp dari", "dp masuk",
      "transfer masuk", "transferan", "transferan dari", "ditransfer", "dikirimi", "dikirim ke saya", "kiriman dari", "dikasih", "diberi", "hadiah dari",
      "refund", "cashback", "kembalian", "pengembalian", "untung", "laba", "keuntungan", "hasil panen", "setoran dari", "bayaran", "imbalan", "dividen", "bunga deposito",
      "pinjaman masuk", "dipinjami", "modal masuk", "suntikan dana", "pesanan masuk", "orderan masuk", "order masuk",
    ].join("|") +
    ")\\b",
);
/** Kata yang menandakan uang KELUAR. */
const OUT_RE = new RegExp(
  "\\b(" +
    [
      "beli", "membeli", "dibeli", "belanja", "belanjain", "bayar", "bayarin", "membayar", "dibayarkan", "habis", "keluar", "uang keluar", "pengeluaran", "biaya", "ongkos", "ongkir",
      "kirim ke", "transfer ke", "tf ke", "kirim uang", "ngirim", "kasih ke", "ngasih", "memberi", "traktir", "jajan", "jajanin", "isi", "top ?up", "topup", "sewa", "nyewa",
      "cicil", "cicilan", "angsuran", "nyicil", "lunasin", "melunasi", "tagihan", "iuran", "donasi", "sedekah", "zakat", "infaq", "infak", "sumbang", "kondangan",
      "servis", "service", "ganti", "perbaiki", "potong rambut", "langganan", "pesan", "order", "checkout", "kulakan", "restock", "kebutuhan", "keperluan", "buat beli", "untuk beli",
      "rugi", "kehilangan", "hilang", "dipotong", "potongan", "denda", "pajak", "admin bank",
    ].join("|") +
    ")\\b",
);
const BIZ_RE = /\b(usaha|bisnis|kantor|toko|store|shop|olshop|online shop|warung saya|warung kami|kedai|cafe|kafe|resto saya|outlet|cabang|gudang|produksi|studio|butik|bengkel saya|karyawan|pegawai|staf|pembeli|pelanggan|customer|konsumen|klien|kas usaha|modal usaha|kas toko|uang toko|uang usaha|jual|jualan|terjual|laku|omzet|omset|pesanan|orderan|kulakan|stok|restock|dagangan|barang dagang|supplier|reseller)\b/;
const PERSONAL_PAY = /\b(uang pribadi|duit pribadi|dana pribadi|kantong pribadi|rekening pribadi|uang sendiri|duit sendiri|uang saya|duit saya|pribadi|talangin|talangan|nalangin|ditalangi)\b/;
/** Pemasukan usaha yang masuk ke rekening/dompet pribadi ("omzet toko 500rb masuk rekening pribadi"). */
const RECV_PERSONAL = /\b(masuk|diterima|terima|ditransfer|transfer|dibayar|dibayarkan)\s+(ke\s+)?(rekening|rek|uang|kantong|dompet|duit|akun|saldo)?\s*(pribadi|sendiri|saya)\b/;

/** Kata umum usaha (toko = store = shop, dst.): bukan pembeda antar buku, hanya penanda "ini urusan usaha". */
const GENERIC = new Set([
  "dan", "the", "of", "and", "&", "-", "buku", "kas", "keluarga", "rt", "rw", "ibu", "bapak", "pak", "bu",
  "toko", "store", "shop", "olshop", "online", "usaha", "bisnis", "kedai", "warung", "cafe", "kafe", "resto", "outlet", "cabang", "gudang", "studio", "butik", "official", "mart", "grosir", "pt", "cv", "ud",
]);

/** Kata pembeda nama buku ("Toko Hijau" -> hijau, "Toko Merah Jaya" -> merah, jaya). */
function bookTokens(name: string) {
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !GENERIC.has(w) && w.length >= 2);
}

/**
 * Buku yang disebut di kalimat. Nama lengkap dulu, lalu kata pembeda dari namanya
 * ("pengeluaran storeku hijau" -> "Toko Hijau"). Hasil: 1 buku = pasti, >1 = seri (perlu ditanyakan).
 */
function matchBooks(t: string, active: Book[]): Book[] {
  const full = active.slice().sort((a, b) => b.name.length - a.name.length).find((b) => t.includes(b.name.toLowerCase()));
  if (full) return [full];
  let best: Book[] = [];
  let score = 0;
  // Sebagian nama cukup bila ada penanda usaha/keluarga/kas ("storeku hijau"). Tanpa penanda, semua kata pembeda
  // harus disebut, supaya "beli kue" tidak masuk ke "Toko Kue Bunda".
  const hint = BIZ_RE.test(t) || FUND_WORDS.test(t) || /\b(keluarga|rumah tangga)\b/.test(t);
  for (const b of active) {
    let s = 0;
    const words = bookTokens(b.name);
    let all = words.length > 0;
    for (const w of words) {
      // Kata pendek harus berdiri sendiri; kata panjang boleh menempel ("hijauku").
      const hit = w.length >= 4 ? t.includes(w) : new RegExp(`\\b${w}\\b`).test(t);
      if (hit) s += w.length;
      else all = false;
    }
    if (!hint && !all) s = 0;
    if (s > 0 && s > score) { best = [b]; score = s; }
    else if (s > 0 && s === score) best.push(b);
  }
  return best;
}

/** Tentukan uang masuk atau keluar. sure=false bila tidak ada petunjuk atau petunjuknya bertentangan. */
export function guessKind(text: string): { kind: "in" | "out"; sure: boolean } {
  const t = ` ${text.toLowerCase()} `;
  const inHit = IN_RE.test(t);
  const outHit = OUT_RE.test(t);
  if (inHit && !outHit) return { kind: "in", sure: true };
  if (outHit && !inHit) return { kind: "out", sure: true };
  if (inHit && outHit) {
    // "beli ... dari hasil jual": kata kerja pertama yang menentukan.
    const first = (re: RegExp) => { const m = re.exec(t); return m ? m.index : Infinity; };
    const strongOut = /\b(beli|bayar|belanja|kirim ke|transfer ke|cicil|sewa)\b/;
    const strongIn = /\b(jual|jualan|menjual|terima|diterima|dapat|dapet|gajian|terjual|dibayar|cair|transfer masuk|uang masuk|pemasukan)\b/;
    const a = first(strongIn), b = first(strongOut);
    if (a !== b) return { kind: a < b ? "in" : "out", sure: true };
    return { kind: "out", sure: false };
  }
  return { kind: "out", sure: false };
}

/**
 * Pembaca kalimat sederhana (tanpa AI, gratis & tanpa batas). Contoh:
 * "aku habis beli minum harga 5rb pake uang pribadi cash", "bayar listrik kantor 1 juta pakai transfer bank jago",
 * "kebutuhan store 200rb pakai uang BCA pribadi" (biaya toko dibayar pakai kantong pribadi = talangan).
 * Mengembalikan null bila nominal tidak ditemukan.
 */
export function parseText(text: string, pockets: Pocket[], books: Book[]): (Draft & { sure: boolean }) | null {
  return parseItem(text, "", pockets, books);
}

const readDate = (t: string) => (/\bkemarin\b/.test(t) ? jakarta(-1) : /\b(2|dua) hari lalu\b/.test(t) ? jakarta(-2) : jakarta(0));
const cleanNote = (seg: string) => seg.trim().replace(/\s+/g, " ").replace(/^(?:dan|sama|terus|trus|lalu|plus|serta)\s+/i, "").replace(/^[,;:.+\-\s]+|[,;:.+\-\s]+$/g, "").slice(0, 120);

const BUY = /\b(beli|membeli|belanja|bayar|bayarin|kulakan|biaya|ongkos)\b/;
const RETURN = /\b(ganti|diganti|digantikan|mengganti|kembalikan|dikembalikan|balikin|dibalikin|pengembalian|lunasi|dilunasi|bayar|dibayar)\b/;
const DEBT = "(?:utang|hutang|piutang|pinjaman)";

/**
 * Kalimat yang bukan pemasukan/pengeluaran biasa: pindah dana, modal/pinjaman ke usaha, utang-piutang, pengembalian talangan.
 * null = bukan salah satunya, lanjut ke pembaca biasa.
 */
function special(t: string, active: Book[], pockets: Pocket[]): Partial<Draft> | null {
  const own = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal");
  const biz = active.filter((b) => b.kind === "business");
  const named = matchBooks(t, active);
  const book = named[0] ?? (BIZ_RE.test(t) ? biz[0] : undefined) ?? null;
  const inBook = book ? pockets.filter((p) => p.book_id === book.id) : [];
  const go = (href: string, text: string): Partial<Draft> => ({ go: { href, text } });

  // Talangan / pinjaman ke usaha yang dikembalikan ("talangan diganti 200rb").
  if ((/\b(talangan|talanganku)\b/.test(t) && /\b(ganti|diganti|digantikan|mengganti|kembalikan|dikembalikan|balikin|dibalikin|pengembalian|lunasi|dilunasi)\b/.test(t)) || (book && /\bpinjaman saya\b/.test(t) && RETURN.test(t)))
    return go(book ? `/keuangan/klaim?b=${book.id}` : "/keuangan/klaim", "Uang Anda yang dikembalikan usaha dicatat di Uang pribadi saya, supaya utang usaha ke Anda ikut berkurang.");
  if (/\b(kembalikan|dikembalikan|balikin|dibalikin|tarik|ambil)\s+modal\b|\bmodal\s+(saya\s+)?(dikembalikan|kembali|dibalikin)\b/.test(t))
    return go(`/keuangan/klaim${book ? `?b=${book.id}` : ""}#modal`, "Modal yang dikembalikan dicatat di Catatan modal, supaya modal Anda di usaha ikut berkurang.");

  // Uang pribadi masuk ke kas usaha: modal bila disebut "modal", selain itu pinjaman.
  const intoBiz = book?.kind === "business" && !/\b(investor|suntikan|kur|dari bank|orang lain)\b/.test(t);
  const fund = /\b(top ?up|topup|isi|tambah|nambah|tambahin|setor|suntik|masukin|masukkan)\b.*\b(modal|kas|rekening)\b/.test(t) || /\b(tambah|nambah|setor|suntik) modal\b/.test(t) || /\b(top ?up|topup)\b/.test(t) || /\b(pinjami|pinjamkan|pinjamin|meminjamkan|meminjami)\b/.test(t);
  if (intoBiz && fund && !BUY.test(t) && !/\b(uang usaha|uang toko|omzet|omset|hasil jual|hasil jualan)\b/.test(t)) {
    const from = findPocket(t, own, false) ?? findPocket(t, own) ?? own[0];
    const to = findPocket(t, inBook, false) ?? inBook[0];
    return { kind: "transfer", category: "tambah_modal", loan: !/\bmodal\b/.test(t), pocket_id: from?.id ?? null, to_pocket_id: to?.id ?? null, book_id: null, kind_sure: true };
  }
  if (book && /\bsetor\b/.test(t) && /\b(uang usaha|uang toko|omzet|omset|hasil jual|hasil jualan)\b/.test(t) && !/\bke (rekening )?pribadi\b/.test(t))
    return go("/keuangan/kekayaan", "Uang usaha yang Anda pegang disetor lewat Kekayaan bersih, bagian Uang usaha di kantong pribadi.");

  // Pinjam-meminjam dengan orang lain.
  const lend = /\b(pinjami|pinjamin|pinjamkan|meminjamkan|meminjami|kasih pinjam|kasih utang|ngutangin|dipinjam|piutang baru)\b/.test(t);
  if (lend) return go("/keuangan/tagihan?baru=lend", "Uang yang Anda pinjamkan bukan pengeluaran. Catat sebagai piutang, supaya mudah ditagih.");
  // Uang orang lain yang hanya numpang di rekening (SQL 157). Kas bersama memang seluruhnya titipan, jadi tidak ikut.
  if (book?.kind !== "fund" && /\b(uang lewat|numpang lewat|cuma lewat|hanya lewat|sekadar lewat)\b/.test(t)) return { kind: /\b(teruskan|diteruskan|terusin|kirim|dikirim|bayar|dibayar|bayarkan|keluar)\b/.test(t) ? "out" : "in", category: "lewat", kind_sure: true };
  const paysDebt = new RegExp(`\\b(bayar|dibayar|membayar|lunasi|melunasi|dilunasi|lunasin|cicil|nyicil|kembalikan|balikin)\\b.*\\b${DEBT}\\b`).test(t);
  if (paysDebt && !book) return go("/keuangan/tagihan", "Pembayaran utang atau piutang dicatat di Tagihan & Piutang, supaya sisanya ikut berkurang.");
  const borrow = !paysDebt && (/\b(pinjam|minjam|meminjam|ngutang|berutang|berhutang|dipinjami|dipinjamin)\b/.test(t) || new RegExp(`\\b(dapat|dapet|terima|nerima|cair|pencairan|masuk|ambil)\\b.*\\b${DEBT}\\b|\\b${DEBT}\\b.*\\b(cair|masuk)\\b`).test(t));
  if (borrow && !BUY.test(t)) {
    if (book?.kind === "business") return { kind: "in", category: "pinjaman_masuk", kind_sure: true };
    if (!book) return go("/keuangan/tagihan?baru=owe", "Uang pinjaman bukan pemasukan. Catat sebagai utang, supaya jatuh temponya diingatkan.");
  }
  if (paysDebt && book?.kind === "business") return { kind: "out", category: "bayar_pinjaman", kind_sure: true };

  // Usaha ke pribadi: gaji diri / ambil keuntungan.
  if (book?.kind === "business" && !/\b(karyawan|pegawai|tim|staf)\b/.test(t) && /\b(gaji (saya|sendiri|diri|dari)|ambil (gaji|untung|keuntungan|laba)|prive)\b/.test(t))
    return { kind: "transfer", category: "gaji_diri", pocket_id: (findPocket(t, inBook, false) ?? inBook[0])?.id ?? null, to_pocket_id: (findPocket(t, own, false) ?? own[0])?.id ?? null, book_id: null, kind_sure: true };

  // Pindah antar kantong: dua kantong berbeda disebut, atau tarik/setor tunai, isi saldo.
  const all = [...own, ...pockets.filter((p) => p.book_id && active.some((b) => b.id === p.book_id && b.role !== "recorder"))];
  const cash = own.find((p) => p.type === "cash");
  if (/\btarik tunai\b/.test(t) && cash) {
    const from = findPocket(t, all.filter((p) => p.type !== "cash"), false) ?? own.find((p) => p.type === "bank");
    if (from) return { kind: "transfer", category: "pindah", pocket_id: from.id, to_pocket_id: cash.id, book_id: null, kind_sure: true };
  }
  if (/\bsetor tunai\b/.test(t) && cash) {
    const to = findPocket(t, all.filter((p) => p.type !== "cash"), false) ?? own.find((p) => p.type === "bank");
    if (to) return { kind: "transfer", category: "pindah", pocket_id: cash.id, to_pocket_id: to.id, book_id: null, kind_sure: true };
  }
  if (/\b(pindah|pindahin|pindahkan|transfer|tf|geser|top ?up|topup|isi saldo)\b/.test(t) && !BUY.test(t)) {
    const cut = /\bke\b/.exec(t);
    const back = /\bdari\b/.exec(t);
    if (!cut && !back) return null;
    // Bagian setelah "ke" = tujuan, setelah "dari" = asal.
    const toTxt = cut ? t.slice(cut.index, back && back.index > cut.index ? back.index : undefined) : t.slice(0, back!.index);
    const fromTxt = back ? t.slice(back.index, cut && cut.index > back.index ? cut.index : undefined) : t.slice(0, cut!.index);
    const from = findPocket(fromTxt, all, false);
    const rest = all.filter((p) => p.id !== from?.id);
    const to = findPocket(toTxt, book && toTxt.includes(book.name.toLowerCase()) ? rest.filter((p) => p.book_id === book.id) : rest, false);
    if (from && to) return { kind: "transfer", category: "pindah", pocket_id: from.id, to_pocket_id: to.id, book_id: null, kind_sure: true };
  }
  return null;
}

/**
 * Baca satu transaksi. seg = bagian kalimat milik transaksi ini ("bensin 50rb pakai OVO"),
 * ctx = keterangan bersama untuk semua transaksi ("pakai uang pribadi untuk kebutuhan bisnis").
 * Petunjuk di seg menang atas ctx (kantong, masuk/keluar). carry = jenis transaksi sebelumnya
 * ("beli bawang 5rb, cabe 10rb": cabe ikut "beli").
 */
const NEVER_SOLD = ["tagihan", "transport", "pulsa", "kesehatan", "pendidikan", "langganan", "kendaraan", "asuransi", "sedekah", "cicilan", "gaji_karyawan", "sewa", "utilitas", "ongkir", "marketing"];

function parseItem(seg: string, ctx: string, pockets: Pocket[], books: Book[], carry?: "in" | "out"): (Draft & { sure: boolean }) | null {
  const s = ` ${seg.toLowerCase()} `;
  const c = ctx ? ` ${ctx.toLowerCase()} ` : " ";
  const t = `${s}${c}`;
  const amount = parseAmount(s);
  if (!amount) return null;
  const active = books.filter((b) => b.status === "active");
  const sp = special(t, active, pockets);
  if (sp && (sp.go || sp.kind === "transfer")) {
    return { kind: "transfer", category: "", wallet: "personal", pocket_id: null, book_id: null, amount, date: readDate(t), note: cleanNote(seg), kind_sure: true, sure: true, pay_personal: null, ...sp };
  }
  let { kind, sure: kindSure } = guessKind(s);
  if (sp?.kind === "in" || sp?.kind === "out") { kind = sp.kind; kindSure = true; }
  // Tanpa kata kerja, kata bendanya sering sudah jelas ("bensin 20rb" = keluar, "omzet 1jt" = masuk).
  // Dicek sebelum ikut jenis transaksi sebelumnya, supaya "jualan 350rb, bensin 20rb" tidak jadi dua pemasukan.
  if (!kindSure) {
    const outCats = [guessCategory(s, "personal", "out"), guessCategory(s, "business", "out")].filter((x) => x !== "lain" && x !== "operasional");
    const inHit = guessCategory(s, "personal", "in") !== "lain" || guessCategory(s, "business", "in") !== "lain";
    // Setelah "jual ...", barang ("gula 30rb") kemungkinan ikut terjual; hanya biaya yang jelas bukan dagangan yang dibalik.
    const outHit = carry === "in" ? outCats.some((x) => NEVER_SOLD.includes(x)) : outCats.length > 0;
    if (outHit !== inHit) { kind = outHit ? "out" : "in"; kindSure = true; }
  }
  if (!kindSure && carry) { kind = carry; kindSure = true; }
  else if (!kindSure && ctx) ({ kind, sure: kindSure } = guessKind(t));
  // Buku yang disebut namanya ("toko hijau", "hijau", "keluarga").
  const named = matchBooks(t, active);
  let book = named.length === 1 ? named[0] : null;
  // Beberapa buku sama cocoknya: tanyakan pilihannya.
  let choices: Book[] = named.length > 1 ? named : [];
  if (!book && /\b(keluarga|rumah tangga|bareng istri|bareng suami)\b/.test(t)) book = active.find((b) => b.kind === "family") ?? null;
  if (!book && FUND_WORDS.test(t)) book = active.find((b) => b.kind === "fund") ?? null;
  if (!book && BIZ_RE.test(t) && !(kind === "in" && /\bpribadi\b/.test(t) && !RECV_PERSONAL.test(t))) {
    // Hanya 1 usaha: langsung ke sana. Lebih dari 1 dan tidak ada nama yang disebut: tanyakan.
    const biz = active.filter((b) => b.kind === "business");
    if (biz.length === 1) book = biz[0];
    else if (biz.length > 1) choices = biz;
  }
  if (choices.length) book = choices[0];
  const own = pockets.filter((p) => !p.book_id && p.own !== false);
  const list = book ? pockets.filter((p) => p.book_id === book!.id) : own;
  const wallet: Wallet = book?.kind === "business" ? "business" : "personal";
  // Nama buku ("Keluarga …", "… Store") bukan petunjuk kategori. Kategori dibaca dari bagian transaksi ini dulu.
  const strip = (x: string) => (book ? [book.name.toLowerCase(), "keluarga", "rumah tangga"].reduce((y, w) => y.split(w).join(" "), x) : x);
  const fund = book?.kind === "fund";
  let category = guessCategory(strip(s), wallet, kind, fund);
  if (ctx && (category === "lain" || category === "operasional")) category = guessCategory(strip(t), wallet, kind, fund);
  if (sp?.category) category = sp.category;
  // Kantong yang disebut di bagian ini menang atas keterangan bersama.
  const mineSeg = findPocket(s, own, false);
  const bookSeg = book ? findPocket(s, list, false) : null;
  // Biaya buku bersama dibayar pakai uang pribadi = talangan (hanya pemilik/pengelola).
  let payPersonal: Pocket | null = null;
  if (book && kind === "out" && book.role !== "recorder" && own.length) {
    if (PERSONAL_PAY.test(s) || (mineSeg && !bookSeg)) payPersonal = mineSeg ?? findPocket(c, own, false) ?? findPocket(s, own) ?? findPocket(c, own) ?? own[0];
    else if (!bookSeg && ctx) {
      const mine = findPocket(c, own, false);
      const bookPocket = findPocket(c, list, false);
      if (PERSONAL_PAY.test(c) || (mine && !bookPocket)) payPersonal = mine ?? findPocket(c, own) ?? own[0];
    }
  }
  // Pemasukan buku yang diterima di kantong pribadi (hanya pemilik/pengelola, SQL 071).
  if (book && kind === "in" && book.role !== "recorder" && own.length) {
    if (RECV_PERSONAL.test(s) || (mineSeg && !bookSeg)) payPersonal = mineSeg ?? findPocket(c, own, false) ?? findPocket(s, own) ?? own[0];
    else if (!bookSeg && ctx) {
      const mine = findPocket(c, own, false);
      const bookPocket = findPocket(c, list, false);
      if (RECV_PERSONAL.test(c) || (mine && !bookPocket)) payPersonal = mine ?? findPocket(c, own) ?? own[0];
    }
  }
  const pocket = (payPersonal ? null : (book ? bookSeg : mineSeg) ?? findPocket(s, list) ?? findPocket(c, list)) ?? list[0] ?? null;
  const date = readDate(t);
  const note = cleanNote(seg);
  const sure = kindSure && category !== "lain" && category !== "operasional";
  return {
    kind, amount, category, wallet, pocket_id: pocket?.id ?? null, date, note,
    sure: sure && !choices.length, kind_sure: kindSure, pay_personal: payPersonal?.id ?? null,
    book_id: book?.id ?? null, book_choices: choices.length ? choices.map((b) => ({ id: b.id, name: b.name })) : undefined,
  };
}

/** Posisi akhir tiap nominal di kalimat ("2 juta 500 ribu" dihitung satu). Angka kecil tanpa satuan (jumlah barang) diabaikan. */
function amountEnds(t: string): number[] {
  const re = /(\d+(?:[.,]\d+)*)\s*(jt|juta|rb|ribu|k|miliar|milyar)?(?![a-z0-9])/g;
  const rank = (u: string) => (u === "jt" || u === "juta" ? 2 : u === "miliar" || u === "milyar" ? 3 : u ? 1 : 0);
  const ends: number[] = [];
  let last: { u: number; end: number } | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const u = rank(m[2] ?? "");
    const raw = m[1];
    const n = u ? 1 : /^\d{1,3}([.,]\d{3})+$/.test(raw) ? Number(raw.replace(/[.,]/g, "")) : Number(raw.replace(",", "."));
    if (!u && n < 500) continue;
    const end = m.index + m[0].length;
    // Lanjutan nominal yang sama ("2 juta 500 ribu"): satuan makin kecil dan berdempetan.
    if (last && u && last.u > u && m.index - last.end <= 2) { ends[ends.length - 1] = end; last = { u, end }; continue; }
    ends.push(end);
    last = { u, end };
  }
  return ends;
}

/**
 * Beberapa transaksi dalam satu kalimat:
 * "beli bawang 5rb, cabe 10rb, bensin 50rb pakai OVO. Pake uang pribadi untuk kebutuhan bisnis."
 * -> 3 transaksi. Bagian tanpa nominal ("pake uang pribadi untuk bisnis") berlaku untuk semua,
 * petunjuk di dalam bagian satu transaksi ("bensin ... pakai OVO") hanya untuk transaksi itu.
 * Satu nominal saja = sama seperti parseText.
 */
export function parseMany(text: string, pockets: Pocket[], books: Book[]): (Draft & { sure: boolean })[] {
  const clean = text.replace(/[ \t]+/g, " ").trim();
  // Pecah per kalimat/koma: koma, titik, titik koma, baris baru. Titik/koma di dalam angka ("25.000", "1,5jt") tidak memecah.
  const parts = clean.split(/(?<!\d)[.,]|[.,](?!\d)|[;\n]/).map((x) => x.trim()).filter(Boolean);
  const hasAmount = (x: string) => amountEnds(x.toLowerCase().replace(/rp\.?\s*/g, (r) => " ".repeat(r.length))).length > 0;
  const items: string[] = [];
  const shared: string[] = [];
  for (const p of parts) {
    // Bagian tanpa nominal sama sekali ("pake uang pribadi untuk bisnis") = keterangan untuk semua transaksi.
    if (!hasAmount(p)) { shared.push(p); continue; }
    // Di dalam satu bagian: pecah di "dan/sama/terus/lalu/+"; potongan tanpa nominal ikut potongan berikutnya
    // ("bawang dan cabe 15rb" = satu transaksi), atau potongan sebelumnya bila paling akhir ("gaji 5jt dan masuk BCA").
    const bits = p.split(/\s(?:dan|sama|terus|trus|lalu|plus|serta)\s|\s\+\s/i).map((x) => x.trim()).filter(Boolean);
    const chunks: string[] = [];
    let pend = "";
    for (const x of bits) {
      if (hasAmount(x)) { chunks.push(pend ? `${pend} dan ${x}` : x); pend = ""; }
      else pend = pend ? `${pend} dan ${x}` : x;
    }
    if (pend) chunks[chunks.length - 1] += ` ${pend}`;
    // Beberapa nominal tanpa pemisah ("bawang 5rb cabe 10rb"): pecah setelah tiap nominal, sisa ikut yang terakhir.
    for (const ch of chunks) {
      const ends = amountEnds(ch.toLowerCase().replace(/rp\.?\s*/g, (r) => " ".repeat(r.length)));
      let from = 0;
      ends.forEach((e, i) => {
        const to = i === ends.length - 1 ? ch.length : e;
        items.push(ch.slice(from, to));
        from = to;
      });
    }
  }
  if (items.length <= 1) {
    const one = parseText(text, pockets, books);
    return one ? [one] : [];
  }
  const ctx = shared.join(". ");
  // Kata kerja pembuka ("beli ...") berlaku untuk transaksi berikutnya yang tidak menyebut sendiri.
  const out: (Draft & { sure: boolean })[] = [];
  let carry: "in" | "out" | undefined;
  let day = "";
  for (const seg of items.slice(0, 12)) {
    const d = parseItem(seg, ctx, pockets, books, carry);
    if (!d) continue;
    if (d.kind_sure !== false && d.kind !== "transfer") carry = d.kind as "in" | "out";
    // "kemarin beli sayur 25rb, kopi 5rb": tanggalnya ikut ke transaksi berikutnya, kecuali disebut lain.
    if (day && d.date === jakarta(0) && !/\b(hari ini|tadi)\b/i.test(seg)) d.date = day;
    day = d.date;
    out.push(d);
  }
  return out;
}

/** Pastikan hasil AI hanya memakai kategori & kantong yang benar-benar ada. */
export function sanitize(d: Partial<Draft> & { book_id?: string | null }, pockets: Pocket[], books: Book[]): Draft | null {
  const amount = Math.round(Number(d.amount) || 0);
  if (amount <= 0 || amount >= 100_000_000_000) return null;
  const kind: "in" | "out" = d.kind === "in" ? "in" : "out";
  const book = books.find((b) => b.id === d.book_id && b.status === "active") ?? null;
  let pocket = pockets.find((p) => p.id === d.pocket_id) ?? null;
  if (pocket && (pocket.book_id ?? null) !== (book?.id ?? null)) pocket = null;
  const list = pockets.filter((p) => (book ? p.book_id === book.id : !p.book_id && p.own !== false));
  pocket = pocket ?? list[0] ?? null;
  const wallet: Wallet = pocket?.wallet ?? (book?.kind === "business" ? "business" : "personal");
  const cats = catList(wallet, kind, book?.kind);
  const category = cats.some((c) => c.key === d.category) ? String(d.category) : kind === "out" ? (wallet === "business" ? "operasional" : "lain") : "lain";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.date ?? "")) && String(d.date) <= jakarta(0) && String(d.date) >= jakarta(-366) ? String(d.date) : jakarta(0);
  // Talangan hanya untuk biaya buku bersama, dibayar dari kantong pribadi milik sendiri, oleh pemilik/pengelola.
  const pay = book && book.role !== "recorder" ? pockets.find((p) => p.id === d.pay_personal && !p.book_id && p.own !== false) : null;
  return { kind, amount, category, wallet, pocket_id: pocket?.id ?? null, date, note: String(d.note ?? "").slice(0, 200), pay_personal: pay?.id ?? null, kind_sure: d.kind_sure ?? true, book_id: book?.id ?? null };
}
