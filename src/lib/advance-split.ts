/**
 * Memisahkan sisa uang pribadi di satu buku menjadi talangan dan pinjaman (Ridha, 24 Des 2026):
 *   talangan = pengeluaran buku yang dibayar pakai uang pribadi · pinjaman = uang pribadi yang dipindah ke kas buku.
 * Pengembalian tidak menyebut jenisnya, jadi mengurangi catatan yang paling lama lebih dulu.
 */
export type AdvRow = { kind: string; amount: number; loan: boolean };
export type AdvParts = { talangan: number; pinjaman: number; left: number };

/** rows urut dari yang paling lama. */
export function splitAdvances(rows: AdvRow[]): AdvParts {
  const open: { loan: boolean; left: number }[] = [];
  let minus = 0;
  for (const r of rows) {
    if (r.kind === "lend") open.push({ loan: r.loan, left: Number(r.amount) });
    else minus += Number(r.amount);
  }
  const out: AdvParts = { talangan: 0, pinjaman: 0, left: 0 };
  for (const o of open) {
    const cut = Math.min(o.left, minus);
    minus -= cut;
    out[o.loan ? "pinjaman" : "talangan"] += o.left - cut;
  }
  out.left = out.talangan + out.pinjaman;
  return out;
}

/** "Talangan Rp1.000 · Pinjaman Rp2.000" (yang nol tidak ditulis). */
export const partsText = (p: AdvParts | undefined, rp: (n: number) => string) => [p?.talangan ? `Talangan ${rp(p.talangan)}` : "", p?.pinjaman ? `Pinjaman ${rp(p.pinjaman)}` : ""].filter(Boolean).join(" · ");
