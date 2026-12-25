import Link from "next/link";
import { Banknote, Crown, PiggyBank, Receipt, Repeat, Sparkles, TrendingUp, UserPlus, Users, Wallet } from "lucide-react";
import { deleteCost, saveCost, saveUsdRate } from "@/app/actions/admin-finance";
import { calcMonths, costRates, idr, monthLabel, type Cost, type FinData } from "@/lib/admin-finance";
import { getAccount, getSettings } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Keuangan" };

const DEMO: FinData = {
  members: { total: 128, new_this_month: 21, ever_paid: 19, trial: 4, plus_monthly: 7, plus_yearly: 3, plus_granted: 1, pro_monthly: 2, pro_yearly: 1, pro_granted: 0 },
  mrr: 1_240_000,
  commission_owed: 180_000,
  months: ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"].map((m, i) => ({
    m, new_users: 10 + i * 4, new_payers: 1 + i, orders: 2 + i * 2, rev_plus: 158_000 * (i + 1), rev_pro: i > 2 ? 298_000 : 0, rev_credit: i > 3 ? 19_000 : 0, rev_other: i === 4 ? 50_000 : 0,
    discount: 79_000 * i, coupon_orders: i, commission: 31_600 * i, payouts: 0, ai: [{ model: "claude-haiku-5-5", tokens_in: 400_000 * i, tokens_out: 90_000 * i }],
  })),
};
const DEMO_COSTS: Cost[] = [
  { id: "a", name: "Vercel (hosting aplikasi)", amount: 0, per: "month", active: true, note: "Hobby = gratis. Pro ±US$20/bulan." },
  { id: "b", name: "Biaya QRIS / pembayaran", amount: 0.7, per: "percent", active: true, note: null },
];
const PER: Record<Cost["per"], string> = { month: "Rp / bulan", year: "Rp / tahun", percent: "% dari pemasukan" };

