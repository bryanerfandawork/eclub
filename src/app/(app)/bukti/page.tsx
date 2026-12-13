import { PageHeader } from "@/components/ui";
import { BackupCenter } from "@/components/backup-center";

export const metadata = { title: "Bukti & Backup" };

/**
 * Bukti & Backup (Ridha, 13 Des 2026): semua bukti member ada di Drive EClub (SQL 080).
 * Di sini pemimpin aktivitas / pemilik catatan keuangan bisa menyalin bukti ke Drive pribadinya
 * sebelum dihapus otomatis (tugas: 7 hari setelah diarsip, keuangan: 6 bulan setelah dicatat).
 */
export default async function BuktiPage({ searchParams }: { searchParams: Promise<{ ws?: string; task?: string; kind?: string }> }) {
  const sp = await searchParams;
  const uuid = (v?: string) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Bukti & Backup"
        title="Simpan bukti ke Drive Anda"
        desc="Bukti tugas dihapus otomatis 7 hari setelah tugasnya diarsip, dan bukti keuangan 6 bulan setelah dicatat. Mau disimpan selamanya? Backup ke Google Drive Anda."
      />
      <BackupCenter ws={uuid(sp.ws)} task={uuid(sp.task)} kind={["tugas", "keuangan", "lain"].includes(sp.kind ?? "") ? sp.kind! : null} />
    </div>
  );
}
