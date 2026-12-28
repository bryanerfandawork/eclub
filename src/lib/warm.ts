import "server-only";

/**
 * Mulai mengambil data SEKARANG, dibaca belakangan (28 Des 2026). Untuk halaman panjang yang membaca data satu per satu:
 * panggil sekali di atas, lalu `await getX()` di bawahnya tinggal mengambil hasilnya, tanpa antre bergantian.
 * Syarat: fungsinya dibungkus cache() dari React dan dipanggil dengan isian yang sama persis (teks atau angka, bukan objek baru).
 */
export function warm(...jobs: (() => Promise<unknown>)[]) {
  // Kegagalan ditangani di tempat data itu benar-benar dibaca.
  for (const job of jobs) void job().catch(() => {});
}
