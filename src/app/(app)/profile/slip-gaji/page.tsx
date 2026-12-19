import Link from "next/link";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { getMe } from "@/lib/me";
import { getMySlips } from "@/lib/payroll-server";
import { periodLabel } from "@/lib/payroll";
import { rupiah } from "@/lib/format";

export const metadata = { title: "Slip Gaji" };

/** Slip gaji saya sebagai karyawan (semua paket, termasuk Gratis). Hanya slip yang sudah dibayar. */
export default async function SlipGajiPage() {
  const { user } = await getMe();
  const slips = user ? await getMySlips(user.id) : [];
  return (
    <>
      <Link href="/profile" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Profil</Link>
      <PageHeader eyebrow="Profil" title="Slip gaji saya" desc="Slip dari tempat Anda bekerja yang memakai EClub. Hanya Anda dan pemilik usaha yang bisa melihatnya." />
      {slips.length ? (
        <ul className="card divide-y divide-line">
          {slips.map((s) => (
            <li key={s.id} className="flex items-center gap-3 p-4">
              <FileText className="h-5 w-5 shrink-0 text-gold" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-heading">{periodLabel(s.period)} · {s.shop_name}</span>
                <span className="text-xs text-muted">Terima {rupiah(s.gross)} · potongan {rupiah(s.deduct)}</span>
              </span>
              <span className="font-bold text-brand">{rupiah(s.net)}</span>
              <a href={`/api/gaji/slip/${s.id}`} className="btn-ghost text-sm" aria-label="Unduh slip"><Download className="h-4 w-4" /></a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card p-6 text-sm text-muted">Belum ada slip gaji. Saat tempat kerja Anda membayar gaji lewat EClub, slipnya muncul di sini dan Anda diberi tahu lewat HP.</p>
      )}
    </>
  );
}
