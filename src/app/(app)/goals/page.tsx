import Link from "next/link";
import { CalendarDays, Gem, Plus, Users } from "lucide-react";
import { PageHeader, ProgressBar } from "@/components/ui";
import { DreamPicture } from "@/components/dreams/dream-picture";
import { getDreams } from "@/lib/data";
import { glowOf } from "@/lib/dream-scene";
import { getDreamPhotos } from "@/lib/dream-visual-server";
import { getMainDream } from "@/lib/dream-daily-server";
import { getLimit } from "@/lib/plans";
import { isEmergency } from "@/lib/types";
import { MoreDreams } from "@/components/more-dreams";
import { compactRupiah, dreamProgress, tanggal } from "@/lib/format";
import { getMySharedIds, getSharedWithMe } from "@/lib/shared-dreams";
import { respondDream } from "@/app/actions/shared-dreams";

export const metadata = { title: "Mimpi Saya" };

const STATUS: Record<string, string> = { active: "Aktif", achieved: "Tercapai 🎉", paused: "Ditunda" };

export default async function GoalsPage() {
  const [photos, main, dreams, limit, withMe, sharedIds] = await Promise.all([getDreamPhotos(), getMainDream(), getDreams(), getLimit("dreams"), getSharedWithMe(), getMySharedIds()]);
  const invites = withMe.filter((d) => d.my_status === "pending");
  const joined = withMe.filter((d) => d.my_status === "accepted");
  return (
    <>
      <PageHeader
        eyebrow="Dream to Reality"
        title="Mimpi saya"
        desc="Tuliskan mimpi, beri target, lalu pecah menjadi langkah nyata."
        action={
          <Link href="/goals/baru" className="btn-primary self-start">
            <Plus className="h-4 w-4" /> Mimpi baru
          </Link>
        }
      />
      {invites.map((d) => (
        <div key={d.id} className="card mb-4 flex flex-wrap items-center gap-3 border-gold p-4">
          <Users className="h-5 w-5 shrink-0 text-gold" />
          <p className="min-w-0 flex-1 text-sm">
            <b className="text-heading">{d.owner_name}</b> mengajak Anda mewujudkan <b className="text-heading">{d.title}</b> bersama.
          </p>
          <Link href={`/goals/${d.id}`} className="text-sm font-semibold text-muted underline">Lihat</Link>
          <form action={respondDream}>
            <input type="hidden" name="dream_id" value={d.id} />
            <input type="hidden" name="accept" value="1" />
            <button className="btn-gold px-3 py-1.5 text-sm">Terima</button>
          </form>
          <form action={respondDream}>
            <input type="hidden" name="dream_id" value={d.id} />
            <input type="hidden" name="accept" value="0" />
            <button className="btn-ghost px-3 py-1.5 text-sm">Tolak</button>
          </form>
        </div>
      ))}
      {dreams.filter((d) => !isEmergency(d)).length === 1 && <MoreDreams canAdd={limit == null || limit > 1} />}
      {dreams.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gold-soft text-gold">
            <Gem className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-heading">Belum ada mimpi</h2>
          <p className="max-w-sm text-sm text-muted">Mulai dari satu mimpi yang paling berarti bagi Anda saat ini.</p>
          <Link href="/goals/baru" className="btn-gold mt-2">
            Tulis mimpi pertama
          </Link>
          <Link href="/goals/baru?bantu=1" className="text-sm font-semibold text-brand">Belum tahu mimpinya? Jawab 3 pertanyaan ›</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {dreams.map((d, i) => {
            const p = dreamProgress(d.target_amount, d.saved_amount);
            return (
              <Link
                key={d.id}
                href={`/goals/${d.id}`}
                className={`card flex animate-rise flex-col overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lift ${d.status !== "active" ? "opacity-75" : ""}`}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <DreamPicture d={d} photo={photos.get(d.id)} glow={d.status === "achieved" ? 100 : Math.max(45, glowOf(p, null, 0))} still className="-mx-5 -mt-5 mb-4 block h-32 w-[calc(100%+2.5rem)] max-w-none" />
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-gold-soft px-2.5 py-1 text-[11px] font-semibold text-heading">{d.id === main?.id ? "✨ Mimpi utama" : d.category}</span>
                  <span className="text-[11px] font-medium text-muted">{sharedIds.has(d.id) ? "🤝 Bersama · " : ""}{STATUS[d.status]}</span>
                </div>
                <h2 className="mt-3 line-clamp-2 text-[17px] font-bold text-heading">{d.title}</h2>
                {d.why && <p className="mt-1 line-clamp-2 text-sm text-muted">{d.why}</p>}
                <div className="mt-auto pt-5">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-muted">
                      {compactRupiah(d.saved_amount)} {d.target_amount ? `/ ${compactRupiah(d.target_amount)}` : ""}
                    </span>
                    <span className="font-semibold text-heading">{p}%</span>
                  </div>
                  <ProgressBar value={p} />
                  {d.target_date && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                      <CalendarDays className="h-3.5 w-3.5" /> Target {tanggal(d.target_date)}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
      {joined.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 flex items-center gap-2 font-bold text-heading">
            <Users className="h-5 w-5 text-gold" /> Mimpi bersama teman
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {joined.map((d) => {
              const p = dreamProgress(d.target_amount, d.saved_amount);
              return (
                <Link key={d.id} href={`/goals/${d.id}`} className="card flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
                  <span className="text-[11px] font-medium text-muted">🤝 dari {d.owner_name}</span>
                  <h3 className="mt-2 line-clamp-2 text-[17px] font-bold text-heading">{d.title}</h3>
                  <div className="mt-auto pt-4">
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-muted">
                        {compactRupiah(d.saved_amount)} {d.target_amount ? `/ ${compactRupiah(d.target_amount)}` : ""}
                      </span>
                      <span className="font-semibold text-heading">{p}%</span>
                    </div>
                    <ProgressBar value={p} />
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
