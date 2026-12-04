import { MessageCircle } from "lucide-react";

/** Ajakan "Catat lewat WhatsApp": buka chat ke nomor EClub dengan pesan "menu". */
export function WaInboxCard({ number, compact = false }: { number: string | null; compact?: boolean }) {
  if (!number) return null;
  const href = `https://wa.me/${number}?text=${encodeURIComponent("menu")}`;
  if (compact)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl px-1 text-sm hover:underline">
        <MessageCircle className="h-4 w-4 shrink-0 text-success" />
        <span className="min-w-0 flex-1 truncate text-muted">
          Lagi sibuk? <b className="text-heading">Catat lewat WhatsApp</b>, cukup kirim pesan
        </span>
      </a>
    );
  return (
    <section className="card p-5 lg:p-6">
      <h2 className="flex items-center gap-2 font-bold text-heading">
        <MessageCircle className="h-5 w-5 text-success" /> Catat lewat WhatsApp
      </h2>
      <p className="mt-1 text-sm text-muted">Tidak sempat buka aplikasi? Kirim pesan ke nomor EClub dari nomor WhatsApp yang tersimpan di profil ini.</p>
      <ul className="mt-3 space-y-1 rounded-xl bg-paper p-3 font-mono text-xs text-ink">
        <li>catat jualan 350rb, bensin 20rb</li>
        <li>rencana: telepon supplier, kirim paket</li>
        <li>selesai supplier</li>
        <li>centang olahraga</li>
        <li>syukur: anak sehat, pelanggan baru</li>
      </ul>
      <a href={href} target="_blank" rel="noopener noreferrer" className="btn mt-3 w-full bg-success text-white hover:brightness-110">
        <MessageCircle className="h-4 w-4" /> Buka chat EClub
      </a>
    </section>
  );
}