export default async function AdminKeuangan({ searchParams }: { searchParams: Promise<{ bulan?: string; n?: string }> }) {
  const account = await getAccount();
  if (account.role !== "super_admin")
    return <p className="card p-6 text-sm text-muted">Halaman Keuangan hanya untuk Super Admin.</p>;

  const { bulan, n } = await searchParams;
  const months = n === "6" ? 6 : n === "24" ? 24 : 12;
  let data: FinData | null = DEMO;
  let costs: Cost[] = DEMO_COSTS;
  let error: string | null = null;
  if (!isDemoMode) {
    const supabase = await createClient();
    const [f, c] = await Promise.all([supabase.rpc("admin_finance", { p_months: months }), supabase.from("admin_costs").select("id, name, amount, per, active, note").order("created_at")]);
    data = (f.data as FinData | null) ?? null;
    error = f.error?.message ?? c.error?.message ?? null;
    costs = ((c.data ?? []) as Cost[]).map((x) => ({ ...x, amount: Number(x.amount) }));
  }
  if (!data)
    return (
      <p className="card p-6 text-sm text-danger">
        Data keuangan belum bisa dimuat. Pastikan SQL <b>062_admin_keuangan.sql</b> sudah dijalankan. {error && <span className="text-muted">({error})</span>}
      </p>
    );

  const settings = await getSettings();
  const usdRate = Number(settings.usd_idr_rate) || 16500;
  const rows = calcMonths(data.months, costs, usdRate);
  const sel = rows.find((r) => r.m === bulan) ?? rows[rows.length - 1];
  const rates = costRates(costs);
  const mem = data.members;
  const paying = mem.plus_monthly + mem.plus_yearly + mem.pro_monthly + mem.pro_yearly;
  const maxAbs = Math.max(1, ...rows.map((r) => Math.max(r.revenue, Math.abs(r.net))));
  const total = rows.reduce((a, r) => ({ revenue: a.revenue + r.revenue, net: a.net + r.net }), { revenue: 0, net: 0 });
  const isNow = sel === rows[rows.length - 1];

  const tiles = [
    { icon: Wallet, label: `Pemasukan ${monthLabel(sel.m, true)}`, value: idr(sel.revenue), sub: `${sel.orders} pembayaran` },
    { icon: Receipt, label: "Total biaya (perkiraan)", value: idr(sel.costs), sub: "AI + marketing (komisi) + biaya tetap" },
    { icon: PiggyBank, label: "Untung bersih (perkiraan)", value: idr(sel.net), sub: sel.revenue ? `${Math.round((sel.net / sel.revenue) * 100)}% dari pemasukan` : "Belum ada pemasukan", tone: sel.net < 0 ? "text-danger" : "text-success" },
    { icon: Repeat, label: "Pemasukan rutin per bulan", value: idr(data.mrr), sub: "Dari langganan yang masih aktif (tahunan ÷ 12)" },
  ];
  const memberTiles = [
    { icon: Users, label: "Total member", value: mem.total },
    { icon: UserPlus, label: "Member baru bulan ini", value: mem.new_this_month },
    { icon: Crown, label: "Sedang bayar (aktif)", value: paying },
    { icon: TrendingUp, label: "Pernah bayar", value: mem.ever_paid },
    { icon: Sparkles, label: "Sedang Trial Plus", value: mem.trial },
    { icon: Banknote, label: "Komisi belum ditransfer", value: idr(data.commission_owed) },
  ];
  const breakdown: [string, number, string?][] = [
    ["Plus", sel.rev_plus],
    ["Pro AI", sel.rev_pro],
    ["Kredit AI tambahan", sel.rev_credit],
    ["Lainnya (laporan tes, mentoring, acara, course)", sel.rev_other],
  ];
  const minus: [string, number, string?][] = [
    ["Biaya marketing: komisi & Bonus Bertumbuh", sel.commission, `Tingkat 1 ${Number(settings.affiliate_rate) || 20}% · tingkat 2 ${Number(settings.affiliate_rate_l2 ?? 5)}% · tingkat 3 ${Number(settings.affiliate_rate_l3 ?? 2)}%. Hanya dari pembayaran nyata${sel.revenue ? ` · ${Math.round((sel.commission / sel.revenue) * 100)}% dari pemasukan` : ""}`],
    ["Biaya AI (Claude)", sel.aiCost, `Dari token yang terpakai, kurs Rp${usdRate.toLocaleString("id-ID")}/US$`],
    ["Biaya tetap", sel.fixed, "Hosting, database, domain, dll (tahunan ÷ 12)"],
    ["Biaya per transaksi", sel.percentCost, `${rates.percent.toLocaleString("id-ID")}% dari pemasukan`],
  ];

  return (
    <div className="space-y-6">
      <section className="card p-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-heading">Keuangan EClub</h2>
            <p className="text-sm text-muted">Uang masuk, biaya, dan perkiraan untung bersih. Semua dalam WIB.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            {[6, 12, 24].map((k) => (
              <a key={k} href={`?n=${k}`} className={`rounded-full px-3 py-1.5 font-semibold ${months === k ? "bg-brand text-white" : "bg-paper text-muted hover:text-heading"}`}>
                {k} bulan
              </a>
            ))}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map(({ icon: Icon, label, value, sub, tone }) => (
            <div key={label} className="rounded-xl border border-line p-4">
              <Icon className="h-5 w-5 text-gold" />
              <p className={`mt-2 text-xl font-bold lg:text-2xl ${tone ?? "text-heading"}`}>{value}</p>
              <p className="mt-0.5 text-xs font-semibold text-heading">{label}</p>
              <p className="text-[11px] text-muted">{sub}</p>
            </div>
          ))}
        </div>
        {!isNow && (
          <p className="mt-3 text-xs text-muted">
            Melihat {monthLabel(sel.m, true)}. <Link href={`?n=${months}`} className="font-semibold text-brand">Kembali ke bulan ini</Link>
          </p>
        )}
      </section>

      <section className="card p-5 lg:p-6">
        <h3 className="font-bold text-heading">Member</h3>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-6">
          {memberTiles.map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl bg-paper p-3">
              <Icon className="h-4 w-4 text-gold" />
              <p className="mt-1.5 text-lg font-bold text-heading">{typeof value === "number" ? value.toLocaleString("id-ID") : value}</p>
              <p className="text-[11px] text-muted">{label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr><th className="py-2 font-semibold">Paket aktif</th><th className="font-semibold">Bulanan</th><th className="font-semibold">Tahunan</th><th className="font-semibold">Diberi admin</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr><td className="py-2 font-semibold text-heading">Plus</td><td>{mem.plus_monthly}</td><td>{mem.plus_yearly}</td><td className="text-muted">{mem.plus_granted}</td></tr>
              <tr><td className="py-2 font-semibold text-heading">Pro AI</td><td>{mem.pro_monthly}</td><td>{mem.pro_yearly}</td><td className="text-muted">{mem.pro_granted}</td></tr>
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-muted">&quot;Diberi admin&quot; = paket diberikan lewat Admin &gt; Pengguna tanpa pembayaran, tidak dihitung sebagai pemasukan.</p>
        </div>
      </section>

      <section className="card p-5 lg:p-6">
        <h3 className="font-bold text-heading">Rincian {monthLabel(sel.m, true)}</h3>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-success">Uang masuk</p>
            <ul className="mt-2 divide-y divide-line text-sm">
              {breakdown.map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3 py-2"><span className="text-muted">{k}</span><b className="text-heading">{idr(v)}</b></li>
              ))}
              <li className="flex justify-between gap-3 py-2"><span className="font-semibold text-heading">Total pemasukan</span><b className="text-heading">{idr(sel.revenue)}</b></li>
            </ul>
            <p className="mt-2 text-[11px] text-muted">
              Sudah setelah potongan kupon: {idr(sel.discount)} dari {sel.coupon_orders} pembayaran pakai kupon. Detail kupon & sumber pendaftar ada di{" "}
              <Link href="/admin/sumber" className="font-semibold text-brand">Admin &gt; Sumber</Link>.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-danger">Biaya (perkiraan)</p>
            <ul className="mt-2 divide-y divide-line text-sm">
              {minus.map(([k, v, hint]) => (
                <li key={k} className="flex justify-between gap-3 py-2">
                  <span className="text-muted">{k}{hint && <span className="block text-[11px]">{hint}</span>}</span>
                  <b className="text-heading">{idr(v)}</b>
                </li>
              ))}
              <li className="flex justify-between gap-3 py-2"><span className="font-semibold text-heading">Untung bersih</span><b className={sel.net < 0 ? "text-danger" : "text-success"}>{idr(sel.net)}</b></li>
            </ul>
            <p className="mt-2 text-[11px] text-muted">Komisi affiliate yang sudah ditransfer bulan ini: {idr(sel.payouts)}.</p>
          </div>
        </div>
      </section>

      <section className="card p-5 lg:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-bold text-heading">Tren per bulan</h3>
          <p className="text-xs text-muted">
            {months} bulan: pemasukan <b className="text-heading">{idr(total.revenue)}</b> · untung bersih <b className={total.net < 0 ? "text-danger" : "text-success"}>{idr(total.net)}</b>
          </p>
        </div>
        <p className="mt-1 text-[11px] text-muted">Batang abu = pemasukan, batang hijau/merah = untung/rugi bersih. Ketuk bulan untuk melihat rinciannya.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-2 font-semibold">Bulan</th>
                <th className="w-[34%] font-semibold">Pemasukan vs untung</th>
                <th className="text-right font-semibold">Pemasukan</th>
                <th className="text-right font-semibold">Biaya</th>
                <th className="text-right font-semibold">Untung bersih</th>
                <th className="text-right font-semibold">Member baru</th>
                <th className="text-right font-semibold">Pembeli baru</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...rows].reverse().map((r) => (
                <tr key={r.m} className={r.m === sel.m ? "bg-gold-soft/50" : ""}>
                  <td className="py-2"><Link href={`?n=${months}&bulan=${r.m}`} className="font-semibold text-brand">{monthLabel(r.m)}</Link></td>
                  <td className="pr-4" title={`${monthLabel(r.m, true)}: pemasukan ${idr(r.revenue)}, untung bersih ${idr(r.net)}`}>
                    <div className="h-2 rounded-r bg-line" style={{ width: `${(r.revenue / maxAbs) * 100}%` }} />
                    <div className={`mt-0.5 h-2 rounded-r ${r.net < 0 ? "bg-danger" : "bg-success"}`} style={{ width: `${(Math.abs(r.net) / maxAbs) * 100}%` }} />
                  </td>
                  <td className="text-right text-heading">{idr(r.revenue)}</td>
                  <td className="text-right text-muted">{idr(r.costs)}</td>
                  <td className={`text-right font-semibold ${r.net < 0 ? "text-danger" : "text-success"}`}>{idr(r.net)}</td>
                  <td className="text-right text-muted">{r.new_users}</td>
                  <td className="text-right text-muted">{r.new_payers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-muted">Biaya tetap memakai daftar biaya sekarang untuk semua bulan (perkiraan).</p>
      </section>

      <section className="card p-5 lg:p-6">
        <h3 className="font-bold text-heading">Daftar biaya</h3>
        <p className="mt-1 text-sm text-muted">
          Isi biaya langganan Anda di sini supaya untung bersih makin tepat. Total biaya tetap sekarang <b className="text-heading">{idr(rates.fixed)}</b>/bulan
          {rates.percent > 0 && <> + {rates.percent.toLocaleString("id-ID")}% dari pemasukan</>}.
        </p>
        <ul className="mt-4 space-y-3">
          {costs.map((c) => (
            <li key={c.id} className="rounded-xl border border-line p-3">
              <form action={saveCost} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="min-w-[180px] flex-1 text-xs text-muted">Nama
                  <input name="name" defaultValue={c.name} className="input mt-1 w-full" required maxLength={80} />
                </label>
                <label className="w-32 text-xs text-muted">Nominal
                  <input name="amount" defaultValue={String(c.amount)} inputMode="decimal" className="input mt-1 w-full" />
                </label>
                <label className="w-40 text-xs text-muted">Satuan
                  <select name="per" defaultValue={c.per} className="input mt-1 w-full">
                    {Object.entries(PER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 pb-2 text-xs text-muted">
                  <input type="checkbox" name="active" defaultChecked={c.active} /> Dihitung
                </label>
                <input type="hidden" name="note" value={c.note ?? ""} />
                <button className="btn-primary px-3 py-2 text-xs">Simpan</button>
                <button formAction={deleteCost} data-confirm="Yakin hapus biaya ini?" className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-muted hover:text-danger">Hapus</button>
              </form>
              {c.note && <p className="mt-1.5 text-[11px] text-muted">{c.note}</p>}
            </li>
          ))}
        </ul>
        <form action={saveCost} className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-paper p-3">
          <label className="min-w-[180px] flex-1 text-xs text-muted">Biaya baru
            <input name="name" placeholder="Mis. Iklan TikTok, gaji admin" className="input mt-1 w-full" required maxLength={80} />
          </label>
          <label className="w-32 text-xs text-muted">Nominal
            <input name="amount" placeholder="0" inputMode="decimal" className="input mt-1 w-full" />
          </label>
          <label className="w-40 text-xs text-muted">Satuan
            <select name="per" defaultValue="month" className="input mt-1 w-full">
              {Object.entries(PER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <input type="hidden" name="active" value="on" />
          <button className="btn-primary px-3 py-2 text-xs">+ Tambah</button>
        </form>
        <form action={saveUsdRate} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="w-48 text-xs text-muted">Kurs dolar (Rp per US$) untuk biaya AI
            <input name="usd_idr_rate" defaultValue={String(usdRate)} inputMode="numeric" className="input mt-1 w-full" />
          </label>
          <button className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-heading">Simpan kurs</button>
        </form>
      </section>

      <p className="text-xs text-muted">
        Semua angka biaya dan untung adalah perkiraan. Pemasukan dihitung dari pesanan yang sudah lunas (QRIS otomatis maupun ditandai lunas manual). Biaya AI dihitung dari token yang
        tercatat. Halaman ini hanya bisa dibuka Super Admin.
      </p>
    </div>
  );
}
