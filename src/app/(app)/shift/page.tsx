import Link from "next/link";
import { CalendarClock, History } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { NeedSql } from "@/components/shop/need-sql";
import { RunningShift, ShiftDone, StartShift } from "@/components/shift/my-shift";
import { getMe } from "@/lib/me";
import { hariSingkat, rupiah } from "@/lib/format";
import { clockAt, durText, lateText } from "@/lib/shift";
import { PomodoroList } from "@/components/pomodoro/list";
import { getPomodoros, pomodoroAllowed } from "@/lib/pomodoro-server";
import { getMyShift, getShift, getShifts } from "@/lib/shift-server";
import { createClient } from "@/lib/supabase/server";
import { shopZone } from "@/lib/shop-profile";

export const metadata = { title: "Shift saya" };

export default async function ShiftPage({ searchParams }: { searchParams: Promise<{ selesai?: string }> }) {
  const [my, { user }, sp] = await Promise.all([getMyShift(), getMe(), searchParams]);
  if (!my) return <NeedSql n="135" />;
  const supabase = await createClient();
  const [run, history, prov] = await Promise.all([
    my.running ? getShift(my.running.id) : Promise.resolve(null),
    user ? getShifts({ userId: user.id, limit: 15 }) : Promise.resolve([]),
    my.shops.length ? supabase.from("shops").select("id, province").in("id", my.shops.map((s) => s.id)) : Promise.resolve({ data: [] }),
  ]);
  const tzOf = (id: string) => shopZone((prov.data ?? []).find((p) => p.id === id)?.province).tz;
  // Baru saja ditutup sendiri: tampilkan hasilnya dulu.
  const fresh = !my.running && history[0]?.end_reason === "self" && Date.now() - Date.parse(history[0].ended_at ?? "") < 15 * 60_000 ? history[0] : null;
  const past = history.filter((s) => s.ended_at);
  const [pomos, pomoPlus] = await Promise.all([
    user ? getPomodoros({ userId: user.id, shiftIds: [...new Set([...history.map((s) => s.id), ...(my.running ? [my.running.id] : [])])] }) : Promise.resolve([]),
    my.running ? pomodoroAllowed() : Promise.resolve(false),
  ]);
  const pomosOf = (id: string) => (pomos ?? []).filter((p) => p.shift_id === id);
  // Jadwal menumpuk antarbisnis digabung jadi satu daftar menurut waktu.
  const next = my.shops.flatMap((s) => s.mine_days.filter((d) => !d.done).map((d) => ({ ...d, shop: s, plan_: s.plans.find((p) => p.id === d.plan) }))).sort((a, b) => a.starts.localeCompare(b.starts));
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Tim bisnis" title="Shift saya" desc="Mulai saat tiba, selesai saat pulang. Jam kerja, tugas, stok, dan penjualan Anda tercatat sendiri." />
      {run && my.running && (
        <div className="mb-5">
          <RunningShift shift={run.shift} shopName={my.running.shop_name} stats={run.stats} cash={run.cash} kasir={my.shops.find((s) => s.id === run.shift.shop_id)?.kasir} ending={sp.selesai === "1"} key={run.shift.id + (sp.selesai ?? "")} tz={tzOf(run.shift.shop_id)} pomos={pomos && pomosOf(run.shift.id)} pomoPlus={pomoPlus} />
        </div>
      )}
      {fresh && <ShiftDone shift={fresh} pomos={pomosOf(fresh.id)} />}
      {!my.running && my.shops.length === 0 && (
        <div className="card p-6 text-center text-sm text-muted">
          <CalendarClock className="mx-auto h-10 w-10 text-gold" />
          <p className="mt-2 font-bold text-heading">Belum ada shift untuk Anda</p>
          <p className="mt-1">Pemilik bisnis bisa memasukkan Anda ke jadwal lewat Bisnisku, bagian Shift. Punya usaha sendiri? <Link href="/bisnis/shift" className="font-semibold text-brand">Atur shift tim</Link></p>
        </div>
      )}
      {!my.running && my.shops.map((s) => {
        const mineToday = next.filter((d) => d.shop.id === s.id && Date.parse(d.starts) - Date.now() < 3 * 3600_000);
        const others = s.plans.filter((p) => !mineToday.some((d) => d.plan === p.id));
        return (
          <section key={s.id} className="card mb-4 p-5">
            <h2 className="font-bold text-heading">{s.name}</h2>
            {mineToday.length ? (
              <div className="mt-3 space-y-3">
                {mineToday.map((d) => (
                  <div key={d.plan + d.day}>
                    <p className="mb-2 text-sm text-muted">Jadwal Anda: <b className="text-heading">{d.plan_?.name}</b> jam {clockAt(d.starts, tzOf(s.id))}–{clockAt(d.ends, tzOf(s.id))}{d.duty ? ` · ${d.duty}` : ""}</p>
                    {d.plan_?.note && <p className="mb-2 whitespace-pre-line rounded-xl bg-paper p-3 text-sm text-ink">{d.plan_.note}</p>}
                    <StartShift shop={s} planId={d.plan} label={`Mulai shift ${d.plan_?.name ?? ""}`} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted">{s.plans.length ? "Tidak ada jadwal untuk Anda sekarang." : "Belum ada jadwal. Anda tetap bisa mencatat jam kerja."}</p>
            )}
            <details className="mt-3 text-sm" open={!mineToday.length && s.mine}>
              <summary className="cursor-pointer text-xs font-semibold text-brand">Masuk di luar jadwal</summary>
              <div className="mt-2 flex flex-wrap gap-2">
                {others.map((p) => <StartShift key={p.id} compact shop={s} planId={p.id} label={`Ganti: ${p.name}`} />)}
                <StartShift compact shop={s} planId={null} label="Tanpa jadwal" />
              </div>
            </details>
          </section>
        );
      })}
      {next.length > 0 && (
        <section className="card mb-4 p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><CalendarClock className="h-4 w-4 text-gold" /> Jadwal 7 hari</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {next.slice(0, 14).map((d) => (
              <li key={d.shop.id + d.plan + d.day} className="flex justify-between gap-3 py-2">
                <span className="text-heading"><b>{hariSingkat(d.day)}</b> · {d.plan_?.name}{d.duty ? ` (${d.duty})` : ""}</span>
                <span className="shrink-0 text-muted">{clockAt(d.starts, tzOf(d.shop.id))}–{clockAt(d.ends, tzOf(d.shop.id))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {past.length > 0 && (
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><History className="h-4 w-4 text-gold" /> Riwayat</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {past.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-3 py-2">
                <span className="min-w-0"><b className="text-heading">{hariSingkat(s.work_date)} · {s.plan_name}</b><span className="block text-xs text-muted">{clockAt(s.started_at, tzOf(s.shop_id))}–{clockAt(s.ended_at!, tzOf(s.shop_id))}{s.late_min > 0 ? ` · ${lateText(s.late_min)}` : ""}{s.end_reason === "auto" ? " · ditutup otomatis" : ""}</span></span>
                <span className="shrink-0 text-right"><b className="text-heading">{durText(s.started_at, s.ended_at)}</b>{!!s.summary?.orders && <span className="block text-xs text-muted">{rupiah(s.summary.sales)}</span>}</span>
                {pomosOf(s.id).length > 0 && (
                  <details className="w-full">
                    <summary className="cursor-pointer text-xs font-semibold text-brand">🍅 {pomosOf(s.id).length} siklus pomodoro</summary>
                    <div className="mt-2"><PomodoroList list={pomosOf(s.id)} /></div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
