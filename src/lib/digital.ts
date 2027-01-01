/** Bahan siap pakai (SQL 173): dijual satuan di /bahan, dan menjadi bonus peserta acara yang slug-nya sama. */
export type DigitalItem = {
  id: string; slug: string; title: string; description: string; price: number; event_slug: string | null;
  /** yes = bisa diunduh, soon = terbuka pada hari acara, no = belum dimiliki. */
  has: "yes" | "soon" | "no";
};

/**
 * "lebih dari 3 kali lipat". Kosong bila nilainya belum melewati 2 kali harga.
 * Nilai yang dihitung hanya harga yang benar-benar berlaku (bahan yang memang sedang dijual).
 */
export function kelipatan(value: number, price: number): string {
  if (price <= 0) return "";
  const n = Math.ceil(value / price) - 1;
  return n >= 2 ? `lebih dari ${n} kali lipat` : "";
}
