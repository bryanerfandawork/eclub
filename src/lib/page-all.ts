/**
 * Baca semua baris, 1.000 per halaman. Supabase memotong setiap jawaban di 1.000 baris tanpa pesan apa pun,
 * walau ditulis .limit(5000), jadi daftar atau jumlah uang bisa kurang. Kueri wajib punya .order() yang unik.
 */
export async function pageAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<{ rows: T[]; error: unknown }> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) return { rows, error };
    const part = (data ?? []) as T[];
    rows.push(...part);
    if (part.length < 1000) return { rows, error: null };
  }
}
