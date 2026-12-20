"use client";

import { useActionState } from "@/lib/action-state";
import { saveCampaignCoupons } from "@/app/actions/acquisition";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

export type Camp = { code: string; platform: string; discount_pct: number | null; active: boolean; used: number };

export function CampaignCouponsForm({ rows, generalPct }: { rows: Camp[]; generalPct: number }) {
  const [state, action] = useActionState(saveCampaignCoupons, undefined);
  return (
    <form action={action} className="mt-4 space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-2">Kode</th>
              <th className="py-2">Platform</th>
              <th className="py-2">Diskon (%)</th>
              <th className="py-2">Aktif</th>
              <th className="py-2 text-right">Dipakai (lunas)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.code}>
                <td className="py-2 font-semibold text-heading">
                  <input type="hidden" name="code" value={r.code} />
                  {r.code}
                </td>
                <td className="py-2 capitalize text-muted">{r.platform}</td>
                <td className="py-2">
                  <input name={`pct_${r.code}`} inputMode="numeric" defaultValue={r.discount_pct ?? ""} placeholder={`${generalPct}`} className="input w-20 py-1.5" />
                </td>
                <td className="py-2">
                  <input type="checkbox" name={`active_${r.code}`} defaultChecked={r.active} className="h-4 w-4 accent-[#8b2220]" />
                </td>
                <td className="py-2 text-right font-semibold text-heading">{r.used}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted">
        Diskon kosong = ikut diskon kupon paket Plus umum ({generalPct}%, diatur di tab Pengaturan). Berlaku untuk upgrade Plus & Pro AI saja. Komisi tetap ke affiliate yang mengajak, sama seperti kode umum.
      </p>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input name="new_code" placeholder="Tambah kode baru, mis. NEWECLUB-LI" className="input uppercase" />
        <input name="new_platform" placeholder="Platform, mis. linkedin" className="input" />
        <SubmitButton className="btn-primary">Simpan</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
