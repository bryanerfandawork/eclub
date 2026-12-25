/** Penggajian (SQL 099): tipe & fungsi bantu yang dipakai di server maupun browser. */

export type PayLine = { kind: "earn" | "deduct"; label: string; amount: number };
export type PayStaff = { id: string; shop_id: string; user_id: string | null; name: string; position: string | null; base: number; allowance: number; active: boolean; username?: string | null };
export type PayRun = { id: string; shop_id: string; period: string; status: "draft" | "paid"; total: number; tx_id: string | null; pocket_name: string | null; paid_at: string | null; created_at: string; /** Tanggal gajian (SQL 132), untuk pengingat. */ due_date?: string | null };
export type PaySlip = { id: string; run_id: string; shop_id: string; staff_id: string | null; user_id: string | null; name: string; position: string | null; lines: PayLine[]; gross: number; deduct: number; net: number; note: string | null; created_at: string };
export type PaySuggest = { staff_id: string; work_minutes: number; tasks_done: number; talangan: number; /** SQL 135 */ shift_minutes?: number; shift_count?: number; shift_late?: number };

/** Label cepat yang sering dipakai (semua tetap bisa diubah / ditambah sendiri). */
export const EARN_LABELS = ["Gaji pokok", "Tunjangan", "Lembur", "Bonus", "Uang makan", "Transport", "Ganti talangan"];
export const DEDUCT_LABELS = ["Kasbon", "Potongan", "PPh 21", "BPJS Kesehatan", "BPJS Ketenagakerjaan", "Tidak masuk"];

export const sumLines = (lines: PayLine[]) => {
  let gross = 0;
  let deduct = 0;
  for (const l of lines) {
    const a = Math.max(0, Math.round(Number(l.amount) || 0));
    if (l.kind === "deduct") deduct += a;
    else gross += a;
  }
  return { gross, deduct, net: gross - deduct };
};

/** Bersihkan baris dari formulir: label wajib, nominal >= 0, maks 30 baris. */
export function cleanLines(raw: unknown): PayLine[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((l) => ({
      kind: (l as PayLine)?.kind === "deduct" ? ("deduct" as const) : ("earn" as const),
      label: String((l as PayLine)?.label ?? "").trim().slice(0, 60),
      amount: Math.max(0, Math.min(9_999_999_999, Math.round(Number((l as PayLine)?.amount) || 0))),
    }))
    .filter((l) => l.label && l.amount > 0)
    .slice(0, 30);
}

export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const periodLabel = (p: string) => {
  const [y, m] = p.split("-").map(Number);
  return m ? `${BULAN[m - 1]} ${y}` : p;
};
