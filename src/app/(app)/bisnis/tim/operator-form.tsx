"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { SubmitButton } from "@/components/submit-button";
import { saveOperator } from "@/app/actions/bisnis";

const ROLES = [
  { key: "kasir", label: "Kasir", hint: "Kasir, pesanan & pelanggan" },
  { key: "stok", label: "Stok", hint: "Belanja & hitung stok" },
  { key: "laporan", label: "Laporan", hint: "Lihat omzet & laba" },
  { key: "produk", label: "Produk", hint: "Ajukan tambah & hapus produk (Anda yang ACC)" },
  { key: "gaji", label: "Gaji", hint: "Siapkan slip (bayar tetap Anda)" },
  { key: "acc", label: "Atasan", hint: "ACC ubah & batal transaksi kasir" },
];

/** Tambah / ubah operator. people = anggota Aktivitas tim yang terhubung (pilih cepat). */
export function OperatorForm({ people, initial }: { people: { username: string; name: string }[]; initial?: { username: string; roles: string[] } }) {
  const [state, action] = useActionState(saveOperator, undefined);
  const [user, setUser] = useState(initial?.username ?? "");
  return (
    <form action={action} className="space-y-3">
      <div>
        <label className="label text-xs" htmlFor="op-user">Username EClub karyawan</label>
        <input id="op-user" name="username" value={user} onChange={(e) => setUser(e.target.value)} placeholder="mis. budi.kasir" className="input" autoComplete="off" />
        {people.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {people.map((p) => (
              <button key={p.username} type="button" onClick={() => setUser(p.username)} className={`rounded-full border px-2.5 py-1 text-xs ${user === p.username ? "border-brand bg-brand/5 font-bold text-brand" : "border-line text-heading"}`}>{p.name}</button>
            ))}
          </div>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {ROLES.map((r) => (
          <label key={r.key} className="flex cursor-pointer items-start gap-2 rounded-xl border border-line p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/5">
            <input type="checkbox" name="roles" value={r.key} defaultChecked={initial?.roles.length ? initial.roles.includes(r.key) : r.key === "kasir"} className="mt-0.5 h-4 w-4 accent-brand" />
            <span><b className="text-heading">{r.label}</b><span className="block text-xs text-muted">{r.hint}</span></span>
          </label>
        ))}
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.message && <p className="text-sm text-success">{state.message}</p>}
      <SubmitButton>Simpan operator</SubmitButton>
    </form>
  );
}
