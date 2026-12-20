"use client";

import { useActionState } from "@/lib/action-state";
import { testMutasiku } from "@/app/actions/admin";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

type Props = { env: { label: string; ok: boolean }[]; webhookUrl: string; mode: string; lastWebhook: { at?: string; type?: string; signed?: boolean } | null };

export function MutasikuStatus({ env, webhookUrl, mode, lastWebhook }: Props) {
  const [state, action] = useActionState(testMutasiku, undefined);
  const s = state as (typeof state & { qr?: string; url?: string }) | undefined;
  const fmt = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  return (
    <section className="card mb-5 p-5 lg:p-6">
      <h2 className="font-bold text-heading">Pembayaran otomatis (Mutasiku QRIS)</h2>
      <p className="mt-1 text-xs text-muted">
        {mode === "mutasiku" ? "Aktif: pembeli melihat QRIS otomatis di halaman pesanan." : "Belum dipakai. Pilih \"Otomatis: QRIS Mutasiku\" di Cara konfirmasi bayar (bawah), lalu simpan."} Bila kunci belum lengkap, halaman pesanan otomatis kembali ke cara manual.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {env.map((e) => (
          <li key={e.label} className={`rounded-full px-3 py-1 text-xs font-semibold ${e.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
            {e.ok ? "✓" : "✗"} {e.label}
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-xl bg-paper p-3 text-xs">
        <p className="font-bold text-heading">Alamat webhook (salin ke Mutasiku &gt; Integrasi &gt; Webhooks)</p>
        <input readOnly value={webhookUrl} onFocus={(e) => e.currentTarget.select()} className="input mt-2 py-1.5 font-mono text-[11px]" aria-label="Alamat webhook Mutasiku" />
        <p className="mt-2 text-muted">
          Webhook terakhir: {lastWebhook?.at ? <b className="text-heading">{fmt(lastWebhook.at)} WIB · {lastWebhook.type || "?"} · tanda tangan {lastWebhook.signed ? "cocok ✓" : "tidak cocok / secret belum diisi"}</b> : "belum pernah diterima"}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <form action={action}>
          <input type="hidden" name="mode" value="check" />
          <SubmitButton className="btn-ghost" pendingText="Mengecek…">Cek sambungan</SubmitButton>
        </form>
        <form action={action}>
          <input type="hidden" name="mode" value="qr" />
          <SubmitButton className="btn-ghost" pendingText="Membuat QR…">Buat QR uji Rp1.000</SubmitButton>
        </form>
      </div>
      <div className="mt-2">
        <FormMessage state={state} />
      </div>
      {s?.qr && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.qr} alt="QR uji" className="mt-3 w-full max-w-[220px] rounded-xl border border-line bg-white p-2" />
      )}
      {s?.url && (
        <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn-primary mt-3 inline-flex px-4 py-2 text-sm">
          Buka halaman bayar uji
        </a>
      )}
    </section>
  );
}
