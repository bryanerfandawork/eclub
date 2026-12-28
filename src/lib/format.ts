export function rupiah(n: number | null | undefined) {
  if (n == null) return "–";
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
}

export function compactRupiah(n: number) {
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (n >= 1_000) return `Rp${(n / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return `Rp${n}`;
}

/** "Selasa, 15 Desember 2026". Semua tanggal di aplikasi menyebut harinya (Ridha, 15 Des 2026). */
export function tanggal(iso: string | null) {
  if (!iso) return "–";
  return new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Sisa bulan menuju tanggal target (minimal 1). */
export function monthsUntil(iso: string | null) {
  if (!iso) return null;
  const now = new Date();
  const t = new Date(iso + "T00:00:00");
  const m = (t.getFullYear() - now.getFullYear()) * 12 + (t.getMonth() - now.getMonth());
  return Math.max(1, m);
}

export function dreamProgress(target: number | null, saved: number) {
  if (!target) return 0;
  return Math.min(100, Math.round((saved / target) * 100));
}

/** Jam sekarang di WIB (0-23). */
export function hourWib(d = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(d)) % 24;
}

/**
 * Satu-satunya aturan sapaan waktu di aplikasi (WIB): 04-10 pagi, 11-14 siang, 15-17 sore, 18-03 malam.
 * Semua sapaan (judul Taman, kalimat avatar, Layar Mulai Hari) wajib memakai ini supaya tidak saling bertentangan.
 */
export function greetOf(h: number): "Selamat pagi" | "Selamat siang" | "Selamat sore" | "Selamat malam" {
  if (h >= 4 && h < 11) return "Selamat pagi";
  if (h >= 11 && h < 15) return "Selamat siang";
  if (h >= 15 && h < 18) return "Selamat sore";
  return "Selamat malam";
}

/**
 * Kalimat yang disimpan sekali sehari (mis. Pengingat cerdas) dibaca pagi sampai malam: sapaan waktunya disesuaikan saat tampil.
 * "Selamat pagi, Rina!" pada pukul 14.27 menjadi "Selamat siang, Rina!".
 */
export function greetNow(text: string, h = hourWib()): string {
  const g = greetOf(h);
  return text
    .replace(/^(\s*)(?:selamat\s+)?(?:pagi|siang|sore|malam)(?=\s*[,!.])/i, (_, s: string) => s + g)
    .replace(/\bselamat (?:pagi|siang|sore|malam)\b/gi, (m) => (m[0] === "S" ? g : g.toLowerCase()));
}

export function greeting() {
  return greetOf(hourWib());
}

/** Tanggal hari ini (YYYY-MM-DD) menurut waktu Indonesia Barat. */
export function todayJakarta(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export function hariSingkat(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { weekday: "short" });
}

export function tanggalPanjang(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
}

/** "Selasa, 26 Nov" (tanpa tahun), untuk daftar tugas, jadwal, tenggat. */
export function tanggalPendek(iso: string) {
  return new Date(iso.slice(0, 10) + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" });
}

/** Tanggal + jam WIB dari timestamp: "Selasa, 15 Des, 01.16". */
export function waktuWib(iso: string) {
  return new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

/** Tanggal WIB dari timestamp: "Selasa, 15 Des". */
export function tanggalWib(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
}
