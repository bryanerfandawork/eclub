import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { rupiah } from "@/lib/format";
import { couponInfo } from "@/lib/plans";
import { PRO_FLOW, PRO_PERKS, proFairUse } from "@/lib/pro-ai";

/** Penjelasan & ajakan EClub Pro AI untuk member yang belum Pro. */
export function ProPitch({ settings, current, compact = false, q, hidePrice = false }: { settings: Record<string, unknown>; current?: "free" | "plus"; compact?: boolean; q?: string; hidePrice?: boolean }) {
  const c = couponInfo(settings);
  const monthly = Number(settings.pro_price_monthly) || 0;
  const yearly = Number(settings.pro_price_yearly) || 0;
  const promo = !!c.code && c.pct > 0;
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep via-brand to-brand-soft p-6 text-white shadow-lift lg:p-8">
      <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-gold/30 blur-3xl" />
      <p className="flex items-center gap-2 text-sm font-bold text-gold">
        <Sparkles className="h-4 w-4" /> EClub Pro AI
      </p>
      <h2 className="mt-2 max-w-xl text-2xl font-bold leading-tight lg:text-3xl">Asisten pribadi yang sudah kenal hidup Anda.</h2>
      <p className="mt-2 max-w-xl text-sm text-white/80">Keanggotaan tersendiri yang sudah berisi semua fitur Plus, ditambah AI yang mengubah cerita Anda jadi rencana, catatan, dan langkah nyata. Tanpa harus menjelaskan ulang siapa Anda.</p>

      {!compact &&
        (q ? (
          <div className="mt-5 max-w-md space-y-2 rounded-2xl bg-white/10 p-4 text-sm backdrop-blur">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white px-3 py-2 text-heading">{q}</p>
            <p className="max-w-[90%] rounded-2xl rounded-bl-md bg-brand-deep/70 px-3 py-2">Pertanyaan bagus! Saya bisa menjawabnya dari mimpi, catatan, dan kondisi Anda sendiri, lalu menyiapkan langkahnya. Aktifkan Pro AI untuk mulai ngobrol. 🙂</p>
          </div>
        ) : (
          <div className="mt-5 max-w-md space-y-2 rounded-2xl bg-white/10 p-4 text-sm backdrop-blur">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white px-3 py-2 text-heading">Tadi ketemu klien, besok kirim proposal. Makan siang 30rb pakai OVO 😅</p>
            <p className="max-w-[90%] rounded-2xl rounded-bl-md bg-brand-deep/70 px-3 py-2">Keren, satu langkah lebih dekat ke mimpi buka cabang! Ini yang saya siapkan:</p>
            <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
              <span className="rounded-full bg-white/15 px-2.5 py-1">📌 Kirim proposal · Besok</span>
              <span className="rounded-full bg-white/15 px-2.5 py-1">💸 Makan siang 30rb · OVO</span>
            </div>
          </div>
        ))}

      <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {PRO_PERKS.map((p) => (
          <li key={p.title} className="flex gap-2.5 text-sm">
            <span className="text-base leading-5">{p.emoji}</span>
            <span>
              <b className="text-white">{p.title}.</b> <span className="text-white/75">{p.desc}</span>
            </span>
          </li>
        ))}
        <li className="flex gap-2.5 text-sm">
          <Check className="h-5 w-5 shrink-0 text-gold" />
          <span className="text-white/90">
            <b>Semua fitur EClub Plus</b> sudah termasuk, tidak perlu beli Plus terpisah.
          </span>
        </li>
        <li className="flex gap-2.5 text-sm sm:col-span-2">
          <span className="text-base leading-5">🔋</span>
          <span className="text-white/75">{proFairUse(settings)}</span>
        </li>
      </ul>

      {!compact && (
        <div className="mt-5">
          <p className="text-xs font-semibold tracking-wide text-gold uppercase">Hasil obrolan langsung masuk ke</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PRO_FLOW.map((f) => (
              <span key={f.title} className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold ring-1 ring-white/15">
                {f.emoji} {f.title}
              </span>
            ))}
          </div>
        </div>
      )}

      {!hidePrice && (
      <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          {promo && <p className="text-sm text-white/60 line-through">{rupiah(monthly)} /bulan</p>}
          <p className="text-3xl font-bold">
            {rupiah(promo ? c.after(monthly) : monthly)}
            <span className="text-base font-medium text-white/60"> /bulan</span>
          </p>
          <p className="text-sm text-white/70">
            atau {rupiah(promo ? c.after(yearly) : yearly)} per tahun{promo ? ` dengan kupon ${c.code}` : ""}
          </p>
        </div>
        <Link href="/beli/pro" className="btn-gold px-6 py-3">
          {current === "plus" ? "Naik ke Pro AI" : "Pilih Pro AI"}
        </Link>
      </div>
      )}
      <p className="mt-3 text-xs text-white/60">Batas pemakaian wajar per hari (misal 50 pesan curhat) supaya tetap terjangkau. Bisa dicek di halaman Paket.</p>
    </section>
  );
}
