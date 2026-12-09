import { Download } from "lucide-react";
import { couponInfo, getSettings } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { heardLabel } from "@/lib/acquisition";
import { lastWeekYmd, loadAcqReport, paketLabel, summarize, weekRange, wib, type AcqRow } from "@/lib/acquisition-report";
import { CampaignCouponsForm, type Camp } from "./coupons-form";
import { FeedLink } from "./feed-link";
import { getFeedToken } from "@/lib/acquisition-feed";
import { rotateFeedLink } from "@/app/actions/acquisition";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Sumber pendaftar" };

const idr = (n: number) => "Rp" + n.toLocaleString("id-ID");
const shift = (ymd: string, days: number) => new Date(new Date(ymd + "T12:00:00Z").getTime() + days * 86_400_000).toISOString().slice(0, 10);
const tgl = (ymd: string) => new Date(ymd + "T12:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminSumber({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const { w } = await searchParams;
  const ymd = w && /^\d{4}-\d{2}-\d{2}$/.test(w) ? w : lastWeekYmd();
  const range = weekRange(ymd);
  let rows: AcqRow[] = [];
  let error: string | null = null;
  let camps: Camp[] = [];
  if (!isDemoMode) {
    const supabase = await createClient();
    ({ rows, error } = await loadAcqReport(supabase, range.from, range.to));
    const [{ data: cc }, { data: used }] = await Promise.all([
      supabase.from("campaign_coupons").select("code, platform, discount_pct, active").order("created_at"),
      supabase.from("orders").select("coupon_code").eq("status", "paid").like("coupon_code", "NEWECLUB-%"),
    ]);
    const count = new Map<string, number>();
    for (const u of used ?? []) count.set(u.coupon_code as string, (count.get(u.coupon_code as string) ?? 0) + 1);
    camps = ((cc ?? []) as Omit<Camp, "used">[]).map((c) => ({ ...c, used: count.get(c.code) ?? 0 }));
  }
  const general = couponInfo(await getSettings());
  const token = isDemoMode ? null : await getFeedToken();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
  const sum = summarize(rows);
  const signups = rows.filter((r) => r.row_type === "daftar").length;
  const upgrades = rows.filter((r) => r.paid_at && r.paid_at >= range.from && r.paid_at < range.to).length;
  const thisWeek = weekRange(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)).start;

  return (
    <div className="space-y-6">
      <section className="card p-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-heading">Sumber pendaftar & upgrade</h2>
            <p className="text-sm text-muted">
              Minggu {tgl(range.start)} – {tgl(range.end)} (Senin–Minggu, WIB). Tanpa nama, email, atau nomor HP.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <a href={`?w=${shift(range.start, -7)}`} className="rounded-full bg-paper px-3 py-1.5 font-semibold text-muted hover:text-heading">← Minggu sebelumnya</a>
            {range.start < thisWeek && <a href={`?w=${shift(range.start, 7)}`} className="rounded-full bg-paper px-3 py-1.5 font-semibold text-muted hover:text-heading">Minggu berikutnya →</a>}
            <a href={`/api/admin/sumber-csv?w=${range.start}`} className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm">
              <Download className="h-4 w-4" /> Unduh CSV
            </a>
          </div>
        </div>
        {error ? (
          <p className="mt-4 rounded-xl bg-gold-soft p-3 text-sm text-brand">Jalankan SQL 060 dulu di Supabase supaya laporan ini aktif.</p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Pendaftar baru" value={String(signups)} />
              <Stat label="Upgrade lunas minggu ini" value={String(upgrades)} />
              <Stat label="Dari link ber-UTM" value={`${rows.filter((r) => r.row_type === "daftar" && r.first_utm_source).length} / ${signups}`} />
            </div>
            <h3 className="mt-6 text-sm font-bold text-heading">Per sumber (sumber pertama)</h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-2">Sumber</th>
                    <th className="py-2 text-right">Daftar</th>
                    <th className="py-2 text-right">Upgrade</th>
                    <th className="py-2 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sum.map(([k, v]) => (
                    <tr key={k}>
                      <td className="py-2 font-semibold text-heading">{k}</td>
                      <td className="py-2 text-right">{v.signups}</td>
                      <td className="py-2 text-right">{v.upgrades}</td>
                      <td className="py-2 text-right">{idr(v.revenue)}</td>
                    </tr>
                  ))}
                  {!sum.length && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-muted">Belum ada data minggu ini.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {rows.length > 0 && (
              <details className="mt-6">
                <summary className="cursor-pointer text-sm font-bold text-heading">Lihat semua baris ({rows.length})</summary>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[900px] text-xs">
                    <thead>
                      <tr className="text-left text-muted">
                        {["Jenis", "Daftar", "Sumber", "Medium", "Campaign", "Konten", "Sumber terakhir", "Tahu dari", "Paket", "Kupon", "Nominal", "Lunas"].map((h) => (
                          <th key={h} className="py-2 pr-3">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows.map((r, i) => (
                        <tr key={i}>
                          <td className="py-1.5 pr-3">{r.row_type}</td>
                          <td className="py-1.5 pr-3 whitespace-nowrap">{wib(r.signup_at)}</td>
                          <td className="py-1.5 pr-3">{r.first_utm_source}</td>
                          <td className="py-1.5 pr-3">{r.first_utm_medium}</td>
                          <td className="py-1.5 pr-3">{r.first_utm_campaign}</td>
                          <td className="py-1.5 pr-3">{r.first_utm_content}</td>
                          <td className="py-1.5 pr-3">{r.last_utm_source}</td>
                          <td className="py-1.5 pr-3">{heardLabel(r.heard_from)}</td>
                          <td className="py-1.5 pr-3">{paketLabel(r.paket)}</td>
                          <td className="py-1.5 pr-3">{r.kupon}</td>
                          <td className="py-1.5 pr-3">{r.nominal ? idr(r.nominal) : ""}</td>
                          <td className="py-1.5 pr-3 whitespace-nowrap">{wib(r.paid_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </>
        )}
        <p className="mt-4 text-[11px] leading-relaxed text-muted">
          Setiap Senin sekitar 04.00 WIB, file CSV minggu lalu juga dikirim otomatis ke email Super Admin. Contoh link: eclub.co.id/?utm_source=tiktok&utm_medium=bio&utm_campaign=launch_des26&utm_content=bio
        </p>
      </section>

      <section className="card p-5 lg:p-6">
        <h2 className="text-lg font-bold text-heading">Google Sheet otomatis</h2>
        <p className="text-sm text-muted">
          Satu Google Sheet yang terisi sendiri: buka sheets.new dengan akun Google Bryan, tempel rumus di bawah ke sel A1, beri nama file, lalu bagikan linknya. Google memperbarui datanya kira-kira tiap jam (semua minggu sejak 1 Des 2026, baris baru otomatis bertambah). Tanpa nama, email, atau nomor HP.
        </p>
        {token ? (
          <>
            <FeedLink url={`${site}/api/sumber-feed/${token}`} />
            <form action={rotateFeedLink} className="mt-3">
              <button className="text-xs font-semibold text-muted underline hover:text-brand">Ganti link (link lama langsung mati, rumus di Sheet perlu diganti)</button>
            </form>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">Link belum bisa dibuat (kunci server Supabase belum diatur).</p>
        )}
      </section>

      <section className="card p-5 lg:p-6">
        <h2 className="text-lg font-bold text-heading">Kupon per platform</h2>
        <p className="text-sm text-muted">Isi diskon sesuai keputusan Bryan. Saat membayar, kupon platform otomatis terisi untuk pengunjung yang datang dari link platform itu.</p>
        {error ? (
          <p className="mt-4 text-sm text-muted">Aktif setelah SQL 060 dijalankan.</p>
        ) : (
          <CampaignCouponsForm rows={camps} generalPct={general.pct} />
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-heading">{value}</p>
    </div>
  );
}
