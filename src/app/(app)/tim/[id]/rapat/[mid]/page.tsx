import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, Lock, MapPin, Pencil, Trash2, Users } from "lucide-react";
import { PendingButton } from "@/components/pending-button";
import { ProgressBar } from "@/components/ui";
import { closeMeeting, deleteMeetComment, deleteMeeting, meetingToAgenda, setMeetPerson, startMeeting } from "@/app/actions/meeting";
import { AddPeopleForm, MeetCommentForm, MeetingInfoForm, MeetingTimer, NotesForm } from "@/components/meeting/forms";
import { ProposalSheet } from "@/components/meeting/proposal-sheet";
import { FIELD_LABEL, KIND_META, PERSON_LABEL, STATE_META, STATUS_LABEL, actionProgress, durationLabel, durationMin, getMeeting, lines, meetTime, meetingChoices, revText, timeOf, wordDiff, type ActionView } from "@/lib/meeting";
import { canManage, levelName, personName } from "@/lib/team";
import { getAgendaAllowance } from "@/lib/agenda";
import { aiConfigured, creditCost } from "@/lib/ai";
import { getLimit, getSettings } from "@/lib/plans";
import { tanggalPanjang, tanggalPendek, todayJakarta } from "@/lib/format";

export const metadata = { title: "Catatan rapat" };

