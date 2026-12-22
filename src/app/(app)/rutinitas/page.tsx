import Link from "next/link";
import { Archive, BellRing, ChevronRight, FolderKanban, Repeat, Sparkles } from "lucide-react";
import { archiveWork } from "@/app/actions/works";
import { PageHeader } from "@/components/ui";
import { getHabitsToday } from "@/lib/assistant";
import { getDreams } from "@/lib/data";
import { AddWork } from "./client";
import { getChallenges } from "@/lib/challenge-server";
import { steadyHabits } from "@/lib/challenge";
import { getSettings } from "@/lib/plans";
import { assistantConfig } from "@/lib/assistant-config";
import { getMyWorkspaces, wsIcon, wsKindLabel } from "@/lib/team";

export const metadata = { title: "Aktivitas & kebiasaan" };

export default async function RutinitasPage() {
  const [wss, { habits: habitsAll }, all, settings, challenge] = await Promise.all([getMyWorkspaces(), getHabitsToday(), getDreams(), getSettings(), getChallenges()]);
  const names = [...challenge.items, ...steadyHabits(habitsAll, challenge.items).map((h) => ({ emoji: h.emoji, title: h.name }))].map((x) => `${x.emoji} ${x.title}`);
  const total = names.length;
  // SQL 074: "Pekerjaan" = Aktivitas. Sendiri dulu, lalu aktivitas tim yang saya ikuti.
  const works = wss.filter((w) => !w.archived).sort((a, b) => Number(!!b.solo) - Number(!!a.solo) || a.name.localeCompare(b.name));
  const cfg = assistantConfig(settings);
  const dreams = all.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }));
  const dreamTitle = (id?: string | null) => dreams.find((d) => d.id === id)?.title;

  return (
    <>
      <PageHeader
        eyebrow="Langkah 4 · Aktivitas & kebiasaan"
        title="Apa yang Anda jalani setiap hari?"
        desc="Tulis aktivitas yang Anda jalani (usaha, kerja, kuliah, latihan) dan kebiasaan baik yang ingin dibangun. Kaitkan masing-masing ke mimpi, supaya setiap hari terasa ada artinya."
      />
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <section className="card p-5 lg:p-6">
          <h2 className="flex items-center gap-2 font-bold text-heading">
            <FolderKanban className="h-5 w-5 text-brand" /> Aktivitas Anda
          </h2>
          <p className="mt-1 text-xs text-muted">Wadah rencana harian. Misal: usaha katering, kuliah, latihan sepak bola. Semuanya juga ada di menu Aktivitas.</p>
          <ul className="mt-3 space-y-2">
            {works.map((w) => (
              <li key={w.id} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                <Link href={`/tim/${w.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-xl">{wsIcon(w)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-heading">{w.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {w.solo ? "Sendiri" : `${wsKindLabel(w)} · bersama tim`} · {dreamTitle(w.dream_id) ? `✨ ${dreamTitle(w.dream_id)}` : "Belum dikaitkan ke mimpi"}
                    </span>
                  </span>
                </Link>
                {w.solo && w.role === "owner" ? (
                  <form action={archiveWork}>
                    <input type="hidden" name="id" value={w.id} />
                    <button className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper" aria-label="Arsipkan" title="Arsipkan">
                      <Archive className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                )}
              </li>
            ))}
          </ul>
          <AddWork existing={works.map((w) => w.name)} dreams={dreams} ideas={cfg.workIdeas} />
        </section>

        <Link id="kebiasaan" href="/tantangan#kebiasaan" className="card flex scroll-mt-24 items-start gap-3 self-start p-5 hover:border-gold lg:p-6">
          <Repeat className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <span className="min-w-0 flex-1">
            <b className="block text-heading">Tantangan & kebiasaan{total ? ` (${total})` : ""}</b>
            <span className="mt-1 block text-sm text-muted">
              {total ? names.join(" · ") : "Hal kecil yang diulang setiap hari, misalnya olahraga 15 menit atau nabung."}
            </span>
            <span className="mt-2 block text-sm font-semibold text-brand">{total ? "Atur di satu tempat ›" : "Pilih yang pertama ›"}</span>
          </span>
        </Link>
      </div>

      <section className="mt-5 flex gap-3 rounded-2xl border border-gold/40 bg-gold-soft/40 p-4 text-sm text-ink lg:mt-6">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        <p>
          <b>Setelah ini, EClub jadi asisten harian Anda.</b> Setiap hari Anda cukup membuka <Link href="/today" className="font-semibold text-brand underline">halaman Hari ini</Link>: centang kebiasaan, tulis rencana aksi per aktivitas, lalu tandai selesai, lanjut besok, atau tutup. Malam hari kami ingatkan yang belum selesai.
        </p>
      </section>
      {dreams.length === 0 && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <Sparkles className="h-4 w-4 text-gold" /> Belum ada mimpi aktif. <Link href="/goals" className="font-semibold text-brand">Tulis mimpi dulu</Link> agar bisa dikaitkan.
        </p>
      )}
    </>
  );
}
