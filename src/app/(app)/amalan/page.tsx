import { PageHeader } from "@/components/ui";
import { AmalanPlay } from "@/components/amalan/amalan-play";
import { IkhtiarHub, type HubTab } from "@/components/ikhtiar/hub";
import { getAvatarState } from "@/lib/avatar-server";
import { getAmalanState } from "@/lib/amalan-server";
import { getIkhtiar, getIkhtiarLimits } from "@/lib/ikhtiar-server";
import { getMe } from "@/lib/me";
import { getLimit } from "@/lib/plans";
import { aiConfigured } from "@/lib/ai";
import { isDemoMode } from "@/lib/supabase/config";
import type { PrayerKey } from "@/lib/prayer";

export const metadata = { title: "Ikhtiar Langit" };

const SLOTS = ["subuh", "dzuhur", "ashar", "maghrib", "isya"];

/** Ikhtiar Langit: baca & hitung, game Doa & Afirmasi, dan pengingatnya di satu tempat. */
export default async function AmalanPage({ searchParams }: { searchParams: Promise<{ tab?: string; buka?: string; baca?: string; sholat?: string }> }) {
  const [q, av, st, ik, limits, me, aiLimit] = await Promise.all([searchParams, getAvatarState(), getAmalanState(), getIkhtiar(), getIkhtiarLimits(), isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(), getLimit("ai_messages")]);
  const first = (isDemoMode ? "Nisa" : me.row?.full_name ?? me.user?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const tab: HubTab = q.tab === "main" || q.tab === "pengingat" ? q.tab : "baca";
  return (
    <>
      <PageHeader eyebrow="Taman Tumbuh" title="Ikhtiar Langit" desc="Dzikir, doa, dan afirmasi untuk menemani usahamu. Hitungan bisa dijeda dan dilanjutkan kapan saja." />
      <IkhtiarHub
        key={`${tab}${q.buka ?? ""}${q.baca ?? ""}${q.sholat ?? ""}`}
        st={ik}
        limits={limits}
        tab={tab}
        buka={q.buka}
        baca={q.baca}
        sholat={SLOTS.includes(q.sholat ?? "") ? (q.sholat as PrayerKey) : undefined}
        game={
          <>
            {!st.ready && <p className="mb-4 rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Permainan sudah bisa dicoba. Pencatatan Amalan Baik aktif setelah admin menjalankan SQL 100.</p>}
            <AmalanPlay mode={st.mode} a={av.avatar} first={first} full={st.full} limit={st.limit} playedToday={st.playedToday} tasks={st.tasks} dreams={st.dreams} report={st.report} ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"} />
          </>
        }
      />
    </>
  );
}
