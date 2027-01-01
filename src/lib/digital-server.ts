import "server-only";
import type { DigitalItem } from "./digital";
import { createAdminClient } from "./supabase/admin";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

const DEMO: DigitalItem[] = (
  [
    ["perintah-ai", "100 Perintah AI Siap Salin", "Untuk menata pikiran, menjual, membuat konten, dan mengurus uang.", 99000],
    ["balasan-wa", "50 Balasan WhatsApp Siap Kirim", "Saat ditawar, belum dibayar, dikomplain, sampai mengajak pelanggan lama kembali.", 79000],
    ["ide-konten", "90 Ide Konten untuk 90 Hari", "Satu ide untuk satu hari. Tidak perlu lagi bingung mau mengunggah apa.", 79000],
    ["kalkulator-harga", "Kalkulator Harga Jual dan Untung", "File Excel. Isi modalnya, lalu terlihat untung per barang.", 49000],
    ["corong", "Lembar Corong Pemasaran", "Isi lima angka, lalu terlihat bagian usaha yang paling bocor.", 49000],
    ["lembar-kerja", "Lembar Kerja Nyala Lagi", "Sembilan halaman untuk menata beban dan menyusun rencana 90 hari.", 49000],
    ["kartu-saku", "Kartu Saku 10 Ilmu", "Inti setiap ilmu dan cara memakainya.", 29000],
  ] as const
).map(([slug, title, description, price], i) => ({ id: slug, slug, title, description, price, event_slug: "nyala-lagi", has: i === 0 ? "yes" : "no" }));

/** Daftar bahan untuk member yang sedang masuk. Kosong sebelum SQL 173 jalan atau filenya belum diunggah. */
export async function getMyDigital(): Promise<DigitalItem[]> {
  if (isDemoMode) return DEMO;
  const { data, error } = await (await createClient()).rpc("digital_overview");
  return error ? [] : ((data ?? []) as DigitalItem[]);
}

/** Harga bahan yang sedang dijual, untuk halaman penjualan. Yang belum bisa dibeli tidak ikut, jadi nilainya selalu nyata. */
export async function getDigitalPrices(eventSlug: string): Promise<Record<string, number>> {
  if (isDemoMode) return Object.fromEntries(DEMO.map((x) => [x.slug, x.price]));
  const { data } = (await createAdminClient()?.from("digital_items").select("slug, price").eq("event_slug", eventSlug).eq("published", true).not("file_path", "is", null)) ?? { data: null };
  return Object.fromEntries((data ?? []).map((x) => [x.slug as string, x.price as number]));
}
