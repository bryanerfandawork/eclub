import { Info } from "@/components/info";
import Link from "next/link";
import { ArrowLeft, CalendarPlus, Crown, Link2 } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/pending-button";
import { AgendaForm, ImportForm, SyncNowForm, type AgendaInit } from "@/components/agenda/agenda-form";
import { AgendaRow } from "@/components/agenda/agenda-row";
import { JadwalRow } from "@/components/agenda/jadwal-row";
import { CopyButton } from "@/components/agenda/copy-button";
import { makeFeed, respondAgenda, stopImport } from "@/app/actions/agenda";
import { agendaReady, dayOf, getAgendaAllowance, getAgendaWorkspaces, getCalendarLink, getMyAgenda, isPast, timeRange, dayLabel, type MyAgenda } from "@/lib/agenda";
import { getJadwal } from "@/lib/jadwal-server";
import type { Jadwal } from "@/lib/jadwal";
import { getTask } from "@/lib/team";
import { getDreams } from "@/lib/data";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";
import { SITE } from "@/lib/share";
import { tanggalPanjang, todayJakarta } from "@/lib/format";

import { start } from "@/lib/warm";

export const metadata = { title: "Acara" };
// Menyambungkan kalender mengambil acara dari Google, beri waktu cukup.
export const maxDuration = 60;

const wibTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";

