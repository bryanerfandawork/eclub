import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { getAmalanku, getSaran } from "@/lib/amalanku-server";
import { countToday, emojiOf, titleFor } from "@/lib/amalanku";
import { getIkhtiar } from "@/lib/ikhtiar-server";
import { deedOf, hariOf, waktuOf } from "@/lib/deeds";
import { hajatOf } from "@/lib/hajat";
import { todayJakarta } from "@/lib/format";
import { SaranBaris } from "./saran-baris";

/** Satu baris Amalanku di Hari ini. Belum punya amalan = satu ajakan dari mimpi atau suasana hati, bisa ditutup. */
export async function AmalankuToday() {
  const [st, saran, ik] = await Promise.all([getAmalanku(), getSaran(), getIkhtiar()]);
  if (!st.ready) return null;
  if (!st.rows.length) {
    const s = saran[0];
    if (!s) return null;
    const h = hajatOf(s.hajat)!;
    return <SaranBaris id={`hari-${s.dream ?? `${s.hajat}-${st.day}`}`} emoji={h.emoji} title={h.hati ? "Doa untuk menguatkan hatimu" : `Ikhtiar langit: ${h.label}`} sub={s.from} href={`/amalan?tab=amalanku&hajat=${s.hajat}${s.dream ? `&mimpi=${s.dream}` : ""}`} />;
  }
  const { done, total, next } = countToday(st.rows, st.day);
  const ok = total > 0 && done >= total;
  // Puasa butuh persiapan sejak malam, jadi diberi tahu sehari sebelumnya.
  const besok = st.rows.find((r) => r.next === todayJakarta(1) && r.set_key.startsWith("a:") && deedOf(r.set_key)?.puasa);
  const f = ik.faith ?? "islam";
  return (
    <Link href="/amalan?tab=amalanku" className="flex items-center gap-3 px-4 py-3">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg ${ok ? "bg-success text-white" : "bg-gold-soft"}`}>{ok ? <Check className="h-5 w-5" strokeWidth={3} /> : next ? emojiOf(next.set_key) : "🤲"}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-sm text-heading">Amalanku{total > 0 ? `: ${done} dari ${total}` : ""}</b>
        <span className="line-clamp-1 text-xs text-muted">{besok ? `${titleFor(besok.set_key)} ${hariOf(besok.next!, st.day).toLowerCase()}. Niat dan siapkan sahur.` : next ? `${waktuOf(f, next.waktu)}: ${titleFor(next.set_key, ik.own)}` : ok ? "Lengkap hari ini. Semoga dimudahkan ✨" : "Tidak ada jadwal hari ini"}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
    </Link>
  );
}
