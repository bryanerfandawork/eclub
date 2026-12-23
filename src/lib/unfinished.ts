import { tanggalPendek } from "./format";

/** Lapor pekerjaan belum selesai (SQL 124): dipilih yang mengerjakan saat waktu kerja habis tapi tugas belum beres. */
export type UnfinishedKind = "tomorrow" | "date" | "not_done" | "blocked" | "other";

export type UnfinishedReport = {
  id: string;
  workspace_id: string;
  task_id: string;
  task_title: string;
  user_id: string | null;
  kind: UnfinishedKind;
  note: string | null;
  report_date: string;
  /** Jadwal tugas saat dilaporkan. */
  plan_date: string;
  next_date: string | null;
  items_total: number;
  items_left: number;
  missing: string[];
  decision: "ok" | "tomorrow" | "cancel" | "replaced" | null;
  decision_note: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
};

/** Laporan yang menunggu keputusan atasan (fungsi ws_unfinished_queue). */
export type UnfinishedQueueItem = {
  id: string;
  task: string;
  ws: string;
  ws_name: string;
  title: string;
  kind: UnfinishedKind;
  note: string | null;
  report_date: string;
  items_total: number;
  items_left: number;
  missing: string[];
  routine: boolean;
  who: string;
  member: boolean;
};

/** on = bisa melapor, locked = aktivitas ini belum Plus, off = SQL 124 belum dijalankan / aktivitas sendiri. */
export type UnfinishedMode = "on" | "locked" | "off";

export const UNFINISHED: Record<UnfinishedKind, { icon: string; label: string; hint: string; ask: string; must: boolean }> = {
  tomorrow: { icon: "⏭️", label: "Lanjut besok", hint: "Tugasnya pindah ke besok.", ask: "Catatan (opsional), mis. Tinggal 1 poin lagi.", must: false },
  date: { icon: "📅", label: "Lanjut tanggal lain", hint: "Pilih sendiri tanggalnya.", ask: "Catatan (opsional), mis. Menunggu barang datang.", must: false },
  not_done: { icon: "🚫", label: "Tidak dikerjakan", hint: "Atasan yang memutuskan kelanjutannya.", ask: "Kenapa tidak dikerjakan? Mis. Toko tutup, tidak ada pengiriman.", must: true },
  blocked: { icon: "🆘", label: "Ada kendala, butuh bantuan", hint: "Atasan langsung dikabari.", ask: "Apa kendalanya? Mis. Bahan habis, alat rusak.", must: true },
  other: { icon: "✏️", label: "Lainnya", hint: "Tulis sendiri keterangannya.", ask: "Tulis keterangannya.", must: true },
};
export const UNFINISHED_KINDS = Object.keys(UNFINISHED) as UnfinishedKind[];
export const isUnfinishedKind = (v: string): v is UnfinishedKind => v in UNFINISHED;

/** Jam mulai Hari ini mengajak melapor (WIB). */
export const UNFINISHED_HOUR = 16;
export const wibHour = (now = Date.now()) => new Date(now + 7 * 3_600_000).getUTCHours();

export const kindText = (r: Pick<UnfinishedReport, "kind" | "next_date">) =>
  `${UNFINISHED[r.kind].icon} ${r.kind === "date" && r.next_date ? `Lanjut ${tanggalPendek(r.next_date)}` : UNFINISHED[r.kind].label}`;

export const decisionText = (r: Pick<UnfinishedReport, "decision">, routine = false) =>
  r.decision === "ok" ? "👍 Sudah dibaca atasan" : r.decision === "tomorrow" ? "⏭️ Atasan: kerjakan besok" : r.decision === "cancel" ? (routine ? "✅ Atasan: jadwal ini dilewati" : "✖️ Atasan: tugas dibatalkan") : null;

/**
 * Tugas ini sudah dilaporkan, jadi tidak perlu ditanya lagi hari ini:
 * dilaporkan hari ini, dilanjut ke tanggal yang belum tiba, atau masih menunggu keputusan atasan.
 */
export const covered = (r: UnfinishedReport | undefined, planDate: string, today: string) =>
  !!r && (r.report_date === today || (!!r.next_date && r.next_date > today) || (!r.decided_at && UNFINISHED[r.kind].must && r.plan_date === planDate));
