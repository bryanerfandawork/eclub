import Link from "next/link";
import { ChevronRight, Lock, PencilLine } from "lucide-react";
import { ActiveList } from "@/components/challenge/active-list";
import { Suggestions } from "@/components/challenge/suggestions";
import { DeletePast } from "@/components/challenge/delete-past";
import { getDreams } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { getChallengeLimits, getChallenges, getPastChallenges } from "@/lib/challenge-server";
import { challengeFaith } from "@/lib/ikhtiar";
import { getFaith } from "@/lib/ikhtiar-server";
import { TEMPLATES, catOfDream, countedHabits, dateLong, steadyHabits } from "@/lib/challenge";
import { AddHabit, HabitRow } from "@/app/(app)/rutinitas/client";
import { getHabitsToday } from "@/lib/assistant";
import { assistantConfig } from "@/lib/assistant-config";
import { todayJakarta } from "@/lib/format";
import { getLimit, getSettings } from "@/lib/plans";

export const metadata = { title: "Tantangan & kebiasaan" };

/** Satu tempat untuk Tantangan (ada batas harinya, SQL 116) dan kebiasaan tetap (tanpa batas hari): berjalan, tetap, pilihan baru, riwayat. */
export default async function TantanganPage({ searchParams }: { searchParams: Promise<{ mimpi?: string }> }) {
  const [faith, st, lim, past, dreams, hb, habitLimit, settings, sp] = await Promise.all([getFaith(), getChallenges(), getChallengeLimits(), getPastChallenges(), getDreams(), getHabitsToday(), getLimit("habits"), getSettings(), searchParams]);
  const dream = sp.mimpi ? (dreams.find((d) => d.id === sp.mimpi) ?? null) : null;
  const today = todayJakarta();
  const habits = steadyHabits(hb.habits, st.items);
  const doneToday = new Set(hb.logs.filter((l) => l.log_date === today).map((l) => l.habit_id));
  const counted = countedHabits(hb.habits, st.items).length;
  const habitFull = habitLimit !== null && counted >= habitLimit;
  const activeDreams = dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }));
  /** Kebiasaan yang sudah ada bisa dijadikan tantangan: centangnya diteruskan (nama yang sama memakai baris yang sama). */
  const toChallenge = (h: { name: string; emoji: string; dream_id?: string | null }) => {
    const m = h.dream_id ? `&m=${h.dream_id}` : "";
    const t = TEMPLATES.find((x) => x.title.toLowerCase() === h.name.trim().toLowerCase());
    return !st.ready ? null : t ? `/tantangan/baru?t=${t.key}${m}` : lim.custom ? `/tantangan/baru?n=${encodeURIComponent(h.name)}&e=${encodeURIComponent(h.emoji)}${m}` : null;
  };
  const running = st.items.filter((c) => c.status === "active").length;
  const full = lim.max !== null && running >= lim.max;
  const steady = (
    <section id="kebiasaan" className="scroll-mt-24">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-lg font-bold text-heading">Kebiasaan tetap</h2>
        {habitLimit !== null && (
          <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-muted">
            {counted} dari {habitLimit}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">Tidak ada batas hari, cukup dicentang. Tantangan yang selesai bisa dilanjutkan di sini.</p>
      {habits.length > 0 && (
        <ul className="mt-3 space-y-2">
          {habits.map((h) => (
            <HabitRow key={h.id} habit={{ id: h.id, name: h.name, emoji: h.emoji, dream_id: h.dream_id }} dreams={activeDreams} done={doneToday.has(h.id)} today={today} challenge={toChallenge(h)} />
          ))}
        </ul>
      )}
      {habitFull ? (
        <p className="mt-3 rounded-2xl border border-gold/40 bg-gold-soft/50 px-4 py-3 text-sm text-heading">
          Paketmu bisa memantau <b>{habitLimit} kebiasaan tetap</b>. Mau ganti? Arsipkan salah satu, atau{" "}
          <Link href="/fitur-plus" className="font-semibold text-brand underline">
            naikkan paket
          </Link>
          .
        </p>
      ) : (
        <AddHabit key={habits.length ? "ada" : "kosong"} closed existing={habits.map((h) => h.name)} dreams={activeDreams} ideas={assistantConfig(settings).habitIdeas} />
      )}
    </section>
  );
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Tantangan & kebiasaan" title="Pilih satu, jalani setiap hari" desc="Mimpi adalah tujuannya, tantangan adalah usaha hariannya. Tentukan lamanya sendiri. Setelah selesai, tantanganmu bisa menjadi kebiasaan tetap." />

      {!st.ready ? (
        <div className="space-y-6">
          <section className="card p-5 text-sm text-muted">Tantangan aktif setelah admin menjalankan SQL 116.</section>
          {steady}
        </div>
      ) : (
        <div className="space-y-6">
          {st.items.length > 0 && <ActiveList items={st.items} plus={lim.custom} remind={st.remindReady} />}

          {st.remindReady && st.items.some((c) => c.status === "active" && !c.remind?.on) && (
            <Link href={`/tantangan/${st.items.find((c) => c.status === "active" && !c.remind?.on)!.id}#pengingat`} className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/50 px-4 py-3 text-sm">
              <span className="text-xl">🔔</span>
              <span className="min-w-0 flex-1 text-heading">
                <b>Mau diingatkan di HP?</b> {faith === "islam" ? "Pilih jamnya, atau ikuti waktu sholat di kotamu." : "Pilih jam yang cocok untukmu."}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-brand" />
            </Link>
          )}

          {!dream && steady}

          <section className="space-y-3">
            <div className="flex items-end justify-between gap-2">
              <h2 className="text-lg font-bold text-heading">{dream ? `Untuk mimpi: ${dream.title}` : st.items.length ? "Tambah tantangan" : "Pilih tantangan pertamamu"}</h2>
              {lim.max !== null && (
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-muted">
                  {running} dari {lim.max} berjalan
                </span>
              )}
            </div>
            {full && (
              <p className="rounded-2xl border border-gold/40 bg-gold-soft/50 px-4 py-3 text-sm text-heading">
                Paketmu bisa menjalankan <b>{lim.max} tantangan sekaligus</b>. Selesaikan atau jeda salah satu dulu, atau{" "}
                <Link href="/fitur-plus" className="font-semibold text-brand underline">
                  naikkan paket
                </Link>
                .
              </p>
            )}
            <Link href={lim.custom ? `/tantangan/baru${dream ? `?m=${dream.id}` : ""}` : "/fitur-plus"} className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-deep to-brand p-4 text-white shadow-soft">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-gold">{lim.custom ? <PencilLine className="h-5 w-5" /> : <Lock className="h-5 w-5" />}</span>
              <span className="min-w-0 flex-1 text-sm">
                <b className="block text-base">Tulis tantangan sendiri</b>
                <span className="text-white/80">{lim.custom ? "Apa saja, dengan target dan lama pilihanmu." : "Terbuka di Plus: apa saja, dengan target dan lama pilihanmu."}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-gold" />
            </Link>
            <Suggestions active={st.items.map((c) => c.tpl).filter((x) => x !== null)} dream={dream?.id} first={dream ? catOfDream(dream) : undefined} faith={faith ? (challengeFaith(faith) ?? "umum") : null} />
          </section>

          {dream && steady}

          <details className="card p-4 text-sm">
            <summary className="cursor-pointer font-bold text-heading">Kalau ada hari yang terlewat, bagaimana?</summary>
            <div className="mt-2 space-y-2 leading-relaxed text-muted">
              <p>Hitunganmu tidak kembali ke nol. Hari yang terlewat diganti satu hari di akhir.</p>
              <p>
                Dasarnya{" "}
                <a href="https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">
                  penelitian University College London
                </a>{" "}
                pada 96 orang: kebiasaan terasa otomatis setelah rata-rata 66 hari (paling cepat 18, paling lama 254). Melewatkan satu kesempatan tidak merusak kebiasaan yang sedang dibangun. Yang penting segera kembali.
              </p>
            </div>
          </details>

          {past.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-heading">Riwayat & evaluasi</h2>
              <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-card px-4">
                {past.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-3 text-sm">
                    <Link href={`/tantangan/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="text-2xl">{p.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-heading">{p.title}</b>
                        <span className="text-xs text-muted">
                          {p.status === "done" ? `🏅 Selesai ${p.goal_days} hari` : `${p.done} hari dijalani`} · {dateLong(p.at.slice(0, 10))}
                        </span>
                      </span>
                    </Link>
                    <DeletePast id={p.id} title={p.title} />
                  </li>
                ))}
              </ul>
            </section>
          )}

        </div>
      )}
    </div>
  );
}
