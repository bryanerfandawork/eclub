"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Pencil } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { saveStaff } from "@/app/actions/gaji";
import type { PayStaff } from "@/lib/payroll";

/** Tambah / ubah karyawan. Username opsional: bila diisi, slip tampil di Profil karyawan. */
export function StaffForm({ staff, people = [] }: { staff?: PayStaff; /** Anggota tim bisnis yang belum jadi karyawan (pilih sekali ketuk). */ people?: { username: string; name: string }[] }) {
  const [state, action] = useActionState(saveStaff, undefined);
  const [open, setOpen] = useState(!staff);
  const [name, setName] = useState(staff?.name ?? "");
  const [user, setUser] = useState(staff?.username ?? "");
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-brand"><Pencil className="inline h-3 w-3" /> Ubah</button>
    );
  return (
    <form action={action} className="mt-2 grid gap-2 sm:grid-cols-2">
      {staff && <input type="hidden" name="id" value={staff.id} />}
      {people.length > 0 && (
        <div className="sm:col-span-2">
          <p className="text-xs text-muted">Pilih dari tim bisnis (nama & akun terisi sendiri):</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {people.map((p) => (
              <button key={p.username} type="button" onClick={() => { setName(p.name); setUser(p.username); }} className={`rounded-full border px-2.5 py-1 text-xs ${user === p.username ? "border-brand bg-brand/5 font-bold text-brand" : "border-line text-heading"}`}>{p.name}</button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">Karyawan tanpa akun EClub? Ketik namanya saja.</p>
        </div>
      )}
      <input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama karyawan" className="input" required />
      <input name="position" defaultValue={staff?.position ?? ""} placeholder="Jabatan (mis. Kasir)" className="input" />
      <label className="text-xs text-muted">Gaji pokok / bulan<input name="base" inputMode="numeric" defaultValue={staff?.base || ""} placeholder="0" className="input mt-1" /></label>
      <label className="text-xs text-muted">Tunjangan tetap / bulan<input name="allowance" inputMode="numeric" defaultValue={staff?.allowance || ""} placeholder="0" className="input mt-1" /></label>
      <label className="text-xs text-muted sm:col-span-2">Username EClub (opsional, supaya slip masuk ke Profil-nya)<input name="username" value={user} onChange={(e) => setUser(e.target.value)} placeholder="mis. budi.kasir" className="input mt-1" autoComplete="off" /></label>
      {state?.error && <p className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      {state?.message && <p className="text-sm text-success sm:col-span-2">{state.message}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <SubmitButton>{staff ? "Simpan" : "Tambah karyawan"}</SubmitButton>
        {staff && <button type="button" onClick={() => setOpen(false)} className="btn-ghost">Tutup</button>}
      </div>
    </form>
  );
}
