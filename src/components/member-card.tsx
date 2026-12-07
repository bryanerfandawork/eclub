"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Printer, ShieldCheck, User } from "lucide-react";

type Tier = "free" | "plus" | "pro";

const SKIN: Record<Tier, { bg: string; text: string; sub: string; chip: string; label: string }> = {
  free: { bg: "bg-[linear-gradient(135deg,#ffffff_0%,#f6efe9_55%,#ecdcd0_100%)] border border-line", text: "text-heading", sub: "text-muted", chip: "bg-paper text-heading", label: "Member" },
  plus: { bg: "bg-[radial-gradient(120%_120%_at_0%_0%,#a83430_0%,#8b2220_45%,#5a1413_100%)]", text: "text-white", sub: "text-white/70", chip: "bg-gold text-brand-deep", label: "Plus" },
  pro: { bg: "bg-[radial-gradient(120%_120%_at_100%_0%,#e3c47f_0%,#c6a15b_30%,#6b1817_75%,#3d0d0c_100%)]", text: "text-white", sub: "text-white/75", chip: "bg-white text-brand-deep", label: "Pro AI" },
};

/** Tampilan nomor member dengan spasi: 26 AB 000001. */
const pretty = (no: string | null) => no?.replace(/^(\d{2})([A-Z]{1,2})(\d+)$/, "$1 $2 $3") ?? "Sedang disiapkan";

export function MemberCard({ no, name, tier, since, qr, avatar, compact = false }: { no: string | null; name: string; tier: Tier; since: number | null; qr?: { url: string } | null; avatar?: string | null; compact?: boolean }) {
  const s = SKIN[tier];
  const [img, setImg] = useState<string | null>(null);

  useEffect(() => {
    if (!qr) return;
    QRCode.toDataURL(qr.url, { margin: 1, width: 360, color: { dark: "#2a1d1c", light: "#ffffff" }, errorCorrectionLevel: "M" }).then(setImg);
  }, [qr]);

  return (
    <div className="mx-auto w-full max-w-sm">
      <div className={`relative aspect-[1.586] overflow-hidden rounded-[22px] p-5 shadow-lift ${s.bg} ${s.text}`}>
        {/* kilau halus */}
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-black/10 blur-2xl" />
        <div className="relative flex h-full flex-col">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-lg font-extrabold tracking-tight">EClub</p>
              <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${s.sub}`}>Indonesia Member Card</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${s.chip}`}>{s.label}</span>
          </div>
          <div className="mt-auto flex items-end justify-between gap-3">
            <div className="flex min-w-0 items-end gap-3">
              <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/20 ring-2 ring-white/40">
                {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : <User className="h-6 w-6 opacity-70" />}
              </div>
              <div className="min-w-0">
              <p className={`text-[10px] uppercase tracking-[0.18em] ${s.sub}`}>No. Member</p>
              <p className="font-mono text-[22px] font-bold leading-tight tracking-wider">{pretty(no)}</p>
              <p className="mt-1.5 truncate text-sm font-semibold">{name}</p>
              {since && <p className={`text-[11px] ${s.sub}`}>Member sejak {since}</p>}
              </div>
            </div>
            {compact && img && <img src={img} alt="" className="h-16 w-16 rounded-lg bg-white p-1" />}
          </div>
        </div>
      </div>
      {!compact && qr && (
        <div className="card mt-4 p-5 text-center">
          {img ? <img src={img} alt="QR member" className="mx-auto h-52 w-52 rounded-xl" /> : <div className="mx-auto h-52 w-52 animate-pulse rounded-xl bg-paper" />}
          <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-heading">
            <ShieldCheck className="h-4 w-4 text-success" /> Tunjukkan ke kasir merchant EClub
          </p>
          <p className="mt-1 text-xs text-muted">Saat dipindai, kasir melihat foto, nama, dan tingkat member Anda untuk dicocokkan. QR ini tetap, jadi kartu bisa dicetak.</p>
          <Link href="/kartu/cetak" className="btn-ghost mt-3 w-full"><Printer className="h-4 w-4" /> Cetak kartu</Link>
        </div>
      )}
    </div>
  );
}
