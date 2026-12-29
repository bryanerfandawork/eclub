/** Sambungan Shift dan Aktivitas: komponen lain cukup memanggil fungsi ini, pop-up-nya satu di AppShell (components/shift/bridge.tsx). */
export const BRIDGE_EVT = "eclub:sambung";
export const BRIDGE_REPORTED = "eclub:lapor-terkirim";

export function sambungShift(kind: "shift-mulai" | "shift-selesai", shop: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(BRIDGE_EVT, { detail: { kind, id: shop } }));
}

/** Laporan "belum selesai" terkirim: pertanyaan soal shift boleh muncul sekarang. */
export function laporTerkirim() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(BRIDGE_REPORTED));
}
