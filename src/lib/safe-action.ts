type Act<S, P> = (prev: S, f: P) => Promise<S> | S;
const cache = new WeakMap<object, unknown>();
const wrappedSet = new WeakSet<object>();
const LIMIT = 15_000;

export const STUCK_EVENT = "eclub:stuck";

/**
 * Pengaman tombol Simpan (14 Des, diperketat 20 Des): tombol tidak boleh berputar terus.
 * - Bila server lambat lebih dari 15 detik, tombol kembali normal dengan pesan jelas, dan
 *   muncul tombol "Muat ulang" di layar (antrean simpan di HP bisa macet sampai halaman dimuat ulang).
 * - Bila koneksi putus / server error, tampil pesan, bukan layar error.
 * Pindah halaman (redirect) dari server tetap berjalan seperti biasa.
 * Sekarang dipasang otomatis untuk SEMUA form lewat useActionState dari "@/lib/action-state".
 */
export function safe<S, P>(action: Act<S, P>, limit = LIMIT): (prev: S, f: P) => Promise<S> {
  if (wrappedSet.has(action)) return action as (prev: S, f: P) => Promise<S>;
  const hit = cache.get(action);
  if (hit) return hit as (prev: S, f: P) => Promise<S>;
  const wrapped = async (prev: S, f: P): Promise<S> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const slow = new Promise<S>((resolve) => {
      timer = setTimeout(() => {
        if (typeof window !== "undefined") window.dispatchEvent(new Event(STUCK_EVENT));
        resolve({ error: "Server sedang lambat. Perubahan mungkin sudah tersimpan: ketuk Muat ulang untuk memastikan." } as S);
      }, limit);
    });
    try {
      return await Promise.race([Promise.resolve(action(prev, f)), slow]);
    } catch (e) {
      const digest = e && typeof e === "object" && "digest" in e ? String((e as { digest?: unknown }).digest) : "";
      if (digest.startsWith("NEXT_")) throw e;
      return { error: typeof navigator !== "undefined" && !navigator.onLine ? "Internet terputus. Cek koneksi lalu coba lagi." : "Gagal menyimpan karena gangguan koneksi. Coba lagi." } as S;
    } finally {
      clearTimeout(timer);
    }
  };
  wrappedSet.add(wrapped);
  cache.set(action, wrapped);
  return wrapped;
}
