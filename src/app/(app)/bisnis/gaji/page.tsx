import Link from "next/link";
import { Go } from "@/components/go";
import { Crown, FileText, Lock, Wallet } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { NeedSql } from "@/components/shop/need-sql";
import { NoAccess } from "@/components/shop/no-access";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { aiConfigured } from "@/lib/ai";
import { canShop, getMyShop } from "@/lib/shop-server";
import { getKasbon, getRuns, getShopDebtBook, getStaff } from "@/lib/payroll-server";
import { periodLabel } from "@/lib/payroll";
import { rupiah, todayJakarta } from "@/lib/format";
import { startRun, toggleStaff } from "@/app/actions/gaji";
import { StaffForm } from "./staff-form";
import { getTeamPeople } from "@/lib/biz-team";
import { PayAiInsight } from "./ai-insight";

export const metadata = { title: "Gaji · Bisnisku" };

/** Contoh slip untuk akun yang belum Plus (Gratis tetap melihat apa yang ditawarkan). */
function Preview() {
  return (
    <>
      <PageHeader eyebrow="Bisnisku" title="Penggajian & slip gaji" desc="Hitung gaji karyawan, bayar sekali tekan, slip PDF langsung sampai ke HP karyawan." />
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <p className="eyebrow">Contoh slip</p>
          <p className="mt-1 font-bold text-heading">Rina · Kasir · Desember 2026</p>
          <ul className="mt-3 space-y-1 text-sm">
            {[["Gaji pokok", 2500000], ["Tunjangan", 300000], ["Lembur (8 jam)", 200000], ["Kasbon", -250000], ["BPJS Kesehatan", -50000]].map(([l, a]) => (
              <li key={l as string} className="flex justify-between"><span>{l}</span><span className={Number(a) < 0 ? "text-danger" : ""}>{rupiah(Number(a))}</span></li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between rounded-xl bg-brand px-3 py-2 font-bold text-white"><span>Gaji bersih</span><span>{rupiah(2700000)}</span></p>
        </section>
        <section className="card p-5 text-sm text-muted">
          <ul className="space-y-2">
            <li>✓ Saran lembur & bonus dari jam kerja dan tugas selesai di Aktivitas (semua angka tetap bisa diubah).</li>
            <li>✓ Kasbon, PPh 21, BPJS sebagai potongan.</li>
            <li>✓ Bayar sekali tekan, otomatis tercatat di Keuangan.</li>
            <li>✓ Slip PDF + pemberitahuan ke HP karyawan. Karyawan akun Gratis tetap menerima slipnya.</li>
          </ul>
          <p className="mt-3 flex items-center gap-1 font-semibold text-heading"><Lock className="h-4 w-4 text-brand" /> Plus sampai 10 karyawan · Pro AI tanpa batas + insight AI</p>
          <Link href="/paket" className="btn-gold mt-4"><Crown className="h-4 w-4" /> Buka dengan Plus</Link>
        </section>
      </div>
    </>
  );
}

export default async function GajiPage() {
  const [{ ready, shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  const plus = account.plan === "plus" || isAdmin(account.role);
  if (access.owner ? !plus : !canShop(access, "gaji")) return access.owner ? <Preview /> : <NoAccess what="Gaji" />;
  const [staff, runs, limit, kasbon, debtBook, team] = await Promise.all([getStaff(shop.id), getRuns(shop.id), getLimit("payroll"), getKasbon(shop.id), getShopDebtBook(shop.id), access.owner ? getTeamPeople(shop.id) : null]);
  if (staff === null) return <NeedSql n="099" />;
  const active = staff.filter((s) => s.active);
  // Anggota tim bisnis (Aktivitas terhubung + operator) yang belum jadi karyawan.
  const staffUsers = new Set(staff.map((s) => s.username).filter(Boolean));
  const fromTeam = (team ?? []).filter((p) => p.username && !staffUsers.has(p.username)).map((p) => ({ username: p.username as string, name: p.full_name || (p.username as string) }));
  const month = todayJakarta().slice(0, 7);
  const paid = runs.filter((r) => r.status === "paid").slice(0, 6).reverse();
  const max = Math.max(1, ...paid.map((r) => r.total));
  const pro = access.owner && aiConfigured() && (account.tier === "pro" || isAdmin(account.role));
  return (
    <>
      <PageHeader eyebrow={shop.name} title="Penggajian" desc="Semua angka bisa diubah. Saran dari jam kerja & tugas hanya bantuan. Data gaji rahasia: hanya Anda (dan operator berperan Gaji) yang melihat semua slip." />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold text-heading"><Wallet className="h-4 w-4 text-gold" /> Gaji bulan ini</h2>
            <form action={startRun} className="mt-3 flex flex-wrap items-end gap-2">
              <label className="text-xs text-muted">Periode<input type="month" name="period" defaultValue={month} className="input mt-1" /></label>
              <button className="btn-primary" disabled={!active.length}>Buka / siapkan gaji</button>
            </form>
            {!active.length && <p className="mt-2 text-xs text-muted">Tambahkan karyawan dulu di bagian Karyawan.</p>}
            {runs.length > 0 && (
              <ul className="mt-4 divide-y divide-line">
                {runs.map((r) => (
                  <li key={r.id}>
                    <Link href={`/bisnis/gaji/${r.period}`} className="flex items-center gap-3 py-3 hover:text-brand">
                      <FileText className="h-4 w-4 text-gold" />
                      <span className="flex-1 text-sm font-semibold">{periodLabel(r.period)}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.status === "paid" ? "bg-success/10 text-success" : "bg-gold-soft text-heading"}`}>{r.status === "paid" ? "Dibayar" : "Draf"}</span>
                      {r.status === "paid" && <span className="text-sm font-bold text-heading">{rupiah(r.total)}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {paid.length > 1 && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Tren biaya gaji</h2>
              <div className="mt-3 flex h-28 items-end gap-2">
                {paid.map((r) => (
                  <div key={r.id} className="flex flex-1 flex-col items-center gap-1">
                    <div className="w-full rounded-t-lg bg-brand/80" style={{ height: `${Math.max(6, (r.total / max) * 100)}%` }} title={rupiah(r.total)} />
                    <span className="text-[10px] text-muted">{periodLabel(r.period).slice(0, 3)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4"><PayAiInsight pro={pro} /></div>
            </section>
          )}
        </div>
        <section className="card p-5">
          <h2 className="font-bold text-heading">Karyawan ({active.length}{limit !== null ? `/${limit}` : ""})</h2>
          <ul className="mt-2 divide-y divide-line">
            {staff.map((s) => (
              <li key={s.id} className={`py-3 ${s.active ? "" : "opacity-60"}`}>
                <div className="flex items-start gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-heading">{s.name}</span>
                    <span className="block text-xs text-muted">{s.position || "Karyawan"} · {rupiah(s.base + s.allowance)}/bln{s.username ? ` · @${s.username}` : " · belum terhubung akun"}</span>
                  </span>
                  <form action={toggleStaff}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="on" value={s.active ? "0" : "1"} />
                    <button className="text-xs font-semibold text-muted hover:text-brand">{s.active ? "Nonaktifkan" : "Aktifkan"}</button>
                  </form>
                </div>
                {(!!kasbon.get(s.id) || (debtBook && s.active)) && (
                  <p className="mt-1 text-xs text-muted">
                    {kasbon.get(s.id) ? <>Sisa kasbon <b className="text-heading">{rupiah(kasbon.get(s.id) ?? 0)}</b> </> : null}
                    {debtBook && s.active && <Link href={`/keuangan/tagihan?b=${debtBook}&baru=lend&jenis=karyawan&staf=${s.id}#tambah`} className="font-semibold text-brand">+ Beri kasbon</Link>}
                  </p>
                )}
                <StaffForm staff={s} />
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-line pt-3">
            <p className="text-sm font-bold text-heading">Tambah karyawan</p>
            <StaffForm people={fromTeam} />
          </div>
          {limit !== null && <p className="mt-2 text-xs text-muted">Paket Anda: sampai {limit} karyawan aktif. Pro AI: tanpa batas.</p>}
        </section>
      </div>
    </>
  );
}
