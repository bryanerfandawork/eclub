"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { deleteReminder, doneReminder, skipReminder, snoozeReminder, toggleReminder } from "@/app/actions/reminder";
import { useActionState } from "@/lib/action-state";
import { useCheer } from "@/components/toast";
import { FormMessage } from "@/components/ui";
import { MoneyInput } from "@/components/money-input";
import { DriveField } from "@/components/drive-field";
import { DRIVE_FOLDER } from "@/lib/drive";
import { catList, scopeCats, type BookKind, type CustomCat, type Wallet } from "@/lib/finance";
import type { Reminder } from "@/lib/reminder";
import type { FormState } from "@/app/actions/auth";

export type PayPocket = { id: string; name: string; wallet: Wallet; book_id: string | null; bookKind: BookKind | null };

/** Tombol Selesai. Bila ada uangnya: tanya nominal, rekening, kategori, tanggal, dan bukti. */
export function DoneBox({ r, pockets, cats, today, smart }: { r: Reminder; pockets: PayPocket[]; cats: CustomCat[]; today: string; smart: boolean }) {
  const [done, doneAction] = useActionState<FormState, FormData>(doneReminder, {});
  useCheer(done, "umum");
  const [skip, skipAction] = useActionState<FormState, FormData>(skipReminder, {});
  const [snooze, snoozeAction] = useActionState<FormState, FormData>(snoozeReminder, {});
  const mine = pockets.filter((p) => (r.is_business ? p.wallet === "business" : p.wallet === "personal"));
  const [pocketId, setPocketId] = useState(pockets.find((p) => p.id === r.pocket_id)?.id ?? (mine[0] ?? pockets[0])?.id ?? "");
  const [record, setRecord] = useState(r.flow !== "none");
  const pocket = pockets.find((p) => p.id === pocketId);
  const wallet: Wallet = pocket?.wallet ?? (r.is_business ? "business" : "personal");
  const list = r.flow === "none" ? [] : catList(wallet, r.flow, pocket?.bookKind, scopeCats(cats, pocket?.book_id ?? null));
  const hidden = (
    <>
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="due" value={r.due_date} />
    </>
  );
  return (
    <div id="selesai" className="card scroll-mt-24 p-5">
      <form action={doneAction} className="space-y-3">
        {hidden}
        {r.flow !== "none" && (
          <>
            <label className="flex items-center gap-2 text-sm font-semibold text-heading">
              <input type="checkbox" name="record" checked={record} onChange={(e) => setRecord(e.target.checked)} /> Catat di Keuangan
            </label>
            {record ? (
              <div className="space-y-3">
                <MoneyInput key={r.due_date} name="amount" defaultValue={r.amount ?? 0} placeholder="Nominal" />
                <label className="block text-sm font-semibold text-heading">
                  {r.flow === "out" ? "Dibayar dari mana?" : "Masuk ke mana?"}
                  {pockets.length ? (
                    <select name="pocket_id" className="input mt-1" value={pocketId} onChange={(e) => setPocketId(e.target.value)}>
                      {pockets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.wallet === "business" ? "(usaha)" : ""}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="mt-1 block text-xs font-normal text-muted">Belum ada kantong. Buat dulu di menu Keuangan, atau matikan &quot;Catat di Keuangan&quot;.</span>
                  )}
                </label>
                <input type="hidden" name="wallet" value={wallet} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-heading">
                    Kategori
                    <select key={wallet} name="fin_category" className="input mt-1" defaultValue={list.some((c) => c.key === r.fin_category) ? r.fin_category! : "lain"}>
                      {list.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.emoji} {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-heading">
                    Tanggal
                    <input type="date" name="tx_date" className="input mt-1" defaultValue={today} />
                  </label>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted">Uangnya tidak dicatat. Hanya pengingatnya yang ditandai selesai.</p>
            )}
          </>
        )}
        <DriveField name="proof_url" label="Pengingat - Bukti" folder={[DRIVE_FOLDER.keuangan]} placeholder="Tempel link bukti bayar (opsional)" />
        <FormMessage state={done} />
        <button className="btn-gold w-full">
          <Check className="h-4 w-4" /> Selesai
        </button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {smart && (
          <form action={snoozeAction}>
            {hidden}
            <button className="btn-ghost">Ingatkan besok</button>
          </form>
        )}
        {r.every !== "once" && (
          <form action={skipAction} data-confirm="Yakin lewati jatuh tempo kali ini?" data-confirm-ok="Lewati">
            {hidden}
            <button className="btn-ghost">Lewati kali ini</button>
          </form>
        )}
      </div>
      <FormMessage state={snooze?.message || snooze?.error ? snooze : skip} />
    </div>
  );
}

export function ReminderManage({ id, status }: { id: string; status: Reminder["status"] }) {
  const [state, action] = useActionState<FormState, FormData>(toggleReminder, {});
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <button className="btn-ghost">{status === "active" ? "Jeda" : "Aktifkan lagi"}</button>
        </form>
        <form action={deleteReminder} data-confirm="Yakin hapus pengingat ini? Catatan uang di Keuangan tidak ikut terhapus." data-confirm-ok="Hapus">
          <input type="hidden" name="id" value={id} />
          <button className="btn-ghost text-danger">Hapus</button>
        </form>
      </div>
      <FormMessage state={state} />
    </div>
  );
}
