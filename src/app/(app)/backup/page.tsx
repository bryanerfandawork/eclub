import { PageHeader } from "@/components/ui";
import { BackupPanel } from "@/components/backup/backup-panel";
import { getMe } from "@/lib/me";
import { getAccount, getLimit, getSettings, isAdmin } from "@/lib/plans";
import { getTrial } from "@/lib/trial";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { nextCleanup } from "@/lib/backup-auto";
import { DEFAULT_PARTS } from "@/lib/backup-spec";

export const metadata = { title: "Backup & Restore" };

/**
 * Backup & Restore ke Google Drive (Ridha, 21 Des 2026, SQL 108).
 * Manual: gratis untuk semua (disusun di HP, tidak membebani server).
 * Otomatis: Plus / Pro AI / Trial. Restore: data kembali seperti semula.
 */
export default async function BackupPage({ searchParams }: { searchParams: Promise<{ pesan?: string }> }) {
  const sp = await searchParams;
  const { user, row } = await getMe();
  if (!user) return null;
  const db = await createClient();
  const admin = createAdminClient();
  const [account, autoLimit, settings, trial, cur, runs, token] = await Promise.all([
    getAccount(),
    getLimit("backup_auto"),
    getSettings(),
    getTrial(),
    db.from("backup_settings").select("parts, freq, custom_days, auto_hour, last_at, last_mode, last_folder_url, last_rows, last_files, last_error, next_at").eq("user_id", user.id).maybeSingle(),
    db.from("backup_runs").select("id, mode, created_at, folder_url, rows_count, files_count, proofs_count, status, error").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    admin ? admin.from("backup_tokens").select("email, connected_at").eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const ready = !cur.error;
  const paid = account.tier !== "free" || isAdmin(account.role);
  // Pengingat data lama (akun tanpa langganan).
  const retentionOn = settings.retention_enabled === true || settings.retention_enabled === "true";
  let retention: { purgeOn: string; cutoff: string; months: number; daysLeft: number; count: number } | null = null;
  if (!paid && retentionOn && admin) {
    const c = nextCleanup(settings);
    const { data: n } = await admin.rpc("retention_old_count", { p_user: user.id, p_cutoff: c.cutoff });
    retention = { ...c, count: Number(n ?? 0) };
  }
  const s = cur.data as Record<string, unknown> | null;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Profil › Backup & Restore"
        title="Simpan semua data Anda di Google Drive"
        desc="Aktivitas, keuangan, mimpi, diary, dan bukti tersusun rapi sebagai Excel di Google Drive Anda sendiri. Bisa dibuka kapan saja, dan bisa dipulihkan ke EClub dengan sekali tekan."
      />
      <BackupPanel
        userId={user.id}
        userName={row?.full_name ?? user.full_name ?? null}
        ready={ready}
        message={sp.pesan ?? null}
        settings={{
          parts: ((s?.parts as string[] | undefined) ?? DEFAULT_PARTS) as string[],
          freq: (s?.freq as string | undefined) ?? "off",
          customDays: (s?.custom_days as number | undefined) ?? 3,
          lastAt: (s?.last_at as string | null) ?? null,
          lastMode: (s?.last_mode as string | null) ?? null,
          lastFolderUrl: (s?.last_folder_url as string | null) ?? null,
          lastRows: (s?.last_rows as number | null) ?? null,
          lastError: (s?.last_error as string | null) ?? null,
          nextAt: (s?.next_at as string | null) ?? null,
        }}
        runs={(runs.data ?? []) as { id: string; mode: string; created_at: string; folder_url: string | null; rows_count: number; files_count: number; proofs_count: number; status: string; error: string | null }[]}
        canAuto={autoLimit !== 0}
        tier={account.tier}
        trialDays={trial.state === "eligible" ? trial.days : null}
        connected={token.data ? { email: (token.data.email as string | null) ?? null } : null}
        retention={retention}
        retentionMonths={Number(String(settings.retention_months ?? 6).replace(/"/g, "")) || 6}
      />
    </div>
  );
}
