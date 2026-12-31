import Link from "next/link";
import { Info } from "@/components/info";
import { getAgendaAllowance, getMyAgenda, isPast } from "@/lib/agenda";
import { getAmalanItems } from "@/lib/amalanku-server";
import { getHabitsToday } from "@/lib/assistant";
import { steadyHabits } from "@/lib/challenge";
import { getChallenges } from "@/lib/challenge-server";
import { tanggalPendek, todayJakarta } from "@/lib/format";
import { getFaith } from "@/lib/ikhtiar-server";
import { getMyWorkspaces } from "@/lib/team";

type D = { id: string; title: string };

/**
 * Action Plan (Ridha, 31 Des 2026): Target adalah tujuannya, empat fitur ini cara menjalaninya.
 * Hanya membaca yang sudah ada. Penghubungnya mimpi (`dream_id` di tiap fitur), jadi tidak ada isian kedua.
 */
export async function ActionPlan({ dreams, pick }: { /** Mimpi dari target yang berjalan. Kosong = tampilkan semua yang berjalan. */ dreams: D[]; pick?: string }) {
  const dream = dreams.find((d) => d.id === pick) ?? dreams[0] ?? null;
  const from = new Date(`${todayJakarta()}T00:00:00+07:00`);
  const [ch, hb, wss, agenda, allow, faith, amalan] = await Promise.all([
    getChallenges(),
    getHabitsToday(),
    getMyWorkspaces(),
    getMyAgenda(from.toISOString(), new Date(from.getTime() + 120 * 86_400_000).toISOString()),
    getAgendaAllowance(),
    getFaith(),
    getAmalanItems(),
  ]);
  const mine = <T extends { dream_id?: string | null }>(xs: T[]) => (dream ? xs.filter((x) => x.dream_id === dream.id) : xs);
  const some = (xs: string[]) => xs.slice(0, 3).join(" · ") + (xs.length > 3 ? ` · +${xs.length - 3} lagi` : "");
  const q = dream ? `mimpi=${dream.id}` : "";

  const daily = [...mine(ch.items).map((c) => `${c.emoji} ${c.title}`), ...mine(steadyHabits(hb.habits, ch.items)).map((h) => `${h.emoji ?? "✅"} ${h.name}`)];
  const work = mine(wss.filter((w) => !w.archived));
  const events = mine(agenda.filter((a) => !isPast(a) && a.my !== "declined"));
  const prayers = faith ? mine(amalan ?? []) : [];

  const rows: { emoji: string; title: string; on: string; off: string; href: string; cta: string }[] = [
    { emoji: "🔥", title: "Tantangan & Kebiasaan", on: some(daily), off: "Satu hal kecil yang dilakukan setiap hari.", href: `/tantangan${q ? `?${q}` : ""}`, cta: "Mulai" },
    {
      emoji: "📁",
      title: "Aktivitas",
      on: some(work.map((w) => `${w.name}${w.open ? ` (${w.open} tugas)` : ""}`)),
      off: "Pekerjaan dan tugasnya, sendiri atau bersama tim.",
      href: work.length === 1 ? `/tim/${work[0].id}` : work.length ? "/tim" : `/tim${q ? `?${q}` : ""}#baru`,
      cta: "Buat",
    },
    {
      emoji: "🗓️",
      title: "Acara",
      on: some(events.map((a) => `${a.title} (${tanggalPendek(new Date(a.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }))})`)),
      off: allow.left === 0 ? "Yang ada tanggalnya. Undangan orang lain bisa diikuti, membuat acara ada di Plus." : "Yang ada tanggalnya, misalnya bazar atau rapat.",
      href: events.length || allow.left === 0 ? "/tim/acara" : `/tim/acara?baru=1${q ? `&${q}` : ""}#baru`,
      cta: allow.left === 0 ? "Lihat" : "Buat",
    },
    {
      emoji: "🤲",
      title: "Ikhtiar Langit",
      on: prayers.length ? `${prayers.length} amalan dijalankan` : "",
      off: !faith ? "Doa sesuai keyakinan Anda. Anda memilih dulu sebelum ada bacaan apa pun." : faith === "umum" ? "Kata penyemangat dan latihan harian." : "Doa dan amalan yang menemani usaha Anda.",
      href: `/amalan${q ? `?${q}` : ""}`,
      cta: faith ? "Pilih" : "Lihat",
    },
  ];

  return (
    <section id="cara" className="card mb-5 scroll-mt-24 p-4 lg:p-5">
      <h2 className="font-bold text-heading">
        Cara menjalaninya
        <Info title="Cara menjalaninya">Target adalah tujuannya, empat hal ini cara mencapainya. Pilih yang cocok saja, tidak harus semua. Yang Anda mulai dari sini tersambung lewat mimpinya, dan yang perlu dikerjakan ikut tampil di Hari ini.</Info>
      </h2>
      {dream && dreams.length === 1 && <p className="mt-0.5 truncate text-xs text-muted">✨ Untuk {dream.title}</p>}
      {dreams.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {dreams.map((d) => (
            <Link key={d.id} href={`/target?cara=${d.id}#cara`} scroll={false} aria-current={d.id === dream?.id ? "true" : undefined} className={`max-w-full truncate rounded-full px-3 py-1.5 text-xs font-semibold ${d.id === dream?.id ? "bg-brand text-white" : "bg-paper text-heading"}`}>
              ✨ {d.title}
            </Link>
          ))}
        </div>
      )}
      <ul className="mt-2 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.title}>
            <Link href={r.href} className="flex items-center gap-3 py-3">
              <span className="text-xl" aria-hidden>{r.emoji}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-sm text-heading">{r.title}</b>
                <span className={`block text-xs break-words ${r.on ? "text-ink" : "text-muted"}`}>{r.on || r.off}</span>
              </span>
              <span className={`shrink-0 text-xs font-semibold ${r.on ? "text-success" : "text-brand"}`}>{r.on ? "✓ Berjalan" : `${r.cta} ›`}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
