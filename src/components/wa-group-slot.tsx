import Link from "next/link";
import { Lock } from "lucide-react";
import { getAccount, getSettings, isAdmin } from "@/lib/plans";
import { getMyWaGroups } from "@/lib/wa-group-server";
import { WA_GROUP, waGroupsOn, type WaGroupKind } from "@/lib/wa-group";
import { WaGroupCard } from "./wa-group";

/**
 * Tempat kartu grup WA di sebuah halaman. Kosong bila link belum diisi admin.
 * teaser: akun Gratis melihat bahwa grup ini ada dan terbuka dengan Plus.
 */
export async function WaGroupSlot({ kind, className = "", teaser = false }: { kind: WaGroupKind; className?: string; teaser?: boolean }) {
  const group = (await getMyWaGroups()).find((g) => g.kind === kind);
  if (group) return <WaGroupCard group={group} className={className} />;
  if (!teaser) return null;
  const [settings, account] = await Promise.all([getSettings(), getAccount()]);
  if (account.plan !== "free" || isAdmin(account.role) || !waGroupsOn(settings).includes(kind)) return null;
  return (
    <Link href="/fitur-plus" className={`flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold-soft/40 px-4 py-3 text-sm hover:border-gold ${className}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-brand">
        <Lock className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-heading">Grup WhatsApp {WA_GROUP[kind].name}</b>
        <span className="block text-xs text-muted">Grup khusus member Plus dan Pro AI</span>
      </span>
      <span className="shrink-0 text-xs font-semibold text-brand">Lihat Plus ›</span>
    </Link>
  );
}
