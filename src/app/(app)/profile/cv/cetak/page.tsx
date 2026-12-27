import Link from "next/link";
import { Go } from "@/components/go";
import { ArrowLeft } from "lucide-react";
import { PrintButton } from "@/components/print-button";
import { CvDocument } from "@/components/cv/cv-document";
import { cvAccess, getCvState } from "@/lib/cv-server";

export const metadata = { title: "Cetak CV" };

export default async function CvPrintPage() {
  if (!(await cvAccess())) return <Go to="/profile/cv" />;
  const s = await getCvState();
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/profile/cv" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
          <ArrowLeft className="h-4 w-4" /> Kembali ubah CV
        </Link>
        <PrintButton />
      </div>
      <p className="mb-4 rounded-xl bg-paper px-4 py-3 text-xs text-muted print:hidden">
        Untuk PDF: tekan <b>Cetak / PDF</b>, lalu pilih tujuan <b>Simpan sebagai PDF</b>. Di HP Android: Bagikan › Cetak › Simpan sebagai PDF.
      </p>
      <CvDocument name={s.name} p={s.profile} entries={s.entries} />
    </>
  );
}
