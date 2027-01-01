import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { todayJakarta } from "@/lib/format";
import { getEvents } from "@/lib/schedule";

const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Event EClub terdekat, paling lama 14 hari lagi. Di Aktivitas (pindahan dari Taman); Hari ini hanya menampilkan yang tinggal 3 hari. */
export async function NextEvent() {
  const next = ((await getEvents()) ?? [])
    .filter((e) => new Date(e.starts_at).getTime() + e.duration_min * 60_000 > Date.now())
    .sort((x, y) => x.starts_at.localeCompare(y.starts_at))[0];
  if (!next) return null;
  const days = Math.round((new Date(dayOf(next.starts_at)).getTime() - new Date(todayJakarta()).getTime()) / 86_400_000);
  if (days > 14) return null;
  return (
    <Link href="/event" className="mb-5 flex items-center gap-3 rounded-2xl border border-gold/40 bg-card px-4 py-3 text-sm hover:shadow-soft">
      <span className="text-xl">📯</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-[11px] font-semibold text-gold uppercase">
          <CalendarDays className="h-3.5 w-3.5" /> {days <= 0 ? "Hari ini" : days === 1 ? "Besok" : `${days} hari lagi`} · Papan pengumuman
        </span>
        <b className="line-clamp-1 text-heading">{next.title}</b>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
    </Link>
  );
}
