import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft } from "lucide-react";
import { MemberCard } from "@/components/member-card";
import { PrintButton } from "@/components/print-button";
import { getMemberCard, memberQr } from "@/lib/member";

export const metadata = { title: "Cetak Kartu Member" };

export default async function CetakKartu() {
  const [card, qr] = await Promise.all([getMemberCard(), memberQr()]);
  const img = qr ? await QRCode.toDataURL(qr.url, { margin: 1, width: 480, color: { dark: "#2a1d1c", light: "#ffffff" } }) : null;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/kartu" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Kartu Member</Link>
        <PrintButton />
      </div>
      <div className="mb-5 rounded-2xl bg-gold-soft p-4 text-sm text-heading print:hidden">
        Ukuran sudah pas seperti kartu ATM (8,6 × 5,4 cm). Cetak di kertas tebal / art paper, gunting di garis, lalu lipat atau laminasi. Bisa juga dibawa ke tempat cetak kartu PVC.
      </div>
      <div className="flex flex-wrap items-start justify-center gap-6 [print-color-adjust:exact] [-webkit-print-color-adjust:exact] print:gap-4">
        <div style={{ width: "85.6mm" }} className="[&_.shadow-lift]:shadow-none">
          <p className="mb-1 text-center text-[10px] text-muted print:hidden">Depan</p>
          <div className="rounded-[22px] outline outline-1 outline-dashed outline-line">
            <MemberCard no={card.no} name={card.name} tier={card.tier} since={card.since} avatar={card.avatar} compact />
          </div>
        </div>
        <div style={{ width: "85.6mm" }}>
          <p className="mb-1 text-center text-[10px] text-muted print:hidden">Belakang</p>
          <div style={{ height: "54mm" }} className="flex items-center gap-4 rounded-[22px] border border-line bg-white p-4 outline outline-1 outline-dashed outline-line">
            {img && <img src={img} alt="QR member" style={{ width: "34mm", height: "34mm" }} />}
            <div className="min-w-0 text-[10px] leading-snug text-ink">
              <p className="text-sm font-extrabold text-brand">EClub Indonesia Member Card</p>
              <p className="font-semibold text-heading">Personal Growth Companion</p>
              <p className="mt-2">Pindai QR untuk cek keaslian member dan harga khusus di merchant EClub.</p>
              <p className="mt-2 font-mono font-bold text-heading">{card.no?.replace(/^(\d{2})([A-Z]{1,2})(\d+)$/, "$1 $2 $3")}</p>
              <p className="mt-1 text-muted">eclub.co.id</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
