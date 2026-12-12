import Link from "next/link";
import type { ChildMeetStats } from "@/lib/meeting-shared";
import { Network } from "lucide-react";
import { decideLink, removeLink } from "@/app/actions/team-induk";
import { PendingButton } from "@/components/pending-button";
import { ProgressBar } from "@/components/ui";
import { rupiah, tanggalPendek } from "@/lib/format";
import { childPct, type Children, type ParentInfo } from "@/lib/team-induk";
import type { Goal } from "@/lib/team";
import { GoalSplitForm, ParentLinkForm } from "./induk-forms";
import { TeamAiCard } from "./induk-ai";
import { needsHelp } from "@/lib/team-summary";

const fmtGoal = (n: number, unit: string | null) => (/^rp$/i.test(unit ?? "") ? rupiah(n) : `${n.toLocaleString("id-ID")}${unit ? ` ${unit}` : ""}`);

/** Kalimat kecil di bawah judul aktivitas anak: "Melapor ke …". */
export function ParentBadge({ info }: { info: ParentInfo | null | undefined }) {
  if (!info || info.status !== "active") return null;
  return (
    <p className="mt-2 mr-2 inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-heading">
      <Network className="h-3.5 w-3.5 text-brand" /> Melapor ke {info.icon ?? "📁"} {info.name}
    </p>
  );
}

/** Tab Pengaturan aktivitas anak: "Laporkan ke aktivitas induk". */
export function ParentCard({ ws, info, choices, plus }: { ws: string; info: ParentInfo | null; choices: { id: string; name: string }[]; plus: boolean }) {
  return (
    <section className="card h-fit p-5">
      <h2 className="flex items-center gap-2 font-bold text-heading">
        <Network className="h-5 w-5 text-brand" /> Aktivitas induk
      </h2>
      {info ? (
        <>
          <p className="mt-1 text-sm text-muted">
            {info.status === "active" ? "Aktivitas ini melapor ke" : "Menunggu persetujuan"} <b className="text-heading">{info.icon ?? "📁"} {info.name}</b>.
          </p>
          <p className="mt-1 text-xs text-muted">
            {info.status === "active"
              ? "Pimpinan di sana melihat progres, tugas terlambat, dan target tim ini (baca saja). Tugas tetap dikerjakan di sini."
              : `Dikirim ${tanggalPendek(info.created_at.slice(0, 10))}. Pemilik aktivitas induk akan mendapat notifikasi.`}
          </p>
          <form action={removeLink} className="mt-3" data-confirm={info.status === "active" ? "Yakin lepas dari aktivitas induk?" : "Batalkan permintaan ini?"} data-confirm-ok={info.status === "active" ? "Ya, lepas" : "Ya, batalkan"}>
            <input type="hidden" name="child" value={ws} />
            <PendingButton className="btn-ghost text-sm">{info.status === "active" ? "Lepas dari aktivitas induk" : "Batalkan permintaan"}</PendingButton>
          </form>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Aktivitas ini bagian dari organisasi yang lebih besar? Laporkan ke aktivitas pimpinan supaya progresnya terlihat langsung, tanpa laporan manual.</p>
          {plus ? <ParentLinkForm ws={ws} choices={choices} /> : <p className="mt-3 rounded-xl bg-gold-soft px-3 py-2 text-xs text-heading">Fitur ini butuh EClub Plus. <Link href="/paket" className="font-semibold text-brand">Lihat paket ›</Link></p>}
        </>
      )}
    </section>
  );
}

/** Tab "Tim di bawah" di aktivitas induk. */
const tglPendek = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

