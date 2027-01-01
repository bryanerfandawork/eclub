import { Info } from "@/components/info";
import { IkhtiarSatu } from "@/components/ikhtiar/recommend-card";
import Link from "next/link";
import { ArrowRight, Bell, Briefcase, CalendarDays, Crown, FolderKanban, Users } from "lucide-react";
import { readAllNotices, respondInvite } from "@/app/actions/team";
import { PageHeader } from "@/components/ui";
import { AktivitasTabs } from "@/components/linimasa/tabs";
import { NoticeList } from "@/components/notice-bell";
import { PendingButton } from "@/components/pending-button";
import { CreateWorkspaceForm } from "@/components/team/forms";
import { getFaith } from "@/lib/ikhtiar-server";
import { getDealSummaries } from "@/lib/project-money-server";
import { PAY_LABEL } from "@/lib/project-money";
import { rupiah } from "@/lib/format";
import { ROLE_LABEL, activitiesReady, getCreateAllowance, getMyInvites, getMyWorkspaces, getNotices, getTeamState, wsIcon, wsKindLabel } from "@/lib/team";
import { tanggalPendek } from "@/lib/format";
import { getDreams } from "@/lib/data";
import { getMyNotices } from "@/lib/notice-server";
import { agendaReady, getAgendaAllowance, getMyAgenda, isPast } from "@/lib/agenda";
import { getJadwal } from "@/lib/jadwal-server";
import { JadwalRow } from "@/components/agenda/jadwal-row";
import { AgendaRow } from "@/components/agenda/agenda-row";
import { todayJakarta } from "@/lib/format";
import { AddWork } from "@/app/(app)/rutinitas/client";
import { getSettings } from "@/lib/plans";
import { start } from "@/lib/warm";
import { Part } from "@/components/part";
import { assistantConfig } from "@/lib/assistant-config";

