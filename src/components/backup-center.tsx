"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, CloudDownload, ExternalLink, FolderOpen, Loader2, TriangleAlert } from "lucide-react";
import { backupFolder, backupOne, driveConfig, loadGis, requestToken, type DriveConfig } from "@/lib/drive";

type F = { id: string; driveId: string; name: string | null; mime: string | null; size: number | null; url: string; task: string | null; deleteAfter: string | null; backedUpAt: string | null; backupUrl: string | null; folderUrl: string | null; createdAt: string };
type G = { key: string; title: string; kind: string; files: F[] };
type Run = { key: string; done: number; total: number; failed: string[]; folder: string | null; finished: boolean; error?: string };

const day = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const mb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** Daftar bukti di Drive EClub + tombol "Backup ke Drive saya" per kelompok, dengan progres sampai selesai. */
export function BackupCenter({ ws, task, kind }: { ws: string | null; task: string | null; kind: string | null }) {
  const [cfg, setCfg] = useState<DriveConfig | null>(null);
  const [groups, setGroups] = useState<G[] | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    if (ws) q.set("ws", ws);
    if (task) q.set("task", task);
    if (kind) q.set("kind", kind);
    const r = await fetch(`/api/bukti/daftar?${q}`, { cache: "no-store" }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { groups?: G[] } | null;
    setGroups(j?.groups ?? []);
  }, [ws, task, kind]);

  useEffect(() => {
    driveConfig().then((c) => {
      setCfg(c);
      if (c.clientId) loadGis().catch(() => {});
    });
    load();
  }, [load]);

  // Jangan tutup halaman saat backup berjalan.
  useEffect(() => {
    if (!run || run.finished) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [run]);

  const backup = async (g: G, onlyIds?: string[]) => {
    if (!cfg?.clientId) return;
    const todo = g.files.filter((f) => !f.backedUpAt && (!onlyIds || onlyIds.includes(f.id)));
    if (!todo.length) return;
    setRun({ key: g.key, done: 0, total: todo.length, failed: [], folder: null, finished: false });
    let t: string;
    try {
      t = await requestToken(cfg.clientId); // harus langsung dari tombol (jendela izin Google)
    } catch (e) {
      setRun({ key: g.key, done: 0, total: todo.length, failed: todo.map((f) => f.id), folder: null, finished: true, error: e instanceof Error ? e.message : "Gagal masuk Google." });
      return;
    }
    // Susunan sama dengan Drive EClub: Bukti Tugas > aktivitas > tugas, Bukti Keuangan > 2026-12, Bukti Lainnya.
    const base = g.kind === "tugas" ? ["Bukti Tugas", g.title] : g.kind === "keuangan" ? ["Bukti Keuangan"] : ["Bukti Lainnya"];
    const folder = await backupFolder(t, base).catch(() => null);
    const subs = new Map<string, string>();
    const subOf = async (f: F): Promise<string | null> => {
      const extra = g.kind === "tugas" ? (f.task ? [f.task] : []) : g.kind === "keuangan" ? [f.createdAt.slice(0, 7)] : [];
      if (!extra.length) return folder?.id ?? null;
      const key = extra.join("/");
      if (!subs.has(key)) {
        const s = await backupFolder(t, [...base, ...extra]).catch(() => null);
        if (s) subs.set(key, s.id);
      }
      return subs.get(key) ?? folder?.id ?? null;
    };
    if (!folder) {
      setRun({ key: g.key, done: 0, total: todo.length, failed: todo.map((f) => f.id), folder: null, finished: true, error: "Gagal membuat folder di Drive Anda." });
      return;
    }
    const failed: string[] = [];
    let done = 0;
    let lastErr = "";
    for (const f of todo) {
      let ok = false;
      for (let i = 0; i < 3 && !ok; i++) {
        try {
          const dest = await subOf(f);
          if (!dest) throw new Error("Gagal membuat folder di Drive Anda.");
          const url = await backupOne(t, f, dest, cfg.apiKey);
          const m = await fetch("/api/bukti/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: f.id, url, folder: folder.url }) });
          ok = m.ok;
        } catch (e) {
          lastErr = e instanceof Error ? e.message : "";
          await new Promise((r) => setTimeout(r, 800 * (i + 1)));
        }
      }
      if (ok) done++;
      else failed.push(f.id);
      setRun({ key: g.key, done, total: todo.length, failed: [...failed], folder: folder.url, finished: false });
    }
    setRun({ key: g.key, done, total: todo.length, failed, folder: folder.url, finished: true, error: failed.length ? lastErr || "Sebagian file gagal." : undefined });
    load();
  };

  if (!groups) return <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Memuat bukti…</p>;
  if (!groups.length)
    return (
      <div className="card p-6 text-center text-sm text-muted">
        Belum ada bukti di Drive EClub yang bisa Anda backup.
        <p className="mt-2"><Link href="/tim" className="font-semibold text-brand">Ke Aktivitas</Link></p>
      </div>
    );

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const left = g.files.filter((f) => !f.backedUpAt);
        const size = g.files.reduce((a, f) => a + (f.size ?? 0), 0);
        const soon = left.map((f) => f.deleteAfter).filter((v): v is string => !!v).sort()[0];
        const folderUrl = g.files.find((f) => f.folderUrl)?.folderUrl ?? null;
        const r = run?.key === g.key ? run : null;
        const busy = !!r && !r.finished;
        return (
          <section key={g.key} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-bold text-heading">{g.title}</h2>
                <p className="mt-0.5 text-xs text-muted">
                  {g.files.length} file · {mb(size)} · {left.length ? `${left.length} belum di-backup` : "semua sudah di-backup ✓"}
                </p>
                {soon && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-danger">
                    <TriangleAlert className="h-3.5 w-3.5" /> Dihapus mulai {day(soon)}
                  </p>
                )}
              </div>
              <FolderOpen className="h-6 w-6 shrink-0 text-brand" />
            </div>

            {left.length > 0 && (
              <button type="button" disabled={busy || !!(run && !run.finished)} onClick={() => backup(g)} className="btn-primary mt-3 w-full py-2.5 text-sm disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudDownload className="h-4 w-4" />} {busy ? `Menyalin ${r!.done}/${r!.total}…` : `Backup ${left.length} file ke Drive saya`}
              </button>
            )}
            {busy && (
              <div className="mt-2">
                <div className="h-2 overflow-hidden rounded-full bg-paper">
                  <div className="h-full bg-brand transition-all" style={{ width: `${Math.round((r!.done / r!.total) * 100)}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-muted">Jangan tutup halaman ini sampai selesai.</p>
              </div>
            )}
            {r?.finished && (
              <div className={`mt-3 rounded-xl px-3 py-2 text-sm ${r.failed.length ? "bg-danger/10 text-danger" : "bg-success/10 text-success"}`}>
                <p className="font-semibold">{r.failed.length ? `${r.done} dari ${r.total} file tersalin. ${r.failed.length} gagal.` : `✓ Selesai. ${r.done} file tersimpan di Drive Anda.`}</p>
                {r.error && r.failed.length > 0 && <p className="mt-0.5 text-xs">{r.error}</p>}
                {r.failed.length > 0 && (
                  <button type="button" onClick={() => backup(g, r.failed)} className="mt-2 text-xs font-bold underline">
                    Ulangi yang gagal
                  </button>
                )}
              </div>
            )}
            {(r?.folder || folderUrl) && (
              <a href={r?.folder ?? folderUrl!} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-brand underline">
                <ExternalLink className="h-4 w-4" /> Buka folder backup di Drive saya
              </a>
            )}

            <button type="button" onClick={() => setOpen(open === g.key ? null : g.key)} className="mt-3 text-xs font-semibold text-muted hover:text-heading">
              {open === g.key ? "Sembunyikan daftar file" : "Lihat daftar file"}
            </button>
            {open === g.key && (
              <ul className="mt-2 divide-y divide-line text-sm">
                {g.files.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 py-2">
                    {f.backedUpAt ? <Check className="h-4 w-4 shrink-0 text-success" /> : <span className="h-4 w-4 shrink-0 rounded-full border border-line" />}
                    <span className="min-w-0 flex-1">
                      <a href={f.backupUrl ?? f.url} target="_blank" rel="noopener noreferrer" className="block truncate font-medium text-heading hover:underline">
                        {f.name ?? "Bukti"}
                      </a>
                      <span className="block truncate text-[11px] text-muted">
                        {f.task ? `${f.task} · ` : ""}
                        {f.backedUpAt ? "sudah di-backup" : f.deleteAfter ? `dihapus ${day(f.deleteAfter)}` : "masih aktif"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {!cfg?.clientId && <p className="text-xs text-danger">Backup belum bisa: admin belum mengisi Google Client ID.</p>}
    </div>
  );
}
