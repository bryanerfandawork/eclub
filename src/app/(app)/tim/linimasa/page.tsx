import { AktivitasTabs } from "@/components/linimasa/tabs";
import { Linimasa } from "@/components/linimasa/linimasa";
import { getLinimasa } from "@/lib/linimasa-server";
import { aiConfigured } from "@/lib/ai";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";

export const metadata = { title: "Linimasa" };
// Check-in memanggil server peta (bisa beberapa detik).
export const maxDuration = 30;

export default async function LinimasaPage({ searchParams }: { searchParams: Promise<{ tab?: string; user?: string; before?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab === "teman" ? "teman" : sp.tab === "saya" ? "saya" : "linimasa";
  const [me, st0] = await Promise.all([isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(), getLinimasa()]);
  const only = tab === "saya" ? (st0.meId ?? undefined) : sp.user && /^[0-9a-f-]{36}$/.test(sp.user) ? sp.user : undefined;
  const before = sp.before && !Number.isNaN(Date.parse(sp.before)) ? sp.before : undefined;
  const st = only || before ? await getLinimasa(only, before) : st0;
  return (
    <>
      <AktivitasTabs active="linimasa" badge={st0.incoming.length} />
      {!st0.ready && st0.meId && <p className="mb-4 rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Linimasa sedang disiapkan. Admin perlu menjalankan SQL 102.</p>}
      <Linimasa st={{ ...st, people: { ...st0.people, ...st.people }, friends: st0.friends, incoming: st0.incoming, outgoing: st0.outgoing, covers: { ...st0.covers, ...st.covers }, avatars: { ...st0.avatars, ...st.avatars } }} tab={tab} only={only ?? null} before={before ?? null} myName={me.row?.full_name || me.user?.full_name || "Saya"} ai={aiConfigured()} />
    </>
  );
}
