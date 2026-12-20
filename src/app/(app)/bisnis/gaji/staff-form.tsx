"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Pencil } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { saveStaff } from "@/app/actions/gaji";
import type { PayStaff } from "@/lib/payroll";

/** Tambah / ubah karyawan. Username opsional: bila diisi, slip tampil di Profil karyawan. */
export function StaffForm({ staff }: { staff?: PayStaff }) {
  const [state, action] = useActionState(saveStaff, undefined);
  const [open, setOpen] = useState(!staff);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-brand"><Pencil className="inline h-3 w-3" /> Ubah</button>
    );
  return (
    <form action={action} className="mt-2 grid gap-2 sm:grid-cols-2">
      {staff && <input type="hidden" name="id" value={staff.id} />}
      <input name="name" defaultValue={staff?.name} placeholder="Nama karyawan" className="input" required />
      <input name="position" defaultValue={staff?.position ?? ""} placeholder="Jabatan (mis. Kasir)" className="input" />
      <label className="text-xs text-muted">Gaji pokok / bulan<input name="base" inputMode="numeric" defaultValue={staff?.base || ""} placeholder="0" className="input mt-1" /></label>
      <label className="text-xs text-muted">Tunjangan tetap / bulan<input name="allowance" inputMode="numeric" defaultValue={staff?.allowance || ""} placeholder="0" className="input mt-1" /></label>
      <label className="text-xs text-muted sm:col-span-2">Username EClub (opsional, supaya slip masuk ke Profil-nya)<input name="username" defaultValue={staff?.username ?? ""} placeholder="mis. budi.kasir" className="input mt-1" autoComplete="off" /></label>
      {state?.error && <p className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      {state?.message && <p className="text-sm text-success sm:col-span-2">{state.message}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <SubmitButton>{staff ? "Simpan" : "Tambah karyawan"}</SubmitButton>
        {staff && <button type="button" onClick={() => setOpen(false)} className="btn-ghost">Tutup</button>}
      </div>
    </form>
  );
}
