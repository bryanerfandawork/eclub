import { panggil } from "@/lib/greet";
import { Sparkles } from "lucide-react";
import { AsistenChat } from "@/components/ai/asisten-chat";
import { ProPitch } from "@/components/ai/pro-pitch";
import { QuickAdd } from "@/components/finance/quick-add";
import { PageHeader } from "@/components/ui";
import { aiConfigured } from "@/lib/ai";
import type { ChatMode } from "@/lib/ai-actions";
import { MODES } from "@/lib/ai-actions";
import { assistantConfig } from "@/lib/assistant-config";
import { getDreams, getProfile } from "@/lib/data";
import { getFinance, getCustomCats } from "@/lib/finance-server";
import { todayJakarta } from "@/lib/format";
import { getAccount, getSettings, isAdmin } from "@/lib/plans";

export const metadata = { title: "Asisten Pro AI" };

export default async function AsistenPage({ searchParams }: { searchParams: Promise<{ q?: string; mode?: string }> }) {
  const sp = await searchParams;
  const [acc, settings, profile] = await Promise.all([getAccount(), getSettings(), getProfile()]);
  const pro = acc.tier === "pro" || isAdmin(acc.role);

  if (!aiConfigured()) {
    return (
      <>
        <PageHeader show eyebrow="Segera hadir" title="Asisten Pro AI" desc="Asisten pribadi berbasis AI sedang disiapkan. Semua fitur Anda tetap bisa dipakai seperti biasa." />
        <ProPitch settings={settings} current={acc.plan} compact />
      </>
    );
  }
  if (!pro) {
    return (
      <>
        <PageHeader show eyebrow="Asisten Pro AI" title="Cerita saja, biar AI yang merapikan" desc="Teman cerita, pencatat, dan coach dalam satu chat. Khusus member EClub Pro AI." />
        <ProPitch settings={settings} current={acc.plan} q={sp.q?.slice(0, 300)} />
      </>
    );
  }

  const [dreams, fin] = await Promise.all([getDreams(), getFinance(todayJakarta().slice(0, 7))]);
  const active = dreams.filter((d) => d.status === "active").map((d) => ({ id: d.id, title: d.title }));
  const mode = MODES.find((m) => m.key === sp.mode)?.key as ChatMode | undefined;
  return (
    <>
      <div className="mb-1 flex items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-gold text-heading">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <h1 className="text-lg font-bold text-heading">Asisten Pro AI</h1>
          <p className="text-xs text-muted">Teman cerita · pencatat · coach</p>
        </div>
      </div>
      <AsistenChat firstName={panggil(profile.full_name)} dreams={active} initialQ={sp.q?.slice(0, 500)} initialMode={mode} />
      <QuickAdd defaultWallet="personal" custom={await getCustomCats()} pockets={fin.pockets} books={fin.books} plus teaser={assistantConfig(settings).teaser} fab={false} dreams={active} />
    </>
  );
}
