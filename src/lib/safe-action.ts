import type { FormState } from "@/app/actions/auth";

type Act = (prev: FormState, f: FormData) => Promise<FormState>;
const cache = new WeakMap<Act, Act>();
const LIMIT = 25_000;

/**
 * Pengaman tombol Simpan (14 Des): tombol tidak boleh berputar terus.
 * - Bila server lambat lebih dari 25 detik, tombol kembali normal dengan pesan jelas.
 * - Bila koneksi putus / server error, tampil pesan, bukan layar error.
 * Pindah halaman (redirect) dari server tetap berjalan seperti biasa.
 */
export function safe(action: Act): Act {
  const hit = cache.get(action);
  if (hit) return hit;
  const wrapped: Act = async (prev, f) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const slow = new Promise<FormState>((resolve) => {
      timer = setTimeout(
        () => resolve({ error: "Server sedang lambat. Perubahan mungkin sudah tersimpan: muat ulang halaman untuk memastikan, lalu coba lagi bila belum." }),
        LIMIT,
      );
    });
    try {
      return await Promise.race([action(prev, f), slow]);
    } catch (e) {
      const digest = e && typeof e === "object" && "digest" in e ? String((e as { digest?: unknown }).digest) : "";
      if (digest.startsWith("NEXT_")) throw e;
      return { error: typeof navigator !== "undefined" && !navigator.onLine ? "Internet terputus. Cek koneksi lalu coba lagi." : "Gagal menyimpan karena gangguan koneksi. Coba lagi." };
    } finally {
      clearTimeout(timer);
    }
  };
  cache.set(action, wrapped);
  return wrapped;
}
