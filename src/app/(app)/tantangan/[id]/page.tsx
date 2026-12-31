import Link from "next/link";
import { Part } from "@/components/part";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CareActions } from "@/components/challenge/care";
import { RemindCard } from "@/components/challenge/remind-box";
import { EvaluationCard } from "@/components/challenge/evaluation";
import { ReviewAiBox } from "@/components/challenge/review-ai";
import { KeepStory, RepeatBox, ReviewForm } from "@/components/challenge/after-box";
import { REVIEW_MIN, evaluate, storyOf, suggestDays } from "@/lib/challenge-review";
import { getChallenge, getChallengeLimits, getChallenges, getReviewAccess, getReviewAi } from "@/lib/challenge-server";
import { FEELS, addDays, dateLong, describe, durLabel, fmtVal, progressOf, scheduled } from "@/lib/challenge";
import { tanggalPanjang, todayJakarta } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";
import { IkhtiarCard } from "@/components/ikhtiar/recommend-card";

export const metadata = { title: "Tantangan" };

export default async function TantanganDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = params.then((p) => p.id);
  const [d, st, lim, access, ai, acc] = await Promise.all([id.then(getChallenge), getChallenges(), getChallengeLimits(), getReviewAccess(), id.then(getReviewAi), getAccount()]);
  const plus = acc.tier !== "free" || isAdmin(acc.role);
  if (!d) notFound();
  const { c, logs, review } = d;
  const today = todayJakarta();
  const p = progressOf({ ...c, logs: {} }, today);
  const by = new Map(logs.map((l) => [l.log_date, l]));
  const closed = c.finished_at ? new Date(c.finished_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : null;
  const last = closed ?? today;
  // 5 pekan terakhir (Senin di kiri), tidak lebih jauh dari hari mulai.
  const monday = addDays(last, -((new Date(`${last}T00:00:00Z`).getUTCDay() + 6) % 7));
  const cells = Array.from({ length: 35 }, (_, i) => addDays(monday, i - 28));
  const notes = logs.filter((l, i) => l.note || (l.feel && i < 7)).slice(0, 60);
  const live = c.status === "active" || c.status === "paused";
  const ended = c.status === "stopped" || (c.status === "done" && !!c.celebrated_at);
  const again = st.items.find((x) => x.id !== c.id && (c.tpl ? x.tpl === c.tpl : x.title === c.title));
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link href="/tantangan" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ArrowLeft className="h-4 w-4" /> Semua tantangan
      </Link>
      <header className="flex items-center gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gold-soft text-3xl">{c.emoji}</span>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-heading">{c.title}</h1>
          <p className="text-sm text-muted">{describe(c)}</p>
        </div>
      </header>

      <section className="card p-5">
        <p className="text-sm text-muted">
          <b className="text-3xl font-extrabold text-heading">{c.done_count}</b> dari {durLabel(c.goal_days)}
        </p>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-paper">
          <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, p.pct)}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">
          Mulai {dateLong(c.start_date)}
          {c.status === "active" ? ` · perkiraan selesai ${dateLong(p.end)}` : c.status === "paused" ? " · sedang dijeda" : closed ? ` · ditutup ${dateLong(closed)}` : ""}
        </p>
        {c.dream && c.dream_id && (
          <Link href={`/goals/${c.dream_id}`} className="mt-1 inline-block text-xs font-semibold text-brand">
            ✨ Untuk mimpi: {c.dream} ›
          </Link>
        )}
        {c.promise && <p className="mt-3 border-l-2 border-gold pl-3 text-sm text-heading italic">{c.promise}</p>}
        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px]">
          {["S", "S", "R", "K", "J", "S", "M"].map((x, i) => (
            <span key={i} className="text-muted">{x}</span>
          ))}
          {cells.map((day) => {
            const l = by.get(day);
            const off = day < c.start_date || day > last || !scheduled(c, day);
            const part = !!l && !l.done && (l.slots.length > 0 || (l.value ?? 0) > 0);
            return (
              <span key={day} title={tanggalPanjang(day)} className={`grid h-9 place-items-center rounded-lg font-semibold ${l?.done ? "bg-gold text-brand-deep" : part ? "bg-gold-soft text-heading" : off ? "text-line" : "bg-paper text-muted"} ${day === today ? "ring-2 ring-brand" : ""}`}>
                {Number(day.slice(8))}
              </span>
            );
          })}
        </div>
      </section>

      {(c.done_count >= REVIEW_MIN || (ended && c.done_count > 0)) && (
        <EvaluationCard c={c} e={evaluate(c, logs, review, today)} review={review} pdf={access.pdf}>
          {c.done_count >= 3 && <ReviewAiBox id={c.id} saved={ai} ai={access.ai} />}
        </EvaluationCard>
      )}

      {ended && <ReviewForm key={`${review.feel_after}|${review.impact}|${review.plan}`} id={c.id} review={review} />}
      {ended && c.done_count > 0 && <KeepStory text={storyOf(c, review)} timeline={c.category !== "ibadah" && plus} />}
      {ended && !again && <RepeatBox c={{ id: c.id, title: c.title, kind: c.kind, unit: c.unit, target: c.target }} days={suggestDays(c, lim.days)} maxDays={lim.days} locked={!lim.custom && !c.tpl} />}
      {ended && again && (
        <Link href={`/tantangan/${again.id}`} className="btn-gold w-full">
          Tantangan ini sedang kamu jalani lagi ›
        </Link>
      )}

      {live && st.remindReady && (
        <RemindCard id={c.id} c={{ tpl: c.tpl, kind: c.kind, at_hour: c.at_hour, slots: c.slots }} remind={c.remind ?? {}} info={{ place: st.place, ready: true, push: st.push, max: lim.remind }} />
      )}

      {live && <Part quiet><IkhtiarCard title={c.title} cat={c.category} what="tantangan" id={c.id} /></Part>}

      {live && (
        <section className="card p-5">
          <h2 className="font-bold text-heading">{c.status === "paused" ? "Siap lanjut?" : "Perlu menyesuaikan?"}</h2>
          <p className="mt-1 mb-3 text-sm text-muted">{c.status === "paused" ? "Hitunganmu masih utuh, tinggal diteruskan." : "Keadaan bisa berubah. Riwayatmu tetap tersimpan apa pun pilihannya."}</p>
          <CareActions c={c} stop />
        </section>
      )}

      {notes.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold text-heading">Catatan perjalanan</h2>
          <ul className="mt-2 divide-y divide-line">
            {notes.map((l) => (
              <li key={l.log_date} className="flex gap-3 py-2.5 text-sm">
                <span className="text-xl">{l.feel ? FEELS[l.feel - 1] : "📝"}</span>
                <span className="min-w-0 flex-1">
                  <span className="text-xs text-muted">
                    {tanggalPanjang(l.log_date)}
                    {c.kind === "number" && l.value !== null ? ` · ${fmtVal(Number(l.value), c.unit)}` : ""}
                  </span>
                  {l.note && <span className="block text-heading">{l.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
