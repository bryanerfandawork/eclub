"use client";

import { useRouter } from "next/navigation";
import { Component, Suspense, startTransition, type ReactNode } from "react";

/**
 * Satu bagian halaman yang dimuat menyusul (28 Des 2026, Ridha: yang atas aktif dulu, fitur di bawahnya muncul setelahnya).
 * Selama dimuat tampil `wait`. Kalau bagian ini gagal, hanya bagian ini yang meminta dicoba lagi, halaman lain tetap jalan.
 */
export function Part({ children, wait = null, quiet = false }: { children: ReactNode; wait?: ReactNode; /** Gagal = tidak menampilkan apa pun (untuk ajakan dan hiasan). */ quiet?: boolean }) {
  const router = useRouter();
  return (
    <Guard quiet={quiet} retry={() => router.refresh()}>
      <Suspense fallback={wait}>{children}</Suspense>
    </Guard>
  );
}

type Props = { children: ReactNode; quiet: boolean; retry: () => void };

class Guard extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(e: unknown) {
    // redirect(), notFound(), dan sejenisnya milik Next.js harus diteruskan.
    if (String((e as { digest?: string } | null)?.digest ?? "").startsWith("NEXT_")) throw e;
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.quiet) return null;
    return (
      <div className="card flex items-center justify-between gap-3 p-4 text-sm">
        <span className="text-muted">Bagian ini belum berhasil dimuat.</span>
        <button
          type="button"
          data-no-busy
          className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-brand"
          onClick={() =>
            startTransition(() => {
              this.props.retry();
              this.setState({ failed: false });
            })
          }
        >
          Coba lagi
        </button>
      </div>
    );
  }
}

/** Bayangan kartu selama dimuat. Tingginya dibuat mirip isinya supaya halaman tidak melompat. */
export function Wait({ h = "h-24" }: { h?: string }) {
  return <div className={`${h} animate-pulse rounded-2xl bg-line/40`} aria-hidden />;
}