export const metadata = { title: "Aktivitas" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ mimpi?: string }> }) {
  // Acara dan ringkasan project tidak menunggu data lain di halaman ini.
  const span = [new Date(`${todayJakarta()}T00:00:00+07:00`).toISOString(), new Date(Date.now() + 14 * 86_400_000).toISOString()] as const;
  const agendaQ = start(Promise.all([agendaReady(), getAgendaAllowance(), getMyAgenda(...span), getJadwal(...span)]));
  const dealsQ = start(getMyWorkspaces().then((l) => getDealSummaries(l.filter((w) => w.role === "owner" && w.kind === "project").map((w) => w.id))));
  const [state, list, invites, notices, allow, dreams, acts, settings, papan, faith, sp] = await Promise.all([getTeamState(), getMyWorkspaces(), getMyInvites(), getNotices(50), getCreateAllowance(), getDreams(), activitiesReady(), getSettings(), getMyNotices(), getFaith(), searchParams]);
  // Datang dari Target: formulir terbuka dan mimpinya sudah terpilih.
  const fromDream = dreams.find((d) => d.id === sp.mimpi && d.status === "active")?.id;
  const workIdeas = assistantConfig(settings).workIdeas;
  const plus = allow.plus;
  const canCreate = plus || allow.freeLeft > 0;
  // Aktivitas sendiri (SQL 074) tampil duluan.
  const active = list.filter((w) => !w.archived).sort((a, b) => Number(!!b.solo) - Number(!!a.solo));
  const archived = list.filter((w) => w.archived);
  const unread = notices.filter((n) => !n.read_at).length;
  const [agReady, agAllow, agenda, jadwal] = await agendaQ;
  const agNext = agenda.filter((a) => !isPast(a) && a.my !== "declined");
  const nextAll = [...agNext, ...jadwal.filter((j) => Date.parse(j.ends_at) > Date.now())].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const agInvites = agNext.filter((a) => !a.mine && a.my === "invited").length;
  const deals = await dealsQ;

  return (
    <>
      <AktivitasTabs active="kelola" />
      <PageHeader
        eyebrow="Sendiri atau bersama tim"
        title="Aktivitas"
        desc="Usaha, kerja, kuliah, komunitas, pengajian, atau apa pun yang Anda jalani. Mulai sendiri (gratis) untuk rencana harian. Saat butuh bantuan, ajak tim: bagi tugas, tenggat, laporan, dan rapat."
      />
      {!state.ready && (
        <p className="mb-5 rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">Fitur aktivitas sedang disiapkan. Admin perlu menjalankan SQL 024 terlebih dahulu.</p>
      )}

      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
          {invites.length > 0 && (
            <section className="card border-gold/50 p-5">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <Users className="h-5 w-5 text-gold" /> Undangan untuk Anda ({invites.length})
              </h2>
              <ul className="mt-2 divide-y divide-line">
                {invites.map((i) => (
                  <li key={i.workspace_id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="min-w-0 flex-1 text-sm">
                      <b className="block text-heading">{i.name}</b>
                      <span className="text-xs text-muted">
                        {wsIcon(i)} {wsKindLabel(i)} · diundang oleh {i.inviter}
                      </span>
                    </span>
                    <form action={respondInvite}>
                      <input type="hidden" name="ws" value={i.workspace_id} />
                      <input type="hidden" name="accept" value="0" />
                      <PendingButton className="btn-ghost px-3 py-2 text-sm">Tolak</PendingButton>
                    </form>
                    <form action={respondInvite}>
                      <input type="hidden" name="ws" value={i.workspace_id} />
                      <input type="hidden" name="accept" value="1" />
                      <PendingButton className="btn-primary px-3 py-2 text-sm">Terima</PendingButton>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="mb-3 font-bold text-heading">Aktivitas saya</h2>
            {active.length === 0 ? (
              <div className="card flex flex-col items-center gap-2 border-dashed p-8 text-center">
                <FolderKanban className="h-8 w-8 text-gold" />
                <p className="font-semibold text-heading">Belum ada aktivitas</p>
                <p className="max-w-sm text-sm text-muted">
                  Mulai dari yang Anda jalani sekarang, misalnya usaha atau kuliah.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {active.map((w) => (
                  <Link key={w.id} href={`/tim/${w.id}`} className="card group flex flex-col p-4 transition hover:border-gold">
                    <span className="flex items-center justify-between text-[11px] font-semibold tracking-wide text-gold uppercase">
                      <span>
                        {wsIcon(w)} {wsKindLabel(w)}
                      </span>
                      <span className="rounded-full bg-paper px-2 py-0.5 tracking-normal text-muted normal-case">{w.solo ? "Sendiri" : ROLE_LABEL[w.role]}</span>
                    </span>
                    <b className="mt-1.5 block text-heading">{w.name}</b>
                    {w.solo ? (
                      <span className="mt-1 text-sm text-muted">Rencana harian pribadi</span>
                    ) : (
                    <span className="mt-1 text-sm text-muted">
                      {w.open} tugas berjalan{w.mine ? ` · ${w.mine} untuk saya` : ""}
                      {w.late > 0 && (w.role !== "member" ? <b className="text-danger"> · {w.late} terlambat</b> : null)}
                      {w.kind !== "company" && w.end_date ? ` · selesai ${tanggalPendek(w.end_date)}` : ""}
                    </span>
                    )}
                    {papan.some((n) => n.via === w.id) && (
                      <span className="mt-2 self-start rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-heading">📣 {papan.filter((n) => n.via === w.id).length} pengumuman baru</span>
                    )}
                    {deals[w.id] && deals[w.id].status !== "none" && (
                      <span className={`mt-2 self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${deals[w.id].closed || deals[w.id].status === "paid" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                        💰 {deals[w.id].closed ? "Selesai & lunas" : deals[w.id].status === "paid" ? "Lunas" : `${PAY_LABEL[deals[w.id].status]} · sisa ${rupiah(deals[w.id].left)}`}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
            {archived.length > 0 && (
              <p className="mt-3 text-xs text-muted">
                Diarsipkan:{" "}
                {archived.map((w, i) => (
                  <span key={w.id}>
                    {i > 0 && ", "}
                    <Link href={`/tim/${w.id}`} className="font-semibold hover:text-brand">
                      {w.name}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </section>

          {/* Buat aktivitas baru: dilipat bila sudah punya aktivitas, supaya daftar yang dipakai tiap hari ada di atas (13 Des 2026, Ridha). */}
          <details className="group space-y-5" open={active.length === 0 || !!fromDream || undefined}>
            <summary id="baru" className="scroll-mt-24 flex cursor-pointer list-none items-center justify-center gap-2 rounded-2xl border border-dashed border-gold bg-gold-soft/40 px-4 py-3 text-sm font-semibold text-brand hover:bg-gold-soft">
              <span className="group-open:hidden">＋ Buat aktivitas baru</span>
              <span className="hidden group-open:inline">Tutup</span>
            </summary>
            <div className="mt-5 space-y-5">
          <section className="card p-5 lg:p-6">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <span className="text-lg">💼</span> Aktivitas sendiri <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">Gratis</span><Info>Untuk yang Anda jalani sendiri. Cukup nama dan mimpi, lalu pilih saat menulis rencana di Hari ini.</Info></h2>
            <AddWork existing={active.map((w) => w.name)} dreams={dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }))} ideas={workIdeas} dreamId={fromDream} />
          </section>

          <section className="card p-5 lg:p-6">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <Briefcase className="h-5 w-5 text-brand" /> Aktivitas bersama tim
            </h2>
            {canCreate ? (
              <div className="mt-3">
                <CreateWorkspaceForm dreams={dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, name: d.title }))} islam={faith === "islam"} acts={acts} plus={plus} freeLimit={allow.freeLimit} dreamId={fromDream} />
              </div>
            ) : (
              <div className="mt-2 text-sm text-muted">
                <p>
                  {allow.freeLimit > 0
                    ? `Akun gratis bisa punya ${allow.freeLimit} project berjalan, dan jatah itu sudah terpakai. Arsipkan project yang sudah selesai, atau upgrade ke Plus untuk membuat perusahaan, kuliah, komunitas, pengajian, dan project tanpa batas.`
                    : "Aktivitas bersama tim (bagi tugas, laporan, ACC, rapat) khusus member Plus. Aktivitas sendiri tetap gratis."}{" "}
                  Anggota yang Anda undang boleh memakai akun gratis.
                </p>
                <Link href="/paket" className="btn-gold mt-3">
                  <Crown className="h-4 w-4" /> Lihat paket Plus
                </Link>
              </div>
            )}
          </section>
            </div>
          </details>
        </div>

        <aside className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <CalendarDays className="h-5 w-5 text-brand" /> Acara
              </h2>
              {agAllow.left !== 0 && (
                <Link href="/tim/acara?baru=1#baru" className="text-sm font-semibold text-brand">
                  + Tambah
                </Link>
              )}
            </div>
            {!agReady ? (
              <p className="mt-2 text-sm text-muted">Segera hadir: catat rapat, kelas, dan janji temu lengkap dengan pengingat HP.</p>
            ) : nextAll.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{agAllow.left === 0 ? "Tidak ada acara 2 minggu ke depan." : "Tidak ada acara 2 minggu ke depan. Tambah satu, nanti diingatkan."}</p>
            ) : (
              <ul className="mt-1 divide-y divide-line">
                {nextAll.slice(0, 4).map((a) => ("kind" in a ? <JadwalRow key={a.id} j={a} showDay /> : <AgendaRow key={a.id} a={a} showDay />))}
              </ul>
            )}
            {agInvites > 0 && <p className="mt-2 rounded-lg bg-gold-soft px-3 py-1.5 text-xs font-semibold text-heading">📨 {agInvites} undangan acara menunggu jawaban Anda</p>}
            <Link href="/tim/acara" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand">
              Semua acara <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <details id="pemberitahuan" className="group card scroll-mt-20 p-5" open={unread > 0 || undefined}>
            <summary className="flex cursor-pointer list-none items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <Bell className="h-5 w-5 text-gold" /> Pemberitahuan {unread > 0 && <span className="rounded-full bg-danger px-2 py-0.5 text-[11px] text-white">{unread}</span>}
              </h2>
              {unread > 0 && (
                <form action={readAllNotices}>
                  <PendingButton className="text-xs font-semibold text-brand">Tandai dibaca</PendingButton>
                </form>
              )}
            </summary>
            <div className="mt-2">
              <NoticeList notices={notices} limit={3} />
            </div>
          </details>

          <details className="group card p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-heading">
              <span>ℹ️ Username, privasi & CV</span>
              <span className="text-xs font-semibold text-brand group-open:hidden">Buka ›</span>
            </summary>
            <div className="mt-3 space-y-3">
          <section className="card p-5">
            <p className="text-xs text-muted">Username Anda</p>
            <p className="mt-0.5 text-lg font-bold text-heading">{state.username ? `@${state.username}` : "–"}</p>
            <p className="mt-1 text-xs text-muted">
              Berikan username ini ke pemilik aktivitas supaya bisa mengundang Anda.{" "}
              <Link href="/profile#username" className="font-semibold text-brand">
                Ubah ›
              </Link>
            </p>
          </section>

          <section className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">
            <b className="text-heading">Privasi terjaga.</b> Pemilik aktivitas hanya melihat tugas bersama. Mimpi, keuangan, dan kebiasaan pribadi Anda tetap hanya untuk Anda.
          </section>
          {(archived.length > 0 || active.length > 0) && (
            <Link href="/profile/cv" className="block rounded-2xl border border-gold/40 bg-gold-soft p-5 text-sm text-heading hover:border-gold">
              <b>📄 Jadikan pengalaman di CV.</b> Aktivitas & project Anda, lengkap dengan tanggal, peran, dan jumlah tugas yang selesai, bisa masuk ke CV Saya. <span className="font-semibold text-brand">Buka CV →</span>
            </Link>
          )}
            </div>
          </details>
          <Part quiet><IkhtiarSatu hajat="kerja" title="Ikhtiar langit sebelum bekerja" sub="Doa supaya urusan dimudahkan. Hanya terlihat olehmu, bukan tim." /></Part>
        </aside>
      </div>
    </>
  );
}
