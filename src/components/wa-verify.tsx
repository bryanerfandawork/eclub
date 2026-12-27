"use client";

import { useState, useTransition } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import { confirmWaCode, resendWaCode } from "@/app/actions/wa-verify";

/** Isi kode 4 angka yang dikirim ke WhatsApp. next = halaman tujuan sesudah cocok; tanpa next, halaman dimuat ulang. */
export function WaVerify({ wa, next, orderId, sent = true, className = "card p-5" }: { wa: string; next?: string; orderId?: string; /** false = kodenya belum pernah dikirim. */ sent?: boolean; className?: string }) {
  const [code, setCode] = useState("");
  const [asked, setAsked] = useState(sent);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, go] = useTransition();
  const send = () => go(async () => {
    const r = await resendWaCode();
    if (!r.error) setAsked(true);
    setMsg({ ok: !r.error, text: r.error ?? r.message ?? "" });
  });
  const check = (v: string) => go(async () => {
    const r = await confirmWaCode(v, orderId);
    if (r.error) {
      setCode("");
      return setMsg({ ok: false, text: r.error });
    }
    setMsg({ ok: true, text: "Nomor WhatsApp Anda sudah dicek ✓" });
    if (next) window.location.assign(next);
    else window.location.reload();
  });
  const show = "0" + wa.replace(/^62/, "");
  return (
    <div className={className}>
      <p className="flex items-center gap-2 font-bold text-heading"><MessageCircle className="h-5 w-5 text-success" /> Cek nomor WhatsApp</p>
      <p className="mt-1 text-sm text-ink">{asked ? <>Buka WhatsApp <b>{show}</b>, lalu tulis 4 angka yang kami kirim.</> : <>Nomor <b>{show}</b> belum dicek, jadi EClub belum mengirim pesan ke sana.</>}</p>
      {asked ? (
        <>
          <input
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 4);
              setCode(v);
              setMsg(null);
              if (v.length === 4 && !busy) check(v);
            }}
            disabled={busy}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Kode 4 angka"
            placeholder="0000"
            className="input mt-3 text-center text-2xl font-bold tracking-[0.5em]"
          />
          <button type="button" onClick={send} disabled={busy} className="mt-3 text-sm font-semibold text-brand disabled:opacity-50">Kirim ulang kode</button>
        </>
      ) : (
        <button type="button" onClick={send} disabled={busy} className="btn-primary mt-3">Kirim kode</button>
      )}
      {busy && <Loader2 className="ml-3 inline h-4 w-4 animate-spin text-muted" />}
      {msg && <p role="status" className={`mt-2 text-sm font-semibold ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
