import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { NewMeetingForm } from "@/components/meeting/forms";
import { canWriteMeeting, meetingChoices, meetingPlanOk, meetingsReady, timeOf } from "@/lib/meeting";
import { getWorkspace, personName } from "@/lib/team";
import { dayOf, getAgendaAllowance, getAgendaDetail } from "@/lib/agenda";
import { createClient } from "@/lib/supabase/server";
import { tanggalPendek, todayJakarta } from "@/lib/format";

export const metadata = { title: "Rapat baru" };

export default async function NewMeetingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ acara?: string; dari?: string; tpl?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = await getWorkspace(id);
  if (!data) notFound();
  const { ws, people, me } = data;
  const [ready, can, planOk] = await Promise.all([meetingsReady(), canWriteMeeting(id), meetingPlanOk()]);
  const back = (
    <Link href={`/tim/${id}?tab=rapat`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
      <ArrowLeft className="h-4 w-4" /> Rapat {ws.name}
    </Link>
  );
  if (!ready || !can)
    return (
      <div className="mx-auto max-w-xl space-y-4">
        {back}
        <section className="card p-6 text-center">
          <Lock className="mx-auto h-8 w-8 text-gold" />
          <h1 className="mt-2 text-lg font-bold text-heading">{!ready ? "Catatan rapat belum aktif" : "Anda belum bisa menulis catatan rapat"}</h1>
          <p className="mt-1 text-sm text-muted">
            {!ready
              ? "Admin perlu menjalankan SQL 072 dulu."
              : !planOk
                ? "Catatan rapat adalah fitur Plus. Anggota gratis tetap bisa membaca catatan rapat dan ikut berdiskusi."
                : "Yang bisa menulis catatan rapat: pemilik, Pengelola, dan anggota yang ditunjuk. Minta pemilik atau Pengelola menunjuk Anda di tab Anggota."}
          </p>
          {ready && !planOk && (
            <Link href="/paket" className="btn-primary mt-4">
              Lihat paket Plus
            </Link>
          )}
        </section>
      </div>
    );

  const today = todayJakarta();
  const active = people.filter((p) => p.status === "active");
  const memberIds = new Set(active.map((p) => p.user_id));
  const defaults: Parameters<typeof NewMeetingForm>[0]["defaults"] = { tpl: sp.tpl };
  // Dari Acara: judul, tanggal, jam, tempat, dan tamu yang anggota aktivitas ini.
  if (sp.acara) {
    const a = await getAgendaDetail(sp.acara);
    if (a) {
      Object.assign(defaults, {
        title: a.a.title,
        date: dayOf(a.a.starts_at),
        start: a.a.all_day ? undefined : timeOf(a.a.starts_at),
        end: a.a.ends_at && !a.a.all_day ? timeOf(a.a.ends_at) : undefined,
        place: a.a.location ?? undefined,
        agenda: a.a.description ?? undefined,
        people: a.people.filter((p) => p.status !== "declined" && memberIds.has(p.user_id)).map((p) => p.user_id),
        agenda_id: a.a.id,
      });
    }
  }
  // Rapat lanjutan: judul & peserta sama, tersambung ke rapat sebelumnya.
  if (sp.dari) {
    const supabase = await createClient();
    const [{ data: prev }, { data: ppl }] = await Promise.all([
      supabase.from("ws_meetings").select("id, title, place, agenda").eq("id", sp.dari).eq("workspace_id", id).maybeSingle(),
      supabase.from("ws_meeting_people").select("user_id").eq("meeting_id", sp.dari),
    ]);
    if (prev) {
      Object.assign(defaults, {
        title: defaults.title ?? `${prev.title.replace(/\s*\(lanjutan\)$/i, "")} (lanjutan)`.slice(0, 160),
        place: defaults.place ?? prev.place ?? undefined,
        agenda: defaults.agenda ?? "1. Cek tindak lanjut rapat lalu\n2. ",
        people: defaults.people ?? ((ppl ?? []) as { user_id: string | null }[]).map((p) => p.user_id).filter((x): x is string => !!x && memberIds.has(x)),
        prev: prev.id,
      });
    }
  }
  const [prevs, agAllow] = await Promise.all([meetingChoices(id), getAgendaAllowance()]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {back}
      <section className="card p-5 lg:p-6">
        <p className="eyebrow">📝 Catatan rapat · {ws.name}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-heading">{defaults.prev ? "Rapat lanjutan" : defaults.agenda_id ? "Catat rapat dari acara" : "Rapat baru"}</h1>
        <p className="mt-1 mb-4 text-sm text-muted">Isi seperlunya. Catatan, kehadiran, dan durasi bisa dilengkapi saat rapat berjalan.</p>
        <NewMeetingForm
          ws={id}
          me={me}
          today={today}
          people={active.map((p) => ({ id: p.user_id, name: p.user_id === me ? `${personName(p)} (saya)` : personName(p) }))}
          prevs={prevs.map((p) => ({ id: p.id, label: `${tanggalPendek(p.meet_date)} · ${p.title}` }))}
          defaults={defaults}
          agendaOk={agAllow.left !== 0}
        />
      </section>
    </div>
  );
}
