import { CheckCircle2, Trash2 } from "lucide-react";
import { deleteCost, deletePayment, setDealState } from "@/app/actions/project-money";
import { PendingButton } from "@/components/pending-button";
import { ProgressBar } from "@/components/ui";
import { CostForm, DealForm, DreamSplitForm, PaymentForm, ReminderBox, SaveDreamsForm } from "@/components/team/project-money-forms";
import { getDreams } from "@/lib/data";
import { getPockets } from "@/lib/finance-server";
import { CATEGORIES } from "@/lib/finance";
import { rupiah, tanggalPendek, todayJakarta } from "@/lib/format";
import { getDeal } from "@/lib/project-money-server";
import { CLIENT_LABEL, PAY_LABEL, suggestSplit } from "@/lib/project-money";

/**
 * Tab Keuangan project (hanya pemilik): nilai, biaya, laba bersih, pembayaran, pembagian untuk mimpi, pengingat WA.
 * Project tetap "berjalan" sampai pemilik mengonfirmasi selesai & lunas.
 */
export async function ProjectMoney({ ws, name, ownerName, allDone, openTasks }: { ws: string; name: string; ownerName: string; allDone: boolean; openTasks: number }) {
  const data = await getDeal(ws);
  if (!data) return <p className="card p-5 text-sm text-muted">Keuangan project aktif setelah SQL 033 dijalankan.</p>;
  const { deal, costs, payments, dreams: split, sum } = data;
  const today = todayJakarta();
  const [dreams, pockets] = await Promise.all([getDreams(), getPockets()]);
  const myPockets = pockets.filter((p) => p.own !== false).map((p) => ({ id: p.id, name: `${p.wallet === "business" ? "🏪" : "👤"} ${p.name}` }));
  const active = dreams.filter((d) => d.status === "active");
  const dreamOpts = active.map((d) => ({
    id: d.id,
    name: d.title,
    hint: d.target_amount ? `· kurang ${rupiah(Math.max(0, Number(d.target_amount) - Number(d.saved_amount)))}` : "",
  }));
  const suggestion = suggestSplit(active, sum.net, today);
  const workDone = !!deal?.work_done_at || (allDone && openTasks === 0);
  const closed = !!deal?.closed_at;
  const tone = sum.status === "paid" ? "bg-success/10 text-success" : sum.status === "partial" ? "bg-gold-soft text-brand" : sum.status === "unpaid" ? "bg-danger/10 text-danger" : "bg-paper text-muted";
  const hour = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }));
  const pocketName = (id: string | null) => myPockets.find((p) => p.id === id)?.name ?? "Kantong";

  return (
    <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
      <div className="space-y-5 lg:col-span-3">
        {/* Ringkasan */}
        <section className="card p-5 lg:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-bold text-heading">Keuangan project</h2>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{PAY_LABEL[sum.status]}</span>
            {closed && <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-bold text-success">Project selesai</span>}
          </div>
          <p className="mt-0.5 text-xs text-muted">🔒 Hanya Anda (pemilik) yang bisa melihat bagian ini. Anggota lain tidak melihat angka apa pun.</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted">Nilai project</dt>
              <dd className="font-bold text-heading">{rupiah(sum.value)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Total biaya</dt>
              <dd className="font-bold text-heading">{rupiah(sum.cost)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Laba bersih</dt>
              <dd className={`font-bold ${sum.net < 0 ? "text-danger" : "text-success"}`}>
                {rupiah(sum.net)} {sum.value > 0 && <span className="text-xs font-semibold text-muted">({sum.margin}%)</span>}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Belum dibayar</dt>
              <dd className={`font-bold ${sum.left > 0 ? "text-danger" : "text-heading"}`}>{rupiah(sum.left)}</dd>
            </div>
          </dl>
          {sum.value > 0 && (
            <div className="mt-4">
              <ProgressBar value={Math.min(100, Math.round((sum.paid / sum.value) * 100))} tone="brand" />
              <p className="mt-1 text-xs text-muted">
                Sudah diterima {rupiah(sum.paid)} dari {rupiah(sum.value)}
                {deal?.pay_due ? ` · perkiraan dibayar ${tanggalPendek(deal.pay_due)}` : ""}
              </p>
            </div>
          )}
          {workDone && sum.status !== "paid" && sum.value > 0 && (
            <p className="mt-4 rounded-xl bg-gold-soft px-3 py-2 text-sm text-heading">
              ✅ Pekerjaan sudah selesai. Project tetap tampil sebagai <b>berjalan</b> sampai pembayarannya lunas. Pakai tombol <b>Ingatkan pembayaran</b> di bawah bila perlu.
            </p>
          )}
          {!closed && sum.status === "paid" && (
            <form action={setDealState} className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-success/5 p-3">
              <input type="hidden" name="ws" value={ws} />
              <input type="hidden" name="what" value="closed" />
              <p className="flex-1 text-sm text-heading">Sudah lunas{workDone ? " dan pekerjaan selesai" : ""}. Tandai project ini selesai?</p>
              <PendingButton className="btn-primary px-4 py-2 text-sm">
                <CheckCircle2 className="h-4 w-4" /> Konfirmasi selesai
              </PendingButton>
            </form>
          )}
          {closed && (
            <form action={setDealState} className="mt-3">
              <input type="hidden" name="ws" value={ws} />
              <input type="hidden" name="what" value="closed" />
              <input type="hidden" name="off" value="1" />
              <PendingButton className="text-xs font-semibold text-muted hover:underline">Buka lagi project ini</PendingButton>
            </form>
          )}
        </section>

        {/* Biaya */}
        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Rincian biaya</h2>
          <p className="mt-0.5 text-xs text-muted">Transport, tim support, konsumsi, bahan, sewa alat, dll. Biaya yang sudah dibayar dari kantong ikut tercatat di laporan keuangan.</p>
          {costs.length > 0 && (
            <ul className="mt-3 divide-y divide-line">
              {costs.map((c) => (
                <li key={c.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-heading">{c.label}</span>
                    <span className="text-xs text-muted">{c.tx_id ? "✓ sudah dibayar, tercatat di keuangan" : "perkiraan / belum dibayar"}</span>
                  </span>
                  <span className="font-semibold text-heading">{rupiah(c.amount)}</span>
                  <form action={deleteCost} data-confirm="Yakin hapus biaya ini?">
                    <input type="hidden" name="ws" value={ws} />
                    <input type="hidden" name="id" value={c.id} />
                    <PendingButton className="p-1 text-muted hover:text-danger" aria-label="Hapus biaya">
                      <Trash2 className="h-4 w-4" />
                    </PendingButton>
                  </form>
                </li>
              ))}
              <li className="flex justify-between py-2 text-sm font-bold text-heading">
                <span>Total biaya</span>
                <span>{rupiah(sum.cost)}</span>
              </li>
            </ul>
          )}
          <CostForm ws={ws} pockets={myPockets} categories={CATEGORIES.business.out.map((c) => ({ key: c.key, label: `${c.emoji} ${c.label}` }))} />
        </section>

        {/* Pembayaran */}
        <section className="card p-5 lg:p-6">
          <h2 className="font-bold text-heading">Pembayaran masuk</h2>
          <p className="mt-0.5 text-xs text-muted">Catat DP atau pelunasan. Uangnya otomatis masuk ke kantong yang dipilih sebagai uang masuk.</p>
          {payments.length > 0 && (
            <ul className="mt-3 divide-y divide-line">
              {payments.map((p) => (
                <li key={p.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-heading">{rupiah(p.amount)}</span>
                    <span className="text-xs text-muted">
                      {tanggalPendek(p.paid_on)} · {pocketName(p.pocket_id)}
                      {p.note ? ` · ${p.note}` : ""}
                    </span>
                  </span>
                  <form action={deletePayment} data-confirm="Yakin hapus pembayaran ini?">
                    <input type="hidden" name="ws" value={ws} />
                    <input type="hidden" name="id" value={p.id} />
                    <PendingButton className="p-1 text-muted hover:text-danger" aria-label="Hapus pembayaran">
                      <Trash2 className="h-4 w-4" />
                    </PendingButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {sum.status !== "paid" && <PaymentForm ws={ws} pockets={myPockets} left={sum.left} today={today} />}
        </section>
      </div>

      <aside className="space-y-5 lg:col-span-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold text-heading">Klien & nilai project</h2>
          {deal?.client_name && (
            <p className="mb-3 rounded-xl bg-paper px-3 py-2 text-sm text-ink">
              {CLIENT_LABEL[deal.client_type]}: <b>{deal.client_name}</b>
              {deal.pic_name ? ` · PIC ${deal.pic_name}` : ""}
            </p>
          )}
          <DealForm ws={ws} deal={deal} />
        </section>

        <section className="card p-5">
          <h2 className="font-bold text-heading">Laba ini untuk mimpi apa?</h2>
          <p className="mt-0.5 mb-3 text-xs text-muted">Boleh lebih dari 1 mimpi. Totalnya harus sama dengan laba bersih ({rupiah(sum.net)}).</p>
          {sum.net <= 0 ? (
            <p className="text-sm text-muted">Isi nilai project dan biaya dulu, supaya laba bersihnya terlihat.</p>
          ) : dreamOpts.length === 0 ? (
            <p className="text-sm text-muted">Anda belum punya mimpi aktif. Tulis mimpi dulu di menu Mimpi.</p>
          ) : deal?.dreams_saved_at ? (
            <ul className="space-y-1 text-sm">
              {split.map((s) => (
                <li key={s.dream_id}>
                  ✓ {active.find((d) => d.id === s.dream_id)?.title ?? "Mimpi"}: <b>{rupiah(s.amount)}</b>
                </li>
              ))}
              <li className="text-xs text-muted">Sudah disisihkan ke tabungan mimpi.</li>
            </ul>
          ) : (
            <>
              <DreamSplitForm ws={ws} net={sum.net} dreams={dreamOpts} current={split} suggestion={split.length ? [] : suggestion} />
              {sum.status === "paid" && split.length > 0 && <SaveDreamsForm ws={ws} pockets={myPockets} />}
            </>
          )}
        </section>

        {sum.value > 0 && sum.status !== "paid" && (
          <section className="card p-5">
            <h2 className="font-bold text-heading">Ingatkan pembayaran</h2>
            <p className="mt-0.5 mb-3 text-xs text-muted">
              Pesan sopan siap kirim ke PIC lewat WhatsApp. {deal?.reminded_at ? `Terakhir diingatkan ${tanggalPendek(deal.reminded_at.slice(0, 10))}.` : ""}
            </p>
            <ReminderBox
              ws={ws}
              template={deal?.reminder_template ?? null}
              wa={deal?.pic_wa ?? null}
              vars={{ pic: deal?.pic_name ?? null, client: deal?.client_name ?? null, project: name, left: sum.left, total: sum.value, due: deal?.pay_due ?? null, owner: ownerName, done: workDone, hour }}
            />
          </section>
        )}
      </aside>
    </div>
  );
}