const isId = (v?: string) => !!v && /^[0-9a-f-]{36}$/.test(v);

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ baru?: string; ws?: string; task?: string; lalu?: string; mimpi?: string }> }) {
  const sp = await searchParams;
  const today = todayJakarta();
  const now = Date.now();
  const dayStart = new Date(`${today}T00:00:00+07:00`).toISOString();
  const ahead = [dayStart, new Date(now + 120 * 86_400_000).toISOString()] as const;
  const back = [new Date(now - 60 * 86_400_000).toISOString(), dayStart] as const;
  const lists = start(
    Promise.all([
      getMyAgenda(...ahead),
      sp.lalu === "1" ? getMyAgenda(...back) : Promise.resolve([] as MyAgenda[]),
      getJadwal(...ahead),
      sp.lalu === "1" ? getJadwal(...back) : Promise.resolve([] as Jadwal[]),
    ]),
  );
  const [ready, { user }, allow, wsOpts, dreams, link] = await Promise.all([agendaReady(), isDemoMode ? Promise.resolve({ user: null }) : getMe(), getAgendaAllowance(), getAgendaWorkspaces(), getDreams(), getCalendarLink()]);
  const [upcoming, past, jadwal, jadwalPast] = await lists;
  const invites = upcoming.filter((a) => !a.mine && a.my === "invited" && !isPast(a));
  const list = upcoming.filter((a) => a.my !== "declined" || a.mine);

  // Isian awal: dari tugas aktivitas ("Jadikan acara") atau dari halaman aktivitas.
  const init: AgendaInit = {};
  if (isId(sp.ws)) init.workspace_id = sp.ws;
  if (dreams.some((d) => d.id === sp.mimpi && d.status === "active")) init.dream_id = sp.mimpi;
  if (isId(sp.ws) && isId(sp.task)) {
    const t = await getTask(sp.ws!, sp.task!);
    if (t) {
      init.task_id = t.task.id;
      init.title = t.task.title;
      init.date = (t.task.due_date ?? t.task.plan_date) >= today ? (t.task.due_date ?? t.task.plan_date) : today;
      init.description = t.task.description;
      init.guests = [t.task.assignee_id, ...(t.task.helpers ?? [])].filter((x): x is string => !!x);
    }
  }
  const formOpen = sp.baru === "1" || !!init.workspace_id || (ready && upcoming.length === 0);

  // Kelompokkan per hari.
  // Event EClub, mentoring, dan shift ikut tampil di harinya, urut jam.
  const byTime = (a: MyAgenda | Jadwal, b: MyAgenda | Jadwal) => Date.parse(a.starts_at) - Date.parse(b.starts_at);
  const all = [...list, ...jadwal].sort(byTime);
  const allPast = [...past, ...jadwalPast].sort(byTime).reverse();
  const days = new Map<string, (MyAgenda | Jadwal)[]>();
  for (const a of all) {
    const d = dayOf(a.starts_at);
    days.set(d, [...(days.get(d) ?? []), a]);
  }
  const row = (a: MyAgenda | Jadwal, showDay = false) => ("kind" in a ? <JadwalRow key={a.id} j={a} showDay={showDay} /> : <AgendaRow key={a.id} a={a} showDay={showDay} />);
  const tomorrow = todayJakarta(1);
  const dayTitle = (d: string) => (d === today ? `Hari ini · ${tanggalPanjang(d)}` : d === tomorrow ? `Besok · ${tanggalPanjang(d)}` : tanggalPanjang(d));

  const feed = link ? `${SITE.replace(/^https?:\/\//, "")}/api/kalender/${link.feed_token}.ics` : null;
  const googleAdd = feed ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(`webcal://${feed}`)}` : null;

  return (
    <>
      <Link href="/tim" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Aktivitas
      </Link>
      <PageHeader eyebrow="Aktivitas" title="Acara" desc="Rapat, kelas, janji temu, acara keluarga. Catat tanggal & jamnya, ajak orang lain, dan EClub mengingatkan lewat notifikasi HP. Event EClub yang Anda ikuti, jadwal mentoring, dan shift toko ikut tampil di sini." />
      {!ready && <p className="mb-5 rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">Fitur Acara sedang disiapkan. Admin perlu menjalankan SQL 042 terlebih dahulu.</p>}

      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
          {invites.length > 0 && (
            <section className="card border-gold/50 p-5">
              <h2 className="font-bold text-heading">📨 Undangan acara ({invites.length})</h2>
              <ul className="mt-2 divide-y divide-line">
                {invites.map((a) => (
                  <li key={a.id} className="py-3">
                    <Link href={`/tim/acara/${a.id}`} className="block text-sm">
                      <b className="block text-heading">{a.title}</b>
                      <span className="text-xs text-muted">
                        {dayLabel(a.starts_at)}, {timeRange(a)}
                        {a.location ? ` · ${a.location}` : ""}
                      </span>
                    </Link>
                    <div className="mt-2 flex gap-2">
                      {(["going", "maybe", "declined"] as const).map((s) => (
                        <form key={s} action={respondAgenda} className="flex-1">
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="status" value={s} />
                          <PendingButton className={`w-full rounded-lg px-2 py-1.5 text-xs font-semibold ${s === "going" ? "bg-brand text-white" : "border border-line text-heading"}`}>{s === "going" ? "✓ Hadir" : s === "maybe" ? "Mungkin" : "Tidak bisa"}</PendingButton>
                        </form>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card p-5 lg:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-heading">🗓️ Jadwal mendatang</h2>
              <Link href="/tim/acara?baru=1#baru" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
                <CalendarPlus className="h-4 w-4" /> Tambah
              </Link>
            </div>
            {all.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{allow.left === 0 ? "Belum ada acara. Undangan acara dari orang lain akan muncul di sini." : "Belum ada acara. Tambahkan acara pertama Anda di bawah."}</p>
            ) : (
              <div className="mt-2 space-y-3">
                {[...days.entries()].map(([d, items]) => (
                  <div key={d}>
                    <p className={`text-xs font-bold tracking-wide uppercase ${d === today ? "text-brand" : "text-muted"}`}>{dayTitle(d)}</p>
                    <ul className="divide-y divide-line">
                      {items.map((a) => row(a))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {sp.lalu === "1" ? (
              allPast.length > 0 && (
                <div className="mt-4 rounded-xl bg-paper p-3">
                  <p className="text-xs font-bold text-muted">60 hari terakhir</p>
                  <ul className="divide-y divide-line">
                    {allPast.map((a) => row(a, true))}
                  </ul>
                </div>
              )
            ) : (
              <Link href="/tim/acara?lalu=1" className="mt-3 block text-xs font-semibold text-muted hover:text-heading">
                Lihat acara yang sudah lewat ›
              </Link>
            )}
          </section>

          {ready && (
            <details id="baru" className="card group scroll-mt-24 p-5 lg:p-6" open={formOpen}>
              <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-heading [&::-webkit-details-marker]:hidden">
                <CalendarPlus className="h-5 w-5 text-brand" /> {init.task_id ? "Jadikan tugas ini acara" : "Tambah acara"}
                <span className="ml-auto text-xs font-semibold text-brand group-open:hidden">Buka ›</span>
              </summary>
              <div className="mt-3">
                {allow.left === 0 ? (
                  <div className="text-sm text-muted">
                    <p>
                      {allow.limit === 0
                        ? "Membuat acara (lengkap dengan undangan dan pengingat HP untuk semua yang diundang) adalah fitur Plus. Kalau ada yang mengundang Anda, acaranya tetap muncul di sini dan di Hari ini, dan Anda tetap diingatkan, gratis."
                        : `Akun gratis bisa punya ${allow.limit} acara mendatang, dan jatahnya sudah terpakai. Hapus acara yang tidak jadi, atau upgrade ke Plus untuk acara tanpa batas + sambung Google Calendar.`}
                    </p>
                    <Link href="/paket" className="btn-gold mt-3">
                      <Crown className="h-4 w-4" /> Lihat paket Plus
                    </Link>
                  </div>
                ) : (
                  <AgendaForm init={init} workspaces={wsOpts} dreams={dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, name: d.title }))} me={user?.id ?? ""} today={today} left={allow.left} />
                )}
              </div>
            </details>
          )}
        </div>

        <aside className="space-y-5 lg:col-span-2">
          <section id="kalender" className="card scroll-mt-24 p-5">
            <h2 className="flex items-center gap-2 font-bold text-heading">
              <Link2 className="h-5 w-5 text-gold" /> Sambung Google Calendar
              <Info>Acara dari Google bisa diubah di EClub (pengingat, undangan, kaitkan ke aktivitas). Perubahan di EClub tidak mengubah Google Calendar.</Info>
            </h2>
            {!allow.sync ? (
              <div className="mt-2 text-sm text-muted">
                <p>Member Plus bisa melihat acara EClub langsung di Google Calendar / kalender iPhone, dan acara dari Google Calendar otomatis masuk ke EClub (lengkap dengan pengingat).</p>
                <Link href="/paket" className="btn-gold mt-3">
                  <Crown className="h-4 w-4" /> Buka dengan Plus
                </Link>
              </div>
            ) : (
              <div className="mt-2 space-y-4 text-sm">
                <div>
                  <p className="font-semibold text-heading">1. Acara EClub tampil di kalender HP</p>
                  {!link ? (
                    <form action={makeFeed} className="mt-2">
                      <PendingButton className="btn-primary w-full">Buat tautan kalender saya</PendingButton>
                    </form>
                  ) : (
                    <>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <a href={googleAdd!} target="_blank" rel="noopener noreferrer" className="btn-primary px-3 py-2 text-sm">
                          + Google Calendar
                        </a>
                        <a href={`webcal://${feed}`} className="btn border border-line bg-white px-3 py-2 text-sm text-heading">
                          + iPhone / Mac
                        </a>
                        <CopyButton text={`https://${feed}`} />
                      </div>
                      {link.feed_seen_at ? (
                        <p className="mt-2 rounded-xl bg-success/10 px-3 py-2 text-xs font-semibold text-success">✓ Tersambung. Kalender HP Anda terakhir mengambil acara EClub {wibTime(link.feed_seen_at)}.</p>
                      ) : (
                        <p className="mt-2 rounded-xl bg-gold-soft px-3 py-2 text-xs text-heading">⏳ Belum terdeteksi. Setelah menekan + Google Calendar lalu &quot;Tambah&quot;, Google butuh beberapa jam untuk mulai membaca. Penanda ini akan berubah hijau sendiri.</p>
                      )}
                      <p className="mt-1.5 text-[11px] text-muted">Google memperbarui kalender langganan beberapa jam sekali (bukan langsung). Tautan ini rahasia: siapa pun yang memegangnya bisa melihat acara Anda.</p>
                      <form action={makeFeed} className="mt-1">
                        <input type="hidden" name="reset" value="1" />
                        <PendingButton className="text-[11px] font-semibold text-muted underline">Buat tautan baru (yang lama tidak berlaku)</PendingButton>
                      </form>
                    </>
                  )}
                </div>
                <div className="border-t border-line pt-4">
                  <p className="font-semibold text-heading">2. Acara Google Calendar masuk ke EClub</p>
                  <details className="mt-1 text-xs text-muted">
                    <summary className="cursor-pointer font-semibold text-brand">Cara mengambil alamatnya</summary>
                    <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                      <li>Buka calendar.google.com di browser (di HP: pilih &quot;Situs desktop&quot;).</li>
                      <li>Klik ⚙️ (gerigi) → <b>Setelan</b> (Settings).</li>
                      <li>Di kiri, gulir ke bawah ke &quot;Setelan untuk kalender saya&quot;, lalu klik email/nama kalender Anda.</li>
                      <li>Klik <b>Integrasikan kalender</b> (Integrate calendar).</li>
                      <li>Salin <b>Alamat rahasia dalam format iCal</b> (Secret address in iCal format).</li>
                      <li>Tempel di bawah ini, lalu Sambungkan.</li>
                    </ol>
                  </details>
                  {link?.import_url ? (
                    <div className="mt-2 space-y-2">
                      <div className={`rounded-xl px-3 py-2.5 text-xs ${link.last_error ? "bg-danger/8 text-danger" : "bg-success/10 text-success"}`}>
                        {link.last_error ? (
                          <>
                            <p className="font-semibold">⚠️ Tersambung, tapi terakhir gagal mengambil acara.</p>
                            <p className="mt-0.5">{link.last_error}</p>
                          </>
                        ) : (
                          <>
                            <p className="font-semibold">✓ Google Calendar Anda sudah tersambung</p>
                            <p className="mt-0.5">{link.last_import_at ? `Terakhir diambil ${wibTime(link.last_import_at)}.` : "Menunggu diambil."} Tidak perlu disambungkan lagi: acara baru di Google ikut masuk otomatis.</p>
                          </>
                        )}
                      </div>
                      <SyncNowForm />
                      <details className="text-xs">
                        <summary className="cursor-pointer font-semibold text-muted">Ganti alamat kalender</summary>
                        <div className="mt-2">
                          <ImportForm current={link.import_url} />
                        </div>
                      </details>
                      <form action={stopImport}>
                        <PendingButton className="text-xs font-semibold text-muted underline">Putuskan sambungan</PendingButton>
                      </form>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <ImportForm />
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
