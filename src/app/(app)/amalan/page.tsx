import { IkhtiarHub, type HubTab } from "@/components/ikhtiar/hub";
import { getAvatarState } from "@/lib/avatar-server";
import { getAmalanState } from "@/lib/amalan-server";
import { getIkhtiar, getIkhtiarLimits } from "@/lib/ikhtiar-server";
import { getAmalanku, getHajatCtx, getSaran } from "@/lib/amalanku-server";
import { hajatOf } from "@/lib/hajat";
import { getVapidPublicKey } from "@/lib/push";
import { getMe } from "@/lib/me";
import { getNotifOff } from "@/lib/notif-server";
import { getLimit, getSettings, quranOn } from "@/lib/plans";
import { getQuran, getQuranLimits, quranOpen } from "@/lib/quran-server";
import { aiConfigured } from "@/lib/ai";
import { isDemoMode } from "@/lib/supabase/config";
import type { PrayerKey } from "@/lib/prayer";

export const metadata = { title: "Ikhtiar Langit" };

const SLOTS = ["subuh", "dzuhur", "ashar", "maghrib", "isya"];

/** Ikhtiar Langit: baca & hitung, game Doa & Afirmasi, dan pengingatnya di satu tempat. */
export default async function AmalanPage({ searchParams }: { searchParams: Promise<{ tab?: string; buka?: string; baca?: string; sholat?: string; hajat?: string; mimpi?: string }> }) {
  const [aw, ctx, saran, q, av, st, ik, limits, me, aiLimit, vapid, qOpen, qLimits, qFirst, settings, off] = await Promise.all([getAmalanku(), getHajatCtx(), getSaran(), searchParams, getAvatarState(), getAmalanState(), getIkhtiar(), getIkhtiarLimits(), isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(), getLimit("ai_messages"), isDemoMode ? null : getVapidPublicKey(), quranOpen(), getQuranLimits(), getQuran(), getSettings(), getNotifOff()]);
  const first = (isDemoMode ? "Nisa" : me.row?.full_name ?? me.user?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const hajat = hajatOf(q.hajat)?.key;
  // Yang sudah punya daftar langsung melihat amalannya hari ini. Dari notifikasi dan tautan bacaan tetap ke bacaannya.
  const tab: HubTab = q.tab === "main" || q.tab === "pengingat" || q.tab === "quran" || q.tab === "baca" || q.tab === "amalanku" ? q.tab : q.baca || q.buka || q.sholat ? "baca" : hajat || aw.rows.length ? "amalanku" : "baca";
  const ai = !aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on";
  return (
      <IkhtiarHub
        off={off ?? []}
        st={ik}
        limits={limits}
        tab={tab}
        buka={q.buka}
        baca={q.baca}
        sholat={SLOTS.includes(q.sholat ?? "") ? (q.sholat as PrayerKey) : undefined}
        publicKey={vapid}
        quran={qOpen ? { first: qFirst, limits: qLimits, hidden: !quranOn(settings) } : null}
        amalan={{ st: aw, ctx, saran, hajat, dream: /^[0-9a-f-]{36}$/i.test(q.mimpi ?? "") ? q.mimpi : undefined, ai }}
        gameReady={st.ready}
        game={{ a: av.avatar, gender: av.gender, first, full: st.full, limit: st.limit, playedToday: st.playedToday, tasks: st.tasks, dreams: st.dreams, report: st.report, ai }}
      />
  );
}
