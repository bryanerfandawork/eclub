"use client";

import { useActionState } from "@/lib/action-state";
import { testWhatsapp } from "@/app/actions/admin";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

export function WaStatus({ env, webhookUrl }: { env: { label: string; ok: boolean }[]; webhookUrl: string | null }) {
  const [state, action] = useActionState(testWhatsapp, undefined);
  const allOk = env.every((e) => e.ok);
  return (
    <section className="card mb-5 p-5 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-heading">Koneksi WhatsApp (Fonnte)</h2>
          <p className="mt-1 text-xs text-muted">{allOk ? "Semua kunci sudah terpasang." : "Ada kunci yang belum diisi di Vercel > Settings > Environment Variables."}</p>
        </div>
        <form action={action}>
          <SubmitButton className="btn-ghost" pendingText="Mengirim…">
            Kirim pesan uji
          </SubmitButton>
        </form>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {env.map((e) => (
          <li key={e.label} className={`rounded-full px-3 py-1 text-xs font-semibold ${e.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
            {e.ok ? "✓" : "✗"} {e.label}
          </li>
        ))}
      </ul>
      <div className="mt-2">
        <FormMessage state={state} />
      </div>
      <div className="mt-4 rounded-xl bg-paper p-3 text-xs">
        <p className="font-bold text-heading">Isi lewat WhatsApp: alamat webhook</p>
        {webhookUrl ? (
          <>
            <p className="mt-1 text-muted">Salin alamat ini ke Fonnte &gt; Device &gt; Edit &gt; kolom Webhook, lalu nyalakan Autoread. Member yang nomornya tersimpan di Profil bisa mencatat dengan mengirim pesan berawalan catat, rencana, selesai, centang, syukur, nihil, atau menu. Pesan lain tidak dibalas bot.</p>
            <input readOnly value={webhookUrl} onFocus={(e) => e.currentTarget.select()} className="input mt-2 py-1.5 font-mono text-[11px]" aria-label="Alamat webhook" />
          </>
        ) : (
          <p className="mt-1 text-muted">Isi FONNTE_TOKEN di Vercel dulu, alamatnya akan muncul di sini.</p>
        )}
      </div>
    </section>
  );
}
