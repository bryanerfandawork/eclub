import Link from "next/link";
import { ArrowRight, Crown, Plus, Sparkles } from "lucide-react";

/** Ajakan setelah mimpi pertama: kebanyakan orang punya lebih dari satu mimpi. */
export function MoreDreams({ canAdd, nextHref = "/kenalan", nextLabel = "Lanjut: Kenali cara EClub bekerja" }: { canAdd: boolean; nextHref?: string; nextLabel?: string }) {
  return (
    <section className="mb-5 overflow-hidden rounded-3xl border border-gold/50 bg-gold-soft/60 p-5 lg:p-6">
      <p className="flex items-center gap-2 text-lg font-bold text-heading">
        <Sparkles className="h-5 w-5 text-gold" /> Mimpi pertama Anda sudah tercatat! 🎉
      </p>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink">
        Pada langkah kecil mimpi Anda, tekan “Kerjakan hari ini” supaya masuk ke halaman Hari ini. Punya mimpi lain? Boleh ditambah sekarang atau kapan saja.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {canAdd ? (
          <Link href="/goals/baru" className="btn-primary">
            <Plus className="h-4 w-4" /> Tambah mimpi lain
          </Link>
        ) : (
          <Link href="/paket" className="btn-primary">
            <Crown className="h-4 w-4 text-gold" /> Tulis semua mimpi dengan Plus
          </Link>
        )}
        <Link href={nextHref} className="btn-ghost">
          {nextLabel} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {!canAdd && <p className="mt-2 text-xs text-muted">Paket gratis menyimpan 1 mimpi. Plus membuka mimpi tanpa batas, laporan People Style lengkap, dan ide income personal.</p>}
    </section>
  );
}
