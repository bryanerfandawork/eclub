import { IkhtiarHub, type HubTab } from "@/components/ikhtiar/hub";
import { getAvatarState } from "@/lib/avatar-server";
import { getAmalanState } from "@/lib/amalan-server";
import { getIkhtiar, getIkhtiarLimits } from "@/lib/ikhtiar-server";
import { getVapidPublicKey } from "@/lib/push";
import { getMe } from "@/lib/me";
import { getLimit, getSettings, quranOn } from "@/lib/plans";
import { getQuran, getQuranLimits, quranOpen } from "@/lib/quran-server";
import { aiConfigured } from "@/lib/ai";
import { isDemoMode } from "@/lib/supabase/config";
import type { PrayerKey } from "@/lib/prayer";

export const metadata = { title: "Ikhtiar Langit" };

const SLOTS = ["subuh", "dzuhur", "ashar", "maghrib", "isya"];

/** Ikhtiar Langit: baca & hitung, game Doa & Afirmasi, dan pengingatnya di satu tempat. */
export default async function AmalanPage({ searchParams }: { searchParams: Promise<{ tab?: string; buka?: string; baca?: string; sholat?: string }> }) {
  const [q, av, st, ik, limits, me, aiLimit, vapid, qOpen, qLimits, qFirst, settings] = await Promise.all([searchParams, getAvatarState(), getAmalanState(), getIkhtiar(), getIkhtiarLimits(), isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(), getLimit("ai_messages"), isDemoMode ? null : getVapidPublicKey(), quranOpen(), getQuranLimits(), getQuran(), getSettings()]);
  const first = (isDemoMode ? "Nisa" : me.row?.full_name ?? me.user?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const tab: HubTab = q.tab === "main" || q.tab === "pengingat" || q.tab === "quran" ? q.tab : "baca";
  return (
      <IkhtiarHub
        st={ik}
        limits={limits}
        tab={tab}
        buka={q.buka}
        baca={q.baca}
        sholat={SLOTS.includes(q.sholat ?? "") ? (q.sholat as PrayerKey) : undefined}
        publicKey={vapid}
        quran={qOpen ? { first: qFirst, limits: qLimits, hidden: !quranOn(settings) } : null}
        gameReady={st.ready}
        game={{ a: av.avatar, first, full: st.full, limit: st.limit, playedToday: st.playedToday, tasks: st.tasks, dreams: st.dreams, report: st.report, ai: !aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on" }}
      />
  );
}
