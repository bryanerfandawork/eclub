import Link from "next/link";
import { groupItems, headText } from "@/lib/checklist";
import { notFound } from "next/navigation";
import { ArrowLeft, Pause, Play, Trash2 } from "lucide-react";
import { deleteRepeat, toggleRepeat } from "@/app/actions/team";
import { PendingButton } from "@/components/pending-button";
import { RepeatRuleForm } from "@/components/team/repeat";
import { RunDots, runInfo } from "@/components/team/repeat-card";
import { accPerTask, canManage, getTemplates, getWorkspace, levelName, personName } from "@/lib/team";
import { nextDue, repeatStats, ruleLabel, type RepeatRun } from "@/lib/repeat";
import { createClient } from "@/lib/supabase/server";
import { tanggalPendek, todayJakarta } from "@/lib/format";

export const metadata = { title: "Tugas rutin" };

export default async function RepeatPage({ params }: { params: Promise<{ id: string; rid: string }> }) {
  const { id, rid } = await params;
  const data = await getWorkspace(id);
  const rule = data?.repeats?.find((r) => r.id === rid);
  if (!data || !rule) notFound();
  const { ws, people, role, me, sections } = data;
  const today = todayJakarta();
  const manage = canManage(role) && !ws.archived;
  const owner = role === "owner";
  const supabase = await createClient();
  const { data: rows } = await supabase.from("ws_tasks").select("*").eq("repeat_id", rid).order("repeat_date", { ascending: false }).limit(120);
  const runs = ((rows ?? []) as RepeatRun[]).filter((r) => r.repeat_date);
  const lateReady = (rows ?? []).some((r) => "late_state" in r);
  const st = repeatStats(runs, today);
  const rate = st.total ? Math.round((st.done / st.total) * 100) : 0;
  const next = rule.active ? nextDue(rule, today) : null;
  const nameOf = (uid: string | null) => (uid ? personName(people.find((p) => p.user_id === uid)) : "Belum ditentukan");
  const tpls = manage ? ((await getTemplates(id, "checklist")) ?? []).map((x) => ({ id: x.id, name: x.name, items: x.data.items ?? [] })) : [];
  const L = levelName(ws);
  const accTask = manage ? await accPerTask(ws, role) : false;

  return (
    <>
      <Link href={`/tim/${id}?tab=tugas#rutin`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> {ws.name}
      </Link>
      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
          <section className="card p-5 lg:p-6">
            <p className="eyebrow">🔁 Tugas rutin · {rule.active ? ruleLabel(rule) : "⏸ Dijeda"}</p>
            <h1 className="mt-1 text-xl font-bold text-heading lg:text-2xl">{rule.title}</h1>
            {rule.description && <p className="mt-2 text-[15px] whitespace-pre-line text-ink">{rule.description}</p>}
            <p className="mt-2 text-sm text-muted">
              👤 {nameOf(rule.assignee_id)}
              {rule.helpers.length > 0 && ` bersama ${rule.helpers.map(nameOf).join(", ")}`}
              {next ? ` · berikutnya ${next === today ? "hari ini" : tanggalPendek(next)}` : ""}
              {rule.end_date ? ` · berhenti ${tanggalPendek(rule.end_date)}` : ""}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-gold-soft p-3">
                <p className="text-2xl font-bold text-heading">🔥 {st.streak}</p>
                <p className="text-[11px] text-muted">berturut-turut</p>
              </div>
              <div className="rounded-2xl bg-paper p-3">
                <p className="text-2xl font-bold text-heading">{st.total ? `${st.done}/${st.total}` : "–"}</p>
                <p className="text-[11px] text-muted">{st.total ? `jadwal selesai (${rate}%)` : "belum ada riwayat"}</p>
              </div>
              <div className="rounded-2xl bg-paper p-3">
                <p className="text-2xl font-bold text-heading">🏆 {st.best}</p>
                <p className="text-[11px] text-muted">rekor terpanjang</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">
              {st.streak >= 3 ? "Mantap, ritmenya terjaga. Jangan putus rantainya ya." : st.total ? "Setiap jadwal yang diselesaikan menambah rantai 🔥. Yang terlewat memutus rantai." : "Riwayat muncul setelah jadwal pertama."}
            </p>
            {lateReady && st.total > 0 && (
              <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-success/10 px-2.5 py-1 font-semibold text-success">✓ Tepat waktu {st.ontime}</span>
                <span className="rounded-full bg-gold-soft px-2.5 py-1 font-semibold text-heading">⏰ Terlambat {st.late}</span>
                <span className="rounded-full bg-danger/10 px-2.5 py-1 font-semibold text-danger">✗ Terlewat {st.missed}</span>
              </p>
            )}
          </section>

          <section className="card p-5 lg:p-6">
            <h2 className="font-bold text-heading">Riwayat</h2>
            <p className="mt-0.5 text-xs text-muted">Hijau = tepat waktu · kuning = selesai terlambat · merah = terlewat · putih = belum. Angka = tanggal.</p>
            {runs.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada. Tugas pertama muncul {next ? (next === today ? "hari ini" : tanggalPendek(next)) : "saat jadwal berikutnya"}.</p>
            ) : (
              <>
                <div className="mt-3">
                  <RunDots runs={[...runs].slice(0, 42).reverse()} today={today} size="lg" />
                </div>
                <ul className="mt-4 divide-y divide-line text-sm">
                  {runs.slice(0, 14).map((r) => (
                    <li key={r.id}>
                      <Link href={`/tim/${id}/tugas/${r.id}`} className="flex items-center justify-between py-2 hover:text-brand">
                        <span>{tanggalPendek(r.repeat_date)}</span>
                        <span className={r.status === "done" ? "font-semibold text-success" : r.status === "open" && r.repeat_date >= today ? "text-muted" : "text-danger"}>
                          {(() => {
                            const l = runInfo(r, today).label;
                            return l.charAt(0).toUpperCase() + l.slice(1);
                          })()}{" "}
                          ›
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:col-span-2">
          {manage ? (
            <>
              <section className="card p-5">
                <h2 className="mb-3 font-bold text-heading">Atur tugas rutin</h2>
                <RepeatRuleForm
                  ws={id}
                  rule={rule}
                  people={people.filter((p) => p.status === "active").map((p) => ({ id: p.user_id, u: p.username, name: p.user_id === me ? `${personName(p)} (saya)` : personName(p) }))}
                  sections={sections?.map((x) => ({ id: x.id, name: x.name })) ?? null}
                  level={L}
                  templates={tpls}
                  acc={accTask}
                  late={"late_days" in ws ? { value: rule.late_days ?? null, wsDays: ws.late_days ?? 1 } : undefined}
                />
              </section>
              <div className="flex flex-wrap items-center gap-4">
                <form action={toggleRepeat}>
                  <input type="hidden" name="ws" value={id} />
                  <input type="hidden" name="id" value={rule.id} />
                  <input type="hidden" name="on" value={rule.active ? "0" : "1"} />
                  <PendingButton className="btn-ghost text-sm">
                    {rule.active ? (
                      <>
                        <Pause className="h-4 w-4" /> Jeda dulu
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" /> Lanjutkan lagi
                      </>
                    )}
                  </PendingButton>
                </form>
                {owner && (
                  <form action={deleteRepeat} data-confirm="Yakin hapus tugas rutin ini? Tugas yang sudah dibuat tetap ada.">
                    <input type="hidden" name="ws" value={id} />
                    <input type="hidden" name="id" value={rule.id} />
                    <PendingButton className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-danger">
                      <Trash2 className="h-4 w-4" /> Hapus aturan
                    </PendingButton>
                  </form>
                )}
              </div>
              <p className="text-xs text-muted">
                Jeda = tugas berhenti muncul, riwayat tetap. {owner ? "Hapus = aturan hilang, tugas yang sudah dibuat tetap ada sebagai tugas biasa." : "Menghapus aturan hanya bisa oleh pemilik."}
              </p>
            </>
          ) : (
            <section className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">
              Tugas ini muncul sendiri di halaman Hari ini sesuai jadwal. Centang selesai tiap kali supaya rantai 🔥 tidak putus. Jadwal diatur oleh pemilik atau Pengelola.
            </section>
          )}
          {rule.items.length > 0 && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Checklist tiap kali</h2>
              {groupItems(rule.items.map((title) => ({ title }))).map((g, k) => (
                <div key={k} className="mt-2">
                  {g.head && <p className="text-xs font-bold tracking-wide text-brand uppercase">{headText(g.head.title)}</p>}
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
                    {g.items.map((x, i) => (
                      <li key={i}>{x.title}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
