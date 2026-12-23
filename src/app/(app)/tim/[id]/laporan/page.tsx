import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, FileText, Lock, Sparkles } from "lucide-react";
import { buildActivityReport, reportPeriod, REPORT_PARTS } from "@/lib/team-report";
import { ReportPicker } from "@/components/team/report-picker";
import { PendingButton } from "@/components/pending-button";
import { setReportEvery } from "@/app/actions/team";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Laporan Aktivitas" };

const PERIODS = [
  ["minggu-lalu", "Minggu lalu"],
  ["minggu-ini", "Minggu ini"],
  ["bulan-lalu", "Bulan lalu"],
  ["bulan-ini", "Bulan ini"],
] as const;

export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ p?: string; dari?: string; sampai?: string; jadwal?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const period = reportPeriod(sp.p, sp.dari, sp.sampai);
  const r = await buildActivityReport(id, period);
  if (!r) notFound();
  const supabase = await createClient();
  const { data: w } = await supabase.from("workspaces").select("owner_id, report_every").eq("id", id).maybeSingle();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const owner = !!user && (w as { owner_id?: string } | null)?.owner_id === user.id;
  // undefined = SQL 067 belum dijalankan.
  const every = (w as { report_every?: string } | null)?.report_every;
  const query = `dari=${period.from}&sampai=${period.to}&p=${period.key}`;
  const counts: Record<string, number | null> = {
    orang: r.people.length,
    jam: r.work.people.length,
    bagian: r.areas.length,
    selesai: r.done.length,
    telat: r.late.length + r.open.length,
    checklist: r.checklist.length,
    rutin: r.routines.length,
    belum: r.unfinished.length,
    lanjut: r.followups.length,
    target: r.goals.length,
    bukti: r.proofs.length,
    acara: r.agenda.length,
    rapat: r.meetings.length,
    keuangan: r.finance || r.project ? null : 0,
    bawah: r.children.length,
  };
  const parts = REPORT_PARTS.filter(([k]) => (k !== "keuangan" && k !== "bawah") || r.manage).map(([key, label]) => ({ key, label, count: counts[key] }));
  // Bagian kosong tidak dicentang dulu supaya laporan ringkas.
  const hidden = parts.filter((p) => p.count === 0 && p.key !== "selesai" && p.key !== "telat").map((p) => p.key);
  const sm = r.summary;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href={`/tim/${id}?tab=progres`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand">
        <ArrowLeft className="h-4 w-4" /> {r.ws.name}
      </Link>
      <header>
        <p className="eyebrow">Laporan siap unduh</p>
        <h1 className="mt-1 text-2xl font-bold text-heading">Laporan {r.ws.name}</h1>
        <p className="mt-1 text-sm text-muted">Pilih periode, cek ringkasannya, lalu unduh PDF atau PowerPoint. Tinggal kirim ke atasan.</p>
      </header>

      <section className="card p-5">
        <p className="text-sm font-semibold text-heading">Periode</p>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          {PERIODS.map(([k, l]) => (
            <Link key={k} href={`/tim/${id}/laporan?p=${k}`} className={`rounded-full px-3 py-1.5 font-semibold ${period.key === k ? "bg-heading text-white" : "border border-line bg-white text-muted"}`}>
              {l}
            </Link>
          ))}
        </div>
        <form className="mt-3 flex flex-wrap items-end gap-2 text-sm" data-no-busy>
          <input type="hidden" name="p" value="custom" />
          <label className="grid gap-1">
            <span className="text-xs text-muted">Dari</span>
            <input type="date" name="dari" defaultValue={period.from} className="input py-2" required />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-muted">Sampai</span>
            <input type="date" name="sampai" defaultValue={period.to} className="input py-2" required />
          </label>
          <button className={`btn ${period.key === "custom" ? "bg-heading text-white" : "btn-ghost"}`}>Pakai tanggal ini</button>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="bg-brand px-5 py-4 text-white">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-gold uppercase">{period.name}</p>
          <p className="mt-1 text-lg font-bold">{r.ws.name}</p>
          <p className="text-sm text-white/80">{period.label}</p>
        </div>
        <div className="h-1 bg-gold" />
        <div className="grid grid-cols-3 gap-2 p-4 text-center sm:grid-cols-5">
          {(
            [
              ["Progres", `${sm.pct}%`, "text-brand"],
              ["Selesai", sm.done, "text-success"],
              ["Berjalan", sm.open + sm.review, "text-heading"],
              ["Terlambat", sm.late, "text-danger"],
              ["Tepat waktu", sm.onTime === null ? "–" : `${sm.onTime}%`, "text-gold"],
            ] as const
          ).map(([l, n, c]) => (
            <div key={l} className="rounded-xl bg-paper p-2.5">
              <p className={`text-xl font-bold ${c}`}>{n}</p>
              <p className="text-[11px] text-muted">{l}</p>
            </div>
          ))}
        </div>
        {r.highlights.length > 0 && (
          <ul className="mx-4 mb-4 space-y-1 rounded-xl bg-gold-soft/60 p-3 text-sm text-heading">
            {r.highlights.map((h) => (
              <li key={h}>• {h}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        {r.allowed ? (
          <ReportPicker ws={id} query={query} parts={parts} hidden={hidden} />
        ) : (
          <div className="text-center">
            <Lock className="mx-auto h-8 w-8 text-gold" />
            <p className="mt-2 font-bold text-heading">Unduh laporan khusus EClub Plus</p>
            <p className="mt-1 text-sm text-muted">Ringkasan di atas tetap bisa dilihat. Akun Gratis dipakai untuk mengerjakan tugas. Untuk mengunduh PDF & PowerPoint yang rapi (dan menerimanya otomatis tiap minggu/bulan), akun Anda perlu Plus.</p>
            <Link href="/paket?dari=laporan-aktivitas" className="btn-gold mt-3">
              <Sparkles className="h-4 w-4" /> Lihat Plus
            </Link>
          </div>
        )}
      </section>

      {r.manage && every !== undefined && (
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading">
            <CalendarClock className="h-5 w-5 text-brand" /> Kirim laporan otomatis
          </h2>
          <p className="mt-1 text-sm text-muted">Laporan disiapkan otomatis dan link unduhnya masuk ke lonceng + notifikasi HP pemilik & Pengelola.</p>
          {sp.jadwal && <p className="mt-2 rounded-xl bg-success/10 px-3 py-2 text-sm font-semibold text-success">Tersimpan ✓</p>}
          {owner ? (
            <form action={setReportEvery} className="mt-3 grid gap-2 sm:grid-cols-3">
              <input type="hidden" name="ws" value={id} />
              {(
                [
                  ["off", "Tidak usah", "Unduh sendiri saat perlu"],
                  ["weekly", "Tiap minggu", "Senin pagi, laporan minggu lalu"],
                  ["monthly", "Tiap bulan", "Tanggal 1, laporan bulan lalu"],
                ] as const
              ).map(([k, l, d]) => (
                <label key={k} className={`flex cursor-pointer gap-2 rounded-xl border p-3 text-sm ${every === k ? "border-brand bg-brand/5" : "border-line"}`}>
                  <input type="radio" name="every" value={k} defaultChecked={every === k} className="mt-0.5 accent-[#8b2220]" />
                  <span>
                    <b className="block text-heading">{l}</b>
                    <span className="text-xs text-muted">{d}</span>
                  </span>
                </label>
              ))}
              <PendingButton className="btn-primary sm:col-span-3">Simpan jadwal</PendingButton>
            </form>
          ) : (
            <p className="mt-2 text-sm text-heading">
              Jadwal sekarang: <b>{every === "weekly" ? "tiap minggu" : every === "monthly" ? "tiap bulan" : "tidak otomatis"}</b>. Hanya pemilik yang bisa mengubah.
            </p>
          )}
          {!r.allowed && every !== "off" && <p className="mt-2 text-xs text-danger">Laporan otomatis hanya dikirim ke pemilik & Pengelola yang akunnya Plus.</p>}
        </section>
      )}

      <p className="flex items-start gap-2 text-xs text-muted">
        <FileText className="mt-0.5 h-4 w-4 shrink-0" />
        Tugas yang sudah diarsipkan tetap ikut dihitung. Keuangan diambil dari buku keuangan yang terhubung ke aktivitas ini (Pengaturan › Keuangan), hanya untuk pemilik & Pengelola yang boleh melihat buku itu.
      </p>
    </div>
  );
}
