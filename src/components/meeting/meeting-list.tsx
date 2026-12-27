import { Info } from "@/components/info";
import Link from "next/link";
import { Lock, Search } from "lucide-react";
import { actionProgress, durationLabel, durationMin, meetTime, STATUS_LABEL, type MeetingCard } from "@/lib/meeting";

const SERIES = ["border-l-brand", "border-l-gold", "border-l-success", "border-l-[#4f6bd8]", "border-l-[#b05cc4]", "border-l-[#d97a2b]"];
const monthLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Tab Rapat: Riwayat rapat sebagai garis waktu. Rapat yang saling menyambung (lanjutan) diberi warna garis yang sama,
 * lengkap dengan durasi, kehadiran, jumlah keputusan, dan progres tindak lanjutnya.
 */
export function MeetingList({ ws, list, canWrite, hint, q, today }: { ws: string; list: MeetingCard[]; canWrite: boolean; hint: string | null; q: string; today: string }) {
  const byId = new Map(list.map((m) => [m.id, m]));
  const rootOf = (m: MeetingCard) => {
    let cur = m;
    for (let i = 0; i < 20 && cur.prev_id && byId.get(cur.prev_id); i++) cur = byId.get(cur.prev_id) as MeetingCard;
    return cur.id;
  };
  const roots = new Map<string, number>();
  const linked = new Set(list.filter((m) => m.prev_id && byId.has(m.prev_id)).flatMap((m) => [m.id, m.prev_id as string]));
  for (const m of [...list].reverse()) if (linked.has(m.id)) roots.set(rootOf(m), roots.get(rootOf(m)) ?? roots.size);
  const upcoming = list.filter((m) => m.status !== "closed").sort((a, b) => a.meet_date.localeCompare(b.meet_date));
  const done = list.filter((m) => m.status === "closed");
  const month = today.slice(0, 7);
  const thisMonth = done.filter((m) => m.meet_date.startsWith(month));
  const durs = done.map(durationMin).filter((x): x is number => x != null);
  const allActs = actionProgress(done.flatMap((m) => m.actions.filter((a) => a.status === "done")));
  const groups: { month: string; items: MeetingCard[] }[] = [];
  for (const m of done) {
    const k = m.meet_date.slice(0, 7);
    if (groups[groups.length - 1]?.month !== k) groups.push({ month: k, items: [] });
    groups[groups.length - 1].items.push(m);
  }

  const Card = ({ m }: { m: MeetingCard }) => {
    const prog = actionProgress(m.actions.filter((a) => a.status === "done"));
    const pending = m.actions.filter((a) => a.status === "proposed").length;
    const dur = durationMin(m);
    const series = linked.has(m.id) ? roots.get(rootOf(m)) : undefined;
    const prev = m.prev_id ? byId.get(m.prev_id) : undefined;
    return (
      <Link href={`/tim/${ws}/rapat/${m.id}`} className={`block rounded-2xl border border-line bg-white p-4 shadow-soft hover:border-gold ${series !== undefined ? `border-l-4 ${SERIES[series % SERIES.length]}` : ""}`}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">
              {dayLabel(m.meet_date)}
              {m.started_at ? ` · ${meetTime(m)}` : ""}
            </p>
            <p className="mt-0.5 font-bold break-words text-heading">
              {m.secret && <Lock className="mr-1 inline h-3.5 w-3.5 text-muted" />}
              {m.title}
            </p>
            {prev && <p className="mt-0.5 truncate text-[11px] text-muted">↪ lanjutan dari {prev.title}</p>}
          </div>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${m.status === "live" ? "bg-danger text-white" : m.status === "closed" ? "bg-success/10 text-success" : "bg-paper text-muted"}`}>
            {m.status === "live" ? "● " : ""}
            {STATUS_LABEL[m.status]}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted">
          {dur != null && <span className="rounded-full bg-paper px-2 py-0.5">⏱ {durationLabel(dur)}</span>}
          <span className="rounded-full bg-paper px-2 py-0.5">
            👥 {m.people.filter((p) => p.status === "hadir").length} hadir{m.people.some((p) => p.status === "izin") ? `, ${m.people.filter((p) => p.status === "izin").length} izin` : ""}
          </span>
          {m.decisions > 0 && <span className="rounded-full bg-paper px-2 py-0.5">✅ {m.decisions} keputusan</span>}
          {m.comments > 0 && <span className="rounded-full bg-paper px-2 py-0.5">💬 {m.comments}</span>}
          {pending > 0 && <span className="rounded-full bg-gold-soft px-2 py-0.5 font-semibold text-heading">🟡 {pending} usulan</span>}
          {m.edited_at && <span className="rounded-full bg-gold-soft px-2 py-0.5">✏️ diubah</span>}
        </div>
        {prog.total > 0 && (
          <div className="mt-2 flex items-center gap-2 text-[11px]">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
              <span className={`block h-full rounded-full ${prog.pct === 100 ? "bg-success" : "bg-brand"}`} style={{ width: `${prog.pct}%` }} />
            </span>
            <span className={prog.late ? "font-semibold text-danger" : "text-muted"}>
              🚀 {prog.done}/{prog.total} tindak lanjut{prog.late ? ` · ${prog.late} telat` : ""}
            </span>
          </div>
        )}
      </Link>
    );
  };

  return (
    <div className="space-y-5">
      <section className="card p-5 lg:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-heading">📝 Catatan rapat<Info>Siapa hadir, apa yang diputuskan, dan tindak lanjutnya langsung jadi tugas.</Info></h2>
          </div>
          {canWrite && (
            <Link href={`/tim/${ws}/rapat/baru`} className="btn-primary">
              + Mulai rapat
            </Link>
          )}
        </div>
        {hint && <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-xs text-muted">{hint}</p>}
        {done.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-paper p-2.5">
              <p className="text-xl font-bold text-heading">{thisMonth.length}</p>
              <p className="text-[11px] text-muted">rapat bulan ini</p>
            </div>
            <div className="rounded-xl bg-paper p-2.5">
              <p className="text-xl font-bold text-heading">{durs.length ? durationLabel(Math.round(durs.reduce((a, b) => a + b, 0) / durs.length)).replace(" menit", "m").replace(" jam", "j") : "-"}</p>
              <p className="text-[11px] text-muted">rata-rata durasi</p>
            </div>
            <div className="rounded-xl bg-paper p-2.5">
              <p className={`text-xl font-bold ${allActs.late ? "text-danger" : "text-heading"}`}>{allActs.total ? `${allActs.pct}%` : "-"}</p>
              <p className="text-[11px] text-muted">tindak lanjut selesai</p>
            </div>
          </div>
        )}
        {(list.length > 5 || q) && (
          <form className="mt-3 flex gap-2" action={`/tim/${ws}`}>
            <input type="hidden" name="tab" value="rapat" />
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <input name="q" defaultValue={q} placeholder="Cari judul atau isi rapat…" className="input pl-9 text-sm" />
            </div>
            <button className="btn-ghost text-sm">Cari</button>
          </form>
        )}
      </section>

      {list.length === 0 && (
        <section className="rounded-2xl border border-dashed border-gold/60 bg-gold-soft/40 p-5 text-sm text-heading">
          {q ? (
            <>Tidak ada rapat yang cocok dengan &quot;{q}&quot;.</>
          ) : (
            <>
              <b className="block">Belum ada catatan rapat</b>
              <span className="mt-1 block text-muted">Tekan &quot;Mulai rapat&quot;, catat yang dibahas & diputuskan, lalu tutup rapat. Tindak lanjutnya langsung jadi tugas lengkap dengan siapa yang mengerjakan dan tenggatnya, dan ringkasannya terkirim ke peserta.</span>
            </>
          )}
        </section>
      )}

      {upcoming.length > 0 && (
        <section>
          <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">Berlangsung & akan datang</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {upcoming.map((m) => (
              <Card key={m.id} m={m} />
            ))}
          </div>
        </section>
      )}

      {groups.map((g) => (
        <section key={g.month}>
          <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">{monthLabel(`${g.month}-01`)}</p>
          <ol className="relative space-y-3 border-l-2 border-line pl-4">
            {g.items.map((m) => (
              <li key={m.id} className="relative">
                <span className="absolute top-5 -left-[1.42rem] h-3 w-3 rounded-full border-2 border-white bg-brand" />
                <Card m={m} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      {roots.size > 0 && <p className="text-[11px] text-muted">Garis warna yang sama = rapat yang saling menyambung (rapat lanjutan).</p>}
    </div>
  );
}
