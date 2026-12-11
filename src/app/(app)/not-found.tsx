import Link from "next/link";
import { BackButton } from "@/components/back-button";

/** Dipakai bila data di dalam aplikasi tidak ada lagi (mis. sudah dihapus). Tetap di dalam menu aplikasi. */
export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-4xl">🔎</p>
      <h1 className="mt-3 text-xl font-bold text-ink">Data ini sudah tidak ada</h1>
      <p className="mt-2 text-sm text-muted">Kemungkinan sudah dihapus, dipindah, atau Anda tidak punya akses lagi.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <BackButton />
        <Link href="/today" className="btn-primary">Ke Hari ini</Link>
      </div>
    </div>
  );
}
