import Link from "next/link";
import { Archive, ArrowLeft, CalendarCheck2, CheckCircle2, Circle, Crown, Users, XCircle } from "lucide-react";
import { archiveWork, makeTeam } from "@/app/actions/works";
import { PendingButton } from "@/components/pending-button";
import { SoloEditForm } from "@/components/team/solo-form";
import { statusOf } from "@/lib/assistant";
import { getDreams } from "@/lib/data";
import { tanggalPendek, todayJakarta } from "@/lib/format";
import { getCreateAllowance, wsIcon, type Workspace } from "@/lib/team";
import { createClient } from "@/lib/supabase/server";
import type { DailyAction } from "@/lib/types";

/**
 * Halaman Aktivitas sendiri (SQL 074): pengganti "Pekerjaan" lama. Isinya ringan: nama, mimpi, rencana harian
 * yang "Bagian dari" aktivitas ini, dan tombol "Ajak tim" (Plus) untuk menjadikannya aktivitas tim lengkap.
 */
export async function SoloActivity({ ws, owner }: { ws: Workspace; owner: boolean }) {
  const supabase = await createClient();
  const [{ data }, dreams, allow] = await Promise.all([
    supabase.from("daily_actions").select("*").eq("workspace_id", ws.id).gte("action_date", todayJakarta(-30)).order("action_date", { ascending: false }).order("created_at", { ascending: false }).limit(40),
    getDreams(),
    getCreateAllowance(),
  ]);
  const plans = (data ?? []) as DailyAction[];
  const today = todayJakarta();
  const active = dreams.filter((d) => d.status === "active");
  const dreamTitle = ws.dream_id ? dreams.find((d) => d.id === ws.dream_id)?.title : undefined;
  const done = plans.filter((a) => statusOf(a) === "done").length;
  const open = plans.filter((a) => statusOf(a) === "open");

  return (
    <>
      <Link href="/tim" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand">
        <ArrowLeft className="h-4 w-4" /> Semua aktivitas
      </Link>
      <header className="mb-5 flex items-start gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand/10 text-3xl">{wsIcon(ws)}</span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide text-gold uppercase">Aktivitas sendiri{ws.archived ? " · diarsipkan" : ""}</p>
          <h1 className="text-2xl font-bold text-heading">{ws.name}</h1>
          <p className="mt-0.5 text-sm text-muted">{dreamTitle ? `✨ Mendukung mimpi: ${dreamTitle}` : "Belum dikaitkan ke mimpi"}</p>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-5 lg:col-span-3">
          <section className="card p-5 lg:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <CalendarCheck2 className="h-5 w-5 text-brand" /> Rencana harian
              </h2>
              <Link href="/today#rencana" className="text-sm font-semibold text-brand">
                + Tambah di Hari ini
              </Link>
            </div>
            <p className="mt-1 text-xs text-muted">
              30 hari terakhir: {done} selesai · {open.length} belum. Saat menulis rencana di Hari ini, pilih &quot;Bagian dari: {ws.name}&quot;.
            </p>
            {plans.length === 0 ? (
              <p className="mt-3 rounded-2xl bg-paper p-4 text-sm text-muted">Belum ada rencana. Tulis langkah kecil hari ini di halaman Hari ini.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {plans.map((a) => {
                  const st = statusOf(a);
                  return (
                    <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
                      {st === "done" ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : st === "closed" ? <XCircle className="h-5 w-5 shrink-0 text-muted" /> : <Circle className={`h-5 w-5 shrink-0 ${a.action_date < today ? "text-danger" : "text-muted"}`} />}
                      <span className={`min-w-0 flex-1 ${st !== "open" ? "text-muted line-through" : "text-heading"}`}>{a.title}</span>
                      <span className="shrink-0 text-xs text-muted">{a.action_date === today ? "Hari ini" : tanggalPendek(a.action_date)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:col-span-2">
          {owner && !ws.archived && (
            <section className="card border-gold/50 p-5">
              <h2 className="flex items-center gap-2 font-bold text-heading">
                <Users className="h-5 w-5 text-gold" /> Butuh bantuan orang lain?
              </h2>
              <p className="mt-1 text-sm text-muted">Ajak tim untuk membagi tugas, tenggat, laporan, ACC, dan catatan rapat. Rencana harian di atas tetap tersimpan.</p>
              {allow.plus ? (
                <form action={makeTeam} className="mt-3">
                  <input type="hidden" name="id" value={ws.id} />
                  <PendingButton className="btn-primary w-full">Ajak tim ke aktivitas ini</PendingButton>
                </form>
              ) : (
                <Link href="/fitur-plus" className="btn-gold mt-3 w-full">
                  <Crown className="h-4 w-4" /> Ajak tim (Plus)
                </Link>
              )}
            </section>
          )}
          {owner && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Ubah aktivitas</h2>
              <SoloEditForm id={ws.id} name={ws.name} icon={ws.icon ?? "💼"} dreamId={ws.dream_id ?? ""} dreams={active.map((d) => ({ id: d.id, title: d.title }))} />
              <form action={archiveWork} className="mt-3">
                <input type="hidden" name="id" value={ws.id} />
                {ws.archived && <input type="hidden" name="restore" value="1" />}
                <PendingButton className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand">
                  <Archive className="h-4 w-4" /> {ws.archived ? "Aktifkan lagi" : "Arsipkan aktivitas ini"}
                </PendingButton>
              </form>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
