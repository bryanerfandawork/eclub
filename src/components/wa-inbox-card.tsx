import Link from "next/link";
import { Lock, MessageCircle } from "lucide-react";

/**
 * Asisten WhatsApp: catat lewat WA + ringkasan pagi. number = nomor EClub (null = fitur belum diaktifkan admin).
 * allowed = paket pengguna mendapat fitur ini (Admin > Paket); bila tidak, tampil ajakan Pro AI.
 */
export function WaInboxCard({ number, allowed, compact = false }: { number: string | null; allowed: boolean; compact?: boolean }) {
  if (!number) return null;
  const href = `https://wa.me/${number}?text=${encodeURIComponent("menu")}`;
  if (compact)
    return allowed ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl px-1 text-sm hover:underline">
        <MessageCircle className="h-4 w-4 shrink-0 text-success" />
        <span className="min-w-0 flex-1 truncate text-muted">
          Lagi sibuk? <b className="text-heading">Catat lewat WhatsApp</b>, cukup kirim pesan
        </span>
      </a>
    ) : (
      <Link href="/panduan-wa" className="flex items-center gap-2 rounded-xl px-1 text-sm hover:underline">
        <MessageCircle className="h-4 w-4 shrink-0 text-success" />
        <span className="min-w-0 flex-1 truncate text-muted">
          <b className="text-heading">Asisten WhatsApp</b>: catat cukup balas WA <span className="text-xs">(Pro AI)</span>
        </span>
      </Link>
    );
  return (
    <section className="card p-5 lg:p-6">
      <h2 className="flex items-center gap-2 font-bold text-heading">
        <MessageCircle className="h-5 w-5 text-success" /> Asisten WhatsApp
        {!allowed && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-heading">
            <Lock className="h-3 w-3" /> Pro AI
          </span>
        )}
      </h2>
      <p className="mt-1 text-sm text-muted">Tidak sempat buka aplikasi? Kirim pesan ke nomor EClub dari nomor WhatsApp di profil ini. Setiap pagi Anda juga dapat daftar kerja hari ini + yang terlewat.</p>
      <ul className="mt-3 space-y-1 rounded-xl bg-paper p-3 font-mono text-xs text-ink">
        <li>catat jualan 350rb, bensin 20rb</li>
        <li>rencana: telepon supplier, kirim paket</li>
        <li>selesai 1</li>
        <li>centang olahraga</li>
        <li>syukur: anak sehat, pelanggan baru</li>
      </ul>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {allowed ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="btn bg-success text-white hover:brightness-110">
            <MessageCircle className="h-4 w-4" /> Buka chat EClub
          </a>
        ) : (
          <Link href="/paket#pro-ai" className="btn bg-brand text-white hover:brightness-110">
            <Lock className="h-4 w-4 text-gold" /> Buka dengan Pro AI
          </Link>
        )}
        <Link href="/panduan-wa" className="btn-ghost">Panduan lengkap</Link>
      </div>
    </section>
  );
}
