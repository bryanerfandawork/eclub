import Link from "next/link";
import { notFound } from "next/navigation";
import { Go } from "@/components/go";
import { ArrowLeft, Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { NoAccess } from "@/components/shop/no-access";
import { getAccount, isAdmin } from "@/lib/plans";
import { canShop, getMyShop } from "@/lib/shop-server";
import { getKasbon, getRun, getSuggest } from "@/lib/payroll-server";
import { getBooks, getPockets } from "@/lib/finance-server";
import { periodLabel } from "@/lib/payroll";
import { rupiah, todayJakarta } from "@/lib/format";
import { deleteRun, setRunDue } from "@/app/actions/gaji";
import { SlipEditor } from "./slip-editor";
import { PayForm } from "./pay-form";

export const metadata = { title: "Gaji bulanan · Bisnisku" };

export default async function GajiBulanPage({ params }: { params: Promise<{ period: string }> }) {
  const { period } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) notFound();
  const [{ shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!shop) return <Go to="/bisnis" />;
  const plus = account.plan === "plus" || isAdmin(account.role);
  if (access.owner ? !plus : !canShop(access, "gaji")) return access.owner ? <Go to="/bisnis/gaji" /> : <NoAccess what="Gaji" />;
  const { run, slips } = await getRun(shop.id, period);
  if (!run) return <Go to="/bisnis/gaji" />;
  const draft = run.status === "draft";
  const [kasbon, hints, pockets, books] = await Promise.all([
    draft ? getKasbon(shop.id) : Promise.resolve(new Map<string, number>()),
    draft ? getSuggest(shop.id, period) : Promise.resolve([]),
    draft && access.owner ? getPockets() : Promise.resolve([]),
    draft && access.owner ? getBooks() : Promise.resolve([]),
  ]);
  const bookName = (id?: string | null) => (id ? books.find((b) => b.id === id)?.name ?? "Buku" : "Pribadi");
  const opts = pockets
    .filter((p) => p.own !== false || p.book_id)
    .sort((a, b) => Number(b.id === shop.pocket_id) - Number(a.id === shop.pocket_id) || Number(b.wallet === "business") - Number(a.wallet === "business"))
    .map((p) => ({ id: p.id, label: `${p.name} · ${p.wallet === "business" ? bookName(p.book_id) : "Pribadi"}` }));
  const total = slips.reduce((n, s) => n + s.net, 0);
  return (
    <>
      <Link href="/bisnis/gaji" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Penggajian</Link>
      <PageHeader eyebrow={shop.name} title={`Gaji ${periodLabel(period)}`} desc={draft ? "Periksa dan ubah setiap slip, simpan, lalu bayar. Angka saran tidak mengikat." : `Dibayar ${run.paid_at ? new Date(run.paid_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" }) : ""}${run.pocket_name ? ` dari ${run.pocket_name}` : ""}.`} />
      <p className="mb-4 rounded-2xl bg-brand px-4 py-3 text-white"><span className="text-sm text-white/80">Total gaji bersih {slips.length} orang</span><b className="block text-2xl">{rupiah(draft ? total : run.total)}</b></p>
      {draft && run.due_date !== undefined && (
        <form action={setRunDue} className="mb-4 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white p-3 text-sm">
          <input type="hidden" name="id" value={run.id} />
          <label className="min-w-0 flex-1 text-xs text-muted">Tanggal gajian<input type="date" name="due" defaultValue={run.due_date ?? ""} className="input mt-1" /></label>
          <SubmitButton className="btn-ghost">Simpan</SubmitButton>
          <p className="w-full text-xs text-muted">Diisi: Anda diingatkan 3 hari dan 1 hari sebelumnya, lalu di hari gajian. Selama belum dibayar, gaji ini terhitung sebagai utang usaha.</p>
        </form>
      )}
      {draft ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {slips.map((s) => <SlipEditor key={s.id} slip={s} hint={hints.find((h) => h.staff_id === s.staff_id)} kasbon={s.staff_id ? kasbon.get(s.staff_id) : 0} />)}
        </div>
      ) : (
        <ul className="card divide-y divide-line">
          {slips.map((s) => (
            <li key={s.id} className="flex items-center gap-3 p-4">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-heading">{s.name}</span><span className="text-xs text-muted">{s.position || "Karyawan"}</span></span>
              <span className="font-bold text-heading">{rupiah(s.net)}</span>
              <a href={`/api/gaji/slip/${s.id}`} className="btn-ghost text-sm"><Download className="h-4 w-4" /> Slip</a>
            </li>
          ))}
        </ul>
      )}
      {draft && (
        <section className="card mt-5 p-5">
          {access.owner ? (
            <>
              <h2 className="font-bold text-heading">Bayar gaji</h2>
              <p className="mt-1 mb-3 text-sm text-muted">Simpan semua slip dulu. Setelah dibayar: tercatat sebagai uang keluar &quot;Gaji karyawan&quot;, slip PDF terbit, dan karyawan yang terhubung akun diberi tahu lewat HP & WhatsApp (tanpa menyebut nominal).</p>
              <PayForm id={run.id} total={total} pockets={opts} today={todayJakarta()} />
            </>
          ) : (
            <p className="text-sm text-muted">Slip sudah siap? Minta pemilik bisnis menekan Bayar.</p>
          )}
          <form action={deleteRun} data-confirm="Yakin hapus draf gaji bulan ini?" className="mt-4 border-t border-line pt-3">
            <input type="hidden" name="id" value={run.id} />
            <button className="text-xs font-semibold text-danger">Hapus draf</button>
          </form>
        </section>
      )}
    </>
  );
}
