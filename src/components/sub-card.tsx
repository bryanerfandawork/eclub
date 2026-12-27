import Link from "next/link";
import { AlarmClock, ArrowRight, Crown, Sparkles } from "lucide-react";
import { SUB_HREF, SUB_NAME, subDate, type Sub } from "@/lib/sub";

/** Berapa hari sebelum berakhir kartu berubah jadi pengingat. */
export const SUB_SOON = 7;
const sisa = (d: number) => (d === 0 ? "Berakhir hari ini" : d === 1 ? "Berakhir besok" : `Sisa ${d} hari`);

/**
 * Kartu "Langganan saya": paket yang benar, sampai kapan, dan tombol perpanjang yang selalu ada.
 * Dipakai di Paket (lengkap) dan Profil (compact). Trial punya kartunya sendiri (TrialCard).
 */
export function SubCard({ sub, ai, compact = false }: { sub: Sub; ai: boolean; compact?: boolean }) {
  if (sub.trial || (sub.tier === "free" && !sub.ended)) return null;
  const tier = sub.tier === "free" ? sub.ended!.tier : sub.tier;
  const forever = sub.tier !== "free" && !sub.endsAt;
  const soon = !!sub.ended || (sub.daysLeft !== null && sub.daysLeft <= SUB_SOON);
  const Icon = tier === "pro" ? Sparkles : Crown;
  return (
    <section aria-label="Langganan saya" className={`rounded-3xl border-2 bg-card p-5 text-left shadow-soft ${soon ? "border-gold" : "border-line"}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand text-gold">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-muted">Langganan saya</p>
          <h2 className="text-lg leading-tight font-bold text-heading">EClub {SUB_NAME[tier]}</h2>
        </div>
        {!forever && (
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${soon ? "bg-gold text-brand-deep" : "bg-success/10 text-success"}`}>{sub.ended ? "Sudah berakhir" : sisa(sub.daysLeft ?? 0)}</span>
        )}
      </div>
      <p className="mt-3 text-sm text-ink">
        {sub.ended ? (
          <>Berakhir <b className="text-heading">{subDate(sub.ended.at)}</b>. Data Anda tetap aman, dan semuanya terbuka lagi begitu diaktifkan.</>
        ) : forever ? (
          <>Aktif <b className="text-heading">tanpa batas waktu</b>. Tidak perlu diperpanjang.</>
        ) : (
          <>Aktif sampai <b className="text-heading">{subDate(sub.endsAt!)}</b>{sub.then ? <>, lalu otomatis lanjut Plus{sub.then.until ? <> sampai <b className="text-heading">{subDate(sub.then.until)}</b></> : null}</> : null}.</>
        )}
      </p>
      <div className={`mt-4 grid gap-2 ${compact || forever ? "" : "sm:grid-cols-2"}`}>
        {!forever && (tier === "plus" || ai) && (
          <Link href={SUB_HREF[tier]} className="btn-gold w-full py-3">
            {sub.ended ? `Aktifkan ${SUB_NAME[tier]} lagi` : `Perpanjang ${SUB_NAME[tier]}`} <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        {tier === "plus" && ai && (
          <Link href="/beli/pro" className="btn-ghost w-full py-3">
            <Sparkles className="h-4 w-4 text-gold" /> {sub.ended ? "Pilih Pro AI" : "Naik ke Pro AI"}
          </Link>
        )}
        {tier === "pro" && !forever && (
          <Link href="/beli/plus" className="btn-ghost w-full py-3">
            <Crown className="h-4 w-4 text-gold" /> {sub.ended ? "Pilih Plus" : "Lanjut dengan Plus"}
          </Link>
        )}
      </div>
      {!compact && !forever && !sub.ended && <p className="mt-3 text-xs leading-relaxed text-muted">Boleh diperpanjang kapan saja. Sisa hari tidak hilang: beli 1 bulan, masa aktif bertambah 1 bulan.</p>}
    </section>
  );
}

/** Satu baris di Hari ini, hanya saat langganan tinggal 7 hari atau baru berakhir. */
export function SubReminder({ sub }: { sub: Sub }) {
  if (sub.trial) return null;
  const ended = sub.ended && sub.ended.days <= 14 ? sub.ended : null;
  if (!ended && (sub.tier === "free" || sub.daysLeft === null || sub.daysLeft > SUB_SOON)) return null;
  const tier = ended ? ended.tier : (sub.tier as "plus" | "pro");
  const n = SUB_NAME[tier];
  return (
    <Link href={SUB_HREF[tier]} className="flex items-center gap-3 rounded-2xl border border-gold bg-gold-soft p-4 text-sm hover:brightness-95">
      <AlarmClock className="h-6 w-6 shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <b className="block text-heading">{ended ? `${n} Anda sudah berakhir` : sub.daysLeft === 0 ? `${n} berakhir hari ini` : sub.daysLeft === 1 ? `${n} berakhir besok` : `${n} tinggal ${sub.daysLeft} hari`}</b>
        <span className="block text-xs text-muted">{ended ? "Data Anda aman. Aktifkan lagi kapan saja." : sub.then ? "Setelah itu otomatis lanjut Plus." : "Sisa hari tetap dihitung saat diperpanjang."}</span>
      </span>
      <span className="shrink-0 rounded-xl bg-brand px-3.5 py-2.5 text-xs font-bold text-white">{ended ? "Aktifkan" : "Perpanjang"}</span>
    </Link>
  );
}
