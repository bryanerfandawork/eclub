import Link from "next/link";
import { Go } from "@/components/go";
import { ArrowLeft } from "lucide-react";
import { NewChallengeForm } from "@/components/challenge/new-form";
import { getChallengeLimits, getChallenges } from "@/lib/challenge-server";
import { templateOf } from "@/lib/challenge";
import { getDreams } from "@/lib/data";

export const metadata = { title: "Tantangan baru" };

export default async function TantanganBaruPage({ searchParams }: { searchParams: Promise<{ t?: string; m?: string; n?: string; e?: string }> }) {
  const [sp, st, lim, dreams] = await Promise.all([searchParams, getChallenges(), getChallengeLimits(), getDreams()]);
  const tpl = templateOf(sp.t);
  if (!st.ready || (!tpl && !lim.custom)) return <Go to="/tantangan" />;
  const full = lim.max !== null && st.items.filter((c) => c.status === "active").length >= lim.max;
  return (
    <div className="mx-auto max-w-xl">
      <Link href="/tantangan" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ArrowLeft className="h-4 w-4" /> Semua tantangan
      </Link>
      {full ? (
        <section className="card mt-4 p-5 text-sm">
          <b className="block text-base text-heading">Paketmu bisa menjalankan {lim.max} tantangan sekaligus</b>
          <p className="mt-1 text-muted">Selesaikan atau jeda salah satu dulu, supaya fokusmu tidak terpecah.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/tantangan" className="btn-primary">Lihat tantanganku</Link>
            <Link href="/fitur-plus" className="btn-ghost">Naikkan paket</Link>
          </div>
        </section>
      ) : (
        <NewChallengeForm tpl={tpl} dreamId={sp.m} name={sp.n?.slice(0, 60)} icon={sp.e?.slice(0, 8)} maxDays={lim.days} info={{ place: st.place, ready: st.remindReady, push: st.push, max: lim.remind }} dreams={dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }))} />
      )}
    </div>
  );
}
