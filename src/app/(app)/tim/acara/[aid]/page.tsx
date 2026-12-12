import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bell, CalendarDays, MapPin, Trash2, UserMinus } from "lucide-react";
import { PendingButton } from "@/components/pending-button";
import { AgendaForm, InviteAgendaForm } from "@/components/agenda/agenda-form";
import { deleteAgenda, removeGuest, respondAgenda } from "@/app/actions/agenda";
import { GUEST_LABEL, dayOf, getAgendaDetail, getAgendaWorkspaces, isPast, remindLabel, timeOf, timeRange, type GuestStatus } from "@/lib/agenda";
import { personName } from "@/lib/team";
import { getDreams } from "@/lib/data";
import { tanggalPanjang, todayJakarta } from "@/lib/format";
import { canWriteMeeting, meetingsReady } from "@/lib/meeting";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Acara" };

export default async function AgendaDetail({ params, searchParams }: { params: Promise<{ aid: string }>; searchParams: Promise<{ baru?: string; gagal?: string; ubah?: string }> }) {
  const [{ aid }, sp] = await Promise.all([params, searchParams]);
  const d = await getAgendaDetail(aid);
  if (!d) notFound();
  const { a, mine, my, people, ws, dream, task, me } = d;
  const [wsOpts, dreams] = mine ? await Promise.all([getAgendaWorkspaces(), getDreams()]) : [[], []];
  const owner = people.find((p) => p.status === "owner");
  const guests = people.filter((p) => p.status !== "owner");
  const past = isPast(a);
  const isUrl = a.location && /^https?:\/\//i.test(a.location);
  const count = (s: GuestStatus) => guests.filter((g) => g.status === s).length;
  const wsPeople = wsOpts.find((w) => w.id === a.workspace_id)?.people ?? [];
  // Catatan rapat (SQL 072) yang tersambung ke acara ini, atau tombol untuk mencatatnya.
  let meet: { id: string } | null = null;
  let canMeet = false;
  if (ws && (await meetingsReady())) {
    const supabase = await createClient();
    const { data } = await supabase.from("ws_meetings").select("id").eq("agenda_id", a.id).limit(1).maybeSingle();
    meet = (data as { id: string } | null) ?? null;
    canMeet = !meet && (await canWriteMeeting(ws.id));
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/tim/acara" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Semua acara
      </Link>
      {sp.baru === "1" && <p className="rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">🎉 Acara tersimpan. Acara ini muncul di halaman Hari ini pada harinya{a.remind.length ? ", dan EClub akan mengingatkan lewat notifikasi HP" : ""}.</p>}
      {sp.gagal && <p className="rounded-2xl bg-danger/8 p-4 text-sm text-danger">Sebagian undangan gagal: {sp.gagal}</p>}

      <section className="card p-5 lg:p-6">
        <p className="eyebrow">
          {past ? "Sudah lewat" : "Acara"}
          {a.source === "import" ? " · dari kalender" : ""}
          {!mine && owner ? ` · dari ${personName(owner)}` : ""}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-heading">{a.title}</h1>
        <ul className="mt-3 space-y-1.5 text-sm text-ink">
          <li className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <span>
              <b>{tanggalPanjang(dayOf(a.starts_at))}</b> · {timeRange(a)}
            </span>
          </li>
          {a.location && (
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              {isUrl ? (
                <a href={a.location} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-brand underline">
                  {a.location}
                </a>
              ) : (
                <span>{a.location}</span>
              )}
            </li>
          )}
          <li className="flex items-start gap-2">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <span className="text-muted">{a.remind.length ? `Diingatkan: ${[...a.remind].sort((x, y) => y - x).map(remindLabel).join(", ")}` : "Tanpa pengingat"}</span>
          </li>
        </ul>
        {a.description && <p className="mt-3 whitespace-pre-line rounded-xl bg-paper p-3 text-sm text-ink">{a.description}</p>}
        {(ws || task || dream) && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            {ws && (
              <Link href={`/tim/${ws.id}`} className="rounded-full bg-paper px-3 py-1 text-heading hover:bg-gold-soft">
                📁 {ws.name}
              </Link>
            )}
            {ws && meet && (
              <Link href={`/tim/${ws.id}/rapat/${meet.id}`} className="rounded-full bg-brand px-3 py-1 text-white">
                📝 Buka catatan rapat
              </Link>
            )}
            {ws && canMeet && (
              <Link href={`/tim/${ws.id}/rapat/baru?acara=${a.id}`} className="rounded-full border border-brand px-3 py-1 text-brand hover:bg-brand hover:text-white">
                📝 Catat rapat ini
              </Link>
            )}
            {task && (
              <Link href={`/tim/${task.workspace_id}/tugas/${task.id}`} className="rounded-full bg-paper px-3 py-1 text-heading hover:bg-gold-soft">
                ✅ Tugas: {task.title}
              </Link>
            )}
            {dream && (
              <Link href={`/goals/${dream.id}`} className="rounded-full bg-gold-soft px-3 py-1 text-heading">
                ✨ {dream.title}
              </Link>
            )}
          </div>
        )}

        {!mine && !past && (
          <div className="mt-4 rounded-xl border border-line p-3">
            <p className="text-sm font-semibold text-heading">Anda hadir? <span className="font-normal text-muted">· sekarang: {GUEST_LABEL[my ?? "invited"]}</span></p>
            <div className="mt-2 flex gap-2">
              {(["going", "maybe", "declined"] as const).map((s) => (
                <form key={s} action={respondAgenda} className="flex-1">
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="status" value={s} />
                  <PendingButton className={`w-full rounded-lg px-2 py-2 text-xs font-semibold ${my === s ? "bg-brand text-white" : "border border-line text-heading"}`}>{s === "going" ? "✓ Hadir" : s === "maybe" ? "Mungkin" : "Tidak bisa"}</PendingButton>
                </form>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted">Selama tidak memilih &quot;Tidak bisa&quot;, Anda ikut diingatkan lewat notifikasi HP.</p>
          </div>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-heading">
          👥 Yang diundang {guests.length > 0 && <span className="text-sm font-normal text-muted">· {count("going")} hadir · {count("maybe")} mungkin · {count("invited")} belum jawab</span>}
        </h2>
        <ul className="mt-2 divide-y divide-line text-sm">
          {owner && (
            <li className="flex items-center justify-between py-2">
              <span className="text-heading">{personName(owner)}</span>
              <span className="text-xs text-muted">Pembuat</span>
            </li>
          )}
          {guests.map((g) => (
            <li key={g.user_id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 truncate text-heading">
                {personName(g)}
                {g.user_id === me ? " (Anda)" : ""}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${g.status === "going" ? "bg-success/10 text-success" : g.status === "declined" ? "bg-danger/10 text-danger" : "bg-paper text-muted"}`}>{GUEST_LABEL[g.status as GuestStatus]}</span>
              {(mine || g.user_id === me) && (
                <form action={removeGuest} data-confirm="Yakin hapus tamu ini dari acara?">
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="user" value={g.user_id} />
                  <PendingButton className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:text-danger" aria-label={g.user_id === me ? "Keluar dari acara" : "Keluarkan"} title={g.user_id === me ? "Keluar dari acara" : "Keluarkan"}>
                    <UserMinus className="h-4 w-4" />
                  </PendingButton>
                </form>
              )}
            </li>
          ))}
        </ul>
        {guests.length === 0 && <p className="text-sm text-muted">Belum ada yang diundang.</p>}
        {mine && !past && (
          <div className="mt-3 border-t border-line pt-3">
            <InviteAgendaForm id={a.id} people={wsPeople} skip={[me, ...guests.map((g) => g.user_id)]} />
          </div>
        )}
      </section>

      {mine && (
        <details className="card group p-5" open={sp.ubah === "1"}>
          <summary className="cursor-pointer list-none font-bold text-heading [&::-webkit-details-marker]:hidden">
            ✏️ Ubah acara <span className="ml-1 text-xs font-semibold text-brand group-open:hidden">Buka ›</span>
          </summary>
          {a.source === "import" && <p className="mt-2 text-xs text-muted">Acara ini dari kalender Anda. Setelah diubah di sini, EClub tidak lagi menimpanya dengan versi kalender.</p>}
          <div className="mt-3">
            <AgendaForm
              init={{
                id: a.id,
                title: a.title,
                date: dayOf(a.starts_at),
                start: a.all_day ? undefined : timeOf(a.starts_at),
                end: a.ends_at && !a.all_day ? timeOf(a.ends_at) : "",
                all_day: a.all_day,
                location: a.location,
                description: a.description,
                workspace_id: a.workspace_id,
                dream_id: a.dream_id,
                remind: a.remind,
                guests: guests.map((g) => g.user_id),
              }}
              workspaces={wsOpts}
              dreams={dreams.filter((x) => x.status === "active" || x.id === a.dream_id).map((x) => ({ id: x.id, name: x.title }))}
              me={me}
              today={todayJakarta()}
            />
          </div>
          <form action={deleteAgenda} data-confirm="Yakin hapus acara ini?" className="mt-4 border-t border-line pt-3">
            <input type="hidden" name="id" value={a.id} />
            <PendingButton className="inline-flex items-center gap-1.5 text-sm font-semibold text-danger">
              <Trash2 className="h-4 w-4" /> Hapus acara{guests.length ? " (tamu diberi tahu)" : ""}
            </PendingButton>
          </form>
        </details>
      )}
    </div>
  );
}
