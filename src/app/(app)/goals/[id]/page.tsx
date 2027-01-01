import Link from "next/link";
import { AskAi } from "@/components/ai/ask-ai";
import { notFound } from "next/navigation";
import { Camera, CalendarDays, CheckCircle2, ChevronLeft, Circle, Trash2 } from "lucide-react";
import { deleteAction, deleteDream, setDreamStatus, toggleAction } from "@/app/actions/dreams";
import { ProgressBar } from "@/components/ui";
import { getDream } from "@/lib/data";
import { dreamProgress, monthsUntil, rupiah, tanggal, todayJakarta } from "@/lib/format";
import { AddActionForm, AddSavingForm, SetTargetForm } from "./client";
import { MoreDreams } from "@/components/more-dreams";
import { getLimit } from "@/lib/plans";
import { EMERGENCY_CAT } from "@/lib/types";
import { STEP_IDEAS } from "@/lib/dream-templates";

const isEmergencyDream = (c: string) => c === EMERGENCY_CAT;
import { getPockets } from "@/lib/finance-server";
import { DreamLinks } from "@/components/links/dream-links";
import { QuickPlan } from "@/components/links/quick-plan";
import { DreamAdvice } from "@/components/dreams/dream-advice";
import { dreamPace, yearEnd } from "@/lib/dream-pace";
import { getDreamAdvice } from "@/lib/dream-pace-server";
import { getSharedView, myId } from "@/lib/shared-dreams";
import { SharedDreamPage, SharedPanel } from "@/components/dreams/shared-panel";
import { getAccount, isAdmin } from "@/lib/plans";
import { IkhtiarCard } from "@/components/ikhtiar/recommend-card";
import { catOfDream } from "@/lib/challenge";
import { Suspense } from "react";
import { Part, Wait } from "@/components/part";
import { DreamDailySection } from "@/components/dreams/dream-daily-section";
import { DreamPicture } from "@/components/dreams/dream-picture";
import { PicturePicker } from "@/components/dreams/picture-picker";
import { glowOf } from "@/lib/dream-scene";
import { getDreamDays, getDreamPhotos } from "@/lib/dream-visual-server";
import { DreamTargets } from "@/components/links/targets";

