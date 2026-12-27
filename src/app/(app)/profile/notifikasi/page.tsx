import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { NotifSwitches } from "@/components/notif-switches";
import { PushToggle } from "@/components/push-toggle";
import { PageHeader } from "@/components/ui";
import { getIkhtiar } from "@/lib/ikhtiar-server";
import { GENERAL_KINDS } from "@/lib/notif-kinds";
import { getNotifOff } from "@/lib/notif-server";
import { getVapidPublicKey } from "@/lib/push";
import { isDemoMode } from "@/lib/supabase/config";

export const metadata = { title: "Pilih notifikasi" };

/** Semua tombol notifikasi di satu tempat (Ridha, 27 Des 2026). Semua paket. */
export default async function NotifPage() {
  const [off, ik, vapid] = await Promise.all([getNotifOff(), getIkhtiar(), isDemoMode ? null : getVapidPublicKey()]);
  // Yang belum pernah memilih atau memakai Ikhtiar Langit hanya melihat tombol perkenalannya.
  const pakai = !!ik.faith || ik.prayOn || ik.sessions.length > 0 || ik.reminders.length > 0;
  const sholat = ik.faith === "islam" || (!ik.faith && ik.prayOn);
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/profile#notifikasi" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-heading">
        <ChevronLeft className="h-4 w-4" /> Profil
      </Link>
      <PageHeader eyebrow="Profil" title="Pilih notifikasi" desc="Matikan yang tidak perlu. Berlaku di semua HP Anda." />
      {!off && <p className="mb-4 rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">Pilihan ini bisa disimpan setelah admin menjalankan SQL 150.</p>}
      <section className="card px-5 py-2 lg:px-6">
        <NotifSwitches kinds={GENERAL_KINDS} off={off ?? []} />
      </section>
      {!pakai && (
        <section className="card mt-5 px-5 py-2 lg:px-6">
          <NotifSwitches kinds={["ikhtiar_kenal"]} off={off ?? []} />
        </section>
      )}
      {pakai && (
        <section className="card mt-5 px-5 pt-5 pb-2 lg:px-6">
          <h2 className="font-bold text-heading">Ikhtiar Langit</h2>
          <NotifSwitches kinds={["ikhtiar_sapa", "ikhtiar_lanjut"]} off={off ?? []} pray={sholat ? ik.prayOn : undefined} />
          <Link href="/amalan?tab=pengingat" className="flex items-center gap-2 border-t border-line py-3.5 text-sm font-semibold text-brand">
            <span className="flex-1">Atur pengingat bacaan dan jamnya</span> <ChevronRight className="h-4 w-4" />
          </Link>
        </section>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted">Kabar penting tetap dikirim: pembayaran, langganan, data yang akan dihapus, dan uang yang menunggu persetujuan Anda. Pengingat yang Anda buat sendiri diatur di menu Pengingat.</p>
      <PushToggle publicKey={vapid} />
    </div>
  );
}
