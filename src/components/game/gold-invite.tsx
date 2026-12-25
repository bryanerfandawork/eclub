import Link from "next/link";

export type Invite = { url: string; text: string; plus: boolean; rate: number };

/**
 * Kartu emas Jumat berbagi (game tahap 3): ajak satu teman tumbuh bersama.
 * Plus: link afiliasi + komisi. Gratis: link biasa + info komisi untuk Plus.
 */
export function GoldInvite({ inv, compact = false }: { inv: Invite; compact?: boolean }) {
  const wa = `https://wa.me/?text=${encodeURIComponent(`${inv.text}\n${inv.url}`)}`;
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#F7DC8B] via-[#D4A53A] to-[#B8862A] text-brand-deep shadow-soft ${compact ? "p-3" : "p-4"}`}>
      <div className="pointer-events-none absolute -top-8 -right-6 h-24 w-24 rounded-full bg-white/30 blur-2xl" />
      <p className="text-[11px] font-extrabold tracking-widest uppercase">🤝 Kartu emas Jumat berbagi</p>
      <p className={`mt-0.5 font-bold ${compact ? "text-sm" : "text-base"}`}>Ajak satu teman tumbuh bersama hari ini</p>
      <p className="mt-0.5 text-xs text-brand-deep/80">
        {inv.plus ? `Setiap teman yang upgrade lewat link Anda = komisi ${inv.rate}%.` : `Berbagi kebaikan itu ringan. Member Plus juga dapat komisi ${inv.rate}% dari setiap teman yang upgrade.`}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full bg-brand-deep px-4 py-1.5 text-xs font-bold text-white hover:brightness-110">
          Bagikan di WhatsApp
        </a>
        <Link href={inv.plus ? "/affiliate" : "/fitur-plus"} className="text-xs font-semibold underline underline-offset-2">
          {inv.plus ? "Lihat komisi saya" : "Tentang komisi Plus"}
        </Link>
      </div>
    </div>
  );
}
