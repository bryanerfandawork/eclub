/**
 * Bagian saya di usaha sendiri, supaya uang yang sama tidak dihitung dua kali (Ridha, 24 Des 2026).
 *   value  = kas usaha setelah dikurangi semua utangnya (termasuk talangan & pinjaman dari saya).
 *   mine   = modal yang saya setor · others = modal dari orang lain (partner, investor).
 * Modal saya hanya bernilai sebesar uang yang masih ada: sudah dibelanjakan, rugi, atau diambil = berkurang.
 * Bila uangnya kurang dari seluruh modal, sisanya dibagi menurut besar modal masing-masing.
 */
export function capitalShare(value: number, mine: number, others: number) {
  const all = mine + others;
  if (all <= 0 || value <= 0) return { mine: 0, others: 0 };
  const k = Math.min(1, value / all);
  const m = Math.round(mine * k);
  return { mine: m, others: Math.round(others * k) };
}

export type OwnBook = { cash: number; /** Uang usaha di kantong pribadi saya. */ held: number; /** Uang usaha di kantong pribadi orang lain + piutang usaha (pelanggan belum bayar, kasbon). */ heldOthers: number; /** Utang ke anggota lain, bank, supplier, dan gaji belum dibayar. */ debt: number; /** Talangan & pinjaman dari saya. */ advance: number; capital: number; othersCapital: number };

/** capital = nilai modal saya yang masih ada · rest = kas usaha milik saya di luar modal, talangan, dan pinjaman saya (bisa minus bila rugi). */
export function ownBookWorth(b: OwnBook) {
  const value = b.cash + b.held + b.heldOthers - b.debt - b.advance;
  const share = capitalShare(value, b.capital, b.othersCapital);
  return { capital: share.mine, rest: value - share.mine - share.others };
}
