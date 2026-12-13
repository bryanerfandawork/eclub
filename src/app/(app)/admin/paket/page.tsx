import { getAccount, getFeatures, getSettings } from "@/lib/plans";
import { FeaturesForm } from "./features-form";
import { QrisForm } from "./qris-form";
import { BrandForm } from "./brand-form";
import { WaStatus } from "./wa-status";
import { MutasikuStatus } from "./mutasiku-status";
import { AssistantForm } from "./assistant-form";
import { assistantConfig } from "@/lib/assistant-config";
import { AiPersonaForm } from "./ai-persona-form";
import { AI_PERSONA_DEFAULT, aiFlagOn } from "@/lib/ai";
import { waWebhookUrl } from "@/lib/wa-inbox";
import { DriveEclubStatus } from "./drive-eclub-status";
import { googleDriveClientId } from "@/lib/plans";

export const metadata = { title: "Admin · Paket" };

export default async function AdminPlans() {
  const [features, settings, account] = await Promise.all([getFeatures(), getSettings(), getAccount()]);
  return (
    <>
      {account.role === "super_admin" && (
        <WaStatus
          webhookUrl={waWebhookUrl()}
          env={[
            { label: "FONNTE_TOKEN", ok: !!process.env.FONNTE_TOKEN },
            { label: "CRON_SECRET", ok: !!process.env.CRON_SECRET },
            { label: "SUPABASE_SERVICE_ROLE_KEY", ok: !!process.env.SUPABASE_SERVICE_ROLE_KEY },
            { label: "ANTHROPIC_API_KEY (AI)", ok: !!process.env.ANTHROPIC_API_KEY },
            { label: "AI_FEATURES = on", ok: aiFlagOn() },
          ]}
        />
      )}
      {account.role === "super_admin" && (
        <MutasikuStatus
          mode={String(settings.payment_mode ?? "manual")}
          webhookUrl={`${process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id"}/api/payments/mutasiku`}
          lastWebhook={(settings.mutasiku_last_webhook as { at?: string; type?: string; signed?: boolean } | undefined) ?? null}
          env={[
            { label: "MUTASIKU_API_KEY", ok: !!process.env.MUTASIKU_API_KEY },
            { label: "MUTASIKU_WEBHOOK_SECRET", ok: !!process.env.MUTASIKU_WEBHOOK_SECRET },
            { label: "SUPABASE_SERVICE_ROLE_KEY", ok: !!process.env.SUPABASE_SERVICE_ROLE_KEY },
          ]}
        />
      )}
      {account.role === "super_admin" && <DriveEclubStatus clientId={!!googleDriveClientId(settings)} apiKey={!!String(settings.google_api_key ?? "").trim()} />}
      {account.role === "super_admin" && <BrandForm logo={String(settings.logo_url ?? "")} logoDark={String(settings.logo_dark_url ?? "")} icon={String(settings.icon_url ?? "")} />}
      {account.role === "super_admin" && <QrisForm current={String(settings.qris_image_url ?? "")} />}
      {account.role === "super_admin" && <AssistantForm {...assistantConfig(settings)} goldBuy={Number(settings.gold_antam_buy) || 0} goldBuyback={Number(settings.gold_antam_buyback) || 0} goldDate={String(settings.gold_antam_date ?? "")} />}
      {account.role === "super_admin" && <AiPersonaForm value={String(settings.ai_persona ?? "")} fallback={AI_PERSONA_DEFAULT} />}
      <FeaturesForm features={features} settings={settings} canEdit={account.role === "super_admin"} />
    </>
  );
}
