import { PageHeader } from "@/components/ui";
import { SalsaChat } from "@/components/help/salsa-chat";
import { GuideBrowser } from "@/components/help/guide-browser";
import { ReplayTour } from "@/components/help/welcome-tour";
import { adminWa, guideVideos } from "@/lib/guide";
import { getAccount, getSettings, isAdmin } from "@/lib/plans";
import { getProfile } from "@/lib/data";

export const metadata = { title: "Pusat Informasi" };

/**
 * Pusat Informasi (Ridha, 11 Des 2026): ada di Profil, dikenalkan di akhir tur sambutan.
 * Isi: Salsa (bantuan kata kunci, tanpa AI) → artikel per fitur (bisa dicari) → video per bagian ("segera hadir") → WhatsApp admin.
 */
export default async function PusatInformasiPage() {
  const [settings, acc, profile] = await Promise.all([getSettings(), getAccount(), getProfile()]);
  const wa = adminWa(settings);
  const free = acc.plan === "free" && !isAdmin(acc.role);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Profil · Bantuan"
        title="Pusat Informasi"
        desc="Bingung cara memakai fitur? Tanya Salsa atau cari artikelnya di sini. Belum ketemu, chat admin lewat WhatsApp."
        action={<ReplayTour />}
      />
      <SalsaChat wa={wa} name={profile.full_name ?? undefined} free={free} />
      <GuideBrowser videos={guideVideos(settings)} wa={wa} />
    </div>
  );
}