export function ChildrenPanel({ ws, data, owner, goals, inviteUrl, pro, meet }: { ws: string; data: Children; owner: boolean; goals: Goal[]; inviteUrl: string; pro: boolean; /** Ringkasan catatan rapat tiap tim (SQL 072). */ meet?: ChildMeetStats[] | null }) {
  const meetOf = (id: string) => meet?.find((x) => x.child_id === id);
  const pending = data.children.filter((c) => c.status === "pending");
  const active = data.children.filter((c) => c.status === "active" && !c.archived);
  const sum = active.reduce((a, c) => ({ total: a.total + (c.stats?.total ?? 0), done: a.done + (c.stats?.done ?? 0), late: a.late + (c.stats?.late ?? 0), week: a.week + (c.stats?.done_week ?? 0) }), { total: 0, done: 0, late: 0, week: 0 });
  // Tim yang paling perlu dibantu: terlambat terbanyak.
  const help = needsHelp(active);
  const activeGoals = goals.filter((g) => g.status === "active");
  return (
    <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
      <div className="space-y-5 lg:col-span-3">
        {pending.length > 0 && (
          <section className="rounded-2xl border border-gold/60 bg-gold-soft p-4">
            <p className="text-sm font-bold text-heading">🤝 {pending.length} tim ingin melapor ke aktivitas ini</p>
            <ul className="mt-2 divide-y divide-gold/30 text-sm">
              {pending.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-0 flex-1">
                    <b className="text-heading">
                      {c.icon ?? "📁"} {c.name}
                    </b>
                    <span className="block text-xs text-muted">
                      Pemilik {c.owner} · {c.members} anggota
                    </span>
                  </span>
                  {owner ? (
                    <>
                      <form action={decideLink}>
                        <input type="hidden" name="ws" value={ws} />
                        <input type="hidden" name="child" value={c.id} />
                        <input type="hidden" name="ok" value="1" />
                        <PendingButton className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white">Setujui</PendingButton>
                      </form>
                      <form action={decideLink}>
                        <input type="hidden" name="ws" value={ws} />
                        <input type="hidden" name="child" value={c.id} />
                        <input type="hidden" name="ok" value="0" />
                        <PendingButton className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-heading">Tolak</PendingButton>
                      </form>
                    </>
                  ) : (
                    <span className="text-xs text-muted">Menunggu pemilik</span>
                  )}
                </li>
              ))}
            </ul>
            {owner && !data.allowed && <p className="mt-2 text-xs text-heading">Menyetujui butuh EClub Plus. <Link href="/paket" className="font-semibold text-brand">Lihat paket ›</Link></p>}
          </section>
        )}

        {!data.allowed && active.length > 0 && (
          <p className="rounded-2xl bg-gold-soft p-4 text-sm text-heading">
            Ringkasan tim di bawah butuh EClub Plus pemilik aktivitas ini. <Link href="/paket" className="font-semibold text-brand">Lihat paket ›</Link>
          </p>
        )}

        {data.allowed && active.length > 0 && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { k: "Progres semua tim", v: `${sum.total ? Math.round((sum.done / sum.total) * 100) : 0}%`, tone: "text-heading" },
              { k: "Selesai minggu ini", v: sum.week, tone: "text-success" },
              { k: "Tugas terlambat", v: sum.late, tone: sum.late ? "text-danger" : "text-heading" },
              { k: "Tim aktif", v: active.length, tone: "text-heading" },
            ].map((s) => (
              <div key={s.k} className="rounded-2xl bg-white p-3 shadow-soft">
                <p className={`text-xl font-bold ${s.tone}`}>{s.v}</p>
                <p className="text-[11px] text-muted">{s.k}</p>
              </div>
            ))}
          </section>
        )}

        {data.allowed && help && (
          <p className="rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-heading">
            🚩 Paling perlu dibantu: <b>{help.name}</b> ({help.stats?.late} tugas terlambat). <Link href={`/tim/${ws}/bawah/${help.id}`} className="font-semibold text-brand">Lihat tugasnya ›</Link>
          </p>
        )}

        {data.allowed && (
          <section className="grid gap-3 sm:grid-cols-2">
            {active.map((c) => {
              const s = c.stats;
              const pct = childPct(s);
              return (
                <Link key={c.id} href={`/tim/${ws}/bawah/${c.id}`} className={`block rounded-2xl border bg-white p-4 shadow-soft transition hover:border-gold ${s?.late ? "border-danger/40" : "border-line"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <b className="min-w-0 text-sm text-heading">
                      {c.icon ?? "📁"} {c.name}
                    </b>
                    <span className="shrink-0 text-lg font-bold text-heading">{pct}%</span>
                  </div>
                  <p className="mb-2 text-[11px] text-muted">
                    {c.members} anggota · pemilik {c.owner}
                  </p>
                  <ProgressBar value={pct} tone="brand" />
                  <div className="mt-3 grid grid-cols-3 gap-1 text-center text-[11px]">
                    <span className={`rounded-lg py-1.5 ${s?.late ? "bg-danger/10 font-bold text-danger" : "bg-paper text-muted"}`}>
                      <b className="block text-sm">{s?.late ?? 0}</b>terlambat
                    </span>
                    <span className="rounded-lg bg-success/10 py-1.5 text-success">
                      <b className="block text-sm">{s?.done_week ?? 0}</b>selesai minggu ini
                    </span>
                    <span className="rounded-lg bg-paper py-1.5 text-muted">
                      <b className="block text-sm text-heading">{s?.open ?? 0}</b>berjalan
                    </span>
                  </div>
                  {s?.busiest && (
                    <p className="mt-2 truncate text-[11px] text-muted">
                      🔥 Paling sibuk: <b className="text-heading">{s.busiest.name}</b> ({s.busiest.open} tugas)
                    </p>
                  )}
                  {meet && (() => {
                    const mt = meetOf(c.id);
                    if (!mt || !mt.month) return <p className="mt-1 text-[11px] text-muted">📝 Belum ada catatan rapat 30 hari terakhir</p>;
                    return (
                      <p className="mt-1 truncate text-[11px] text-muted">
                        📝 <b className="text-heading">{mt.week}</b> rapat minggu ini · tindak lanjut {mt.actions ? `${mt.actions_done}/${mt.actions} selesai` : "-"}
                        {mt.last ? ` · terakhir ${tglPendek(mt.last.date)}` : ""}
                      </p>
                    );
                  })()}
                </Link>
              );
            })}
          </section>
        )}

        {data.children.length === 0 && (
          <section className="card p-5 text-sm">
            <h2 className="font-bold text-heading">Pantau semua tim dari satu tempat</h2>
            <p className="mt-1 text-muted">Punya beberapa tim, divisi, atau cabang? Jadikan aktivitas ini induknya. Anda langsung melihat progres, tugas terlambat, dan target setiap tim tanpa menunggu laporan.</p>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-muted">
              <li>Pemilik tim membuka aktivitas timnya → Pengaturan → <b className="text-heading">Laporkan ke aktivitas induk</b>.</li>
              <li>Ia memilih aktivitas ini (bila ikut di sini), atau menempel tautan undangan di bawah.</li>
              <li>Anda menekan Setujui. Selesai.</li>
            </ol>
            <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-xs break-all text-heading">{inviteUrl}</p>
            <p className="mt-1 text-[11px] text-muted">Tautan yang sama dengan undangan anggota. Dipakai di form &quot;Laporkan ke aktivitas induk&quot;, orangnya tidak ikut menjadi anggota di sini.</p>
          </section>
        )}
      </div>

      <aside className="space-y-5 lg:col-span-2">
        {data.allowed && active.length > 0 && <TeamAiCard ws={ws} pro={pro} />}
        {data.allowed && active.length > 0 && meet && (
          <section className="card p-5">
            <h2 className="font-bold text-heading">📝 Rapat tim (30 hari)</h2>
            <p className="mt-0.5 text-xs text-muted">Seberapa rutin tiap tim rapat, berapa keputusan, dan apakah tindak lanjutnya dikerjakan. Rapat rahasia hanya dihitung jumlahnya.</p>
            <ul className="mt-3 divide-y divide-line text-sm">
              {active.map((c) => {
                const mt = meetOf(c.id);
                const pct = mt?.actions ? Math.round((mt.actions_done / mt.actions) * 100) : null;
                return (
                  <li key={c.id} className="py-2">
                    <Link href={`/tim/${ws}/bawah/${c.id}#rapat`} className="flex items-center gap-2 hover:text-brand">
                      <span className="min-w-0 flex-1 truncate font-semibold text-heading">
                        {c.icon ?? "📁"} {c.name}
                      </span>
                      <span className={`shrink-0 text-xs ${!mt?.month ? "font-semibold text-danger" : "text-muted"}`}>{mt?.month ? `${mt.month} rapat · ${mt.decisions} keputusan` : "belum rapat"}</span>
                    </Link>
                    {pct !== null && (
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                          <span className={`block h-full rounded-full ${pct >= 80 ? "bg-success" : pct >= 50 ? "bg-gold" : "bg-danger"}`} style={{ width: `${pct}%` }} />
                        </span>
                        tindak lanjut {pct}%
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {data.allowed && active.length > 0 && (
          <section className="card p-5">
            <h2 className="font-bold text-heading">🎯 Target turun ke tim</h2>
            <p className="mt-0.5 text-xs text-muted">Pecah target besar ke tiap tim. Capaian tim otomatis dijumlah ke target di sini.</p>
            <ul className="mt-3 space-y-4">
              {activeGoals.map((g) => {
                const parts = data.goals.filter((x) => x.parent_goal_id === g.id);
                return (
                  <li key={g.id}>
                    <b className="text-sm text-heading">{g.title}</b>
                    {g.target_value ? (
                      <p className="text-xs text-muted">
                        {fmtGoal(g.current_value, g.unit)} dari {fmtGoal(g.target_value, g.unit)}
                      </p>
                    ) : null}
                    {parts.length ? (
                      <ul className="mt-1.5 space-y-1.5">
                        {parts.map((p) => {
                          const team = data.children.find((c) => c.id === p.workspace_id);
                          const pct = p.target_value ? Math.min(100, Math.round((p.current_value / p.target_value) * 100)) : 0;
                          return (
                            <li key={p.id} className="rounded-xl bg-paper px-3 py-2 text-xs">
                              <span className="flex justify-between gap-2">
                                <span className="min-w-0 truncate text-heading">
                                  {team?.icon ?? "📁"} {team?.name ?? "Tim"}
                                </span>
                                <b className="shrink-0 text-heading">{p.status === "achieved" ? "🏆" : p.target_value ? `${pct}%` : ""}</b>
                              </span>
                              {p.target_value ? (
                                <span className="text-muted">
                                  {fmtGoal(p.current_value, p.unit)} / {fmtGoal(p.target_value, p.unit)}
                                </span>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted">Belum dibagi ke tim.</p>
                    )}
                  </li>
                );
              })}
              {activeGoals.length === 0 && (
                <li className="text-sm text-muted">
                  Belum ada target. Buat dulu di <Link href={`/tim/${ws}?tab=progres`} className="font-semibold text-brand">tab Progres</Link>.
                </li>
              )}
            </ul>
            {activeGoals.length > 0 && (
              <div className="mt-4">
                <GoalSplitForm ws={ws} goals={activeGoals.map((g) => ({ id: g.id, name: g.title, unit: g.unit, numeric: g.target_value !== null }))} teams={active.map((c) => ({ id: c.id, name: `${c.icon ?? "📁"} ${c.name}` }))} />
              </div>
            )}
          </section>
        )}
        {active.length > 0 && (
          <section className="card p-5 text-xs text-muted">
            <p>📬 Setiap Senin pagi Anda mendapat ringkasan semua tim lewat notifikasi{pro ? " dan WhatsApp, lengkap dengan saran AI" : ""}.</p>
            {owner && (
              <details className="mt-2">
                <summary className="cursor-pointer font-semibold text-heading">Lepas tim dari aktivitas ini</summary>
                <ul className="mt-2 space-y-1.5">
                  {active.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-heading">{c.name}</span>
                      <form action={removeLink} data-confirm={`Yakin lepas tim ${c.name} dari aktivitas ini?`} data-confirm-ok="Ya, lepas">
                        <input type="hidden" name="ws" value={ws} />
                        <input type="hidden" name="child" value={c.id} />
                        <PendingButton className="rounded-lg px-2 py-1 text-xs text-muted hover:text-danger">Lepas</PendingButton>
                      </form>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}
