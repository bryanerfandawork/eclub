import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Certificate } from "@/components/certificate";
import { PrintButton } from "@/components/print-button";
import { getProfile } from "@/lib/data";
import { tanggal } from "@/lib/format";
import { getEvents, hari } from "@/lib/schedule";

export const metadata = { title: "Sertifikat peserta" };

export default async function EventCertPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [events, profile] = await Promise.all([getEvents(), getProfile()]);
  const e = events?.find((x) => x.id === id && x.registered);
  if (!e) notFound();
  const ended = Date.parse(e.starts_at) + e.duration_min * 60_000 <= Date.now();
  return (
    <>
      <div className="mb-5 flex items-center justify-between print:hidden">
        <Link href="/event" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
          <ArrowLeft className="h-4 w-4" /> Event
        </Link>
        {ended && <PrintButton />}
      </div>
      {ended ? (
        <>
          <Certificate name={profile.full_name || "Sahabat EClub"} event={e.title} code={`EV-${(e.id.slice(0, 4) + profile.id.slice(0, 6)).toUpperCase()}`} issued={tanggal(hari(e.starts_at))} />
          <p className="mt-4 text-center text-xs text-muted print:hidden">Tip: saat mencetak, pilih orientasi “Landscape” lalu “Simpan sebagai PDF”. Nama mengikuti profil Anda.</p>
        </>
      ) : (
        <div className="card p-6 text-center text-sm text-muted">Sertifikat bisa diambil setelah acara selesai.</div>
      )}
    </>
  );
}