const when = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function MeetingPage({ params, searchParams }: { params: Promise<{ id: string; mid: string }>; searchParams: Promise<{ usulan?: string; mulai?: string; baru?: string }> }) {
  const [{ id, mid }, sp] = await Promise.all([params, searchParams]);
  const d = await getMeeting(id, mid);
  if (!d) notFound();
  const { ws, people, role, me, meeting: m, attendees, comments, revisions, actions, chain, next, last, lastActions, canEdit, tasks, sections, goals } = d;
  const today = todayJakarta();
  const L = levelName(ws);
  const manage = canManage(role);
  const nameOf = (uid: string | null | undefined) => (uid ? personName(people.find((p) => p.user_id === uid)) : "Anggota");
  const closed = m.status === "closed";
  const live = m.status === "live";
  const dur = durationMin(m);
  const isUrl = !!m.place && /^https?:\/\//i.test(m.place);
  const shown = actions.filter((a) => a.status !== "dropped");
  const pending = shown.filter((a) => a.status === "proposed");
  const made = shown.filter((a) => a.status === "done");
  const prog = actionProgress(made);
  const lastShown = lastActions.filter((a) => a.status === "done");
  const lastProg = actionProgress(lastShown);
  const active = people.filter((p) => p.status === "active");
  const mentions = active.filter((p) => p.user_id !== me).map((p) => ({ id: p.user_id, u: p.username, name: personName(p) }));
  const inMeet = new Set(attendees.map((a) => a.user_id).filter(Boolean));
  const changed = [...new Set(revisions.flatMap((r) => Object.keys(r.changes)))];
  const [agAllow, settings, aiLimit, prevs] = await Promise.all([getAgendaAllowance(), getSettings(), getLimit("ai_rapat"), canEdit ? meetingChoices(id) : Promise.resolve([])]);
  const ai = { on: aiConfigured(), pro: aiLimit !== 0, cost: creditCost("ai_rapat", settings) };
  const canDelete = m.created_by === me || role === "owner";
  const sheet = {
    ws: id,
    mid,
    me,
    today,
    level: L,
    people: active.map((p) => ({ id: p.user_id, name: p.user_id === me ? `${personName(p)} (saya)` : personName(p), u: p.username })),
    attendees: attendees.map((a) => a.user_id).filter((x): x is string => !!x),
    sections: (sections ?? []).map((s) => ({ id: s.id, name: s.name })),
    tasks: tasks.filter((t) => !t.archived && (t.status === "open" || t.status === "review")).map((t) => ({ id: t.id, title: t.title, name: `${t.title} · ${nameOf(t.assignee_id)}` })),
    goals: goals.filter((g) => g.status === "active").map((g) => ({ id: g.id, name: g.title })),
    approval: ws.approval === "some",
    manage,
    followup: m.followup ?? "",
    ai,
  };
  const prevOpts = prevs.filter((p) => p.id !== mid).map((p) => ({ id: p.id, label: `${tanggalPendek(p.meet_date)} · ${p.title}` }));

  return (
    <div className="space-y-5">
      <Link href={`/tim/${id}?tab=rapat`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Rapat {ws.name}
      </Link>

      {sp.baru === "1" && <p className="rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">📝 Rapat tersimpan. Saat rapat dimulai, tekan &quot;Mulai rapat&quot; supaya durasinya tercatat otomatis.</p>}

      <section className="card p-5 lg:p-6">
        <p className="eyebrow flex flex-wrap items-center gap-2">
          <span>📝 Catatan rapat</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] normal-case ${live ? "bg-danger text-white" : closed ? "bg-success/10 text-success" : "bg-paper text-muted"}`}>
            {live ? "● " : ""}
            {STATUS_LABEL[m.status]}
          </span>
          {m.secret && (
            <span className="inline-flex items-center gap-1 rounded-full bg-heading px-2 py-0.5 text-[11px] text-white normal-case">
              <Lock className="h-3 w-3" /> Rahasia
            </span>
          )}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-heading lg:text-3xl">{m.title}</h1>
        <ul className="mt-3 grid gap-1.5 text-sm text-ink sm:grid-cols-2">
          <li className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            {tanggalPanjang(m.meet_date)}
          </li>
          {(m.started_at || dur != null) && (
            <li className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span>
                {meetTime(m)}
                {dur != null && <b className="ml-1">· {durationLabel(dur)}</b>}
              </span>
            </li>
          )}
          {m.place && (
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              {isUrl ? (
                <a href={m.place} target="_blank" rel="noopener noreferrer" className="font-semibold break-all text-brand underline">
                  {m.place}
                </a>
              ) : (
                m.place
              )}
            </li>
          )}
          <li className="flex items-start gap-2">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            {attendees.filter((a) => a.status === "hadir").length} hadir
            {attendees.some((a) => a.status === "izin") ? ` · ${attendees.filter((a) => a.status === "izin").length} izin` : ""} · dicatat {nameOf(m.created_by)}
          </li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {m.agenda_id && (
            <Link href={`/tim/acara/${m.agenda_id}`} className="rounded-full bg-paper px-3 py-1 font-semibold text-heading hover:bg-gold-soft">
              🗓️ Lihat di Acara ›
            </Link>
          )}
          {m.edited_at && m.edited_by && (
            <a href="#riwayat" className="rounded-full bg-gold-soft px-3 py-1 font-semibold text-heading">
              ✏️ Diubah {nameOf(m.edited_by)} · {when(m.edited_at)}
            </a>
          )}
        </div>

        {canEdit && live && m.started_at && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4">
            <span className="text-xs font-semibold text-danger">● Rapat berjalan</span>
            <MeetingTimer since={m.started_at} />
            <form action={closeMeeting} className="ml-auto" data-confirm="Tutup rapat sekarang? Jam selesai tercatat, ringkasan dikirim ke peserta, lalu Anda bisa menyusun action plan." data-confirm-ok="Ya, tutup rapat">
              <input type="hidden" name="ws" value={id} />
              <input type="hidden" name="id" value={mid} />
              <PendingButton className="btn-primary">⏹️ Selesai & tutup rapat</PendingButton>
            </form>
          </div>
        )}
        {canEdit && m.status === "draft" && (
          <div className="mt-4 flex flex-wrap gap-2">
            <form action={startMeeting}>
              <input type="hidden" name="ws" value={id} />
              <input type="hidden" name="id" value={mid} />
              <PendingButton className="btn-primary">⏱️ Mulai rapat sekarang</PendingButton>
            </form>
            <form action={closeMeeting} data-confirm="Tandai rapat ini sudah selesai? Ringkasan dikirim ke peserta." data-confirm-ok="Ya, sudah selesai">
              <input type="hidden" name="ws" value={id} />
              <input type="hidden" name="id" value={mid} />
              <PendingButton className="btn-ghost">✓ Rapat sudah selesai</PendingButton>
            </form>
            {!m.agenda_id && agAllow.left !== 0 && (
              <form action={meetingToAgenda}>
                <input type="hidden" name="ws" value={id} />
                <input type="hidden" name="id" value={mid} />
                <PendingButton className="btn-ghost">🗓️ Jadikan acara + undang peserta</PendingButton>
              </form>
            )}
          </div>
        )}
        {closed && (
          <div className="mt-4 flex flex-wrap gap-2">
            {canEdit && <ProposalSheet {...sheet} open={sp.usulan === "1"} label={made.length ? "＋ Tambah action plan" : "🚀 Susun action plan"} />}
            <Link href={`/tim/${id}/rapat/baru?dari=${mid}`} className="btn-ghost">
              ↪ Buat rapat lanjutan
            </Link>
          </div>
        )}
      </section>

      {(chain.length > 0 || next.length > 0) && (
        <section className="card p-4">
          <p className="text-xs font-bold tracking-wide text-muted uppercase">Rangkaian rapat</p>
          <ol className="mt-2 flex items-stretch gap-1.5 overflow-x-auto pb-1 text-xs">
            {[...chain.map((c) => ({ ...c, me: false })), { id: m.id, title: m.title, meet_date: m.meet_date, status: m.status, me: true }, ...next.map((c) => ({ ...c, me: false }))].map((c, i, a) => (
              <li key={c.id} className="flex shrink-0 items-center gap-1.5">
                <Link href={`/tim/${id}/rapat/${c.id}`} className={`block max-w-[11rem] rounded-xl px-3 py-2 ${c.me ? "bg-brand text-white" : "bg-paper text-heading hover:bg-gold-soft"}`}>
                  <span className={`block ${c.me ? "text-white/80" : "text-muted"}`}>{tanggalPendek(c.meet_date)}</span>
                  <b className="block truncate">{c.title}</b>
                </Link>
                {i < a.length - 1 && <span className="text-muted">→</span>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {last && lastShown.length > 0 && (
        <section className="card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-heading">↩ Tindak lanjut rapat lalu</h2>
            <Link href={`/tim/${id}/rapat/${last.id}`} className="shrink-0 text-xs font-semibold text-brand">
              {tanggalPendek(last.meet_date)} · {last.title.slice(0, 28)} ›
            </Link>
          </div>
          {lastProg.total > 0 && (
            <div className="mt-2">
              <ProgressBar value={lastProg.pct} tone="brand" />
              <p className="mt-1 text-xs text-muted">
                {lastProg.done} dari {lastProg.total} tugas selesai{lastProg.late ? ` · ${lastProg.late} terlambat` : ""}. {lastProg.total - lastProg.done > 0 ? "Bahas yang belum selesai di rapat ini." : "Semua beres 👏"}
              </p>
            </div>
          )}
          <ActionList ws={id} list={lastShown} nameOf={nameOf} />
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <section className="card p-5 lg:col-span-3 lg:p-6">
          {changed.length > 0 && (
            <p className="mb-3 rounded-xl bg-gold-soft/70 px-3 py-2 text-xs text-heading">
              ✏️ Diubah setelah rapat ditutup: <b>{changed.map((k) => FIELD_LABEL[k] ?? k).join(", ")}</b>.{" "}
              <a href="#riwayat" className="font-semibold text-brand">
                Lihat bagian yang diubah ›
              </a>
            </p>
          )}
          {canEdit ? (
            <NotesForm ws={id} id={mid} closed={closed} mentions={mentions} v={{ agenda: m.agenda ?? "", discussed: m.discussed ?? "", decided: m.decided ?? "", followup: m.followup ?? "" }} />
          ) : (
            <div className="space-y-5">
              {(
                [
                  ["agenda", "📋 Agenda", m.agenda],
                  ["discussed", "💬 Dibahas", m.discussed],
                  ["decided", "✅ Diputuskan", m.decided],
                  ["followup", "🚀 Tindak lanjut", m.followup],
                ] as const
              ).map(([k, label, v]) => (
                <div key={k}>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-heading">
                    {label}
                    {changed.includes(k) && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-semibold">✏️ diubah</span>}
                  </h2>
                  {k === "decided" && v ? (
                    <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-ink">
                      {lines(v).map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{v || <span className="text-muted">-</span>}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <h2 className="font-bold text-heading">Peserta ({attendees.length})</h2>
            <ul className="mt-2 divide-y divide-line text-sm">
              {attendees.map((a) => (
                <li key={a.id} className="flex items-center gap-2 py-2">
                  <span className="min-w-0 flex-1 truncate">
                    <b className="text-heading">{a.user_id ? nameOf(a.user_id) : a.guest_name}</b>
                    {!a.user_id && <span className="ml-1 text-xs text-muted">(tamu)</span>}
                  </span>
                  {canEdit ? (
                    <span className="flex shrink-0 gap-1">
                      {(["hadir", "izin", "absen"] as const).map((s) => (
                        <form key={s} action={setMeetPerson}>
                          <input type="hidden" name="ws" value={id} />
                          <input type="hidden" name="id" value={mid} />
                          <input type="hidden" name="pid" value={a.id} />
                          <input type="hidden" name="status" value={s} />
                          <PendingButton className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${a.status === s ? (s === "hadir" ? "bg-success text-white" : s === "izin" ? "bg-gold text-heading" : "bg-danger text-white") : "border border-line text-muted"}`}>{PERSON_LABEL[s]}</PendingButton>
                        </form>
                      ))}
                      <form action={setMeetPerson} data-confirm="Hapus orang ini dari daftar peserta?" data-confirm-ok="Ya, hapus">
                        <input type="hidden" name="ws" value={id} />
                        <input type="hidden" name="id" value={mid} />
                        <input type="hidden" name="pid" value={a.id} />
                        <input type="hidden" name="status" value="hapus" />
                        <PendingButton className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:text-danger" title="Hapus">
                          <Trash2 className="h-3.5 w-3.5" />
                        </PendingButton>
                      </form>
                    </span>
                  ) : (
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${a.status === "hadir" ? "bg-success/10 text-success" : a.status === "izin" ? "bg-gold-soft text-heading" : "bg-danger/10 text-danger"}`}>{PERSON_LABEL[a.status]}</span>
                  )}
                </li>
              ))}
            </ul>
            {canEdit && (
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-brand">+ Tambah peserta</summary>
                <div className="mt-2">
                  <AddPeopleForm ws={id} id={mid} people={active.filter((p) => !inMeet.has(p.user_id)).map((p) => ({ id: p.user_id, name: personName(p) }))} />
                </div>
              </details>
            )}
          </section>

          <section id="hasil" className="card scroll-mt-24 p-5">
            <h2 className="font-bold text-heading">🚀 Hasil rapat</h2>
            {made.length === 0 && pending.length === 0 ? (
              <p className="mt-1 text-sm text-muted">{closed ? "Belum ada tugas, tahapan, atau acara dari rapat ini." : "Setelah rapat ditutup, tindak lanjut bisa langsung dijadikan tugas, tahapan, atau acara."}</p>
            ) : (
              <>
                {prog.total > 0 && (
                  <div className="mt-2">
                    <ProgressBar value={prog.pct} tone="brand" />
                    <p className="mt-1 text-xs text-muted">
                      {prog.done} dari {prog.total} tugas selesai{prog.late ? ` · ${prog.late} terlambat` : ""}
                    </p>
                  </div>
                )}
                <ActionList ws={id} list={made} nameOf={nameOf} />
                {pending.length > 0 && (
                  <div className="mt-3 rounded-xl border border-gold/50 bg-gold-soft/50 p-3">
                    <p className="text-sm font-semibold text-heading">🟡 {pending.length} usulan menunggu persetujuan pemilik/Pengelola</p>
                    <ul className="mt-1 text-xs text-muted">
                      {pending.map((a) => (
                        <li key={a.id}>
                          {KIND_META[a.data.kind]?.emoji ?? "•"} {a.title}
                        </li>
                      ))}
                    </ul>
                    {manage && (
                      <div className="mt-2">
                        <ProposalSheet {...sheet} pending={pending.map((a) => ({ id: a.id, data: a.data }))} />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

          <section id="diskusi" className="card scroll-mt-24 p-5">
            <h2 className="font-bold text-heading">💬 Diskusi ({comments.length})</h2>
            <ul className="mt-2 space-y-3">
              {comments.map((c) => (
                <li key={c.id} className="rounded-2xl bg-paper px-3 py-2 text-sm">
                  <p className="flex items-center gap-2 text-xs text-muted">
                    <b className="text-heading">{nameOf(c.user_id)}</b> {when(c.created_at)}
                    {(c.user_id === me || canEdit) && (
                      <form action={deleteMeetComment} data-confirm="Hapus pesan ini?" className="ml-auto">
                        <input type="hidden" name="ws" value={id} />
                        <input type="hidden" name="id" value={mid} />
                        <input type="hidden" name="cid" value={c.id} />
                        <PendingButton className="text-muted hover:text-danger" title="Hapus">
                          <Trash2 className="h-3.5 w-3.5" />
                        </PendingButton>
                      </form>
                    )}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap text-ink">{c.body}</p>
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <MeetCommentForm ws={id} id={mid} mentions={mentions} />
            </div>
          </section>
        </aside>
      </div>

      {revisions.length > 0 && (
        <section id="riwayat" className="card scroll-mt-24 p-5 lg:p-6">
          <h2 className="font-bold text-heading">✏️ Riwayat perubahan</h2>
          <p className="mt-0.5 text-xs text-muted">
            Perubahan setelah rapat ditutup. <span className="rounded bg-success/15 px-1 text-success">hijau</span> = ditambahkan, <span className="rounded bg-danger/10 px-1 text-danger line-through">merah</span> = dihapus.
          </p>
          <ol className="mt-3 space-y-4">
            {revisions.map((r) => (
              <li key={r.id} className="border-l-2 border-gold pl-3">
                <p className="text-xs text-muted">
                  <b className="text-heading">{nameOf(r.user_id)}</b> · {when(r.created_at)}
                </p>
                {Object.entries(r.changes).map(([k, v]) => (
                  <div key={k} className="mt-1.5 text-sm">
                    <p className="text-xs font-semibold text-heading">{FIELD_LABEL[k] ?? k}</p>
                    <p className="whitespace-pre-wrap text-ink">
                      {wordDiff(revText(k, v.b), revText(k, v.a)).map((p, i) =>
                        p.k === "same" ? (
                          <span key={i}>{p.t}</span>
                        ) : p.k === "add" ? (
                          <mark key={i} className="rounded bg-success/15 px-0.5 text-success">
                            {p.t}
                          </mark>
                        ) : (
                          <del key={i} className="rounded bg-danger/10 px-0.5 text-danger">
                            {p.t}
                          </del>
                        ),
                      )}
                    </p>
                  </div>
                ))}
              </li>
            ))}
          </ol>
        </section>
      )}

      {(canEdit || canDelete) && (
        <section className="card p-5">
          {canEdit && (
            <details>
              <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-heading">
                <Pencil className="h-4 w-4" /> Ubah info rapat (judul, tanggal, jam, tempat, rahasia)
              </summary>
              <div className="mt-3">
                <MeetingInfoForm
                  ws={id}
                  id={mid}
                  prevs={prevOpts}
                  v={{ title: m.title, date: m.meet_date, start: timeOf(m.started_at), end: timeOf(m.ended_at), place: m.place ?? "", secret: m.secret, prev: m.prev_id ?? "" }}
                />
              </div>
            </details>
          )}
          {closed && !m.agenda_id && canEdit && agAllow.left !== 0 && (
            <form action={meetingToAgenda} className="mt-3">
              <input type="hidden" name="ws" value={id} />
              <input type="hidden" name="id" value={mid} />
              <PendingButton className="text-xs font-semibold text-brand">🗓️ Catat juga sebagai Acara</PendingButton>
            </form>
          )}
          {canDelete && (
            <form action={deleteMeeting} data-confirm="Yakin hapus catatan rapat ini? Tugas yang sudah dibuat dari rapat ini tetap ada." data-confirm-ok="Ya, hapus" className="mt-3">
              <input type="hidden" name="ws" value={id} />
              <input type="hidden" name="id" value={mid} />
              <PendingButton className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-danger">
                <Trash2 className="h-3.5 w-3.5" /> Hapus catatan rapat
              </PendingButton>
            </form>
          )}
        </section>
      )}
    </div>
  );
}

function ActionList({ ws, list, nameOf }: { ws: string; list: ActionView[]; nameOf: (u: string | null | undefined) => string }) {
  return (
    <ul className="mt-2 divide-y divide-line text-sm">
      {list.map((a) => {
        const meta = STATE_META[a.state];
        const href = a.ref_task && a.task ? `/tim/${ws}/tugas/${a.ref_task}` : a.ref_agenda ? `/tim/acara/${a.ref_agenda}` : a.kind === "repeat" ? `/tim/${ws}?tab=tugas#rutin` : a.ref_section ? `/tim/${ws}?tab=tugas` : null;
        const icon = a.kind === "repeat" ? "🔁" : (KIND_META[a.kind as keyof typeof KIND_META]?.emoji ?? "•");
        const body = (
          <>
            <span className="shrink-0">{icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-heading">{a.task?.title ?? a.title}</span>
              {a.task && (
                <span className="block text-xs text-muted">
                  {nameOf(a.task.assignee_id)} · tenggat {tanggalPendek(a.task.due_date ?? a.task.plan_date)}
                </span>
              )}
            </span>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.cls}`}>{meta.label}</span>
          </>
        );
        return (
          <li key={a.id}>
            {href ? (
              <Link href={href} className="flex items-center gap-2 py-2 hover:text-brand">
                {body}
              </Link>
            ) : (
              <div className="flex items-center gap-2 py-2">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
