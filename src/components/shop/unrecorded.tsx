"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Wallet } from "lucide-react";
import { recordPending } from "@/app/actions/pos";
import { toast } from "@/components/toast";
import { rupiah } from "@/lib/format";

/** Penjualan yang sudah terekam tapi uangnya belum masuk Keuangan. Hanya untuk pemilik. */
export function Unrecorded({ data, setup = false }: { data: { n: number; amount: number } | null; /** Sudah di Pengaturan Kasir. */ setup?: boolean }) {
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  if (!data) return null;
  return (
    <section className="mb-4 rounded-2xl border border-gold/50 bg-gold-soft/60 p-4 text-sm print:hidden">
      <p className="flex items-center gap-2 font-bold text-heading"><Wallet className="h-4 w-4 shrink-0 text-brand" /> {rupiah(data.amount)} dari penjualan belum masuk Keuangan</p>
      <p className="mt-1 text-muted">Transaksinya sudah terekam. {setup ? "Pilih kantong untuk tiap cara bayar di bawah, lalu tekan Catat sekarang." : "Hubungkan cara bayarnya ke kantong, lalu tekan Catat sekarang."}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!setup && <Link href="/bisnis/kasir/pengaturan" className="btn-ghost bg-white">Hubungkan kantong</Link>}
        <button type="button" disabled={busy} onClick={() => start(async () => { setErr(""); const r = await recordPending(); if (r.error) return setErr(r.error); if (!r.n) return setErr("Cara bayarnya belum dihubungkan ke kantong."); toast(r.left ? `${r.n} pembayaran tercatat. Sisanya masih perlu dihubungkan.` : `${r.n} pembayaran masuk Keuangan ✓`); router.refresh(); })} className="btn-primary">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Catat sekarang</button>
      </div>
      {err && <p className="mt-2 font-semibold text-danger">{err}</p>}
    </section>
  );
}
