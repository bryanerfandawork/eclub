import Link from "next/link";
import { Archive, BellRing, ChevronRight, FolderKanban, Repeat, Sparkles } from "lucide-react";
import { archiveWork } from "@/app/actions/works";
import { PageHeader } from "@/components/ui";
import { getHabitsToday } from "@/lib/assistant";
import { getDreams } from "@/lib/data";
import { AddHabit, AddWork, HabitRow } from "./client";
import { getLimit, getSettings } from "@/lib/plans";
import { assistantConfig } from "@/lib/assistant-config";
import { getMyWorkspaces, wsIcon, wsKindLabel } from "@/lib/team";

export const metadata = { title: "Rutinitas Harian" };

export default async function RutinitasPage() {
  const [wss, { habits: habitsAll }, all, settings, habitLimit] = await Promise.all([getMyWorkspaces(), getHabitsToday(), getDreams(), getSettings(), getLimit("habits")]);
  const habits = habitsAll.filter((h) => !h.from_challenge);
  const habitFull = habitLimit !== null && habits.length >= habitLimit;
  // SQL 074: "Pekerjaan" = Aktivitas. Sendiri dulu, lalu aktivitas tim yang saya ikuti.
  const works = wss.filter((w) => !w.archived).sort((a, b) => Number(!!b.solo) - Number(!!a.solo) || a.name.localeCompare(b.name));
  const cfg = assistantConfig(settings);
  const dreams = all.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }));
  const dreamTitle = (id?: string | null) => dreams.find((d) => d.id === id)?.title;

  return (
    <>
      <PageHeader
        eyebrow="Langkah 4 · Rutinitas harian"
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

        <section id="kebiasaan" className="card scroll-mt-24 p-5 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <Repeat className="h-5 w-5 text-gold" /> Kebiasaan harian
            </h2>
            {habitLimit !== null && (
              <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-semibold text-muted">
                {habits.length}/{habitLimit}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted">Hal kecil yang diulang setiap hari. Ketuk ✏️ untuk mengubah, atau 🗄️ untuk berhenti memantau (riwayat tetap tersimpan).</p>
          <ul className="mt-3 space-y-2">
            {habits.map((h) => (
              <HabitRow key={h.id} habit={{ id: h.id, name: h.name, emoji: h.emoji, dream_id: h.dream_id }} dreams={dreams} />
            ))}
          </ul>
          <Link href="/tantangan" className="mt-3 flex items-center justify-between rounded-2xl bg-gold-soft/60 px-4 py-3 text-sm font-semibold text-heading hover:brightness-95">
            🎯 Mau ditemani setiap hari? Jadikan Tantangan <ChevronRight className="h-4 w-4 shrink-0 text-brand" />
          </Link>
          {habitFull ? (
            <div className="mt-3 rounded-2xl border border-gold/40 bg-gold-soft/40 p-4 text-sm">
              <p className="font-semibold text-heading">Paket Gratis: maksimal {habitLimit} kebiasaan 🌱</p>
              <p className="mt-1 text-xs text-muted">Mau ganti? Arsipkan salah satu, lalu tambah yang baru. Dengan Plus, kebiasaan bisa sebanyak yang Anda mau.</p>
              <Link href="/fitur-plus" className="btn-primary mt-3 w-full">Lihat fitur Plus</Link>
            </div>
          ) : (
            <AddHabit existing={habits.map((h) => h.name)} dreams={dreams} ideas={cfg.habitIdeas} />
          )}
        </section>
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
