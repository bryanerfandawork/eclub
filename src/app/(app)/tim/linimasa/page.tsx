import { NextEvent } from "@/components/next-event";
import { Part } from "@/components/part";
import { CommunityCard } from "@/components/game/community-card";
import { FlashbackCard } from "@/components/linimasa/flashback";
import { InviteCard } from "@/components/linimasa/invite-card";
import { latestPosts } from "@/lib/community";
import { communityWaUrl, getSettings } from "@/lib/plans";
import { AktivitasTabs } from "@/components/linimasa/tabs";
import { Linimasa } from "@/components/linimasa/linimasa";
import { getFlashback, getLinimasa, getTlInvites } from "@/lib/linimasa-server";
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
      {/* Ajakan berteman, kilas balik, dan acara terdekat (pindahan dari Hari ini dan Taman, Ridha 1 Jan 2027). */}
      {tab === "linimasa" && !only && !before && (
        <div className="mx-auto max-w-2xl">
          <Part quiet><Top /></Part>
        </div>
      )}
      <Linimasa st={{ ...st, people: { ...st0.people, ...st.people }, friends: st0.friends, incoming: st0.incoming, outgoing: st0.outgoing, covers: { ...st0.covers, ...st.covers }, avatars: { ...st0.avatars, ...st.avatars } }} tab={tab} only={only ?? null} before={before ?? null} myName={me.row?.full_name || me.user?.full_name || "Saya"} ai={aiConfigured()} />
      {tab === "linimasa" && !only && (
        <div className="mx-auto max-w-2xl pb-6">
          <Part quiet><Talk /></Part>
        </div>
      )}
    </>
  );
}

async function Top() {
  const [invites, flash] = await Promise.all([getTlInvites(), getFlashback()]);
  return (
    <>
      <InviteCard invites={invites} />
      <FlashbackCard items={flash} />
      <NextEvent />
    </>
  );
}

/** Ruang diskusi member (pindahan dari Taman). */
async function Talk() {
  const [posts, settings] = await Promise.all([latestPosts(3).catch(() => []), getSettings().catch(() => ({}) as Record<string, unknown>)]);
  return <CommunityCard posts={posts} waUrl={communityWaUrl(settings)} />;
}
