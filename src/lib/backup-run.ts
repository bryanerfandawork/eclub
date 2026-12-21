/**
 * Menjalankan satu kali backup ke Drive member (SQL 108). Sama untuk backup manual (di HP)
 * dan auto backup (di server); yang berbeda hanya cara mengambil file bukti.
 */
import type ExcelJS from "exceljs";
import { RESTORE_FILE, RESTORE_FOLDER, backupStamp, type BackupDump } from "./backup-spec";
import { buildPartWorkbook, partsIn, XLSX_MIME, type LinkMap } from "./backup-excel";
import { ensureBackupPath, folderUrl, newFolder, uploadFile } from "./backup-drive";

export type ProofRow = { id: string; drive_id: string; url: string; name: string | null; mime: string | null; size: number | null; kind: string; backup_url: string | null; deleted_at: string | null; created_at: string };

export type BackupResult = { folderId: string; folderUrl: string; files: number; rows: number; proofsCopied: number; proofsFailed: number };

export type BackupHooks = {
  onStep?: (label: string, done: number, total: number) => void;
  /** Ambil isi file bukti dari Drive EClub. */
  fetchProof?: (p: ProofRow) => Promise<Blob>;
  /** Catat bahwa bukti sudah tersalin (supaya backup berikutnya tidak menyalin ulang). */
  markProof?: (p: ProofRow, url: string, folder: string) => Promise<void>;
  /** Batas file bukti per backup (auto backup di server dibatasi). */
  maxProofs?: number;
};

const KIND_FOLDER: Record<string, string> = { tugas: "Bukti Tugas", keuangan: "Bukti Keuangan", lain: "Bukti Lainnya" };

export async function runBackup(Excel: typeof ExcelJS, t: string, dump: BackupDump, mode: "manual" | "auto", hooks: BackupHooks = {}): Promise<BackupResult> {
  const parts = partsIn(dump);
  const proofs = ((dump.tables.proof_files ?? []) as unknown as ProofRow[]).filter((p) => !p.deleted_at);
  const todo = dump.parts.includes("bukti") && hooks.fetchProof ? proofs.filter((p) => !p.backup_url).slice(0, hooks.maxProofs ?? 10_000) : [];
  const total = parts.length + todo.length + 2;
  let step = 0;
  const tick = (label: string) => hooks.onStep?.(label, ++step, total);

  tick("Menyiapkan folder di Google Drive Anda");
  const root = await ensureBackupPath(t, []);
  const folderId = await newFolder(t, `${backupStamp(new Date(dump.created_at))} (${mode === "auto" ? "Otomatis" : "Manual"})`, root);

  // 1) Salin file bukti (yang belum pernah tersalin). Link di Excel menunjuk ke salinan.
  const links: LinkMap = new Map();
  for (const p of proofs) if (p.backup_url) links.set(p.url, p.backup_url);
  let copied = 0;
  let failed = 0;
  if (todo.length) {
    const proofRoot = await newFolder(t, "Bukti", folderId);
    const sub = new Map<string, string>();
    for (const p of todo) {
      tick(`Menyalin bukti ${copied + failed + 1} dari ${todo.length}`);
      try {
        const key = KIND_FOLDER[p.kind] ?? KIND_FOLDER.lain;
        if (!sub.has(key)) sub.set(key, await newFolder(t, key, proofRoot));
        const blob = await hooks.fetchProof!(p);
        const up = await uploadFile(t, p.name || "Bukti EClub", blob, p.mime || blob.type || "application/octet-stream", sub.get(key)!, "Salinan bukti dari EClub (eclub.co.id).");
        links.set(p.url, up.url);
        p.backup_url = up.url;
        copied++;
        await hooks.markProof?.(p, up.url, folderUrl(folderId)).catch(() => {});
      } catch {
        failed++;
      }
    }
  }

  // 2) Excel per bagian.
  let files = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    tick(`Menyusun Excel ${part.title}`);
    const buf = await buildPartWorkbook(Excel, part, dump, links);
    await uploadFile(t, `${part.file}.xlsx`, buf, XLSX_MIME, folderId);
    files++;
  }

  // 3) File pemulihan (data mentah, dipakai fitur Pulihkan).
  tick("Menyimpan file pemulihan");
  const sys = await newFolder(t, RESTORE_FOLDER, folderId);
  await uploadFile(t, RESTORE_FILE, JSON.stringify(dump), "application/json", sys, "File pemulihan EClub. Jangan diubah atau dipindah, supaya data bisa dipulihkan.");
  files++;

  const rows = Object.values(dump.tables).reduce((n, r) => n + r.length, 0);
  return { folderId, folderUrl: folderUrl(folderId), files, rows, proofsCopied: copied, proofsFailed: failed };
}