export default async function DreamDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pertama?: string; baru?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const first = sp.pertama === "1";
  const fresh = first || sp.baru === "1";
  const limit = first ? await getLimit("dreams") : null;
  const [result, shared, me, account, pockets, shareLimit, advice, photos, days] = await Promise.all([getDream(id), getSharedView(id), myId(), getAccount(), getPockets(), getLimit("dream_share"), getDreamAdvice(id), getDreamPhotos(), getDreamDays(id)]);
  const isPro = account.tier === "pro" || isAdmin(account.role);
  const myPockets = pockets.filter((pk) => pk.own !== false && !pk.tracked_only).map((pk) => ({ id: pk.id, name: pk.name }));
  // Mimpi milik teman (saya anggota / baru diajak): tampilan khusus Mimpi Bersama.
  if (!result) {
    if (shared && shared.role !== "owner") return <SharedDreamPage v={shared} me={me} pockets={myPockets} isPro={isPro} />;
    notFound();
  }
  const { dream: d, actions } = result;
  const isShared = (shared?.members.length ?? 0) > 1;
  const byWho = new Map((shared?.actions ?? []).map((a) => [a.id, a.done_by]));
  const canInvite = isAdmin(account.role) || shareLimit == null || shareLimit > 0;

  const p = dreamProgress(d.target_amount, d.saved_amount);
  const months = monthsUntil(d.target_date);
  const remaining = Math.max(0, (d.target_amount ?? 0) - d.saved_amount);
  const perMonth = d.target_amount && months ? Math.ceil(remaining / months) : null;
  const doneCount = actions.filter((a) => a.done).length;
  const photo = photos.get(d.id) ?? null;
  const glow = d.status === "achieved" ? 100 : glowOf(d.target_amount ? p : null, actions.length ? (doneCount / actions.length) * 100 : null, days);
  const pace = d.status === "active" ? dreamPace({ target: d.target_amount, saved: d.saved_amount, targetDate: d.target_date, created: d.created_at }, advice.year, todayJakarta()) : null;
  const kept = pockets.flatMap((pk) => (pk.earmarks ?? []).filter((e) => e.dream_id === d.id).map((e) => ({ name: pk.name, amount: e.amount })));

  return (
    <>
      <Link href="/goals" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-heading">
        <ChevronLeft className="h-4 w-4" /> Mimpi saya
      </Link>

      {first && <MoreDreams canAdd={limit == null || limit > 1} nextHref="/journey" nextLabel="Lanjutkan setup" />}
      <section className="relative animate-rise overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-lift lg:p-8">
        <div className="relative -mx-6 -mt-6 mb-5 h-56 overflow-hidden sm:h-72 lg:-mx-8 lg:-mt-8">
          <DreamPicture d={d} photo={photo} glow={glow} className="block h-full w-full" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-brand to-transparent" />
          <PicturePicker d={{ id: d.id, title: d.title, category: d.category, scene: d.scene }} photo={photo} className="absolute top-3 right-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-black/40 px-3.5 text-xs font-semibold text-white backdrop-blur-sm"><Camera className="h-4 w-4" /> Ganti gambar</PicturePicker>
        </div>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-gold">{d.category}{days > 0 ? ` · ${days} hari bergerak` : ""}</span>
        <h1 className="mt-3 max-w-2xl text-2xl font-bold tracking-tight lg:text-3xl">{d.title}</h1>
        {d.why && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">“{d.why}”</p>}
        <AskAi onDark className="relative mt-4" q={`Simulasikan mimpi "${d.title}": dengan kondisi keuangan saya, berapa yang perlu ditabung per bulan, kapan perkiraan tercapai, dan bagaimana kalau saya menabung lebih banyak?`}>Simulasi mimpi dengan AI</AskAi>
        {d.target_amount ? (
          <div className="mt-6 max-w-xl">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-x-3">
              <span className="text-2xl font-bold">{rupiah(d.saved_amount)}</span>
              <span className="text-sm whitespace-nowrap text-white/60">dari {rupiah(d.target_amount)}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(p, 2)}%` }} />
            </div>
          </div>
        ) : null}
        {kept.length > 0 && (
          <p className="mt-3 text-sm text-white/80">
            🐷 Disimpan di: {kept.map((k) => `${k.name} ${rupiah(k.amount)}`).join(" · ")}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
          {d.target_date && (
            <span className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-gold" /> {tanggal(d.target_date)}
            </span>
          )}
          {perMonth != null && (
            <span>
              Sisihkan <b className="text-white">{rupiah(perMonth)}</b>/bulan (≈ {rupiah(Math.ceil(perMonth / 30))}/hari)
            </span>
          )}
          {d.target_amount && d.target_date ? (
            <Link href={`/target?mimpi=${d.id}#buat`} className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-brand-deep hover:brightness-105">
              🎯 Jadikan target
            </Link>
          ) : null}
        </div>
      </section>

      <Suspense fallback={null}><DreamTargets id={d.id} /></Suspense>

      {pace?.behind && (
        <section className="mt-6 rounded-2xl border border-gold/50 bg-gold-soft/50 px-4 py-3 text-sm" aria-label="Tempo tabungan">
          <b className="text-heading">Tabungan mimpi ini perlu dikejar</b>
          <p className="mt-0.5 text-ink">
            Waktu sudah berjalan {pace.timePct}%, dana baru {pace.fundPct}%.{perMonth != null && perMonth > 0 ? ` Dengan menyisihkan ${rupiah(perMonth)} per bulan mulai sekarang, target tetap bisa tercapai tepat waktu.` : " Tambah tabungan pekan ini, atau sesuaikan tanggalnya."}
          </p>
        </section>
      )}

      {(!d.target_amount || !d.target_date) && (
        <div className="mt-6">
          <SetTargetForm dreamId={d.id} amount={d.target_amount} date={d.target_date ?? (advice.year ? yearEnd(advice.year) : null)} />
        </div>
      )}

      {/* Mimpi yang baru ditulis: saran ikhtiar langit langsung terlihat. */}
      {fresh && d.status === "active" && (
        <div className="mt-6">
          <Part quiet><IkhtiarCard title={d.title} cat={catOfDream(d)} what="mimpi" id={d.id} baru /></Part>
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-5 lg:gap-6">
        <section className="card p-5 lg:col-span-3 lg:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-heading">Langkah aksi</h2>
            <span className="text-xs font-medium text-muted">
              {doneCount}/{actions.length} selesai
            </span>
          </div>
          {actions.length > 0 && (
            <div className="mt-3">
              <ProgressBar value={actions.length ? (doneCount / actions.length) * 100 : 0} tone="brand" />
            </div>
          )}
          <ul className="mt-4 divide-y divide-line">
            {actions.map((a) => (
              <li key={a.id} className="group flex items-center gap-3 py-2.5">
                <form action={toggleAction} data-cheer={a.done ? undefined : "mimpi"}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="done" value={String(a.done)} />
                  <button className="grid place-items-center" aria-label={a.done ? "Tandai belum" : "Tandai selesai"}>
                    {a.done ? (
                      <CheckCircle2 className="h-[22px] w-[22px] text-success" />
                    ) : (
                      <Circle className="h-[22px] w-[22px] text-line hover:text-heading/40" strokeWidth={2.2} />
                    )}
                  </button>
                </form>
                <span className={`flex-1 text-[15px] ${a.done ? "text-muted line-through" : "text-ink"}`}>
                  {a.title}
                  {isShared && a.done && byWho.get(a.id) && <span className="ml-1 text-xs text-muted">· {byWho.get(a.id)}</span>}
                </span>
                {!a.done && d.status === "active" && <QuickPlan compact title={a.title} date={todayJakarta()} dreamId={d.id} stepId={a.id} label="Kerjakan hari ini" />}
                <form action={deleteAction} data-confirm="Yakin hapus langkah ini?">
                  <input type="hidden" name="id" value={a.id} />
                  <button className="rounded-lg p-1.5 text-muted opacity-60 hover:bg-paper hover:text-danger lg:opacity-0 lg:group-hover:opacity-100" aria-label="Hapus langkah">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
          {actions.length === 0 && <p className="mt-2 text-sm text-muted">Pecah mimpi ini menjadi langkah kecil yang bisa dikerjakan minggu ini.</p>}
          <AddActionForm dreamId={d.id} ideas={(STEP_IDEAS[d.category] ?? STEP_IDEAS.Lainnya).filter((x) => !actions.some((ac) => ac.title === x))} />
          <AskAi mode="cerita" className="mt-3" q={`Bantu saya memecah mimpi "${d.title}" menjadi 5 langkah kecil yang realistis, urut dari yang bisa dikerjakan minggu ini.`}>Susun langkah dengan AI</AskAi>
          {d.status === "active" && <DreamAdvice id={d.id} saved={advice.ai} access={advice.access} />}
          {actions.some((a) => !a.done) && <p className="mt-2 text-xs text-muted">Tekan “Kerjakan hari ini” supaya langkah masuk ke halaman Hari ini dan diingatkan malam hari.</p>}
        </section>

        <aside className="space-y-5 lg:col-span-2">
          {d.status === "active" && <Part quiet><DreamDailySection d={d} /></Part>}
          {d.status !== "achieved" && !isEmergencyDream(d.category) && (
            <SharedPanel v={shared} dreamId={d.id} me={me} canInvite={canInvite} limit={isAdmin(account.role) ? null : shareLimit} pockets={myPockets} isPro={isPro} />
          )}
          {d.status !== "achieved" && !(fresh && d.status === "active") && <Part quiet><IkhtiarCard title={d.title} cat={catOfDream(d)} what="mimpi" id={d.id} /></Part>}
          {d.target_amount && !isShared ? (
            <section className="card p-5 lg:p-6">
              <h2 className="font-bold text-heading">Catat tabungan</h2>
              <p className="mt-1 text-sm text-muted">Sisa {rupiah(remaining)} lagi.</p>
              <AddSavingForm dreamId={d.id} />
            </section>
          ) : null}
          <section className="card p-5 lg:p-6">
            <h2 className="font-bold text-heading">Status</h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  ["active", "Aktif"],
                  ["achieved", "Tercapai"],
                  ["paused", "Ditunda"],
                ] as const
              ).map(([value, label]) => (
                <form key={value} action={setDreamStatus}>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="status" value={value} />
                  <button
                    className={`w-full rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                      d.status === value ? "border-brand bg-brand text-white" : "border-line text-ink hover:bg-paper"
                    }`}
                  >
                    {label}
                  </button>
                </form>
              ))}
            </div>
            <form action={deleteDream} data-confirm="Yakin hapus mimpi ini? Langkah-langkahnya ikut terhapus." className="mt-5 border-t border-line pt-4">
              <input type="hidden" name="id" value={d.id} />
              <button className="flex items-center gap-2 text-sm font-medium text-danger/80 hover:text-danger">
                <Trash2 className="h-4 w-4" /> Hapus mimpi ini
              </button>
            </form>
          </section>
        </aside>
      </div>

      {d.status !== "achieved" && <Part wait={<Wait h="mt-6 h-48" />}><DreamLinks dreamId={d.id} hasTarget={!!(d.target_amount && d.target_date)} hasSavings={kept.length > 0} /></Part>}
    </>
  );
}
