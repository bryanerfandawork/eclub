import Link from "next/link";
import { Gift } from "lucide-react";
import { tanggal } from "@/lib/format";
import type { MentoringCredit } from "@/lib/schedule";

/** Sesi mentoring yang sudah dimiliki member dan belum dipakai (SQL 174). link=false di halaman Mentoring, karena jadwalnya ada di bawahnya. */
export function MentoringCreditCard({ c, today, link = true }: { c: MentoringCredit; today: string; link?: boolean }) {
  const open = !c.from || c.from <= today;
  return (
    <section className="rounded-2xl border border-gold/50 bg-gold-soft p-5">
      <p className="flex items-center gap-2 font-bold text-heading"><Gift className="h-5 w-5 shrink-0 text-brand" /> Anda punya 1 sesi mentoring 1-on-1</p>
      <p className="mt-1 text-sm leading-relaxed text-ink">
        {c.title ? `Dari ${c.title.split(":")[0]}, sudah termasuk di paket Anda.` : "Pengganti sesi Anda sebelumnya, tanpa membayar lagi."}{" "}
        {c.until && c.from ? <>Pilih jadwal antara {tanggal(c.from)} dan <b className="text-heading">{tanggal(c.until)}</b>.</> : "Pilih jadwal yang cocok."}
        {!open && " Jadwalnya mulai tampil 14 hari sebelumnya."}
      </p>
      {link && open && <Link href="/mentoring" className="btn-primary mt-3">Pilih jadwal mentoring</Link>}
    </section>
  );
}
