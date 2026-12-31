import { PageHeader } from "@/components/ui";
import { BackupCenter } from "@/components/backup-center";

export const metadata = { title: "Bukti & Backup" };

/**
 * Bukti & Backup (Ridha, 13 Des 2026): semua bukti member ada di Drive EClub (SQL 080).
 * Di sini pemimpin aktivitas / pemilik catatan keuangan bisa menyalin bukti ke Drive pribadinya
 * sebelum dihapus otomatis (tugas: 30 hari setelah diarsip, keuangan: 6 bulan setelah dicatat).
 */
export default async function BuktiPage({ searchParams }: { searchParams: Promise<{ ws?: string; task?: string; kind?: string }> }) {
  const sp = await searchParams;
  const uuid = (v?: string) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader show
        eyebrow="Bukti & Backup"
        title="Simpan bukti ke Drive Anda"
        desc="Bukti tugas dihapus otomatis 30 hari setelah tugasnya diarsip, dan bukti keuangan 6 bulan setelah dicatat. Mau disimpan selamanya? Backup ke Google Drive Anda."
      />
      <details className="card mb-4 p-4 text-sm text-muted">
        <summary className="cursor-pointer font-semibold text-heading">Bagaimana file disusun?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Folder: <b>Bukti Tugas › nama aktivitas › nama tugas</b>, dan <b>Bukti Keuangan › bulan</b>.</li>
          <li>Nama file: <b>tanggal jam - tugas/poin - nama pengupload - nama asli</b>, mis. &quot;2026-12-13 14.05 - Upload Instagram - Nisa - foto.jpg&quot;.</li>
          <li>Backup masuk ke folder <b>EClub Backup</b> di Google Drive Anda dengan susunan yang sama.</li>
        </ul>
      </details>
      <BackupCenter ws={uuid(sp.ws)} task={uuid(sp.task)} kind={["tugas", "keuangan", "lain"].includes(sp.kind ?? "") ? sp.kind! : null} />
    </div>
  );
}
