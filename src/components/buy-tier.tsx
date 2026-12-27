import Link from "next/link";
import { CalendarCheck, Crown, Sparkles } from "lucide-react";
import { SUB_NAME, subDate, subUntilText, type Sub, type SubTier } from "@/lib/sub";

/** Pindah Plus / Pro AI tanpa harus kembali ke halaman Paket. */
export function TierTabs({ active }: { active: SubTier }) {
  return (
    <nav aria-label="Pilih paket" className="mb-5 grid max-w-3xl grid-cols-2 gap-1.5 rounded-2xl bg-paper p-1.5">
      {(["plus", "pro"] as const).map((t) => {
        const Icon = t === "pro" ? Sparkles : Crown;
        return (
          <Link key={t} href={`/beli/${t}`} replace aria-current={active === t ? "page" : undefined} className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold ${active === t ? "bg-brand text-white shadow-soft" : "text-heading hover:bg-card"}`}>
            <Icon className="h-4 w-4 text-gold" /> {SUB_NAME[t]}
          </Link>
        );
      })}
    </nav>
  );
}

/** Penjelasan satu kalimat: apa yang terjadi pada masa yang masih berjalan bila membeli paket ini. */
export function BuyNote({ sub, buying }: { sub: Sub; buying: SubTier }) {
  if (sub.tier === "free") return null;
  const end = sub.endsAt ? <b>{subDate(sub.endsAt)}</b> : null;
  const text =
    sub.trial ? (
      buying === "plus" ? <>Trial Plus Anda berlaku sampai {end}. Sisa harinya tetap dihitung: masa Plus yang dibeli ditambahkan sesudahnya.</> : <>Anda sedang mencoba Plus gratis sampai {end}. Pro AI langsung aktif begitu dibayar dan menggantikan trial ini. Semua fitur Plus tetap terbuka.</>
    ) : sub.tier === buying ? (
      end ? <>{SUB_NAME[buying]} Anda aktif sampai {end}. Masa baru <b>ditambahkan di belakangnya</b>, jadi sisa hari tidak hilang.</> : <>{SUB_NAME[buying]} Anda aktif tanpa batas waktu, jadi tidak perlu diperpanjang.</>
    ) : buying === "plus" ? (
      end ? <>Pro AI Anda tetap jalan sampai {end}. Plus yang dibeli sekarang <b>dimulai setelah Pro AI selesai</b>, jadi tidak ada hari yang hilang. Kredit AI tambahan hanya bisa dipakai selama Pro AI aktif.</> : <>Pro AI Anda aktif tanpa batas waktu dan sudah berisi semua fitur Plus. Tidak perlu membeli Plus.</>
    ) : (
      <>Pro AI <b>langsung aktif</b> begitu dibayar. {end ? <>Sisa Plus Anda (sampai {end}) disimpan dan <b>dilanjutkan setelah Pro AI selesai</b>.</> : <>Plus Anda tetap tanpa batas waktu.</>}</>
    );
  return (
    <p className="mb-5 flex max-w-3xl items-start gap-3 rounded-2xl bg-success/10 px-4 py-3 text-sm leading-relaxed text-heading">
      <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" /> <span>{text}</span>
    </p>
  );
}

/** Tidak ada yang perlu dibeli: paketnya sudah tanpa batas waktu. */
export const nothingToBuy = (sub: Sub, buying: SubTier) => !sub.trial && sub.tier !== "free" && !sub.endsAt && (sub.tier === buying || sub.tier === "pro");

/** "Setelah dibayar: Pro AI aktif sampai ..." di tiap pilihan. */
export function AfterPay({ after, dark = false }: { after?: Sub; dark?: boolean }) {
  if (!after) return null;
  return <p className={`mt-4 rounded-xl px-3 py-2.5 text-xs leading-relaxed ${dark ? "bg-white/10 text-white" : "bg-paper text-heading"}`}>Setelah dibayar: <b>{subUntilText(after)}</b>.</p>;
}
