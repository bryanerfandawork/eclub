import Link from "next/link";
import { ChevronRight, Lock, PencilLine } from "lucide-react";
import { ActiveList } from "@/components/challenge/active-list";
import { Suggestions } from "@/components/challenge/suggestions";
import { DeletePast } from "@/components/challenge/delete-past";
import { DreamRunCard, dreamRun } from "@/components/challenge/dream-row";
import { getYearChallenge } from "@/lib/game-server";
import { PageHeader } from "@/components/ui";
import { getChallengeLimits, getChallenges, getPastChallenges } from "@/lib/challenge-server";
import { dateLong } from "@/lib/challenge";

export const metadata = { title: "Tantangan" };

/** Tantangan (SQL 116): yang berjalan, pilihan siap pakai, buat sendiri, dan riwayat. */
export default async function TantanganPage() {
  const [st, lim, past, year] = await Promise.all([getChallenges(), getChallengeLimits(), getPastChallenges(), getYearChallenge()]);
  const dream = dreamRun(year);
  const running = st.items.filter((c) => c.status === "active").length;
  const full = lim.max !== null && running >= lim.max;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Tantangan" title="Pilih satu, jalani setiap hari" desc="Pilih yang ingin dibiasakan, tentukan lamanya sendiri. Setiap EClub dibuka, yang tampil lebih dulu hanya yang perlu kamu lakukan saat itu." />

      {!st.ready ? (
        <section className="card p-5 text-sm text-muted">Tantangan aktif setelah admin menjalankan SQL 116.</section>
      ) : (
        <div className="space-y-6">
          {(st.items.length > 0 || dream) && (
            <ActiveList items={st.items} plus={lim.custom} remind={st.remindReady}>
              {dream && <DreamRunCard run={dream} />}
            </ActiveList>
          )}

          {st.remindReady && st.items.some((c) => c.status === "active" && !c.remind?.on) && (
            <Link href={`/tantangan/${st.items.find((c) => c.status === "active" && !c.remind?.on)!.id}#pengingat`} className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/50 px-4 py-3 text-sm">
              <span className="text-xl">🔔</span>
              <span className="min-w-0 flex-1 text-heading">
                <b>Mau diingatkan di HP?</b> Pilih jamnya, atau ikuti waktu sholat di kotamu.
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-brand" />
            </Link>
          )}

          <section className="space-y-3">
            <div className="flex items-end justify-between gap-2">
              <h2 className="text-lg font-bold text-heading">{st.items.length || dream ? "Tambah tantangan" : "Mau mulai dari mana?"}</h2>
              {lim.max !== null && (
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-muted">
                  {running} dari {lim.max} harian
                </span>
              )}
            </div>
            {full && (
              <p className="rounded-2xl border border-gold/40 bg-gold-soft/50 px-4 py-3 text-sm text-heading">
                Paketmu bisa menjalankan <b>{lim.max} tantangan harian sekaligus</b>. Selesaikan atau jeda salah satu dulu, atau{" "}
                <Link href="/fitur-plus" className="font-semibold text-brand underline">
                  naikkan paket
                </Link>
                .
              </p>
            )}
            <Link href={lim.custom ? "/tantangan/baru" : "/fitur-plus"} className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-deep to-brand p-4 text-white shadow-soft">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-gold">{lim.custom ? <PencilLine className="h-5 w-5" /> : <Lock className="h-5 w-5" />}</span>
              <span className="min-w-0 flex-1 text-sm">
                <b className="block text-base">Tulis tantangan sendiri</b>
                <span className="text-white/80">{lim.custom ? "Apa saja, dengan target dan lama pilihanmu." : "Terbuka di Plus: apa saja, dengan target dan lama pilihanmu."}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-gold" />
            </Link>
            {!dream && (
              <Link href="/tantangan/mimpi" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gradient-to-r from-gold-soft to-white p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-2xl">💎</span>
                <span className="min-w-0 flex-1 text-sm">
                  <b className="block text-base text-heading">Wujudkan mimpi</b>
                  <span className="text-muted">Pilih satu mimpi dan batas waktu 1, 3, atau 5 tahun. Langkahnya langsung disusun.</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-brand" />
              </Link>
            )}
            <Suggestions active={st.items.map((c) => c.tpl).filter((x) => x !== null)} />
          </section>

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
              <h2 className="text-lg font-bold text-heading">Riwayat</h2>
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
