"use client";

import { Info } from "@/components/info";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, CloudUpload, Crown, ExternalLink, FolderOpen, History, Loader2, Lock, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { driveConfig, fetchEclubFile, loadGis, requestToken, type DriveConfig } from "@/lib/drive";
import { BACKUP_FORMAT, BACKUP_PARTS, FREQ_LABEL, RESTORE_ORDER, backupWhen, partOf, referencedUsers, tableSpec, type BackupDump, type BackupFreq, type BackupPartKey } from "@/lib/backup-spec";
import { runBackup, type ProofRow } from "@/lib/backup-run";
import { listBackups, downloadText, type FoundBackup } from "@/lib/backup-drive";
import { TrialButton } from "@/components/trial-button";

type Settings = { parts: string[]; freq: string; customDays: number; lastAt: string | null; lastMode: string | null; lastFolderUrl: string | null; lastRows: number | null; lastError: string | null; nextAt: string | null };
type RunRow = { id: string; mode: string; created_at: string; folder_url: string | null; rows_count: number; files_count: number; proofs_count: number; status: string; error: string | null };
type Retention = { purgeOn: string; cutoff: string; months: number; daysLeft: number; count: number } | null;
type Progress = { label: string; done: number; total: number } | null;

const dayText = (iso: string) => new Date(`${iso}T05:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
const n = (v: number) => v.toLocaleString("id-ID");

export function BackupPanel(p: {
  userId: string;
  userName: string | null;
  ready: boolean;
  message: string | null;
  settings: Settings;
  runs: RunRow[];
  canAuto: boolean;
  tier: string;
  trialDays: number | null;
  connected: { email: string | null } | null;
  retention: Retention;
  retentionMonths: number;
}) {
  const [cfg, setCfg] = useState<DriveConfig | null>(null);
  const [parts, setParts] = useState<BackupPartKey[]>(p.settings.parts.filter((x): x is BackupPartKey => !!partOf(x)));
  const [busy, setBusy] = useState<"backup" | "restore" | null>(null);
  const [prog, setProg] = useState<Progress>(null);
  const [err, setErr] = useState<string | null>(null);
  const [last, setLast] = useState({ at: p.settings.lastAt, url: p.settings.lastFolderUrl, rows: p.settings.lastRows, mode: p.settings.lastMode });
  const [done, setDone] = useState<{ url: string; rows: number; files: number; proofs: number; failed: number } | null>(null);

  useEffect(() => {
    driveConfig().then((c) => {
      setCfg(c);
      if (c.clientId) loadGis().catch(() => {});
    });
  }, []);

  // Jangan tutup halaman saat backup/restore berjalan.
  useEffect(() => {
    if (!busy) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [busy]);

  const toggle = (k: BackupPartKey) => setParts((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));

  const backup = async () => {
    if (!cfg?.clientId || !parts.length) return;
    setErr(null);
    setDone(null);
    let t: string;
    try {
      t = await requestToken(cfg.clientId); // harus langsung dari tombol (jendela izin Google)
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal masuk Google.");
      return;
    }
    setBusy("backup");
    try {
      // 1) Ambil data per tabel (respons kecil-kecil, server tetap ringan).
      const tables: BackupDump["tables"] = {};
      const list = BACKUP_PARTS.filter((x) => parts.includes(x.key)).flatMap((x) => x.tables);
      const skipped: string[] = [];
      for (let i = 0; i < list.length; i++) {
        setProg({ label: `Mengambil data: ${list[i].sheet}`, done: i, total: list.length });
        const r = await fetch(`/api/backup/data?parts=${parts.join(",")}&table=${list[i].table}`, { cache: "no-store" });
        const j = (await r.json().catch(() => ({}))) as { rows?: Record<string, unknown>[]; error?: string | null };
        if (!r.ok) throw new Error(j.error ?? "Gagal mengambil data. Cek internet lalu coba lagi.");
        tables[list[i].table] = j.rows ?? [];
        if (j.error) skipped.push(list[i].sheet);
      }
      setProg({ label: "Mengambil nama anggota & orang yang disebut", done: list.length, total: list.length });
      const ids = [...new Set(referencedUsers(tables))];
      const nr = ids.length ? await fetch("/api/backup/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) }).then((r) => r.json()).catch(() => ({})) : {};
      const dump: BackupDump = { format: BACKUP_FORMAT, app: "EClub", user_id: p.userId, user_name: p.userName, created_at: new Date().toISOString(), parts, tables, names: (nr as { names?: Record<string, string> }).names ?? {} };

      // 2) Susun Excel di perangkat ini, lalu kirim ke Drive.
      setProg({ label: "Menyiapkan Excel", done: 0, total: 1 });
      const Excel = (await import("exceljs")).default;
      const res = await runBackup(Excel, t, dump, "manual", {
        onStep: (label, d, total) => setProg({ label, done: d, total }),
        fetchProof: (pf: ProofRow) => fetchEclubFile({ id: pf.id, driveId: pf.drive_id }, cfg.apiKey),
        markProof: async (pf, url, folder) => {
          await fetch("/api/bukti/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pf.id, url, folder }) });
        },
      });
      const status = res.proofsFailed || skipped.length ? "partial" : "ok";
      const note = [res.proofsFailed ? `${res.proofsFailed} file bukti gagal disalin` : "", skipped.length ? `Tidak terbaca: ${skipped.join(", ")}` : ""].filter(Boolean).join(". ");
      const fin = await fetch("/api/backup/selesai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parts, folderUrl: res.folderUrl, rows: res.rows, files: res.files, proofs: res.proofsCopied, status, error: note || null }) })
        .then((r) => r.json())
        .catch(() => ({}));
      setLast({ at: (fin as { at?: string }).at ?? new Date().toISOString(), url: res.folderUrl, rows: res.rows, mode: "manual" });
      setDone({ url: res.folderUrl, rows: res.rows, files: res.files, proofs: res.proofsCopied, failed: res.proofsFailed });
      if (note) setErr(note);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Backup gagal. Coba lagi.";
      setErr(msg);
      fetch("/api/backup/selesai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parts, status: "failed", error: msg }) }).catch(() => {});
    } finally {
      setBusy(null);
      setProg(null);
    }
  };

  const noDrive = cfg && !cfg.clientId;
  const autoOn = p.settings.freq !== "off";

  return (
    <div className="space-y-4">
      {p.message && <p className="card border-brand/20 bg-gold-soft/40 p-3 text-sm text-ink">{p.message}</p>}
      {!p.ready && <p className="card border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Fitur ini butuh SQL 108. Minta admin menjalankannya dulu.</p>}

      {/* Peringatan data lama (akun tanpa langganan) */}
      {p.retention && p.retention.count > 0 && (
        <section className="card border-red-200 bg-red-50 p-4">
          <p className="flex items-center gap-2 font-bold text-red-800">
            <TriangleAlert className="h-5 w-5" /> {p.retention.daysLeft <= 1 ? "Besok" : `${p.retention.daysLeft} hari lagi`} {n(p.retention.count)} catatan lama dihapus
          </p>
          <p className="mt-1 text-sm text-red-900">
            Catatan sebelum {dayText(p.retention.cutoff)} (lebih dari {p.retention.months} bulan) akan dihapus {dayText(p.retention.purgeOn)} supaya EClub tetap ringan. Saldo kantong Anda tetap sama. Backup dulu (gratis), atau berlangganan Plus supaya semua catatan tetap tersimpan.
          </p>
          <Link href="/paket" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
            <Crown className="h-4 w-4" /> Lihat paket Plus
          </Link>
        </section>
      )}

      {/* Backup terakhir */}
      <section className="card flex flex-wrap items-center gap-3 p-4">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-gold-soft text-brand">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Backup terakhir</p>
          <p className="font-bold text-heading">{last.at ? backupWhen(last.at) : "Belum pernah backup"}</p>
          {last.at && (
            <p className="text-xs text-muted">
              {last.mode === "auto" ? "Otomatis" : "Manual"}
              {last.rows != null ? ` · ${n(last.rows)} baris data` : ""}
              {autoOn && p.settings.nextAt ? ` · berikutnya ${backupWhen(p.settings.nextAt)}` : ""}
            </p>
          )}
          {p.settings.lastError && !done && <p className="mt-1 text-xs text-red-700">{p.settings.lastError}</p>}
        </div>
        {last.url && (
          <a href={last.url} target="_blank" rel="noopener noreferrer" className="btn-ghost">
            <FolderOpen className="h-4 w-4" /> Lihat folder backup
          </a>
        )}
      </section>

      {/* Backup manual */}
      <section className="card p-4">
        <h2 className="flex items-center gap-2 font-bold text-heading">
          <CloudUpload className="h-5 w-5 text-brand" /> Backup sekarang <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">Gratis</span><Info>Pilih yang mau di-backup. Hasilnya masuk ke folder <b>EClub Backup › tanggal jam</b> di Google Drive Anda.</Info></h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {BACKUP_PARTS.map((x) => (
            <label key={x.key} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm transition ${parts.includes(x.key) ? "border-brand/40 bg-gold-soft/30" : "border-line bg-white"}`}>
              <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={parts.includes(x.key)} onChange={() => toggle(x.key)} disabled={!!busy} />
              <span>
                <b className="text-heading">
                  {x.emoji} {x.title}
                </b>
                <span className="block text-xs text-muted">{x.desc}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-2 flex gap-3 text-xs">
          <button type="button" className="font-semibold text-brand hover:underline" onClick={() => setParts(BACKUP_PARTS.map((x) => x.key))} disabled={!!busy}>
            Pilih semua
          </button>
          <button type="button" className="font-semibold text-muted hover:underline" onClick={() => setParts([])} disabled={!!busy}>
            Kosongkan
          </button>
        </div>
        {noDrive ? (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sambungan Google belum disiapkan admin, jadi backup belum bisa dipakai.</p>
        ) : (
          <button type="button" className="btn-primary mt-4 w-full sm:w-auto" onClick={backup} disabled={!!busy || !parts.length || !cfg || !p.ready}>
            {busy === "backup" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
            {busy === "backup" ? "Sedang backup…" : `Backup ${parts.length === BACKUP_PARTS.length ? "semua" : `${parts.length} bagian`} ke Google Drive`}
          </button>
        )}
        {busy === "backup" && prog && <ProgressBox prog={prog} note="Jangan tutup halaman ini sampai selesai." />}
        {done && (
          <div className="mt-3 rounded-xl border border-success/30 bg-success/5 p-3 text-sm">
            <p className="flex items-center gap-2 font-bold text-success">
              <Check className="h-4 w-4" /> Backup selesai
            </p>
            <p className="mt-1 text-ink">
              {n(done.rows)} baris data dalam {done.files} file{done.proofs ? `, ${n(done.proofs)} file bukti disalin` : ""}.
            </p>
            <a href={done.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline">
              <ExternalLink className="h-4 w-4" /> Buka folder backup
            </a>
          </div>
        )}
        {err && !busy && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      </section>

      <AutoBackup {...p} parts={parts} />

      <Restore cfg={cfg} userId={p.userId} busy={busy} setBusy={setBusy} />

      {p.runs.length > 0 && (
        <section className="card p-4">
          <h2 className="flex items-center gap-2 font-bold text-heading">
            <History className="h-5 w-5 text-brand" /> Riwayat backup
          </h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {p.runs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className={`h-2 w-2 rounded-full ${r.status === "ok" ? "bg-success" : r.status === "partial" ? "bg-amber-500" : "bg-red-500"}`} />
                <span className="flex-1 text-ink">
                  {backupWhen(r.created_at)} · {r.mode === "auto" ? "Otomatis" : "Manual"}
                  <span className="block text-xs text-muted">{r.status === "failed" ? (r.error ?? "Gagal") : `${n(r.rows_count)} baris, ${r.files_count} file${r.proofs_count ? `, ${r.proofs_count} bukti` : ""}${r.error ? ` · ${r.error}` : ""}`}</span>
                </span>
                {r.folder_url && (
                  <a href={r.folder_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand hover:underline">
                    Buka folder
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="card p-4 text-sm text-muted">
        <summary className="cursor-pointer font-semibold text-heading">Aturan penyimpanan data EClub</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Member Plus & Pro AI: semua catatan tersimpan selama berlangganan.</li>
          <li>Akun Gratis atau langganan yang berhenti: catatan yang umurnya lebih dari {p.retentionMonths} bulan dihapus setiap tanggal 1, setelah pengingat 30, 7, dan 1 hari sebelumnya (masa tenggang 1 bulan). Mimpi, kantong, kebiasaan, dan aktivitas tetap ada, dan saldo kantong tidak berubah.</li>
          <li>Akun yang tidak dibuka sama sekali selama 12 bulan akan dihapus, dengan email pengingat sebelumnya. Cukup masuk sekali untuk membatalkannya.</li>
          <li>Backup manual selalu gratis. File backup ada di Google Drive Anda sendiri, EClub tidak bisa membuka file lain di Drive Anda.</li>
        </ul>
      </details>
    </div>
  );
}

function ProgressBox({ prog, note }: { prog: NonNullable<Progress>; note: string }) {
  const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
  return (
    <div className="mt-3 rounded-xl bg-paper p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <Loader2 className="h-4 w-4 animate-spin text-brand" /> {prog.label}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted">
        {pct}% · {note}
      </p>
    </div>
  );
}

/* ---------------- Auto backup ---------------- */
function AutoBackup(p: { canAuto: boolean; tier: string; trialDays: number | null; connected: { email: string | null } | null; settings: Settings; parts: BackupPartKey[]; ready: boolean }) {
  const [freq, setFreq] = useState<BackupFreq>((p.settings.freq as BackupFreq) ?? "off");
  const [custom, setCustom] = useState(p.settings.customDays || 3);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const save = async (next: BackupFreq, days = custom) => {
    setSaving(true);
    setMsg(null);
    const r = await fetch("/api/backup/pengaturan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parts: p.parts, freq: next, customDays: days }) }).catch(() => null);
    const j = (await r?.json().catch(() => ({}))) as { error?: string; next?: string | null; freq?: BackupFreq } | undefined;
    setSaving(false);
    if (!r?.ok) return setMsg(j?.error ?? "Gagal menyimpan.");
    setFreq(j?.freq ?? next);
    setMsg(next === "off" ? "Backup otomatis dimatikan." : `Tersimpan. Backup berikutnya ${j?.next ? backupWhen(j.next) : "malam ini"} (dini hari, saat Anda tidur).`);
  };

  return (
    <section id="otomatis" className="card scroll-mt-20 p-4">
      <h2 className="flex items-center gap-2 font-bold text-heading">
        <RotateCcw className="h-5 w-5 text-brand" /> Backup otomatis
        {!p.canAuto && (
          <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
            <Lock className="h-3 w-3" /> Plus
          </span>
        )}<Info>EClub mem-backup sendiri saat Anda tidur (01.00-05.00 WIB). Tidak perlu ingat, tidak perlu membuka aplikasi.</Info></h2>
      {!p.canAuto ? (
        <div className="mt-3 rounded-xl border border-gold/40 bg-gold-soft/30 p-3 text-sm">
          <p className="text-ink">Pilih harian, mingguan, bulanan, atau setiap berapa hari. Semua data dan file bukti selalu aman tanpa harus ingat backup. Khusus EClub Plus & Pro AI.</p>
          <div className="mt-3 max-w-sm space-y-2">
            {p.trialDays ? <TrialButton days={p.trialDays} /> : null}
            <Link href="/paket" className={p.trialDays ? "btn-ghost w-full" : "btn-gold w-full"}>
              <Crown className="h-4 w-4" /> Buka dengan EClub Plus
            </Link>
          </div>
        </div>
      ) : !p.connected ? (
        <div className="mt-3">
          <a href="/api/backup/google/start" className="btn-primary">
            Hubungkan Google Drive untuk backup otomatis
          </a>
          <p className="mt-1 text-xs text-muted">Sekali saja. EClub hanya bisa melihat file yang dibuat EClub, bukan file lain di Drive Anda.</p>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted">
            Terhubung ke Google Drive{p.connected.email ? ` ${p.connected.email}` : ""}.{" "}
            <button type="button" className="font-semibold text-brand hover:underline" onClick={() => fetch("/api/backup/pengaturan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ disconnect: true }) }).then(() => location.reload())}>
              Putuskan
            </button>
          </p>
          <div className="flex flex-wrap gap-2">
            {(["off", "daily", "weekly", "monthly", "custom"] as BackupFreq[]).map((f) => (
              <button key={f} type="button" disabled={saving || !p.ready} onClick={() => (f === "custom" ? setFreq("custom") : save(f))} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${freq === f ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
                {f === "custom" ? "Pilih sendiri" : FREQ_LABEL[f]}
              </button>
            ))}
          </div>
          {freq === "custom" && (
            <div className="flex items-center gap-2 text-sm">
              Setiap
              <input type="number" min={1} max={90} value={custom} onChange={(e) => setCustom(Number(e.target.value))} className="input w-20" />
              hari
              <button type="button" className="btn-primary" disabled={saving} onClick={() => save("custom", custom)}>
                Simpan
              </button>
            </div>
          )}
          <p className="text-xs text-muted">Yang di-backup: bagian yang dicentang di atas.</p>
          {saving && <Loader2 className="h-4 w-4 animate-spin text-brand" />}
          {msg && <p className="text-sm text-ink">{msg}</p>}
        </div>
      )}
    </section>
  );
}

/* ---------------- Restore ---------------- */
type Plan = { found: FoundBackup; dump: BackupDump; counts: { key: BackupPartKey; title: string; rows: number }[] };

function Restore({ cfg, userId, busy, setBusy }: { cfg: DriveConfig | null; userId: string; busy: string | null; setBusy: (b: "restore" | null) => void }) {
  const [token, setToken] = useState<string | null>(null);
  const [list, setList] = useState<FoundBackup[] | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [pick, setPick] = useState<BackupPartKey[]>([]);
  const [prog, setProg] = useState<Progress>(null);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ inserted: number; existed: number; skipped: number; reasons: string[] } | null>(null);
  const [loading, setLoading] = useState(false);

  const open = async () => {
    if (!cfg?.clientId) return;
    setErr(null);
    try {
      const t = await requestToken(cfg.clientId);
      setToken(t);
      setLoading(true);
      setList(await listBackups(t));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal membuka Google Drive.");
    } finally {
      setLoading(false);
    }
  };

  const choose = async (f: FoundBackup) => {
    if (!token) return;
    setErr(null);
    setLoading(true);
    try {
      const dump = JSON.parse(await downloadText(token, f.fileId)) as BackupDump;
      if (dump?.app !== "EClub" || !dump.tables || typeof dump.format !== "number") throw new Error("File ini bukan backup EClub.");
      if (dump.format > BACKUP_FORMAT) throw new Error("Backup ini dari versi EClub yang lebih baru. Muat ulang halaman lalu coba lagi.");
      const counts = BACKUP_PARTS.filter((x) => x.key !== "bukti" && dump.parts.includes(x.key)).map((x) => ({ key: x.key, title: `${x.emoji} ${x.title}`, rows: x.tables.reduce((s, t) => s + (dump.tables[t.table]?.length ?? 0), 0) }));
      setPlan({ found: f, dump, counts });
      setPick(counts.filter((c) => c.rows > 0).map((c) => c.key));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal membaca backup.");
    } finally {
      setLoading(false);
    }
  };

  const restore = async () => {
    if (!plan || !pick.length) return;
    setBusy("restore");
    setErr(null);
    setResult(null);
    try {
      const old = plan.dump.user_id;
      // 1) Akun baru (setelah dihapus & daftar lagi): id lama diganti id akun sekarang di semua kolom.
      const remap = (v: unknown): unknown => (v === old ? userId : Array.isArray(v) ? v.map(remap) : v);
      const tables: Record<string, Record<string, unknown>[]> = {};
      const wanted = new Set(BACKUP_PARTS.filter((x) => pick.includes(x.key)).flatMap((x) => x.tables.map((t) => t.table)));
      for (const [name, rows] of Object.entries(plan.dump.tables)) {
        if (!wanted.has(name)) continue;
        tables[name] = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, remap(v)])));
      }
      // 2) Orang yang disebut (anggota, PIC, mention) masih punya akun? Yang sudah tidak ada dikosongkan.
      setProg({ label: "Mencocokkan anggota & orang yang disebut", done: 0, total: 1 });
      const ids = [...new Set(referencedUsers(tables))].filter((x) => x !== userId);
      const ex = ids.length ? ((await fetch("/api/backup/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ check: ids }) }).then((r) => r.json())) as { exist?: string[]; error?: string }) : { exist: [] };
      if (ex.error) throw new Error(ex.error);
      const alive = new Set([userId, ...(ex.exist ?? [])]);
      for (const [name, rows] of Object.entries(tables)) {
        const cols = tableSpec(name)?.users ?? [];
        for (const r of rows)
          for (const c of cols) {
            const v = r[c];
            if (typeof v === "string" && !alive.has(v)) r[c] = null;
            else if (Array.isArray(v)) r[c] = v.filter((x) => typeof x !== "string" || alive.has(x));
          }
      }
      // 3) Pulihkan tabel demi tabel (induk dulu). Yang induknya belum ada dicoba lagi di putaran berikutnya.
      const order = RESTORE_ORDER.filter((t) => tables[t]?.length);
      let pending: Record<string, Record<string, unknown>[]> = Object.fromEntries(order.map((t) => [t, tables[t]]));
      const total = order.reduce((s, t) => s + tables[t].length, 0);
      let inserted = 0;
      let skipped = 0;
      let handled = 0;
      const reasons: string[] = [];
      for (let pass = 0; pass < 3; pass++) {
        const last = pass === 2;
        const next: typeof pending = {};
        for (const t of order) {
          const rows = pending[t] ?? [];
          // Baris foto jauh lebih besar, jadi dikirim sedikit-sedikit supaya tidak melewati batas ukuran kiriman.
          const size = t === "dream_photos" ? 10 : 200;
          for (let i = 0; i < rows.length; i += size) {
            const chunk = rows.slice(i, i + size);
            setProg({ label: `${pass ? `Putaran ${pass + 1}: ` : ""}Memulihkan ${tableSpec(t)?.sheet ?? t}`, done: Math.min(handled, total), total });
            const r = await fetch("/api/backup/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ table: t, rows: chunk, last }) });
            const j = (await r.json().catch(() => ({}))) as { inserted?: number; skipped?: number; retry?: Record<string, unknown>[]; reasons?: string[]; error?: string };
            if (!r.ok) throw new Error(j.error ?? "Gagal memulihkan. Cek internet lalu coba lagi.");
            inserted += j.inserted ?? 0;
            skipped += j.skipped ?? 0;
            if (j.retry?.length) next[t] = [...(next[t] ?? []), ...j.retry];
            handled += chunk.length - (j.retry?.length ?? 0);
            for (const x of j.reasons ?? []) if (reasons.length < 3 && !reasons.includes(x)) reasons.push(x);
          }
        }
        pending = next;
        if (!Object.keys(next).length) break;
      }
      setResult({ inserted, existed: Math.max(0, total - inserted - skipped), skipped, reasons });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memulihkan.");
    } finally {
      setBusy(null);
      setProg(null);
    }
  };

  const totalPick = useMemo(() => plan?.counts.filter((c) => pick.includes(c.key)).reduce((s, c) => s + c.rows, 0) ?? 0, [plan, pick]);

  return (
    <section className="card p-4">
      <h2 className="flex items-center gap-2 font-bold text-heading">
        <RotateCcw className="h-5 w-5 rotate-180 text-brand" /> Pulihkan dari backup
      </h2>
      <p className="mt-1 text-sm text-muted">Kembalikan data dari backup di Google Drive Anda, lengkap dengan anggota tim, PIC, dan mention tugas (selama orangnya masih punya akun EClub). Data yang masih ada tidak ditimpa.</p>
      {!list && (
        <button type="button" className="btn-ghost mt-3" onClick={open} disabled={!cfg?.clientId || !!busy || loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderOpen className="h-4 w-4" />} Cari backup saya di Google Drive
        </button>
      )}
      {list && !plan && (
        <div className="mt-3 space-y-2">
          {!list.length && <p className="text-sm text-muted">Belum ada backup EClub di Google Drive ini. Pastikan memakai akun Google yang sama dengan saat backup.</p>}
          {list.map((f) => (
            <button key={f.fileId} type="button" onClick={() => choose(f)} disabled={loading} className="flex w-full items-center justify-between rounded-xl border border-line bg-white p-3 text-left text-sm hover:border-brand/40">
              <span>
                <b className="text-heading">{f.folderName || "Backup EClub"}</b>
                <span className="block text-xs text-muted">{backupWhen(f.createdAt)}</span>
              </span>
              <span className="text-xs font-semibold text-brand">Pilih</span>
            </button>
          ))}
          {loading && <Loader2 className="h-4 w-4 animate-spin text-brand" />}
        </div>
      )}
      {plan && !result && (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-ink">
            Backup <b>{plan.found.folderName || backupWhen(plan.dump.created_at)}</b>
            {plan.dump.user_id !== userId ? " (dari akun lama Anda)" : ""}. Pilih yang mau dipulihkan:
          </p>
          {plan.counts.map((c) => (
            <label key={c.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand" checked={pick.includes(c.key)} onChange={() => setPick((cur) => (cur.includes(c.key) ? cur.filter((x) => x !== c.key) : [...cur, c.key]))} disabled={!!busy || !c.rows} />
              {c.title} <span className="text-xs text-muted">({n(c.rows)} baris)</span>
            </label>
          ))}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="btn-primary" onClick={restore} disabled={!!busy || !pick.length}>
              {busy === "restore" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Pulihkan {n(totalPick)} baris
            </button>
            <button type="button" className="btn-ghost" onClick={() => setPlan(null)} disabled={!!busy}>
              Pilih backup lain
            </button>
          </div>
          {busy === "restore" && prog && <ProgressBox prog={prog} note="Jangan tutup halaman ini sampai selesai." />}
        </div>
      )}
      {result && (
        <div className="mt-3 rounded-xl border border-success/30 bg-success/5 p-3 text-sm">
          <p className="flex items-center gap-2 font-bold text-success">
            <Check className="h-4 w-4" /> Pemulihan selesai
          </p>
          <p className="mt-1 text-ink">
            {n(result.inserted)} baris dipulihkan{result.existed ? `, ${n(result.existed)} sudah ada atau sudah diringkas (tidak ditimpa, supaya tidak dobel)` : ""}
            {result.skipped ? `, ${n(result.skipped)} dilewati` : ""}.
          </p>
          {result.skipped > 0 && result.reasons.length > 0 && <p className="mt-1 text-xs text-muted">Contoh alasan dilewati: {result.reasons.join(" · ")}. Biasanya karena batas paket Gratis atau datanya sudah tidak dipakai.</p>}
          <Link href="/today" className="mt-2 inline-flex font-semibold text-brand hover:underline">
            Buka Hari ini
          </Link>
        </div>
      )}
      {err && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{err}</p>}
    </section>
  );
}
